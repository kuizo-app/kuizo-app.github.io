/* =============================================================
   KUIZO — Page de présentation : le passe jouable, la journée, la carte
   ============================================================= */
window.KUIZO_VITRINE = ({ root, logo, plans, prix, legal, ia }) => {
const eur = (n) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const nb = (n, d = 1) => n.toLocaleString("fr-FR", { maximumFractionDigits: d });
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const tick = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const brand = `<span class="logo-mark">${logo}</span><span class="wordmark">kuizo</span>`;
const soon = ia ? "" : ` <span class="v-soon">Bientôt</span>`;

/* ---------- La démo : un matin à La Tonnelle ---------- */
const DISH = {
  veloute: { name: "Velouté de courgettes", use: 2 },
  panna: { name: "Panna cotta au basilic", use: 1.5 },
  risotto: { name: "Risotto aux Saint-Jacques", use: 0.5 }
};
const TEAM = {
  tom: { name: "Tom", txt: "24 h prévues sur 35 h", ok: true, end: 29.5 },
  ines: { name: "Inès", txt: "35 h prévues sur 35 h", ok: true, end: 40.5, over: true },
  paul: { name: "Paul", txt: "Indisponible le samedi", ok: false }
};
const PRICES = { creme: 4.35, farine: 0.92, beurre: 9.8 }, MINI = 80;
const g = { cur: "creme", done: {}, dish: null, q: { creme: 4, farine: 20, beurre: 2 }, price: 24, who: null, t0: 0, t1: 0 };
const JOBS = [
  { id: "creme", when: "9 h 02", title: "Crème liquide", text: "2 L périment demain", ok: () => `${DISH[g.dish].name} au menu` },
  { id: "daurade", when: "9 h 10", title: "Daurade", text: "Le prix d'achat a grimpé", ok: () => `Vendue ${eur(g.price)}` },
  { id: "metro", when: "9 h 25", title: "Commande Metro", text: "À envoyer avant 14 h", ok: () => `${eur(orderSum())} envoyés` },
  { id: "samedi", when: "9 h 40", title: "Samedi soir", text: "Léa cherche un remplaçant", ok: () => `${TEAM[g.who].name} prend le service` }
];
const orderSum = () => Object.keys(PRICES).reduce((t, k) => t + PRICES[k] * g.q[k], 0);
const cremeLeft = () => (g.done.creme ? 2 - DISH[g.dish].use : 2);
const COST = 180 / 1000 * 26 + 0.30 + 0.74;
const ratio = () => COST / (g.price / 1.1) * 100;
const left = () => JOBS.filter((j) => !g.done[j.id]).length;

const benches = {
  creme: () => `<h3>Quel plat du jour pour sauver la crème ?</h3>
    <p>Kuizo a trouvé trois de tes plats qui en utilisent.</p>
    <div class="v-opts">${Object.entries(DISH).map(([id, d]) => {
      const rest = 2 - d.use;
      return `<button type="button" data-dish="${id}"><b>${d.name}</b><span class="${rest ? "" : "good"}">${rest ? `${nb(rest)} L resteraient, soit ${eur(rest * PRICES.creme)} à risque` : "Utilise les 2 L"}</span></button>`;
    }).join("")}</div>`,
  daurade: () => `<h3>Ta daurade te coûte ${eur(COST)} l'assiette</h3>
    <p>Le kilo est passé de 18 € à 26 €. Ajuste ton prix de vente pour repasser sous ton objectif de 25 %.</p>
    <div class="v-price"><output id="v-out"></output><span id="v-ratio"></span></div>
    <input type="range" id="v-range" min="20" max="32" step="0.5" value="${g.price}" aria-label="Prix de vente de la daurade">
    <div class="v-gauge" aria-hidden="true"><i id="v-bar"></i><em></em></div>
    <button type="button" class="btn primary" id="v-save">Garder ce prix</button>`,
  metro: () => `<h3>La commande est déjà prête</h3>
    <p>${g.done.creme ? `La crème part dans ton ${DISH[g.dish].name.toLowerCase()} : Kuizo l'a ajoutée.` : "Kuizo a pris tout ce qui passe sous le seuil."} Corrige les quantités si tu veux.</p>
    <ul class="v-lines">${[["creme", "Crème liquide", "L"], ["farine", "Farine T55", "kg"], ["beurre", "Beurre doux", "kg"]].map(([k, n, u]) => `<li><span>${n}</span>
      <span class="v-step"><button type="button" data-k="${k}" data-d="-1" aria-label="Moins de ${n}">−</button><b id="v-q-${k}">${g.q[k]} ${u}</b><button type="button" data-k="${k}" data-d="1" aria-label="Plus de ${n}">+</button></span><span class="v-num" id="v-s-${k}"></span></li>`).join("")}</ul>
    <div class="v-sum"><span id="v-mini"></span><b id="v-tot"></b></div>
    <button type="button" class="btn primary" id="v-send">Envoyer à Metro</button>`,
  samedi: () => `<h3>Qui remplace Léa samedi soir ?</h3>
    <p>De 18 h à 23 h 30. Kuizo connaît les contrats et les indisponibilités.</p>
    <div class="v-opts">${Object.entries(TEAM).map(([id, p]) => `<button type="button" data-who="${id}" ${p.ok ? "" : "disabled"}><b>${p.name}</b><span class="${p.ok && !p.over ? "good" : ""}">${p.txt}${p.over ? ", dépasserait de 5 h 30" : ""}</span></button>`).join("")}</div>`
};

function drawTickets() {
  const box = root.querySelector("#v-tickets");
  box.innerHTML = JOBS.map((j) => `<li class="${g.done[j.id] ? "done" : ""} ${g.cur === j.id ? "on" : ""}"><button type="button" class="ticket" data-job="${j.id}" ${g.cur === j.id ? 'aria-current="true"' : ""}>
    <span class="t-when">${j.when}</span><b>${j.title}</b><span class="t-txt">${g.done[j.id] ? j.ok() : j.text}</span>${g.done[j.id] ? `<span class="t-ok">${tick}Fait</span>` : ""}</button></li>`).join("");
  box.querySelectorAll("[data-job]").forEach((b) => b.addEventListener("click", () => { if (g.done[b.dataset.job]) return; begin(); g.cur = b.dataset.job; draw(); }));
}
const begin = () => { root.querySelector("#essayer").classList.add("played"); if (!g.t0) g.t0 = Date.now(); };
function finish(id) {
  begin(); g.done[id] = true;
  const next = JOBS.find((j) => !g.done[j.id]);
  g.cur = next ? next.id : "fin";
  if (!next) g.t1 = Date.now();
  draw(true);
}
function draw(moved) {
  drawTickets();
  const b = root.querySelector("#v-bench"), n = left();
  root.querySelector("#v-left").textContent = n === 4 ? "Vendredi, 9 h. Quatre tickets t'attendent." : n > 1 ? `Encore ${n} tickets.` : n === 1 ? "Plus qu'un ticket." : "Le passe est vide.";
  drawStock();
  if (g.cur === "fin") {
    const s = Math.max(1, Math.round((g.t1 - g.t0) / 1000));
    const t = s < 60 ? `${s} seconde${s > 1 ? "s" : ""}` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`;
    b.innerHTML = `<h3 class="v-fin">Matinée réglée en ${t}.</h3><p>Le plat du jour est choisi, la daurade est rentable, la commande est partie et samedi soir est complet. Tu peux passer en cuisine.</p>
      <div class="v-btns"><a class="btn primary" href="#inscription">Faire pareil avec mon resto</a><button type="button" class="btn ghost" id="v-again">Rejouer</button></div>`;
    b.querySelector("#v-again").addEventListener("click", () => { Object.assign(g, { cur: "creme", done: {}, dish: null, q: { creme: 4, farine: 20, beurre: 2 }, price: 24, who: null, t0: 0, t1: 0 }); draw(true); });
  } else {
    b.innerHTML = benches[g.cur]();
    wire(b);
  }
  if (moved) {
    b.tabIndex = -1; b.focus({ preventScroll: true });
    const ul = root.querySelector("#v-tickets"), on = ul.querySelector(".on");
    if (on) ul.scrollTo({ left: on.offsetLeft - 20, behavior: calm ? "auto" : "smooth" });
  }
}
function wire(b) {
  b.querySelectorAll("[data-dish]").forEach((x) => x.addEventListener("click", () => { g.dish = x.dataset.dish; g.q.creme = 4 + Math.round(DISH[g.dish].use); finish("creme"); }));
  b.querySelectorAll("[data-who]").forEach((x) => x.addEventListener("click", () => { g.who = x.dataset.who; finish("samedi"); }));
  const r = b.querySelector("#v-range");
  if (r) {
    const up = () => {
      g.price = Number(r.value); const p = ratio(), good = p <= 25;
      b.querySelector("#v-out").textContent = eur(g.price);
      const t = b.querySelector("#v-ratio"); t.textContent = `Coût matière ${nb(p)} %`; t.className = good ? "good" : "bad";
      const bar = b.querySelector("#v-bar"); bar.style.width = Math.min(100, p / 40 * 100) + "%"; bar.className = good ? "good" : "bad";
      const s = b.querySelector("#v-save"); s.disabled = !good; s.textContent = good ? "Garder ce prix" : "Encore au-dessus de 25 %";
    };
    r.addEventListener("input", () => { begin(); up(); }); up();
    b.querySelector("#v-save").addEventListener("click", () => finish("daurade"));
  }
  if (b.querySelector("#v-send")) {
    const units = { creme: "L", farine: "kg", beurre: "kg" };
    const up = () => {
      for (const k in PRICES) { b.querySelector("#v-q-" + k).textContent = `${g.q[k]} ${units[k]}`; b.querySelector("#v-s-" + k).textContent = eur(g.q[k] * PRICES[k]); }
      const t = orderSum(), miss = MINI - t;
      b.querySelector("#v-tot").textContent = eur(t);
      const m = b.querySelector("#v-mini"); m.textContent = miss > 0 ? `Il manque ${eur(miss)} pour le minimum de commande` : `Minimum de ${MINI} € atteint`; m.className = miss > 0 ? "bad" : "good";
      b.querySelector("#v-send").disabled = miss > 0;
    };
    b.querySelectorAll("[data-k]").forEach((x) => x.addEventListener("click", () => { begin(); const k = x.dataset.k; g.q[k] = Math.max(0, Math.min(60, g.q[k] + Number(x.dataset.d) * (k === "farine" ? 5 : 1))); up(); }));
    b.querySelector("#v-send").addEventListener("click", () => finish("metro"));
    up();
  }
}
let lastStock = {};
function drawStock() {
  const c = cremeLeft(), sent = g.done.metro;
  const rows = [
    ["Crème liquide", `${nb(c)} L`, c ? (g.done.creme ? ["À surveiller", "warn"] : ["Périme demain", "warn"]) : ["Utilisée", "ok"], sent && g.q.creme ? `+ ${g.q.creme} L` : ""],
    ["Farine T55", "1,5 kg", sent && g.q.farine ? ["Commandée", "ok"] : ["Sous le seuil", "bad"], sent && g.q.farine ? `+ ${g.q.farine} kg` : ""],
    ["Beurre doux", "1 kg", sent && g.q.beurre ? ["Commandé", "ok"] : ["Sous le seuil", "bad"], sent && g.q.beurre ? `+ ${g.q.beurre} kg` : ""],
    ["Daurade", "4 kg", g.done.daurade ? ["Prix ajusté", "ok"] : ["En hausse", "warn"], ""],
    ["Samedi soir", g.done.samedi ? "3 sur 3" : "2 sur 3", g.done.samedi ? ["Complet", "ok"] : ["Il manque 1", "bad"], ""]
  ];
  root.querySelector("#v-stock").innerHTML = rows.map(([n, q, [s, cl], add]) => {
    const key = q + s + add, hit = lastStock[n] && lastStock[n] !== key; lastStock[n] = key;
    return `<li class="${hit ? "hit" : ""}"><span>${n}</span><span class="v-q">${q}${add ? ` <b>${add}</b>` : ""}</span><span class="tag ${cl}">${s}</span></li>`;
  }).join("");
}

/* ---------- La journée : l'heure avance avec le défilement ---------- */
const row = (at, a, b, cls = "") => `<li data-at="${at}" class="${cls}"><span>${a}</span><b>${b}</b></li>`;
const DAY = [
  { t: 450, title: "La livraison arrive", soon: true, text: "Prends la facture en photo. Kuizo lit chaque ligne, range les produits dans le stock et met tes prix d'achat à jour. Tu vérifies, tu valides.",
    v: `<div class="d-bill"><p>Metro<small>Facture F-2291</small></p><ul>${row(.15, "CREME LIQ 35% 1L", "x 6")}${row(.3, "FARINE T55 SAC 5KG", "x 4")}${row(.45, "BEURRE DOUX 1KG", "x 2")}</ul></div>
      <ul class="d-list">${row(.25, "Crème liquide 35 %", "+ 6 L")}${row(.4, "Farine T55", "+ 20 kg")}${row(.55, "Beurre doux", "+ 2 kg")}</ul>` },
  { t: 600, title: "Le chef choisit le plat du jour", text: "Kuizo regarde ce qui périme et ressort tes plats qui l'utilisent, avec le coût de l'assiette. Le plat choisi s'affiche chez toute l'équipe.",
    v: `<div class="d-dish"><small>Plat du jour, midi</small><strong>Tarte fine tomates et Saint-Marcellin</strong></div>
      <ul class="d-list">${row(.2, "Le Saint-Marcellin périme dans", "2 jours")}${row(.35, "Coût de l'assiette", "1,92 €")}${row(.5, "Prix de vente", "12,00 €")}${row(.6, "Coût matière", "17,6 %", "good")}</ul>` },
  { t: 705, title: "L'équipe pointe en arrivant", text: "Un bouton sur le téléphone de chacun. Tu vois qui est là, qui est en retard, et les heures se comptent toutes seules jusqu'à l'export pour la paie.",
    v: `<ul class="d-team">${[["Sam", "Cuisinier", "Là depuis 9 h 58", .1], ["Léa", "Serveuse", "Là depuis 10 h 56", .28], ["Paul", "Plongeur", "Là depuis 11 h 40", .46]].map(([n, p, s, at]) => `<li data-at="${at}"><i>${n[0]}</i><span><b>${n}</b><small>${p}</small></span><em>${s}</em></li>`).join("")}</ul>` },
  { t: 920, title: "La commande est déjà remplie", text: "Tout ce qui passe sous ton seuil est regroupé par fournisseur, avec l'heure limite et le minimum. Tu envoies par WhatsApp, SMS ou e-mail.",
    v: `<div class="d-chat"><p data-at=".1">Bonjour Karim, pour La Tonnelle, livraison demain.</p><p data-at=".25">Farine T55, 20 kg<br>Crème liquide 35 %, 6 L<br>Beurre doux, 2 kg</p><p data-at=".4">Merci, bon après-midi !</p><p data-at=".6" class="in">Bien reçu, à demain</p></div>` },
  { t: 1390, title: "Tu fermes avec les vrais chiffres", text: "Dépenses, coût matière, heures, valeur du stock : tout est à jour. En fin de mois, le dossier du comptable se télécharge en PDF ou en Excel.",
    v: `<ul class="d-fig">${[["Dépenses du mois", "4 812 €", .1], ["Coût matière moyen", "23,4 %", .25], ["Heures de la semaine", "142 h", .4], ["Valeur du stock", "1 936 €", .55]].map(([a, b, at]) => `<li data-at="${at}"><span>${a}</span><strong>${b}</strong></li>`).join("")}</ul>` }
];
const clock = (m) => `${Math.floor(m / 60)} h ${String(Math.round(m) % 60).padStart(2, "0")}`;

/* ---------- Questions ---------- */
const FAQ = [
  ["L'essai est vraiment gratuit ?", "Oui. 14 jours avec toutes les fonctions disponibles, sans carte bancaire. À la fin, tu choisis une formule ou tu arrêtes : rien n'est prélevé tout seul."],
  ["Il faut installer quelque chose ?", "Non. Kuizo marche dans le navigateur, sur téléphone, tablette et ordinateur."],
  ["Toute mon équipe peut l'utiliser ?", "Oui. Le prix est par restaurant, quel que soit le nombre de personnes. Chacun a son compte et ne voit que ce qui le concerne."],
  ["Et si j'ai plusieurs restaurants ?", "Tu crées un restaurant par établissement et tu passes de l'un à l'autre en un clic. Chaque restaurant a sa formule."],
  ["Mes données sont protégées ?", "Chaque restaurant ne voit que ses propres données, et elles ne sont jamais revendues. Tu peux demander une copie ou la suppression quand tu veux."],
  ["Je peux arrêter quand je veux ?", "Oui, sans engagement. Tu arrêtes depuis les réglages, et Kuizo reste ouvert jusqu'à la fin de la période payée."]
];
const dish = (id, name, desc) => `<li><div><h3>${name}</h3><i aria-hidden="true"></i><strong data-plan="${id}"></strong></div><p>${desc}</p></li>`;

root.innerHTML = `<div class="v">
  <header class="v-nav"><a class="brand" href="#">${brand}</a>
    <nav aria-label="Sections"><a href="#essayer">Essayer</a><a href="#journee">Une journée</a><a href="#tarifs">Tarifs</a><a href="#questions">Questions</a></nav>
    <div class="v-nav-r"><a class="v-log" href="#connexion">Se connecter</a><a class="btn primary" href="#inscription">Essai gratuit</a></div></header>

  <section class="v-hero">
    <h1>Le resto, sans la&nbsp;paperasse.</h1>
    <div><p>Stock, commandes, coût des plats, planning et pointage. Une seule appli pour toute l'équipe.</p>
      <div class="v-btns"><a class="btn primary" href="#inscription">Essayer 14 jours gratuits</a><span>Sans carte bancaire</span></div></div>
  </section>

  <section class="v-pass" id="essayer" aria-label="Démo jouable de Kuizo">
    <div class="v-in"><div class="v-pass-h"><h2 id="v-left" aria-live="polite"></h2><p>Vas-y, touche à tout. C'est une démo avec un faux restaurant.</p></div></div>
    <div class="rail"><ul class="tickets" id="v-tickets"></ul></div>
    <div class="v-in v-counter"><div class="v-bench" id="v-bench"></div>
      <div class="v-live"><h3>La Tonnelle, en direct</h3><ul id="v-stock"></ul></div></div>
  </section>

  <section class="v-day" id="journee">
    <div class="v-in"><h2>Une journée avec Kuizo</h2></div>
    <div class="v-in v-day-g">
      <div class="v-stage"><div class="v-stick"><time id="v-clock">${clock(DAY[0].t)}</time><div class="v-scenes">${DAY.map((d, i) => `<div class="scene ${i ? "" : "on"}" data-s="${i}" aria-hidden="true">${d.v}</div>`).join("")}</div></div></div>
      <ol class="v-steps">${DAY.map((d, i) => `<li data-i="${i}"><time>${clock(d.t)}</time><h3>${d.title}${d.soon ? soon : ""}</h3><p>${d.text}</p><div class="scene all">${d.v}</div></li>`).join("")}</ol>
    </div>
  </section>

  <section class="v-roles"><div class="v-in">
    <h2>Chacun voit ce qui le concerne, rien de plus.</h2>
    <dl><div><dt>Le patron</dt><dd>Tout le restaurant : les chiffres du mois, les congés à valider, les exports pour la paie et le comptable.</dd></div>
    <div><dt>La cuisine</dt><dd>Le stock, les commandes, le menu et le coût des plats, le plat du jour et son planning.</dd></div>
    <div><dt>La salle</dt><dd>Son planning, ses congés, le pointage, le plat du jour et l'inventaire du bar.</dd></div></dl>
  </div></section>

  <section class="v-menu" id="tarifs"><div class="v-card">
    <h2>La carte</h2>
    <div class="v-per" role="group" aria-label="Paiement"><button type="button" data-per="mois" aria-pressed="true">Au mois</button><button type="button" data-per="an" aria-pressed="false">À l'année, 2 mois offerts</button></div>
    <ul>${dish("essentiel", plans.essentiel.name, "Stock et dates de péremption, scan des codes-barres, commandes aux fournisseurs, coût des plats, carte en ligne avec QR code, inventaire, planning, pointage, exports.")}
    ${dish("pro", plans.pro.name + soon, "Tout Essentiel, avec l'IA qui lit tes factures en photo et invente des plats du jour avec ce qui te reste.")}</ul>
    <p class="v-foot">Prix par restaurant, toute l'équipe comprise. Sans engagement.<br>TVA non applicable, art. 293 B du CGI.</p>
    <a class="btn primary" href="#inscription">Commencer l'essai de 14 jours</a>
  </div></section>

  <section class="v-faq" id="questions"><div class="v-in"><h2>Tu te demandes sûrement</h2><div>${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div></section>

  <section class="v-end"><div class="v-in"><h2>Demain matin, ton passe est vide.</h2><a class="btn primary" href="#inscription">Créer mon restaurant</a></div></section>
  <footer class="v-bot"><span class="brand">${brand}</span><span class="legal-links">${legal}</span><a href="#connexion">Se connecter</a></footer>
</div>`;

draw();
setTimeout(() => root.querySelector("#essayer")?.classList.add("played"), 1400);

let per = "mois";
const setPer = () => {
  root.querySelectorAll("[data-plan]").forEach((x) => { x.innerHTML = `${prix(plans[x.dataset.plan][per])}<small> ${per === "an" ? "par an" : "par mois"}</small>`; });
  root.querySelectorAll("[data-per]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.per === per));
};
root.querySelectorAll("[data-per]").forEach((b) => b.addEventListener("click", () => { per = b.dataset.per; setPer(); }));
setPer();

/* Défilement : l'horloge et la scène suivent la lecture */
const steps = [...root.querySelectorAll(".v-steps>li")], scenes = [...root.querySelectorAll(".v-stage .scene")], time = root.querySelector("#v-clock");
let raf = 0;
function onScroll() {
  raf = 0;
  if (!steps[0].isConnected) { removeEventListener("scroll", ask); removeEventListener("resize", ask); return; }
  const mid = innerHeight * 0.55;
  let i = 0, p = 0;
  steps.forEach((s, k) => { const r = s.getBoundingClientRect(); if (r.top <= mid) { i = k; p = Math.min(1, (mid - r.top) / r.height); } });
  const cur = DAY[i].t, nx = DAY[i + 1]?.t ?? cur, k = Math.max(0, (p - 0.75) / 0.25);
  time.textContent = clock(cur + (nx - cur) * (calm ? 0 : k * k));
  scenes.forEach((s, n) => {
    s.classList.toggle("on", n === i);
    if (n === i) s.querySelectorAll("[data-at]").forEach((x) => x.classList.toggle("in-view", calm || p >= Number(x.dataset.at)));
  });
}
const ask = () => { if (!raf) raf = requestAnimationFrame(onScroll); };
addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); onScroll();
};
