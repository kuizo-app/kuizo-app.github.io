/* =============================================================
   KUIZO — Étape 1 : connexion, restaurant, équipe et rôles
   ============================================================= */
(() => {
"use strict";

const $app = document.getElementById("app");
const cfg = window.KUIZO_CONFIG || {};

/* ---------- Petits outils ---------- */
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const initials = (name) => (String(name || "?").trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("") || "?").toUpperCase();
const ROLES = { patron: "Patron", cuisine: "Cuisine", salle: "Salle" };
/* Poste affiché : Cuisinier, Serveur, ou ce que le patron a écrit (Plongeur, Barman…) */
const posteOf = (p) => p?.job_title || { patron: "Patron", cuisine: "Cuisinier", salle: "Serveur" }[p?.role] || "";
const posteHtml = () => `<span class="poste"><select class="ps-sel" aria-label="Poste"><option value="cuisine">Cuisinier</option><option value="salle">Serveur</option><option value="autre">Autre poste…</option></select><span class="ps-other" hidden><input class="ps-title" maxlength="40" placeholder="Plongeur, barman, chef de rang…" aria-label="Nom du poste"><select class="ps-acc" aria-label="Ce que cette personne voit"><option value="cuisine">Voit la cuisine (stock, commandes)</option><option value="salle">Voit la salle (planning)</option></select></span></span>`;
function wirePostes(root) {
  root.addEventListener("change", (e) => {
    if (!e.target.classList.contains("ps-sel")) return;
    const o = e.target.closest(".poste").querySelector(".ps-other");
    o.hidden = e.target.value !== "autre";
    if (!o.hidden) o.querySelector(".ps-title").focus();
  });
}
function readPoste(box) {
  const v = box.querySelector(".ps-sel").value;
  if (v !== "autre") return { role: v, job_title: v === "cuisine" ? "Cuisinier" : "Serveur" };
  const t = box.querySelector(".ps-title").value.trim().slice(0, 40);
  return t ? { role: box.querySelector(".ps-acc").value, job_title: t } : null;
}
let toastTimer;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3200);
}
function frError(err) {
  const m = String(err?.message || err || "");
  if (/Invalid login credentials/i.test(m)) return "E-mail ou mot de passe incorrect.";
  if (/Email not confirmed/i.test(m)) return "Confirme d'abord ton adresse e-mail avec le lien reçu.";
  if (/already registered|already been registered/i.test(m)) return "Un compte existe déjà avec cet e-mail. Connecte-toi.";
  if (/Password should be at least/i.test(m)) return "Le mot de passe doit faire au moins 8 caractères.";
  if (/rate limit|too many/i.test(m)) return "Trop d'essais d'un coup. Attends une minute et réessaie.";
  if (/invitations_resto_email|duplicate key/i.test(m)) return "Cette personne est déjà invitée.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Pas de connexion internet. Réessaie.";
  return m || "Une erreur est survenue. Réessaie.";
}
/* Le logo : la toque */
const TOQUE = '<svg viewBox="0 0 72 72" aria-hidden="true"><rect width="72" height="72" rx="18" fill="#0f3d2e"/><path d="M22 40c-5 0-8-4-8-8 0-5 4-8 9-8 1-5 6-9 13-9s12 4 13 9c5 0 9 3 9 8 0 4-3 8-8 8z" fill="#b8f2d0"/><rect x="23" y="40" width="26" height="12" rx="3" fill="#b8f2d0"/><rect x="23" y="45" width="26" height="2.5" fill="#0f3d2e"/><circle cx="54" cy="54" r="5" fill="#ff6b4a"/></svg>';
const icons = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  truck: '<path d="M3 6h11v10H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  book: '<path d="M4 4h10a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 8h6M8 12h6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/>',
  sms: '<rect x="3" y="5" width="18" height="13" rx="3"/><path d="M8 18l-2 3M8 11h8"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 6 4.8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2"/>',
  scan: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M8 8v8M11 8v8M14 8v8M17 8v8"/>'
};
const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;

/* Pages de l'appli : qui y a accès, et si elles arrivent plus tard */
const PAGES = [
  { id: "accueil", label: "Accueil", icon: "home", roles: ["patron", "cuisine", "salle"] },
  { id: "stock", label: "Stock", icon: "box", roles: ["patron", "cuisine"], text: "Ajoute tes produits à la main ou en scannant le code-barres, suis les dates de péremption et reçois une alerte avant qu'un produit manque." },
  { id: "commandes", label: "Commandes", icon: "truck", roles: ["patron", "cuisine"], text: "Kuizo prépare la commande de chaque fournisseur avec ce qu'il faut racheter, tu l'envoies par WhatsApp, SMS ou e-mail, et la livraison entre dans le stock." },
  { id: "fiches", label: "Plats", group: "Menu", groupIcon: "book", icon: "book", roles: ["patron", "cuisine"], text: "Note les ingrédients de chaque plat : Kuizo calcule le coût de la portion, ta marge, et te prévient quand un plat coûte trop cher." },
  { id: "cartes", label: "Menu", sub: "Cartes", icon: "book", roles: ["patron", "cuisine", "salle"], parent: "fiches" },
  { id: "inventaire", label: "Inventaire", icon: "clip", roles: ["patron", "cuisine", "salle"], parent: "stock" },
  { id: "planning", label: "Planning", group: "Équipe", groupIcon: "team", icon: "cal", roles: ["patron", "cuisine", "salle"], text: "Le planning de la semaine, les dispos de chacun, les congés, les échanges de services et le pointage." },
  { id: "equipe", label: "Équipe", sub: "Membres", icon: "team", roles: ["patron"], parent: "planning" },
  { id: "exports", label: "Exports", sub: "Paie et compta", icon: "dl", roles: ["patron"], parent: "planning" },
  { id: "reglages", label: "Réglages", icon: "gear", roles: ["patron", "cuisine", "salle"] }
];

/* ---------- Pas encore configuré ---------- */
if (!cfg.supabaseUrl || /COLLE_ICI/.test(cfg.supabaseUrl) || !window.supabase) {
  $app.innerHTML = `<div class="onboard"><div class="card">
    <div class="brand"><div class="logo-mark">${TOQUE}</div><span class="wordmark">kuizo</span></div>
    <h2>Il manque la connexion à Supabase</h2>
    <p>Ouvre le fichier <b>js/config.js</b> et colle l'adresse de ton projet Supabase et ta clé « anon public ». Tu les trouves dans Supabase, dans Project Settings, puis API.</p>
    ${!window.supabase && !/COLLE_ICI/.test(cfg.supabaseUrl || "COLLE_ICI") ? '<p class="error">La bibliothèque Supabase ne s\'est pas chargée. Vérifie ta connexion internet.</p>' : ""}
  </div></div>`;
  return;
}

/* ---------- Pages rapides ----------
   Kuizo garde en mémoire ce qu'il a déjà lu. Une page déjà vue s'affiche tout de suite,
   puis Kuizo vérifie dans la base et la redessine si quelque chose a changé.
   Dès qu'on enregistre quelque chose, la mémoire est vidée puis relue. */
const net = { map: new Map(), wait: new Map(), gen: 0, serve: 0, hits: new Set(), auth: null, warm: null };
const NET_AGE = 30 * 60000, NET_READS = /\/rpc\/(accept_invitations|is_kuizo_admin|carte_code|carte_publique|list_access_codes|inv_report|inv_zone_lines)\b/;
const netReply = (e) => new Response(e.text, { status: e.status, headers: e.type ? { "content-type": e.type } : {} });
async function netRead(key, url, init) {
  const gen = net.gen, h = new Headers(init.headers);
  if (net.auth) h.set("Authorization", net.auth);
  const r = await fetch(url, { ...init, headers: h }), text = await r.text();
  const e = { url, init: { headers: h }, text, status: r.status, type: r.headers.get("content-type"), at: Date.now() };
  if (r.ok && gen === net.gen) net.map.set(key, e);
  return e;
}
async function netFetch(input, init = {}) {
  const url = String(input?.url || input), m = (init.method || "GET").toUpperCase();
  if (!url.includes("/rest/v1/")) return fetch(input, init);
  const h = new Headers(init.headers);
  net.auth = h.get("Authorization") || net.auth;
  if (m !== "GET") {
    if (m === "HEAD" || NET_READS.test(url)) return fetch(input, init);
    netForget();
    try { return await fetch(input, init); } finally { netForget(); }
  }
  const key = url + "|" + h.get("Accept"), old = net.map.get(key);
  if (net.serve && old && Date.now() - old.at < NET_AGE) { net.hits.add(key); return netReply(old); }
  let p = net.wait.get(key);
  if (!p || p.gen !== net.gen) { p = netRead(key, url, { headers: h }); p.gen = net.gen; net.wait.set(key, p); const end = () => { if (net.wait.get(key) === p) net.wait.delete(key); }; p.then(end, end); }
  return netReply(await p);
}
/* Après un enregistrement : on oublie tout, puis on relit pour que la page suivante soit prête */
function netForget() {
  net.gen++;
  net.old = new Map([...(net.old || []), ...net.map]); net.map.clear();
  clearTimeout(net.timer);
  net.timer = setTimeout(() => {
    const list = [...net.old].filter(([k, e]) => !net.map.has(k) && Date.now() - e.at < NET_AGE).slice(-40); net.old = null;
    list.forEach(([k, e]) => netRead(k, e.url, e.init).catch(() => {}));
  }, 700);
}
function netReset() { clearTimeout(net.timer); net.gen++; net.map.clear(); net.wait.clear(); net.old = null; net.auth = net.warm = null; }
/* Relit ce qui vient d'être affiché de mémoire ; vrai si la base a changé */
async function netChanged(keys) {
  const gen = net.gen;
  const diff = await Promise.all(keys.map(async (k) => { const e = net.map.get(k); if (!e) return false; try { const n = await netRead(k, e.url, e.init); return n.status < 400 && n.text !== e.text; } catch { return false; } }));
  return gen === net.gen && diff.some(Boolean);
}

const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { global: { fetch: netFetch } });

const state = { session: null, memberships: [], rid: null, team: [], invites: [], recovery: false };
const me = () => state.memberships.find((m) => m.restaurant_id === state.rid);
const resto = () => me()?.restaurants;
const myRole = () => me()?.role;

/* ---------- Connexion ---------- */
function renderAuth(mode = "login", msg = "") {
  const tk = [["Dates limites", "Crème liquide", "Périme demain"], ["Avant 14 h", "Commande Metro", "3 produits, prête à partir"], ["Équipe", "Samedi soir", "Le service est complet"]];
  $app.innerHTML = `<div class="auth">
    <section class="auth-side">
      <a class="brand" href="#" aria-label="Kuizo, page de présentation"><div class="logo-mark">${TOQUE}</div><span class="wordmark">kuizo</span></a>
      <div class="rail" aria-hidden="true"><ul class="tickets">${tk.map(([a, t, c]) => `<li><span class="ticket"><span class="t-when">${a}</span><b>${t}</b><span>${c}</span></span></li>`).join("")}</ul></div>
      <h1>${mode === "signup" ? "Bienvenue en cuisine." : "Le service t'attend."}</h1>
    </section>
    <section class="auth-main"><div class="auth-card">
      <a class="linkbtn" href="#">Retour à la présentation</a>
      ${mode === "reset" ? `
        <h2>Mot de passe oublié</h2>
        <p class="hint">Entre ton e-mail : tu vas recevoir un lien pour en choisir un nouveau.</p>
        <form id="f-reset" class="stack">
          <label class="field">E-mail<input id="r-email" type="email" autocomplete="email" required></label>
          ${msg}
          <button class="btn primary full">Recevoir le lien</button>
        </form>
        <button class="linkbtn" id="back-login">Retour à la connexion</button>`
      : mode === "newpass" ? `
        <h2>Nouveau mot de passe</h2>
        <form id="f-newpass" class="stack">
          <label class="field">Nouveau mot de passe<input id="n-pass" type="password" autocomplete="new-password" minlength="8" required></label>
          ${msg}
          <button class="btn primary full">Enregistrer</button>
        </form>`
      : `
        <h2>${mode === "signup" ? "Crée ton compte" : "Connecte-toi"}</h2>
        <div class="tabs-auth" role="tablist">
          <button role="tab" data-mode="login" aria-selected="${mode === "login"}">Connexion</button>
          <button role="tab" data-mode="signup" aria-selected="${mode === "signup"}">Inscription</button>
        </div>
        <button class="btn ghost full google" id="google"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continuer avec Google</button>
        <div class="sep">ou avec ton e-mail</div>
        <form id="f-auth" class="stack">
          <label class="field">E-mail<input id="a-email" type="email" autocomplete="email" required></label>
          <label class="field">Mot de passe<input id="a-pass" type="password" autocomplete="${mode === "signup" ? "new-password" : "current-password"}" minlength="8" required>
          ${mode === "signup" ? '<span class="hint">8 caractères minimum.</span>' : ""}</label>
          ${msg}
          <button class="btn primary full">${mode === "signup" ? "Créer mon compte" : "Se connecter"}</button>
        </form>
        ${mode === "login" ? '<button class="linkbtn" id="forgot">Mot de passe oublié ?</button>' : '<p class="hint">Tu as été invité par ton patron ? Inscris-toi avec l\'adresse e-mail qu\'il a utilisée : tu rejoindras ton restaurant automatiquement.</p>'}`}
    </div></section></div>`;

  scrollTo(0, 0);
  $app.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => {
    const h = b.dataset.mode === "signup" ? "#inscription" : "#connexion";
    if (location.hash !== h) history.replaceState(null, "", h);
    renderAuth(b.dataset.mode);
  }));
  document.getElementById("back-login")?.addEventListener("click", () => renderAuth("login"));
  document.getElementById("forgot")?.addEventListener("click", () => renderAuth("reset"));
  document.getElementById("google")?.addEventListener("click", async () => {
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
    if (error) renderAuth(mode, `<p class="error">${esc(frError(error))}</p>`);
  });
  document.getElementById("f-auth")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button"); btn.disabled = true;
    const email = document.getElementById("a-email").value.trim();
    const password = document.getElementById("a-pass").value;
    if (mode === "signup") {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) return renderAuth("signup", `<p class="error">${esc(frError(error))}</p>`);
      if (!data.session) return renderAuth("login", `<p class="ok">Compte créé. Clique sur le lien reçu à ${esc(email)} pour le confirmer, puis connecte-toi.</p>`);
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) return renderAuth("login", `<p class="error">${esc(frError(error))}</p>`);
    }
  });
  document.getElementById("f-reset")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("r-email").value.trim();
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    renderAuth("reset", error ? `<p class="error">${esc(frError(error))}</p>` : `<p class="ok">Si un compte existe pour ${esc(email)}, un lien vient d'être envoyé.</p>`);
  });
  document.getElementById("f-newpass")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: document.getElementById("n-pass").value });
    if (error) return renderAuth("newpass", `<p class="error">${esc(frError(error))}</p>`);
    state.recovery = false; toast("Mot de passe changé"); start();
  });
}

/* ---------- Chargement des restaurants de l'utilisateur ---------- */
async function loadMemberships() {
  const mine = () => sb.from("members")
    .select("restaurant_id, role, display_name, job_title, restaurants(id, name, city, owner_id, plan, is_demo, food_cost_target, trial_ends_at, billing_period, sub_status, paid_until, stripe_subscription_id, inventory_day)")
    .eq("user_id", state.session.user.id)
    .order("created_at");
  const [joined, first, adm] = await Promise.all([sb.rpc("accept_invitations"), mine(), sb.rpc("is_kuizo_admin")]);
  if (joined.data > 0) toast(joined.data > 1 ? "Tu as rejoint tes restaurants" : "Tu as rejoint ton restaurant");
  const { data, error } = joined.data > 0 ? await mine() : first;
  if (error) throw error;
  state.memberships = data || [];
  state.admin = adm.data === true;
  let saved = null;
  try { saved = localStorage.getItem("kuizo.rid"); } catch {}
  state.rid = state.memberships.some((m) => m.restaurant_id === saved) ? saved : state.memberships[0]?.restaurant_id || null;
}

/* ---------- Création du restaurant ---------- */
function renderOnboard(msg = "") {
  const email = state.session.user.email;
  const guess = state.session.user.user_metadata?.full_name || state.session.user.user_metadata?.name || "";
  $app.innerHTML = `<div class="onboard"><div class="stack" style="max-width:480px;width:100%">
    <div class="brand" style="justify-content:center"><div class="logo-mark">${TOQUE}</div><span class="wordmark">kuizo</span></div>
    <form class="card" id="f-resto">
      <h2>Crée ton restaurant</h2>
      <p class="hint" style="margin:0">Tu en deviens le patron. Tu pourras ensuite inviter ton équipe.</p>
      <label class="field">Nom du restaurant<input id="o-name" maxlength="80" required placeholder="La Tonnelle"></label>
      <label class="field">Ville<input id="o-city" maxlength="80" placeholder="Montpellier"></label>
      <label class="field">Ton prénom<input id="o-me" maxlength="60" required value="${esc(guess)}"></label>
      ${msg}
      <button class="btn primary full">Créer mon restaurant</button>
    </form>
    <div class="card stack">
      <strong>Tu travailles dans un restaurant qui utilise déjà Kuizo ?</strong>
      <p class="hint" style="margin:0">Demande à ton patron de t'inviter avec l'adresse <b>${esc(email)}</b>, puis appuie sur le bouton.</p>
      <button class="btn ghost" id="o-refresh">J'ai été invité, vérifier</button>
    </div>
    ${state.memberships.length ? '<a class="linkbtn" href="#reglages" id="o-back" style="justify-self:center">Retour à Kuizo</a>' : ""}
    <button class="linkbtn" id="o-logout" style="justify-self:center">Se déconnecter</button>
  </div></div>`;
  document.getElementById("f-resto").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button"); btn.disabled = true;
    const { data, error } = await sb.rpc("create_restaurant", {
      p_name: document.getElementById("o-name").value,
      p_city: document.getElementById("o-city").value,
      p_display_name: document.getElementById("o-me").value
    });
    if (error) return renderOnboard(`<p class="error">${esc(frError(error))}</p>`);
    try { localStorage.setItem("kuizo.rid", data); } catch {}
    await loadMemberships();
    state.rid = data;
    renderTeamSetup();
  });
  document.getElementById("o-refresh").addEventListener("click", start);
  document.getElementById("o-logout").addEventListener("click", () => sb.auth.signOut());
  document.getElementById("o-back")?.addEventListener("click", (e) => { e.preventDefault(); renderShell(); });
}

/* ---------- Coque de l'appli ---------- */
function currentPage() {
  const id = location.hash.replace("#", "") || "accueil";
  const allowed = PAGES.filter((p) => p.roles.includes(myRole()));
  return allowed.find((p) => p.id === id) || allowed[0];
}

function renderShell() {
  const page = currentPage();
  const allowed = PAGES.filter((p) => p.roles.includes(myRole()));
  const m = me();
  const picker = state.memberships.length > 1
    ? `<select id="pick" aria-label="Changer de restaurant">${state.memberships.map((x) => `<option value="${esc(x.restaurant_id)}" ${x.restaurant_id === state.rid ? "selected" : ""}>${esc(x.restaurants?.name)}</option>`).join("")}</select>` : "";
  /* Le menu ne montre que les grandes pages ; les autres sont en onglets en haut de leur page */
  const topOf = (p) => p.parent && allowed.some((x) => x.id === p.parent) ? p.parent : p.id;
  const mainNav = allowed.filter((p) => topOf(p) === p.id), cur = topOf(page), family = allowed.filter((p) => topOf(p) === cur);
  const navName = (p) => p.group && allowed.some((x) => x.parent === p.id) ? p.group : p.label;
  const navIcon = (p) => navName(p) === p.group ? p.groupIcon : p.icon;
  const mobileNav = mainNav.length > 5 ? mainNav.filter((p) => p.id !== "reglages") : mainNav;
  const gear = !mobileNav.some((p) => p.id === "reglages") ? `<a class="top-gear" href="#reglages" aria-label="Réglages">${svg("gear")}</a>` : "";
  $app.innerHTML = `<div class="shell">
    <aside class="side">
      <div class="brand"><div class="logo-mark">${TOQUE}</div><span class="wordmark">kuizo</span></div>
      <div class="resto-pick"><small>Restaurant</small><strong>${esc(resto()?.name)}</strong>${picker}</div>
      <button type="button" class="q-btn" data-q>${svg("search")}<span>Rechercher</span><kbd>${/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"} K</kbd></button>
      <nav class="nav">${mainNav.map((p) => `<a href="#${p.id}" ${p.id === cur ? 'aria-current="page"' : ""}>${svg(navIcon(p))}${navName(p)}</a>`).join("")}</nav>
      <div class="side-foot">
        <div class="me"><div class="avatar">${esc(initials(m.display_name))}</div><div><strong>${esc(m.display_name)}</strong><small>${esc(posteOf(m))}</small></div></div>
        <button class="btn ghost small" id="logout">Se déconnecter</button>
      </div>
    </aside>
    <div>
      <header class="topbar"><div class="logo-mark">${TOQUE}</div><strong>${esc(resto()?.name)}</strong>${picker.replace('id="pick"', 'id="pick-m"')}<button type="button" class="top-gear" data-q aria-label="Rechercher">${svg("search")}</button>${gear}</header>
      ${resto()?.is_demo && state.admin ? `<div class="demo-bar"><span><b>Resto démo</b> · Voir comme</span><span class="demo-roles">${["patron", "cuisine", "salle"].map((r) => `<button data-role="${r}" aria-pressed="${m.role === r}">${ROLES[r]}</button>`).join("")}</span><button class="demo-reset" id="demo-reset">Remettre à zéro</button></div>` : ""}
      ${resto()?.plan === "essai" && !resto()?.is_demo && myRole() === "patron" && accessOf() === "pro" ? `<div class="trial-bar"><span>Essai gratuit : encore <b>${trialDays()} jour${trialDays() > 1 ? "s" : ""}</b></span><a href="#reglages">Choisir une formule</a></div>` : ""}
      ${family.length > 1 ? `<nav class="subnav" aria-label="${esc(navName(family[0]))}"><div>${family.map((p) => `<a href="#${p.id}" ${p.id === page.id ? 'aria-current="page"' : ""}>${p.sub || p.label}</a>`).join("")}</div></nav>` : ""}
      <main class="main" id="page"></main>
    </div>
    <nav class="bottom">${mobileNav.map((p) => `<a href="#${p.id}" ${p.id === cur ? 'aria-current="page"' : ""}>${svg(navIcon(p))}${p.short || navName(p)}</a>`).join("")}</nav>
  </div>`;
  document.getElementById("logout").addEventListener("click", () => sb.auth.signOut());
  $app.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", openSearch));
  document.querySelectorAll(".demo-roles [data-role]").forEach((b) => b.addEventListener("click", async () => {
    if (b.dataset.role === myRole()) return;
    const { error } = await sb.rpc("demo_set_role", { p_restaurant: state.rid, p_role: b.dataset.role });
    if (error) return toast(frError(error));
    await loadMemberships(); toast(`Tu vois maintenant Kuizo comme : ${ROLES[myRole()]}`); renderShell();
  }));
  document.getElementById("demo-reset")?.addEventListener("click", async (e) => {
    const b = e.currentTarget;
    if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Tout effacer et recharger ?"; return; }
    b.disabled = true;
    const { error } = await sb.rpc("demo_reset", { p_restaurant: state.rid });
    if (error) { b.disabled = false; return toast(frError(error)); }
    toast("Données de démo rechargées"); renderShell();
  });
  ["pick", "pick-m"].forEach((id) => document.getElementById(id)?.addEventListener("change", (e) => {
    state.rid = e.target.value;
    try { localStorage.setItem("kuizo.rid", state.rid); } catch {}
    location.hash = "#accueil"; renderShell();
  }));
  scrollTo(0, 0);
  const el = document.getElementById("page");
  let used = false;
  ["pointerdown", "keydown", "input"].forEach((t) => el.addEventListener(t, () => { used = true; }, { capture: true, once: true }));
  const draw = async () => { net.serve++; try { await renderPage(page); } finally { net.serve--; } };
  net.hits = new Set();
  const hits = net.hits;
  draw().then(async () => {
    if (!el.isConnected) return;
    if (pendingOpen) {
      const p = pendingOpen; pendingOpen = null; used = true;
      if (p.page === page.id && accessOf() !== "fini") p.fn(el);
    }
    const changed = hits.size && await netChanged([...hits]);
    if (changed && el.isConnected && !used && !document.querySelector(".sheet-bg, .kz-veil, .q-bg")) {
      const y = scrollY;
      el.style.minHeight = el.offsetHeight + "px";
      await draw(); scrollTo(0, y); el.style.minHeight = "";
    }
    preload();
  });
}

/* Une fois la première page affichée, les autres se préparent en silence */
async function preload() {
  if (net.warm === state.rid || !me() || accessOf() === "fini") return;
  const rid = net.warm = state.rid, role = myRole();
  if (!pl.week) pl.week = mondayOf(new Date());
  const jobs = [role !== "salle" && loadOrders, role !== "salle" && loadFiches, loadPlanning, loadCartes, loadInv, role === "patron" && loadTeam, role === "patron" && (() => { xpMonth(); return loadExports(); })].filter(Boolean);
  for (const job of jobs) {
    if (state.rid !== rid) return;
    net.serve++;
    try { await job(); } catch { /* la page le dira si on l'ouvre */ } finally { net.serve--; }
  }
}

async function renderPage(page) {
  const el = document.getElementById("page");
  if (accessOf() === "fini" && page.id !== "reglages") return renderPaywall(el);
  if (page.id === "stock") return renderStock(el);
  if (page.id === "commandes") return renderOrders(el);
  if (page.id === "fiches") return renderFiches(el);
  if (page.id === "cartes") return renderCartes(el);
  if (page.id === "planning") return renderPlanning(el);
  if (page.id === "inventaire") return renderInventaire(el);
  if (page.id === "exports") return renderExports(el);
  if (page.soon) return renderSoon(el, page);
  if (page.id === "accueil") return renderHome(el);
  if (page.id === "equipe") return renderTeam(el);
  if (page.id === "reglages") return renderSettings(el);
}

/* ---------- Recherche rapide ---------- */
let pendingOpen = null;
/* Ouvre une page, puis une fiche dedans une fois la page chargée */
function goTo(pageId, fn) {
  pendingOpen = fn ? { page: pageId, fn } : null;
  if (currentPage().id === pageId && location.hash === "#" + pageId) return renderShell();
  location.hash = "#" + pageId;
}
async function openSearch() {
  if (document.querySelector(".q-bg") || document.querySelector(".sheet-bg") || !me()) return;
  closePop();
  const role = myRole(), kitchen = role !== "salle", isP = role === "patron", open = accessOf() !== "fini";
  /* Même ordre que le menu : chaque grande page, suivie de ses onglets */
  const seen = PAGES.filter((p) => p.roles.includes(role)), kids = (p) => seen.filter((x) => x.parent === p.id);
  const pages = seen.filter((p) => !p.parent || !seen.some((x) => x.id === p.parent)).flatMap((p) => [p, ...kids(p)]).map((p) => ({ t: p.sub || p.label, s: "", i: p.icon, k: p.id === "cartes" ? "menu carte qr code pdf" : p.id === "fiches" ? "menu fiches techniques recettes" : "", go: () => goTo(p.id) }));
  const acts = !open ? [] : [
    kitchen && { t: "Ajouter un produit", s: "Stock", i: "box", k: "nouveau creer", go: () => goTo("stock", (el) => productForm(el)) },
    kitchen && { t: "Scanner un code-barres", s: "Stock", i: "scan", k: "scan", go: () => goTo("stock", (el) => scanFlow(el)) },
    kitchen && { t: "Lire une facture", s: "Stock", i: "cam", k: "photo ia livraison", go: () => goTo("stock", (el) => invoiceFlow(() => refresh(el))) },
    kitchen && { t: "Voir ce qu'il faut commander", s: "Commandes", i: "truck", k: "racheter acheter manque", go: () => { ord.tab = "acommander"; goTo("commandes"); } },
    kitchen && { t: "Ajouter un fournisseur", s: "Commandes", i: "phone", k: "nouveau creer", go: () => { ord.tab = "fournisseurs"; goTo("commandes", (el) => supplierForm(el)); } },
    kitchen && { t: "Créer un plat", s: "Menu", i: "book", k: "nouvelle fiche recette ajouter", go: () => goTo("fiches", (el) => newRecipe(el, "plat")) },
    kitchen && { t: "Ajouter une carte", s: "Menu", i: "book", k: "pdf photo menu midi soir vins", go: () => goTo("cartes", (el) => carteForm(el)) },
    { t: "Voir le QR code de la carte", s: "Menu", i: "qr", k: "clients scanner menu imprimer affichette", go: () => goTo("cartes", () => qrSheet()) },
    isP && { t: "Voir les demandes de congé", s: "Planning", i: "cal", k: "conges echange valider absence", go: () => { pl.tab = "demandes"; goTo("planning"); } },
    !isP && { t: "Demander un congé", s: "Planning", i: "cal", k: "conges absence dispo vacances", go: () => { pl.tab = "dispos"; goTo("planning"); } },
    isP && { t: "Télécharger les heures pour la paie", s: "Exports", i: "dl", k: "excel pdf salaire comptable", go: () => goTo("exports") }
  ].filter(Boolean);
  let data = [];
  const bg = document.createElement("div");
  bg.className = "q-bg";
  bg.innerHTML = `<div class="q" role="dialog" aria-modal="true" aria-label="Recherche rapide">
    <div class="q-top">${svg("search")}<input id="q-in" type="text" role="combobox" aria-expanded="true" aria-controls="q-res" autocomplete="off" spellcheck="false" placeholder="${kitchen ? "Un produit, un plat, un fournisseur, une action" : "Une page ou une action"}" aria-label="Rechercher dans Kuizo"><button type="button" class="q-x">Fermer</button></div>
    <ul id="q-res" role="listbox"></ul></div>`;
  document.body.appendChild(bg);
  const back = document.activeElement, inp = bg.querySelector("#q-in"), ul = bg.querySelector("#q-res");
  let list = [], at = 0;
  const close = () => { bg.remove(); document.removeEventListener("keydown", keys, true); if (back?.isConnected) back.focus?.(); };
  const pick = (n) => { const x = list[n]; if (!x) return; close(); x.go(); };
  const draw = () => {
    const words = normTxt(inp.value).split(/\s+/).filter(Boolean);
    const score = (x) => { const t = normTxt(x.t), all = t + " " + normTxt(x.s) + " " + (x.k || ""); if (!words.every((w) => all.includes(w))) return -1; return (t.startsWith(words[0]) ? 4 : 0) + words.filter((w) => t.includes(w)).length; };
    list = words.length ? [...pages, ...acts, ...data].map((x) => [score(x), x]).filter(([n]) => n >= 0).sort((a, b) => b[0] - a[0]).slice(0, 9).map(([, x]) => x) : [...pages, ...acts];
    at = 0;
    const cut = words.length ? -1 : pages.length;
    ul.innerHTML = list.length ? list.map((x, n) => `${n === cut ? `<li class="q-sep" role="presentation">Raccourcis</li>` : ""}<li role="option" id="q-${n}" data-n="${n}" aria-selected="${n === 0}">${svg(x.i)}<span><b>${esc(x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ""}</span>${x.tag || ""}</li>`).join("") : `<li class="q-none">Rien à ce nom. Essaie avec un autre mot.</li>`;
    inp.setAttribute("aria-activedescendant", list.length ? "q-0" : "");
  };
  const move = (d) => {
    if (!list.length) return;
    at = (at + d + list.length) % list.length;
    ul.querySelectorAll("[data-n]").forEach((l, n) => l.setAttribute("aria-selected", n === at));
    inp.setAttribute("aria-activedescendant", "q-" + at);
    ul.querySelector(`[data-n="${at}"]`).scrollIntoView({ block: "nearest" });
  };
  function keys(e) {
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter" && e.target === inp) { e.preventDefault(); pick(at); }
    else if (e.key === "Tab") { e.preventDefault(); (document.activeElement === inp ? bg.querySelector(".q-x") : inp).focus(); }
  }
  document.addEventListener("keydown", keys, true);
  bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest(".q-x")) return close(); const l = e.target.closest("[data-n]"); if (l) pick(Number(l.dataset.n)); });
  inp.addEventListener("input", draw);
  draw(); inp.focus();
  if (!kitchen || !open) return;
  try {
    await loadStock();
    const r = await sb.from("recipes").select("id, name, kind").eq("restaurant_id", state.rid).order("name");
    data = [
      ...stock.products.map((p) => ({ t: p.name, s: `En stock : ${fmtQty(p.total)} ${p.unit}`, i: "box", k: "produit " + normTxt(p.supplier), tag: p.status && p.status !== "ok" ? statusTag(p) : "", go: () => goTo("stock", (el) => { const x = prod(p.id); if (x) productDetail(el, x); }) })),
      ...ord.suppliers.map((s) => ({ t: s.name, s: "Fournisseur", i: "truck", k: "commande commander fournisseur contact", go: () => { ord.tab = "fournisseurs"; goTo("commandes", (el) => { const x = supplierOf(s.id); if (x) supplierDetail(el, x); }); } })),
      ...(r.data || []).map((x) => ({ t: x.name, s: x.kind === "sous" ? "Sous-recette" : "Plat", i: "book", k: "plat recette cout prix", go: () => goTo("fiches", (el) => openRecipe(el, x.id)) }))
    ];
    if (bg.isConnected && inp.value.trim()) draw();
  } catch { /* les pages et les actions restent disponibles */ }
}
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && me()) { e.preventDefault(); openSearch(); }
  else if (e.key === "/" && !e.ctrlKey && !e.metaKey && me() && !e.target.closest?.("input, textarea, select, [contenteditable]")) { e.preventDefault(); openSearch(); }
});

/* Le passe : ce qu'il y a à traiter, en tickets */
function homeTickets(d) {
  const role = myRole(), isP = role === "patron", kitchen = role !== "salle", t = [];
  const names = (l) => l.slice(0, 2).map((p) => p.name).join(", ") + (l.length > 2 ? ` et ${l.length - 2} autre${l.length > 3 ? "s" : ""}` : "");
  const add = (href, when, title, text, attr = "") => t.push(`<li><a class="ticket" href="${href}" ${attr}><span class="t-when">${esc(when)}</span><b>${esc(title)}</b><span class="t-txt">${esc(text)}</span></a></li>`);
  if (kitchen && !home.errKitchen) {
    const { soon, low } = stockAlerts();
    const due = [...new Set(toBuy().map((p) => p.supplier_id).filter(Boolean))].map(supplierOf).filter(Boolean).map((s) => ({ s, nd: nextDelivery(s) })).filter((x) => x.nd?.hasCutoff && x.nd.deadline - new Date() < 36 * 3600000).sort((a, b) => a.nd.deadline - b.nd.deadline);
    if (soon.length) add("#stock", "Dates limites", `${soon.length} à utiliser vite`, names(soon), 'data-tk="soon"');
    due.slice(0, 2).forEach((x) => add("#commandes", `Avant ${relDay(x.nd.deadline)} ${fmtTime(x.nd.deadline)}`, `Commander chez ${x.s.name}`, `Livraison ${relDay(x.nd.date)}`, 'data-tk="buy"'));
    if (low.length && !due.length) add("#commandes", "Stock", `${low.length} à racheter`, names(low), 'data-tk="buy"');
    const sent = ord.orders.filter((o) => o.status === "envoyee"), drafts = ord.orders.filter((o) => o.status === "brouillon");
    if (drafts.length) add("#commandes", "Brouillon", `${drafts.length} commande${drafts.length > 1 ? "s" : ""} à envoyer`, drafts.map((o) => o.supplier_name).filter(Boolean).slice(0, 2).join(", ") || "Prête à partir", 'data-tk="orders"');
    if (sent.length) add("#commandes", "Livraison", `${sent.length} à recevoir`, sent.map((o) => o.supplier_name).filter(Boolean).slice(0, 2).join(", ") || "En route", 'data-tk="orders"');
  }
  if (isP && d) {
    const lv = d.leaves.filter((l) => l.status === "attente"), sw = d.swaps.length;
    if (lv.length) add("#planning", "Équipe", `${lv.length} congé${lv.length > 1 ? "s" : ""} à valider`, [...new Set(lv.map((l) => plName(l.user_id)))].slice(0, 2).join(", "), 'data-tk="req"');
    if (sw) add("#planning", "Équipe", `${sw} échange${sw > 1 ? "s" : ""} à valider`, "Entre deux membres de l'équipe", 'data-tk="req"');
  }
  return t.length ? `<div class="rail"><ul class="tickets">${t.join("")}</ul></div>` : kitchen && !home.errKitchen ? `<p class="hello-ok">${svg("check")}Le passe est vide, tout est en ordre.</p>` : "";
}

/* ---------- Accueil ---------- */
const home = { special: null, next: [], suggest: [] };

async function renderHome(el) {
  const m = me(), kitchen = m.role !== "salle", uid = state.session.user.id;
  const hour = new Date().getHours();
  const hi = hour < 5 || hour >= 18 ? "Bonsoir" : "Bonjour";
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  el.innerHTML = `
    <section class="hello"><div class="hello-t"><h1>${hi} ${esc(m.display_name)}</h1><p>${esc(today.charAt(0).toUpperCase() + today.slice(1))}</p></div><div id="h-rail"></div></section>
    <div id="h-body"><p class="hint">Chargement…</p></div>`;
  const keep = pl.week;
  pl.week = mondayOf(new Date());
  const fail = (e) => (e instanceof Error ? e : new Error(e?.message || "Erreur"));
  const [pe, sp, nx, ke, iv] = await Promise.all([
    loadPlanning().then(() => null, fail),
    sb.from("daily_specials").select("*").eq("restaurant_id", state.rid).eq("day", todayStr()).maybeSingle(),
    sb.from("shifts").select("*").eq("restaurant_id", state.rid).eq("user_id", uid).gte("day", todayStr()).order("day").order("start_time").limit(6),
    kitchen ? Promise.all([loadOrders(), loadFiches()]).then(() => null, fail) : null,
    sb.from("inventories").select("id, status, started_at, closed_at").eq("restaurant_id", state.rid).in("status", ["en_cours", "validee"]).order("started_at", { ascending: false }).limit(1)
  ]);
  pl.week = keep;
  if (!document.getElementById("h-body")) return;
  home.special = sp.error ? null : sp.data;
  home.inv = iv.error ? null : iv.data?.[0] || null;
  home.next = nx.error ? [] : nx.data;
  home.errPlan = pe; home.errKitchen = ke;
  drawHome(el);
}

/* Kuizo propose : les plats qui utilisent ce qui périme bientôt, faisables avec le stock */
function suggestSpecials() {
  const all = fic.recipes.filter((r) => r.kind === "plat" && itemsOf(r.id).length);
  const mains = all.filter((r) => !r.category || r.category === "Plat");
  const best = (list) => {
    const out = [];
    for (const r of list) {
    const need = explode(r.id, 1);
    const ids = Object.keys(need);
    if (ids.some((id) => { const p = prod(id); return !p || p.total + 1e-9 < need[id] || (p.days != null && p.days < 0); })) continue;
    const urgent = ids.map(prod).filter((p) => p.days != null && p.days <= 3).sort((a, b) => a.days - b.days);
    const score = urgent.reduce((s, p) => s + (4 - p.days), 0);
      out.push({ r, urgent, score, pct: ratioOf(r).pct });
    }
    return out.sort((a, b) => b.score - a.score || (a.pct ?? 999) - (b.pct ?? 999)).slice(0, 3);
  };
  const m = best(mains);
  return m.length ? m : best(all);
}
const soonLabel = (p) => p.days === 0 ? "périme aujourd'hui" : p.days === 1 ? "périme demain" : `périme dans ${p.days} j`;

function drawHome(el) {
  const m = me(), role = m.role, isP = role === "patron", kitchen = role !== "salle", uid = state.session.user.id;
  const body = el.querySelector("#h-body"), today = todayStr(), now = new Date();
  const d = home.errPlan ? null : pl.d;
  const cards = [];

  /* Pointage + prochain service */
  const o = d?.open, minsNow = now.getHours() * 60 + now.getMinutes();
  const endM = (s) => { const [a, b] = s.start_time.split(":").map(Number), [c, e] = s.end_time.split(":").map(Number); const st = a * 60 + b; let en = c * 60 + e; if (en <= st) en += 1440; return en; };
  const next = home.next.find((s) => s.day > today || endM(s) > minsNow);
  const mineToday = home.next.filter((s) => s.day === today);
  if (!isP || o || mineToday.length) {
    const when = next ? (next.day === today ? "Aujourd'hui" : dayLabel(parseYmd(next.day))) : "";
    cards.push(`<div class="card pl-clock h-clock">
      <div><strong>${o ? `Arrivé à ${esc(new Date(o.clock_in).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }))}` : next ? `Ton prochain service : ${esc(when)}` : "Ton prochain service"}</strong>
        <small>${o ? `Tu es là depuis ${esc(fmtH((Date.now() - new Date(o.clock_in)) / 3600000))}` : next ? esc(shiftText(next)) : "Rien de prévu pour l'instant"}</small></div>
      <button class="btn ${o ? "danger" : "primary"}" id="h-clock">${o ? "Je pars" : "J'arrive"}</button></div>`);
  }

  /* Inventaire : en cours, ou c'est le jour */
  const iv = home.inv;
  if (iv?.status === "en_cours") {
    cards.push(`<a class="card h-inv" href="#inventaire"><span class="h-inv-i">${svg("clip")}</span><span><strong>Inventaire en cours</strong><small>Prends une zone et compte ce que tu vois</small></span><span class="btn primary small">Compter</span></a>`);
  } else if (kitchen && invDue() && !(iv && sameMonth(iv.closed_at))) {
    cards.push(`<a class="card h-inv" href="#inventaire"><span class="h-inv-i">${svg("clip")}</span><span><strong>C'est le jour de l'inventaire</strong><small>On compte le stock zone par zone, chacun la sienne</small></span><span class="btn primary small">Commencer</span></a>`);
  }

  const grid = [];

  /* Plat du jour du midi */
  {
    const s = home.special;
    let inner = "";
    if (s) {
      const r = s.recipe_id ? recipeOf(s.recipe_id) : null, x = r && isP ? ratioOf(r) : null;
      const who = d ? plName(s.chosen_by) : "";
      inner = `<div class="h-special"><strong>${esc(s.name)}</strong>
        ${s.price != null ? `<span class="h-price">${esc(fmtPrice(s.price))}</span>` : ""}</div>
        ${isP && x && x.total > 0 ? `<p class="hint" style="margin:0">Coût ${esc(fmtPrice(x.total))} par assiette ${pctTag(r, x)}</p>` : ""}
        <p class="hint" style="margin:0">Choisi par ${esc(who || "la cuisine")}</p>
        ${kitchen ? `<button class="btn ghost small" id="h-sp-change">Changer de plat</button>` : ""}`;
    } else if (!kitchen) {
      inner = `<div class="empty"><strong>Pas encore choisi</strong><span>La cuisine choisit le plat du jour du midi.</span></div>`;
    } else if (home.errKitchen) {
      inner = `<p class="error">${esc(frError(home.errKitchen))}</p>`;
    } else if (!fic.recipes.some((r) => r.kind === "plat")) {
      inner = `<div class="empty"><strong>Pas encore de plats</strong><span>Crée tes plats dans le Menu : Kuizo te proposera un plat du jour avec ce qui périme bientôt.</span></div><a class="btn ghost" href="#fiches">Créer une fiche</a>`;
    } else {
      inner = spPicker();
    }
    grid.push(`<div class="card stack" id="h-sp"><h3>Plat du jour · midi</h3>${inner}</div>`);
  }

  /* Qui travaille aujourd'hui */
  if (d) {
    const sh = d.shifts.filter((s) => s.day === today).sort((a, b) => a.start_time.localeCompare(b.start_time));
    const leaves = d.members.filter((mm) => onLeave(mm.user_id, today));
    const ents = d.entries.filter((e) => ymd(new Date(e.clock_in)) === today);
    const tagOf = (s) => {
      if (!isP) return s.user_id === uid ? `<span class="tag info">Toi</span>` : "";
      const es = ents.filter((e) => e.user_id === s.user_id);
      const open = es.find((e) => !e.clock_out);
      if (open) return `<span class="tag ok">Là depuis ${esc(hLabel(new Date(open.clock_in).toTimeString().slice(0, 5)))}</span>`;
      if (es.length) return `<span class="tag info">Parti</span>`;
      const [a, b] = s.start_time.split(":").map(Number);
      return a * 60 + b < minsNow ? `<span class="tag bad">Pas encore arrivé</span>` : "";
    };
    const row = (s) => { const mm = d.members.find((x) => x.user_id === s.user_id); return `<li><span><b>${esc(plName(s.user_id))}</b> <small class="hint">${esc(posteOf(mm))} · ${esc(hLabel(s.start_time))}–${esc(hLabel(s.end_time))}</small></span>${tagOf(s)}</li>`; };
    const midi = sh.filter((s) => partOf(s) === "midi"), soir = sh.filter((s) => partOf(s) === "soir");
    const block = (t, l) => l.length ? `<p class="h-part">${t}</p><ul class="h-alerts">${l.map(row).join("")}</ul>` : "";
    grid.push(`<div class="card stack"><h3>${isP ? "Qui travaille aujourd'hui" : "Qui bosse avec toi aujourd'hui"}</h3>
      ${sh.length ? block("Midi", midi) + block("Soir", soir) : `<div class="empty"><strong>Personne sur le planning aujourd'hui</strong>${isP ? `<span>Pose les services dans le planning.</span>` : ""}</div>`}
      ${leaves.length ? `<p class="hint" style="margin:0">En congé : ${leaves.map((x) => esc(x.display_name)).join(", ")}</p>` : ""}
      <a class="btn ghost" href="#planning">Ouvrir le planning</a></div>`);
  } else {
    grid.push(`<div class="card stack"><h3>Qui travaille aujourd'hui</h3><p class="error">${esc(frError(home.errPlan))}</p></div>`);
  }

  /* Patron : ce qu'il y a à valider */
  if (isP && d) {
    const waitL = d.leaves.filter((l) => l.status === "attente").length, sw = d.swaps.length;
    const items = [
      waitL ? `<li><a href="#planning" data-pltab="demandes">Congés à valider</a><span class="tag warn">${waitL}</span></li>` : "",
      sw ? `<li><a href="#planning" data-pltab="demandes">Échanges de service à valider</a><span class="tag warn">${sw}</span></li>` : ""
    ].join("");
    grid.push(`<div class="card stack"><h3>À valider</h3>${items ? `<ul class="h-alerts">${items}</ul>` : ""}<div id="h-orders"></div></div>`);
  }

  /* Stock : patron et cuisine */
  if (kitchen) grid.push(`<div class="card stack"><h3>Stock</h3><div id="h-stock" class="hint"></div><a class="btn ghost" href="#stock">Ouvrir le stock</a></div>`);
  if (role === "cuisine") grid.push(`<div class="card stack"><h3>Commandes</h3><div id="h-orders" class="hint"></div><a class="btn ghost" href="#commandes">Ouvrir les commandes</a></div>`);

  /* Patron : les chiffres */
  if (isP) cards.push(`<div class="h-figs">${homeStats(d)}</div>`);

  body.innerHTML = cards.join("") + `<div class="grid2">${grid.join("")}</div>`;
  const rail = el.querySelector("#h-rail");
  if (rail) {
    rail.innerHTML = homeTickets(d);
    rail.querySelectorAll("[data-tk]").forEach((a) => a.addEventListener("click", () => {
      const k = a.dataset.tk;
      if (k === "soon") { stock.filter = "soon"; stock.zone = "all"; stock.q = ""; }
      if (k === "buy") ord.tab = "acommander";
      if (k === "orders") ord.tab = "commandes";
      if (k === "req") { pl.tab = "demandes"; pl.week = null; }
    }));
  }

  /* Remplissage stock / commandes */
  if (kitchen && !home.errKitchen) {
    homeOrders();
    const ob = document.getElementById("h-orders");
    if (isP && ob) {
      if (/Rien à commander/.test(ob.textContent)) ob.innerHTML = ob.previousElementSibling?.matches("ul") ? "" : `<span class="tag ok">Rien à valider</span>`;
      else ob.insertAdjacentHTML("afterbegin", `<p class="h-part"><a href="#commandes">Commandes</a></p>`);
    }
    const box = document.getElementById("h-stock");
    if (box) {
      const { soon, low } = stockAlerts();
      box.innerHTML = !stock.products.length ? "Aucun produit pour l'instant." : !soon.length && !low.length ? `<span class="tag ok">Tout est en ordre</span> ${stock.products.length} produits suivis.`
        : `<ul class="h-alerts">${soon.slice(0, 4).map((p) => `<li><span>${esc(p.name)}</span>${statusTag(p)}</li>`).join("")}${low.filter((p) => !soon.includes(p)).slice(0, 4).map((p) => `<li><span>${esc(p.name)}</span><span class="tag bad">${esc(fmtQty(p.total))} / ${esc(fmtQty(p.min_qty))} ${esc(p.unit)}</span></li>`).join("")}</ul>`;
    }
  } else if (kitchen) {
    const box = document.getElementById("h-stock"); if (box) box.innerHTML = `<p class="error">${esc(frError(home.errKitchen))}</p>`;
  }

  body.querySelectorAll("[data-pltab]").forEach((a) => a.addEventListener("click", () => { pl.tab = a.dataset.pltab; pl.week = null; }));
  body.querySelector("#h-clock")?.addEventListener("click", async (e) => {
    e.currentTarget.disabled = true;
    const { data, error } = await sb.rpc(o ? "clock_out" : "clock_in", { p_restaurant: state.rid });
    if (error) { toast(frError(error)); return renderHome(el); }
    toast(`${o ? "Départ" : "Arrivée"} notée à ${new Date(data).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`);
    renderHome(el);
  });
  body.querySelector("#h-sp-change")?.addEventListener("click", () => {
    const box = body.querySelector("#h-sp");
    box.innerHTML = `<h3>Plat du jour · midi</h3>${spPicker(true)}`;
    wireSpPicker(el, box);
  });
  const spBox = body.querySelector("#h-sp");
  if (spBox && spBox.querySelector("[data-sp], #sp-other")) wireSpPicker(el, spBox);
}

function spPicker(changing = false) {
  const sug = suggestSpecials(), plats = fic.recipes.filter((r) => r.kind === "plat");
  const any = sug.some((x) => x.urgent.length);
  return `<p class="hint" style="margin:0">${any ? "Kuizo te propose des plats qui utilisent ce qui périme bientôt :" : sug.length ? "Rien ne périme bientôt. Voici des plats que tu peux faire avec ton stock :" : "Aucune fiche n'est faisable avec le stock actuel. Choisis quand même un plat :"}</p>
    ${sug.length ? `<ul class="h-sugg">${sug.map((x) => `<li><span><b>${esc(x.r.name)}</b>${x.urgent.length ? `<small>${x.urgent.slice(0, 3).map((p) => `${esc(p.name)} (${esc(soonLabel(p))})`).join(", ")}</small>` : x.r.price ? `<small>${esc(fmtPrice(x.r.price))}</small>` : ""}</span><button class="btn primary small" data-sp="${esc(x.r.id)}">Choisir</button></li>`).join("")}</ul>` : ""}
    <button type="button" class="btn ghost small iv-ai" id="sp-ai">${svg("spark")}Idées de l'IA</button>
    <form class="o-addp" id="sp-other"><select id="sp-sel" aria-label="Autre plat"><option value="">Autre plat…</option>${plats.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("")}</select><button class="btn ghost small">Choisir</button></form>
    ${changing ? `<div class="btns"><button type="button" class="btn ghost small" id="sp-none">Pas de plat du jour aujourd'hui</button></div>` : ""}`;
}

function wireSpPicker(el, box) {
  const pick = async (rid) => {
    const r = recipeOf(rid); if (!r) return;
    const { error } = await sb.from("daily_specials").upsert({ restaurant_id: state.rid, day: todayStr(), recipe_id: rid, name: r.name, price: r.price }, { onConflict: "restaurant_id,day" });
    if (error) return toast(frError(error));
    toast(`Plat du jour : ${r.name}`); renderHome(el);
  };
  box.querySelectorAll("[data-sp]").forEach((b) => b.addEventListener("click", () => { b.disabled = true; pick(b.dataset.sp); }));
  box.querySelector("#sp-other")?.addEventListener("submit", (e) => { e.preventDefault(); const v = box.querySelector("#sp-sel").value; if (!v) return toast("Choisis un plat dans la liste"); pick(v); });
  box.querySelector("#sp-ai")?.addEventListener("click", (e) => aiIdeas(el, box, e.currentTarget));
  box.querySelector("#sp-none")?.addEventListener("click", async () => {
    const { error } = await sb.from("daily_specials").delete().eq("restaurant_id", state.rid).eq("day", todayStr());
    if (error) return toast(frError(error));
    renderHome(el);
  });
}

/* Les 4 chiffres du patron */
function homeStats(d) {
  const month = todayStr().slice(0, 7);
  const spent = ord.orders.filter((o) => o.status === "recue" && o.received_at && o.received_at.slice(0, 7) === month).reduce((t, o) => t + Number(o.total || 0), 0);
  let planned = 0, done = 0;
  if (d) {
    planned = d.shifts.reduce((t, s) => t + shiftHours(s), 0);
    const mon = ymd(mondayOf(new Date())), sun = ymd(addDays(mondayOf(new Date()), 6));
    done = d.entries.filter((e) => { const k = ymd(new Date(e.clock_in)); return k >= mon && k <= sun; }).reduce((t, e) => t + ((e.clock_out ? new Date(e.clock_out) : new Date()) - new Date(e.clock_in)) / 3600000, 0);
  }
  const pcts = fic.recipes.filter((r) => r.kind === "plat").map(ratioOf).filter((x) => x.pct != null && x.total > 0).map((x) => x.pct);
  const avg = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null;
  let value = 0, noPrice = 0;
  for (const p of stock.products) { if (p.total <= 0) continue; if (p.price == null) noPrice++; else value += p.total * Number(p.price); }
  const tile = (label, val, sub, href) => `<a class="h-stat" href="${href}"><small>${label}</small><strong>${val}</strong>${sub ? `<span>${sub}</span>` : ""}</a>`;
  return `<div class="h-stats">
    ${tile("Dépenses du mois", esc(fmtPrice(spent)), "commandes reçues", "#commandes")}
    ${tile("Heures cette semaine", esc(fmtH(done)), `pointées sur ${esc(fmtH(planned))} prévues`, "#planning")}
    ${tile("Coût matière moyen", avg == null ? "—" : `<span class="${avg > costTarget() ? "neg" : "pos"}">${esc(fmtPct(avg))}</span>`, avg == null ? "pas encore de plat avec prix" : `objectif ${esc(fmtPct(costTarget()))}`, "#fiches")}
    ${tile("Valeur du stock", esc(fmtPrice(value)), noPrice ? `${noPrice} produit${noPrice > 1 ? "s" : ""} sans prix` : "au prix d'achat", "#stock")}
  </div>`;
}

/* ---------- Champs plus jolis : calendrier, heures, listes de propositions ---------- */
const normTxt = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const fmtLongDate = (v) => { if (!v) return ""; const d = parseYmd(v); return d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined }); };
const fmtHM = (v) => { if (!v) return ""; const [h, m] = v.split(":"); return `${Number(h)} h ${m}`; };
let kzPop = null;
function closePop() {
  if (!kzPop) return;
  const p = kzPop; kzPop = null;
  if (p.panel) {
    p.stop(); p.classList.add("out"); setTimeout(() => p.remove(), 220);
    if (p.back?.isConnected) p.back.focus({ preventScroll: true });
    return;
  }
  p.remove(); document.removeEventListener("pointerdown", popOutside, true); window.removeEventListener("resize", popMoved); window.removeEventListener("scroll", popMoved, true);
}
/* Panneau qui monte du bas : listes de choix, dates et heures */
function openPanel(title, back) {
  closePop();
  const v = document.createElement("div"), vv = window.visualViewport;
  v.className = "kz-veil";
  v.innerHTML = `<div class="kz-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1"><div class="kz-grab"><i></i><div><b>${esc(title)}</b><button type="button" class="kz-x" aria-label="Fermer">×</button></div></div><div class="kz-body"></div></div>`;
  document.body.appendChild(v); kzPop = v;
  const box = v.querySelector(".kz-panel"), grab = v.querySelector(".kz-grab"), body = v.querySelector(".kz-body");
  /* Le clavier du téléphone ne doit pas cacher le panneau */
  const fit = () => { if (vv) { v.style.top = vv.offsetTop + "px"; v.style.height = vv.height + "px"; } };
  fit(); vv?.addEventListener("resize", fit); vv?.addEventListener("scroll", fit);
  v.panel = true; v.back = back; v.body = body;
  v.stop = () => { vv?.removeEventListener("resize", fit); vv?.removeEventListener("scroll", fit); };
  v.addEventListener("click", (e) => { if (e.target === v || e.target.closest(".kz-x")) closePop(); });
  /* La page derrière ne bouge pas */
  const still = (e) => { const l = e.target.closest(".kz-opts, .kz-body"); if (!l || l.scrollHeight <= l.clientHeight) e.preventDefault(); };
  v.addEventListener("wheel", still, { passive: false }); v.addEventListener("touchmove", still, { passive: false });
  /* On peut le tirer vers le bas pour le fermer */
  let y0 = null;
  grab.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; y0 = e.clientY; grab.setPointerCapture(e.pointerId); box.style.transition = "none"; });
  grab.addEventListener("pointermove", (e) => { if (y0 !== null) box.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  const drop = (e) => { if (y0 === null) return; const d = e.clientY - y0; y0 = null; box.style.transition = ""; if (d > 80 && e.type === "pointerup") closePop(); else box.style.transform = ""; };
  grab.addEventListener("pointerup", drop); grab.addEventListener("pointercancel", drop);
  v.menuKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); return closePop(); }
    if (e.key !== "Tab") return;
    const f = [...box.querySelectorAll("button:not(:disabled), input")], i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
  };
  box.focus({ preventScroll: true });
  return v;
}
const labelOf = (el, alt) => {
  const l = el.closest("label"), t = l && [...l.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean)[0];
  return t || el.getAttribute("aria-label") || alt;
};
/* La page bouge sous le menu : on le ferme, sauf si on est en train d'écrire dedans */
function popMoved(e) { if (kzPop && !kzPop.contains(document.activeElement) && !(e.target instanceof Node && kzPop.contains(e.target))) closePop(); }
function popOutside(e) { if (kzPop && !kzPop.contains(e.target) && !e.target.closest(".kz-pick, select")) closePop(); }
function openPop(anchor, html, wire) {
  closePop();
  const p = document.createElement("div");
  p.className = "kz-pop"; p.innerHTML = html;
  document.body.appendChild(p); kzPop = p;
  const r = anchor.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 16);
  p.style.width = w + "px";
  p.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + "px";
  const h = p.offsetHeight, below = window.innerHeight - r.bottom;
  p.style.top = (below > h + 12 || below > r.top ? r.bottom + 6 : r.top - h - 6) + "px";
  wire(p);
  setTimeout(() => { document.addEventListener("pointerdown", popOutside, true); if (kzPop === p) { window.addEventListener("resize", popMoved); window.addEventListener("scroll", popMoved, true); } });
  return p;
}
const setVal = (input, v) => { input.value = v; input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); };

/* Calendrier */
function calHtml(y, m, val, min) {
  const first = new Date(y, m, 1), start = (first.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), today = todayStr();
  let cells = "";
  for (let i = 0; i < start; i++) cells += `<span></span>`;
  for (let d = 1; d <= n; d++) {
    const k = ymd(new Date(y, m, d)), off = min && k < min;
    cells += `<button type="button" data-d="${k}" class="${k === val ? "on" : ""} ${k === today ? "today" : ""}" ${off ? "disabled" : ""}>${d}</button>`;
  }
  return `<div class="kz-cal-h"><button type="button" class="kz-nav" data-m="-1" aria-label="Mois précédent">‹</button><b>${MOIS[m]} ${y}</b><button type="button" class="kz-nav" data-m="1" aria-label="Mois suivant">›</button></div>
    <div class="kz-cal-w"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span></div><div class="kz-cal">${cells}</div>`;
}
function openCal(btn, input) {
  const base = input.value ? parseYmd(input.value) : input.min && input.min > todayStr() ? parseYmd(input.min) : new Date();
  let y = base.getFullYear(), m = base.getMonth();
  const draw = (p) => {
    p.innerHTML = calHtml(y, m, input.value, input.min) + `<div class="kz-pop-f">${input.required ? "" : `<button type="button" class="linkbtn" data-clear>Effacer</button>`}${!input.min || input.min <= todayStr() ? `<button type="button" class="linkbtn" data-d="${todayStr()}">Aujourd'hui</button>` : ""}</div>`;
    p.querySelectorAll(".kz-nav").forEach((b) => b.addEventListener("click", () => { m += Number(b.dataset.m); if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(p); }));
    p.querySelectorAll("[data-d]").forEach((b) => b.addEventListener("click", () => { setVal(input, b.dataset.d); closePop(); }));
    p.querySelector("[data-clear]")?.addEventListener("click", () => { setVal(input, ""); closePop(); });
  };
  draw(openPanel(labelOf(input, "Choisir une date"), btn).body);
}
/* Heures */
function openClock(btn, input) {
  const [ch, cm] = (input.value || "").split(":");
  let h = ch ?? "", mi = cm ?? "00";
  const draw = (p) => {
    const hours = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5];
    p.innerHTML = `<p class="kz-lbl">Heure</p><div class="kz-hours">${hours.map((x) => { const k = String(x).padStart(2, "0"); return `<button type="button" data-h="${k}" class="${k === h ? "on" : ""}" aria-label="${x} heures">${x}</button>`; }).join("")}</div>
      <p class="kz-lbl">Minutes</p><div class="kz-mins">${["00", "15", "30", "45"].map((k) => `<button type="button" data-mi="${k}" class="${k === mi ? "on" : ""}">${k}</button>`).join("")}</div>
      <div class="kz-pop-f">${input.required ? "" : `<button type="button" class="linkbtn" data-clear>Effacer</button>`}<button type="button" class="btn primary small" data-ok ${h === "" ? "disabled" : ""}>OK</button></div>`;
    p.querySelectorAll("[data-h]").forEach((b) => b.addEventListener("click", () => { h = b.dataset.h; draw(p); }));
    p.querySelectorAll("[data-mi]").forEach((b) => b.addEventListener("click", () => { mi = b.dataset.mi; if (h !== "") { setVal(input, `${h}:${mi}`); closePop(); } else draw(p); }));
    p.querySelector("[data-ok]").addEventListener("click", () => { setVal(input, `${h}:${mi}`); closePop(); });
    p.querySelector("[data-clear]")?.addEventListener("click", () => { setVal(input, ""); closePop(); });
  };
  draw(openPanel(labelOf(input, "Choisir l'heure"), btn).body);
}
/* Remplace les champs date et heure du navigateur par les nôtres */
function enhanceFields(root = document) {
  root.querySelectorAll('input[type="date"]:not(.kz-done), input[type="time"]:not(.kz-done)').forEach((input) => {
    input.classList.add("kz-done");
    const isDate = input.type === "date";
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "kz-pick " + (isDate ? "kz-date" : "kz-time");
    const ph = isDate ? "Choisir une date" : "Choisir l'heure";
    const show = () => { btn.innerHTML = `${svg(isDate ? "cal" : "clock")}<span class="${input.value ? "" : "ph"}">${esc(input.value ? (isDate ? fmtLongDate(input.value) : fmtHM(input.value)) : ph)}</span>`; };
    show();
    input.addEventListener("change", show); input.addEventListener("input", show);
    input.after(btn); input.classList.add("kz-real");
    btn.addEventListener("click", () => (isDate ? openCal(btn, input) : openClock(btn, input)));
    const lbl = input.closest("label");
    if (isDate && lbl && /DLC|limite/i.test(lbl.textContent)) {
      const q = document.createElement("span");
      q.className = "kz-quick";
      q.innerHTML = [[1, "Demain"], [3, "Dans 3 j"], [7, "1 semaine"], [30, "1 mois"]].map(([n, t]) => { const d = new Date(); d.setDate(d.getDate() + n); return `<button type="button" data-q="${ymd(d)}">${t}</button>`; }).join("");
      q.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); setVal(input, b.dataset.q); }));
      btn.after(q);
    }
  });
}
new MutationObserver(() => { clearTimeout(enhanceFields.t); enhanceFields.t = setTimeout(() => enhanceFields(), 0); }).observe(document.documentElement, { childList: true, subtree: true });

/* Menus déroulants : le nôtre à la place de celui du navigateur */
function openMenu(sel, touch) {
  if (sel.disabled || !sel.options.length) return;
  const long = sel.options.length > 8;
  let at = -1;
  const p = openPanel(labelOf(sel, "Choisir"), sel);
  p.classList.add("kz-menu"); p.classList.toggle("long", long);
  p.body.innerHTML = `${long ? `<div class="kz-find">${svg("search")}<input type="text" placeholder="Chercher" aria-label="Chercher dans la liste" autocomplete="off" spellcheck="false"></div>` : ""}<div class="kz-opts" role="listbox"></div>`;
  const box = p.querySelector(".kz-opts"), find = p.querySelector("input");
  const btns = () => [...box.querySelectorAll("button:not(:disabled)")];
  const mark = (i) => { const b = btns(); if (!b.length) { at = -1; return; } at = (i + b.length) % b.length; b.forEach((x, n) => x.classList.toggle("on", n === at)); b[at].scrollIntoView({ block: "nearest" }); };
  const draw = (q = "") => {
    let html = "", group = null;
    [...sel.options].forEach((o, i) => {
      if (o.hidden || (o.value === "" && o.text.endsWith("…")) || (q && !normTxt(o.text).includes(q))) return;
      const g = o.parentElement.tagName === "OPTGROUP" ? o.parentElement.label : null;
      if (g !== group) { group = g; if (g) html += `<p>${esc(g)}</p>`; }
      const on = i === sel.selectedIndex;
      html += `<button type="button" role="option" tabindex="-1" data-i="${i}" aria-selected="${on}" class="${o.value === "" ? "ph" : ""}" ${o.disabled ? "disabled" : ""}><span>${esc(o.text)}</span>${on ? svg("check") : ""}</button>`;
    });
    box.innerHTML = html || `<p>Rien à ce nom.</p>`;
    mark(q ? 0 : Math.max(0, btns().findIndex((b) => Number(b.dataset.i) === sel.selectedIndex)));
  };
  const close = () => { closePop(); if (sel.isConnected) sel.focus({ preventScroll: true }); };
  const pick = (b) => { if (!b) return; const i = Number(b.dataset.i), changed = i !== sel.selectedIndex; close(); if (changed) { sel.selectedIndex = i; sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); } };
  p.menuFor = sel;
  p.menuKey = (e) => {
    const k = e.key;
    if (k === "ArrowDown") mark(at + 1); else if (k === "ArrowUp") mark(at - 1); else if (k === "Home" && !find) mark(0); else if (k === "End" && !find) mark(-1);
    else if (k === "Enter" || (k === " " && !find)) pick(btns()[at]);
    else if (k === "Escape") close();
    else if (k === "Tab") close();
    else if (!find && k.length === 1 && !e.ctrlKey && !e.metaKey) { const b = btns(), n = b.findIndex((x, i) => i > at && normTxt(x.textContent).startsWith(normTxt(k))); mark(n >= 0 ? n : Math.max(0, b.findIndex((x) => normTxt(x.textContent).startsWith(normTxt(k))))); }
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  };
  box.addEventListener("click", (e) => pick(e.target.closest("button")));
  box.addEventListener("pointermove", (e) => { const n = btns().indexOf(e.target.closest("button")); if (n >= 0 && n !== at) { at = n; btns().forEach((x, i) => x.classList.toggle("on", i === n)); } });
  find?.addEventListener("input", () => draw(normTxt(find.value.trim())));
  draw(); mark(at);
  if (find && !touch) find.focus({ preventScroll: true });
}
const toggleMenu = (sel, touch) => { if (kzPop?.menuFor === sel) return closePop(); sel.focus({ preventScroll: true }); openMenu(sel, touch); };
document.addEventListener("mousedown", (e) => { const s = e.target.closest?.("select"); if (!s || e.button) return; e.preventDefault(); toggleMenu(s); }, true);
let selTouch = null;
document.addEventListener("touchstart", (e) => { const s = e.target.closest?.("select"), t = e.touches[0]; selTouch = s ? { s, x: t.clientX, y: t.clientY } : null; }, { capture: true, passive: true });
document.addEventListener("touchend", (e) => {
  if (!selTouch) return;
  const { s, x, y } = selTouch, t = e.changedTouches[0]; selTouch = null;
  if (Math.hypot(t.clientX - x, t.clientY - y) > 10) return;
  e.preventDefault(); toggleMenu(s, true);
}, { capture: true, passive: false });
document.addEventListener("keydown", (e) => {
  if (kzPop?.menuKey) return kzPop.menuKey(e);
  if (e.target.tagName === "SELECT" && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openMenu(e.target); }
}, true);

/* Liste de propositions sous un champ texte (tu tapes « marg », ça propose « Margarine ») */
function combo(input, getItems, onPick) {
  input.setAttribute("autocomplete", "off");
  input.removeAttribute("list");
  let idx = -1, items = [];
  const draw = () => {
    const q = normTxt(input.value.trim());
    const all = getItems();
    items = (q ? all.filter((x) => normTxt(x.label).split(/[\s'’-]+/).some((w) => w.startsWith(q)) || normTxt(x.label).startsWith(q)).concat(all.filter((x) => !normTxt(x.label).startsWith(q) && normTxt(x.label).includes(q) && !normTxt(x.label).split(/[\s'’-]+/).some((w) => w.startsWith(q)))) : all).slice(0, 8);
    if (!items.length || (items.length === 1 && normTxt(items[0].label) === q)) return closePop();
    idx = -1;
    const p = openPop(input, "", (pp) => {
      pp.classList.add("kz-list");
      pp.innerHTML = items.map((x, i) => `<button type="button" data-i="${i}"><span>${esc(x.label)}</span>${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</button>`).join("");
      pp.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("pointerdown", (e) => { e.preventDefault(); pick(Number(b.dataset.i)); }));
    });
    p.style.width = Math.min(input.offsetWidth, window.innerWidth - 16) + "px";
  };
  const pick = (i) => { const x = items[i]; if (!x) return; input.value = x.label; closePop(); onPick && onPick(x); input.dispatchEvent(new Event("change", { bubbles: true })); };
  input.addEventListener("input", draw);
  input.addEventListener("focus", () => { if (input.value.trim()) draw(); });
  input.addEventListener("blur", () => setTimeout(() => { if (kzPop?.classList.contains("kz-list")) closePop(); }, 120));
  input.addEventListener("keydown", (e) => {
    if (!kzPop?.classList.contains("kz-list")) return;
    const bs = kzPop.querySelectorAll("[data-i]");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); idx = (idx + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length; bs.forEach((b, i) => b.classList.toggle("on", i === idx)); }
    else if (e.key === "Enter" && idx >= 0) { e.preventDefault(); pick(idx); }
    else if (e.key === "Escape") { e.stopPropagation(); closePop(); }
  });
}

/* Produits courants en restauration : le nom, l'unité et le type de zone */
const CATALOG = (`Abricot|kg|frais;Agneau (épaule)|kg|frais;Ail|kg|sec;Amandes|kg|sec;Ananas|pièce|frais;Anchois|kg|frais;Aneth|botte|frais;Artichaut|pièce|frais;Asperges vertes|botte|frais;Aubergine|kg|frais;Avocat|pièce|frais;Bacon|kg|frais;Baguette|pièce|sec;Banane|kg|frais;Basilic|botte|frais;Betterave|kg|frais;Beurre doux|kg|frais;Beurre demi-sel|kg|frais;Bière pression|L|bar;Bière bouteille|bouteille|bar;Bœuf haché|kg|frais;Bœuf (entrecôte)|kg|frais;Bœuf (bavette)|kg|frais;Brocoli|kg|frais;Burrata|pièce|frais;Cabillaud|kg|frais;Café en grains|kg|sec;Canard (magret)|kg|frais;Carotte|kg|frais;Céleri|kg|frais;Cèpes|kg|frais;Champignons de Paris|kg|frais;Chapelure|kg|sec;Chocolat noir|kg|sec;Chou-fleur|pièce|frais;Ciboulette|botte|frais;Citron|pièce|frais;Citron vert|pièce|frais;Coca-Cola|bouteille|bar;Comté|kg|frais;Concombre|pièce|frais;Coriandre|botte|frais;Courgette|kg|frais;Crème fraîche épaisse|L|frais;Crème liquide 35 %|L|frais;Crevettes|kg|congel;Dorade|kg|frais;Échalote|kg|sec;Emmental râpé|kg|frais;Endive|kg|frais;Épinards|kg|frais;Estragon|botte|frais;Farine T45|kg|sec;Farine T55|kg|sec;Fenouil|kg|frais;Feta|kg|frais;Fraises|kg|frais;Framboises|kg|frais;Frites surgelées|kg|congel;Fromage blanc|kg|frais;Gélatine|boîte|sec;Gingembre|kg|frais;Glace vanille|L|congel;Gruyère râpé|kg|frais;Haricots verts|kg|frais;Huile d'olive|L|sec;Huile de tournesol|L|sec;Huile de friture|L|sec;Jambon blanc|kg|frais;Jambon cru|kg|frais;Jus d'orange|L|bar;Lait entier|L|frais;Lait demi-écrémé|L|frais;Lardons|kg|frais;Laitue|pièce|frais;Lentilles|kg|sec;Levure|boîte|sec;Limonade|bouteille|bar;Mâche|kg|frais;Maïzena|kg|sec;Mangue|pièce|frais;Margarine|kg|frais;Mascarpone|kg|frais;Mayonnaise|kg|frais;Menthe|botte|frais;Miel|kg|sec;Moules|kg|frais;Moutarde|kg|sec;Mozzarella|kg|frais;Navet|kg|frais;Noix|kg|sec;Œufs|pièce|frais;Oignon|kg|sec;Oignon rouge|kg|sec;Olives|kg|sec;Orange|kg|frais;Pain burger|pièce|sec;Pain de mie|pièce|sec;Parmesan|kg|frais;Pâte feuilletée|pièce|frais;Pâte brisée|pièce|frais;Pâtes (penne)|kg|sec;Pâtes (spaghetti)|kg|sec;Persil|botte|frais;Petits pois|kg|congel;Piment d'Espelette|boîte|sec;Poireau|kg|frais;Poivre noir|kg|sec;Poivron|kg|frais;Pomme|kg|frais;Pommes de terre|kg|sec;Porc (filet mignon)|kg|frais;Potiron|kg|frais;Poulet (filets)|kg|frais;Poulet entier|pièce|frais;Radis|botte|frais;Riz|kg|sec;Riz arborio|kg|sec;Roquefort|kg|frais;Romarin|botte|frais;Roquette|kg|frais;Saint-Marcellin|pièce|frais;Salade|pièce|frais;Saumon|kg|frais;Saumon fumé|kg|frais;Sel fin|kg|sec;Sel de Guérande|kg|sec;Sirop|bouteille|bar;Sucre|kg|sec;Sucre glace|kg|sec;Tomates|kg|frais;Tomates cerises|kg|frais;Tomates concassées|boîte|sec;Thon|kg|frais;Thym|botte|frais;Veau|kg|frais;Vin blanc|bouteille|bar;Vin rouge|bouteille|bar;Vin rosé|bouteille|bar;Vinaigre balsamique|L|sec;Vinaigre de vin|L|sec;Yaourt nature|pièce|frais;Eau minérale|bouteille|bar;Eau gazeuse|bouteille|bar;Cacao|kg|sec;Noix de coco râpée|kg|sec;Vanille (gousse)|pièce|sec;Crème anglaise|L|frais;Glaçons|kg|congel;Gnocchis|kg|frais;Ravioles|kg|frais;Chorizo|kg|frais;Merguez|kg|frais;Saucisse|kg|frais;Steak haché|pièce|congel;Calamars|kg|congel;Gambas|kg|congel;Pistaches|kg|sec;Raisins secs|kg|sec;Câpres|kg|sec;Cornichons|kg|sec;Ketchup|kg|sec;Sauce soja|L|sec;Pesto|kg|frais;Chèvre (bûche)|pièce|frais;Camembert|pièce|frais;Reblochon|pièce|frais;Ricotta|kg|frais`).split(";").map((s) => { const [name, unit, zone] = s.split("|"); return { label: name, unit, zone }; });
const ZONE_SUB = { frais: "frigo", sec: "réserve", congel: "congélateur", bar: "bar" };
/* Devine l'unité d'après le nom, si on n'a rien choisi */
function guessUnit(name) {
  const n = normTxt(name);
  const hit = CATALOG.find((c) => normTxt(c.label) === n);
  if (hit) return hit.unit;
  if (/\b(lait|creme|huile|jus|vinaigre|sirop|biere pression|bouillon|fond)\b/.test(n)) return "L";
  if (/\b(vin|biere|soda|coca|eau|bouteille|champagne)\b/.test(n)) return "bouteille";
  if (/\b(oeufs?|œufs?|citrons?|avocats?|pains?|burger|yaourts?|pieces?)\b/.test(n)) return "pièce";
  if (/\b(persil|basilic|menthe|thym|ciboulette|coriandre|aneth|estragon|romarin|radis)\b/.test(n)) return "botte";
  if (/\b(boite|conserve|epices?)\b/.test(n)) return "boîte";
  return null;
}
function zoneFor(kind) {
  const re = { frais: /frigo|chambre froide|frais|froid(?!.*neg)/i, congel: /cong|surgel|n[ée]gati/i, sec: /r[ée]serve|sec|[ée]picerie|placard/i, bar: /bar|boisson|cave/i }[kind];
  return re ? stock.zones.find((z) => re.test(z.name))?.id || "" : "";
}
/* Champ avec l'unité au bout (« 2 | kg ») */
const unitInput = (id, unit, attrs = "") => `<span class="kz-u"><input id="${id}" inputmode="decimal" ${attrs}><b data-u-for="${id}">${esc(unit)}</b></span>`;

/* Lire un code-barres dans un formulaire, sans le quitter */
function scanInto(box, input, after) {
  const holder = document.createElement("div");
  holder.className = "kz-scan";
  holder.innerHTML = `<div id="kz-scan-r" class="qr-box"><p class="hint">Ouverture de l'appareil photo…</p></div><button type="button" class="btn ghost small">Arrêter</button>`;
  (after || input.closest("label")).after(holder);
  let scanner = null, done = false;
  const stop = () => { done = true; if (scanner) scanner.stop().catch(() => {}); holder.remove(); };
  holder.querySelector("button").addEventListener("click", stop);
  loadScanner().then(() => {
    if (done) return;
    const F = window.Html5QrcodeSupportedFormats;
    scanner = new window.Html5Qrcode("kz-scan-r", { formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128], verbose: false });
    return scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 240, height: 120 } }, (txt) => { setVal(input, String(txt).replace(/\D/g, "")); toast("Code-barres lu"); stop(); }, () => {});
  }).catch((e) => { holder.querySelector("#kz-scan-r").innerHTML = `<p class="error">${esc(/Permission|NotAllowed/i.test(String(e)) ? "L'appareil photo est bloqué. Autorise-le dans les réglages du navigateur." : "Pas d'appareil photo disponible.")}</p>`; });
  return stop;
}

/* ---------- Formules et paiement ---------- */
const PLANS = {
  essentiel: { name: "Essentiel", mois: 19, an: 190, text: "Stock, commandes, menu et coût des plats, planning et accueil, pour toute l'équipe." },
  pro: { name: "Pro", mois: 39, an: 390, text: "Tout Essentiel, plus l'IA : factures lues en photo et idées de plat du jour." }
};
const fmtPrix = (n) => n.toLocaleString("fr-FR") + " €";
function accessOf(r = resto()) {
  if (!r) return "fini";
  if (r.plan === "gratuit" || r.is_demo) return "pro";
  const now = Date.now();
  if (r.plan === "essai") return r.trial_ends_at && new Date(r.trial_ends_at) > now ? "pro" : "fini";
  if ((r.sub_status === "active" || r.sub_status === "past_due") && (!r.paid_until || new Date(r.paid_until) > now - 3 * 864e5)) return r.plan;
  if (r.paid_until && new Date(r.paid_until) > now) return r.plan;
  return "fini";
}
const trialDays = (r = resto()) => Math.max(0, Math.ceil((new Date(r.trial_ends_at) - Date.now()) / 864e5));
let planPeriod = "mois";

function planCards(current = null) {
  return `<div class="pl-period" role="group" aria-label="Paiement"><button type="button" data-per="mois" aria-pressed="${planPeriod === "mois"}">Au mois</button><button type="button" data-per="an" aria-pressed="${planPeriod === "an"}">À l'année <span class="tag ok">2 mois offerts</span></button></div>
    <div class="plan-cards">${Object.entries(PLANS).map(([id, p]) => `<div class="plan-card ${id === "pro" ? "best" : ""}">
      <h4>${p.name}${id === "pro" ? ` <span class="tag info">avec l'IA</span>` : ""}</h4>
      <p class="plan-price"><strong>${fmtPrix(planPeriod === "an" ? p.an : p.mois)}</strong><span>${planPeriod === "an" ? "par an" : "par mois"}</span></p>
      <p class="hint" style="margin:0">${p.text}</p>
      ${current === id ? `<span class="tag ok">Ta formule</span>` : `<button class="btn ${id === "pro" ? "primary" : "ghost"}" data-plan="${id}">Choisir ${p.name}</button>`}
    </div>`).join("")}</div>
    <p class="hint" style="margin:0">Par restaurant, pour toute l'équipe. Sans engagement : tu arrêtes quand tu veux. TVA non applicable, art. 293 B du CGI.</p>`;
}
function wirePlanCards(box, redraw) {
  box.querySelectorAll("[data-per]").forEach((b) => b.addEventListener("click", () => { planPeriod = b.dataset.per; redraw(); }));
  box.querySelectorAll("[data-plan]").forEach((b) => b.addEventListener("click", () => openBilling(b, { action: "checkout", plan: b.dataset.plan, period: planPeriod })));
}
async function openBilling(btn, payload) {
  const txt = btn.textContent;
  btn.disabled = true; btn.textContent = "Ouverture…";
  try {
    const { data, error } = await sb.functions.invoke("kuizo-paiement", { body: { restaurant_id: state.rid, ...payload } });
    let msg = data?.error;
    if (error) { msg = "Le paiement en ligne arrive très bientôt."; try { const b = await error.context.json(); if (b?.error) msg = b.error; } catch { /* vide */ } }
    if (msg || !data?.url) throw new Error(msg || "Le paiement n'a pas pu s'ouvrir.");
    location.href = data.url;
  } catch (e) {
    toast(e.message); btn.disabled = false; btn.textContent = txt;
  }
}

/* Quand l'essai est fini et qu'il n'y a pas d'abonnement */
function renderPaywall(el) {
  const isP = myRole() === "patron";
  const draw = () => {
    el.innerHTML = `<div class="page-head"><div><h1>L'essai gratuit est terminé</h1><p>${esc(resto()?.name)} · tes données sont gardées</p></div></div>
      ${isP ? `<div class="card stack">${planCards()}</div>
        <p class="hint">Tu as un code ? Entre-le dans les <a href="#reglages">réglages</a>.</p>`
        : `<div class="card empty" style="padding:28px"><strong>Kuizo est en pause</strong><span>Le patron doit choisir une formule pour que toute l'équipe retrouve Kuizo.</span></div>`}`;
    if (isP) wirePlanCards(el, draw);
  };
  draw();
}

/* Carte « Ta formule » des réglages */
function formulaCard() {
  const r = resto(), acc = accessOf(r);
  let head;
  if (r.plan === "gratuit") head = `<p style="margin:0"><span class="tag ok">Gratuit à vie</span></p><p class="hint" style="margin:0">${esc(r.name)} ne paiera jamais Kuizo.</p>`;
  else if (r.is_demo) head = `<p style="margin:0"><span class="tag info">Resto démo</span></p>`;
  else if (r.plan === "essai" && acc === "pro") head = `<p style="margin:0"><span class="tag info">Essai gratuit</span> encore <b>${trialDays(r)} jour${trialDays(r) > 1 ? "s" : ""}</b>, jusqu'au ${esc(new Date(r.trial_ends_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))}.</p><p class="hint" style="margin:0">Tout est compris pendant l'essai. Choisis ta formule quand tu veux.</p>`;
  else if (acc === "fini") head = `<p style="margin:0"><span class="tag bad">${r.plan === "essai" ? "Essai terminé" : "Abonnement arrêté"}</span></p>`;
  else head = `<p style="margin:0"><span class="tag ok">Formule ${esc(PLANS[r.plan]?.name || r.plan)}</span> ${r.billing_period === "an" ? `${fmtPrix(PLANS[r.plan].an)} par an` : `${fmtPrix(PLANS[r.plan].mois)} par mois`}</p>
    ${r.sub_status === "past_due" ? `<p class="error" style="margin:0">Le dernier paiement n'est pas passé. Mets à jour ta carte.</p>` : r.paid_until ? `<p class="hint" style="margin:0">Payé jusqu'au ${esc(new Date(r.paid_until).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }))}.</p>` : ""}
    <button type="button" class="btn ghost" id="s-portal">Gérer mon abonnement</button>`;
  const choose = r.plan !== "gratuit" && !r.is_demo && !r.stripe_subscription_id ? `<div id="s-plans">${planCards(null)}</div>` : r.plan === "essentiel" && acc !== "fini" ? `<p class="hint" style="margin:0">Tu veux l'IA ? Passe en Pro depuis « Gérer mon abonnement ».</p>` : "";
  return `<div class="card" id="f-formule"><div class="set-h"><h3>Ta formule</h3>${head}</div>
    <div class="set-b">${choose}
    ${r.plan !== "gratuit" ? `<form class="set-code" id="f-code"><label class="field">Tu as un code ?<input id="s-code" maxlength="40" autocomplete="off" autocapitalize="characters" placeholder="KUIZO-XXXX-XXXX-XXXX"></label><button class="btn ghost">Valider le code</button></form>` : ""}</div></div>`;
}
function wireFormulaCard(el) {
  const box = el.querySelector("#f-formule"); if (!box) return;
  const plans = box.querySelector("#s-plans");
  if (plans) { const redraw = () => { plans.innerHTML = planCards(null); wirePlanCards(plans, redraw); }; wirePlanCards(plans, redraw); }
  box.querySelector("#s-portal")?.addEventListener("click", (e) => openBilling(e.currentTarget, { action: "portal" }));
}

/* ---------- Pages légales (publiques) ---------- */
// À compléter dès que la micro-entreprise est créée
const LEGAL = { editeur: "", siret: "", adresse: "", email: "", statut: "Entrepreneur individuel (micro-entreprise)" };
const LEGAL_PAGES = { "mentions-legales": "Mentions légales", cgv: "Conditions générales de vente et d'utilisation", confidentialite: "Confidentialité et données personnelles" };
const lg = (v) => v ? esc(v) : `<mark>à compléter</mark>`;
function renderLegal(id) {
  const body = {
    "mentions-legales": `
      <h2>Éditeur du site</h2>
      <p>Kuizo est édité par ${lg(LEGAL.editeur)}, ${esc(LEGAL.statut)}.<br>SIRET : ${lg(LEGAL.siret)}<br>Adresse : ${lg(LEGAL.adresse)}<br>Contact : ${lg(LEGAL.email)}<br>Directeur de la publication : ${lg(LEGAL.editeur)}</p>
      <p>TVA non applicable, article 293 B du Code général des impôts.</p>
      <h2>Hébergement</h2>
      <p>Le site est hébergé par GitHub Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis (pages.github.com).</p>
      <p>Les données de l'appli (comptes, restaurants, stock, planning…) sont hébergées par Supabase Inc. (supabase.com).</p>
      <h2>Propriété</h2>
      <p>Le nom Kuizo, le logo, les textes et le code du site appartiennent à l'éditeur. Toute copie sans accord est interdite.</p>`,
    cgv: `
      <p class="hint">Dernière mise à jour : décembre 2026</p>
      <h2>1. Ce qu'est Kuizo</h2>
      <p>Kuizo est un logiciel en ligne pour les restaurants : stock, commandes, menu et coût des plats, planning de l'équipe et, dans la formule Pro, des fonctions d'intelligence artificielle (lecture de factures, idées de plats). Il s'adresse aux professionnels de la restauration.</p>
      <h2>2. Compte</h2>
      <p>Pour utiliser Kuizo, il faut créer un compte avec une adresse e-mail valide. La personne qui crée un restaurant en devient le patron : elle invite son équipe et choisit ce que chacun voit. Chacun garde son mot de passe secret et reste responsable de ce qui est fait avec son compte.</p>
      <h2>3. Essai gratuit</h2>
      <p>Chaque nouveau restaurant a 14 jours d'essai gratuit, avec toutes les fonctions, sans carte bancaire. À la fin de l'essai, Kuizo passe en pause tant qu'aucune formule n'est choisie. Les données sont gardées.</p>
      <h2>4. Formules et prix</h2>
      <p>Essentiel : ${PLANS.essentiel.mois} € par mois ou ${PLANS.essentiel.an} € par an. Pro : ${PLANS.pro.mois} € par mois ou ${PLANS.pro.an} € par an. Les prix sont par restaurant, pour toute l'équipe. TVA non applicable, article 293 B du CGI. L'éditeur peut changer ses prix : le client est prévenu au moins 30 jours avant, et le nouveau prix ne s'applique qu'à la période suivante.</p>
      <h2>5. Paiement et durée</h2>
      <p>Le paiement se fait par carte bancaire, en ligne, par l'intermédiaire de Stripe. L'abonnement est payé d'avance et se renouvelle tout seul chaque mois ou chaque année. Le client peut l'arrêter quand il veut depuis « Gérer mon abonnement » : l'arrêt prend effet à la fin de la période déjà payée, sans remboursement de la période en cours. Si un paiement échoue, Kuizo prévient le client et peut mettre le restaurant en pause après quelques jours.</p>
      <h2>6. Droit de rétractation</h2>
      <p>Kuizo est vendu à des professionnels pour leur activité : le droit de rétractation des consommateurs ne s'applique pas.</p>
      <h2>7. L'IA</h2>
      <p>Les fonctions d'IA aident mais peuvent se tromper. Le client vérifie toujours une facture lue avant de la valider, et reste seul responsable de ses stocks, de ses prix, de ses recettes et du respect des règles d'hygiène et d'allergènes. L'usage de l'IA est limité à un montant par jour et par restaurant pour éviter les abus.</p>
      <h2>8. Disponibilité et responsabilité</h2>
      <p>L'éditeur fait au mieux pour que Kuizo marche tout le temps, sans pouvoir le garantir (maintenance, panne d'un prestataire). Kuizo est un outil d'aide : il ne remplace pas les obligations légales du restaurant (registres, affichages, droit du travail). La responsabilité de l'éditeur est limitée aux sommes payées par le client sur les 12 derniers mois.</p>
      <h2>9. Données</h2>
      <p>Les données du restaurant appartiennent au client. Elles sont traitées comme expliqué dans la page <a href="#confidentialite">Confidentialité</a>. Le client peut demander à tout moment une copie ou la suppression de ses données.</p>
      <h2>10. Fin du contrat</h2>
      <p>L'éditeur peut fermer un compte en cas d'usage frauduleux ou contraire à ces conditions, après avoir prévenu le client sauf urgence.</p>
      <h2>11. Litiges</h2>
      <p>Ces conditions suivent le droit français. En cas de désaccord, on cherche d'abord une solution à l'amiable en écrivant à ${lg(LEGAL.email)}. À défaut, les tribunaux compétents sont ceux du lieu du domicile de l'éditeur.</p>`,
    confidentialite: `
      <h2>Qui s'occupe de tes données</h2>
      <p>${lg(LEGAL.editeur)}, éditeur de Kuizo. Contact : ${lg(LEGAL.email)}.</p>
      <h2>Ce que Kuizo garde</h2>
      <p>Ton e-mail et ton prénom, les restaurants et les équipes, le stock, les commandes et factures, les plats et leurs recettes, les cartes du restaurant, le planning, les dispos, les congés et les heures pointées. Pour le paiement, Stripe garde tes informations de carte : Kuizo ne les voit jamais.</p>
      <h2>Pourquoi</h2>
      <p>Pour faire marcher l'appli (contrat), gérer l'abonnement et la facturation (contrat et obligations comptables), et garder l'appli sûre (intérêt légitime). Pas de publicité, pas de revente de données.</p>
      <h2>Qui y a accès</h2>
      <p>Dans un restaurant, chacun ne voit que ce que son rôle permet (patron, cuisine, salle). Prestataires : Supabase (hébergement des données), GitHub (hébergement du site), Stripe (paiement), Anthropic (l'IA qui lit les factures et propose des plats : seules la photo de la facture et la liste du stock lui sont envoyées, au moment où tu l'utilises), et le service d'envoi des e-mails de connexion. Certains de ces prestataires sont aux États-Unis : les transferts sont encadrés par les clauses contractuelles types de la Commission européenne.</p>
      <h2>Combien de temps</h2>
      <p>Tant que le compte existe. Après la suppression d'un compte ou d'un restaurant, les données sont effacées sous 30 jours, sauf les factures d'abonnement, gardées 10 ans pour la comptabilité.</p>
      <h2>Tes droits</h2>
      <p>Tu peux demander à voir, corriger, récupérer ou effacer tes données, ou t'opposer à un traitement, en écrivant à ${lg(LEGAL.email)}. Réponse sous un mois. Tu peux aussi te plaindre auprès de la CNIL (cnil.fr).</p>
      <h2>Cookies</h2>
      <p>Kuizo n'utilise pas de cookies de publicité ni de mesure d'audience. Il garde seulement ta connexion et tes réglages dans ton navigateur, ce qui est nécessaire pour que l'appli marche.</p>`
  }[id];
  $app.innerHTML = `<div class="legal">
    <header class="legal-nav"><a class="brand" href="#"><div class="logo-mark">${TOQUE}</div><span class="wordmark">kuizo</span></a><div><a class="btn ghost small" href="${state.session ? "#accueil" : "#"}">Retour</a></div></header>
    <article class="legal-in"><h1>${LEGAL_PAGES[id]}</h1>${body}
      <p class="hint" style="margin-top:28px">${Object.entries(LEGAL_PAGES).filter(([k]) => k !== id).map(([k, t]) => `<a href="#${k}">${t}</a>`).join(" · ")}</p></article>
  </div>`;
  window.scrollTo(0, 0);
}
const legalId = () => { const h = location.hash.slice(1); return LEGAL_PAGES[h] ? h : null; };
const legalLinks = () => Object.entries(LEGAL_PAGES).map(([k, t]) => `<a href="#${k}">${k === "cgv" ? "CGV" : t.split(" ")[0]}</a>`).join("");

/* ---------- Pages à venir ---------- */
function renderSoon(el, page) {
  el.innerHTML = `<div class="page-head"><div><h1>${page.label}</h1><p>Arrive à l'${page.soon.toLowerCase()} de la construction de Kuizo.</p></div></div>
    <div class="card empty" style="padding:28px"><div class="logo-mark big" style="background:var(--acier)">${svg(page.icon).replace("<svg", '<svg width="30" height="30" stroke="white" fill="none" stroke-width="2"')}</div><strong>Bientôt ici</strong><span style="max-width:56ch">${page.text}</span></div>`;
}

/* ---------- Équipe ---------- */
async function loadTeam() {
  const [t, i] = await Promise.all([
    sb.from("members").select("user_id, role, display_name, job_title, created_at").eq("restaurant_id", state.rid).order("created_at"),
    sb.from("invitations").select("id, email, role, display_name, job_title, created_at").eq("restaurant_id", state.rid).order("created_at")
  ]);
  if (t.error) throw t.error;
  if (i.error) throw i.error;
  state.team = t.data; state.invites = i.data;
}

async function renderTeam(el, msg = "") {
  el.innerHTML = `<div class="page-head"><div><h1>Équipe</h1><p>Invite tes employés et choisis ce que chacun peut voir.</p></div></div><p class="hint">Chargement…</p>`;
  try { await loadTeam(); } catch (e) { el.innerHTML += `<p class="error">${esc(frError(e))}</p>`; return; }
  const uid = state.session.user.id;
  const ACCES = { patron: "Accès patron (tout)", cuisine: "Accès cuisine", salle: "Accès salle" };
  const roleSelect = (cur, attrs) => `<select ${attrs} aria-label="Ce que cette personne voit">${Object.entries(ACCES).map(([k, v]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${v}</option>`).join("")}</select>`;
  const appUrl = location.origin + location.pathname;
  el.innerHTML = `<div class="page-head"><div><h1>Équipe</h1><p>Invite tes employés et choisis ce que chacun peut voir.</p></div></div>
    <div class="grid2">
      <div class="card stack">
        <h3>Inviter quelqu'un</h3>
        <form class="invite-form" id="f-inv">
          <div class="row2">
            <label class="field">Prénom<input id="i-name" maxlength="60" required placeholder="Sam"></label>
            <label class="field">E-mail<input id="i-email" type="email" required placeholder="sam@exemple.fr"></label>
          </div>
          <div class="field">Poste${posteHtml()}</div>
          <button class="btn primary">Inviter</button>
        </form>
        ${msg}
        <p class="hint" style="margin:0"><b>Cuisinier</b> : stock, commandes, menu, planning. <b>Serveur</b> : cartes, planning. Pour un autre poste (plongeur, barman…), écris-le et choisis ce que la personne voit.</p>
      </div>
      <div class="card stack">
        <h3>Membres (${state.team.length})</h3>
        <ul class="people">${state.team.map((p) => `<li>
          <div class="avatar">${esc(initials(p.display_name))}</div>
          <div class="who"><strong>${esc(p.display_name)}${p.user_id === uid ? " (toi)" : ""}</strong><small>${esc(posteOf(p))} · depuis le ${new Date(p.created_at).toLocaleDateString("fr-FR")}</small></div>
          <button class="btn ghost small m-poste" data-uid="${esc(p.user_id)}">Poste</button>
          ${roleSelect(p.role, `data-uid="${esc(p.user_id)}" class="m-role"`)}
          ${p.user_id === uid ? "" : `<button class="btn danger small m-del" data-uid="${esc(p.user_id)}" data-name="${esc(p.display_name)}">Retirer</button>`}
        </li>`).join("")}</ul>
        ${state.invites.length ? `<h3>Invitations en attente (${state.invites.length})</h3>
        <ul class="people">${state.invites.map((v) => `<li>
          <div class="avatar" style="background:var(--acier-clair);color:var(--acier)">${esc(initials(v.display_name))}</div>
          <div class="who"><strong>${esc(v.display_name)}</strong><small>${esc(v.email)}</small></div>
          <span class="role ${esc(v.role)}">${esc(posteOf(v))}</span>
          <button class="btn danger small i-del" data-id="${esc(v.id)}">Annuler</button>
        </li>`).join("")}</ul>
        <div class="stack" style="gap:8px"><p class="hint" style="margin:0">Envoie ce lien à tes invités. Ils créent leur compte avec l'e-mail que tu as noté et rejoignent ${esc(resto()?.name)} tout seuls.</p>
        <button class="btn ghost small" id="copy-link">Copier le lien de Kuizo</button></div>` : ""}
      </div>
    </div>`;

  document.getElementById("f-inv").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("i-name").value.trim();
    const email = document.getElementById("i-email").value.trim().toLowerCase();
    if (email === (state.session.user.email || "").toLowerCase()) return renderTeam(el, '<p class="error">C\'est ton adresse : tu fais déjà partie du restaurant.</p>');
    const po = readPoste(document.getElementById("f-inv"));
    if (!po) return toast("Écris le nom du poste");
    const { error } = await sb.from("invitations").insert({ restaurant_id: state.rid, email, role: po.role, job_title: po.job_title, display_name: name });
    if (error) return renderTeam(el, `<p class="error">${esc(frError(error))}</p>`);
    renderTeam(el, `<p class="ok">${esc(name)} est invité. Envoie-lui le lien de Kuizo : en créant son compte avec ${esc(email)}, il rejoindra ton restaurant.</p>`);
  });
  wirePostes(document.getElementById("f-inv"));
  el.querySelectorAll(".m-poste").forEach((b) => b.addEventListener("click", () => {
    const p = state.team.find((x) => x.user_id === b.dataset.uid);
    sheet(`<h2>Poste de ${esc(p.display_name)}</h2><form class="stack" id="mp"><label class="field">Poste<input id="mp-t" maxlength="40" required value="${esc(posteOf(p))}" placeholder="Cuisinier, serveur, plongeur…"></label><button class="btn primary">Enregistrer</button></form>`, (box, close) => {
      box.querySelector("#mp").addEventListener("submit", async (e) => {
        e.preventDefault();
        const t = box.querySelector("#mp-t").value.trim();
        if (!t) return;
        const { error } = await sb.from("members").update({ job_title: t }).eq("restaurant_id", state.rid).eq("user_id", p.user_id);
        if (error) return toast(frError(error));
        close(); toast("Poste enregistré");
        if (p.user_id === uid) { await loadMemberships(); renderShell(); } else renderTeam(el);
      });
    });
  }));
  el.querySelectorAll(".m-role").forEach((s) => s.addEventListener("change", async () => {
    const { error } = await sb.from("members").update({ role: s.value }).eq("restaurant_id", state.rid).eq("user_id", s.dataset.uid);
    if (error) { toast(frError(error)); return renderTeam(el); }
    toast("Rôle changé");
    if (s.dataset.uid === uid) start();
  }));
  el.querySelectorAll(".m-del").forEach((b) => b.addEventListener("click", async () => {
    if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = `Retirer ${b.dataset.name} ?`; return; }
    const { error } = await sb.from("members").delete().eq("restaurant_id", state.rid).eq("user_id", b.dataset.uid);
    if (error) toast(frError(error)); else toast("Retiré de l'équipe");
    renderTeam(el);
  }));
  el.querySelectorAll(".i-del").forEach((b) => b.addEventListener("click", async () => {
    const { error } = await sb.from("invitations").delete().eq("id", b.dataset.id);
    if (error) toast(frError(error)); else toast("Invitation annulée");
    renderTeam(el);
  }));
  document.getElementById("copy-link")?.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(appUrl); toast("Lien copié"); }
    catch { toast(appUrl); }
  });
}

/* ---------- Réglages ---------- */
function renderSettings(el, msg = "") {
  const m = me(), r = resto();
  el.innerHTML = `<div class="page-head"><div><h1>Réglages</h1><p>${esc(state.session.user.email)}</p></div></div>
    <div class="set">
      <form class="card" id="f-me">
        <div class="set-h"><h3>Ton profil</h3><p>Le nom que voit ton équipe.</p></div>
        <div class="set-b"><label class="field">Ton prénom<input id="s-me" maxlength="60" required value="${esc(m.display_name)}"></label>
          <button class="btn primary">Enregistrer</button></div>
      </form>
      ${m.role === "patron" ? `<form class="card" id="f-r">
        <div class="set-h"><h3>Le restaurant</h3><p>Affiché dans le menu, sur les commandes et sur les exports.</p></div>
        <div class="set-b"><div class="row2"><label class="field">Nom<input id="s-name" maxlength="80" required value="${esc(r?.name)}"></label>
          <label class="field">Ville<input id="s-city" maxlength="80" value="${esc(r?.city || "")}"></label></div>
          <button class="btn primary">Enregistrer</button></div>
      </form>
      ${formulaCard()}
      <div class="card"><div class="set-h"><h3>Autre établissement</h3><p>Tu passeras de l'un à l'autre en haut du menu.</p></div>
        <div class="set-b"><button class="btn ghost" id="s-new">Créer un restaurant</button></div></div>` : ""}
      ${state.admin ? `<div class="card" id="admin">
        <div class="set-h"><h3>Outils Kuizo</h3><p>Visible par toi seul.</p></div>
        <div class="set-b"><h4>Resto démo</h4><p class="hint">Rempli de fausses données. Tu peux y changer de rôle et tout remettre à zéro.</p>
          <button class="btn ghost" id="a-demo">Créer un resto démo</button>
          <h4>Codes gratuits à vie</h4>
          <form class="o-addp" id="a-code"><input id="a-note" maxlength="80" placeholder="Pour qui ? (facultatif)" aria-label="Pour qui"><input id="a-uses" inputmode="numeric" value="1" aria-label="Nombre d'utilisations" title="Nombre de restos qui peuvent l'utiliser"><button class="btn primary small">Créer un code</button></form>
          <ul class="pd-hist" id="a-codes"><li class="hint">Chargement…</li></ul></div>
      </div>` : ""}
    </div>${msg}<p class="hint legal-links">${legalLinks()}</p>`;
  document.getElementById("f-me").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await sb.from("members").update({ display_name: document.getElementById("s-me").value.trim() }).eq("restaurant_id", state.rid).eq("user_id", state.session.user.id);
    if (error) return toast(frError(error));
    toast("Profil enregistré"); await loadMemberships(); renderShell();
  });
  document.getElementById("f-r")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await sb.from("restaurants").update({ name: document.getElementById("s-name").value.trim(), city: document.getElementById("s-city").value.trim() || null }).eq("id", state.rid);
    if (error) return toast(frError(error));
    toast("Restaurant enregistré"); await loadMemberships(); renderShell();
  });
  document.getElementById("s-new")?.addEventListener("click", () => renderOnboard());
  wireFormulaCard(el);
  document.getElementById("f-code")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const c = document.getElementById("s-code")?.value.trim();
    if (!c) return;
    const { error } = await sb.rpc("redeem_code", { p_restaurant: state.rid, p_code: c });
    if (error) return toast(frError(error));
    toast("Code validé : gratuit à vie !"); await loadMemberships(); renderShell();
  });
  if (state.admin) {
    const drawCodes = async () => {
      const box = document.getElementById("a-codes"); if (!box) return;
      const { data, error } = await sb.rpc("list_access_codes");
      if (error) { box.innerHTML = `<li class="error">${esc(frError(error))}</li>`; return; }
      box.innerHTML = data.length ? data.map((c) => `<li><span><code class="a-code">${esc(c.code)}</code><br><small class="hint">${esc(c.note || "")}${c.note ? " · " : ""}utilisé ${c.uses}/${c.max_uses}</small></span><span class="btns"><button class="btn ghost small" data-copy="${esc(c.code)}">Copier</button><button class="o-del" data-del="${esc(c.code)}" aria-label="Supprimer le code">×</button></span></li>`).join("") : `<li class="hint">Aucun code pour l'instant.</li>`;
      box.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(b.dataset.copy); toast("Code copié"); } catch { toast(b.dataset.copy); } }));
      box.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
        if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "?"; return; }
        const r = await sb.rpc("delete_access_code", { p_code: b.dataset.del });
        if (r.error) return toast(frError(r.error));
        drawCodes();
      }));
    };
    drawCodes();
    document.getElementById("a-code").addEventListener("submit", async (e) => {
      e.preventDefault();
      const uses = parseInt(document.getElementById("a-uses").value, 10) || 1;
      const { data, error } = await sb.rpc("create_access_code", { p_uses: uses, p_note: document.getElementById("a-note").value.trim() || null });
      if (error) return toast(frError(error));
      document.getElementById("a-note").value = "";
      try { await navigator.clipboard.writeText(data); toast(`Code créé et copié : ${data}`); } catch { toast(`Code créé : ${data}`); }
      drawCodes();
    });
    document.getElementById("a-demo").addEventListener("click", async (e) => {
      e.currentTarget.disabled = true;
      const { data, error } = await sb.rpc("create_demo_restaurant");
      if (error) { e.currentTarget.disabled = false; return toast(frError(error)); }
      state.rid = data;
      try { localStorage.setItem("kuizo.rid", data); } catch {}
      await loadMemberships(); state.rid = data;
      toast("Resto démo créé"); location.hash = "#accueil"; renderShell();
    });
  }
}

/* ---------- Stock ---------- */
const UNITS = ["kg", "g", "L", "cl", "pièce", "botte", "boîte", "bouteille"];
const stock = { zones: [], products: [], lots: [], zone: "all", q: "", filter: "" };
const fmtQty = (n) => Number(n || 0).toLocaleString("fr-FR", { maximumFractionDigits: 3 });
const fmtPrice = (n) => n == null ? "" : Number(n).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const daysUntil = (iso) => { const [y, m, d] = iso.split("-").map(Number); const t = new Date(); return Math.round((new Date(y, m - 1, d) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000); };
const fmtDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };
const num = (v) => { const n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : NaN; };

async function loadStock() {
  const [z, p, l, t, s, ps] = await Promise.all([
    sb.from("zones").select("id, name, position").eq("restaurant_id", state.rid).order("position").order("created_at"),
    sb.from("products").select("*").eq("restaurant_id", state.rid).order("name"),
    sb.from("lots").select("id, product_id, qty, dlc, created_at").eq("restaurant_id", state.rid),
    sb.from("members").select("user_id, role, display_name, job_title, created_at").eq("restaurant_id", state.rid).order("created_at"),
    sb.from("suppliers").select("*").eq("restaurant_id", state.rid).order("name"),
    sb.from("product_suppliers").select("product_id, supplier_id, price").eq("restaurant_id", state.rid)
  ]);
  if (!t.error) state.team = t.data;
  ord.suppliers = s.error ? [] : s.data; ord.links = ps.error ? [] : ps.data;
  for (const r of [z, p, l]) if (r.error) throw r.error;
  stock.zones = z.data; stock.lots = l.data;
  stock.products = p.data.map((pr) => {
    const lots = l.data.filter((x) => x.product_id === pr.id).sort((a, b) => (a.dlc || "9999") < (b.dlc || "9999") ? -1 : 1);
    const total = lots.reduce((s, x) => s + Number(x.qty), 0);
    const next = lots.find((x) => x.dlc)?.dlc || null;
    const days = next ? daysUntil(next) : null;
    const status = days != null && days < 0 ? "perime" : days != null && days <= 2 ? "bientot" : Number(pr.min_qty) > 0 && total < Number(pr.min_qty) ? "bas" : "ok";
    return { ...pr, lots, total, next, days, status };
  });
}

const statusTag = (p) => {
  if (p.status === "perime") return `<span class="tag bad">Périmé depuis ${-p.days} j</span>`;
  if (p.status === "bientot") return `<span class="tag warn">${p.days === 0 ? "Périme aujourd'hui" : p.days === 1 ? "Périme demain" : `Périme dans ${p.days} j`}</span>`;
  if (p.status === "bas") return `<span class="tag bad">Sous le seuil</span>`;
  return p.next ? `<span class="tag ok">DLC ${esc(fmtDate(p.next))}</span>` : `<span class="tag ok">OK</span>`;
};

function stockAlerts() {
  const soon = stock.products.filter((p) => p.status === "perime" || p.status === "bientot");
  const low = stock.products.filter((p) => Number(p.min_qty) > 0 && p.total < Number(p.min_qty));
  return { soon, low };
}

async function renderStock(el) {
  el.innerHTML = `<div class="page-head"><div><h1>Stock</h1><p>Chargement…</p></div></div>`;
  try { await loadStock(); } catch (e) { el.innerHTML += `<p class="error">${esc(frError(e))}</p>`; return; }
  drawStock(el);
}

function drawStock(el) {
  const { soon, low } = stockAlerts();
  const q = stock.q.trim().toLowerCase();
  let list = stock.products.filter((p) => (stock.zone === "all" || (stock.zone === "none" ? !p.zone_id : p.zone_id === stock.zone)) && (!q || p.name.toLowerCase().includes(q) || (p.supplier || "").toLowerCase().includes(q)));
  if (stock.filter === "soon") list = list.filter((p) => soon.includes(p));
  if (stock.filter === "low") list = list.filter((p) => low.includes(p));
  const groups = [...stock.zones.map((z) => ({ id: z.id, name: z.name })), { id: null, name: "Sans zone" }]
    .map((g) => ({ ...g, items: list.filter((p) => (p.zone_id || null) === g.id) })).filter((g) => g.items.length);
  const hasNone = stock.products.some((p) => !p.zone_id);
  el.innerHTML = `<div class="page-head"><div><h1>Stock</h1><p>${stock.products.length} produit${stock.products.length > 1 ? "s" : ""}</p></div>
      <div class="btns"><button class="btn ghost small" id="s-facture">${svg("cam")}Facture</button><button class="btn ghost small" id="s-scan">${svg("scan")}Scanner</button><button class="btn ghost small" id="s-zones">Zones</button><button class="btn primary small" id="s-add">+ Ajouter un produit</button></div></div>
    ${soon.length || low.length ? `<div class="alerts">
      ${soon.length ? `<button class="alert warn ${stock.filter === "soon" ? "on" : ""}" data-f="soon"><strong>${soon.length} à utiliser vite</strong><span>${esc(soon.slice(0, 3).map((p) => p.name).join(", "))}${soon.length > 3 ? "…" : ""}</span></button>` : ""}
      ${low.length ? `<button class="alert bad ${stock.filter === "low" ? "on" : ""}" data-f="low"><strong>${low.length} à racheter</strong><span>${esc(low.slice(0, 3).map((p) => p.name).join(", "))}${low.length > 3 ? "…" : ""}</span></button>` : ""}
    </div>` : ""}
    <div class="s-tools">
      <input id="s-q" type="search" placeholder="Rechercher un produit ou un fournisseur" value="${esc(stock.q)}" aria-label="Rechercher">
      <div class="chips"><button class="chip ${stock.zone === "all" ? "on" : ""}" data-z="all">Tout</button>${stock.zones.map((z) => `<button class="chip ${stock.zone === z.id ? "on" : ""}" data-z="${esc(z.id)}">${esc(z.name)}</button>`).join("")}${hasNone ? `<button class="chip ${stock.zone === "none" ? "on" : ""}" data-z="none">Sans zone</button>` : ""}</div>
    </div>
    ${stock.products.length === 0 ? `<div class="card empty" style="padding:28px"><strong>Ajoute ton premier produit</strong><span>Tape son nom ou scanne son code-barres. Tu pourras ensuite noter chaque livraison avec sa date limite.</span><button class="btn primary" id="s-add2">+ Ajouter un produit</button></div>`
      : groups.length === 0 ? `<div class="card empty" style="padding:24px"><strong>Aucun produit ne correspond</strong><button class="linkbtn" id="s-reset">Tout afficher</button></div>`
      : groups.map((g) => `<section class="s-group"><h2>${esc(g.name)}</h2><ul class="s-list">${g.items.map((p) => `<li data-id="${esc(p.id)}">
          <button class="s-name" data-act="detail">${p.image_url ? `<img src="${esc(p.image_url)}" alt="" loading="lazy">` : `<span class="s-ph">${esc(p.name.charAt(0).toUpperCase())}</span>`}<span><strong>${esc(p.name)}</strong><small>${esc(p.supplier || "")}${p.supplier && p.price != null ? " · " : ""}${p.price != null ? esc(fmtPrice(p.price)) + " / " + esc(p.unit) : ""}</small></span></button>
          <span class="s-qty"><b>${esc(fmtQty(p.total))}</b> ${esc(p.unit)}${Number(p.min_qty) > 0 ? `<small>min ${esc(fmtQty(p.min_qty))}</small>` : ""}</span>
          <span class="s-tag">${statusTag(p)}</span>
          <span class="s-acts"><button class="btn ghost small" data-act="in">+ Entrée</button><button class="btn ghost small" data-act="use">J'ai utilisé</button></span>
        </li>`).join("")}</ul></section>`).join("")}`;

  const byId = (id) => stock.products.find((p) => p.id === id);
  el.querySelector("#s-q").addEventListener("input", (e) => { stock.q = e.target.value; const pos = e.target.selectionStart; drawStock(el); const i = el.querySelector("#s-q"); i.focus(); i.setSelectionRange(pos, pos); });
  el.querySelectorAll("[data-z]").forEach((b) => b.addEventListener("click", () => { stock.zone = b.dataset.z; drawStock(el); }));
  el.querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => { stock.filter = stock.filter === b.dataset.f ? "" : b.dataset.f; drawStock(el); }));
  el.querySelector("#s-reset")?.addEventListener("click", () => { stock.q = ""; stock.zone = "all"; stock.filter = ""; drawStock(el); });
  el.querySelectorAll("#s-add, #s-add2").forEach((b) => b.addEventListener("click", () => productForm(el)));
  el.querySelector("#s-scan").addEventListener("click", () => scanFlow(el));
  el.querySelector("#s-facture").addEventListener("click", () => invoiceFlow(() => refresh(el)));
  el.querySelector("#s-zones").addEventListener("click", () => zonesForm(el));
  el.querySelectorAll(".s-list [data-act]").forEach((b) => b.addEventListener("click", () => {
    const p = byId(b.closest("li").dataset.id);
    if (b.dataset.act === "in") inForm(el, p);
    if (b.dataset.act === "use") useForm(el, p);
    if (b.dataset.act === "detail") productDetail(el, p);
  }));
}

/* Fenêtre par-dessus la page */
function sheet(html, mount) {
  const wrap = document.createElement("div");
  wrap.className = "sheet-bg";
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" tabindex="-1"><button class="sheet-x" aria-label="Fermer">×</button>${html}</div>`;
  document.body.appendChild(wrap);
  const close = () => { wrap.remove(); document.removeEventListener("keydown", onKey); onClose && onClose(); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  let onClose = null;
  document.addEventListener("keydown", onKey);
  wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
  wrap.querySelector(".sheet-x").addEventListener("click", close);
  onClose = mount(wrap.querySelector(".sheet"), close) || null;
  (wrap.querySelector(".hb") ? wrap.querySelector(".sheet") : wrap.querySelector("input:not([type=hidden]):not([type=file]), select"))?.focus();
  return close;
}

async function refresh(el) { await loadStock(); drawStock(el); }

function productForm(el, p = null, prefill = {}) {
  const v = { ...(p || {}), ...prefill };
  const supId = v.supplier_id || ord.suppliers.find((x) => v.supplier && x.name.toLowerCase() === String(v.supplier).trim().toLowerCase())?.id || "";
  const zoneOpts = `<option value="">Sans zone</option>` + stock.zones.map((z) => `<option value="${esc(z.id)}" ${(v.zone_id || (stock.zone !== "all" && stock.zone !== "none" ? stock.zone : "")) === z.id ? "selected" : ""}>${esc(z.name)}</option>`).join("");
  sheet(`<h2>${p ? "Modifier le produit" : "Nouveau produit"}</h2>
    ${v.image_url ? `<img class="pf-img" src="${esc(v.image_url)}" alt="">` : ""}
    <form class="stack" id="pf">
      <label class="field">Nom<input id="pf-name" maxlength="80" required value="${esc(v.name || "")}" placeholder="Crème liquide 35 %"></label>
      <div class="row2">
        <label class="field">Zone<select id="pf-zone">${zoneOpts}</select></label>
        <label class="field">Unité<select id="pf-unit">${UNITS.map((u) => `<option ${(v.unit || "kg") === u ? "selected" : ""}>${u}</option>`).join("")}</select></label>
      </div>
      <div class="row2">
        <label class="field">Seuil d'alerte${unitInput("pf-min", v.unit || "kg", `value="${v.min_qty != null && Number(v.min_qty) > 0 ? esc(fmtQty(v.min_qty)) : ""}" placeholder="2"`)}<span class="hint">Alerte quand il en reste moins</span></label>
        <label class="field">Stock idéal${unitInput("pf-ideal", v.unit || "kg", `value="${v.ideal_qty != null && Number(v.ideal_qty) > 0 ? esc(fmtQty(v.ideal_qty)) : ""}" placeholder="10"`)}<span class="hint">Kuizo commande pour y remonter</span></label>
      </div>
      <div class="row2">
        <label class="field">Fournisseur principal<select id="pf-supsel"><option value="">Aucun</option>${ord.suppliers.slice().sort(byName).map((x) => `<option value="${esc(x.id)}" ${x.id === supId ? "selected" : ""}>${esc(x.name)}</option>`).join("")}<option value="__new" ${!supId && v.supplier ? "selected" : ""}>+ Nouveau fournisseur…</option></select></label>
        <label class="field">Prix d'achat${unitInput("pf-price", "€ / " + (v.unit || "kg"), `value="${v.price != null ? esc(String(v.price).replace(".", ",")) : ""}" placeholder="4,50"`)}</label>
      </div>
      <label class="field" id="pf-new-w" ${!supId && v.supplier ? "" : "hidden"}>Nom du nouveau fournisseur<input id="pf-new" maxlength="80" value="${esc(!supId && v.supplier ? v.supplier : "")}" placeholder="Metro, primeur du marché…"></label>
      <label class="field">Code-barres<span class="kz-bar"><input id="pf-bar" inputmode="numeric" maxlength="14" value="${esc(v.barcode || "")}" placeholder="Facultatif"><button type="button" class="kz-icon" id="pf-scan" aria-label="Lire le code-barres avec l'appareil photo">${svg("cam")}</button></span></label>
      ${p ? "" : `<div class="row2">
        <label class="field">Quantité en stock${unitInput("pf-qty", v.unit || "kg", 'placeholder="0"')}</label>
        <label class="field">Date limite (DLC)<input id="pf-dlc" type="date" min="${todayStr()}"></label>
      </div>`}
      <p id="pf-msg"></p>
      <div class="btns"><button class="btn primary">${p ? "Enregistrer" : "Ajouter"}</button>${p ? `<button type="button" class="btn danger" id="pf-del">Supprimer le produit</button>` : ""}</div>
    </form>`, (box, close) => {
    const selSup = box.querySelector("#pf-supsel");
    selSup.addEventListener("change", () => { box.querySelector("#pf-new-w").hidden = selSup.value !== "__new"; if (selSup.value === "__new") box.querySelector("#pf-new").focus(); });
    const unitSel = box.querySelector("#pf-unit"), nameIn = box.querySelector("#pf-name"), zoneSel = box.querySelector("#pf-zone");
    let unitTouched = !!p;
    const syncUnit = () => box.querySelectorAll("[data-u-for]").forEach((b) => { b.textContent = (b.dataset.uFor === "pf-price" ? "€ / " : "") + unitSel.value; });
    unitSel.addEventListener("change", () => { unitTouched = true; syncUnit(); });
    combo(nameIn, () => CATALOG.filter((c) => !stock.products.some((x) => normTxt(x.name) === normTxt(c.label))).map((c) => ({ ...c, sub: `${c.unit} · ${ZONE_SUB[c.zone]}` })), (c) => {
      if (!unitTouched) { unitSel.value = c.unit; syncUnit(); }
      if (!zoneSel.value) zoneSel.value = zoneFor(c.zone);
    });
    nameIn.addEventListener("change", () => { if (unitTouched) return; const u = guessUnit(nameIn.value); if (u) { unitSel.value = u; syncUnit(); } });
    combo(box.querySelector("#pf-new"), () => KNOWN_SUPPLIERS.filter(([n]) => !ord.suppliers.some((x) => normTxt(x.name) === normTxt(n))).map(([n, t]) => ({ label: n, sub: t })));
    let stopScan = null;
    box.querySelector("#pf-scan").addEventListener("click", () => { if (stopScan) { stopScan(); stopScan = null; return; } stopScan = scanInto(box, box.querySelector("#pf-bar")); });
    box.querySelector("#pf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = box.querySelector("#pf-msg");
      const min = box.querySelector("#pf-min").value.trim(), price = box.querySelector("#pf-price").value.trim(), bar = box.querySelector("#pf-bar").value.trim();
      const row = {
        name: box.querySelector("#pf-name").value.trim(),
        zone_id: box.querySelector("#pf-zone").value || null,
        unit: box.querySelector("#pf-unit").value,
        min_qty: min ? num(min) : 0,
        price: price ? num(price) : null,
        ideal_qty: box.querySelector("#pf-ideal").value.trim() ? num(box.querySelector("#pf-ideal").value) : null,
        barcode: bar || null,
        image_url: v.image_url && /^https:\/\//.test(v.image_url) ? v.image_url : null
      };
      if (isNaN(row.min_qty) || (row.price !== null && isNaN(row.price)) || (row.ideal_qty !== null && isNaN(row.ideal_qty))) { msg.className = "error"; msg.textContent = "Le seuil, le stock idéal et le prix doivent être des nombres."; return; }
      if (row.barcode && !/^[0-9]{6,14}$/.test(row.barcode)) { msg.className = "error"; msg.textContent = "Le code-barres ne doit contenir que des chiffres."; return; }
      const btn = box.querySelector(".btn.primary"); btn.disabled = true;
      let sid = selSup.value, sname = null;
      if (sid === "__new") {
        sname = box.querySelector("#pf-new").value.trim();
        if (!sname) { btn.disabled = false; msg.className = "error"; msg.textContent = "Indique le nom du nouveau fournisseur."; return; }
        const ex = ord.suppliers.find((x) => x.name.toLowerCase() === sname.toLowerCase());
        if (ex) sid = ex.id;
        else {
          const rs = await sb.from("suppliers").insert({ restaurant_id: state.rid, name: sname }).select().single();
          if (rs.error) { btn.disabled = false; msg.className = "error"; msg.textContent = frError(rs.error); return; }
          sid = rs.data.id; ord.suppliers.push(rs.data);
        }
      }
      row.supplier_id = sid || null;
      row.supplier = sid ? supplierOf(sid)?.name || sname : null;
      let res;
      if (p) res = await sb.from("products").update(row).eq("id", p.id).select().single();
      else res = await sb.from("products").insert({ ...row, restaurant_id: state.rid }).select().single();
      if (res.error) { btn.disabled = false; msg.className = "error"; msg.textContent = /products_resto_barcode/.test(res.error.message) ? "Un produit a déjà ce code-barres." : frError(res.error); return; }
      if (sid) {
        const rl = await sb.from("product_suppliers").upsert({ restaurant_id: state.rid, product_id: res.data.id, supplier_id: sid, price: row.price }, { onConflict: "product_id,supplier_id" });
        if (rl.error) toast(frError(rl.error));
      }
      if (!p) {
        const q = num(box.querySelector("#pf-qty").value), dlc = box.querySelector("#pf-dlc").value || null;
        if (q > 0) { const r = await sb.rpc("stock_in", { p_product: res.data.id, p_qty: q, p_dlc: dlc }); if (r.error) toast(frError(r.error)); }
      }
      close(); toast(p ? "Produit enregistré" : "Produit ajouté"); refresh(el);
    });
    box.querySelector("#pf-del")?.addEventListener("click", async (e) => {
      const b = e.currentTarget;
      if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Supprimer pour de bon ?"; return; }
      const { error } = await sb.from("products").delete().eq("id", p.id);
      if (error) return toast(frError(error));
      close(); toast("Produit supprimé"); refresh(el);
    });
  });
}

function inForm(el, p) {
  sheet(`<h2>Entrée : ${esc(p.name)}</h2><p class="hint" style="margin:0">Une livraison ou des courses. En stock : ${esc(fmtQty(p.total))} ${esc(p.unit)}.</p>
    <form class="stack" id="if"><div class="row2">
      <label class="field">Quantité reçue${unitInput("if-q", p.unit, 'required placeholder="0"')}</label>
      <label class="field">Date limite (DLC)<input id="if-d" type="date" min="${todayStr()}"></label></div>
      <p id="if-msg"></p><button class="btn primary">Ajouter au stock</button></form>`, (box, close) => {
    box.querySelector("#if").addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = num(box.querySelector("#if-q").value);
      if (!(q > 0)) { const m = box.querySelector("#if-msg"); m.className = "error"; m.textContent = "Indique une quantité supérieure à 0."; return; }
      const { error } = await sb.rpc("stock_in", { p_product: p.id, p_qty: q, p_dlc: box.querySelector("#if-d").value || null });
      if (error) return toast(frError(error));
      close(); toast(`+${fmtQty(q)} ${p.unit} de ${p.name}`); refresh(el);
    });
  });
}

function useForm(el, p) {
  sheet(`<h2>${esc(p.name)}</h2><p class="hint" style="margin:0">En stock : ${esc(fmtQty(p.total))} ${esc(p.unit)}. Kuizo retire d'abord ce qui périme le plus tôt.</p>
    <form class="stack" id="uf">
      <div class="seg" role="radiogroup"><label><input type="radio" name="uk" value="sortie" checked><span>J'ai utilisé</span></label><label><input type="radio" name="uk" value="perte"><span>C'est jeté</span></label></div>
      <label class="field" id="uf-qw">Quantité utilisée${unitInput("uf-q", p.unit, 'placeholder="0"')}</label>
      ${p.total > 0 ? `<button type="button" class="linkbtn" id="uf-all">Tout le stock (${esc(fmtQty(p.total))} ${esc(p.unit)})</button>` : ""}
      <p class="o-under-msg" id="uf-throw" hidden>Tout le stock de ${esc(p.name)} part à la poubelle : ${esc(fmtQty(p.total))} ${esc(p.unit)}.</p>
      <p id="uf-msg"></p><button class="btn primary" id="uf-ok">Valider</button></form>`, (box, close) => {
    box.querySelector("#uf-all")?.addEventListener("click", () => { box.querySelector("#uf-q").value = fmtQty(p.total).replace(/\s/g, ""); });
    box.querySelectorAll("input[name=uk]").forEach((r) => r.addEventListener("change", () => {
      const thr = box.querySelector("input[name=uk]:checked").value === "perte";
      box.querySelector("#uf-qw").hidden = thr; box.querySelector("#uf-throw").hidden = !thr;
      if (box.querySelector("#uf-all")) box.querySelector("#uf-all").hidden = thr;
      box.querySelector("#uf-ok").textContent = thr ? "Tout jeter" : "Valider";
      box.querySelector("#uf-ok").classList.toggle("danger", thr); box.querySelector("#uf-ok").classList.toggle("primary", !thr);
    }));
    box.querySelector("#uf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const m = box.querySelector("#uf-msg"), q = box.querySelector("input[name=uk]:checked").value === "perte" ? p.total : num(box.querySelector("#uf-q").value);
      if (!(q > 0)) { m.className = "error"; m.textContent = "Indique une quantité supérieure à 0."; return; }
      if (q > p.total + 1e-9) { m.className = "error"; m.textContent = `Il n'en reste que ${fmtQty(p.total)} ${p.unit}. Fais un inventaire si le stock est faux.`; return; }
      const kind = box.querySelector("input[name=uk]:checked").value;
      const { error } = await sb.rpc("stock_use", { p_product: p.id, p_qty: q, p_kind: kind });
      if (error) return toast(frError(error));
      close(); toast(`−${fmtQty(q)} ${p.unit} de ${p.name}`); refresh(el);
    });
  });
}

async function productDetail(el, p) {
  const KIND = { entree: "Entrée", sortie: "Utilisé", inventaire: "Inventaire", perte: "Jeté" };
  sheet(`<div class="pd-head">${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : ""}<div><h2>${esc(p.name)}</h2><p class="hint" style="margin:0">${esc([stock.zones.find((z) => z.id === p.zone_id)?.name, p.supplier, p.price != null ? fmtPrice(p.price) + " / " + p.unit : null].filter(Boolean).join(" · "))}</p></div></div>
    <div class="pd-big"><b>${esc(fmtQty(p.total))}</b> ${esc(p.unit)} ${statusTag(p)}</div>
    <div class="btns"><button class="btn primary small" id="pd-in">+ Entrée</button><button class="btn ghost small" id="pd-use">J'ai utilisé</button><button class="btn ghost small" id="pd-edit">Modifier</button></div>
    ${productSuppliers(p).length ? `<h3>Fournisseurs</h3><ul class="pd-lots">${productSuppliers(p).map((x) => `<li><span><button class="linkbtn" data-sup="${esc(x.id)}">${esc(x.name)}</button>${p.supplier_id === x.id ? ' <span class="tag ok">principal</span>' : ""}</span><span>${linkPrice(p, x.id) != null ? esc(fmtPrice(linkPrice(p, x.id))) + " / " + esc(p.unit) : "Prix non renseigné"}</span></li>`).join("")}</ul>` : ""}
    <h3>Lots en stock</h3>
    ${p.lots.length ? `<ul class="pd-lots">${p.lots.map((l) => `<li><span>${esc(fmtQty(l.qty))} ${esc(p.unit)}</span><span>${l.dlc ? `DLC ${esc(fmtDate(l.dlc))}` : "Sans date"}</span><button class="btn danger small" data-lot="${esc(l.id)}">Jeter</button></li>`).join("")}</ul>` : `<p class="hint">Plus rien en stock.</p>`}
    <h3>Historique</h3><ul class="pd-hist" id="pd-hist"><li class="hint">Chargement…</li></ul>`, (box, close) => {
    box.querySelector("#pd-in").addEventListener("click", () => { close(); inForm(el, p); });
    box.querySelector("#pd-use").addEventListener("click", () => { close(); useForm(el, p); });
    box.querySelector("#pd-edit").addEventListener("click", () => { close(); productForm(el, p); });
    box.querySelectorAll("[data-sup]").forEach((b) => b.addEventListener("click", () => { close(); supplierDetail(el, supplierOf(b.dataset.sup)); }));
    box.querySelectorAll("[data-lot]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Confirmer"; return; }
      const { error } = await sb.rpc("lot_discard", { p_lot: b.dataset.lot });
      if (error) return toast(frError(error));
      close(); toast("Lot jeté"); await refresh(el);
    }));
    sb.from("movements").select("kind, qty_delta, created_at, user_id").eq("product_id", p.id).order("created_at", { ascending: false }).limit(15).then(({ data, error }) => {
      const h = box.querySelector("#pd-hist"); if (!h) return;
      if (error) { h.innerHTML = `<li class="error">${esc(frError(error))}</li>`; return; }
      const names = Object.fromEntries((state.team || []).map((m) => [m.user_id, m.display_name]));
      h.innerHTML = data.length ? data.map((m) => `<li><span>${esc(new Date(m.created_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</span><span>${KIND[m.kind] || ""}${names[m.user_id] ? " · " + esc(names[m.user_id]) : ""}</span><b class="${m.qty_delta < 0 ? "neg" : "pos"}">${m.qty_delta > 0 ? "+" : "−"}${esc(fmtQty(Math.abs(m.qty_delta)))} ${esc(p.unit)}</b></li>`).join("") : `<li class="hint">Rien pour l'instant.</li>`;
    });
  });
}

/* ---------- Inventaire du mois ---------- */
const inv = { cur: null, zones: [], counts: {}, hist: [], names: {}, view: "home", zone: null, lines: [], report: null, rinv: null };
const NIL = "00000000-0000-0000-0000-000000000000";
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const invMonth = (d) => { const x = new Date(d); return MONTHS[x.getMonth()] + " " + x.getFullYear(); };
const invDay = () => { const d = resto()?.inventory_day; return d === undefined ? 0 : d; };
const invDayText = (d) => d == null ? "Pas de rappel" : d === 0 ? "Le dernier jour du mois" : d === 1 ? "Le 1er du mois" : `Le ${d} du mois`;
/* Le jour du rappel est arrivé ce mois-ci */
function invDue() {
  const d = invDay(); if (d == null) return false;
  const now = new Date(), last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return now.getDate() >= (d === 0 ? last : Math.min(d, last));
}
const sameMonth = (a) => { const x = new Date(a), n = new Date(); return x.getFullYear() === n.getFullYear() && x.getMonth() === n.getMonth(); };
const invMine = (z) => myRole() !== "salle" || z.salle;

async function loadInv() {
  const [c, h, m] = await Promise.all([
    sb.from("inventories").select("*").eq("restaurant_id", state.rid).eq("status", "en_cours").maybeSingle(),
    sb.from("inventories").select("*").eq("restaurant_id", state.rid).eq("status", "validee").order("closed_at", { ascending: false }).limit(24),
    sb.from("members").select("user_id, role, display_name, job_title, created_at").eq("restaurant_id", state.rid).order("created_at")
  ]);
  if (c.error) throw c.error;
  if (h.error) throw h.error;
  inv.cur = c.data; inv.hist = h.data;
  inv.names = Object.fromEntries((m.data || []).map((x) => [x.user_id, x.display_name]));
  inv.zones = []; inv.counts = {};
  if (inv.cur) {
    const [z, l] = await Promise.all([
      sb.from("inventory_zones").select("*").eq("inventory_id", inv.cur.id).order("position"),
      sb.from("inventory_lines").select("zone_key").eq("inventory_id", inv.cur.id).not("counted", "is", null)
    ]);
    if (z.error) throw z.error;
    inv.zones = z.data;
    for (const x of l.data || []) inv.counts[x.zone_key] = (inv.counts[x.zone_key] || 0) + 1;
  }
}

async function renderInventaire(el) {
  el.innerHTML = `<div class="page-head"><div><h1>Inventaire</h1><p>Chargement…</p></div></div>`;
  inv.view = "home";
  try { await loadInv(); } catch (e) { el.innerHTML += `<p class="error">${esc(frError(e))}</p>`; return; }
  drawInv(el);
}

function drawInv(el) {
  if (inv.view === "zone") return drawInvZone(el);
  if (inv.view === "report") return drawInvReport(el);
  const role = myRole(), isP = role === "patron", kitchen = role !== "salle", uid = state.session.user.id;
  const c = inv.cur;
  let main;
  if (c) {
    const zs = inv.zones.filter(invMine);
    const done = inv.zones.filter((z) => z.done).length;
    main = `<div class="card stack">
        <div class="iv-top"><div><h3>Inventaire de ${esc(invMonth(c.started_at))}</h3><p class="hint" style="margin:0">Commencé par ${esc(inv.names[c.started_by] || "l'équipe")} le ${esc(new Date(c.started_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))} à ${esc(new Date(c.started_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }))}</p></div>
          <span class="tag ${done === inv.zones.length ? "ok" : "warn"}">${done} zone${done > 1 ? "s" : ""} sur ${inv.zones.length} finie${done > 1 ? "s" : ""}</span></div>
        <div class="iv-bar"><span style="width:${inv.zones.length ? Math.round((done / inv.zones.length) * 100) : 0}%"></span></div>
        <p class="hint" style="margin:0">Chacun prend une zone et compte ce qu'il voit. ${kitchen ? "Quand tout est compté, regarde le résultat." : ""}</p>
      </div>
      <div class="iv-zones">${zs.map((z) => {
        const mine = z.taken_by === uid, n = inv.counts[z.zone_key] || 0;
        const tag = z.done ? `<span class="tag ok">Finie</span>` : z.taken_by ? `<span class="tag info">${mine ? "Toi" : esc(inv.names[z.taken_by] || "Prise")}</span>` : `<span class="tag warn">Libre</span>`;
        const btn = z.done ? "Revoir" : mine ? "Continuer" : z.taken_by ? "Ouvrir" : "Je prends cette zone";
        return `<div class="card iv-zone ${z.done ? "is-done" : ""}"><div class="iv-zh"><strong>${esc(z.name)}</strong>${tag}</div>
          <small class="hint">${n} produit${n > 1 ? "s" : ""} compté${n > 1 ? "s" : ""} sur ${z.nb}${z.taken_by && !mine && !z.done ? ` · ${esc(inv.names[z.taken_by] || "")} compte` : ""}</small>
          <div class="iv-zbar"><span style="width:${z.nb ? Math.min(100, Math.round((n / z.nb) * 100)) : 0}%"></span></div>
          <button class="btn ${z.done || (z.taken_by && !mine) ? "ghost" : "primary"} small" data-zone="${esc(z.zone_key)}">${btn}</button></div>`;
      }).join("") || `<div class="card empty"><strong>Aucune zone pour toi</strong><span>La salle compte le bar.</span></div>`}</div>
      ${kitchen ? `<div class="btns"><button class="btn primary" id="iv-report">Voir le résultat</button>${isP ? `<button class="btn danger" id="iv-cancel">Annuler l'inventaire</button>` : ""}</div>` : ""}`;
  } else {
    const due = invDue() && !inv.hist.some((h) => sameMonth(h.closed_at));
    main = `<div class="card stack iv-start">
        <h3>${due ? "C'est le jour de l'inventaire" : "Pas d'inventaire en cours"}</h3>
        <p class="hint" style="margin:0">On compte tout le stock zone par zone. Chacun prend une zone (la salle peut faire le bar), et le patron valide à la fin : Kuizo corrige le stock et calcule ce qu'il vaut.</p>
        <button class="btn primary" id="iv-start">Commencer l'inventaire</button></div>`;
  }
  const hist = kitchen && inv.hist.length ? `<section class="s-group"><h2>Inventaires validés</h2><ul class="s-list iv-hist">${inv.hist.map((h) => {
    const gap = Number(h.value_counted || 0) - Number(h.value_expected || 0);
    return `<li><span><strong>${esc(invMonth(h.started_at).replace(/^./, (x) => x.toUpperCase()))}</strong><small>Validé le ${esc(new Date(h.closed_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))}${h.closed_by && inv.names[h.closed_by] ? " par " + esc(inv.names[h.closed_by]) : ""}</small></span>
      <span class="iv-val"><b>${esc(fmtEur(h.value_counted))}</b><small class="${gap < -0.005 ? "neg" : gap > 0.005 ? "pos" : ""}">Écart ${gap > 0.005 ? "+" : ""}${esc(fmtEur(gap))}</small></span>
      <span class="btns"><button class="btn ghost small" data-see="${esc(h.id)}">Voir</button><button class="btn ghost small" data-pdf="${esc(h.id)}">PDF</button></span></li>`;
  }).join("")}</ul></section>` : "";
  el.innerHTML = `<div class="page-head"><div><h1>Inventaire</h1><p>Rappel : ${esc(invDayText(invDay()).toLowerCase())}${isP ? ` · <button class="linkbtn" id="iv-day">Changer</button>` : ""}</p></div></div>
    ${main}${hist}`;

  el.querySelector("#iv-start")?.addEventListener("click", async (e) => {
    e.currentTarget.disabled = true;
    const { error } = await sb.rpc("inv_start", { p_restaurant: state.rid });
    if (error) { e.currentTarget.disabled = false; return toast(frError(error)); }
    await renderInventaire(el);
  });
  el.querySelectorAll("[data-zone]").forEach((b) => b.addEventListener("click", async () => {
    const z = inv.zones.find((x) => x.zone_key === b.dataset.zone);
    b.disabled = true;
    if (!z.taken_by && !z.done) {
      const { error } = await sb.rpc("inv_take", { p_inv: inv.cur.id, p_zone: z.zone_key, p_take: true });
      if (error) { b.disabled = false; return toast(frError(error)); }
      z.taken_by = uid;
    }
    openInvZone(el, z);
  }));
  el.querySelector("#iv-report")?.addEventListener("click", () => openInvReport(el, inv.cur));
  el.querySelector("#iv-cancel")?.addEventListener("click", () => sheet(`<h2>Annuler l'inventaire ?</h2><p>Tout ce qui a été compté sera effacé. Le stock ne change pas.</p>
    <div class="btns"><button class="btn ghost" data-no>Garder</button><button class="btn danger" data-yes>Annuler l'inventaire</button></div>`, (box, close) => {
    box.querySelector("[data-no]").addEventListener("click", close);
    box.querySelector("[data-yes]").addEventListener("click", async (e) => {
      e.currentTarget.disabled = true;
      const { error } = await sb.rpc("inv_cancel", { p_inv: inv.cur.id });
      if (error) return toast(frError(error));
      close(); toast("Inventaire annulé"); renderInventaire(el);
    });
  }));
  el.querySelector("#iv-day")?.addEventListener("click", () => invDayForm(el));
  el.querySelectorAll("[data-see]").forEach((b) => b.addEventListener("click", () => openInvReport(el, inv.hist.find((h) => h.id === b.dataset.see))));
  el.querySelectorAll("[data-pdf]").forEach((b) => b.addEventListener("click", () => invPdf(inv.hist.find((h) => h.id === b.dataset.pdf))));
}

function invDayForm(el) {
  const d = invDay();
  const opts = [[null, "Pas de rappel"], [0, "Le dernier jour du mois"], ...Array.from({ length: 28 }, (_, i) => [i + 1, invDayText(i + 1)])];
  sheet(`<h2>Rappel d'inventaire</h2><p class="hint" style="margin:0">Le jour venu, Kuizo affiche « C'est le jour de l'inventaire » sur l'accueil du patron et de la cuisine, jusqu'à ce qu'il soit fait.</p>
    <label class="field">Quel jour ?<select id="ivd">${opts.map(([v, t]) => `<option value="${v == null ? "" : v}" ${v === d ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
    <button class="btn primary" id="ivd-ok">Enregistrer</button>`, (box, close) => {
    box.querySelector("#ivd-ok").addEventListener("click", async (e) => {
      const raw = box.querySelector("#ivd").value, v = raw === "" ? null : Number(raw);
      e.currentTarget.disabled = true;
      const { error } = await sb.from("restaurants").update({ inventory_day: v }).eq("id", state.rid);
      if (error) { e.currentTarget.disabled = false; return toast(frError(error)); }
      resto().inventory_day = v;
      close(); toast("Rappel enregistré"); drawInv(el);
    });
  });
}

async function openInvZone(el, z) {
  inv.view = "zone"; inv.zone = z; inv.lines = [];
  el.innerHTML = `<div class="page-head"><div><h1>${esc(z.name)}</h1><p>Chargement…</p></div></div>`;
  const { data, error } = await sb.rpc("inv_zone_lines", { p_inv: inv.cur.id, p_zone: z.zone_key });
  if (error) { inv.view = "home"; toast(frError(error)); return drawInv(el); }
  inv.lines = data;
  drawInvZone(el);
}

function drawInvZone(el) {
  const z = inv.zone, ls = inv.lines;
  const n = ls.filter((l) => l.counted != null).length;
  const val = (l) => l.counted == null ? "" : fmtQty(l.counted).replace(/\s/g, "");
  el.innerHTML = `<div class="page-head"><div><button class="linkbtn" id="iz-back">← Toutes les zones</button><h1>${esc(z.name)}</h1><p id="iz-count">${n} compté${n > 1 ? "s" : ""} sur ${ls.length}. Tape ce que tu vois, Kuizo enregistre tout seul.</p></div></div>
    <ul class="inv-list iz-list">${ls.map((l) => `<li data-id="${esc(l.product_id)}" class="${l.counted != null ? "is-ok" : ""}">
      <label for="iz-${esc(l.product_id)}"><strong>${esc(l.name)}</strong><small>Kuizo pense : ${esc(fmtQty(l.expected))} ${esc(l.unit)}</small></label>
      <span class="iz-acts"><button class="btn ghost small" data-same title="Mettre ce que Kuizo pense">C'est juste</button>
        <span class="kz-u iz-u"><input id="iz-${esc(l.product_id)}" inputmode="decimal" value="${esc(val(l))}" placeholder="${esc(fmtQty(l.expected).replace(/\s/g, ""))}" aria-label="Quantité comptée de ${esc(l.name)}"><b>${esc(l.unit)}</b></span>
        <span class="iz-ok" aria-hidden="true">${svg("check")}</span></span></li>`).join("")}</ul>
    <div class="btns iz-foot"><button class="btn primary" id="iz-done">${z.done ? "Retour aux zones" : "J'ai fini cette zone"}</button></div>`;

  const upd = () => { const k = inv.lines.filter((l) => l.counted != null).length; el.querySelector("#iz-count").textContent = `${k} compté${k > 1 ? "s" : ""} sur ${inv.lines.length}. Tape ce que tu vois, Kuizo enregistre tout seul.`; };
  const save = async (li, raw) => {
    const l = inv.lines.find((x) => x.product_id === li.dataset.id);
    const v = String(raw).trim() === "" ? null : num(raw);
    if (v != null && (isNaN(v) || v < 0)) { li.classList.add("is-bad"); return toast(`Quantité invalide pour ${l.name}`); }
    li.classList.remove("is-bad");
    if (v === (l.counted == null ? null : Number(l.counted))) return;
    li.classList.add("is-saving");
    const { error } = await sb.rpc("inv_set", { p_inv: inv.cur.id, p_product: l.product_id, p_qty: v });
    li.classList.remove("is-saving");
    if (error) { li.classList.add("is-bad"); return toast(frError(error)); }
    l.counted = v; li.classList.toggle("is-ok", v != null);
    inv.counts[inv.zone.zone_key] = inv.lines.filter((x) => x.counted != null).length;
    upd();
  };
  el.querySelectorAll(".iz-list li").forEach((li) => {
    const i = li.querySelector("input");
    i.addEventListener("change", () => save(li, i.value));
    i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); i.blur(); const nx = li.nextElementSibling?.querySelector("input"); nx?.focus(); } });
    li.querySelector("[data-same]").addEventListener("click", () => { const l = inv.lines.find((x) => x.product_id === li.dataset.id); i.value = fmtQty(l.expected).replace(/\s/g, ""); save(li, i.value); });
  });
  el.querySelector("#iz-back").addEventListener("click", () => renderInventaire(el));
  el.querySelector("#iz-done").addEventListener("click", async (e) => {
    if (inv.zone.done) return renderInventaire(el);
    const left = inv.lines.filter((l) => l.counted == null).length;
    const finish = async () => {
      e.currentTarget.disabled = true;
      const { error } = await sb.rpc("inv_zone_done", { p_inv: inv.cur.id, p_zone: inv.zone.zone_key, p_done: true });
      if (error) { e.currentTarget.disabled = false; return toast(frError(error)); }
      toast(`${inv.zone.name} : c'est fait`); renderInventaire(el);
    };
    if (!left) return finish();
    sheet(`<h2>Il reste ${left} produit${left > 1 ? "s" : ""}</h2><p>Les produits pas comptés gardent la quantité que Kuizo pense avoir.</p>
      <div class="btns"><button class="btn ghost" data-no>Continuer à compter</button><button class="btn primary" data-yes>Finir quand même</button></div>`, (box, close) => {
      box.querySelector("[data-no]").addEventListener("click", close);
      box.querySelector("[data-yes]").addEventListener("click", () => { close(); finish(); });
    });
  });
}

async function invRows(id) {
  const { data, error } = await sb.rpc("inv_report", { p_inv: id });
  if (error) throw error;
  return data.map((r) => ({ ...r, expected: Number(r.expected), counted: r.counted == null ? null : Number(r.counted), price: r.price == null ? null : Number(r.price) }));
}
const invSum = (rows) => {
  const counted = rows.filter((r) => r.counted != null);
  const value = rows.reduce((s, r) => s + (r.counted ?? r.expected) * (r.price || 0), 0);
  const gap = counted.reduce((s, r) => s + (r.counted - r.expected) * (r.price || 0), 0);
  const gaps = counted.filter((r) => Math.abs(r.counted - r.expected) > 1e-9).sort((a, b) => (a.counted - a.expected) * (a.price || 0) - (b.counted - b.expected) * (b.price || 0));
  return { counted, value, gap, gaps, missing: rows.filter((r) => r.counted == null) };
};

async function openInvReport(el, v) {
  inv.view = "report"; inv.rinv = v; inv.report = null;
  el.innerHTML = `<div class="page-head"><div><h1>Résultat</h1><p>Chargement…</p></div></div>`;
  try { inv.report = await invRows(v.id); } catch (e) { inv.view = "home"; toast(frError(e)); return drawInv(el); }
  drawInvReport(el);
}

function drawInvReport(el) {
  const v = inv.rinv, rows = inv.report, open = v.status === "en_cours", isP = myRole() === "patron";
  const s = invSum(rows);
  const q = (n, u) => `${fmtQty(n)} ${u}`;
  el.innerHTML = `<div class="page-head"><div><button class="linkbtn" id="ir-back">← Inventaire</button><h1>${open ? "Résultat en cours" : "Inventaire de " + esc(invMonth(v.started_at))}</h1>
      <p>${open ? "Rien n'est encore changé dans le stock." : `Validé le ${esc(new Date(v.closed_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }))}${inv.names[v.closed_by] ? " par " + esc(inv.names[v.closed_by]) : ""}.`}</p></div>
      <div class="btns">${!open ? `<button class="btn ghost small" id="ir-pdf">PDF pour le comptable</button>` : ""}</div></div>
    <div class="h-stats ir-stats">
      <div class="h-stat"><small>Valeur du stock</small><strong>${esc(fmtEur(s.value))}</strong><span>Prix d'achat</span></div>
      <div class="h-stat"><small>Écart</small><strong><span class="${s.gap < -0.005 ? "neg" : s.gap > 0.005 ? "pos" : ""}">${s.gap > 0.005 ? "+" : ""}${esc(fmtEur(s.gap))}</span></strong><span>${s.gap < -0.005 ? "Il manque de la marchandise" : s.gap > 0.005 ? "Il y a plus que prévu" : "Tout est juste"}</span></div>
      <div class="h-stat"><small>Produits comptés</small><strong>${s.counted.length} / ${rows.length}</strong><span>${s.missing.length ? `${s.missing.length} gardent leur quantité` : "Tout est compté"}</span></div>
      <div class="h-stat"><small>Écarts</small><strong>${s.gaps.length}</strong><span>produit${s.gaps.length > 1 ? "s" : ""} pas juste${s.gaps.length > 1 ? "s" : ""}</span></div>
    </div>
    ${open && isP ? `<div class="card stack ir-val"><strong>Tout est bon ?</strong><span class="hint">Kuizo met le stock à jour avec ce qui a été compté. Ce qui a bougé pendant le comptage est gardé.</span>
      <button class="btn primary" id="ir-ok" ${s.counted.length ? "" : "disabled"}>Valider et corriger le stock</button></div>` : open ? `<p class="hint">Le patron valide l'inventaire pour corriger le stock.</p>` : ""}
    <section class="s-group"><h2>Les écarts</h2>${s.gaps.length ? `<ul class="s-list ir-list">${s.gaps.map((r) => {
      const d = r.counted - r.expected, e = d * (r.price || 0);
      return `<li><span><strong>${esc(r.name)}</strong><small>${esc(r.zone_name)} · Kuizo pensait ${esc(q(r.expected, r.unit))}, compté ${esc(q(r.counted, r.unit))}</small></span>
        <span class="iv-val"><b class="${d < 0 ? "neg" : "pos"}">${d > 0 ? "+" : "−"}${esc(q(Math.abs(d), r.unit))}</b><small>${r.price != null ? (e > 0 ? "+" : "") + esc(fmtEur(e)) : "Pas de prix"}</small></span></li>`;
    }).join("")}</ul>` : `<div class="card empty"><strong>${s.counted.length ? "Aucun écart" : "Rien n'est encore compté"}</strong>${s.counted.length ? "<span>Tout ce qui a été compté est juste.</span>" : ""}</div>`}</section>
    ${s.missing.length ? `<details class="card ir-miss"><summary>${s.missing.length} produit${s.missing.length > 1 ? "s" : ""} pas compté${s.missing.length > 1 ? "s" : ""}</summary><ul>${s.missing.map((r) => `<li>${esc(r.name)} <small class="hint">${esc(r.zone_name)} · ${esc(q(r.expected, r.unit))}</small></li>`).join("")}</ul></details>` : ""}`;

  el.querySelector("#ir-back").addEventListener("click", () => renderInventaire(el));
  el.querySelector("#ir-pdf")?.addEventListener("click", () => invPdf(v, rows));
  el.querySelector("#ir-ok")?.addEventListener("click", () => sheet(`<h2>Valider l'inventaire ?</h2>
    <p>${s.counted.length} produit${s.counted.length > 1 ? "s" : ""} ${s.counted.length > 1 ? "vont être corrigés" : "va être corrigé"} dans le stock.${s.missing.length ? ` Les ${s.missing.length} pas comptés gardent leur quantité.` : ""}</p>
    <div class="btns"><button class="btn ghost" data-no>Pas encore</button><button class="btn primary" data-yes>Valider</button></div>`, (box, close) => {
    box.querySelector("[data-no]").addEventListener("click", close);
    box.querySelector("[data-yes]").addEventListener("click", async (e) => {
      e.currentTarget.disabled = true;
      const { error } = await sb.rpc("inv_validate", { p_inv: v.id });
      if (error) { e.currentTarget.disabled = false; return toast(frError(error)); }
      close(); toast("Inventaire validé, le stock est à jour");
      await loadInv();
      const done = inv.hist.find((h) => h.id === v.id);
      if (done) openInvReport(el, done); else renderInventaire(el);
    });
  }));
}

/* PDF pour le comptable : une page à imprimer ou enregistrer en PDF */
async function invPdf(v, rows) {
  const w = window.open("", "_blank");
  if (!w) return toast("Autorise les fenêtres pour ce site, puis réessaie");
  w.document.write(`<p style="font-family:sans-serif;padding:20px">Préparation du PDF…</p>`);
  try { rows = rows || await invRows(v.id); } catch (e) { w.close(); return toast(frError(e)); }
  const s = invSum(rows), r0 = resto();
  const fq = (n) => fmtQty(n), fe = (n) => fmtEur(n);
  const zones = [...new Set(rows.map((r) => r.zone_name))];
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Inventaire ${esc(invMonth(v.started_at))} · ${esc(r0?.name)}</title><style>
    body{font-family:Helvetica,Arial,sans-serif;color:#1d2a24;margin:32px;font-size:12px}
    h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:22px 0 6px;color:#0f3d2e}p{margin:0 0 4px}
    table{width:100%;border-collapse:collapse;table-layout:fixed}th:first-child,td:first-child{width:40%}th,td{padding:5px 6px;border-bottom:1px solid #dde3df;text-align:left}
    th{font-size:11px;text-transform:uppercase;color:#5b6b63}td.n,th.n{text-align:right;white-space:nowrap}
    .tot td{font-weight:bold;border-top:2px solid #1d2a24}.box{display:flex;gap:24px;margin:16px 0;padding:12px;border:1px solid #dde3df;border-radius:8px}
    .box b{display:block;font-size:16px}.muted{color:#5b6b63}.neg{color:#b42318}
    @media print{body{margin:12mm}button{display:none}}
  </style></head><body>
    <button onclick="print()" style="float:right;padding:8px 14px;font-size:14px">Imprimer / Enregistrer en PDF</button>
    <h1>Inventaire de ${esc(invMonth(v.started_at))}</h1>
    <p><b>${esc(r0?.name || "")}</b>${r0?.city ? " · " + esc(r0.city) : ""}</p>
    <p class="muted">Validé le ${esc(new Date(v.closed_at).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }))}${inv.names[v.closed_by] ? " par " + esc(inv.names[v.closed_by]) : ""} · Valeurs au prix d'achat</p>
    <div class="box"><div><span class="muted">Valeur du stock</span><b>${esc(fe(s.value))}</b></div><div><span class="muted">Écart d'inventaire</span><b class="${s.gap < 0 ? "neg" : ""}">${esc(fe(s.gap))}</b></div><div><span class="muted">Produits</span><b>${rows.length}</b></div></div>
    ${zones.map((zn) => { const zr = rows.filter((r) => r.zone_name === zn); const zt = zr.reduce((a, r) => a + (r.counted ?? r.expected) * (r.price || 0), 0);
      return `<h2>${esc(zn)}</h2><table><thead><tr><th>Produit</th><th class="n">Quantité</th><th>Unité</th><th class="n">Prix unitaire</th><th class="n">Valeur</th></tr></thead><tbody>
      ${zr.map((r) => { const qn = r.counted ?? r.expected; return `<tr><td>${esc(r.name)}${r.counted == null ? ' <span class="muted">(non compté)</span>' : ""}</td><td class="n">${esc(fq(qn))}</td><td>${esc(r.unit)}</td><td class="n">${r.price != null ? esc(fe(r.price)) : "—"}</td><td class="n">${r.price != null ? esc(fe(qn * r.price)) : "—"}</td></tr>`; }).join("")}
      <tr class="tot"><td colspan="4">Total ${esc(zn)}</td><td class="n">${esc(fe(zt))}</td></tr></tbody></table>`; }).join("")}
    <table style="margin-top:18px"><tbody><tr class="tot"><td>Valeur totale du stock</td><td class="n">${esc(fe(s.value))}</td></tr></tbody></table>
    ${s.gaps.length ? `<h2>Écarts</h2><table><thead><tr><th>Produit</th><th class="n">Attendu</th><th class="n">Compté</th><th class="n">Écart</th><th class="n">Valeur</th></tr></thead><tbody>
      ${s.gaps.map((r) => { const d = r.counted - r.expected; return `<tr><td>${esc(r.name)}</td><td class="n">${esc(fq(r.expected))} ${esc(r.unit)}</td><td class="n">${esc(fq(r.counted))} ${esc(r.unit)}</td><td class="n ${d < 0 ? "neg" : ""}">${d > 0 ? "+" : ""}${esc(fq(d))}</td><td class="n ${d < 0 ? "neg" : ""}">${r.price != null ? esc(fe(d * r.price)) : "—"}</td></tr>`; }).join("")}
      <tr class="tot"><td colspan="4">Total des écarts</td><td class="n">${esc(fe(s.gap))}</td></tr></tbody></table>` : ""}
    <p class="muted" style="margin-top:20px">Document généré par Kuizo.</p>
  </body></html>`;
  w.document.open(); w.document.write(html); w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 400);
}

/* ---------- Exports : paie et compta ---------- */
const xp = { month: null, d: null };
const MOIS_CAP = (d) => { const s = MONTHS[d.getMonth()] + " " + d.getFullYear(); return s.charAt(0).toUpperCase() + s.slice(1); };
const hm = (h) => { const t = Math.round(h * 60), H = Math.floor(t / 60), M = t % 60; return M ? `${H}h${String(M).padStart(2, "0")}` : `${H}h`; };
const h2 = (h) => Math.round(h * 100) / 100;
const NIGHT_FROM = 21, NIGHT_TO = 6;

/* Découpe une période de travail jour par jour : heures, heures de nuit (21 h à 6 h), heures du dimanche */
function splitWork(a, b) {
  const out = [];
  let cur = new Date(a);
  while (cur < b) {
    const d0 = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate());
    const d1 = addDays(d0, 1);
    const end = b < d1 ? b : d1;
    const ov = (x, y) => Math.max(0, (Math.min(end, y) - Math.max(cur, x)) / 3600000);
    const h = (end - cur) / 3600000;
    const night = ov(d0, new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), NIGHT_TO)) + ov(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), NIGHT_FROM), d1);
    out.push({ day: ymd(d0), h, night, sun: d0.getDay() === 0 ? h : 0 });
    cur = end;
  }
  return out;
}
const shiftSpan = (s) => {
  const [y, m, d] = s.day.split("-").map(Number), [a, b] = s.start_time.split(":").map(Number), [c, e] = s.end_time.split(":").map(Number);
  const st = new Date(y, m - 1, d, a, b); let en = new Date(y, m - 1, d, c, e);
  if (en <= st) en = addDays(en, 1);
  return [st, en];
};

async function loadExports() {
  const m0 = xp.month, m1 = new Date(m0.getFullYear(), m0.getMonth() + 1, 1);
  const w0 = mondayOf(m0);
  const lastSun = addDays(mondayOf(addDays(m1, -1)), 6);
  const res = await Promise.all([
    sb.from("members").select("user_id, role, display_name, job_title, created_at").eq("restaurant_id", state.rid).order("created_at"),
    sb.from("member_contracts").select("*").eq("restaurant_id", state.rid),
    sb.from("shifts").select("*").eq("restaurant_id", state.rid).gte("day", ymd(w0)).lte("day", ymd(lastSun)),
    sb.from("time_entries").select("*").eq("restaurant_id", state.rid).gte("clock_in", addDays(w0, -1).toISOString()).lt("clock_in", addDays(lastSun, 1).toISOString()).order("clock_in").limit(5000),
    sb.from("leave_requests").select("*").eq("restaurant_id", state.rid).eq("status", "acceptee").lte("start_date", ymd(addDays(m1, -1))).gte("end_date", ymd(m0)),
    sb.from("orders").select("id, supplier_name, total, note, received_at").eq("restaurant_id", state.rid).eq("status", "recue").gte("received_at", m0.toISOString()).lt("received_at", m1.toISOString()).order("received_at"),
    sb.from("movements").select("qty_delta, created_at, user_id, products(name, unit, price)").eq("restaurant_id", state.rid).eq("kind", "perte").gte("created_at", m0.toISOString()).lt("created_at", m1.toISOString()).order("created_at"),
    sb.from("inventories").select("*").eq("restaurant_id", state.rid).eq("status", "validee").gte("started_at", m0.toISOString()).lt("started_at", m1.toISOString()).order("started_at", { ascending: false }).limit(1)
  ]);
  for (const r of res) if (r.error) throw r.error;
  const [members, contracts, shifts, entries, leaves, orders, losses, invs] = res.map((r) => r.data);
  xp.d = { members, contracts, shifts, entries, leaves, orders, losses, inv: invs[0] || null, m0, m1, w0, lastSun };
  inv.names = Object.fromEntries(members.map((x) => [x.user_id, x.display_name]));
  xp.pay = computePay();
}

/* Les heures de chacun : pointées, sinon le planning (marqué) */
function computePay() {
  const { members, contracts, shifts, entries, leaves, m0, m1, w0, lastSun } = xp.d;
  const now = new Date(), inMonth = (day) => day >= ymd(m0) && day < ymd(m1);
  const people = [];
  const uids = [...new Set([...members.map((m) => m.user_id), ...shifts.map((s) => s.user_id), ...entries.map((e) => e.user_id)])];
  for (const uid of uids) {
    const mm = members.find((m) => m.user_id === uid);
    const contract = Number(contracts.find((c) => c.user_id === uid)?.weekly_hours) || null;
    const my = entries.filter((e) => e.user_id === uid), mys = shifts.filter((s) => s.user_id === uid);
    const rows = [], flags = [];
    const pointedDays = new Set(my.map((e) => ymd(new Date(e.clock_in))));
    for (const e of my) {
      const a = new Date(e.clock_in);
      let b = e.clock_out ? new Date(e.clock_out) : null, src = "pointé";
      if (!b) {
        const s = mys.find((x) => x.day === ymd(a));
        if (now - a < 16 * 3600000) { b = now; src = "en cours"; }
        else if (s) { b = shiftSpan(s)[1]; src = "départ du planning"; flags.push({ day: ymd(a), text: "Départ pas pointé : fin du planning prise" }); }
        else { flags.push({ day: ymd(a), text: "Départ pas pointé : pas compté" }); continue; }
      }
      rows.push({ start: a, end: b, src });
    }
    for (const s of mys) {
      if (pointedDays.has(s.day)) continue;
      const [a, b] = shiftSpan(s);
      if (b > now) continue;
      rows.push({ start: a, end: b, src: "planning" });
      if (inMonth(s.day)) flags.push({ day: s.day, text: `Pas pointé : heures du planning (${hLabel(s.start_time)}–${hLabel(s.end_time)})` });
    }
    rows.sort((x, y) => x.start - y.start);
    const days = {};
    for (const r of rows) for (const p of splitWork(r.start, r.end)) {
      const d = days[p.day] || (days[p.day] = { h: 0, night: 0, sun: 0, src: new Set() });
      d.h += p.h; d.night += p.night; d.sun += p.sun; d.src.add(r.src);
    }
    /* Semaines rattachées au mois où elles se terminent (dimanche) */
    const weeks = [];
    for (let w = w0; w <= lastSun; w = addDays(w, 7)) {
      const sun = addDays(w, 6);
      if (!inMonth(ymd(sun))) continue;
      let h = 0; for (let i = 0; i < 7; i++) h += days[ymd(addDays(w, i))]?.h || 0;
      const hs10 = Math.max(0, Math.min(h, 39) - 35), hs20 = Math.max(0, Math.min(h, 43) - 39), hs50 = Math.max(0, h - 43);
      const comp = contract && contract < 35 ? Math.max(0, Math.min(h, 35) - contract) : 0;
      if (h > 0) weeks.push({ from: w, to: sun, h, hs10, hs20, hs50, comp });
    }
    const md = Object.entries(days).filter(([k]) => inMonth(k));
    const sum = (f) => md.reduce((t, [, d]) => t + d[f], 0);
    const lv = leaves.filter((l) => l.user_id === uid).map((l) => {
      const a = l.start_date < ymd(m0) ? ymd(m0) : l.start_date, b = l.end_date >= ymd(m1) ? ymd(addDays(m1, -1)) : l.end_date;
      return { from: a, to: b, days: Math.round((parseYmd(b) - parseYmd(a)) / 864e5) + 1, reason: l.reason || "" };
    });
    const total = sum("h");
    if (!total && !lv.length && !weeks.some((w) => w.h)) continue;
    people.push({
      uid, name: mm?.display_name || "Ancien membre", poste: mm ? posteOf(mm) : "", contract,
      total, night: sum("night"), sun: sum("sun"),
      hs10: weeks.reduce((t, w) => t + w.hs10, 0), hs20: weeks.reduce((t, w) => t + w.hs20, 0), hs50: weeks.reduce((t, w) => t + w.hs50, 0), comp: weeks.reduce((t, w) => t + w.comp, 0),
      leaveDays: lv.reduce((t, l) => t + l.days, 0), leaves: lv, weeks,
      days: md.sort(([a], [b]) => a.localeCompare(b)).map(([k, d]) => ({ day: k, h: d.h, night: d.night, sun: d.sun, src: [...d.src].join(", ") })),
      flags: flags.filter((f) => inMonth(f.day)).sort((a, b) => a.day.localeCompare(b.day))
    });
  }
  return people.sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

function computeCompta() {
  const { orders, losses } = xp.d;
  const ref = (o) => { const m = /Facture\s+([^\s(]+)/.exec(o.note || ""); return m ? m[1] : ""; };
  const ords = orders.map((o) => ({ date: new Date(o.received_at), supplier: o.supplier_name || "Sans nom", ref: ref(o), total: Number(o.total || 0) }));
  const bySup = {};
  for (const o of ords) { const s = bySup[o.supplier] || (bySup[o.supplier] = { supplier: o.supplier, n: 0, total: 0 }); s.n++; s.total += o.total; }
  const sups = Object.values(bySup).sort((a, b) => b.total - a.total);
  const loss = losses.map((l) => { const q = -Number(l.qty_delta), p = l.products?.price == null ? null : Number(l.products.price); return { date: new Date(l.created_at), name: l.products?.name || "Produit supprimé", unit: l.products?.unit || "", qty: q, price: p, value: p == null ? 0 : q * p, who: inv.names[l.user_id] || "" }; });
  return { ords, sups, spent: ords.reduce((t, o) => t + o.total, 0), loss, lossValue: loss.reduce((t, l) => t + l.value, 0) };
}

const xpMonth = () => { if (!xp.month) { const n = new Date(); xp.month = new Date(n.getFullYear(), n.getMonth() - (n.getDate() < 8 ? 1 : 0), 1); } };
async function renderExports(el) {
  xpMonth();
  el.innerHTML = `<div class="page-head"><div><h1>Paie et compta</h1><p>Chargement…</p></div></div>`;
  try { await loadExports(); } catch (e) { el.innerHTML += `<p class="error">${esc(frError(e))}</p>`; return; }
  drawExports(el);
}

function drawExports(el) {
  const P = xp.pay, C = computeCompta(), d = xp.d;
  const nFlags = P.reduce((t, p) => t + p.flags.length, 0);
  const cur = new Date(), isCur = xp.month.getFullYear() === cur.getFullYear() && xp.month.getMonth() === cur.getMonth();
  el.innerHTML = `<div class="page-head"><div><h1>Paie et compta</h1><p>Les heures et les chiffres du mois, à télécharger pour ton comptable.</p></div></div>
    <div class="xp-month"><button class="btn ghost small" id="xp-prev" aria-label="Mois d'avant">‹</button><strong>${esc(MOIS_CAP(xp.month))}</strong><button class="btn ghost small" id="xp-next" aria-label="Mois d'après" ${isCur ? "disabled" : ""}>›</button>${isCur ? `<span class="tag warn">Mois pas fini</span>` : ""}</div>

    <section class="card stack xp-card">
      <div class="xp-head"><div><h2>Paie</h2><p class="hint">Heures du mois, heures sup (convention HCR), nuit (21 h à 6 h), dimanches et congés.</p></div>
        <div class="btns"><button class="btn ghost small" data-x="pay-pdf">PDF</button><button class="btn primary small" data-x="pay-xls">Excel</button></div></div>
      ${nFlags ? `<div class="xp-flag"><strong>${nFlags} oubli${nFlags > 1 ? "s" : ""} de pointage</strong><span>Kuizo a pris les heures du planning. Vérifie-les avant d'envoyer.</span><button class="linkbtn" id="xp-flags">Voir</button></div>` : ""}
      ${P.length ? `<div class="xp-scroll"><table class="xp-t"><thead><tr><th>Personne</th><th>Contrat</th><th>Travaillé</th><th>Sup +10 %</th><th>Sup +20 %</th><th>Sup +50 %</th><th>Compl.</th><th>Nuit</th><th>Dimanche</th><th>Congés</th></tr></thead><tbody>
        ${P.map((p) => `<tr><td><b>${esc(p.name)}</b><small>${esc(p.poste)}${p.flags.length ? ` · <span class="neg">${p.flags.length} oubli${p.flags.length > 1 ? "s" : ""}</span>` : ""}</small></td><td>${p.contract ? esc(fmtQty(p.contract)) + " h" : "—"}</td><td><b>${esc(hm(p.total))}</b></td><td>${p.hs10 ? esc(hm(p.hs10)) : "—"}</td><td>${p.hs20 ? esc(hm(p.hs20)) : "—"}</td><td>${p.hs50 ? esc(hm(p.hs50)) : "—"}</td><td>${p.comp ? esc(hm(p.comp)) : "—"}</td><td>${p.night ? esc(hm(p.night)) : "—"}</td><td>${p.sun ? esc(hm(p.sun)) : "—"}</td><td>${p.leaveDays ? p.leaveDays + " j" : "—"}</td></tr>`).join("")}
      </tbody></table></div>` : `<div class="empty"><strong>Personne n'a travaillé ce mois-ci</strong><span>Les heures viennent du pointage et du planning.</span></div>`}
      <p class="hint" style="margin:0">Les heures sup sont comptées par semaine, et chaque semaine compte dans le mois où elle se termine. « Compl. » = heures complémentaires des temps partiels.</p>
    </section>

    <section class="card stack xp-card">
      <div class="xp-head"><div><h2>Compta</h2><p class="hint">Dépenses par fournisseur, commandes reçues, pertes et inventaire du mois. Montants hors taxes.</p></div>
        <div class="btns"><button class="btn ghost small" data-x="cpt-pdf">PDF</button><button class="btn primary small" data-x="cpt-xls">Excel</button></div></div>
      <div class="h-stats ir-stats">
        <div class="h-stat"><small>Dépenses</small><strong>${esc(fmtEur(C.spent))}</strong><span>${C.ords.length} commande${C.ords.length > 1 ? "s" : ""} reçue${C.ords.length > 1 ? "s" : ""}</span></div>
        <div class="h-stat"><small>Fournisseurs</small><strong>${C.sups.length}</strong><span>${C.sups[0] ? "Le plus gros : " + esc(C.sups[0].supplier) : "Aucun"}</span></div>
        <div class="h-stat"><small>Pertes</small><strong><span class="${C.lossValue > 0 ? "neg" : ""}">${esc(fmtEur(C.lossValue))}</span></strong><span>${C.loss.length} produit${C.loss.length > 1 ? "s" : ""} jeté${C.loss.length > 1 ? "s" : ""}</span></div>
        <div class="h-stat"><small>Inventaire</small><strong>${d.inv ? esc(fmtEur(d.inv.value_counted)) : "—"}</strong><span>${d.inv ? "Validé le " + esc(new Date(d.inv.closed_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })) : "Pas fait ce mois-ci"}</span></div>
      </div>
      ${C.sups.length ? `<ul class="s-list iv-hist">${C.sups.map((s) => `<li><span><strong>${esc(s.supplier)}</strong><small>${s.n} commande${s.n > 1 ? "s" : ""}</small></span><span class="iv-val"><b>${esc(fmtEur(s.total))}</b></span></li>`).join("")}</ul>` : ""}
      ${d.inv ? `<button class="btn ghost small" id="xp-inv" style="justify-self:start">PDF de l'inventaire</button>` : ""}
    </section>`;

  const go = (n) => { xp.month = new Date(xp.month.getFullYear(), xp.month.getMonth() + n, 1); renderExports(el); };
  el.querySelector("#xp-prev").addEventListener("click", () => go(-1));
  el.querySelector("#xp-next").addEventListener("click", () => go(1));
  el.querySelector("#xp-flags")?.addEventListener("click", () => sheet(`<h2>Oublis de pointage</h2><p class="hint" style="margin:0">Pour corriger, va dans le planning, onglet pointage.</p>
    <ul class="xp-fl">${P.filter((p) => p.flags.length).map((p) => p.flags.map((f) => `<li><b>${esc(p.name)}</b> · ${esc(parseYmd(f.day).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }))}<small>${esc(f.text)}</small></li>`).join("")).join("")}</ul>`, () => {}));
  el.querySelector("#xp-inv")?.addEventListener("click", () => invPdf(d.inv));
  el.querySelectorAll("[data-x]").forEach((b) => b.addEventListener("click", async () => {
    const x = b.dataset.x;
    if (x === "pay-pdf") return payPdf();
    if (x === "cpt-pdf") return comptaPdf(C);
    b.disabled = true;
    try { if (x === "pay-xls") await payXls(); else await comptaXls(C); }
    catch (e) { toast("L'export Excel n'a pas marché. Vérifie ta connexion et réessaie."); }
    b.disabled = false;
  }));
}

/* ----- Fichiers ----- */
let xlsxLoading = null;
function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return xlsxLoading || (xlsxLoading = new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
    s.onload = () => ok(window.XLSX); s.onerror = () => { xlsxLoading = null; ko(new Error("xlsx")); };
    document.head.appendChild(s);
  }));
}
const fileName = (what) => `Kuizo ${what} ${MONTHS[xp.month.getMonth()]} ${xp.month.getFullYear()} ${(resto()?.name || "").replace(/[^\p{L}\p{N} _-]/gu, "").trim()}`.trim();
async function writeXls(sheets, name) {
  const X = await loadXlsx();
  const wb = X.utils.book_new();
  for (const [title, rows, widths] of sheets) {
    const ws = X.utils.aoa_to_sheet(rows);
    if (widths) ws["!cols"] = widths.map((w) => ({ wch: w }));
    X.utils.book_append_sheet(wb, ws, title);
  }
  X.writeFile(wb, name + ".xlsx");
}
const dFr = (d) => (d instanceof Date ? d : parseYmd(d)).toLocaleDateString("fr-FR");

async function payXls() {
  const P = xp.pay;
  await writeXls([
    ["Récap", [["Personne", "Poste", "Contrat (h/sem)", "Heures travaillées", "Heures sup +10 %", "Heures sup +20 %", "Heures sup +50 %", "Heures complémentaires", "Heures de nuit (21h-6h)", "Heures du dimanche", "Jours de congé", "Oublis de pointage"],
      ...P.map((p) => [p.name, p.poste, p.contract || "", h2(p.total), h2(p.hs10), h2(p.hs20), h2(p.hs50), h2(p.comp), h2(p.night), h2(p.sun), p.leaveDays, p.flags.length])], [18, 16, 14, 16, 15, 15, 15, 20, 20, 17, 14, 17]],
    ["Détail par jour", [["Personne", "Date", "Heures", "Dont nuit", "Dont dimanche", "Source"],
      ...P.flatMap((p) => p.days.map((x) => [p.name, dFr(x.day), h2(x.h), h2(x.night), h2(x.sun), x.src]))], [18, 12, 10, 10, 13, 22]],
    ["Semaines", [["Personne", "Du", "Au", "Heures", "Sup +10 %", "Sup +20 %", "Sup +50 %", "Complémentaires"],
      ...P.flatMap((p) => p.weeks.map((w) => [p.name, dFr(w.from), dFr(w.to), h2(w.h), h2(w.hs10), h2(w.hs20), h2(w.hs50), h2(w.comp)]))], [18, 12, 12, 10, 11, 11, 11, 16]],
    ["Congés", [["Personne", "Du", "Au", "Jours", "Motif"], ...P.flatMap((p) => p.leaves.map((l) => [p.name, dFr(l.from), dFr(l.to), l.days, l.reason]))], [18, 12, 12, 8, 30]],
    ["Oublis", [["Personne", "Date", "Ce que Kuizo a fait"], ...P.flatMap((p) => p.flags.map((f) => [p.name, dFr(f.day), f.text]))], [18, 12, 50]]
  ], fileName("paie"));
}

async function comptaXls(C) {
  const sheets = [
    ["Fournisseurs", [["Fournisseur", "Commandes", "Total HT (€)"], ...C.sups.map((s) => [s.supplier, s.n, h2(s.total)]), ["Total", C.ords.length, h2(C.spent)]], [28, 12, 14]],
    ["Commandes reçues", [["Date", "Fournisseur", "Référence facture", "Total HT (€)"], ...C.ords.map((o) => [dFr(o.date), o.supplier, o.ref, h2(o.total)])], [12, 28, 18, 14]],
    ["Pertes", [["Date", "Produit", "Quantité", "Unité", "Prix unitaire (€)", "Valeur (€)", "Par"], ...C.loss.map((l) => [dFr(l.date), l.name, l.qty, l.unit, l.price ?? "", h2(l.value), l.who]), ["Total", "", "", "", "", h2(C.lossValue), ""]], [12, 28, 10, 10, 16, 12, 14]]
  ];
  if (xp.d.inv) {
    const rows = await invRows(xp.d.inv.id);
    sheets.push(["Inventaire", [["Zone", "Produit", "Quantité", "Unité", "Prix unitaire (€)", "Valeur (€)", "Compté"],
      ...rows.map((r) => { const q = r.counted ?? r.expected; return [r.zone_name, r.name, q, r.unit, r.price ?? "", h2(q * (r.price || 0)), r.counted == null ? "non" : "oui"]; })], [16, 28, 10, 10, 16, 12, 8]]);
  }
  await writeXls(sheets, fileName("compta"));
}

function printDoc(title, body) {
  const w = window.open("", "_blank");
  if (!w) return toast("Autorise les fenêtres pour ce site, puis réessaie");
  const r0 = resto();
  w.document.open();
  w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)} · ${esc(r0?.name || "")}</title><style>
    body{font-family:Helvetica,Arial,sans-serif;color:#1d2a24;margin:32px;font-size:12px}
    h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:22px 0 6px;color:#0f3d2e}p{margin:0 0 4px}
    table{width:100%;border-collapse:collapse}th,td{padding:5px 6px;border-bottom:1px solid #dde3df;text-align:left;vertical-align:top}
    th{font-size:10px;text-transform:uppercase;color:#5b6b63}td.n,th.n{text-align:right;white-space:nowrap}
    .tot td{font-weight:bold;border-top:2px solid #1d2a24}.box{display:flex;gap:24px;margin:16px 0;padding:12px;border:1px solid #dde3df;border-radius:8px}
    .box b{display:block;font-size:16px}.muted{color:#5b6b63}.neg{color:#b42318}.brk{page-break-inside:avoid}
    @media print{body{margin:12mm}button{display:none}}
  </style></head><body>
    <button onclick="print()" style="float:right;padding:8px 14px;font-size:14px">Imprimer / Enregistrer en PDF</button>
    <h1>${esc(title)}</h1><p><b>${esc(r0?.name || "")}</b>${r0?.city ? " · " + esc(r0.city) : ""}</p>
    <p class="muted">Fait le ${esc(new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }))} avec Kuizo</p>
    ${body}</body></html>`);
  w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 400);
}

function payPdf() {
  const P = xp.pay, dash = (v) => v ? esc(hm(v)) : "—";
  printDoc(`Heures pour la paie · ${MOIS_CAP(xp.month)}`, `
    <h2>Récapitulatif</h2>
    <table><thead><tr><th>Personne</th><th class="n">Contrat</th><th class="n">Travaillé</th><th class="n">Sup +10 %</th><th class="n">Sup +20 %</th><th class="n">Sup +50 %</th><th class="n">Compl.</th><th class="n">Nuit</th><th class="n">Dimanche</th><th class="n">Congés</th></tr></thead><tbody>
    ${P.map((p) => `<tr><td><b>${esc(p.name)}</b><br><span class="muted">${esc(p.poste)}</span></td><td class="n">${p.contract ? esc(fmtQty(p.contract)) + " h" : "—"}</td><td class="n"><b>${esc(hm(p.total))}</b></td><td class="n">${dash(p.hs10)}</td><td class="n">${dash(p.hs20)}</td><td class="n">${dash(p.hs50)}</td><td class="n">${dash(p.comp)}</td><td class="n">${dash(p.night)}</td><td class="n">${dash(p.sun)}</td><td class="n">${p.leaveDays ? p.leaveDays + " j" : "—"}</td></tr>`).join("")}
    </tbody></table>
    <p class="muted" style="margin-top:8px">Heures sup selon la convention HCR, calculées par semaine (semaine rattachée au mois où elle se termine). Nuit : de 21 h à 6 h. « Compl. » : heures complémentaires des temps partiels.</p>
    ${P.map((p) => `<div class="brk"><h2>${esc(p.name)}</h2>
      <table><thead><tr><th>Semaine</th><th class="n">Heures</th><th class="n">Sup +10 %</th><th class="n">Sup +20 %</th><th class="n">Sup +50 %</th><th class="n">Compl.</th></tr></thead><tbody>
      ${p.weeks.map((w) => `<tr><td>Du ${esc(dFr(w.from))} au ${esc(dFr(w.to))}</td><td class="n">${esc(hm(w.h))}</td><td class="n">${dash(w.hs10)}</td><td class="n">${dash(w.hs20)}</td><td class="n">${dash(w.hs50)}</td><td class="n">${dash(w.comp)}</td></tr>`).join("")}
      </tbody></table>
      ${p.leaves.length ? `<p style="margin-top:6px"><b>Congés :</b> ${p.leaves.map((l) => `du ${esc(dFr(l.from))} au ${esc(dFr(l.to))} (${l.days} j)`).join(", ")}</p>` : ""}
      ${p.flags.length ? `<p class="neg" style="margin-top:6px"><b>À vérifier :</b> ${p.flags.map((f) => `${esc(dFr(f.day))} : ${esc(f.text)}`).join(" · ")}</p>` : ""}</div>`).join("")}`);
}

function comptaPdf(C) {
  const d = xp.d;
  printDoc(`Compta · ${MOIS_CAP(xp.month)}`, `
    <div class="box"><div><span class="muted">Dépenses HT</span><b>${esc(fmtEur(C.spent))}</b></div><div><span class="muted">Commandes reçues</span><b>${C.ords.length}</b></div><div><span class="muted">Pertes</span><b class="neg">${esc(fmtEur(C.lossValue))}</b></div>${d.inv ? `<div><span class="muted">Stock à l'inventaire</span><b>${esc(fmtEur(d.inv.value_counted))}</b></div>` : ""}</div>
    <h2>Dépenses par fournisseur</h2>
    <table><thead><tr><th>Fournisseur</th><th class="n">Commandes</th><th class="n">Total HT</th></tr></thead><tbody>
    ${C.sups.map((s) => `<tr><td>${esc(s.supplier)}</td><td class="n">${s.n}</td><td class="n">${esc(fmtEur(s.total))}</td></tr>`).join("")}
    <tr class="tot"><td>Total</td><td class="n">${C.ords.length}</td><td class="n">${esc(fmtEur(C.spent))}</td></tr></tbody></table>
    <h2>Commandes reçues</h2>
    ${C.ords.length ? `<table><thead><tr><th>Date</th><th>Fournisseur</th><th>Référence</th><th class="n">Total HT</th></tr></thead><tbody>
    ${C.ords.map((o) => `<tr><td>${esc(dFr(o.date))}</td><td>${esc(o.supplier)}</td><td>${esc(o.ref || "—")}</td><td class="n">${esc(fmtEur(o.total))}</td></tr>`).join("")}</tbody></table>` : `<p class="muted">Aucune.</p>`}
    <h2>Pertes et produits jetés</h2>
    ${C.loss.length ? `<table><thead><tr><th>Date</th><th>Produit</th><th class="n">Quantité</th><th class="n">Prix unitaire</th><th class="n">Valeur</th></tr></thead><tbody>
    ${C.loss.map((l) => `<tr><td>${esc(dFr(l.date))}</td><td>${esc(l.name)}</td><td class="n">${esc(fmtQty(l.qty))} ${esc(l.unit)}</td><td class="n">${l.price != null ? esc(fmtEur(l.price)) : "—"}</td><td class="n">${esc(fmtEur(l.value))}</td></tr>`).join("")}
    <tr class="tot"><td colspan="4">Total des pertes</td><td class="n">${esc(fmtEur(C.lossValue))}</td></tr></tbody></table>` : `<p class="muted">Rien n'a été jeté.</p>`}
    ${d.inv ? `<h2>Inventaire</h2><p>Validé le ${esc(dFr(new Date(d.inv.closed_at)))} : stock de <b>${esc(fmtEur(d.inv.value_counted))}</b>, écart de ${esc(fmtEur(Number(d.inv.value_counted) - Number(d.inv.value_expected)))}. Le détail est dans le PDF de l'inventaire.</p>` : ""}`);
}

function zonesForm(el) {
  sheet(`<h2>Zones de rangement</h2><p class="hint" style="margin:0">Chambre froide, congélateur, réserve… Renomme, ajoute ou supprime.</p>
    <ul class="z-list">${stock.zones.map((z) => `<li><input data-id="${esc(z.id)}" maxlength="40" value="${esc(z.name)}" aria-label="Nom de la zone"><button class="btn danger small" data-del="${esc(z.id)}">Supprimer</button></li>`).join("")}</ul>
    <form class="z-add" id="za"><input id="za-n" maxlength="40" placeholder="Nouvelle zone" aria-label="Nouvelle zone"><button class="btn ghost small">Ajouter</button></form>
    <button class="btn primary" id="z-save">Enregistrer</button>`, (box, close) => {
    box.querySelector("#za").addEventListener("submit", async (e) => {
      e.preventDefault();
      const n = box.querySelector("#za-n").value.trim(); if (!n) return;
      const { error } = await sb.from("zones").insert({ restaurant_id: state.rid, name: n, position: stock.zones.length + 1 });
      if (error) return toast(frError(error));
      close(); await refresh(el); zonesForm(el);
    });
    box.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Confirmer"; return; }
      const { error } = await sb.from("zones").delete().eq("id", b.dataset.del);
      if (error) return toast(frError(error));
      if (stock.zone === b.dataset.del) stock.zone = "all";
      close(); await refresh(el); zonesForm(el);
    }));
    box.querySelector("#z-save").addEventListener("click", async () => {
      for (const i of box.querySelectorAll(".z-list input")) {
        const z = stock.zones.find((x) => x.id === i.dataset.id), n = i.value.trim();
        if (n && n !== z.name) { const { error } = await sb.from("zones").update({ name: n }).eq("id", z.id); if (error) return toast(frError(error)); }
      }
      close(); toast("Zones enregistrées"); refresh(el);
    });
  });
}

/* Scanner un code-barres avec l'appareil photo */
let qrLib = null;
function loadScanner() {
  if (window.Html5Qrcode) return Promise.resolve();
  if (!qrLib) qrLib = new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js"; s.onload = ok; s.onerror = () => { qrLib = null; ko(new Error("Le scanner n'a pas pu se charger. Vérifie ta connexion internet.")); }; document.head.appendChild(s); });
  return qrLib;
}

async function lookupBarcode(code) {
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_fr,brands,image_front_small_url`);
    if (!r.ok) return null;
    const j = await r.json();
    if (j.status !== 1 || !j.product) return null;
    const pr = j.product, name = (pr.product_name_fr || pr.product_name || "").trim(), brand = (pr.brands || "").split(",")[0].trim();
    return { name: [name, brand && !name.toLowerCase().includes(brand.toLowerCase()) ? brand : ""].filter(Boolean).join(" ").slice(0, 80), image_url: /^https:\/\//.test(pr.image_front_small_url || "") ? pr.image_front_small_url : null };
  } catch { return null; }
}

function scanFlow(el) {
  let scanner = null, done = false;
  const handle = async (code, close) => {
    if (done) return; done = true;
    code = String(code).replace(/\D/g, "");
    if (scanner) { try { await scanner.stop(); } catch {} }
    close();
    const known = stock.products.find((p) => p.barcode === code);
    if (known) { toast(`${known.name} : indique la quantité reçue`); return inForm(el, known); }
    toast("Recherche du produit…");
    const info = await lookupBarcode(code);
    if (info?.name) toast("Produit trouvé, vérifie les infos"); else toast("Produit inconnu, complète les infos");
    productForm(el, null, { barcode: code, name: info?.name || "", image_url: info?.image_url || null });
  };
  sheet(`<h2>Scanner un produit</h2><p class="hint" style="margin:0">Vise le code-barres avec l'appareil photo.</p>
    <div id="qr-reader" class="qr-box"><p class="hint">Ouverture de l'appareil photo…</p></div>
    <form class="z-add" id="qr-man"><input id="qr-code" inputmode="numeric" maxlength="14" placeholder="Ou tape le code-barres" aria-label="Code-barres"><button class="btn ghost small">OK</button></form>`, (box, close) => {
    box.querySelector("#qr-man").addEventListener("submit", (e) => { e.preventDefault(); const c = box.querySelector("#qr-code").value.replace(/\D/g, ""); if (c.length >= 6) handle(c, close); });
    loadScanner().then(() => {
      if (done || !document.getElementById("qr-reader")) return;
      const F = window.Html5QrcodeSupportedFormats;
      scanner = new window.Html5Qrcode("qr-reader", { formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128], verbose: false });
      return scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 260, height: 140 } }, (txt) => handle(txt, close), () => {});
    }).catch((e) => { const r = box.querySelector("#qr-reader"); if (r) r.innerHTML = `<p class="error">${esc(/Permission|NotAllowed/i.test(String(e)) ? "L'appareil photo est bloqué. Autorise-le dans les réglages du navigateur, ou tape le code ci-dessous." : /NotFound|no camera/i.test(String(e)) ? "Pas d'appareil photo trouvé. Tape le code ci-dessous." : (e.message || String(e)))}</p>`; });
    return () => { done = true; if (scanner) scanner.stop().catch(() => {}); };
  });
}

/* ---------- Commandes et fournisseurs ---------- */
const DAYS = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const DAYS_S = ["", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const STATUS = { brouillon: ["Brouillon", "warn"], envoyee: ["Envoyée", "info"], recue: ["Reçue", "ok"], annulee: ["Annulée", "bad"] };
const ord = { tab: "acommander", suppliers: [], links: [], orders: [], changes: [], pick: {}, qty: {}, off: {}, month: null };
const isoDay = (d) => d.getDay() || 7;
const fmtTime = (d) => `${d.getHours()} h${d.getMinutes() ? " " + String(d.getMinutes()).padStart(2, "0") : ""}`;
function relDay(d) {
  const t = new Date(), a = new Date(t.getFullYear(), t.getMonth(), t.getDate()), b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const n = Math.round((b - a) / 86400000);
  if (n === 0) return "aujourd'hui";
  if (n === 1) return "demain";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" });
}
const supplierOf = (id) => ord.suppliers.find((s) => s.id === id);
const prod = (id) => stock.products.find((p) => p.id === id);
const memberName = (uid) => (state.team || []).find((m) => m.user_id === uid)?.display_name || "";
function linkPrice(p, sid) {
  const l = ord.links.find((x) => x.product_id === p.id && x.supplier_id === sid);
  if (l && l.price != null) return Number(l.price);
  return p.supplier_id === sid && p.price != null ? Number(p.price) : null;
}
const productSuppliers = (p) => ord.links.filter((l) => l.product_id === p.id).map((l) => supplierOf(l.supplier_id)).filter(Boolean);
const roundQty = (q, unit) => ["pièce", "botte", "boîte", "bouteille", "g", "cl"].includes(unit) ? Math.ceil(q - 1e-9) : Math.ceil(q * 10 - 1e-9) / 10;
function suggestQty(p) {
  const target = Number(p.ideal_qty) > 0 ? Number(p.ideal_qty) : Number(p.min_qty) * 2;
  return Math.max(roundQty(target - p.total, p.unit), roundQty(Number(p.min_qty) - p.total, p.unit), 0);
}
const toBuy = () => stock.products.filter((p) => Number(p.min_qty) > 0 && p.total < Number(p.min_qty));
const openOrders = () => ord.orders.filter((o) => o.status === "brouillon" || o.status === "envoyee");
const inOrder = (pid) => openOrders().find((o) => o.order_lines.some((l) => l.product_id === pid));
const orderTotal = (o) => o.status === "recue" ? Number(o.total || 0) : o.order_lines.reduce((t, l) => t + Number(l.qty) * Number(l.unit_price || 0), 0);

/* Prochaine livraison possible et heure limite pour commander */
function nextDelivery(s, now = new Date()) {
  if (!s || !s.delivery_days?.length) return null;
  const [hh, mm] = (s.cutoff_time || "23:59").split(":").map(Number);
  const before = s.cutoff_days_before ?? 1;
  for (let i = 0; i <= 21; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (!s.delivery_days.includes(isoDay(d))) continue;
    const dl = new Date(d.getFullYear(), d.getMonth(), d.getDate() - before, hh, mm);
    if (dl > now) return { date: d, deadline: dl, hasCutoff: !!s.cutoff_time };
  }
  return null;
}
const cutoffWhen = (n) => n === 0 ? "le jour même" : n === 1 ? "la veille" : `${n} jours avant`;
function scheduleText(s) {
  const days = (s.delivery_days || []).slice().sort().map((d) => DAYS_S[d].toLowerCase() + ".").join(", ");
  return [days ? "Livre " + days : "", s.cutoff_time ? `commande avant ${fmtTime(new Date(2000, 0, 1, ...s.cutoff_time.split(":").map(Number)))} ${cutoffWhen(s.cutoff_days_before ?? 1)}` : ""].filter(Boolean).join(" · ");
}
function deliveryHtml(s) {
  const nd = nextDelivery(s);
  if (!nd) return s.delivery_days?.length ? "" : "Jours de livraison non renseignés.";
  const urgent = nd.hasCutoff && nd.deadline - new Date() < 6 * 3600000;
  return `Livraison ${esc(relDay(nd.date))}${nd.hasCutoff ? ` si tu commandes avant <b class="${urgent ? "o-urgent" : ""}">${esc(relDay(nd.deadline))} ${esc(fmtTime(nd.deadline))}</b>` : ""}`;
}

async function loadOrders() {
  const [o, c] = await Promise.all([
    sb.from("orders").select("*, order_lines(*)").eq("restaurant_id", state.rid).order("created_at", { ascending: false }).limit(300),
    sb.from("price_changes").select("*").eq("restaurant_id", state.rid).order("created_at", { ascending: false }).limit(50),
    loadStock()
  ]);
  if (o.error) throw o.error;
  ord.orders = o.data; ord.changes = c.error ? [] : c.data;
}

async function renderOrders(el) {
  el.innerHTML = `<div class="page-head"><div><h1>Commandes</h1><p>Chargement…</p></div></div>`;
  try { await loadOrders(); } catch (e) { el.innerHTML += `<p class="error">${esc(frError(e))}</p>`; return; }
  drawOrders(el);
}

function drawOrders(el) {
  const tabs = [["acommander", "À commander"], ["commandes", "Commandes"], ["fournisseurs", "Fournisseurs"]];
  if (myRole() === "patron") tabs.push(["depenses", "Dépenses"]);
  if (!tabs.some((t) => t[0] === ord.tab)) ord.tab = "acommander";
  const nBuy = toBuy().length, nOpen = openOrders().length;
  el.innerHTML = `<div class="page-head"><div><h1>Commandes</h1><p>${nBuy} produit${nBuy > 1 ? "s" : ""} à racheter · ${nOpen} commande${nOpen > 1 ? "s" : ""} en cours</p></div>
      <div class="btns"><button class="btn primary small" id="o-facture">${svg("cam")}Lire une facture</button></div></div>
    <div class="o-tabs" role="tablist">${tabs.map(([id, l]) => `<button role="tab" aria-selected="${ord.tab === id}" data-t="${id}">${l}${id === "acommander" && nBuy ? ` <span class="o-count">${nBuy}</span>` : ""}${id === "commandes" && nOpen ? ` <span class="o-count">${nOpen}</span>` : ""}</button>`).join("")}</div>
    <div id="o-body"></div>`;
  el.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { ord.tab = b.dataset.t; drawOrders(el); }));
  el.querySelector("#o-facture").addEventListener("click", () => invoiceFlow(async () => { ord.tab = "commandes"; try { await loadOrders(); } catch { /* affiché plus bas */ } drawOrders(el); }));
  const body = el.querySelector("#o-body");
  ({ acommander: drawToBuy, commandes: drawOrderList, fournisseurs: drawSuppliers, depenses: drawSpend })[ord.tab](el, body);
}

/* À commander : ce qui est sous le seuil, regroupé par fournisseur */
function drawToBuy(el, body) {
  const list = toBuy();
  if (!stock.products.length) { body.innerHTML = `<div class="card empty" style="padding:28px"><strong>Pas encore de produits</strong><span>Ajoute tes produits dans le stock avec un seuil d'alerte : quand il en reste moins, ils apparaîtront ici.</span><a class="btn primary" href="#stock">Ouvrir le stock</a></div>`; return; }
  if (!list.length) { body.innerHTML = `<div class="card empty" style="padding:28px"><strong>Rien à racheter</strong><span>Quand un produit passe sous son seuil d'alerte, il apparaît ici avec la quantité à commander pour remonter à son stock idéal.</span></div>`; return; }
  const isOn = (p) => ord.off[p.id] === undefined ? !inOrder(p.id) : !ord.off[p.id];
  const qtyOf = (p) => ord.qty[p.id] ?? suggestQty(p);
  const groups = new Map();
  for (const p of list) {
    const sid = ord.pick[p.id] ?? p.supplier_id ?? productSuppliers(p)[0]?.id ?? "";
    if (!groups.has(sid)) groups.set(sid, []);
    groups.get(sid).push(p);
  }
  const keys = [...groups.keys()].sort((a, b) => (a === "") - (b === "") || (supplierOf(a)?.name || "").localeCompare(supplierOf(b)?.name || ""));
  body.innerHTML = `<p class="hint o-intro">Kuizo propose de quoi remonter chaque produit à son stock idéal. Change les quantités si besoin, puis prépare la commande.</p>` + keys.map((sid) => {
    const s = supplierOf(sid), items = groups.get(sid);
    const total = items.filter(isOn).reduce((t, p) => t + (linkPrice(p, sid) || 0) * qtyOf(p), 0);
    const rows = items.map((p) => {
      const busy = inOrder(p.id), on = isOn(p), q = qtyOf(p), price = s ? linkPrice(p, sid) : null;
      const alts = s ? productSuppliers(p) : ord.suppliers;
      const altSel = !s ? (ord.suppliers.length ? `<select class="o-alt" aria-label="Fournisseur pour ${esc(p.name)}"><option value="">Choisir un fournisseur…</option>${ord.suppliers.map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join("")}</select>` : "")
        : alts.length > 1 ? `<select class="o-alt" aria-label="Fournisseur pour ${esc(p.name)}">${alts.map((a) => { const lp = linkPrice(p, a.id); return `<option value="${esc(a.id)}" ${a.id === sid ? "selected" : ""}>${esc(a.name)}${lp != null ? " · " + esc(fmtPrice(lp)) : ""}</option>`; }).join("")}</select>` : "";
      return `<li data-id="${esc(p.id)}" class="${on ? "" : "off"}">
        <label class="o-check"><input type="checkbox" ${on ? "checked" : ""} aria-label="Commander ${esc(p.name)}"></label>
        <div class="o-prod"><strong>${esc(p.name)}</strong><small>Reste ${esc(fmtQty(p.total))} ${esc(p.unit)} · seuil ${esc(fmtQty(p.min_qty))}${Number(p.ideal_qty) > 0 ? ` · idéal ${esc(fmtQty(p.ideal_qty))}` : ""}</small>
          ${busy ? `<small class="o-busy">Déjà dans une commande ${busy.status === "brouillon" ? "en brouillon" : "envoyée"} (${esc(busy.supplier_name)})</small>` : ""}${altSel}</div>
        <span class="o-qty"><input inputmode="decimal" value="${esc(String(q).replace(".", ","))}" aria-label="Quantité de ${esc(p.name)}"><span>${esc(p.unit)}</span></span>
        <span class="o-price">${price != null ? esc(fmtPrice(price * q)) : ""}</span>
      </li>`;
    }).join("");
    return `<section class="card o-group">
      <div class="o-ghead"><div><h3>${s ? esc(s.name) : "Sans fournisseur"}</h3><p class="hint">${s ? deliveryHtml(s) : ord.suppliers.length ? "Choisis chez qui commander ces produits." : "Ajoute d'abord tes fournisseurs dans l'onglet Fournisseurs."}</p></div>
        ${s ? `<div class="o-total"><b>${esc(fmtPrice(total))}</b>${s.min_order ? `<small class="${total < s.min_order ? "o-under" : ""}">minimum ${esc(fmtPrice(s.min_order))}</small>` : ""}</div>` : ""}</div>
      <ul class="o-lines">${rows}</ul>
      ${s ? `<button class="btn primary" data-prep="${esc(sid)}">Préparer la commande</button>` : ""}
    </section>`;
  }).join("");
  body.querySelectorAll(".o-lines li").forEach((li) => {
    const id = li.dataset.id;
    li.querySelector("input[type=checkbox]").addEventListener("change", (e) => { ord.off[id] = !e.target.checked; drawToBuy(el, body); });
    li.querySelector(".o-qty input").addEventListener("change", (e) => { const v = num(e.target.value); if (v > 0) ord.qty[id] = v; drawToBuy(el, body); });
    li.querySelector(".o-alt")?.addEventListener("change", (e) => { if (e.target.value) { ord.pick[id] = e.target.value; drawToBuy(el, body); } });
  });
  body.querySelectorAll("[data-prep]").forEach((b) => b.addEventListener("click", async () => {
    const sid = b.dataset.prep;
    const chosen = groups.get(sid).filter(isOn).map((p) => ({ p, q: qtyOf(p) })).filter((x) => x.q > 0);
    if (!chosen.length) return toast("Coche au moins un produit");
    b.disabled = true;
    let o = ord.orders.find((x) => x.status === "brouillon" && x.supplier_id === sid);
    if (!o) {
      const r = await sb.from("orders").insert({ restaurant_id: state.rid, supplier_id: sid }).select().single();
      if (r.error) { b.disabled = false; return toast(frError(r.error)); }
      o = r.data;
    }
    const rows = chosen.map(({ p, q }) => ({ restaurant_id: state.rid, order_id: o.id, product_id: p.id, qty: q, unit_price: linkPrice(p, sid) }));
    const r2 = await sb.from("order_lines").upsert(rows, { onConflict: "order_id,product_id" });
    if (r2.error) { b.disabled = false; return toast(frError(r2.error)); }
    for (const { p } of chosen) { delete ord.qty[p.id]; delete ord.off[p.id]; delete ord.pick[p.id]; }
    toast("Commande prête : vérifie-la puis envoie-la");
    await loadOrders(); openOrder(el, o.id);
  }));
}

/* Liste des commandes */
function orderWhen(o) {
  const dt = (iso) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  if (o.status === "recue") return `Reçue le ${dt(o.received_at)}${memberName(o.received_by) ? " par " + memberName(o.received_by) : ""}`;
  if (o.status === "envoyee") return `Envoyée le ${dt(o.sent_at)}${memberName(o.sent_by) ? " par " + memberName(o.sent_by) : ""}`;
  if (o.status === "annulee") return `Créée le ${dt(o.created_at)}`;
  return `Préparée le ${dt(o.created_at)}${memberName(o.created_by) ? " par " + memberName(o.created_by) : ""}`;
}
function drawOrderList(el, body) {
  const sec = (title, list, hint) => list.length ? `<section class="s-group"><h2>${title}</h2>${hint ? `<p class="hint" style="margin:-4px 0 8px">${hint}</p>` : ""}<ul class="o-orders">${list.map((o) => `<li><button data-o="${esc(o.id)}">
      <span><strong>${esc(o.supplier_name || "Fournisseur supprimé")}</strong><small>${esc(orderWhen(o))} · ${o.order_lines.length} produit${o.order_lines.length > 1 ? "s" : ""}</small></span>
      <span class="o-right"><b>${esc(fmtPrice(orderTotal(o)))}</b><span class="tag ${STATUS[o.status][1]}">${STATUS[o.status][0]}</span></span></button></li>`).join("")}</ul></section>` : "";
  const drafts = ord.orders.filter((o) => o.status === "brouillon"), sent = ord.orders.filter((o) => o.status === "envoyee");
  const done = ord.orders.filter((o) => o.status === "recue" || o.status === "annulee").slice(0, 30);
  body.innerHTML = !ord.orders.length ? `<div class="card empty" style="padding:28px"><strong>Aucune commande pour l'instant</strong><span>Prépare ta première commande depuis l'onglet « À commander », ou crée-la à la main.</span><button class="btn primary" id="o-new">+ Nouvelle commande</button></div>`
    : `<div class="o-bar"><button class="btn ghost small" id="o-new">+ Nouvelle commande</button></div>
      ${sec("À envoyer", drafts)}${sec("En attente de livraison", sent, "Quand la livraison arrive, ouvre la commande et appuie sur « Réceptionner ».")}${sec("Terminées", done)}`;
  body.querySelectorAll("[data-o]").forEach((b) => b.addEventListener("click", () => openOrder(el, b.dataset.o)));
  body.querySelector("#o-new")?.addEventListener("click", () => {
    if (!ord.suppliers.length) { ord.tab = "fournisseurs"; drawOrders(el); return toast("Ajoute d'abord un fournisseur"); }
    sheet(`<h2>Nouvelle commande</h2><form class="stack" id="no"><label class="field">Fournisseur<select id="no-s">${ord.suppliers.slice().sort(byName).map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")}</select></label><button class="btn primary">Créer la commande</button></form>`, (box, close) => {
      box.querySelector("#no").addEventListener("submit", async (e) => {
        e.preventDefault();
        const sid = box.querySelector("#no-s").value;
        const ex = ord.orders.find((x) => x.status === "brouillon" && x.supplier_id === sid);
        if (ex) { close(); return openOrder(el, ex.id); }
        const r = await sb.from("orders").insert({ restaurant_id: state.rid, supplier_id: sid }).select().single();
        if (r.error) return toast(frError(r.error));
        close(); await loadOrders(); openOrder(el, r.data.id);
      });
    });
  });
}

/* Une commande */
function openOrder(el, id) {
  const o = ord.orders.find((x) => x.id === id);
  if (!o) { ord.tab = "commandes"; return drawOrders(el); }
  drawOrder(el, o);
  window.scrollTo(0, 0);
}
async function reloadOrder(el, id) { try { await loadOrders(); } catch (e) { return toast(frError(e)); } openOrder(el, id); }

function drawOrder(el, o) {
  const s = supplierOf(o.supplier_id), st = STATUS[o.status], edit = o.status === "brouillon", total = orderTotal(o);
  const lines = o.order_lines.slice().sort((a, b) => (prod(a.product_id)?.name || "").localeCompare(prod(b.product_id)?.name || ""));
  const inIt = new Set(lines.map((l) => l.product_id));
  const mine = stock.products.filter((p) => !inIt.has(p.id) && s && ord.links.some((l) => l.product_id === p.id && l.supplier_id === s.id));
  const others = stock.products.filter((p) => !inIt.has(p.id) && !mine.includes(p));
  const opt = (p) => `<option value="${esc(p.id)}">${esc(p.name)} (${esc(p.unit)})</option>`;
  const btns = o.status === "brouillon" ? `<button class="btn danger small" id="o-del">Supprimer</button><button class="btn primary small" id="o-send">Envoyer</button>`
    : o.status === "envoyee" ? `<button class="btn danger small" id="o-cancel">Annuler</button><button class="btn ghost small" id="o-resend">Renvoyer</button><button class="btn ghost small" id="o-edit">Modifier</button><button class="btn primary small" id="o-rx">Réceptionner</button>`
    : o.status === "annulee" ? `<button class="btn danger small" id="o-del">Supprimer</button>` : "";
  el.innerHTML = `<button class="linkbtn o-back" id="o-back">← Toutes les commandes</button>
    <div class="page-head"><div><h1>${esc(o.supplier_name || "Commande")}</h1><p><span class="tag ${st[1]}">${st[0]}</span> ${esc(orderWhen(o))}</p></div><div class="btns">${btns}</div></div>
    ${(o.status === "brouillon" || o.status === "envoyee") && s ? `<p class="hint o-intro">${deliveryHtml(s)}</p>` : ""}
    <div class="card stack">
      <ul class="o-lines o-edit">${lines.map((l) => {
        const p = prod(l.product_id), unit = p?.unit || "", name = p?.name || "Produit supprimé";
        if (o.status === "recue") return `<li><div class="o-prod"><strong>${esc(name)}</strong><small>Commandé ${esc(fmtQty(l.qty))} ${esc(unit)}${l.dlc ? ` · DLC ${esc(fmtDate(l.dlc))}` : ""}${l.unit_price != null ? ` · ${esc(fmtPrice(l.unit_price))} / ${esc(unit)}` : ""}</small></div>
          <span class="o-qty"><b>${esc(fmtQty(l.received_qty ?? 0))}</b> ${esc(unit)} reçu${Number(l.received_qty) < Number(l.qty) ? ` <span class="tag bad">−${esc(fmtQty(l.qty - (l.received_qty || 0)))}</span>` : ""}</span>
          <span class="o-price">${l.unit_price != null ? esc(fmtPrice(l.unit_price * (l.received_qty || 0))) : ""}</span></li>`;
        return `<li data-l="${esc(l.id)}"><div class="o-prod"><strong>${esc(name)}</strong><small>${l.unit_price != null ? esc(fmtPrice(l.unit_price)) + " / " + esc(unit) : "Prix non renseigné"}${p ? ` · en stock ${esc(fmtQty(p.total))} ${esc(unit)}` : ""}</small></div>
          <span class="o-qty">${edit ? `<input inputmode="decimal" value="${esc(String(l.qty).replace(".", ","))}" aria-label="Quantité de ${esc(name)}">` : `<b>${esc(fmtQty(l.qty))}</b>`}<span>${esc(unit)}</span></span>
          <span class="o-price">${l.unit_price != null ? esc(fmtPrice(l.unit_price * l.qty)) : ""}</span>
          ${edit ? `<button class="o-del" aria-label="Retirer ${esc(name)}">×</button>` : ""}</li>`;
      }).join("") || `<li class="hint">Aucun produit dans cette commande.</li>`}</ul>
      ${edit ? `<form class="o-addp" id="o-add"><select id="o-add-p" aria-label="Produit à ajouter"><option value="">+ Ajouter un produit…</option>${mine.length ? `<optgroup label="Chez ${esc(s.name)}">${mine.map(opt).join("")}</optgroup>` : ""}${others.length ? `<optgroup label="${mine.length ? "Autres produits" : "Produits"}">${others.map(opt).join("")}</optgroup>` : ""}</select><input id="o-add-q" inputmode="decimal" placeholder="Qté" aria-label="Quantité"><button class="btn ghost small">Ajouter</button></form>` : ""}
      <div class="o-sum"><span>Total${o.status === "recue" ? "" : " estimé"}</span><b>${esc(fmtPrice(total))}</b></div>
      ${s?.min_order && o.status !== "recue" && o.status !== "annulee" && total < Number(s.min_order) ? `<p class="o-under-msg">Il manque ${esc(fmtPrice(s.min_order - total))} pour atteindre le minimum de commande de ${esc(s.name)} (${esc(fmtPrice(s.min_order))}).</p>` : ""}
    </div>
    ${edit ? `<label class="field o-note">Note pour le fournisseur<textarea id="o-note" maxlength="500" rows="2" placeholder="Ex : livrer avant 10 h, merci">${esc(o.note || "")}</textarea></label>` : o.note ? `<p class="hint o-intro">Note : ${esc(o.note)}</p>` : ""}`;

  el.querySelector("#o-back").addEventListener("click", () => { ord.tab = "commandes"; drawOrders(el); });
  el.querySelectorAll(".o-edit li[data-l]").forEach((li) => {
    const lid = li.dataset.l;
    li.querySelector(".o-qty input")?.addEventListener("change", async (e) => {
      const v = num(e.target.value);
      const r = v > 0 ? await sb.from("order_lines").update({ qty: v }).eq("id", lid) : await sb.from("order_lines").delete().eq("id", lid);
      if (r.error) toast(frError(r.error));
      reloadOrder(el, o.id);
    });
    li.querySelector(".o-del")?.addEventListener("click", async () => {
      const { error } = await sb.from("order_lines").delete().eq("id", lid);
      if (error) toast(frError(error));
      reloadOrder(el, o.id);
    });
  });
  el.querySelector("#o-add-p")?.addEventListener("change", (e) => { const p = prod(e.target.value); if (p) el.querySelector("#o-add-q").value = String(suggestQty(p) || 1).replace(".", ","); });
  el.querySelector("#o-add")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = prod(el.querySelector("#o-add-p").value), q = num(el.querySelector("#o-add-q").value);
    if (!p) return toast("Choisis un produit");
    if (!(q > 0)) return toast("Indique une quantité");
    const { error } = await sb.from("order_lines").insert({ restaurant_id: state.rid, order_id: o.id, product_id: p.id, qty: q, unit_price: s ? linkPrice(p, s.id) : null });
    if (error) return toast(frError(error));
    reloadOrder(el, o.id);
  });
  el.querySelector("#o-note")?.addEventListener("change", async (e) => {
    const { error } = await sb.from("orders").update({ note: e.target.value.trim() || null }).eq("id", o.id);
    if (error) return toast(frError(error));
    o.note = e.target.value.trim() || null; toast("Note enregistrée");
  });
  el.querySelector("#o-send")?.addEventListener("click", () => { if (!o.order_lines.length) return toast("Ajoute au moins un produit"); sendSheet(el, o); });
  el.querySelector("#o-resend")?.addEventListener("click", () => sendSheet(el, o));
  el.querySelector("#o-rx")?.addEventListener("click", () => drawReceive(el, o));
  el.querySelector("#o-edit")?.addEventListener("click", async () => {
    const { error } = await sb.from("orders").update({ status: "brouillon" }).eq("id", o.id);
    if (error) return toast(frError(error));
    toast("Commande repassée en brouillon : pense à la renvoyer"); reloadOrder(el, o.id);
  });
  el.querySelector("#o-cancel")?.addEventListener("click", async (e) => {
    const b = e.currentTarget;
    if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Annuler pour de bon ?"; return; }
    const { error } = await sb.from("orders").update({ status: "annulee" }).eq("id", o.id);
    if (error) return toast(frError(error));
    toast("Commande annulée"); reloadOrder(el, o.id);
  });
  el.querySelector("#o-del")?.addEventListener("click", async (e) => {
    const b = e.currentTarget;
    if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Supprimer pour de bon ?"; return; }
    const { error } = await sb.from("orders").delete().eq("id", o.id);
    if (error) return toast(frError(error));
    toast("Commande supprimée"); await loadOrders(); ord.tab = "commandes"; drawOrders(el);
  });
}

/* Envoi par WhatsApp, SMS ou e-mail : le message est déjà écrit */
function orderMessage(o) {
  const s = supplierOf(o.supplier_id), nd = nextDelivery(s);
  const lines = o.order_lines.slice().sort((a, b) => (prod(a.product_id)?.name || "").localeCompare(prod(b.product_id)?.name || ""))
    .map((l) => { const p = prod(l.product_id); return `- ${fmtQty(l.qty)} ${p?.unit || ""} ${p?.name || ""}`.replace(/\s+/g, " "); });
  const when = nd ? ` pour la livraison de ${nd.date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}` : "";
  return `Bonjour,\n\nVoici notre commande${when} :\n${lines.join("\n")}${o.note ? `\n\n${o.note}` : ""}\n\nMerci !\n${me()?.display_name || ""} – ${resto()?.name || ""}`;
}
const waNumber = (phone) => { const t = String(phone).trim(), d = t.replace(/\D/g, ""); return t.startsWith("+") ? d : d.length === 10 && d.startsWith("0") ? "33" + d.slice(1) : d; };

function sendSheet(el, o) {
  const s = supplierOf(o.supplier_id), total = orderTotal(o);
  const under = s?.min_order && total < Number(s.min_order);
  sheet(`<h2>Envoyer à ${esc(o.supplier_name)}</h2>
    ${under ? `<p class="o-under-msg">Attention : ${esc(fmtPrice(total))}, en dessous du minimum de ${esc(fmtPrice(s.min_order))}.</p>` : ""}
    <label class="field">Message (tu peux le modifier)<textarea id="sd-msg" rows="9">${esc(orderMessage(o))}</textarea></label>
    <div class="sd-btns">
      ${s?.phone ? `<button class="btn ghost" data-ch="wa">WhatsApp</button><button class="btn ghost" data-ch="sms">SMS</button>` : ""}
      ${s?.email ? `<button class="btn ghost" data-ch="mail">E-mail</button>` : ""}
      <button class="btn ghost" data-ch="copy">Copier</button>
    </div>
    ${!s?.phone && !s?.email ? `<p class="hint">Ajoute le téléphone ou l'e-mail de ${esc(o.supplier_name)} dans l'onglet Fournisseurs pour l'envoyer en un clic.</p>` : ""}
    <div class="sd-done" id="sd-done" ${o.status === "envoyee" ? "hidden" : ""}><p>Le message est parti ?</p><button class="btn primary" id="sd-ok">Oui, la commande est envoyée</button></div>`, (box, close) => {
    const text = () => box.querySelector("#sd-msg").value;
    box.querySelectorAll("[data-ch]").forEach((b) => b.addEventListener("click", async () => {
      const ch = b.dataset.ch;
      if (ch === "copy") { try { await navigator.clipboard.writeText(text()); toast("Message copié"); } catch { box.querySelector("#sd-msg").select(); toast("Sélectionne le texte et copie-le"); } }
      if (ch === "wa") window.open(`https://wa.me/${waNumber(s.phone)}?text=${encodeURIComponent(text())}`, "_blank", "noopener");
      if (ch === "sms") location.href = `sms:${s.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text())}`;
      if (ch === "mail") location.href = `mailto:${encodeURIComponent(s.email).replace("%40", "@")}?subject=${encodeURIComponent("Commande " + (resto()?.name || ""))}&body=${encodeURIComponent(text())}`;
      box.querySelector("#sd-done").hidden = o.status === "envoyee";
    }));
    box.querySelector("#sd-ok").addEventListener("click", async () => {
      const { error } = await sb.from("orders").update({ status: "envoyee" }).eq("id", o.id);
      if (error) return toast(frError(error));
      close(); toast("Commande envoyée"); reloadOrder(el, o.id);
    });
  });
}

/* Réception de la livraison */
function drawReceive(el, o) {
  const lines = o.order_lines.slice().sort((a, b) => (prod(a.product_id)?.name || "").localeCompare(prod(b.product_id)?.name || ""));
  el.innerHTML = `<button class="linkbtn o-back" id="r-back">← Retour à la commande</button>
    <div class="page-head"><div><h1>Réception</h1><p>${esc(o.supplier_name)} · Décoche ce qui n'est pas arrivé, corrige les quantités et les prix, ajoute les dates limites.</p></div></div>
    <ul class="r-list">${lines.map((l) => {
      const p = prod(l.product_id), unit = p?.unit || "", old = p && o.supplier_id ? linkPrice(p, o.supplier_id) : null, pr = l.unit_price ?? old;
      return `<li data-l="${esc(l.id)}">
        <label class="r-top"><input type="checkbox" checked><span><strong>${esc(p?.name || "Produit supprimé")}</strong><small>Commandé : ${esc(fmtQty(l.qty))} ${esc(unit)}</small></span></label>
        <div class="r-fields">
          <label class="field">Reçu (${esc(unit)})<input class="r-q" inputmode="decimal" value="${esc(String(l.qty).replace(".", ","))}"></label>
          <label class="field">Prix (€ / ${esc(unit)})<input class="r-p" inputmode="decimal" value="${pr != null ? esc(String(pr).replace(".", ",")) : ""}" data-old="${old ?? ""}"></label>
          <label class="field">DLC<input class="r-d" type="date"></label>
        </div>
        <p class="r-up" hidden></p></li>`;
    }).join("")}</ul>
    <p id="r-msg"></p>
    <div class="btns"><button class="btn primary" id="r-ok">Valider la réception</button></div>`;
  el.querySelector("#r-back").addEventListener("click", () => openOrder(el, o.id));
  el.querySelectorAll(".r-list li").forEach((li) => {
    const cb = li.querySelector("input[type=checkbox]"), pi = li.querySelector(".r-p"), up = li.querySelector(".r-up");
    cb.addEventListener("change", () => { li.classList.toggle("off", !cb.checked); li.querySelectorAll(".r-fields input").forEach((i) => { i.disabled = !cb.checked; }); });
    const check = () => {
      const old = pi.dataset.old === "" ? null : Number(pi.dataset.old), v = num(pi.value);
      if (old != null && v > old + 1e-9) { up.hidden = false; up.textContent = `Prix en hausse : ${fmtPrice(old)} → ${fmtPrice(v)} (+${Math.round((v - old) / old * 100)} %)`; } else up.hidden = true;
    };
    pi.addEventListener("input", check); check();
  });
  el.querySelector("#r-ok").addEventListener("click", async (e) => {
    const msg = el.querySelector("#r-msg"), out = [];
    for (const li of el.querySelectorAll(".r-list li")) {
      const on = li.querySelector("input[type=checkbox]").checked;
      const q = on ? num(li.querySelector(".r-q").value) : 0, pv = li.querySelector(".r-p").value.trim(), pr = pv ? num(pv) : null;
      if (on && (isNaN(q) || q < 0)) { msg.className = "error"; msg.textContent = "Une quantité reçue n'est pas un nombre."; return; }
      if (pr !== null && (isNaN(pr) || pr < 0)) { msg.className = "error"; msg.textContent = "Un prix n'est pas un nombre."; return; }
      out.push({ id: li.dataset.l, qty: q, price: pr, dlc: on ? li.querySelector(".r-d").value || null : null });
    }
    e.currentTarget.disabled = true;
    const { data, error } = await sb.rpc("order_receive", { p_order: o.id, p_lines: out });
    if (error) { e.currentTarget.disabled = false; msg.className = "error"; msg.textContent = frError(error); return; }
    toast(data > 0 ? `Livraison ajoutée au stock. ${data} prix en hausse` : "Livraison ajoutée au stock");
    reloadOrder(el, o.id);
  });
}

/* Fournisseurs */
/* Grands fournisseurs de la restauration en France, proposés quand on tape un nom (on peut écrire n'importe quel autre) */
const KNOWN_SUPPLIERS = [
  ["C10", "boissons"], ["Distriboissons", "boissons"], ["EpiSaveurs", "épicerie"], ["France Boissons", "boissons"],
  ["France Frais", "produits frais"], ["Metro", "cash & carry"], ["PassionFroid", "surgelés, viande, crèmerie"],
  ["Promocash", "cash & carry"], ["Relais d'Or", "glaces"], ["Sysco France", "grossiste alimentaire"],
  ["TerreAzur", "fruits, légumes, marée"], ["Transgourmet", "grossiste alimentaire"], ["Vivalya", "fruits et légumes"]
];
const byName = (a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" });

function drawSuppliers(el, body) {
  const q = (ord.spq || "").trim().toLowerCase();
  const list = ord.suppliers.slice().sort(byName).filter((s) => !q || [s.name, s.phone, s.email].some((x) => (x || "").toLowerCase().includes(q)));
  body.innerHTML = `<div class="o-bar sp-tools"><input id="sp-q" type="search" placeholder="Rechercher un fournisseur" aria-label="Rechercher un fournisseur" value="${esc(ord.spq || "")}"><button class="btn primary small" id="sp-add">+ Ajouter un fournisseur</button></div>` + (ord.suppliers.length
    ? (!list.length ? `<div class="card empty" style="padding:24px"><strong>Aucun fournisseur ne correspond</strong><button class="btn ghost small" id="sp-add-q">+ Ajouter « ${esc(ord.spq.trim())} »</button></div>` : `<ul class="o-orders">${list.map((s) => { const n = ord.links.filter((l) => l.supplier_id === s.id).length; return `<li><button data-s="${esc(s.id)}">
        <span class="sp-main"><span class="s-ph">${esc(s.name.charAt(0).toUpperCase())}</span><span><strong>${esc(s.name)}</strong><small>${esc([s.phone, s.email].filter(Boolean).join(" · ") || "Pas de contact")}</small><small>${esc([scheduleText(s), s.min_order ? "minimum " + fmtPrice(s.min_order) : ""].filter(Boolean).join(" · ") || "Jours de livraison non renseignés")}</small></span></span>
        <span class="o-right"><small>${n} produit${n > 1 ? "s" : ""}</small></span></button></li>`; }).join("")}</ul>`)
    : `<div class="card empty" style="padding:28px"><strong>Aucun fournisseur</strong><span>Ajoute tes fournisseurs avec leur contact, leurs jours de livraison et l'heure limite pour commander.</span></div>`);
  body.querySelector("#sp-add").addEventListener("click", () => supplierForm(el));
  body.querySelector("#sp-add-q")?.addEventListener("click", () => supplierForm(el, null, ord.spq.trim()));
  body.querySelector("#sp-q").addEventListener("input", (e) => { ord.spq = e.target.value; const pos = e.target.selectionStart; drawSuppliers(el, body); const i = body.querySelector("#sp-q"); i.focus(); i.setSelectionRange(pos, pos); });
  body.querySelectorAll("[data-s]").forEach((b) => b.addEventListener("click", () => supplierDetail(el, supplierOf(b.dataset.s))));
}

async function refreshOrders(el) { try { await loadOrders(); } catch (e) { return toast(frError(e)); } drawOrders(el); }

function supplierForm(el, s = null, typed = "") {
  const days = s?.delivery_days || [];
  sheet(`<h2>${s ? "Modifier le fournisseur" : "Nouveau fournisseur"}</h2>
    <form class="stack" id="sf">
      <label class="field">Nom<input id="sf-name" maxlength="80" required value="${esc(s?.name || typed)}" placeholder="Tape un nom : Metro, Transgourmet, ton boucher…"><span class="hint">Les grands fournisseurs s'affichent quand tu tapes. Tu peux aussi écrire n'importe quel autre.</span></label>
      <label class="field">Ton contact chez eux<input id="sf-contact" maxlength="80" value="${esc(s?.contact_name || "")}" placeholder="Prénom du commercial, facultatif"></label>
      <div class="row2">
        <label class="field">Téléphone<input id="sf-phone" type="tel" maxlength="20" value="${esc(s?.phone || "")}" placeholder="06 12 34 56 78"><span class="hint">Pour WhatsApp et SMS</span></label>
        <label class="field">E-mail<input id="sf-email" type="email" maxlength="120" value="${esc(s?.email || "")}" placeholder="commandes@…"></label>
      </div>
      <fieldset class="days"><legend>Jours de livraison</legend>${[1, 2, 3, 4, 5, 6, 7].map((d) => `<label><input type="checkbox" value="${d}" ${days.includes(d) ? "checked" : ""}><span>${DAYS_S[d]}</span></label>`).join("")}</fieldset>
      <div class="row2">
        <label class="field">Commander avant<input id="sf-time" type="time" value="${esc((s?.cutoff_time || "").slice(0, 5))}"></label>
        <label class="field">Quel jour<select id="sf-before">${[0, 1, 2, 3].map((n) => `<option value="${n}" ${(s?.cutoff_days_before ?? 1) === n ? "selected" : ""}>${n === 0 ? "Le jour de la livraison" : n === 1 ? "La veille" : n + " jours avant"}</option>`).join("")}</select></label>
      </div>
      <label class="field">Minimum de commande${unitInput("sf-min", "€", `value="${s?.min_order != null ? esc(String(s.min_order).replace(".", ",")) : ""}" placeholder="Facultatif"`)}</label>
      <label class="field">Notes<textarea id="sf-notes" rows="2" maxlength="1000" placeholder="Code client, conditions, remise…">${esc(s?.notes || "")}</textarea></label>
      <p id="sf-msg"></p>
      <div class="btns"><button class="btn primary">${s ? "Enregistrer" : "Ajouter"}</button>${s ? `<button type="button" class="btn danger" id="sf-del">Supprimer</button>` : ""}</div>
    </form>`, (box, close) => {
    combo(box.querySelector("#sf-name"), () => KNOWN_SUPPLIERS.filter(([n]) => !ord.suppliers.some((x) => normTxt(x.name) === normTxt(n))).map(([n, t]) => ({ label: n, sub: t })));
    box.querySelector("#sf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = box.querySelector("#sf-msg"), err = (t) => { msg.className = "error"; msg.textContent = t; };
      const minv = box.querySelector("#sf-min").value.trim();
      const row = {
        name: box.querySelector("#sf-name").value.trim(),
        phone: box.querySelector("#sf-phone").value.trim() || null,
        email: box.querySelector("#sf-email").value.trim() || null,
        delivery_days: [...box.querySelectorAll(".days input:checked")].map((i) => Number(i.value)),
        cutoff_time: box.querySelector("#sf-time").value || null,
        cutoff_days_before: Number(box.querySelector("#sf-before").value),
        min_order: minv ? num(minv) : null,
        contact_name: box.querySelector("#sf-contact").value.trim() || null,
        notes: box.querySelector("#sf-notes").value.trim() || null
      };
      if (!row.name) return err("Indique le nom du fournisseur.");
      if (row.phone && !/^\+?[0-9 .-]{6,20}$/.test(row.phone)) return err("Le téléphone n'est pas valide.");
      if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) return err("L'e-mail n'est pas valide.");
      if (row.min_order !== null && isNaN(row.min_order)) return err("Le minimum doit être un nombre.");
      const r = s ? await sb.from("suppliers").update(row).eq("id", s.id) : await sb.from("suppliers").insert({ ...row, restaurant_id: state.rid });
      if (r.error) return err(/suppliers_resto_name/.test(r.error.message) ? "Ce fournisseur existe déjà." : frError(r.error));
      close(); toast(s ? "Fournisseur enregistré" : "Fournisseur ajouté"); refreshOrders(el);
    });
    box.querySelector("#sf-del")?.addEventListener("click", async (e) => {
      const b = e.currentTarget;
      if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Supprimer pour de bon ?"; return; }
      const { error } = await sb.from("suppliers").delete().eq("id", s.id);
      if (error) return toast(frError(error));
      await sb.from("products").update({ supplier: null }).eq("restaurant_id", state.rid).eq("supplier", s.name).is("supplier_id", null);
      close(); toast("Fournisseur supprimé"); refreshOrders(el);
    });
  });
}

function supplierDetail(el, s) {
  const links = ord.links.filter((l) => l.supplier_id === s.id).map((l) => ({ ...l, p: prod(l.product_id) })).filter((l) => l.p).sort((a, b) => a.p.name.localeCompare(b.p.name));
  const free = stock.products.filter((p) => !links.some((l) => l.product_id === p.id));
  const tel = s.phone ? s.phone.replace(/[^\d+]/g, "") : "";
  const wa = tel ? tel.replace(/^0/, "33").replace(/^\+/, "") : "";
  const month = todayStr().slice(0, 7), past = ord.orders.filter((o) => o.supplier_id === s.id).sort((a, b) => String(b.received_at || b.sent_at || b.created_at).localeCompare(String(a.received_at || a.sent_at || a.created_at)));
  const spent = past.filter((o) => o.status === "recue" && String(o.received_at || "").slice(0, 7) === month).reduce((t, o) => t + Number(o.total || 0), 0);
  sheet(`<div class="sd-head"><span class="sd-av">${esc(s.name.charAt(0).toUpperCase())}</span><div><h2>${esc(s.name)}</h2><p class="hint" style="margin:0">${s.contact_name ? `Contact : ${esc(s.contact_name)}` : "Fiche fournisseur"}</p></div></div>
    <div class="sd-acts">${tel ? `<a class="sd-act" href="tel:${esc(tel)}">${svg("phone")}<span>Appeler</span></a><a class="sd-act" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">${svg("chat")}<span>WhatsApp</span></a><a class="sd-act" href="sms:${esc(tel)}">${svg("sms")}<span>SMS</span></a>` : ""}${s.email ? `<a class="sd-act" href="mailto:${esc(s.email)}">${svg("mail")}<span>E-mail</span></a>` : ""}<button class="sd-act" id="sd-edit">${svg("edit")}<span>Modifier</span></button></div>
    <ul class="sd-info">
      <li><span>Téléphone</span><b>${esc(s.phone || "—")}</b></li>
      <li><span>E-mail</span><b>${esc(s.email || "—")}</b></li>
      <li><span>Livraison</span><b>${esc(scheduleText(s) || "Jours non renseignés")}</b></li>
      ${s.min_order ? `<li><span>Minimum</span><b>${esc(fmtPrice(s.min_order))}</b></li>` : ""}
      <li><span>Dépensé ce mois</span><b>${esc(fmtPrice(spent))}</b></li>
    </ul>
    ${nextDelivery(s) ? `<p style="margin:0">${deliveryHtml(s)}</p>` : ""}
    ${s.notes ? `<p class="sd-notes">${esc(s.notes)}</p>` : ""}
    <button class="btn primary" id="sd-order">Commander chez ${esc(s.name)}</button>
    ${past.length ? `<h3>Dernières commandes</h3><ul class="pd-lots">${past.slice(0, 4).map((o) => `<li><span>${esc(new Date(o.received_at || o.sent_at || o.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }))}</span><span class="tag ${STATUS[o.status][1]}">${STATUS[o.status][0]}</span><b>${esc(fmtPrice(orderTotal(o)))}</b></li>`).join("")}</ul>` : ""}
    <h3>Produits et prix payés</h3>
    ${links.length ? `<ul class="sp-prods">${links.map((l) => `<li data-p="${esc(l.product_id)}"><span><strong>${esc(l.p.name)}</strong>${l.p.supplier_id === s.id ? ' <span class="tag ok">principal</span>' : ""}</span><span class="sp-price"><input inputmode="decimal" value="${l.price != null ? esc(String(l.price).replace(".", ",")) : ""}" placeholder="Prix" aria-label="Prix de ${esc(l.p.name)}"><span>€ / ${esc(l.p.unit)}</span></span><button class="o-del" aria-label="Retirer ${esc(l.p.name)}">×</button></li>`).join("")}</ul>` : `<p class="hint">Aucun produit lié. Ajoute ceux que tu achètes chez ${esc(s.name)}.</p>`}
    ${free.length ? `<form class="o-addp" id="sd-add"><select id="sd-add-p" aria-label="Produit"><option value="">+ Lier un produit…</option>${free.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} (${esc(p.unit)})</option>`).join("")}</select><input id="sd-add-pr" inputmode="decimal" placeholder="Prix €" aria-label="Prix"><button class="btn ghost small">Lier</button></form>` : ""}`, (box, close) => {
    box.querySelector("#sd-edit").addEventListener("click", () => { close(); supplierForm(el, s); });
    box.querySelector("#sd-order").addEventListener("click", async () => {
      close();
      let o = ord.orders.find((x) => x.status === "brouillon" && x.supplier_id === s.id);
      if (!o) { const r = await sb.from("orders").insert({ restaurant_id: state.rid, supplier_id: s.id }).select().single(); if (r.error) return toast(frError(r.error)); o = r.data; }
      reloadOrder(el, o.id);
    });
    const savePrice = async (pid, v) => {
      const { error } = await sb.from("product_suppliers").upsert({ restaurant_id: state.rid, product_id: pid, supplier_id: s.id, price: v }, { onConflict: "product_id,supplier_id" });
      if (error) return toast(frError(error));
      const p = prod(pid);
      if (p && (p.supplier_id === s.id || !p.supplier_id) && v != null) await sb.from("products").update({ price: v }).eq("id", pid);
      return true;
    };
    box.querySelectorAll(".sp-prods li").forEach((li) => {
      const pid = li.dataset.p;
      li.querySelector("input").addEventListener("change", async (e) => {
        const t = e.target.value.trim(), v = t ? num(t) : null;
        if (v !== null && (isNaN(v) || v < 0)) return toast("Le prix doit être un nombre");
        if (await savePrice(pid, v)) { toast("Prix enregistré"); await loadOrders(); }
      });
      li.querySelector(".o-del").addEventListener("click", async () => {
        const { error } = await sb.from("product_suppliers").delete().eq("product_id", pid).eq("supplier_id", s.id);
        if (error) return toast(frError(error));
        if (prod(pid)?.supplier_id === s.id) await sb.from("products").update({ supplier_id: null, supplier: null }).eq("id", pid);
        close(); await loadOrders(); drawOrders(el); supplierDetail(el, supplierOf(s.id));
      });
    });
    box.querySelector("#sd-add")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pid = box.querySelector("#sd-add-p").value, t = box.querySelector("#sd-add-pr").value.trim(), v = t ? num(t) : null;
      if (!pid) return toast("Choisis un produit");
      if (v !== null && (isNaN(v) || v < 0)) return toast("Le prix doit être un nombre");
      if (!(await savePrice(pid, v))) return;
      if (!prod(pid).supplier_id) await sb.from("products").update({ supplier_id: s.id, supplier: s.name }).eq("id", pid);
      close(); await loadOrders(); drawOrders(el); supplierDetail(el, supplierOf(s.id));
    });
  });
}

/* Dépenses (patron) */
function drawSpend(el, body) {
  const got = ord.orders.filter((o) => o.status === "recue" && o.received_at);
  const mkey = (iso) => iso.slice(0, 7);
  const now = todayStr().slice(0, 7);
  const months = [...new Set([now, ...got.map((o) => mkey(o.received_at))])].sort().reverse();
  if (!ord.month || !months.includes(ord.month)) ord.month = now;
  const label = (k) => { const [y, m] = k.split("-").map(Number); const t = new Date(y, m - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }); return t.charAt(0).toUpperCase() + t.slice(1); };
  const inM = got.filter((o) => mkey(o.received_at) === ord.month);
  const prevKey = (() => { const [y, m] = ord.month.split("-").map(Number); const d = new Date(y, m - 2, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); })();
  const total = inM.reduce((t, o) => t + Number(o.total || 0), 0);
  const prev = got.filter((o) => mkey(o.received_at) === prevKey).reduce((t, o) => t + Number(o.total || 0), 0);
  const by = new Map();
  for (const o of inM) { const k = o.supplier_name || "Fournisseur supprimé"; const x = by.get(k) || { n: 0, t: 0 }; x.n++; x.t += Number(o.total || 0); by.set(k, x); }
  const rows = [...by.entries()].sort((a, b) => b[1].t - a[1].t), max = rows[0]?.[1].t || 1;
  const changes = ord.changes.filter((c) => Date.now() - new Date(c.created_at) < 60 * 86400000);
  body.innerHTML = `<div class="grid2">
    <div class="card stack">
      <div class="o-ghead"><h3>Dépenses</h3><select id="sp-month" aria-label="Mois">${months.map((k) => `<option value="${k}" ${k === ord.month ? "selected" : ""}>${esc(label(k))}</option>`).join("")}</select></div>
      <div class="sp-total"><b>${esc(fmtPrice(total))}</b><span class="hint">${inM.length} livraison${inM.length > 1 ? "s" : ""} reçue${inM.length > 1 ? "s" : ""}${prev ? ` · ${esc(fmtPrice(prev))} le mois d'avant` : ""}</span></div>
      ${rows.length ? `<ul class="sp-bars">${rows.map(([name, x]) => `<li><div class="sp-bar-top"><span>${esc(name)}</span><b>${esc(fmtPrice(x.t))}</b></div><div class="sp-bar"><span style="width:${Math.max(3, Math.round(x.t / max * 100))}%"></span></div><small class="hint">${x.n} livraison${x.n > 1 ? "s" : ""}</small></li>`).join("")}</ul>` : `<p class="hint">Rien de reçu ce mois-ci. Les dépenses comptent les livraisons validées avec « Réceptionner ».</p>`}
    </div>
    <div class="card stack">
      <h3>Hausses de prix</h3>
      ${changes.length ? `<ul class="pd-hist">${changes.map((c) => { const p = prod(c.product_id); return `<li><span>${esc(new Date(c.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }))}</span><span><strong>${esc(p?.name || "Produit supprimé")}</strong> · ${esc(supplierOf(c.supplier_id)?.name || "")}<br><small class="hint">${esc(fmtPrice(c.old_price))} → ${esc(fmtPrice(c.new_price))}${p ? " / " + esc(p.unit) : ""}</small></span><b class="neg">+${Math.round((c.new_price - c.old_price) / c.old_price * 100)} %</b></li>`; }).join("")}</ul>` : `<p class="hint">Aucune hausse ces 60 derniers jours. Kuizo compare le prix de chaque livraison au prix précédent.</p>`}
    </div></div>`;
  body.querySelector("#sp-month").addEventListener("change", (e) => { ord.month = e.target.value; drawSpend(el, body); });
}

/* ---------- Plats : recettes et coûts ---------- */
const CATS = ["Entrée", "Plat", "Dessert", "Boisson", "Autre"];
const fic = { recipes: [], items: [], tab: "plat", q: "" };
const UNIT_GROUP = { kg: ["kg", "g"], g: ["g", "kg"], L: ["L", "cl"], cl: ["cl", "L"] };
const unitsFor = (u) => UNIT_GROUP[u] || [u];
const unitFactor = (from, to) => from === to ? 1 : ({ "g>kg": 0.001, "kg>g": 1000, "cl>L": 0.01, "L>cl": 100 })[from + ">" + to] ?? null;
const costTarget = () => Number(resto()?.food_cost_target || 30);
const fmtPct = (n) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " %";
const recipeOf = (id) => fic.recipes.find((r) => r.id === id);
const itemsOf = (id) => fic.items.filter((i) => i.recipe_id === id).sort((a, b) => a.position - b.position);
const usedIn = (id) => [...new Set(fic.items.filter((i) => i.sub_recipe_id === id).map((i) => recipeOf(i.recipe_id)?.name).filter(Boolean))];

async function loadFiches() {
  const [r, i] = await Promise.all([
    sb.from("recipes").select("*").eq("restaurant_id", state.rid).order("name"),
    sb.from("recipe_items").select("*").eq("restaurant_id", state.rid),
    loadStock()
  ]);
  if (r.error) throw r.error;
  if (i.error) throw i.error;
  fic.recipes = r.data; fic.items = i.data;
}

/* Coût d'une fiche (sous-recettes comprises) et produits sans prix */
function costOf(rid, depth = 0) {
  const out = { total: 0, missing: [] };
  if (depth > 20) return out;
  for (const it of itemsOf(rid)) {
    if (it.product_id) {
      const p = prod(it.product_id);
      if (!p) continue;
      if (p.price == null) { out.missing.push(p.name); continue; }
      out.total += Number(it.qty) * (unitFactor(it.unit, p.unit) ?? 0) * Number(p.price);
    } else {
      const s = recipeOf(it.sub_recipe_id);
      if (!s) continue;
      const c = costOf(s.id, depth + 1);
      out.total += Number(it.qty) * (unitFactor(it.unit, s.yield_unit) ?? 0) * c.total / Number(s.yield_qty);
      out.missing.push(...c.missing);
    }
  }
  out.missing = [...new Set(out.missing)];
  return out;
}
function ratioOf(r) {
  const c = costOf(r.id);
  if (r.kind !== "plat" || !Number(r.price)) return { ...c, pct: null, coef: null, ht: null };
  const ht = Number(r.price) / (1 + Number(r.vat) / 100);
  return { ...c, ht, pct: c.total / ht * 100, coef: c.total > 0 ? ht / c.total : null };
}
const priceFor = (cost, vat) => cost / (costTarget() / 100) * (1 + Number(vat) / 100);
function pctTag(r, x) {
  if (r.kind !== "plat") return "";
  if (!Number(r.price)) return `<span class="tag warn">Pas de prix de vente</span>`;
  return `<span class="tag ${x.pct > costTarget() ? "bad" : "ok"}">${esc(fmtPct(x.pct))}</span>`;
}

/* Ce qui sort du stock pour une quantité préparée */
function explode(rid, mult, acc = {}, depth = 0) {
  if (depth > 20) return acc;
  for (const it of itemsOf(rid)) {
    if (it.product_id) {
      const p = prod(it.product_id);
      if (p) acc[p.id] = (acc[p.id] || 0) + Number(it.qty) * (unitFactor(it.unit, p.unit) ?? 0) * mult;
    } else {
      const s = recipeOf(it.sub_recipe_id);
      if (s) explode(s.id, Number(it.qty) * (unitFactor(it.unit, s.yield_unit) ?? 0) / Number(s.yield_qty) * mult, acc, depth + 1);
    }
  }
  return acc;
}

async function renderFiches(el) {
  el.innerHTML = `<div class="page-head"><div><h1>Plats</h1><p>Chargement…</p></div></div>`;
  try { await loadFiches(); } catch (e) { el.innerHTML += `<p class="error">${esc(frError(e))}</p>`; return; }
  drawFiches(el);
}

function drawFiches(el) {
  const plats = fic.recipes.filter((r) => r.kind === "plat"), sous = fic.recipes.filter((r) => r.kind === "sous");
  const over = plats.map((r) => ({ r, x: ratioOf(r) })).filter(({ x }) => x.pct != null && x.pct > costTarget());
  const q = fic.q.trim().toLowerCase();
  const list = (fic.tab === "plat" ? plats : sous).filter((r) => !q || r.name.toLowerCase().includes(q)).sort(byName);
  const groups = fic.tab === "plat"
    ? [...CATS, null].map((c) => ({ name: c || "Sans catégorie", items: list.filter((r) => (r.category || null) === c) })).filter((g) => g.items.length)
    : [{ name: "", items: list }].filter((g) => g.items.length);
  const row = (r) => {
    const x = ratioOf(r), n = itemsOf(r.id).length;
    return `<li data-r="${esc(r.id)}">
      <button class="f-name" data-act="open"><strong>${esc(r.name)}</strong><small>${n} ingrédient${n > 1 ? "s" : ""}${r.kind === "sous" ? ` · donne ${esc(fmtQty(r.yield_qty))} ${esc(r.yield_unit)}` : ""}${x.missing.length ? ` · <span class="f-miss">prix manquant</span>` : ""}</small></button>
      <span class="f-cost"><b>${esc(fmtPrice(r.kind === "sous" ? x.total / Number(r.yield_qty) : x.total))}</b><small>${r.kind === "sous" ? "par " + esc(r.yield_unit) : "coût portion"}</small></span>
      ${r.kind === "plat" ? `<span class="f-cost"><b>${Number(r.price) ? esc(fmtPrice(r.price)) : "–"}</b><small>prix TTC</small></span>` : "<span></span>"}
      <span class="f-tag">${pctTag(r, x)}</span>
      <button class="btn ghost small" data-act="make">J'ai préparé</button>
    </li>`;
  };
  el.innerHTML = `<div class="page-head"><div><h1>Plats</h1><p>Objectif : coût matière sous ${esc(fmtPct(costTarget()))} du prix HT${myRole() === "patron" ? ` · <button class="linkbtn" id="f-target">changer</button>` : ""}</p></div>
      <div class="btns"><button class="btn ghost small" id="f-new-sous">+ Sous-recette</button><button class="btn primary small" id="f-new-plat">+ Nouveau plat</button></div></div>
    ${over.length ? `<div class="alerts"><div class="alert bad" style="cursor:default"><strong>${over.length} plat${over.length > 1 ? "s" : ""} au-dessus de ${esc(fmtPct(costTarget()))}</strong><span>${esc(over.slice(0, 4).map(({ r, x }) => `${r.name} (${fmtPct(x.pct)})`).join(", "))}${over.length > 4 ? "…" : ""}</span></div></div>` : ""}
    <div class="o-tabs" role="tablist"><button role="tab" data-t="plat" aria-selected="${fic.tab === "plat"}">Plats <span class="o-count">${plats.length}</span></button><button role="tab" data-t="sous" aria-selected="${fic.tab === "sous"}">Sous-recettes <span class="o-count">${sous.length}</span></button></div>
    <div class="s-tools"><input id="f-q" type="search" placeholder="Rechercher un plat" aria-label="Rechercher un plat" value="${esc(fic.q)}"></div>
    ${!list.length ? `<div class="card empty" style="padding:28px">${q ? `<strong>Rien à ce nom</strong>` : fic.tab === "plat"
      ? `<strong>Crée ton premier plat</strong><span>Ajoute les ingrédients pris dans ton stock avec leurs quantités : Kuizo calcule le coût de la portion et ta marge.</span><button class="btn primary" id="f-new2">+ Nouveau plat</button>`
      : `<strong>Pas encore de sous-recette</strong><span>Une sauce, un fond, une pâte… que tu utilises dans plusieurs plats. Son coût se reporte tout seul dans chaque plat.</span><button class="btn primary" id="f-new2">+ Sous-recette</button>`}</div>`
      : groups.map((g) => `<section class="s-group">${g.name ? `<h2>${esc(g.name)}</h2>` : ""}<ul class="f-list">${g.items.map(row).join("")}</ul></section>`).join("")}`;

  el.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { fic.tab = b.dataset.t; drawFiches(el); }));
  el.querySelector("#f-q").addEventListener("input", (e) => { fic.q = e.target.value; const pos = e.target.selectionStart; drawFiches(el); const i = el.querySelector("#f-q"); i.focus(); i.setSelectionRange(pos, pos); });
  el.querySelector("#f-new-plat").addEventListener("click", () => newRecipe(el, "plat"));
  el.querySelector("#f-new-sous").addEventListener("click", () => newRecipe(el, "sous"));
  el.querySelector("#f-new2")?.addEventListener("click", () => newRecipe(el, fic.tab));
  el.querySelector("#f-target")?.addEventListener("click", () => targetForm(el));
  el.querySelectorAll(".f-list [data-act]").forEach((b) => b.addEventListener("click", () => {
    const r = recipeOf(b.closest("li").dataset.r);
    if (b.dataset.act === "open") openRecipe(el, r.id);
    if (b.dataset.act === "make") makeForm(el, r);
  }));
}

function targetForm(el) {
  sheet(`<h2>Objectif de coût matière</h2><p class="hint" style="margin:0">Part du prix de vente HT que coûtent les ingrédients. 25 à 30 % est courant en restauration. Au-dessus, Kuizo met le plat en alerte.</p>
    <form class="stack" id="tf"><label class="field">Objectif (%)<input id="tf-v" inputmode="decimal" value="${esc(String(costTarget()).replace(".", ","))}"></label><button class="btn primary">Enregistrer</button></form>`, (box, close) => {
    box.querySelector("#tf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = num(box.querySelector("#tf-v").value);
      if (!(v >= 1 && v <= 100)) return toast("Indique un pourcentage entre 1 et 100");
      const { error } = await sb.rpc("set_food_cost_target", { p_restaurant: state.rid, p_target: v });
      if (error) return toast(frError(error));
      close(); await loadMemberships(); toast("Objectif enregistré"); drawFiches(el);
    });
  });
}

function newRecipe(el, kind) {
  sheet(`<h2>${kind === "plat" ? "Nouveau plat" : "Nouvelle sous-recette"}</h2>
    <form class="stack" id="nr">
      <label class="field">Nom<input id="nr-n" maxlength="80" required placeholder="${kind === "plat" ? "Risotto aux cèpes" : "Sauce tomate maison"}"></label>
      ${kind === "plat" ? `<div class="row2"><label class="field">Catégorie<select id="nr-c">${CATS.map((c) => `<option ${c === "Plat" ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        <label class="field">Prix de vente TTC (€)<input id="nr-p" inputmode="decimal" placeholder="18,50"></label></div>`
        : `<div class="row2"><label class="field">Elle donne<input id="nr-y" inputmode="decimal" value="1"></label><label class="field">Unité<select id="nr-u">${UNITS.map((u) => `<option ${u === "L" ? "selected" : ""}>${u}</option>`).join("")}</select></label></div>
        <p class="hint" style="margin:0">Ex : ta sauce tomate donne 2 L. Dans un plat, tu mettras « 15 cl de sauce tomate ».</p>`}
      <p id="nr-msg"></p><button class="btn primary">Créer et ajouter les ingrédients</button>
    </form>`, (box, close) => {
    box.querySelector("#nr").addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = box.querySelector("#nr-msg"), err = (t) => { msg.className = "error"; msg.textContent = t; };
      const row = { restaurant_id: state.rid, name: box.querySelector("#nr-n").value.trim(), kind };
      if (!row.name) return err("Indique un nom.");
      if (kind === "plat") {
        row.category = box.querySelector("#nr-c").value;
        const p = box.querySelector("#nr-p").value.trim();
        row.price = p ? num(p) : null;
        if (row.price !== null && !(row.price >= 0)) return err("Le prix doit être un nombre.");
      } else {
        row.yield_qty = num(box.querySelector("#nr-y").value); row.yield_unit = box.querySelector("#nr-u").value;
        if (!(row.yield_qty > 0)) return err("Indique ce que donne la recette.");
      }
      const { data, error } = await sb.from("recipes").insert(row).select().single();
      if (error) return err(/recipes_resto_name/.test(error.message) ? "Une fiche porte déjà ce nom." : frError(error));
      close(); fic.recipes.push(data); fic.tab = kind; openRecipe(el, data.id);
    });
  });
}

async function reloadRecipe(el, id) { try { await loadFiches(); } catch (e) { return toast(frError(e)); } openRecipe(el, id); }

function openRecipe(el, id) {
  const r = recipeOf(id);
  if (!r) return drawFiches(el);
  const x = ratioOf(r), its = itemsOf(r.id);
  const subs = fic.recipes.filter((s) => s.kind === "sous" && s.id !== r.id).sort(byName);
  const prods = stock.products.slice().sort(byName);
  const lineCost = (it) => {
    if (it.product_id) { const p = prod(it.product_id); return p && p.price != null ? Number(it.qty) * (unitFactor(it.unit, p.unit) ?? 0) * Number(p.price) : null; }
    const s = recipeOf(it.sub_recipe_id); if (!s) return null;
    return Number(it.qty) * (unitFactor(it.unit, s.yield_unit) ?? 0) * costOf(s.id).total / Number(s.yield_qty);
  };
  el.innerHTML = `<button class="linkbtn o-back" id="r-back">← Toutes les fiches</button>
    <div class="page-head"><div><h1>${esc(r.name)}</h1><p>${r.kind === "plat" ? esc(r.category || "Plat") : `Sous-recette · donne ${esc(fmtQty(r.yield_qty))} ${esc(r.yield_unit)}`}</p></div>
      <div class="btns"><button class="btn danger small" id="r-del">Supprimer</button><button class="btn ghost small" id="r-edit">Modifier</button><button class="btn primary small" id="r-make">J'ai préparé</button></div></div>
    <div class="grid2 f-grid">
      <div class="card stack">
        <h3>Ingrédients</h3>
        <ul class="o-lines o-edit f-items">${its.map((it) => {
          const p = it.product_id ? prod(it.product_id) : null, s = it.sub_recipe_id ? recipeOf(it.sub_recipe_id) : null;
          const base = p ? p.unit : s?.yield_unit, c = lineCost(it);
          return `<li data-i="${esc(it.id)}"><div class="o-prod"><strong>${esc(p?.name || s?.name || "Supprimé")}</strong><small>${s ? "Sous-recette" : p && p.price != null ? `${esc(fmtPrice(p.price))} / ${esc(p.unit)}` : `<span class="f-miss">prix manquant dans le stock</span>`}</small></div>
            <span class="o-qty"><input class="fi-q" inputmode="decimal" value="${esc(String(Number(it.qty)).replace(".", ","))}" aria-label="Quantité"><select class="fi-u" aria-label="Unité">${unitsFor(base).map((u) => `<option ${u === it.unit ? "selected" : ""}>${u}</option>`).join("")}</select></span>
            <span class="o-price">${c != null ? esc(fmtPrice(c)) : "–"}</span>
            <button class="o-del" aria-label="Retirer">×</button></li>`;
        }).join("") || `<li class="hint">Ajoute le premier ingrédient ci-dessous.</li>`}</ul>
        <form class="o-addp" id="fi-add">
          <select id="fi-p" aria-label="Ingrédient"><option value="">+ Ajouter un ingrédient…</option>${prods.length ? `<optgroup label="Produits du stock">${prods.map((p) => `<option value="p:${esc(p.id)}">${esc(p.name)} (${esc(p.unit)})</option>`).join("")}</optgroup>` : ""}${subs.length ? `<optgroup label="Sous-recettes">${subs.map((s) => `<option value="s:${esc(s.id)}">${esc(s.name)} (${esc(s.yield_unit)})</option>`).join("")}</optgroup>` : ""}</select>
          <input id="fi-q" inputmode="decimal" placeholder="Qté" aria-label="Quantité"><select id="fi-u" aria-label="Unité"></select>
          <button class="btn ghost small">Ajouter</button>
        </form>
        ${!prods.length ? `<p class="hint" style="margin:0">Tes ingrédients viennent du stock : ajoute d'abord tes produits dans <a href="#stock">Stock</a>.</p>` : ""}
      </div>
      <div class="card stack f-sum">
        <h3>Coût</h3>
        ${r.kind === "plat" ? `
          <div class="f-big"><span>Coût matière de la portion</span><b>${esc(fmtPrice(x.total))}</b></div>
          <div class="f-row"><span>Prix de vente</span><b>${Number(r.price) ? `${esc(fmtPrice(r.price))} TTC · ${esc(fmtPrice(x.ht))} HT` : "pas encore fixé"}</b></div>
          ${x.pct != null ? `<div class="f-row"><span>Coût matière</span><b>${pctTag(r, x)}</b></div><div class="f-row"><span>Coefficient</span><b>${x.coef ? "× " + x.coef.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : "–"}</b></div><div class="f-row"><span>Marge par portion (HT)</span><b>${esc(fmtPrice(x.ht - x.total))}</b></div>` : ""}
          ${x.total > 0 ? `<p class="f-advice ${x.pct != null && x.pct > costTarget() ? "bad" : ""}">Pour rester à ${esc(fmtPct(costTarget()))}, vends-le au moins <b>${esc(fmtPrice(priceFor(x.total, r.vat)))} TTC</b>.</p>` : ""}`
        : `<div class="f-big"><span>Coût total (${esc(fmtQty(r.yield_qty))} ${esc(r.yield_unit)})</span><b>${esc(fmtPrice(x.total))}</b></div>
          <div class="f-row"><span>Coût par ${esc(r.yield_unit)}</span><b>${esc(fmtPrice(x.total / Number(r.yield_qty)))}</b></div>
          ${usedIn(r.id).length ? `<p class="hint" style="margin:0">Utilisée dans : ${esc(usedIn(r.id).join(", "))}</p>` : ""}`}
        ${x.missing.length ? `<p class="o-under-msg">Prix d'achat manquant pour : ${esc(x.missing.join(", "))}. Ajoute-le dans la fiche du produit (Stock) pour un coût juste.</p>` : ""}
      </div>
    </div>`;

  el.querySelector("#r-back").addEventListener("click", () => drawFiches(el));
  el.querySelector("#r-make").addEventListener("click", () => makeForm(el, r));
  el.querySelector("#r-edit").addEventListener("click", () => editRecipe(el, r));
  el.querySelector("#r-del").addEventListener("click", async (e) => {
    const b = e.currentTarget, used = usedIn(r.id);
    if (used.length) return toast(`Retire-la d'abord de : ${used.join(", ")}`);
    if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Supprimer pour de bon ?"; return; }
    const { error } = await sb.from("recipes").delete().eq("id", r.id);
    if (error) return toast(frError(error));
    toast("Fiche supprimée"); await loadFiches(); drawFiches(el);
  });
  el.querySelectorAll(".f-items li[data-i]").forEach((li) => {
    const iid = li.dataset.i;
    const save = async () => {
      const q = num(li.querySelector(".fi-q").value);
      if (!(q > 0)) return toast("La quantité doit être plus grande que 0");
      const { error } = await sb.from("recipe_items").update({ qty: q, unit: li.querySelector(".fi-u").value }).eq("id", iid);
      if (error) return toast(frError(error));
      reloadRecipe(el, r.id);
    };
    li.querySelector(".fi-q").addEventListener("change", save);
    li.querySelector(".fi-u").addEventListener("change", save);
    li.querySelector(".o-del").addEventListener("click", async () => {
      const { error } = await sb.from("recipe_items").delete().eq("id", iid);
      if (error) return toast(frError(error));
      reloadRecipe(el, r.id);
    });
  });
  const sel = el.querySelector("#fi-p"), usel = el.querySelector("#fi-u");
  const setUnits = () => {
    const [t, id] = sel.value.split(":");
    const base = t === "p" ? prod(id)?.unit : t === "s" ? recipeOf(id)?.yield_unit : null;
    const us = base ? unitsFor(base) : [];
    const pref = base === "kg" ? "g" : base === "L" ? "cl" : base;
    usel.innerHTML = us.map((u) => `<option ${u === pref ? "selected" : ""}>${u}</option>`).join("");
    usel.hidden = !us.length;
  };
  setUnits();
  sel.addEventListener("change", () => { setUnits(); el.querySelector("#fi-q").focus(); });
  el.querySelector("#fi-add").addEventListener("submit", async (e) => {
    e.preventDefault();
    const [t, id] = sel.value.split(":"), q = num(el.querySelector("#fi-q").value);
    if (!id) return toast("Choisis un ingrédient");
    if (!(q > 0)) return toast("Indique la quantité");
    const row = { restaurant_id: state.rid, recipe_id: r.id, qty: q, unit: usel.value, position: its.length };
    if (t === "p") row.product_id = id; else row.sub_recipe_id = id;
    const { error } = await sb.from("recipe_items").insert(row);
    if (error) return toast(frError(error));
    reloadRecipe(el, r.id);
  });
}

function editRecipe(el, r) {
  sheet(`<h2>Modifier la fiche</h2>
    <form class="stack" id="er">
      <label class="field">Nom<input id="er-n" maxlength="80" required value="${esc(r.name)}"></label>
      ${r.kind === "plat" ? `<div class="row2"><label class="field">Catégorie<select id="er-c">${CATS.map((c) => `<option ${c === r.category ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        <label class="field">Prix de vente TTC (€)<input id="er-p" inputmode="decimal" value="${r.price != null ? esc(String(r.price).replace(".", ",")) : ""}"></label></div>
        <label class="field">TVA<select id="er-v">${[10, 20, 5.5, 0].map((v) => `<option value="${v}" ${Number(r.vat) === v ? "selected" : ""}>${String(v).replace(".", ",")} %${v === 10 ? " (plats sur place)" : v === 20 ? " (alcool)" : v === 5.5 ? " (vente à emporter non consommée tout de suite)" : ""}</option>`).join("")}</select></label>`
        : `<div class="row2"><label class="field">Elle donne<input id="er-y" inputmode="decimal" value="${esc(String(Number(r.yield_qty)).replace(".", ","))}"></label><label class="field">Unité<select id="er-u">${UNITS.map((u) => `<option ${u === r.yield_unit ? "selected" : ""}>${u}</option>`).join("")}</select></label></div>`}
      <p id="er-msg"></p><button class="btn primary">Enregistrer</button>
    </form>`, (box, close) => {
    box.querySelector("#er").addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = box.querySelector("#er-msg"), err = (t) => { msg.className = "error"; msg.textContent = t; };
      const row = { name: box.querySelector("#er-n").value.trim() };
      if (!row.name) return err("Indique un nom.");
      if (r.kind === "plat") {
        row.category = box.querySelector("#er-c").value;
        const p = box.querySelector("#er-p").value.trim();
        row.price = p ? num(p) : null; row.vat = Number(box.querySelector("#er-v").value);
        if (row.price !== null && !(row.price >= 0)) return err("Le prix doit être un nombre.");
      } else {
        row.yield_qty = num(box.querySelector("#er-y").value); row.yield_unit = box.querySelector("#er-u").value;
        if (!(row.yield_qty > 0)) return err("Indique ce que donne la recette.");
        if (row.yield_unit !== r.yield_unit && unitFactor(row.yield_unit, r.yield_unit) === null && usedIn(r.id).length) return err(`Cette unité ne va pas avec les plats qui l'utilisent (${usedIn(r.id).join(", ")}).`);
      }
      const { error } = await sb.from("recipes").update(row).eq("id", r.id);
      if (error) return err(/recipes_resto_name/.test(error.message) ? "Une fiche porte déjà ce nom." : frError(error));
      close(); toast("Fiche enregistrée"); reloadRecipe(el, r.id);
    });
  });
}

/* « J'ai préparé » : les ingrédients sortent du stock */
function makeForm(el, r) {
  const isPlat = r.kind === "plat";
  sheet(`<h2>J'ai préparé : ${esc(r.name)}</h2>
    <form class="stack" id="mk">
      <label class="field">${isPlat ? "Combien de portions ?" : `Quelle quantité (${esc(r.yield_unit)}) ?`}<input id="mk-q" inputmode="decimal" value="${isPlat ? "1" : esc(String(Number(r.yield_qty)).replace(".", ","))}"></label>
      <div id="mk-prev"></div>
      <button class="btn primary">Retirer du stock</button>
    </form>`, (box, close) => {
    const prev = () => {
      const q = num(box.querySelector("#mk-q").value), box2 = box.querySelector("#mk-prev");
      if (!(q > 0)) { box2.innerHTML = ""; return; }
      const need = explode(r.id, isPlat ? q : q / Number(r.yield_qty));
      const rows = Object.entries(need).map(([pid, n]) => ({ p: prod(pid), n })).filter((x) => x.p && x.n > 0).sort((a, b) => byName(a.p, b.p));
      box2.innerHTML = rows.length ? `<p class="hint" style="margin:0 0 6px">Va sortir du stock :</p><ul class="pd-lots">${rows.map(({ p, n }) => `<li><span>${esc(p.name)}</span><span class="${n > p.total + 1e-9 ? "f-miss" : ""}">${esc(fmtQty(Math.round(n * 1000) / 1000))} ${esc(p.unit)}${n > p.total + 1e-9 ? ` (il en reste ${esc(fmtQty(p.total))})` : ""}</span></li>`).join("")}</ul>` : `<p class="hint">Cette fiche n'a pas encore d'ingrédient.</p>`;
    };
    box.querySelector("#mk-q").addEventListener("input", prev); prev();
    box.querySelector("#mk").addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = num(box.querySelector("#mk-q").value);
      if (!(q > 0)) return toast("Indique une quantité");
      if (!itemsOf(r.id).length) return toast("Ajoute d'abord des ingrédients");
      const { data, error } = await sb.rpc("recipe_make", { p_recipe: r.id, p_qty: q });
      if (error) return toast(frError(error));
      close();
      toast(data?.length ? `Stock mis à jour. Il manquait : ${data.map((m) => `${fmtQty(m.missing)} ${m.unit} de ${m.name}`).join(", ")}` : "Stock mis à jour");
      try { await loadFiches(); } catch {}
      if (el.querySelector("#r-back")) openRecipe(el, r.id); else drawFiches(el);
    });
  });
}

/* ---------- Les cartes du resto et le QR code ---------- */
const ca = { list: [] };
const CARTE_NAMES = ["Midi", "Soir", "Vins", "Desserts", "Boissons", "Brunch"];
const carteUrl = (path) => sb.storage.from("cartes").getPublicUrl(path).data.publicUrl;
const libs = {};
function loadLib(url, name) {
  if (window[name]) return Promise.resolve(window[name]);
  return libs[name] || (libs[name] = new Promise((ok, ko) => {
    const s = document.createElement("script"); s.src = url;
    s.onload = () => ok(window[name]); s.onerror = () => { delete libs[name]; ko(new Error("Un outil n'a pas pu se charger. Vérifie ta connexion et réessaie.")); };
    document.head.appendChild(s);
  }));
}
async function loadCartes() {
  const { data, error } = await sb.from("cartes").select("*").eq("restaurant_id", state.rid).order("position").order("created_at");
  if (error) throw error;
  ca.list = data;
}
async function renderCartes(el) {
  el.innerHTML = `<div class="page-head"><div><h1>Cartes</h1><p>Chargement…</p></div></div>`;
  try { await loadCartes(); } catch (e) { el.innerHTML += `<p class="error">${esc(frError(e))}</p>`; return; }
  drawCartes(el);
}
function drawCartes(el) {
  const can = myRole() !== "salle", L = ca.list;
  el.innerHTML = `<div class="page-head"><div><h1>Cartes</h1><p>Ce que ton équipe et tes clients peuvent lire</p></div>
      ${L.length ? `<div class="btns"><button class="btn ghost small" id="ca-qr">${svg("qr")}QR code</button>${can ? `<button class="btn primary small" id="ca-add">+ Ajouter une carte</button>` : ""}</div>` : ""}</div>
    ${!L.length ? `<div class="card empty" style="padding:28px"><strong>Pas encore de carte</strong><span>${can ? "Dépose ta carte en PDF ou en photo. Ton équipe la voit ici, et tes clients la lisent en scannant un QR code sur la table." : "Le patron ou la cuisine peut l'ajouter ici."}</span>${can ? `<button class="btn primary" id="ca-add">+ Ajouter une carte</button>` : ""}</div>`
      : `<ul class="ca-grid">${L.map((c) => `<li><button class="ca-open" data-v="${esc(c.id)}" aria-label="Voir la carte ${esc(c.name)}"><img src="${esc(carteUrl(c.pages[0].path))}" alt="" loading="lazy"></button>
        <div class="ca-t"><div><strong>${esc(c.name)}</strong><small>${c.visible ? "Visible par les clients" : "Équipe seulement"}</small></div>${can ? `<button class="btn ghost small" data-m="${esc(c.id)}">Modifier</button>` : ""}</div></li>`).join("")}</ul>`}`;
  el.querySelector("#ca-add")?.addEventListener("click", () => carteForm(el));
  el.querySelector("#ca-qr")?.addEventListener("click", () => qrSheet());
  el.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => carteForm(el, L.find((c) => c.id === b.dataset.m))));
  el.querySelectorAll("[data-v]").forEach((b) => b.addEventListener("click", () => {
    const c = L.find((x) => x.id === b.dataset.v);
    sheet(`<h2>${esc(c.name)}</h2><div class="ca-pages">${cartePages(c)}</div>`, (box) => box.classList.add("wide"));
  }));
}
const cartePages = (c) => c.pages.map((p, i) => `<img src="${esc(carteUrl(p.path))}" width="${Number(p.w) || 1}" height="${Number(p.h) || 1}" alt="${esc(c.name)}, page ${i + 1}" ${i > 1 ? 'loading="lazy"' : ""}>`).join("")
  + (c.pdf ? `<a class="btn ghost small" href="${esc(carteUrl(c.pdf))}" target="_blank" rel="noopener">Ouvrir le PDF</a>` : "");

/* Transforme un PDF ou des photos en pages lisibles sur tous les téléphones */
async function carteFiles(files, say) {
  const pages = []; let pdf = null;
  const push = async (c) => { const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86)); if (!blob) throw new Error("Impossible de lire ce fichier"); pages.push({ blob, w: c.width, h: c.height }); c.width = c.height = 0; };
  if (files.length > 12) throw new Error("12 photos au maximum pour une carte");
  if (files.length > 1 && files.some((f) => f.type === "application/pdf")) throw new Error("Choisis un seul PDF, ou plusieurs photos");
  for (const f of files) {
    if (f.size > 20e6) throw new Error("Ce fichier est trop lourd (20 Mo au maximum)");
    if (f.type === "application/pdf") {
      say("Lecture du PDF…");
      const V = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/", J = await loadLib(V + "pdf.min.js", "pdfjsLib");
      J.GlobalWorkerOptions.workerSrc = V + "pdf.worker.min.js";
      let doc;
      try { doc = await J.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false, cMapUrl: V.replace("build", "cmaps"), cMapPacked: true, standardFontDataUrl: V.replace("build", "standard_fonts") }).promise; }
      catch (e) { throw new Error(e?.name === "PasswordException" ? "Ce PDF a un mot de passe. Enlève-le, puis réessaie." : "Impossible d'ouvrir ce PDF"); }
      if (doc.numPages > 12) throw new Error("12 pages au maximum pour une carte");
      for (let i = 1; i <= doc.numPages; i++) {
        say(`Page ${i} sur ${doc.numPages}…`);
        const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(1500 / v0.width, 3000 / v0.height) });
        const c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(v.height);
        await pg.render({ canvasContext: c.getContext("2d"), viewport: v, background: "#fff" }).promise;
        await push(c);
      }
      doc.destroy(); pdf = f;
    } else {
      say(files.length > 1 ? `Photo ${pages.length + 1} sur ${files.length}…` : "Lecture de la photo…");
      const bmp = await createImageBitmap(f, { imageOrientation: "from-image" }).catch(() => null);
      if (!bmp) throw new Error("Impossible d'ouvrir ce fichier. Choisis un PDF, ou une photo en JPEG ou PNG.");
      const k = Math.min(1, 1500 / bmp.width, 3000 / bmp.height), c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
      await push(c);
    }
  }
  return { pages, pdf };
}
const cartePaths = (c) => [...c.pages.map((p) => p.path), c.pdf].filter(Boolean);

function carteForm(el, c = null) {
  let files = null, busy = false;
  sheet(`<h2>${c ? "Modifier la carte" : "Nouvelle carte"}</h2>
    <form class="stack" id="cf">
      <label class="field">Nom<input id="cf-n" maxlength="40" required value="${esc(c?.name || "")}" placeholder="Midi, soir, vins…"></label>
      <div class="kz-quick">${CARTE_NAMES.map((n) => `<button type="button" data-n="${n}">${n}</button>`).join("")}</div>
      <div class="iv-choices ca-choices">
        <label class="iv-choice">${svg("clip")}<b>${c ? "Changer pour un PDF" : "Un PDF"}</b><small>12 pages au maximum</small><input type="file" accept="application/pdf" hidden></label>
        <label class="iv-choice">${svg("cam")}<b>${c ? "Changer pour des photos" : "Des photos"}</b><small>Une ou plusieurs</small><input type="file" accept="image/*" multiple hidden></label>
      </div>
      <p class="ca-file" aria-live="polite">${c ? "Sans nouveau fichier, la carte actuelle reste en place." : ""}</p>
      <label class="ca-sw"><span><b>Visible par les clients</b><small>Avec le QR code du restaurant</small></span><input type="checkbox" class="sw" id="cf-v" ${!c || c.visible ? "checked" : ""}></label>
      <p id="cf-msg" role="alert"></p>
      <div class="btns"><button class="btn primary">${c ? "Enregistrer" : "Ajouter la carte"}</button>${c ? `<button type="button" class="btn danger" id="cf-del">Supprimer</button>` : ""}</div>
    </form>`, (box, close) => {
    const msg = box.querySelector("#cf-msg"), info = box.querySelector(".ca-file"), go = box.querySelector(".btn.primary"), name = box.querySelector("#cf-n");
    const err = (t) => { msg.className = t ? "error" : ""; msg.textContent = t; };
    box.querySelectorAll("[data-n]").forEach((b) => b.addEventListener("click", () => { name.value = b.dataset.n; }));
    box.querySelectorAll("[type=file]").forEach((i) => i.addEventListener("change", () => {
      if (!i.files.length) return;
      files = [...i.files]; i.value = ""; err("");
      info.textContent = files.length > 1 ? `${files.length} photos choisies` : files[0].name; info.classList.add("on");
    }));
    box.querySelector("#cf").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy) return;
      const row = { name: name.value.trim(), visible: box.querySelector("#cf-v").checked };
      if (!row.name) return err("Indique un nom.");
      if (!c && !files) return err("Choisis un PDF ou des photos.");
      const label = go.textContent, say = (t) => { go.textContent = t; }, sent = [], rid = state.rid;
      busy = true; go.disabled = true; err("");
      try {
        if (files) {
          const { pages, pdf } = await carteFiles(files, say), dir = `${rid}/${crypto.randomUUID()}`;
          const send = async (path, blob, type) => { const r = await sb.storage.from("cartes").upload(path, blob, { contentType: type, cacheControl: "31536000" }); if (r.error) throw r.error; sent.push(path); return path; };
          row.pages = [];
          for (const [i, p] of pages.entries()) { say(`Envoi ${i + 1} sur ${pages.length}…`); row.pages.push({ path: await send(`${dir}/${i + 1}.jpg`, p.blob, "image/jpeg"), w: p.w, h: p.h }); }
          row.pdf = pdf ? await send(`${dir}/carte.pdf`, pdf, "application/pdf") : null;
        }
        const r = c ? await sb.from("cartes").update({ ...row, updated_at: new Date().toISOString() }).eq("id", c.id)
          : await sb.from("cartes").insert({ ...row, restaurant_id: rid, position: Math.max(0, ...ca.list.map((x) => x.position + 1)) });
        if (r.error) throw r.error;
        if (c && files) sb.storage.from("cartes").remove(cartePaths(c)).catch(() => {});
        close(); toast(c ? "Carte mise à jour" : "Carte ajoutée");
        if (el.isConnected) renderCartes(el);
      } catch (x) {
        if (sent.length) sb.storage.from("cartes").remove(sent).catch(() => {});
        err(frError(x)); busy = false; go.disabled = false; say(label);
      }
    });
    box.querySelector("#cf-del")?.addEventListener("click", async (e) => {
      const b = e.currentTarget;
      if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Supprimer pour de bon ?"; return; }
      b.disabled = true;
      const { error } = await sb.from("cartes").delete().eq("id", c.id);
      if (error) { b.disabled = false; return err(frError(error)); }
      sb.storage.from("cartes").remove(cartePaths(c)).catch(() => {});
      close(); toast("Carte supprimée"); renderCartes(el);
    });
  });
}

/* Le QR code : une image nette, à télécharger ou à imprimer */
async function qrSheet() {
  let code, canvas;
  try {
    const r = await sb.rpc("carte_code", { p_restaurant: state.rid });
    if (r.error) throw r.error;
    code = r.data;
    const make = await loadLib("https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js", "qrcode");
    const q = make(0, "M"); q.addData(location.origin + location.pathname + "#carte=" + code); q.make();
    const n = q.getModuleCount(), k = Math.floor(1200 / (n + 8));
    canvas = document.createElement("canvas"); canvas.width = canvas.height = k * (n + 8);
    const x = canvas.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, canvas.width, canvas.height); x.fillStyle = "#0a2b20";
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) x.fillRect((b + 4) * k, (a + 4) * k, k, k);
  } catch (e) { return toast(frError(e)); }
  const url = location.origin + location.pathname + "#carte=" + code, img = canvas.toDataURL("image/png"), seen = ca.list.filter((c) => c.visible);
  sheet(`<h2>QR code de ta carte</h2>
    <p class="hint" style="margin:0">${seen.length ? `Tes clients voient : ${esc(seen.map((c) => c.name).join(", "))}. Quand tu changes une carte, le QR code reste le même : pas besoin de le réimprimer.` : "Aucune carte n'est visible par les clients pour l'instant."}</p>
    <img class="ca-qr" src="${img}" alt="QR code qui ouvre la carte de ${esc(resto()?.name)}">
    <div class="ca-acts"><button class="btn primary" id="qr-print">Imprimer l'affichette</button><a class="btn ghost" id="qr-dl" download="QR code ${esc((resto()?.name || "carte").replace(/[^\p{L}\p{N} _-]/gu, ""))}.png" href="${img}">Télécharger l'image</a><button class="btn ghost" id="qr-copy">Copier le lien</button><a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">Voir comme un client</a></div>`, (box) => {
    box.querySelector("#qr-copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(url); toast("Lien copié"); } catch { toast(url); } });
    box.querySelector("#qr-print").addEventListener("click", () => {
      const w = window.open("", "_blank");
      if (!w) return toast("Autorise les fenêtres pour ce site, puis réessaie");
      w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>QR code ${esc(resto()?.name)}</title><style>@page{margin:0}body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;text-align:center;font-family:Helvetica,Arial,sans-serif;color:#0a2b20}h1{font-size:44px;margin:0 0 8px;max-width:15cm}p{font-size:22px;margin:0}img{width:9cm;height:9cm;margin:24px 0}</style></head><body><h1>${esc(resto()?.name)}</h1><p>Notre carte</p><img src="${img}" alt=""><p>Scanne avec l'appareil photo de ton téléphone</p></body></html>`);
      w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 400);
    });
  });
}

/* La page que voit le client après avoir scanné */
const carteCode = () => (location.hash.match(/^#carte=([a-z0-9]{6,32})$/) || [])[1];
async function renderPublicCarte(code) {
  if (renderPublicCarte.on === code && $app.querySelector(".pc")) return;
  renderPublicCarte.on = code;
  document.getElementById("splash")?.remove();
  $app.innerHTML = `<div class="pc"><p class="pc-none">Chargement de la carte…</p></div>`;
  const { data, error } = await sb.rpc("carte_publique", { p_code: code });
  if (carteCode() !== code) return;
  const root = $app.querySelector(".pc"), L = data?.cartes || [];
  if (error || !data) { renderPublicCarte.on = null; root.innerHTML = `<div class="pc-none"><h1>${error ? "La carte ne s'affiche pas" : "Cette carte n'existe pas"}</h1><p>${error ? "Vérifie ta connexion, puis recharge la page." : "Demande un nouveau QR code au restaurant."}</p></div>`; return; }
  document.title = `La carte · ${data.name}`;
  let at = 0;
  root.innerHTML = `<header class="pc-h"><h1>${esc(data.name)}</h1>${data.city ? `<p>${esc(data.city)}</p>` : ""}</header>
    ${L.length > 1 ? `<nav class="pc-t" aria-label="Les cartes">${L.map((c, i) => `<button data-i="${i}">${esc(c.name)}</button>`).join("")}</nav>` : ""}
    <main class="ca-pages"></main><footer class="pc-f"><a href="./">Carte en ligne avec kuizo</a></footer>`;
  const draw = () => {
    root.querySelector("main").innerHTML = L.length ? cartePages(L[at]) : `<p class="pc-none">La carte arrive bientôt.</p>`;
    root.querySelectorAll("[data-i]").forEach((b, i) => b.setAttribute("aria-pressed", i === at));
  };
  root.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => { at = Number(b.dataset.i); draw(); scrollTo(0, 0); }));
  draw();
}

/* ---------- Planning ---------- */
const pl = { week: null, tab: null, day: null, d: null };
const DOW = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
const DOW_LONG = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const PARTS = { journee: "toute la journée", midi: "le midi", soir: "le soir" };
const ymd = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = (d) => addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -((d.getDay() + 6) % 7));
const hLabel = (t) => { const [h, m] = t.split(":").map(Number); return `${h}h${m ? String(m).padStart(2, "0") : ""}`; };
const shiftHours = (s) => { const [a, b] = s.start_time.split(":").map(Number), [c, d] = s.end_time.split(":").map(Number); let m = c * 60 + d - (a * 60 + b); if (m <= 0) m += 1440; return m / 60; };
const fmtH = (h) => { const H = Math.floor(h + 1e-9), M = Math.round((h - H) * 60); return M ? `${H}h${String(M).padStart(2, "0")}` : `${H}h`; };
const dayLabel = (d) => { const t = d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }); return t.charAt(0).toUpperCase() + t.slice(1); };
const shiftText = (s) => `${s.label ? s.label + " · " : ""}${hLabel(s.start_time)}–${hLabel(s.end_time)}`;
const isoDow = (d) => (d.getDay() + 6) % 7 + 1;
const partOf = (s) => Number(s.start_time.slice(0, 2)) < 16 ? "midi" : "soir";

async function loadPlanning() {
  const mon = pl.week, sun = addDays(mon, 6), uid = state.session.user.id;
  const res = await Promise.all([
    sb.from("members").select("user_id, role, display_name, job_title, created_at").eq("restaurant_id", state.rid).order("created_at"),
    sb.from("shifts").select("*").eq("restaurant_id", state.rid).gte("day", ymd(mon)).lte("day", ymd(sun)),
    sb.from("shift_templates").select("*").eq("restaurant_id", state.rid).order("start_time"),
    sb.from("availability").select("*").eq("restaurant_id", state.rid),
    sb.from("leave_requests").select("*").eq("restaurant_id", state.rid).gte("end_date", ymd(addDays(mon, -60))).order("start_date"),
    sb.from("swap_requests").select("*, shift:shifts(day, start_time, end_time, label)").eq("restaurant_id", state.rid).eq("status", "attente"),
    sb.from("member_contracts").select("*").eq("restaurant_id", state.rid),
    sb.from("time_entries").select("*").eq("restaurant_id", state.rid).gte("clock_in", addDays(mon, -1).toISOString()).order("clock_in", { ascending: false }).limit(500),
    sb.from("time_entries").select("*").eq("restaurant_id", state.rid).eq("user_id", uid).is("clock_out", null).maybeSingle()
  ]);
  for (const r of res) if (r.error) throw r.error;
  const [m, s, t, a, l, w, c, e, o] = res.map((r) => r.data);
  pl.d = { members: m, shifts: s, templates: t, avail: a, leaves: l, swaps: w, contracts: c, entries: e, open: o };
  state.team = m;
}
const plName = (uid) => pl.d.members.find((m) => m.user_id === uid)?.display_name || "Ancien membre";
const contractOf = (uid) => Number(pl.d.contracts.find((c) => c.user_id === uid)?.weekly_hours) || null;
const weekHours = (uid) => pl.d.shifts.filter((s) => s.user_id === uid).reduce((t, s) => t + shiftHours(s), 0);
const onLeave = (uid, day) => pl.d.leaves.find((l) => l.user_id === uid && l.status === "acceptee" && l.start_date <= day && l.end_date >= day);
const indispo = (uid, d) => pl.d.avail.filter((a) => a.user_id === uid && a.weekday === isoDow(d));

async function renderPlanning(el) {
  if (!pl.week) pl.week = mondayOf(new Date());
  if (!pl.tab) pl.tab = myRole() === "patron" ? "semaine" : "moi";
  el.innerHTML = `<div class="page-head"><div><h1>Planning</h1><p>Chargement…</p></div></div>`;
  try { await loadPlanning(); } catch (e) { el.innerHTML += `<p class="error">${esc(frError(e))}</p>`; return; }
  drawPlanning(el);
}
async function reloadPlanning(el) { try { await loadPlanning(); } catch (e) { return toast(frError(e)); } drawPlanning(el); }

function drawPlanning(el) {
  const isP = myRole() === "patron", uid = state.session.user.id, mon = pl.week, today = ymd(new Date());
  const pend = pl.d.leaves.filter((l) => l.status === "attente").length + pl.d.swaps.length;
  const tabs = isP ? [["semaine", "Semaine"], ["demandes", "Demandes"], ["pointages", "Pointages"]] : [["moi", "Mon planning"], ["equipe", "Équipe"], ["dispos", "Dispos et congés"]];
  const o = pl.d.open, mine = pl.d.shifts.filter((s) => s.user_id === uid && s.day === today).sort((a, b) => a.start_time.localeCompare(b.start_time));
  const since = o ? (Date.now() - new Date(o.clock_in)) / 3600000 : 0;
  el.innerHTML = `<div class="page-head"><div><h1>Planning</h1><p>Semaine du ${esc(mon.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))} au ${esc(addDays(mon, 6).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }))}</p></div>
      <div class="btns pl-nav"><button class="btn ghost small" id="pl-prev" aria-label="Semaine d'avant">←</button><button class="btn ghost small" id="pl-now">Cette semaine</button><button class="btn ghost small" id="pl-next" aria-label="Semaine d'après">→</button></div></div>
    <div class="card pl-clock">
      <div><strong>${o ? `Arrivé à ${esc(new Date(o.clock_in).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }))}` : "Pointage"}</strong>
        <small>${o ? `Tu es là depuis ${esc(fmtH(since))}` : mine.length ? `Aujourd'hui : ${esc(mine.map(shiftText).join(", "))}` : "Pas de service prévu pour toi aujourd'hui"}</small></div>
      <button class="btn ${o ? "danger" : "primary"}" id="pl-clock">${o ? "Je pars" : "J'arrive"}</button>
    </div>
    <div class="o-tabs" role="tablist">${tabs.map(([id, l]) => `<button role="tab" data-t="${id}" aria-selected="${pl.tab === id}">${l}${id === "demandes" && pend ? ` <span class="o-count">${pend}</span>` : ""}</button>`).join("")}</div>
    <div id="pl-body"></div>`;
  el.querySelector("#pl-prev").addEventListener("click", () => { pl.week = addDays(pl.week, -7); renderPlanning(el); });
  el.querySelector("#pl-next").addEventListener("click", () => { pl.week = addDays(pl.week, 7); renderPlanning(el); });
  el.querySelector("#pl-now").addEventListener("click", () => { pl.week = mondayOf(new Date()); pl.day = null; renderPlanning(el); });
  el.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { pl.tab = b.dataset.t; drawPlanning(el); }));
  el.querySelector("#pl-clock").addEventListener("click", async (e) => {
    e.currentTarget.disabled = true;
    const { data, error } = await sb.rpc(o ? "clock_out" : "clock_in", { p_restaurant: state.rid });
    if (error) { toast(frError(error)); return reloadPlanning(el); }
    toast(o ? `Départ noté à ${new Date(data).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : `Arrivée notée à ${new Date(data).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`);
    reloadPlanning(el);
  });
  const body = el.querySelector("#pl-body");
  ({ semaine: (b) => drawWeek(el, b, true), equipe: (b) => drawWeek(el, b, false), demandes: drawRequests, pointages: drawEntries, moi: drawMine, dispos: drawDispos })[pl.tab](body, el);
}

/* La semaine : grille sur ordinateur, jour par jour sur téléphone */
function drawWeek(el, body, edit) {
  const mon = pl.week, days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i)), today = ymd(new Date());
  const people = pl.d.members.slice().sort((a, b) => (a.role === "patron") - (b.role === "patron") || a.display_name.localeCompare(b.display_name, "fr"));
  const cell = (m, d) => {
    const day = ymd(d), sh = pl.d.shifts.filter((s) => s.user_id === m.user_id && s.day === day).sort((a, b) => a.start_time.localeCompare(b.start_time));
    const lv = onLeave(m.user_id, day), ind = indispo(m.user_id, d);
    return `${lv ? `<span class="pl-leave">Congé</span>` : ""}${ind.map((a) => `<span class="pl-ind">Indispo ${esc(PARTS[a.part].replace("toute la journée", "journée").replace("le ", ""))}</span>`).join("")}
      ${sh.map((s) => `<button class="pl-shift ${(lv || ind.some((a) => a.part === "journee" || a.part === partOf(s))) ? "warn" : ""}" data-s="${esc(s.id)}" ${edit ? "" : "disabled"}><b>${esc(hLabel(s.start_time))}–${esc(hLabel(s.end_time))}</b>${s.label ? `<small>${esc(s.label)}</small>` : ""}</button>`).join("")}
      ${edit ? `<button class="pl-add" data-u="${esc(m.user_id)}" data-d="${day}" aria-label="Ajouter un service à ${esc(m.display_name)} le ${esc(dayLabel(d))}">+</button>` : ""}`;
  };
  const who = (m) => { const h = weekHours(m.user_id), c = contractOf(m.user_id); return `<strong>${esc(m.display_name)}</strong><small>${esc(posteOf(m))}</small><span class="tag ${c && h > c + 1e-9 ? "bad" : h ? "info" : ""}">${esc(fmtH(h))}${c ? " / " + esc(fmtH(c)) : ""}</span>`; };
  const narrow = window.innerWidth < 900;
  if (!pl.day || pl.day < ymd(mon) || pl.day > ymd(addDays(mon, 6))) pl.day = days.some((d) => ymd(d) === today) ? today : ymd(mon);
  const tools = edit ? `<div class="pl-tools"><button class="btn ghost small" id="pl-copy">Copier la semaine d'avant</button><button class="btn ghost small" id="pl-tpl">Services types</button><span class="hint">Clique sur + pour ajouter un service, sur un service pour le changer, sur un nom pour ses heures au contrat.</span></div>` : "";
  body.innerHTML = tools + (!people.length ? `<div class="card empty">Personne dans l'équipe.</div>` : narrow
    ? `<div class="chips pl-days">${days.map((d) => `<button class="chip ${ymd(d) === pl.day ? "on" : ""}" data-day="${ymd(d)}">${esc(dayLabel(d))}</button>`).join("")}</div>
       <ul class="pl-daylist">${people.map((m) => `<li><button class="pl-who" data-who="${esc(m.user_id)}" ${edit ? "" : "disabled"}>${who(m)}</button><div class="pl-cell">${cell(m, parseYmd(pl.day))}</div></li>`).join("")}</ul>`
    : `<div class="pl-scroll"><table class="pl-grid"><thead><tr><th></th>${days.map((d) => `<th class="${ymd(d) === today ? "today" : ""}">${esc(dayLabel(d))}</th>`).join("")}</tr></thead>
       <tbody>${people.map((m) => `<tr><th><button class="pl-who" data-who="${esc(m.user_id)}" ${edit ? "" : "disabled"}>${who(m)}</button></th>${days.map((d) => `<td class="${ymd(d) === today ? "today" : ""}">${cell(m, d)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
  body.querySelectorAll("[data-day]").forEach((b) => b.addEventListener("click", () => { pl.day = b.dataset.day; drawWeek(el, body, edit); }));
  if (!edit) return;
  body.querySelectorAll(".pl-add").forEach((b) => b.addEventListener("click", () => shiftForm(el, b.dataset.u, b.dataset.d)));
  body.querySelectorAll(".pl-shift").forEach((b) => b.addEventListener("click", () => { const s = pl.d.shifts.find((x) => x.id === b.dataset.s); shiftForm(el, s.user_id, s.day, s); }));
  body.querySelectorAll(".pl-who").forEach((b) => b.addEventListener("click", () => contractForm(el, b.dataset.who)));
  body.querySelector("#pl-tpl").addEventListener("click", () => templatesForm(el));
  body.querySelector("#pl-copy").addEventListener("click", async (e) => {
    const b = e.currentTarget, from = addDays(pl.week, -7);
    const { data, error } = await sb.from("shifts").select("user_id, day, start_time, end_time, label").eq("restaurant_id", state.rid).gte("day", ymd(from)).lte("day", ymd(addDays(from, 6)));
    if (error) return toast(frError(error));
    if (!data.length) return toast("La semaine d'avant est vide");
    const ids = new Set(pl.d.members.map((m) => m.user_id));
    const rows = data.filter((s) => ids.has(s.user_id)).map((s) => ({ ...s, restaurant_id: state.rid, day: ymd(addDays(parseYmd(s.day), 7)) }))
      .filter((s) => !pl.d.shifts.some((x) => x.user_id === s.user_id && x.day === s.day && x.start_time === s.start_time && x.end_time === s.end_time));
    if (!rows.length) return toast("Tout est déjà copié");
    if (pl.d.shifts.length && b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = `Ajouter ${rows.length} service${rows.length > 1 ? "s" : ""} ?`; return; }
    const r = await sb.from("shifts").insert(rows);
    if (r.error) return toast(frError(r.error));
    toast(`${rows.length} service${rows.length > 1 ? "s" : ""} copié${rows.length > 1 ? "s" : ""}`); reloadPlanning(el);
  });
}

/* Les heures : une barre à étirer, et un champ où on tape « 10-15 18-23 » */
const minOf = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const hhmm = (n) => { n %= 1440; return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`; };
const hTxt = (n) => hLabel(hhmm(n));
const rangeOf = (a, b) => { a = minOf(a); b = minOf(b); return [a, b <= a ? b + 1440 : b]; };
function parseHours(txt, max) {
  const t = String(txt).toLowerCase().replace(/minuit/g, "0h").replace(/midi/g, "12h").replace(/[–—→]/g, "-").replace(/\s+(à|a|jusqu'à)\s+/g, "-").replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim();
  if (!t) return { error: "Indique les heures, par exemple 10-15" };
  const out = []; let bad = false;
  const rest = t.replace(/(\d{1,2})(?: ?[h:.] ?([0-5]\d)?|([0-5]\d))?-(\d{1,2})(?: ?[h:.](?:([0-5]\d)| ([0-5]\d)(?!\d| ?[h:.-]))?|([0-5]\d))?/g, (_, h1, m1, m2, h3, m3, m4, m5) => {
    if (h1 > 24 || h3 > 24) bad = true;
    const a = (h1 % 24) * 60 + Number(m1 || m2 || 0); let b = (h3 % 24) * 60 + Number(m3 || m4 || m5 || 0);
    if (a === b) bad = true;
    if (b <= a) b += 1440;
    out.push([a, b]); return " ";
  });
  if (bad || !out.length || !/^( |,|;|\/|\+|&|et|puis)*$/.test(rest)) return { error: "Je n'ai pas compris. Écris par exemple 10-15 ou 9h30-15h" };
  if (out.length > max) return { error: max > 1 ? `${max} services au maximum par jour` : "Un seul horaire ici" };
  out.sort((x, y) => x[0] - y[0]);
  if (out.some((r, i) => i && r[0] < out[i - 1][1])) return { error: "Les deux services se chevauchent" };
  return { ranges: out };
}
function hoursBar(box, first, max = 2) {
  let ranges = first.map((r) => r.slice()), lo = 5, hi = 26, drag = null, n = -1;
  box.innerHTML = `<div class="hb"><label class="field">Heures<input class="hb-in" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="${max > 1 ? "10-15 18-23" : "10-15"}"></label><p class="error hb-err" role="alert" hidden></p>
    <div class="hb-wrap"><div class="hb-bar"></div><div class="hb-ticks" aria-hidden="true"></div></div>
    <div class="hb-foot"><span class="hb-sum"></span>${max > 1 ? `<button type="button" class="linkbtn hb-cut"></button>` : ""}</div></div>`;
  const inp = box.querySelector(".hb-in"), err = box.querySelector(".hb-err"), bar = box.querySelector(".hb-bar"), ticks = box.querySelector(".hb-ticks"), cut = box.querySelector(".hb-cut");
  const pct = (m) => (m - lo * 60) / ((hi - lo) * 60) * 100;
  const scale = () => {
    lo = Math.min(5, ...ranges.map((r) => Math.floor(r[0] / 60))); hi = Math.max(26, ...ranges.map((r) => Math.ceil(r[1] / 60)));
    const step = hi - lo > 24 ? 6 : 3; let h = "";
    for (let x = Math.ceil((lo + 0.5) / step) * step; x < hi; x += step) h += `<span style="left:${pct(x * 60)}%">${x % 24}h</span>`;
    ticks.innerHTML = h;
  };
  const draw = (typing) => {
    if (n !== ranges.length) {
      n = ranges.length;
      bar.innerHTML = ranges.map((_, i) => `<div class="hb-b" data-i="${i}"><i data-e="0" role="slider" tabindex="0" aria-label="Début du service${n > 1 ? " " + (i + 1) : ""}"></i><span></span><span></span><i data-e="1" role="slider" tabindex="0" aria-label="Fin du service${n > 1 ? " " + (i + 1) : ""}"></i></div>`).join("");
    }
    const w = bar.clientWidth;
    ranges.forEach((r, i) => {
      const b = bar.children[i];
      b.style.left = pct(r[0]) + "%"; b.style.width = pct(r[1]) - pct(r[0]) + "%";
      b.classList.toggle("tiny", !!w && (pct(r[1]) - pct(r[0])) / 100 * w < 104);
      b.querySelectorAll("span").forEach((x, k) => { x.textContent = hTxt(r[k]); });
      b.querySelectorAll("i").forEach((x, k) => { x.setAttribute("aria-valuenow", r[k]); x.setAttribute("aria-valuemin", lo * 60); x.setAttribute("aria-valuemax", hi * 60); x.setAttribute("aria-valuetext", hTxt(r[k])); });
    });
    if (!typing) { inp.value = ranges.map((r) => `${hTxt(r[0])} - ${hTxt(r[1])}`).join("   "); err.hidden = true; }
    const t = ranges.reduce((x, r) => x + r[1] - r[0], 0) / 60;
    box.querySelector(".hb-sum").textContent = ranges.length ? `${fmtH(t)} de travail${ranges.length > 1 ? ", en 2 services" : ""}` : "";
    if (cut) cut.textContent = ranges.length > 1 ? "Enlever la coupure" : "+ Ajouter une coupure";
  };
  const limits = (i) => [i ? ranges[i - 1][1] : lo * 60, i < ranges.length - 1 ? ranges[i + 1][0] : Math.min(hi * 60, ranges[0][0] + 1440)];
  const setEdge = (i, e, v) => {
    const r = ranges[i], [mn, mx] = limits(i);
    v = Math.round(v / 15) * 15;
    if (e === 0) r[0] = Math.min(1425, Math.max(mn, r[1] - 1425, Math.min(v, r[1] - 15))); else r[1] = Math.min(mx, r[0] + 1425, Math.max(v, r[0] + 15));
  };
  const at = (e) => { const q = bar.getBoundingClientRect(); return lo * 60 + (e.clientX - q.left) / q.width * (hi - lo) * 60; };
  bar.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const b = e.target.closest(".hb-b"), h = e.target.closest("[data-e]"), i = b ? Number(b.dataset.i) : -1, m = at(e);
    if (b) drag = { i, e: h ? Number(h.dataset.e) : -1, m, from: ranges[i].slice(), x: e.clientX };
    else if (ranges.length < max) drag = { i: -1, m, x: e.clientX };
    else return;
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const m = at(e);
    if (drag.i < 0) {
      if (Math.abs(e.clientX - drag.x) < 8) return;
      const a = Math.floor(Math.min(drag.m, 1425) / 15) * 15;
      const next = ranges.concat([[a, a + 15]]).sort((x, y) => x[0] - y[0]);
      if (next.some((r, k) => k && r[0] < next[k - 1][1])) { drag = null; return; }
      ranges = next; const i = ranges.findIndex((r) => r[0] === a);
      drag = { i, e: m < drag.m ? 0 : 1, m: drag.m, from: ranges[i].slice(), x: drag.x };
    }
    const { i, from } = drag;
    if (drag.e >= 0) setEdge(i, drag.e, from[drag.e] + m - drag.m);
    else {
      const len = from[1] - from[0], [mn, mx] = limits(i), a = Math.max(mn, Math.min(Math.round((from[0] + m - drag.m) / 15) * 15, (i === ranges.length - 1 ? hi * 60 : mx) - len, 1425));
      ranges[i] = [a, a + len];
    }
    bar.classList.add("on"); draw();
  });
  const end = () => { drag = null; bar.classList.remove("on"); };
  bar.addEventListener("pointerup", end); bar.addEventListener("pointercancel", end);
  bar.addEventListener("keydown", (e) => {
    const h = e.target.closest("[data-e]"), d = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15 }[e.key];
    if (!h || !d) return;
    e.preventDefault(); const i = Number(h.closest(".hb-b").dataset.i), k = Number(h.dataset.e);
    setEdge(i, k, ranges[i][k] + d); draw();
  });
  const read = () => { const r = parseHours(inp.value, max); if (r.ranges) { ranges = r.ranges; err.hidden = true; scale(); draw(true); } return r; };
  const fail = (r) => { err.textContent = r.error; err.hidden = false; };
  let dirty = false;
  inp.addEventListener("focus", () => inp.select());
  inp.addEventListener("input", () => { dirty = true; read(); });
  inp.addEventListener("blur", () => { if (!dirty) return; const r = read(); if (r.error) return inp.value.trim() ? fail(r) : draw(); dirty = false; draw(); });
  cut?.addEventListener("click", () => {
    if (ranges.length > 1) ranges.pop();
    else if (!ranges.length) ranges = [[600, 900]];
    else {
      const r = ranges[0];
      const add = r[1] <= 1080 ? [1080, 1380] : r[0] >= 900 ? [600, 900] : [r[1] + 60, r[1] + 180];
      ranges = [r, add].sort((x, y) => x[0] - y[0]);
      if (ranges[1][0] > 1425) { ranges = [r]; return toast("Plus de place dans la journée pour un deuxième service"); }
    }
    dirty = false; scale(); draw();
  });
  scale(); draw();
  requestAnimationFrame(() => draw());
  return { get: () => { if (dirty) { const r = read(); if (r.error) { fail(r); inp.focus(); return null; } } return ranges.length ? ranges : (fail(parseHours("", max)), null); } };
}
/* Les heures proposées pour un nouveau service : les dernières utilisées, sinon le service qui manque ce jour-là */
function guessHours(uid, day) {
  const busy = pl.d.shifts.filter((x) => x.user_id === uid && x.day === day).map((x) => rangeOf(x.start_time, x.end_time));
  const free = (rs) => rs.every((r) => busy.every((b) => r[1] <= b[0] || r[0] >= b[1]));
  return [pl.last, [[600, 900]], [[1080, 1380]]].find((rs) => rs && free(rs)) || [];
}

function shiftForm(el, uid, day, s = null) {
  const m = pl.d.members.find((x) => x.user_id === uid), d = parseYmd(day), lv = onLeave(uid, day), ind = indispo(uid, d);
  sheet(`<h2>${s ? "Changer le service" : "Ajouter un service"}</h2><p class="hint" style="margin:0">${esc(m?.display_name || "")} · ${esc(d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}</p>
    ${lv ? `<p class="o-under-msg">${esc(m.display_name)} est en congé ce jour-là.</p>` : ""}${ind.length ? `<p class="o-under-msg">${esc(m.display_name)} n'est pas dispo ${esc(ind.map((a) => PARTS[a.part]).join(" ni "))} le ${DOW_LONG[isoDow(d) - 1]}.</p>` : ""}
    ${!s && pl.d.templates.length ? `<div class="pl-tpls">${pl.d.templates.map((t) => `<button class="btn ghost" data-tp="${esc(t.id)}"><b>${esc(t.name)}</b> ${esc(hLabel(t.start_time))}–${esc(hLabel(t.end_time))}</button>`).join("")}</div><p class="hint" style="margin:0">ou règle les heures plus bas</p>` : ""}
    ${s ? "" : `<div class="stack sf2-who"><p class="kz-lbl">Qui travaille ?</p>
      <div class="sf2-quick"><button type="button" class="btn ghost small" data-grp="cuisine">Toute la cuisine</button><button type="button" class="btn ghost small" data-grp="salle">Toute la salle</button><button type="button" class="btn ghost small" data-grp="all">Tout le monde</button></div>
      <div class="sf2-chips">${pl.d.members.map((x) => { const off = onLeave(x.user_id, day); return `<label class="chip ${off ? "off" : ""}"><input type="checkbox" value="${esc(x.user_id)}" data-role="${esc(x.role)}" ${x.user_id === uid ? "checked" : ""} ${off ? "disabled" : ""}><span>${esc(x.display_name)}<small>${esc(off ? "en congé" : posteOf(x))}</small></span></label>`; }).join("")}</div></div>`}
    <form class="stack" id="sf2">
      <div id="sf2-h"></div>
      <label class="field">Nom du service (facultatif)<input id="sf2-l" maxlength="30" value="${esc(s?.label || "")}" placeholder="Midi, soir, coupure…"></label>
      <div class="btns"><button class="btn primary">${s ? "Enregistrer" : "Ajouter"}</button>${s ? `<button type="button" class="btn danger" id="sf2-del">Supprimer</button>` : ""}</div>
    </form>`, (box, close) => {
    box.querySelectorAll("[data-grp]").forEach((b) => b.addEventListener("click", () => {
      const g = b.dataset.grp, cbs = [...box.querySelectorAll(".sf2-chips input:not(:disabled)")];
      const target = cbs.filter((c) => g === "all" || c.dataset.role === g);
      const allOn = target.every((c) => c.checked);
      target.forEach((c) => { c.checked = !allOn; });
    }));
    const hours = hoursBar(box.querySelector("#sf2-h"), s ? [rangeOf(s.start_time, s.end_time)] : guessHours(uid, day));
    const save = async (rows) => {
      const who = s ? [] : [...box.querySelectorAll(".sf2-chips input:checked")].map((c) => c.value);
      if (!s && !who.length) return toast("Choisis au moins une personne");
      let r = null, news = rows, n = who.length * rows.length;
      if (s) { r = await sb.from("shifts").update(rows[0]).eq("id", s.id); news = rows.slice(1); who.push(s.user_id); }
      if (news.length && !r?.error) r = await sb.from("shifts").insert(who.flatMap((u) => news.map((row) => ({ ...row, restaurant_id: state.rid, user_id: u, day }))));
      if (r.error) return toast(frError(r.error));
      close(); toast(s ? "Service changé" : n > 1 ? `${n} services ajoutés` : "Service ajouté"); reloadPlanning(el);
    };
    box.querySelectorAll("[data-tp]").forEach((b) => b.addEventListener("click", () => { const t = pl.d.templates.find((x) => x.id === b.dataset.tp); save([{ start_time: t.start_time, end_time: t.end_time, label: t.name }]); }));
    box.querySelector("#sf2").addEventListener("submit", (e) => {
      e.preventDefault();
      const rs = hours.get();
      if (!rs) return;
      if (!s) pl.last = rs.map((r) => r.slice());
      const l = box.querySelector("#sf2-l").value.trim() || null;
      /* « Midi » ou « Soir » ne convient pas aux deux services d'une coupure : chacun prend le sien */
      const name = (a) => rs.length > 1 && /^(midi|soir)$/i.test(l || "") ? (a < 960 ? "Midi" : "Soir") : l;
      /* Quand on change un service, celui qui lui ressemble le plus garde sa place */
      if (s) { const [x, y] = rangeOf(s.start_time, s.end_time), same = (r) => Math.min(r[1], y) - Math.max(r[0], x); rs.sort((p, q) => same(q) - same(p)); }
      save(rs.map(([a, b]) => ({ start_time: hhmm(a), end_time: hhmm(b), label: name(a) })));
    });
    box.querySelector("#sf2-del")?.addEventListener("click", async () => {
      const { error } = await sb.from("shifts").delete().eq("id", s.id);
      if (error) return toast(frError(error));
      close(); toast("Service supprimé"); reloadPlanning(el);
    });
  });
}

function templatesForm(el) {
  sheet(`<h2>Services types</h2><p class="hint" style="margin:0">Crée-les une fois, puis pose-les en un clic sur le planning.</p>
    <ul class="pd-lots">${pl.d.templates.map((t) => `<li><span><b>${esc(t.name)}</b> ${esc(hLabel(t.start_time))}–${esc(hLabel(t.end_time))}</span><button class="o-del" data-del="${esc(t.id)}" aria-label="Supprimer ${esc(t.name)}">×</button></li>`).join("") || `<li class="hint">Aucun pour l'instant.</li>`}</ul>
    <form class="stack" id="tp"><div class="row2"><label class="field">Nom<input id="tp-n" maxlength="30" required placeholder="Midi"></label><span></span></div>
      <div id="tp-h"></div>
      <button class="btn primary">Ajouter</button></form>`, (box, close) => {
    box.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
      const { error } = await sb.from("shift_templates").delete().eq("id", b.dataset.del);
      if (error) return toast(frError(error));
      close(); await loadPlanning(); templatesForm(el);
    }));
    const hours = hoursBar(box.querySelector("#tp-h"), [[600, 900]], 1);
    box.querySelector("#tp").addEventListener("submit", async (e) => {
      e.preventDefault();
      const rs = hours.get();
      if (!rs) return;
      const [a, b] = rs[0].map(hhmm);
      const { error } = await sb.from("shift_templates").insert({ restaurant_id: state.rid, name: box.querySelector("#tp-n").value.trim(), start_time: a, end_time: b });
      if (error) return toast(frError(error));
      close(); await loadPlanning(); drawPlanning(el); templatesForm(el);
    });
  });
}

function contractForm(el, uid) {
  const c = contractOf(uid);
  sheet(`<h2>Contrat de ${esc(plName(uid))}</h2><p class="hint" style="margin:0">Kuizo te prévient quand la semaine prévue dépasse ce nombre d'heures.</p>
    <form class="stack" id="ct"><label class="field">Heures par semaine<input id="ct-h" inputmode="decimal" value="${c ? esc(String(c).replace(".", ",")) : ""}" placeholder="35"></label>
    <div class="btns"><button class="btn primary">Enregistrer</button>${c ? `<button type="button" class="btn ghost" id="ct-del">Pas d'heures fixes</button>` : ""}</div></form>`, (box, close) => {
    box.querySelector("#ct").addEventListener("submit", async (e) => {
      e.preventDefault();
      const h = num(box.querySelector("#ct-h").value);
      if (!(h > 0 && h <= 80)) return toast("Indique un nombre d'heures entre 1 et 80");
      const { error } = await sb.from("member_contracts").upsert({ restaurant_id: state.rid, user_id: uid, weekly_hours: h }, { onConflict: "restaurant_id,user_id" });
      if (error) return toast(frError(error));
      close(); toast("Contrat enregistré"); reloadPlanning(el);
    });
    box.querySelector("#ct-del")?.addEventListener("click", async () => {
      const { error } = await sb.from("member_contracts").delete().eq("restaurant_id", state.rid).eq("user_id", uid);
      if (error) return toast(frError(error));
      close(); reloadPlanning(el);
    });
  });
}

/* Patron : congés et échanges à valider */
function drawRequests(body, el) {
  const fmtD = (s) => parseYmd(s).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  const range = (l) => l.start_date === l.end_date ? `le ${fmtD(l.start_date)}` : `du ${fmtD(l.start_date)} au ${fmtD(l.end_date)}`;
  const waitL = pl.d.leaves.filter((l) => l.status === "attente"), okL = pl.d.leaves.filter((l) => l.status === "acceptee" && l.end_date >= ymd(new Date()));
  const byUser = {};
  for (const a of pl.d.avail) (byUser[a.user_id] ||= []).push(a);
  body.innerHTML = `<div class="grid2">
    <div class="card stack"><h3>À valider</h3>
      ${!waitL.length && !pl.d.swaps.length ? `<p class="hint" style="margin:0">Rien à valider.</p>` : ""}
      <ul class="pl-req">${waitL.map((l) => `<li><span><b>${esc(plName(l.user_id))}</b> demande un congé ${esc(range(l))}${l.reason ? `<br><small class="hint">${esc(l.reason)}</small>` : ""}</span><span class="btns"><button class="btn ghost small" data-lv="${esc(l.id)}" data-ok="0">Refuser</button><button class="btn primary small" data-lv="${esc(l.id)}" data-ok="1">Accepter</button></span></li>`).join("")}
      ${pl.d.swaps.map((w) => `<li><span><b>${esc(plName(w.from_user))}</b> veut donner son service ${w.shift ? `du ${esc(dayLabel(parseYmd(w.shift.day)))} (${esc(shiftText(w.shift))})` : ""} à <b>${esc(plName(w.to_user))}</b></span><span class="btns"><button class="btn ghost small" data-sw="${esc(w.id)}" data-ok="0">Refuser</button><button class="btn primary small" data-sw="${esc(w.id)}" data-ok="1">Accepter</button></span></li>`).join("")}</ul>
    </div>
    <div class="card stack"><h3>Congés à venir</h3>
      ${okL.length ? `<ul class="pd-lots">${okL.map((l) => `<li><span>${esc(plName(l.user_id))}</span><span>${esc(range(l))}</span></li>`).join("")}</ul>` : `<p class="hint" style="margin:0">Aucun congé prévu.</p>`}
      <h3>Indispos de l'équipe</h3>
      ${Object.keys(byUser).length ? `<ul class="pd-lots">${Object.entries(byUser).map(([u, as]) => `<li><span>${esc(plName(u))}</span><span>${esc(as.sort((a, b) => a.weekday - b.weekday).map((a) => `${DOW_LONG[a.weekday - 1]} ${PARTS[a.part]}`).join(", "))}</span></li>`).join("")}</ul>` : `<p class="hint" style="margin:0">Personne n'a donné d'indispo.</p>`}
    </div></div>`;
  body.querySelectorAll("[data-lv]").forEach((b) => b.addEventListener("click", async () => {
    const { error } = await sb.rpc("leave_decide", { p_id: b.dataset.lv, p_accept: b.dataset.ok === "1" });
    if (error) return toast(frError(error));
    toast(b.dataset.ok === "1" ? "Congé accepté" : "Congé refusé"); reloadPlanning(el);
  }));
  body.querySelectorAll("[data-sw]").forEach((b) => b.addEventListener("click", async () => {
    const { error } = await sb.rpc("swap_decide", { p_id: b.dataset.sw, p_accept: b.dataset.ok === "1" });
    if (error) return toast(frError(error));
    toast(b.dataset.ok === "1" ? "Échange validé, le planning est à jour" : "Échange refusé"); reloadPlanning(el);
  }));
}

/* Patron : pointages de la semaine, comparés au planning */
function drawEntries(body) {
  const mon = ymd(pl.week), sun = ymd(addDays(pl.week, 6));
  const es = pl.d.entries.filter((e) => { const d = ymd(new Date(e.clock_in)); return d >= mon && d <= sun; });
  const dur = (e) => ((e.clock_out ? new Date(e.clock_out) : new Date()) - new Date(e.clock_in)) / 3600000;
  const t = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const people = pl.d.members.filter((m) => weekHours(m.user_id) || es.some((e) => e.user_id === m.user_id));
  body.innerHTML = `<div class="grid2">
    <div class="card stack"><h3>Heures de la semaine</h3>
      ${people.length ? `<table class="pl-table"><thead><tr><th>Qui</th><th>Prévu</th><th>Pointé</th></tr></thead><tbody>${people.map((m) => { const p = weekHours(m.user_id), r = es.filter((e) => e.user_id === m.user_id).reduce((a, e) => a + dur(e), 0); return `<tr><td>${esc(m.display_name)}</td><td>${esc(fmtH(p))}</td><td><b class="${r > p + 0.5 ? "neg" : ""}">${esc(fmtH(r))}</b></td></tr>`; }).join("")}</tbody></table>` : `<p class="hint" style="margin:0">Rien cette semaine.</p>`}
    </div>
    <div class="card stack"><h3>Détail</h3>
      ${es.length ? `<ul class="pd-hist">${es.map((e) => `<li><span>${esc(dayLabel(new Date(e.clock_in)))}</span><span>${esc(plName(e.user_id))} · ${esc(t(e.clock_in))}–${e.clock_out ? esc(t(e.clock_out)) : "<b>en cours</b>"}</span><b>${esc(fmtH(dur(e)))}</b></li>`).join("")}</ul>` : `<p class="hint" style="margin:0">Personne n'a pointé cette semaine.</p>`}
    </div></div>`;
}

/* Employé : son planning, avec « Donner ce service » */
function drawMine(body, el) {
  const uid = state.session.user.id, today = ymd(new Date());
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(pl.week, i));
  const h = weekHours(uid), c = contractOf(uid);
  body.innerHTML = `<p class="hint o-intro">${esc(fmtH(h))} prévues cette semaine${c ? ` sur ${esc(fmtH(c))} au contrat` : ""}.</p>
    <ul class="pl-mine">${days.map((d) => {
      const day = ymd(d), sh = pl.d.shifts.filter((s) => s.user_id === uid && s.day === day).sort((a, b) => a.start_time.localeCompare(b.start_time)), lv = onLeave(uid, day);
      return `<li class="${day === today ? "today" : ""}"><span class="pl-date">${esc(dayLabel(d))}</span><span class="pl-what">${lv ? `<span class="pl-leave">Congé</span>` : ""}${sh.map((s) => { const w = pl.d.swaps.find((x) => x.shift_id === s.id); return `<span class="pl-myshift"><b>${esc(shiftText(s))}</b>${w ? ` <span class="tag warn">à ${esc(plName(w.to_user))}, en attente du patron</span>` : day >= today ? ` <button class="linkbtn" data-give="${esc(s.id)}">Donner</button>` : ""}</span>`; }).join("") || (lv ? "" : `<span class="hint">Repos</span>`)}</span></li>`;
    }).join("")}</ul>`;
  body.querySelectorAll("[data-give]").forEach((b) => b.addEventListener("click", () => {
    const s = pl.d.shifts.find((x) => x.id === b.dataset.give), others = pl.d.members.filter((m) => m.user_id !== uid);
    if (!others.length) return toast("Personne d'autre dans l'équipe");
    sheet(`<h2>Donner ce service</h2><p class="hint" style="margin:0">${esc(dayLabel(parseYmd(s.day)))} · ${esc(shiftText(s))}. Le patron devra valider.</p>
      <form class="stack" id="gv"><label class="field">À qui ?<select id="gv-u">${others.map((m) => `<option value="${esc(m.user_id)}">${esc(m.display_name)} (${esc(posteOf(m))})</option>`).join("")}</select></label><button class="btn primary">Envoyer la demande</button></form>`, (box, close) => {
      box.querySelector("#gv").addEventListener("submit", async (e) => {
        e.preventDefault();
        const { error } = await sb.from("swap_requests").insert({ restaurant_id: state.rid, shift_id: s.id, from_user: uid, to_user: box.querySelector("#gv-u").value });
        if (error) return toast(frError(error));
        close(); toast("Demande envoyée au patron"); reloadPlanning(el);
      });
    });
  }));
}

/* Employé : indispos et congés */
function drawDispos(body, el) {
  const uid = state.session.user.id, mineA = pl.d.avail.filter((a) => a.user_id === uid).sort((a, b) => a.weekday - b.weekday);
  const mineL = pl.d.leaves.filter((l) => l.user_id === uid).sort((a, b) => b.start_date.localeCompare(a.start_date));
  const fmtD = (s) => parseYmd(s).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  const ST = { attente: ["En attente", "warn"], acceptee: ["Accepté", "ok"], refusee: ["Refusé", "bad"] };
  body.innerHTML = `<div class="grid2">
    <div class="card stack"><h3>Mes indispos chaque semaine</h3><p class="hint" style="margin:0">Le patron les voit quand il fait le planning.</p>
      <ul class="pd-lots">${mineA.map((a) => `<li><span>Pas dispo le ${esc(DOW_LONG[a.weekday - 1])} ${esc(a.part === "journee" ? "(toute la journée)" : PARTS[a.part].replace("le ", "") )}</span><button class="o-del" data-av="${esc(a.id)}" aria-label="Retirer">×</button></li>`).join("") || `<li class="hint">Tu es dispo tout le temps.</li>`}</ul>
      <form class="o-addp" id="av"><select id="av-d" aria-label="Jour">${DOW_LONG.map((d, i) => `<option value="${i + 1}">${d}</option>`).join("")}</select><select id="av-p" aria-label="Moment">${Object.entries(PARTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select><button class="btn ghost small">Ajouter</button></form>
    </div>
    <div class="card stack"><h3>Demander un congé</h3>
      <form class="stack" id="lv"><div class="row2"><label class="field">Du<input id="lv-a" type="date" required min="${ymd(new Date())}"></label><label class="field">Au<input id="lv-b" type="date" required min="${ymd(new Date())}"></label></div>
        <label class="field">Motif (facultatif)<input id="lv-r" maxlength="200" placeholder="Vacances, rendez-vous…"></label><button class="btn primary">Envoyer la demande</button></form>
      ${mineL.length ? `<ul class="pd-lots">${mineL.map((l) => `<li><span>${l.start_date === l.end_date ? esc(fmtD(l.start_date)) : `${esc(fmtD(l.start_date))} → ${esc(fmtD(l.end_date))}`}</span><span><span class="tag ${ST[l.status][1]}">${ST[l.status][0]}</span>${l.status === "attente" ? ` <button class="o-del" data-lc="${esc(l.id)}" aria-label="Annuler la demande">×</button>` : ""}</span></li>`).join("")}</ul>` : ""}
    </div></div>`;
  body.querySelectorAll("[data-av]").forEach((b) => b.addEventListener("click", async () => {
    const { error } = await sb.from("availability").delete().eq("id", b.dataset.av);
    if (error) return toast(frError(error));
    reloadPlanning(el);
  }));
  body.querySelector("#av").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await sb.from("availability").insert({ restaurant_id: state.rid, user_id: uid, weekday: Number(body.querySelector("#av-d").value), part: body.querySelector("#av-p").value });
    if (error) return toast(/duplicate|unique/i.test(error.message) ? "Déjà noté" : frError(error));
    toast("Indispo notée"); reloadPlanning(el);
  });
  body.querySelectorAll("[data-lc]").forEach((b) => b.addEventListener("click", async () => {
    const { error } = await sb.from("leave_requests").delete().eq("id", b.dataset.lc);
    if (error) return toast(frError(error));
    toast("Demande annulée"); reloadPlanning(el);
  }));
  body.querySelector("#lv").addEventListener("submit", async (e) => {
    e.preventDefault();
    const a = body.querySelector("#lv-a").value, b2 = body.querySelector("#lv-b").value;
    if (!a || !b2 || b2 < a) return toast("La date de fin doit être après le début");
    const { error } = await sb.from("leave_requests").insert({ restaurant_id: state.rid, user_id: uid, start_date: a, end_date: b2, reason: body.querySelector("#lv-r").value.trim() || null });
    if (error) return toast(frError(error));
    toast("Demande envoyée au patron"); reloadPlanning(el);
  });
}

/* ---------- IA : factures en photo et idées de plat du jour ---------- */
async function callIA(kind, extra = {}) {
  if (accessOf() !== "pro") throw new Error("L'IA est comprise dans la formule Pro. Tu peux changer de formule dans les réglages.");
  const { data, error } = await sb.functions.invoke("kuizo-ia", { body: { kind, restaurant_id: state.rid, ...extra } });
  if (error) {
    let msg = "L'IA ne répond pas pour l'instant. Réessaie dans un moment.";
    try { const b = await error.context.json(); if (b?.error) msg = b.error; } catch { /* réponse vide */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}
const fileB64 = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = () => rej(new Error("Impossible de lire le fichier")); r.readAsDataURL(f); });
async function fileForIA(f) {
  if (f.type === "application/pdf") {
    if (f.size > 5e6) throw new Error("Ce PDF est trop lourd (5 Mo au maximum)");
    return { media_type: "application/pdf", data: await fileB64(f) };
  }
  if (!f.type.startsWith("image/")) throw new Error("Choisis une photo ou un PDF");
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" }).catch(() => null);
  if (!bmp) throw new Error("Impossible d'ouvrir cette photo. Essaie en JPEG ou reprends-la avec l'appareil photo.");
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return { media_type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.85).split(",")[1] };
}
const normName = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
const fmtEur = (n) => Number(n || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });

/* Étape 1 : la photo */
async function invoiceFlow(onDone) {
  try { await loadOrders(); } catch (e) { return toast(frError(e)); }
  sheet(`<h2>Lire une facture</h2>
    <p class="hint" style="margin:0">Prends la facture en photo, bien à plat et en entier, ou choisis un PDF. Kuizo lit les produits, les quantités et les prix. Tu vérifies tout avant de valider.</p>
    <div class="iv-pick iv-choices">
      <label class="iv-choice">${svg("cam")}<b>Prendre une photo</b><small>Avec l'appareil photo</small><input type="file" class="iv-file" accept="image/*" capture="environment" hidden></label>
      <label class="iv-choice">${svg("box")}<b>Choisir une photo</b><small>Dans tes photos</small><input type="file" class="iv-file" accept="image/*" hidden></label>
      <label class="iv-choice">${svg("book")}<b>Choisir un fichier</b><small>PDF reçu par e-mail</small><input type="file" class="iv-file" accept="application/pdf,image/*" hidden></label>
    </div>
    <div class="iv-wait" hidden><span class="iv-spin" aria-hidden="true"></span><span>Kuizo lit ta facture… ça prend 10 à 30 secondes.</span></div>`, (box, close) => {
    const pick = box.querySelector(".iv-pick"), wait = box.querySelector(".iv-wait");
    box.querySelectorAll(".iv-file").forEach((inp) => inp.addEventListener("change", async (e) => {
      const f = e.target.files[0]; e.target.value = "";
      if (!f) return;
      pick.hidden = true; wait.hidden = false;
      try {
        const file = await fileForIA(f);
        const r = await callIA("facture", { file });
        if (!r.data || r.data.lisible === false || !(r.data.lignes || []).length) throw new Error("Kuizo n'arrive pas à lire cette facture. Reprends la photo plus nette, bien à plat.");
        close();
        invoiceReview(r.data, onDone);
      } catch (err) {
        toast(err.message || "Erreur de l'IA");
        pick.hidden = false; wait.hidden = true;
      }
    }));
  });
}

/* Étape 2 : on vérifie, puis tout entre d'un coup */
function invoiceReview(d, onDone) {
  const n = normName(d.fournisseur);
  const sup = n ? ord.suppliers.find((s) => { const k = normName(s.name); return k && (k.includes(n) || n.includes(k)); }) : null;
  const prods = stock.products.slice().sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const lines = (d.lignes || []).map((l) => {
    const p = prod(l.product_id);
    return { label: l.libelle || l.nom || "", name: l.nom || l.libelle || "Produit", pid: p ? p.id : "", qty: Number(l.quantite) > 0 ? Number(l.quantite) : "", unit: p ? p.unit : (UNITS.includes(l.unite) ? l.unite : "pièce"), price: l.prix_unitaire_ht != null && isFinite(l.prix_unitaire_ht) ? Number(l.prix_unitaire_ht) : "" };
  });
  const dec = (v) => v === "" || v == null ? "" : String(Math.round(Number(v) * 1000) / 1000).replace(".", ",");
  const ordersFor = (sid) => ord.orders.filter((o) => o.status === "envoyee" && o.supplier_id === sid);
  const ordOpts = (sid) => { const os = sid ? ordersFor(sid) : []; return `<option value="">Aucune, c'est une nouvelle livraison</option>${os.map((o, i) => `<option value="${esc(o.id)}" ${os.length === 1 && i === 0 ? "selected" : ""}>Commande du ${esc(new Date(o.sent_at || o.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }))}</option>`).join("")}`; };
  const head = [d.numero ? `Facture n° ${esc(d.numero)}` : "Facture", d.date ? `du ${esc(fmtDate(d.date))}` : "", d.total_ht ? `· total lu ${esc(fmtEur(d.total_ht))} HT` : d.total_ttc ? `· total lu ${esc(fmtEur(d.total_ttc))} TTC` : ""].filter(Boolean).join(" ");
  sheet(`<h2>Vérifie la facture</h2><p class="hint" style="margin:0">${head}. Corrige ce qui ne va pas, puis valide.</p>
    <div class="row2">
      <label class="field">Fournisseur<select id="iv-sup">${ord.suppliers.map((s) => `<option value="${esc(s.id)}" ${sup?.id === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}<option value="new" ${sup ? "" : "selected"}>+ Nouveau fournisseur</option></select></label>
      <label class="field" id="iv-supn-f" ${sup ? "hidden" : ""}>Nom du fournisseur<input id="iv-supn" maxlength="80" value="${esc(d.fournisseur || "")}"></label>
    </div>
    <label class="field">C'est la livraison de quelle commande ?<select id="iv-ord">${ordOpts(sup?.id)}</select></label>
    <ul class="iv-lines">${lines.map((l, i) => `<li data-i="${i}">
      <label class="iv-on"><input type="checkbox" class="iv-c" checked><span><b>${esc(l.label)}</b></span></label>
      <div class="iv-grid">
        <label class="field iv-wide">Produit<select class="iv-p"><option value="">+ Créer un nouveau produit</option>${prods.map((p) => `<option value="${esc(p.id)}" ${p.id === l.pid ? "selected" : ""}>${esc(p.name)} (${esc(p.unit)})</option>`).join("")}</select></label>
        <label class="field iv-new iv-wide" ${l.pid ? "hidden" : ""}>Nom du produit<input class="iv-n" maxlength="80" value="${esc(l.name)}"></label>
        <label class="field iv-new" ${l.pid ? "hidden" : ""}>Zone<select class="iv-z"><option value="">Sans zone</option>${stock.zones.map((z) => `<option value="${esc(z.id)}">${esc(z.name)}</option>`).join("")}</select></label>
        <label class="field iv-new" ${l.pid ? "hidden" : ""}>Unité<select class="iv-uu">${UNITS.map((u) => `<option ${u === l.unit ? "selected" : ""}>${u}</option>`).join("")}</select></label>
        <label class="field"><span>Quantité (<span class="iv-u">${esc(l.unit)}</span>)</span><input class="iv-q" inputmode="decimal" value="${esc(dec(l.qty))}"></label>
        <label class="field"><span>Prix HT par <span class="iv-u">${esc(l.unit)}</span></span><input class="iv-pr" inputmode="decimal" value="${esc(dec(l.price))}"></label>
        <label class="field">DLC (facultatif)<input class="iv-d" type="date"></label>
      </div></li>`).join("")}</ul>
    <p class="iv-total" id="iv-total"></p>
    <button class="btn primary" id="iv-ok">Ajouter au stock</button>`, (box, close) => {
    box.classList.add("wide");
    const supSel = box.querySelector("#iv-sup");
    supSel.addEventListener("change", () => {
      box.querySelector("#iv-supn-f").hidden = supSel.value !== "new";
      box.querySelector("#iv-ord").innerHTML = ordOpts(supSel.value === "new" ? null : supSel.value);
    });
    const rows = [...box.querySelectorAll(".iv-lines > li")];
    const total = () => {
      let t = 0;
      for (const li of rows) { if (!li.querySelector(".iv-c").checked) continue; const q = num(li.querySelector(".iv-q").value), p = num(li.querySelector(".iv-pr").value); if (q > 0 && p >= 0) t += q * p; }
      const ref = Number(d.total_ht) || 0, off = ref && Math.abs(t - ref) > 1;
      box.querySelector("#iv-total").innerHTML = `Total : ${esc(fmtEur(t))} HT${ref ? `<small class="${off ? "neg" : "pos"}">${off ? `La facture dit ${esc(fmtEur(ref))} HT : vérifie les lignes` : "Pareil que sur la facture"}</small>` : ""}`;
    };
    for (const li of rows) {
      const sel = li.querySelector(".iv-p"), setU = (u) => li.querySelectorAll(".iv-u").forEach((s) => { s.textContent = u; });
      sel.addEventListener("change", () => {
        const p = prod(sel.value);
        li.querySelectorAll(".iv-new").forEach((x) => { x.hidden = !!p; });
        setU(p ? p.unit : li.querySelector(".iv-uu").value);
      });
      li.querySelector(".iv-uu").addEventListener("change", (e) => { if (!sel.value) setU(e.target.value); });
      li.querySelector(".iv-c").addEventListener("change", (e) => { li.classList.toggle("off", !e.target.checked); total(); });
      li.querySelectorAll(".iv-q, .iv-pr").forEach((x) => x.addEventListener("input", total));
    }
    total();
    box.querySelector("#iv-ok").addEventListener("click", async (e) => {
      const out = [], seen = new Map();
      for (const li of rows) {
        if (!li.querySelector(".iv-c").checked) continue;
        const pid = li.querySelector(".iv-p").value, q = num(li.querySelector(".iv-q").value), prRaw = li.querySelector(".iv-pr").value.trim(), pr = prRaw ? num(prRaw) : null;
        const name = li.querySelector(".iv-n").value.trim(), dlc = li.querySelector(".iv-d").value || null;
        if (!(q > 0)) return toast(`Quantité manquante pour « ${li.querySelector("b").textContent} »`);
        if (pr != null && !(pr >= 0)) return toast(`Prix invalide pour « ${li.querySelector("b").textContent} »`);
        if (!pid && !name) return toast("Donne un nom au nouveau produit");
        if (pid && seen.has(pid)) { const o = seen.get(pid); o.qty += q; if (pr != null) o.price = pr; if (dlc && (!o.dlc || dlc < o.dlc)) o.dlc = dlc; continue; }
        const row = pid ? { product_id: pid, qty: q, price: pr, dlc } : { product_id: null, name, unit: li.querySelector(".iv-uu").value, zone_id: li.querySelector(".iv-z").value || null, qty: q, price: pr, dlc };
        if (pid) seen.set(pid, row);
        out.push(row);
      }
      if (!out.length) return toast("Coche au moins une ligne");
      const isNew = supSel.value === "new", supName = box.querySelector("#iv-supn").value.trim();
      if (isNew && !supName) return toast("Indique le nom du fournisseur");
      e.currentTarget.disabled = true;
      const { data, error } = await sb.rpc("invoice_apply", { p_restaurant: state.rid, p_supplier: isNew ? null : supSel.value, p_supplier_name: isNew ? supName : null, p_order: box.querySelector("#iv-ord").value || null, p_ref: [d.numero, d.date ? fmtDate(d.date) : ""].filter(Boolean).join(" du ") || null, p_lines: out });
      if (error) { e.currentTarget.disabled = false; return toast(frError(error)); }
      close();
      toast(`Facture ajoutée : ${out.length} produit${out.length > 1 ? "s" : ""} au stock${data?.hausses ? ` · ${data.hausses} prix en hausse` : ""}`);
      onDone && onDone();
    });
  });
}

/* Idées de plat du jour par l'IA */
async function aiIdeas(el, box, btn) {
  btn.disabled = true; btn.textContent = "L'IA réfléchit…";
  try {
    const r = await callIA("idees");
    const ideas = (r.data?.idees || []).slice(0, 3);
    if (!ideas.length) throw new Error("L'IA n'a pas trouvé d'idée, réessaie.");
    const list = document.createElement("div");
    list.className = "stack";
    list.innerHTML = `<p class="h-part">Idées de l'IA</p><ul class="h-sugg">${ideas.map((x, i) => `<li><span><b>${esc(x.nom)}</b><small>${esc((x.produits || []).join(", "))}</small>${x.pourquoi ? `<em class="hint">${esc(x.pourquoi)}</em>` : ""}</span><button class="btn primary small" data-ai="${i}">Choisir</button></li>`).join("")}</ul>`;
    btn.replaceWith(list);
    list.querySelectorAll("[data-ai]").forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true;
      const idea = ideas[Number(b.dataset.ai)];
      const { error } = await sb.from("daily_specials").upsert({ restaurant_id: state.rid, day: todayStr(), recipe_id: null, name: String(idea.nom).slice(0, 80), price: null }, { onConflict: "restaurant_id,day" });
      if (error) { b.disabled = false; return toast(frError(error)); }
      toast(`Plat du jour : ${idea.nom}`); renderHome(el);
    }));
  } catch (err) {
    toast(err.message || "Erreur de l'IA");
    btn.disabled = false; btn.innerHTML = `${svg("spark")}Idées de l'IA`;
  }
}

/* Carte Commandes de l'accueil */
function homeOrders() {
  const box = document.getElementById("h-orders"); if (!box) return;
  const buy = toBuy(), sent = ord.orders.filter((o) => o.status === "envoyee"), drafts = ord.orders.filter((o) => o.status === "brouillon");
  const due = [...new Set(buy.map((p) => p.supplier_id).filter(Boolean))].map(supplierOf).filter(Boolean)
    .map((s) => ({ s, nd: nextDelivery(s) })).filter((x) => x.nd?.hasCutoff && x.nd.deadline - new Date() < 36 * 3600000).sort((a, b) => a.nd.deadline - b.nd.deadline);
  const ups = myRole() === "patron" ? ord.changes.filter((c) => Date.now() - new Date(c.created_at) < 7 * 86400000).length : 0;
  const items = [
    ...due.map((x) => `<li><span>${esc(x.s.name)}</span><span class="tag warn">avant ${esc(relDay(x.nd.deadline))} ${esc(fmtTime(x.nd.deadline))}</span></li>`),
    buy.length ? `<li><span>Produits à racheter</span><span class="tag bad">${buy.length}</span></li>` : "",
    drafts.length ? `<li><span>Commandes à envoyer</span><span class="tag warn">${drafts.length}</span></li>` : "",
    sent.length ? `<li><span>Livraisons attendues</span><span class="tag info">${sent.length}</span></li>` : "",
    ups ? `<li><span>Hausses de prix cette semaine</span><span class="tag bad">${ups}</span></li>` : ""
  ].join("");
  box.innerHTML = items ? `<ul class="h-alerts">${items}</ul>` : `<span class="tag ok">Rien à commander</span>`;
}

/* ---------- Page de présentation (avant connexion) ---------- */
const IA_OK = false; /* passe à true quand la clé de l'IA est branchée */
function renderLanding() {
  const id = location.hash.slice(1);
  if ($app.querySelector(".v")) { if (id) document.getElementById(id)?.scrollIntoView(); else scrollTo(0, 0); return; }
  window.KUIZO_VITRINE({ root: $app, logo: TOQUE, plans: PLANS, prix: fmtPrix, legal: legalLinks(), ia: IA_OK });
  if (id) document.getElementById(id)?.scrollIntoView();
}

/* ---------- Étape : ajouter toute l'équipe ---------- */
function renderTeamSetup(msg = "") {
  const r = resto();
  const row = (i) => `<div class="ts-row" data-i="${i}">
    <input class="ts-name" maxlength="60" placeholder="Prénom" aria-label="Prénom">
    <input class="ts-email" type="email" placeholder="email@exemple.fr" aria-label="E-mail">
    ${posteHtml()}
    <button type="button" class="ts-del" aria-label="Retirer cette ligne">×</button>
  </div>`;
  $app.innerHTML = `<div class="onboard"><div class="stack" style="max-width:720px;width:100%">
    <div class="brand" style="justify-content:center"><div class="logo-mark">${TOQUE}</div><span class="wordmark">kuizo</span></div>
    <form class="card stack wide" id="f-team">
      <p class="hint" style="margin:0">Étape 2 sur 2 · ${esc(r?.name)}</p>
      <h2>Ajoute ton équipe</h2>
      <p class="hint" style="margin:0">Note le prénom, l'e-mail et le poste de chaque personne. Pour un poste qui n'est pas dans la liste, choisis « Autre poste » et écris-le. Quand elle créera son compte avec cet e-mail, elle rejoindra ${esc(r?.name)} automatiquement.</p>
      <div class="ts-head"><span>Prénom</span><span>E-mail</span><span>Poste</span><span></span></div>
      <div id="ts-rows">${[0, 1, 2].map(row).join("")}</div>
      <button type="button" class="btn ghost small" id="ts-add" style="justify-self:start">+ Ajouter une personne</button>
      <div id="ts-msg">${msg}</div>
      <div class="ts-actions"><button class="btn primary">Inviter mon équipe</button><button type="button" class="linkbtn" id="ts-skip">Je le ferai plus tard</button></div>
    </form>
  </div></div>`;
  let n = 3;
  const rows = document.getElementById("ts-rows");
  wirePostes(rows);
  document.getElementById("ts-add").addEventListener("click", () => {
    rows.insertAdjacentHTML("beforeend", row(n++));
    rows.lastElementChild.querySelector(".ts-name").focus();
  });
  rows.addEventListener("click", (e) => {
    if (!e.target.classList.contains("ts-del")) return;
    if (rows.children.length > 1) e.target.closest(".ts-row").remove();
    else e.target.closest(".ts-row").querySelectorAll("input").forEach((i) => (i.value = ""));
  });
  document.getElementById("ts-skip").addEventListener("click", () => { location.hash = "#accueil"; renderShell(); });
  document.getElementById("f-team").addEventListener("submit", async (e) => {
    e.preventDefault();
    const box = document.getElementById("ts-msg");
    const mine = (state.session.user.email || "").toLowerCase();
    const list = [], problems = [], seen = new Set();
    [...rows.children].forEach((rw, k) => {
      const name = rw.querySelector(".ts-name").value.trim();
      const email = rw.querySelector(".ts-email").value.trim().toLowerCase();
      if (!name && !email) return;
      if (!name) return problems.push(`Ligne ${k + 1} : il manque le prénom.`);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return problems.push(`Ligne ${k + 1} : l'e-mail n'est pas valide.`);
      if (email === mine) return problems.push(`Ligne ${k + 1} : c'est ton adresse, tu fais déjà partie du restaurant.`);
      if (seen.has(email)) return problems.push(`Ligne ${k + 1} : cet e-mail est déjà dans la liste.`);
      const po = readPoste(rw);
      if (!po) return problems.push(`Ligne ${k + 1} : écris le nom du poste.`);
      seen.add(email);
      list.push({ restaurant_id: state.rid, display_name: name, email, role: po.role, job_title: po.job_title });
    });
    if (problems.length) { box.innerHTML = `<p class="error">${problems.map(esc).join("<br>")}</p>`; return; }
    if (!list.length) { box.innerHTML = '<p class="error">Remplis au moins une ligne, ou clique sur « Je le ferai plus tard ».</p>'; return; }
    const btn = e.target.querySelector(".btn.primary"); btn.disabled = true;
    const { error } = await sb.from("invitations").insert(list);
    if (error) { btn.disabled = false; box.innerHTML = `<p class="error">${esc(frError(error))}</p>`; return; }
    renderTeamDone(list);
  });
  rows.querySelector(".ts-name").focus();
}

function renderTeamDone(list) {
  const r = resto();
  const url = location.origin + location.pathname;
  const text = `Salut ! On utilise Kuizo à ${r?.name || "notre restaurant"}. Crée ton compte ici avec ton adresse e-mail (celle que tu m'as donnée) : ${url}`;
  $app.innerHTML = `<div class="onboard"><div class="stack" style="max-width:560px;width:100%">
    <div class="brand" style="justify-content:center"><div class="logo-mark">${TOQUE}</div><span class="wordmark">kuizo</span></div>
    <div class="card stack">
      <h2>${list.length} invitation${list.length > 1 ? "s" : ""} prête${list.length > 1 ? "s" : ""}</h2>
      <ul class="people">${list.map((p) => `<li><div class="avatar">${esc(initials(p.display_name))}</div><div class="who"><strong>${esc(p.display_name)}</strong><small>${esc(p.email)}</small></div><span class="role ${esc(p.role)}">${esc(posteOf(p))}</span></li>`).join("")}</ul>
      <p class="hint" style="margin:0">Dernière étape : envoie ce message à ton équipe, par SMS ou WhatsApp.</p>
      <div class="msgbox" id="td-text">${esc(text)}</div>
      <button class="btn ghost" id="td-copy">Copier le message</button>
      <button class="btn primary" id="td-go">Aller sur Kuizo</button>
    </div>
  </div></div>`;
  document.getElementById("td-copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(text); toast("Message copié"); }
    catch { const s = window.getSelection(), rg = document.createRange(); rg.selectNodeContents(document.getElementById("td-text")); s.removeAllRanges(); s.addRange(rg); toast("Sélectionne et copie le message"); }
  });
  document.getElementById("td-go").addEventListener("click", () => { location.hash = "#accueil"; renderShell(); });
}

/* ---------- Démarrage ---------- */
async function start() {
  if (carteCode()) return renderPublicCarte(carteCode());
  if (legalId()) return renderLegal(legalId());
  if (state.recovery) return renderAuth("newpass");
  if (!state.session) {
    if (location.hash === "#inscription") return renderAuth("signup");
    if (location.hash === "#connexion") return renderAuth("login");
    return renderLanding();
  }
  try { await loadMemberships(); }
  catch (e) { $app.innerHTML = `<div class="onboard"><div class="card stack"><h2>Oups</h2><p class="error">${esc(frError(e))}</p><button class="btn primary" onclick="location.reload()">Réessayer</button></div></div>`; return; }
  if (!state.memberships.length) return renderOnboard();
  renderShell();
}

window.addEventListener("hashchange", () => {
  if (carteCode()) return start();
  if ($app.querySelector(".pc")) return location.reload();
  if (legalId()) return renderLegal(legalId());
  if (state.session && me()) return renderShell();
  if (!state.session && !state.recovery && !/access_token|error=/.test(location.hash)) start();
});

let lastUser = undefined;
sb.auth.onAuthStateChange((event, session) => {
  state.session = session;
  if (event === "PASSWORD_RECOVERY") { state.recovery = true; return renderAuth("newpass"); }
  const uid = session?.user?.id || null;
  if (uid === lastUser && event !== "SIGNED_IN") return;
  if (uid === lastUser && event === "SIGNED_IN" && me()) return;
  lastUser = uid; netReset();
  setTimeout(start, 0);
});

/* Retour de la page de paiement */
if (/[?&]paiement=ok/.test(location.search)) {
  history.replaceState(null, "", location.pathname + location.hash);
  setTimeout(async () => { toast("Merci ! Ton abonnement est en place."); try { await loadMemberships(); if (me()) renderShell(); } catch { /* rien */ } }, 4000);
}

/* Mise à jour automatique : si une nouvelle version est en ligne, on recharge une fois */
(async () => {
  try {
    const cur = (document.querySelector('script[src*="app.js"]')?.getAttribute("src").match(/v=(\d+)/) || [])[1];
    const html = await (await fetch(location.pathname + "?nocache=" + Date.now(), { cache: "no-store" })).text();
    const fresh = (html.match(/app\.js\?v=(\d+)/) || [])[1];
    if (cur && fresh && fresh !== cur && sessionStorage.getItem("kz-upd") !== fresh) {
      sessionStorage.setItem("kz-upd", fresh);
      location.replace(location.pathname + "?v=" + fresh + location.hash);
    }
  } catch {}
})();
})();
