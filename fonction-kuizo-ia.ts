// =============================================================
// KUIZO — Étape 7 : la fonction « kuizo-ia » (Supabase > Edge Functions)
// Lit une facture en photo ou en PDF, et propose des idées de plat du jour.
// La clé de l'IA est un secret Supabase (ANTHROPIC_API_KEY) : elle n'est jamais dans ce fichier.
// =============================================================
import { withSupabase } from "npm:@supabase/server@1";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MODELS = { facture: "claude-sonnet-5-5", idees: "claude-haiku-5-5" };
// Prix en dollars par million de tokens (entrée, sortie). On compte 1 $ = 1 € pour rester large.
const PRICES: Record<string, [number, number]> = { "claude-sonnet-5-5": [2, 10], "claude-haiku-5-5": [0.1, 0.5] };
const BUDGET = 3; // € par jour et par restaurant
const UNITS = ["kg", "g", "L", "cl", "pièce", "botte", "boîte", "bouteille"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const parisDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());

async function askClaude(model: string, system: string, content: unknown[], tool: Record<string, unknown>, maxTokens: number) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("L'IA n'est pas encore branchée : la clé n'est pas installée dans Supabase.");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model, max_tokens: maxTokens, system,
      tools: [tool], tool_choice: { type: "tool", name: tool.name },
      messages: [{ role: "user", content }],
    }),
  });
  const out = await r.json();
  if (!r.ok) {
    const msg = out?.error?.message || "";
    if (r.status === 401) throw new Error("La clé de l'IA n'est pas bonne.");
    if (/credit|balance|billing/i.test(msg)) throw new Error("Plus de crédit sur le compte de l'IA.");
    if (r.status === 429 || r.status === 529) throw new Error("L'IA est très demandée, réessaie dans une minute.");
    throw new Error("L'IA n'a pas pu répondre (" + r.status + ").");
  }
  const use = out.content?.find((c: { type: string }) => c.type === "tool_use");
  const [pi, po] = PRICES[model];
  const cost = ((out.usage?.input_tokens || 0) * pi + (out.usage?.output_tokens || 0) * po) / 1e6;
  return { data: use?.input ?? null, cost };
}

// Le cœur : withSupabase vérifie la connexion de l'utilisateur (auth: "user")
const handler = withSupabase({ auth: "user" }, async (req: Request, ctx) => {
  try {
    const user = ctx.supabase, admin = ctx.supabaseAdmin;
    const uid = ctx.userClaims?.id;
    if (!uid) return json({ error: "Connecte-toi d'abord." }, 401);
    const body = await req.json().catch(() => ({}));
    const rid = String(body.restaurant_id || "");
    const kind = body.kind === "facture" ? "facture" : body.kind === "idees" ? "idees" : null;
    if (!kind || !/^[0-9a-f-]{36}$/.test(rid)) return json({ error: "Demande invalide." }, 400);

    // Patron et cuisine seulement
    const { data: mem } = await user.from("members").select("role").eq("restaurant_id", rid).eq("user_id", uid).maybeSingle();
    if (!mem || !["patron", "cuisine"].includes(mem.role)) return json({ error: "L'IA est réservée au patron et à la cuisine." }, 403);
    const { data: level } = await user.rpc("access_level", { r: rid });
    if (level !== "pro") return json({ error: "L'IA est comprise dans la formule Pro (et pendant l'essai gratuit)." }, 403);

    // Plafond de 3 € par jour
    const day = parisDay();
    const { data: spentRows } = await admin.from("ai_usage").select("cost_eur").eq("restaurant_id", rid).eq("day", day);
    const spent = (spentRows || []).reduce((t: number, r: { cost_eur: number }) => t + Number(r.cost_eur), 0);
    if (spent >= BUDGET) return json({ error: `Limite du jour atteinte (${BUDGET} €). L'IA revient demain.` }, 429);

    const [p, l] = await Promise.all([
      user.from("products").select("id, name, unit").eq("restaurant_id", rid).order("name").limit(500),
      user.from("lots").select("product_id, qty, dlc").eq("restaurant_id", rid),
    ]);
    const products = p.data || [];

    let result: { data: unknown; cost: number };
    if (kind === "facture") {
      const f = body.file || {};
      const type = String(f.media_type || "");
      const data = String(f.data || "");
      if (!data || data.length > 7_000_000) return json({ error: "Photo trop lourde ou vide." }, 400);
      const block = type === "application/pdf"
        ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
        : ["image/jpeg", "image/png", "image/webp"].includes(type)
          ? { type: "image", source: { type: "base64", media_type: type, data } }
          : null;
      if (!block) return json({ error: "Envoie une photo ou un PDF." }, 400);
      const list = products.map((x) => `${x.id} | ${x.name} | ${x.unit}`).join("\n") || "(aucun produit)";
      const tool = {
        name: "facture",
        description: "Les informations lues sur la facture fournisseur.",
        input_schema: {
          type: "object",
          properties: {
            lisible: { type: "boolean", description: "false si ce n'est pas une facture ou bon de livraison lisible" },
            fournisseur: { type: "string" },
            numero: { type: "string" },
            date: { type: "string", description: "AAAA-MM-JJ" },
            total_ht: { type: "number" },
            total_ttc: { type: "number" },
            lignes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  libelle: { type: "string", description: "Le texte de la ligne, tel quel" },
                  nom: { type: "string", description: "Un nom simple de produit en français, ex. « Crème liquide 35 % »" },
                  product_id: { type: "string", description: "L'id du produit du restaurant si c'est le même produit, sinon une chaîne vide" },
                  quantite: { type: "number", description: "Quantité livrée, convertie dans l'unité donnée" },
                  unite: { type: "string", enum: UNITS },
                  prix_unitaire_ht: { type: "number", description: "Prix HT pour 1 unité de « unite » (à omettre si illisible)" },
                },
                required: ["libelle", "nom", "product_id", "quantite", "unite"],
              },
            },
          },
          required: ["lisible", "fournisseur", "lignes"],
        },
      };
      const system = `Tu lis des factures et bons de livraison de fournisseurs pour un restaurant français. Lis chaque ligne de produit (pas les frais de port, consignes, remises globales ni sous-totaux).
Pour chaque ligne :
- Si c'est le même produit qu'un produit du restaurant (liste ci-dessous), mets son id dans product_id et convertis la quantité et le prix dans l'unité de ce produit (ex. un colis de 6 bouteilles de 1 L pour un produit en L : 6 L, et le prix par L).
- Sinon product_id = "" (vide), et choisis l'unité la plus naturelle parmi : ${UNITS.join(", ")}.
- Le prix unitaire est HT et correspond à 1 unité. Si tu ne le lis pas, ne le mets pas.
N'invente rien : si une valeur est illisible, laisse-la vide.

Produits du restaurant (id | nom | unité) :
${list}`;
      result = await askClaude(MODELS.facture, system, [block, { type: "text", text: "Lis cette facture." }], tool, 4096);
    } else {
      const today = new Date(day + "T00:00:00Z").getTime();
      const left = new Map<string, { qty: number; soon: number | null }>();
      for (const x of l.data || []) {
        const d = x.dlc ? Math.round((new Date(x.dlc + "T00:00:00Z").getTime() - today) / 86400000) : null;
        if (d != null && d < 0) continue; // périmé : on ne cuisine pas avec
        const e = left.get(x.product_id) || { qty: 0, soon: null };
        e.qty += Number(x.qty);
        if (d != null && (e.soon == null || d < e.soon)) e.soon = d;
        left.set(x.product_id, e);
      }
      const inStock = products.filter((x) => (left.get(x.id)?.qty || 0) > 0);
      if (!inStock.length) return json({ error: "Le stock est vide : ajoute des produits pour avoir des idées." }, 400);
      const fmt = (x: { id: string; name: string; unit: string }) => {
        const e = left.get(x.id)!;
        return `- ${x.name} : ${Math.round(e.qty * 1000) / 1000} ${x.unit}${e.soon != null ? ` (périme dans ${e.soon} j)` : ""}`;
      };
      const urgent = inStock.filter((x) => left.get(x.id)!.soon != null && left.get(x.id)!.soon! <= 3);
      const tool = {
        name: "idees",
        description: "Trois idées de plat du jour.",
        input_schema: {
          type: "object",
          properties: {
            idees: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  nom: { type: "string", description: "Nom du plat, court, comme sur une ardoise" },
                  produits: { type: "array", items: { type: "string" }, description: "Les produits du stock utilisés" },
                  pourquoi: { type: "string", description: "Une phrase courte" },
                },
                required: ["nom", "produits", "pourquoi"],
              },
            },
          },
          required: ["idees"],
        },
      };
      const system = `Tu aides le chef d'un restaurant français à trouver le plat du jour du midi. Propose 3 plats simples et faisables en service, qui utilisent d'abord les produits qui périment bientôt. Utilise seulement les produits du stock (plus sel, poivre, huile, épices de base). Pas de recette : juste le nom du plat et les produits, le chef le fait à sa façon.`;
      const text = `Produits qui périment bientôt :\n${urgent.map(fmt).join("\n") || "(aucun)"}\n\nTout le stock :\n${inStock.slice(0, 120).map(fmt).join("\n")}`;
      result = await askClaude(MODELS.idees, system, [{ type: "text", text }], tool, 1024);
    }

    await admin.from("ai_usage").insert({ restaurant_id: rid, user_id: uid, kind, cost_eur: result.cost });
    return json({ data: result.data, cost: result.cost, spent_today: spent + result.cost, budget: BUDGET });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Erreur de l'IA." }, 500);
  }
});

// Autour : les en-têtes CORS pour que le site puisse appeler la fonction
export default {
  async fetch(req: Request) {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    if (req.method !== "POST") return json({ error: "Méthode refusée" }, 405);
    const res = await handler(req);
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(CORS)) h.set(k, v);
    if (res.status === 401 && !(h.get("content-type") || "").includes("json")) return json({ error: "Connecte-toi d'abord." }, 401);
    return new Response(res.body, { status: res.status, headers: h });
  },
};
