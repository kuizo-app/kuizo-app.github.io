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
const icons = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  truck: '<path d="M3 6h11v10H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  book: '<path d="M4 4h10a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 8h6M8 12h6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 6 4.8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  check: '<path d="M5 12l5 5 9-10"/>'
};
const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;

/* Pages de l'appli : qui y a accès, et si elles arrivent plus tard */
const PAGES = [
  { id: "accueil", label: "Accueil", icon: "home", roles: ["patron", "cuisine", "salle"] },
  { id: "stock", label: "Stock", icon: "box", roles: ["patron", "cuisine"], soon: "Étape 2", text: "Ajoute tes produits à la main ou en scannant le code-barres, suis les dates de péremption et reçois une alerte avant qu'un produit manque." },
  { id: "commandes", label: "Commandes", icon: "truck", roles: ["patron", "cuisine"], soon: "Étape 3", text: "Kuizo prépare la commande de chaque fournisseur avec ce qu'il faut racheter. Le chef valide, la commande part par e-mail." },
  { id: "fiches", label: "Fiches techniques", short: "Fiches", icon: "book", roles: ["patron", "cuisine"], soon: "Étape 4", text: "Entre tes recettes : Kuizo calcule le coût de chaque portion, ta marge, et te prévient quand un prix d'achat la fait baisser." },
  { id: "planning", label: "Planning", icon: "cal", roles: ["patron", "cuisine", "salle"], soon: "Étape 5", text: "Le planning de la semaine, les dispos de chacun, les échanges de services et le pointage, avec des alertes sur les heures." },
  { id: "equipe", label: "Équipe", icon: "team", roles: ["patron"] },
  { id: "reglages", label: "Réglages", icon: "gear", roles: ["patron", "cuisine", "salle"] }
];

/* ---------- Pas encore configuré ---------- */
if (!cfg.supabaseUrl || /COLLE_ICI/.test(cfg.supabaseUrl) || !window.supabase) {
  $app.innerHTML = `<div class="onboard"><div class="card">
    <div class="brand"><div class="logo-mark">K</div>Kuizo</div>
    <h2>Il manque la connexion à Supabase</h2>
    <p>Ouvre le fichier <b>js/config.js</b> et colle l'adresse de ton projet Supabase et ta clé « anon public ». Tu les trouves dans Supabase, dans Project Settings, puis API.</p>
    ${!window.supabase && !/COLLE_ICI/.test(cfg.supabaseUrl || "COLLE_ICI") ? '<p class="error">La bibliothèque Supabase ne s\'est pas chargée. Vérifie ta connexion internet.</p>' : ""}
  </div></div>`;
  return;
}

const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

const state = { session: null, memberships: [], rid: null, team: [], invites: [], recovery: false };
const me = () => state.memberships.find((m) => m.restaurant_id === state.rid);
const resto = () => me()?.restaurants;
const myRole = () => me()?.role;

/* ---------- Connexion ---------- */
function renderAuth(mode = "login", msg = "") {
  const feats = [["box", "Stock et dates de péremption"], ["truck", "Commandes aux fournisseurs"], ["book", "Coût de chaque plat"], ["cal", "Planning de l'équipe"]];
  $app.innerHTML = `<div class="auth">
    <section class="auth-side">
      <div class="brand"><div class="logo-mark">K</div>Kuizo</div>
      <div><h1>Toute ta brigade dans une seule appli.</h1>
      <p>Le stock, les commandes, le coût des plats et le planning de l'équipe, sur ordinateur, tablette et téléphone.</p></div>
      <ul class="features">${feats.map(([i, t]) => `<li><span>${svg(i)}</span>${t}</li>`).join("")}</ul>
    </section>
    <section class="auth-main"><div class="auth-card">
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
        <h2>${mode === "signup" ? "Crée ton compte" : "Content de te revoir"}</h2>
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

  $app.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => renderAuth(b.dataset.mode)));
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
  const joined = await sb.rpc("accept_invitations");
  if (joined.data > 0) toast(joined.data > 1 ? "Tu as rejoint tes restaurants" : "Tu as rejoint ton restaurant");
  const { data, error } = await sb.from("members")
    .select("restaurant_id, role, display_name, restaurants(id, name, city, owner_id)")
    .eq("user_id", state.session.user.id)
    .order("created_at");
  if (error) throw error;
  state.memberships = data || [];
  let saved = null;
  try { saved = localStorage.getItem("kuizo.rid"); } catch {}
  state.rid = state.memberships.some((m) => m.restaurant_id === saved) ? saved : state.memberships[0]?.restaurant_id || null;
}

/* ---------- Création du restaurant ---------- */
function renderOnboard(msg = "") {
  const email = state.session.user.email;
  const guess = state.session.user.user_metadata?.full_name || state.session.user.user_metadata?.name || "";
  $app.innerHTML = `<div class="onboard"><div class="stack" style="max-width:480px;width:100%">
    <div class="brand" style="justify-content:center"><div class="logo-mark">K</div>Kuizo</div>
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
    location.hash = "#equipe";
    start();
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
  const mobileNav = allowed.filter((p) => ["accueil", "stock", "planning", "equipe", "reglages"].includes(p.id));
  $app.innerHTML = `<div class="shell">
    <aside class="side">
      <div class="brand"><div class="logo-mark">K</div>Kuizo</div>
      <div class="resto-pick"><small>Restaurant</small><strong>${esc(resto()?.name)}</strong>${picker}</div>
      <nav class="nav">${allowed.map((p) => `<a href="#${p.id}" ${p.id === page.id ? 'aria-current="page"' : ""}>${svg(p.icon)}${p.label}${p.soon ? '<span class="soon">bientôt</span>' : ""}</a>`).join("")}</nav>
      <div class="side-foot">
        <div class="me"><div class="avatar">${esc(initials(m.display_name))}</div><div><strong>${esc(m.display_name)}</strong><small>${ROLES[m.role]}</small></div></div>
        <button class="btn ghost small" id="logout">Se déconnecter</button>
      </div>
    </aside>
    <div>
      <header class="topbar"><div class="logo-mark">K</div><strong>${esc(resto()?.name)}</strong>${picker.replace('id="pick"', 'id="pick-m"')}</header>
      <main class="main" id="page"></main>
    </div>
    <nav class="bottom">${mobileNav.map((p) => `<a href="#${p.id}" ${p.id === page.id ? 'aria-current="page"' : ""}>${svg(p.icon)}${p.short || p.label}</a>`).join("")}</nav>
  </div>`;
  document.getElementById("logout").addEventListener("click", () => sb.auth.signOut());
  ["pick", "pick-m"].forEach((id) => document.getElementById(id)?.addEventListener("change", (e) => {
    state.rid = e.target.value;
    try { localStorage.setItem("kuizo.rid", state.rid); } catch {}
    location.hash = "#accueil"; renderShell();
  }));
  renderPage(page);
}

async function renderPage(page) {
  const el = document.getElementById("page");
  if (page.soon) return renderSoon(el, page);
  if (page.id === "accueil") return renderHome(el);
  if (page.id === "equipe") return renderTeam(el);
  if (page.id === "reglages") return renderSettings(el);
}

/* ---------- Accueil ---------- */
async function renderHome(el) {
  const m = me();
  const hour = new Date().getHours();
  const hi = hour < 5 || hour >= 18 ? "Bonsoir" : "Bonjour";
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const steps = ["La base : comptes, restaurant, équipe", "Le stock et les dates de péremption", "Fournisseurs et commandes", "Fiches techniques et coûts", "Planning de l'équipe", "Accueil du patron complet", "L'IA : factures et plat du jour", "Lancement"];
  el.innerHTML = `
    <section class="hello"><p>${esc(today.charAt(0).toUpperCase() + today.slice(1))}</p><h1>${hi} ${esc(m.display_name)}</h1><p>${esc(resto()?.name)}${resto()?.city ? " · " + esc(resto().city) : ""}</p></section>
    <div class="grid2">
      <div class="card stack"><h3>Qui travaille aujourd'hui</h3><div class="empty"><strong>Le planning arrive à l'étape 5</strong><span>Tu verras ici l'équipe du jour, avec qui a déjà pointé.</span></div></div>
      <div class="card stack"><h3>Plat du jour</h3><div class="empty"><strong>Bientôt proposé par l'IA</strong><span>Kuizo te suggérera des plats avec ce qu'il te reste en stock.</span></div></div>
      ${m.role === "patron" ? `<div class="card stack"><h3>Ton équipe</h3><div id="h-team" class="hint">Chargement…</div><a class="btn ghost" href="#equipe">Gérer l'équipe</a></div>` : ""}
      <div class="card stack"><h3>Kuizo se construit</h3><ul class="steps">${steps.map((s, i) => `<li class="${i === 0 ? "done" : i === 1 ? "now" : ""}"><span class="dot">${i === 0 ? svg("check").replace("<svg", '<svg width="14" height="14" stroke="currentColor" fill="none" stroke-width="3"') : i + 1}</span><span>${s}</span></li>`).join("")}</ul></div>
    </div>`;
  if (m.role === "patron") {
    const [{ count: nm }, { count: ni }] = await Promise.all([
      sb.from("members").select("*", { count: "exact", head: true }).eq("restaurant_id", state.rid),
      sb.from("invitations").select("*", { count: "exact", head: true }).eq("restaurant_id", state.rid)
    ]);
    const box = document.getElementById("h-team");
    if (box) box.textContent = `${nm ?? 0} membre${nm > 1 ? "s" : ""}${ni ? `, ${ni} invitation${ni > 1 ? "s" : ""} en attente` : ""}.`;
  }
}

/* ---------- Pages à venir ---------- */
function renderSoon(el, page) {
  el.innerHTML = `<div class="page-head"><div><h1>${page.label}</h1><p>Arrive à l'${page.soon.toLowerCase()} de la construction de Kuizo.</p></div></div>
    <div class="card empty" style="padding:28px"><div class="logo-mark big" style="background:var(--acier)">${svg(page.icon).replace("<svg", '<svg width="30" height="30" stroke="white" fill="none" stroke-width="2"')}</div><strong>Bientôt ici</strong><span style="max-width:56ch">${page.text}</span></div>`;
}

/* ---------- Équipe ---------- */
async function loadTeam() {
  const [t, i] = await Promise.all([
    sb.from("members").select("user_id, role, display_name, created_at").eq("restaurant_id", state.rid).order("created_at"),
    sb.from("invitations").select("id, email, role, display_name, created_at").eq("restaurant_id", state.rid).order("created_at")
  ]);
  if (t.error) throw t.error;
  if (i.error) throw i.error;
  state.team = t.data; state.invites = i.data;
}

async function renderTeam(el, msg = "") {
  el.innerHTML = `<div class="page-head"><div><h1>Équipe</h1><p>Invite tes employés et choisis ce que chacun peut voir.</p></div></div><p class="hint">Chargement…</p>`;
  try { await loadTeam(); } catch (e) { el.innerHTML += `<p class="error">${esc(frError(e))}</p>`; return; }
  const uid = state.session.user.id;
  const roleSelect = (cur, attrs) => `<select ${attrs} aria-label="Rôle">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${v}</option>`).join("")}</select>`;
  const appUrl = location.origin + location.pathname;
  el.innerHTML = `<div class="page-head"><div><h1>Équipe</h1><p>Invite tes employés et choisis ce que chacun peut voir.</p></div></div>
    <div class="grid2">
      <div class="card stack">
        <h3>Inviter quelqu'un</h3>
        <form class="invite-form" id="f-inv">
          <div class="row2">
            <label class="field">Prénom<input id="i-name" maxlength="60" required placeholder="Sam"></label>
            <label class="field">Rôle${roleSelect("cuisine", 'id="i-role"')}</label>
          </div>
          <label class="field">E-mail<input id="i-email" type="email" required placeholder="sam@exemple.fr"></label>
          <button class="btn primary">Inviter</button>
        </form>
        ${msg}
        <p class="hint" style="margin:0"><b>Cuisine</b> : stock, commandes, fiches techniques, planning. <b>Salle</b> : planning uniquement. <b>Patron</b> : tout.</p>
      </div>
      <div class="card stack">
        <h3>Membres (${state.team.length})</h3>
        <ul class="people">${state.team.map((p) => `<li>
          <div class="avatar">${esc(initials(p.display_name))}</div>
          <div class="who"><strong>${esc(p.display_name)}${p.user_id === uid ? " (toi)" : ""}</strong><small>Depuis le ${new Date(p.created_at).toLocaleDateString("fr-FR")}</small></div>
          ${roleSelect(p.role, `data-uid="${esc(p.user_id)}" class="m-role"`)}
          ${p.user_id === uid ? "" : `<button class="btn danger small m-del" data-uid="${esc(p.user_id)}" data-name="${esc(p.display_name)}">Retirer</button>`}
        </li>`).join("")}</ul>
        ${state.invites.length ? `<h3>Invitations en attente (${state.invites.length})</h3>
        <ul class="people">${state.invites.map((v) => `<li>
          <div class="avatar" style="background:var(--acier-clair);color:var(--acier)">${esc(initials(v.display_name))}</div>
          <div class="who"><strong>${esc(v.display_name)}</strong><small>${esc(v.email)}</small></div>
          <span class="role ${esc(v.role)}">${ROLES[v.role] || ""}</span>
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
    const { error } = await sb.from("invitations").insert({ restaurant_id: state.rid, email, role: document.getElementById("i-role").value, display_name: name });
    if (error) return renderTeam(el, `<p class="error">${esc(frError(error))}</p>`);
    renderTeam(el, `<p class="ok">${esc(name)} est invité. Envoie-lui le lien de Kuizo : en créant son compte avec ${esc(email)}, il rejoindra ton restaurant.</p>`);
  });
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
    <div class="grid2">
      <form class="card stack" id="f-me">
        <h3>Ton profil</h3>
        <label class="field">Ton prénom dans ${esc(r?.name)}<input id="s-me" maxlength="60" required value="${esc(m.display_name)}"></label>
        <button class="btn primary">Enregistrer</button>
      </form>
      ${m.role === "patron" ? `<form class="card stack" id="f-r">
        <h3>Le restaurant</h3>
        <label class="field">Nom<input id="s-name" maxlength="80" required value="${esc(r?.name)}"></label>
        <label class="field">Ville<input id="s-city" maxlength="80" value="${esc(r?.city || "")}"></label>
        <button class="btn primary">Enregistrer</button>
      </form>
      <div class="card stack"><h3>Un autre établissement ?</h3><p class="hint" style="margin:0">Crée un deuxième restaurant. Tu passeras de l'un à l'autre en haut du menu.</p><button class="btn ghost" id="s-new">Créer un restaurant</button></div>` : ""}
    </div>${msg}`;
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
}

/* ---------- Démarrage ---------- */
async function start() {
  if (state.recovery) return renderAuth("newpass");
  if (!state.session) return renderAuth("login");
  try { await loadMemberships(); }
  catch (e) { $app.innerHTML = `<div class="onboard"><div class="card stack"><h2>Oups</h2><p class="error">${esc(frError(e))}</p><button class="btn primary" onclick="location.reload()">Réessayer</button></div></div>`; return; }
  if (!state.memberships.length) return renderOnboard();
  renderShell();
}

window.addEventListener("hashchange", () => { if (state.session && me()) renderShell(); });

let lastUser = undefined;
sb.auth.onAuthStateChange((event, session) => {
  state.session = session;
  if (event === "PASSWORD_RECOVERY") { state.recovery = true; return renderAuth("newpass"); }
  const uid = session?.user?.id || null;
  if (uid === lastUser && event !== "SIGNED_IN") return;
  if (uid === lastUser && event === "SIGNED_IN" && me()) return;
  lastUser = uid;
  setTimeout(start, 0);
});
})();
