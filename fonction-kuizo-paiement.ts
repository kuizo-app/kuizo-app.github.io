// =============================================================
// KUIZO — Étape 8 : la fonction « kuizo-paiement » (Supabase > Edge Functions)
// Ouvre la page de paiement Stripe (abonnement) ou l'espace « Gérer mon abonnement ».
// Secret Supabase nécessaire : STRIPE_SECRET_KEY (jamais dans ce fichier).
// =============================================================
import { withSupabase } from "npm:@supabase/server@1";
import Stripe from "npm:stripe@17";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const SITE = "https://kuizo-app.github.io/";
// Prix en centimes. TVA non applicable (micro-entreprise, art. 293 B du CGI)
const PLANS: Record<string, { name: string; mois: number; an: number }> = {
  essentiel: { name: "Kuizo Essentiel", mois: 1900, an: 19000 },
  pro: { name: "Kuizo Pro", mois: 3900, an: 39000 },
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const handler = withSupabase({ auth: "user" }, async (req: Request, ctx) => {
  try {
    const key = Deno.env.get("STRIPE_SECRET_KEY");
    if (!key) return json({ error: "Le paiement en ligne arrive très bientôt." }, 503);
    const stripe = new Stripe(key);
    const uid = ctx.userClaims?.id;
    if (!uid) return json({ error: "Connecte-toi d'abord." }, 401);
    const body = await req.json().catch(() => ({}));
    const rid = String(body.restaurant_id || "");
    if (!/^[0-9a-f-]{36}$/.test(rid)) return json({ error: "Demande invalide." }, 400);

    const { data: mem } = await ctx.supabase.from("members").select("role").eq("restaurant_id", rid).eq("user_id", uid).maybeSingle();
    if (mem?.role !== "patron") return json({ error: "Seul le patron peut gérer l'abonnement." }, 403);

    const { data: r } = await ctx.supabaseAdmin.from("restaurants")
      .select("id, name, plan, sub_status, stripe_customer_id, stripe_subscription_id").eq("id", rid).maybeSingle();
    if (!r) return json({ error: "Restaurant introuvable." }, 404);
    if (r.plan === "gratuit") return json({ error: "Ce restaurant est gratuit à vie." }, 400);

    let customer = r.stripe_customer_id as string | null;
    if (!customer) {
      const c = await stripe.customers.create({ email: ctx.userClaims?.email, name: r.name, metadata: { restaurant_id: rid } });
      customer = c.id;
      await ctx.supabaseAdmin.rpc("billing_set_customer", { p_restaurant: rid, p_customer: customer });
    }

    const subscribed = r.stripe_subscription_id && (r.sub_status === "active" || r.sub_status === "past_due");
    if (body.action === "portal" || subscribed) {
      const s = await stripe.billingPortal.sessions.create({ customer, return_url: SITE + "#reglages", locale: "fr" });
      return json({ url: s.url });
    }

    const plan = PLANS[String(body.plan)];
    const period = body.period === "an" ? "an" : "mois";
    if (!plan) return json({ error: "Formule inconnue." }, 400);
    const meta = { restaurant_id: rid, plan: String(body.plan), period };
    const s = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      locale: "fr",
      allow_promotion_codes: true,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: plan[period],
          recurring: { interval: period === "an" ? "year" : "month" },
          product_data: { name: plan.name },
        },
      }],
      metadata: meta,
      subscription_data: { metadata: meta },
      success_url: SITE + "?paiement=ok#reglages",
      cancel_url: SITE + "#reglages",
    });
    return json({ url: s.url });
  } catch (e) {
    console.error(e);
    return json({ error: "Le paiement n'a pas pu s'ouvrir. Réessaie dans un moment." }, 500);
  }
});

export default {
  async fetch(req: Request) {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    if (req.method !== "POST") return json({ error: "Méthode refusée" }, 405);
    const res = await handler(req);
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(CORS)) h.set(k, v);
    return new Response(res.body, { status: res.status, headers: h });
  },
};
