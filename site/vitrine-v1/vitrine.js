/* SCRAP — la vitrine (ordinateur et tablette).
 *
 * Une page qui raconte l'app en la faisant essayer. Chaque section reprend une
 * mécanique de SCRAP — capturer, numéroter, coller, déchirer, collectionner,
 * sortir — et la rend jouable à la souris ou au doigt.
 *
 * Outils : GSAP (ScrollTrigger, Draggable, Inertia, SplitText, Flip, DrawSVG,
 * ScrambleText, CustomEase) et Lenis pour le défilement doux. Tout est dans
 * site/vendor/, rien ne dépend d'un service extérieur.
 */
"use strict";

gsap.registerPlugin(ScrollTrigger, Draggable, InertiaPlugin, SplitText, Flip, DrawSVGPlugin, ScrambleTextPlugin, CustomEase);
CustomEase.create("papier", "M0,0 C0.18,0.82 0.24,1 1,1");
CustomEase.create("claque", "M0,0 C0.12,0 0.2,1.12 0.42,1.04 0.6,0.98 0.76,1 1,1");

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const hasard = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pad3 = (n) => String(n).padStart(3, "0");
const REDUIT = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TACTILE = matchMedia("(pointer: coarse)").matches;
const IMG = (k) => `../assets/affiches/${k}.jpg`;
const ETOILE = "M12 0c.6 6.6 4.8 11 11.4 12-6.6 1-10.8 5.4-11.4 12-.6-6.6-4.8-11-11.4-12C7.2 11 11.4 6.6 12 0z";

/* ═════════ Données (les mêmes que le compte démo d'Inès) */
const RATIO = { alta: .7549, different: .7063, white: .7077, presence: .707, habitat: .8141, seb: .7077, sanbimu: .7503, ozkan: .707, skeleton: .5924, flea: .7533, sonda: .7588, scrt: .7999, fiasco: .7503, rose: .7503, viudas: .7503, maldeojo: .8306, organik: .7962, rexclub: .8, goodroom: .6468, anthem: .7656, juicy: .8, spirito: .8, citylimits: .7087, osaka: .8588, chindi: .58, mexico: .7487, loquita: .7003, cuba: .707, colectivo: .7077, icesea: .7321, kalayaan: .8, saturday: .8, back2base: .8, timetable: .8, bday: .5627 };
const TOUTES = Object.keys(RATIO);
const SCRAPS = {
  skeleton: ["Danse macabre", "Place des Fêtes", 2, 1], alta: ["Alta Fidelidad", "Rue de Belleville", 3, 1], maldeojo: ["Mal de Ojo", "Rue Ramponeau", 4, 1],
  colectivo: ["Colectivo Mierda", "Rue Rébeval", 6, 1], rose: ["Rose Frequency", "Rue des Couronnes", 8, 0], cuba: ["Cuba — projection", "Rue du Jourdain", 9, 0],
  juicy: ["Juicy — Summer Art Show", "Rue Dénoyez", 14, 0], ozkan: ["Emre-Audrey Ozkan", "Rue de Ménilmontant", 17, 1], seb: ["Seb Radix — Rank-O", "Rue Ramponeau", 19, 1],
  rexclub: ["Rex Club", "Bd Poissonnière", 23, 0], viudas: ["Viudas Negras", "Bd de Belleville", 27, 1], flea: ["Late Edition Flea Market", "Parc de Belleville", 33, 0],
  mexico: ["Mexico Energy", "Rue de Ménilmontant", 37, 0], fiasco: ["Club Fiasco", "Rue Dénoyez", 41, 0], osaka: ["Osaka Fashion Issue", "Rue Julien-Lacroix", 48, 0],
  white: ["White Space Is Not Empty Space", "Rue du Jourdain", 52, 0], habitat: ["Habitat 67", "Rue des Pyrénées", 58, 0], sonda: ["Sonda at Sonder", "Rue Julien-Lacroix", 64, 0],
  sanbimu: ["Sanbimu — Still Life", "Canal Saint-Martin", 71, 0], presence: ["Presence — Emmerson", "Rue de Belleville", 88, 0], different: ["Different Form", "Rue des Couronnes", 89, 0],
  scrt: ["SCRT Summer Party", "Rue Oberkampf", 112, 0], spirito: ["Spirito", "Rue de Belleville", 129, 0],
};
const palier = (n) => (n <= 5 ? "Mythique" : n <= 20 ? "Rare" : n <= 60 ? "Peu vue" : "Commune");
const COLLECTIONS = [
  { id: "concerts", nom: "Concerts", total: 8, ids: ["alta", "seb", "fiasco", "rose", "viudas", "sonda", "scrt"], zone: "Belleville" },
  { id: "expos", nom: "Expos et culture", total: 9, ids: ["white", "presence", "habitat", "sanbimu", "ozkan", "skeleton", "different", "juicy"] },
  { id: "marches", nom: "Marchés et food", total: 6, ids: ["flea"] },
  { id: "messages", nom: "Messages politiques", total: 10, ids: ["colectivo"] },
  { id: "street", nom: "Street art et graff", total: 12, ids: ["maldeojo", "mexico"] },
  { id: "theatre", nom: "Théâtre et danse", total: 7, ids: [] },
  { id: "cinema", nom: "Cinéma et ciné-clubs", total: 8, ids: ["cuba"] },
  { id: "fetes", nom: "Soirées et fêtes", total: 9, ids: ["rexclub"] },
  { id: "sport", nom: "Sport et assos", total: 6, ids: [] },
  { id: "vintage", nom: "Brocantes et vintage", total: 5, ids: [] },
  { id: "typo", nom: "Typo et graphisme", total: 8, ids: ["osaka"] },
  { id: "disparues", nom: "Affiches disparues", total: 4, ids: [] },
];

/* ═════════ Défilement doux */
let lenis = null;
if (!REDUIT) {
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
const allerA = (cible) => {
  const el = typeof cible === "string" ? $(cible) : cible;
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else el.scrollIntoView({ behavior: "smooth" });
};
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a) { e.preventDefault(); allerA(a.getAttribute("href") === "#haut" ? document.body : a.getAttribute("href")); }
});

/* ═════════ Curseur */
const curseur = $(".curseur"), etiq = $(".curseur-etiquette");
if (!TACTILE) {
  const xTo = gsap.quickTo(curseur, "x", { duration: 0.22, ease: "power3" });
  const yTo = gsap.quickTo(curseur, "y", { duration: 0.22, ease: "power3" });
  addEventListener("pointermove", (e) => { xTo(e.clientX); yTo(e.clientY); });
  document.addEventListener("pointerover", (e) => {
    const t = e.target.closest("[data-curseur]");
    const txt = t ? t.dataset.curseur : "";
    if (txt) etiq.textContent = txt;
    curseur.classList.toggle("label", !!txt);
    curseur.classList.toggle("sombre", !!e.target.closest(".s-vivantes, .pack-corps"));
  });
  addEventListener("pointerdown", () => curseur.classList.add("appui"));
  addEventListener("pointerup", () => curseur.classList.remove("appui"));
}

/* ═════════ Étoiles (fin de collection, affiche vivante) */
function pluieEtoiles(parent, n = 24, couleur = "#111", portee = 260) {
  const r = parent.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.classList.add("etoile");
    s.innerHTML = `<path d="${ETOILE}" fill="${i % 5 === 0 ? "#FF0000" : couleur}"/>`;
    parent.appendChild(s);
    const a = Math.random() * Math.PI * 2, d = hasard(60, portee), t = hasard(6, 18);
    gsap.set(s, { left: r.width / 2 - 7, top: r.height / 2 - 7, width: t, height: t, scale: 0 });
    gsap.timeline({ onComplete: () => s.remove() })
      .to(s, { x: Math.cos(a) * d, y: Math.sin(a) * d - 40, scale: 1, rotation: hasard(-270, 270), duration: hasard(0.7, 1.2), ease: "expo.out" })
      .to(s, { opacity: 0, y: "+=60", duration: 0.6, ease: "power1.in" }, "-=0.35");
  }
}

/* ═════════ Coupe d'un papier (la même que dans l'app) */
function coupe(a, b) {
  const d = [b[0] - a[0], b[1] - a[1]];
  if (Math.hypot(d[0], d[1]) < 0.15) return null;
  const ts = [];
  const essai = (t) => { const p = [a[0] + t * d[0], a[1] + t * d[1]]; if (p[0] >= -1e-6 && p[0] <= 1 + 1e-6 && p[1] >= -1e-6 && p[1] <= 1 + 1e-6) ts.push([t, [clamp(p[0], 0, 1), clamp(p[1], 0, 1)]]); };
  if (d[0]) { essai(-a[0] / d[0]); essai((1 - a[0]) / d[0]); }
  if (d[1]) { essai(-a[1] / d[1]); essai((1 - a[1]) / d[1]); }
  if (ts.length < 2) return null;
  ts.sort((x, y) => x[0] - y[0]);
  const p1 = ts[0][1], p2 = ts[ts.length - 1][1];
  if (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) < 0.2) return null;
  const per = ([x, y]) => (y <= 1e-6 ? x : x >= 1 - 1e-6 ? 1 + y : y >= 1 - 1e-6 ? 2 + (1 - x) : 3 + (1 - y));
  const coins = [[[0, 0], 0], [[1, 0], 1], [[1, 1], 2], [[0, 1], 3]];
  const arc = (s1, s2) => coins.filter(([, s]) => (s1 < s2 ? s > s1 && s < s2 : s > s1 || s < s2)).sort(([, x], [, y]) => ((x - s1 + 4) % 4) - ((y - s1 + 4) % 4)).map(([p]) => p);
  const n = 11, nx = -(p1[1] - p2[1]), ny = p1[0] - p2[0], L = Math.hypot(nx, ny) || 1;
  const dents = [];
  for (let i = 1; i < n; i++) {
    const t = i / n, amp = (i % 2 ? 1 : -1) * hasard(0.012, 0.035);
    dents.push([clamp(p2[0] + (p1[0] - p2[0]) * t + (nx / L) * amp, 0, 1), clamp(p2[1] + (p1[1] - p2[1]) * t + (ny / L) * amp, 0, 1)]);
  }
  const s1 = per(p1), s2 = per(p2);
  const A = [p1, ...arc(s1, s2), p2, ...dents];
  const B = [p2, ...arc(s2, s1), p1, ...dents.slice().reverse()];
  const aire = (pts) => Math.abs(pts.reduce((s, [x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return s + x * y2 - x2 * y; }, 0)) / 2;
  return aire(A) >= aire(B) ? { garde: A, arrache: B } : { garde: B, arrache: A };
}
const poly = (pts) => `polygon(${pts.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(",")})`;

/* ═════════════════════════════════════════════════════════════════
   00 — L'OUVERTURE : on charge les affiches, puis la feuille se déchire
   ═════════════════════════════════════════════════════════════════ */
function ouverture() {
  return new Promise((fini) => {
    const contenu = `<span class="logo" style="font-size:30px">SCRAP<i></i></span>
      <span class="intro-compteur">000</span>
      <span class="intro-ligne"><i></i></span>
      <span class="meta intro-etat">Les affiches arrivent — 0 / ${TOUTES.length}</span>`;
    $$(".intro-contenu").forEach((c) => { c.innerHTML = contenu; });
    const compteurs = $$(".intro-compteur"), lignes = $$(".intro-ligne i"), etats = $$(".intro-etat");
    const suivi = { n: 0 };
    let charges = 0;
    const majAffichage = () => {
      const v = Math.round(suivi.n);
      compteurs.forEach((c) => { c.textContent = pad3(v); });
      etats.forEach((c) => { c.textContent = `Les affiches arrivent — ${v} / ${TOUTES.length}`; });
      gsap.set(lignes, { scaleX: v / TOUTES.length });
    };
    const avancer = () => gsap.to(suivi, { n: charges, duration: 0.5, ease: "power2.out", onUpdate: majAffichage, overwrite: true });
    const debut = performance.now();
    TOUTES.forEach((k) => {
      const im = new Image();
      im.onload = im.onerror = () => { charges++; avancer(); if (charges === TOUTES.length) dechirer(); };
      im.src = IMG(k);
    });
    setTimeout(() => { if (charges < TOUTES.length) { charges = TOUTES.length; avancer(); dechirer(); } }, 7000);

    let dechiree = false;
    function dechirer() {
      if (dechiree) return; dechiree = true;
      const attente = Math.max(0, 1500 - (performance.now() - debut));
      setTimeout(() => {
        // la ligne de déchirure, en dents de scie, en travers de la page
        const pts = [];
        const n = 26;
        for (let i = 0; i <= n; i++) pts.push([(i / n) * 100, 50 + Math.sin(i * 1.7) * 2.2 + hasard(-2.6, 2.6)]);
        const haut = `polygon(0% 0%, 100% 0%, ${pts.slice().reverse().map(([x, y]) => `${x}% ${y}%`).join(",")})`;
        const bas = `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(",")}, 100% 100%, 0% 100%)`;
        gsap.set(".intro-haut", { clipPath: haut });
        gsap.set(".intro-bas", { clipPath: bas });
        const tl = gsap.timeline({ onComplete: () => { $("#intro").remove(); fini(); } });
        tl.to(".intro-feuille", { x: () => hasard(-5, 5), duration: 0.05, repeat: 5, yoyo: true, ease: "none" })
          .to(".intro-haut", { yPercent: -108, rotation: -4, transformOrigin: "100% 100%", duration: 1.25, ease: "expo.inOut" }, "+=0.05")
          .to(".intro-bas", { yPercent: 108, rotation: 3, transformOrigin: "0% 0%", duration: 1.25, ease: "expo.inOut" }, "<0.04")
          .add(() => document.body.classList.remove("en-chargement"), "<0.4")
          .add(heroEntree, "<0.35");
      }, attente);
    }
  });
}

/* ═════════════════════════════════════════════════════════════════
   01 — LE MUR D'AFFICHES (on peut les attraper)
   ═════════════════════════════════════════════════════════════════ */
const HERO = [
  // affiche, x %, y %, largeur vw, rotation, profondeur, scotch
  ["seb", 4, 9, 11, -6, 0.7, ["hg", "kraft"]],
  ["rose", 16, 56, 10, 4, 0.95, ["hd", "transparent"]],
  ["skeleton", 2.5, 50, 8, -3, 0.4, ["hg", "papier"]],
  ["viudas", 79, 7, 11.5, 5, 0.75, ["hd", "noir"]],
  ["flea", 89, 41, 9.5, -4, 0.5, ["hg", "kraft"]],
  ["fiasco", 71, 60, 11, 3, 0.9, ["hd", "rubalise"]],
  ["white", 31, 13, 7.5, 2, 0.3, ["hg", "transparent"]],
  ["sonda", 57, 72, 9, -5, 0.6, ["hd", "kraft"]],
  ["maldeojo", 23, 26, 7, 8, 0.25, ["hg", "noir"]],
  ["osaka", 64, 22, 7, -7, 0.35, ["hd", "papier"]],
  ["juicy", 42, 79, 7.5, 3, 0.45, ["hg", "kraft"]],
  ["scrt", 7, 80, 8.5, 6, 0.8, ["hd", "transparent"]],
  ["mexico", 86, 78, 9, -2, 0.6, ["hg", "rubalise"]],
  ["alta", 50, 13, 6, -3, 0.2, ["hd", "kraft"]],
  ["colectivo", 30, 66, 6.5, -6, 0.3, ["hg", "papier"]],
];
let heroPrete = false;
function heroConstruire() {
  const mur = $("#hero-mur");
  mur.innerHTML = HERO.map(([k, x, y, w, r, p, sc]) => `
    <div class="h-scrap" data-k="${k}" data-p="${p}" data-r="${r}" data-curseur="Attrape-moi" style="left:${x}%;top:${y}%;width:${w}vw;z-index:${Math.round(p * 10)}">
      <div class="h-par"><div class="feuille"><img src="${IMG(k)}" alt="" draggable="false"><i class="scotch ${sc[1]} ${sc[0]}"></i></div></div>
    </div>`).join("");
  const scraps = $$(".h-scrap", mur);
  gsap.set(scraps, { rotation: (i, el) => +el.dataset.r, y: () => -innerHeight * 1.3, opacity: 1 });
  gsap.set(".h-scrap .scotch", { scaleX: 0 });

  // le titre se casse en lettres
  gsap.set(".hero-centre", { yPercent: -50 });
  const split = new SplitText("#hero-titre .ligne", { type: "chars", charsClass: "lettre" });
  gsap.set(split.chars, { yPercent: 115, rotation: 6 });
  gsap.set("#hero-titre .carre", { scale: 0 });
  gsap.set("#hero-titre .ligne", { clipPath: "inset(0% 100% 0% 0%)" });
  gsap.set([".hero-sur", ".hero-texte", ".hero-bas"], { opacity: 0, y: 20 });

  // parallaxe à la souris : les scraps du fond bougent moins que ceux du devant
  if (!TACTILE) {
    const pars = scraps.map((s) => ({ p: +s.dataset.p, x: gsap.quickTo($(".h-par", s), "x", { duration: 0.9, ease: "power3" }), y: gsap.quickTo($(".h-par", s), "y", { duration: 0.9, ease: "power3" }) }));
    $(".s-hero").addEventListener("pointermove", (e) => {
      const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
      pars.forEach((o) => { o.x(-nx * 70 * o.p); o.y(-ny * 50 * o.p); });
    });
  }

  // on peut les attraper, les lancer
  let z = 50;
  scraps.forEach((s) => {
    const base = +s.dataset.r;
    const tourne = gsap.quickTo(s, "rotation", { duration: 0.4, ease: "power3" });
    Draggable.create(s, {
      type: "x,y", inertia: true, throwResistance: 2600, bounds: ".s-hero", edgeResistance: 0.65,
      onPress() { if (!heroPrete) return; s.style.zIndex = ++z; s.classList.add("attrape"); gsap.to(s, { scale: 1.06, duration: 0.25, ease: "power3" }); },
      onDrag() { const v = InertiaPlugin.getVelocity(s, "x"); tourne(base + clamp(v * 0.012, -18, 18)); },
      onThrowUpdate() { const v = InertiaPlugin.getVelocity(s, "x"); tourne(base + clamp(v * 0.012, -18, 18)); },
      onRelease() { gsap.to(s, { scale: 1, duration: 0.5, ease: "claque" }); },
      onThrowComplete() { s.classList.remove("attrape"); gsap.to(s, { rotation: base, duration: 0.9, ease: "elastic.out(1, .5)" }); },
    });
  });
  Draggable.get(scraps[0]) && scraps.forEach((s) => Draggable.get(s).disable());

  // quand on descend, le mur se disperse et le titre s'en va
  gsap.timeline({ scrollTrigger: { trigger: ".s-hero", start: "top top", end: "bottom top", scrub: 0.6 } })
    .to(".hero-centre", { yPercent: -95, scale: 0.92, opacity: 0, ease: "none" }, 0)
    .to($$(".h-scrap .feuille"), {
      x: (i) => { const [, x] = HERO[i]; return (x - 50) * 9 * HERO[i][5]; },
      yPercent: (i) => -140 * HERO[i][5], rotation: (i) => (HERO[i][1] > 50 ? 1 : -1) * 22 * HERO[i][5], ease: "none",
    }, 0);
  return split;
}
let SPLIT_HERO = null;
function heroEntree() {
  const scraps = $$(".h-scrap");
  const tl = gsap.timeline({ onComplete: () => { heroPrete = true; scraps.forEach((s) => Draggable.get(s).enable()); if (lenis) lenis.start(); } });
  tl.to(scraps, { y: 0, duration: 1.15, ease: "claque", stagger: { each: 0.045, from: "random" } }, 0)
    .to(".h-scrap .scotch", { scaleX: 1, duration: 0.35, ease: "back.out(2)", stagger: { each: 0.03, from: "random" } }, 0.7)
    .to("#hero-titre .ligne", { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "expo.inOut", stagger: 0.12, clearProps: "clipPath" }, 0.1)
    .to(SPLIT_HERO.chars, { yPercent: 0, rotation: 0, duration: 1.1, ease: "expo.out", stagger: 0.028 }, 0.45)
    .to("#hero-titre .carre", { scale: 1, duration: 0.6, ease: "back.out(3)" }, 0.95)
    .to([".hero-sur", ".hero-texte", ".hero-bas"], { opacity: 1, y: 0, duration: 0.8, ease: "expo.out", stagger: 0.08 }, 0.8);
}

/* ═════════════════════════════════════════════════════════════════
   02 — LE CONSTAT : les mots s'allument au défilement
   ═════════════════════════════════════════════════════════════════ */
function manifeste() {
  const melange = TOUTES.slice().sort(() => Math.random() - 0.5);
  const bande = (liste) => liste.concat(liste).map((k) => `<img src="${IMG(k)}" alt="" loading="lazy">`).join("");
  $("#bande-1").innerHTML = bande(melange.slice(0, 16));
  $("#bande-2").innerHTML = bande(melange.slice(16));
  gsap.fromTo("#bande-1", { xPercent: 0 }, { xPercent: -30, ease: "none", scrollTrigger: { trigger: ".s-manifeste", start: "top bottom", end: "bottom top", scrub: 0.5 } });
  gsap.fromTo("#bande-2", { xPercent: -30 }, { xPercent: 0, ease: "none", scrollTrigger: { trigger: ".s-manifeste", start: "top bottom", end: "bottom top", scrub: 0.5 } });
  const s = new SplitText("#manifeste-texte", { type: "words", wordsClass: "mot" });
  const derniers = s.words.slice(-5);
  gsap.to(s.words, { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: "#manifeste-texte", start: "top 80%", end: "bottom 45%", scrub: true } });
  gsap.to(derniers, { color: "#FF0000", stagger: 0.1, ease: "none", scrollTrigger: { trigger: "#manifeste-texte", start: "bottom 62%", end: "bottom 42%", scrub: true } });
}

/* ═════════════════════════════════════════════════════════════════
   03 — LA CAPTURE (épinglée) : repérer, cadrer, capturer, emporter
   Le cadre de détection suit les vrais coins de l'affiche (lus à l'écran à
   chaque image), comme le scan de l'app : il cherche, tremble, puis se pose.
   ═════════════════════════════════════════════════════════════════ */
function capture() {
  const scene = $("#capture-scene"), aff = $("#capture-affiche"), svg = $("#capture-detect");
  const zone = $(".detect-zone", svg), crochets = $(".detect-coins", svg), statut = $("#capture-statut");
  const coinsDom = $$(".coin", aff);
  const etapes = $$(".etape");
  let etapeCourante = -1;
  const marquer = (n) => { if (n === etapeCourante) return; etapeCourante = n; etapes.forEach((e, i) => e.classList.toggle("active", i === n)); };
  marquer(0);

  // l'affiche est un peu de biais sur le mur : un vrai quadrilatère à trouver
  const BIAIS = { rotation: -3, rotationY: 14, rotationX: 5, transformPerspective: 1100 };
  gsap.set([aff, "#mur-trace"], { xPercent: -50, yPercent: -50, ...BIAIS });
  gsap.set("#capture-resultat, #capture-statut", { xPercent: -50 });
  const mesurer = () => { gsap.set("#mur-trace", { height: aff.offsetHeight }); };
  mesurer();

  // ── le cadre de détection
  const det = { v: 0, d: 0, lock: 0 };
  const lache = [[-0.34, -0.22], [0.3, -0.3], [0.38, 0.24], [-0.26, 0.3]]; // départ, en fraction de l'affiche
  let texte = "";
  const dire = (t) => { if (t !== texte) { texte = t; statut.textContent = t; } };
  const tailler = () => svg.setAttribute("viewBox", `0 0 ${scene.clientWidth} ${scene.clientHeight}`);
  const dessiner = () => {
    svg.style.opacity = det.v;
    if (det.v <= 0.001) return;
    const r = scene.getBoundingClientRect();
    const E = coinsDom.map((c) => { const b = c.getBoundingClientRect(); return [b.left - r.left, b.top - r.top]; });
    const w = Math.hypot(E[1][0] - E[0][0], E[1][1] - E[0][1]), h = Math.hypot(E[3][0] - E[0][0], E[3][1] - E[0][1]);
    const k = 1 - Math.pow(1 - det.d, 3), tremble = (1 - det.d) * 0.06;
    const P = E.map(([x, y], i) => [
      x + lache[i][0] * w * (1 - k) + Math.sin(det.d * 47 + i * 2.1) * w * tremble,
      y + lache[i][1] * h * (1 - k) + Math.cos(det.d * 39 + i * 1.3) * h * tremble,
    ]);
    zone.setAttribute("points", P.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" "));
    zone.style.fill = `rgba(255,0,0,${(0.07 + det.lock * 0.16).toFixed(3)})`;
    // les quatre crochets se posent sur les coins une fois verrouillé
    const L = 0.2 * det.lock;
    crochets.setAttribute("d", det.lock < 0.01 ? "" : P.map((p, i) => {
      const a = P[(i + 3) % 4], b = P[(i + 1) % 4];
      return `M${p[0] + (a[0] - p[0]) * L} ${p[1] + (a[1] - p[1]) * L}L${p[0]} ${p[1]}L${p[0] + (b[0] - p[0]) * L} ${p[1] + (b[1] - p[1]) * L}`;
    }).join(""));
    dire(det.lock > 0.6 ? "Bords trouvés · ne bouge plus" : det.d > 0.55 ? "Presque…" : "Recherche des bords…");
  };
  tailler();
  ScrollTrigger.addEventListener("refresh", () => { mesurer(); tailler(); dessiner(); });

  gsap.set("#capture-tampon", { scale: 2.2, rotation: -28, opacity: 0 });
  gsap.set("#capture-resultat", { opacity: 0, y: 24 });
  gsap.set(statut, { opacity: 0, y: -8 });

  // ── avant l'épinglage : la scène s'ouvre en douceur, pas de coupure nette
  gsap.timeline({ scrollTrigger: { trigger: ".s-capture", start: "top 95%", end: "top top", scrub: 0.6 } })
    .fromTo(".capture-scene", { clipPath: "inset(14% 10% 14% 10%)" }, { clipPath: "inset(0% 0% 0% 0%)", ease: "power2.out" }, 0)
    .from(".capture-texte > *", { y: 70, opacity: 0, stagger: 0.12, ease: "power2.out" }, 0.15);

  // ── la capture, au défilement
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: ".s-capture", start: "top top", end: "+=380%", pin: true, scrub: 0.7, anticipatePin: 1,
      onUpdate: (st) => marquer(st.progress < 0.14 ? 0 : st.progress < 0.42 ? 1 : st.progress < 0.54 ? 2 : 3),
    },
    onUpdate: dessiner,
  });
  tl.fromTo(".capture-mur", { scale: 1.3 }, { scale: 1, duration: 1, ease: "power2.out", immediateRender: false }, 0)
    .to(statut, { opacity: 1, y: 0, duration: 0.2 }, 0.85)
    .to(det, { v: 1, duration: 0.15 }, 0.9)
    .to(det, { d: 1, duration: 1.3 }, 0.9)
    .to(det, { lock: 1, duration: 0.3, ease: "back.out(2)" }, 2.2)
    .to("#capture-flash", { opacity: 1, duration: 0.06 }, 2.6)
    .to("#capture-flash", { opacity: 0, duration: 0.4, ease: "power2.out" }, 2.66)
    .to("#capture-affiche .reflet", { opacity: 1, duration: 0.15 }, 2.6)
    .to("#capture-affiche .reflet", { opacity: 0, duration: 0.4 }, 2.8)
    .add(() => dire("Capturé"), 2.62)
    .to("#capture-resultat", { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }, 2.7)
    .fromTo("#capture-num", { scrambleText: { text: "Scrap N° ???", chars: "0123456789" } }, { scrambleText: { text: "Scrap N° 004", chars: "0123456789", speed: 0.4 }, duration: 0.5, immediateRender: false }, 2.72)
    .to(det, { v: 0, duration: 0.25 }, 3.05)
    .to(statut, { opacity: 0, y: -8, duration: 0.2 }, 3.05)
    // le papier se décolle du mur…
    .to(aff, { rotationX: 26, rotationY: 4, rotation: -2, z: 50, y: "-=8", transformOrigin: "50% 0%", boxShadow: "0 50px 60px -20px rgba(0,0,0,.45)", duration: 0.7, ease: "power2.inOut" }, 3.3)
    .to("#mur-trace", { opacity: 1, duration: 0.4 }, 3.45)
    .to("#capture-voile", { opacity: 1, duration: 0.6 }, 3.5)
    // … et se pose devant toi, comme une carte : il est à toi
    .to(aff, { rotationX: 0, rotationY: 0, rotation: 4, z: 0, scale: 0.92, yPercent: -56, boxShadow: "0 30px 50px -18px rgba(0,0,0,.4)", transformOrigin: "50% 50%", duration: 0.9, ease: "power3.inOut" }, 4.0)
    .to("#mur-trace", { opacity: 0.6, duration: 0.5 }, 4.2)
    .to("#capture-tampon", { opacity: 1, scale: 1, rotation: -8, duration: 0.3, ease: "claque" }, 4.95)
    .to(".capture-scene", { x: "+=5", duration: 0.04, repeat: 3, yoyo: true }, 5.12)
    .to({}, { duration: 1.1 });
}

/* ═════════════════════════════════════════════════════════════════
   04 — LA RARETÉ : le paquet se trie en quatre piles, du plus rare au plus vu
   ═════════════════════════════════════════════════════════════════ */
const PALIERS = [
  { id: "mythique", nom: "Mythique", plage: "N° 1 à 5", test: (n) => n <= 5 },
  { id: "rare", nom: "Rare", plage: "N° 6 à 20", test: (n) => n > 5 && n <= 20 },
  { id: "peu", nom: "Peu vue", plage: "N° 21 à 60", test: (n) => n > 20 && n <= 60 },
  { id: "commune", nom: "Commune", plage: "N° 61 et +", test: (n) => n > 60 },
];
function rarete() {
  const ordre = ["skeleton", "alta", "maldeojo", "colectivo", "rose", "ozkan", "seb", "viudas", "flea", "fiasco", "white", "sonda", "presence", "scrt"];
  const piles = $("#rarete-piles");
  const groupes = PALIERS.map((p) => ordre.filter((k) => p.test(SCRAPS[k][2])).sort((a, b) => SCRAPS[a][2] - SCRAPS[b][2]));
  const carteHtml = (k, i) => {
    const [titre, , n, holo] = SCRAPS[k];
    return `<div class="r-carte${holo ? " holo" : ""}${n <= 5 ? " mythique" : ""}" data-k="${k}" data-i="${i}" data-curseur="${holo ? "Holo · bouge" : palier(n)}">
      <div class="r-objet"><img src="${IMG(k)}" alt="${titre}" style="aspect-ratio:${RATIO[k]}"><span class="r-tag">N° ${pad3(n)}</span><i class="r-holo"></i></div></div>`;
  };
  piles.innerHTML = PALIERS.map((p, j) => `<div class="r-pile ${p.id}"><div class="r-pile-tete"><strong>${p.nom}</strong><span class="meta">${p.plage}</span></div>
    <div class="r-pile-corps">${groupes[j].map(carteHtml).join("")}</div></div>`).join("");

  // taille des cartes : la plus haute pile doit tenir dans l'écran, sans rien couper
  const hauteurPile = (g, w, pas) => g.reduce((m, k, i) => Math.max(m, i * pas + w / RATIO[k]), 0);
  const disposer = () => {
    const corps = $(".r-pile-corps", piles);
    if (!corps) return;
    const hDispo = corps.clientHeight - 12, wCol = corps.clientWidth;
    // largeur : la colonne, ou moins si la plus haute pile ne tient pas en hauteur
    let w = Math.min(wCol - 6, hDispo / Math.max(...groupes.map((g) => hauteurPile(g, 1, 0.34))));
    w = Math.max(70, w);
    // pas vertical : on écarte les cartes autant que la hauteur le permet
    let pas = w * 0.7;
    while (pas > w * 0.22 && Math.max(...groupes.map((g) => hauteurPile(g, w, pas))) > hDispo) pas *= 0.95;
    piles.style.setProperty("--rw", w + "px");
    $$(".r-carte", piles).forEach((c) => { c.style.top = +c.dataset.i * pas + "px"; });
  };
  disposer();
  ScrollTrigger.addEventListener("refreshInit", disposer);

  // la lecture à gauche : le numéro, le palier, l'affiche
  const lecN = $("#rarete-n"), lecP = $("#rarete-palier"), lecT = $("#rarete-titre"), lecR = $("#rarete-rang");
  let montre = null;
  const montrer = (k) => {
    if (!k || k === montre) return;
    montre = k;
    const [titre, lieu, n] = SCRAPS[k], p = palier(n);
    gsap.to(lecN, { scrambleText: { text: pad3(n), chars: "0123456789", speed: 0.6 }, duration: 0.45, overwrite: true });
    lecN.classList.toggle("mythique", n <= 5);
    lecP.textContent = p; lecP.classList.toggle("etiquette--num", n <= 5);
    lecT.textContent = titre;
    lecR.textContent = `${n}e à l'avoir capturée · ${lieu}`;
  };

  // le tri : les cartes partent du paquet, au centre, et rejoignent leur pile
  const cartes = $$(".r-carte", piles).sort((a, b) => SCRAPS[a.dataset.k][2] - SCRAPS[b.dataset.k][2]);
  const versPaquet = (c) => {
    const pr = piles.getBoundingClientRect(), cr = c.getBoundingClientRect();
    const cx = cr.left + cr.width / 2 - gsap.getProperty(c, "x"), cy = cr.top + cr.height / 2 - gsap.getProperty(c, "y");
    return [pr.left + pr.width / 2 - cx, pr.top + pr.height * 0.52 - cy];
  };
  const pente = cartes.map(() => hasard(-2.5, 2.5)), desordre = cartes.map(() => hasard(-14, 14));
  const PAS = 0.24;
  let survol = false;
  const tl = gsap.timeline({
    scrollTrigger: { trigger: ".s-rarete", start: "top top", end: "+=170%", pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1 },
    onUpdate() {
      if (survol) return;
      const t = this.time(), idx = clamp(Math.floor((t - 0.1) / PAS), 0, cartes.length - 1);
      montrer(cartes[idx].dataset.k);
    },
  });
  cartes.forEach((c, i) => {
    tl.fromTo(c, { x: () => versPaquet(c)[0], y: () => versPaquet(c)[1], rotation: desordre[i], scale: 0.92, zIndex: 300 - i },
      { x: 0, y: 0, rotation: pente[i], scale: 1, zIndex: 100 + i, duration: 0.55, ease: "power3.out" }, i * PAS);
  });
  tl.to({}, { duration: 0.6 });
  montrer(cartes[0].dataset.k);

  // survol : la carte sort de sa pile et se creuse sous la souris
  cartes.forEach((c) => {
    const o = $(".r-objet", c), img = $("img", o), holo = $(".r-holo", o);
    const rx = gsap.quickTo(o, "rotationX", { duration: 0.5, ease: "power3" }), ry = gsap.quickTo(o, "rotationY", { duration: 0.5, ease: "power3" });
    const ix = gsap.quickTo(img, "x", { duration: 0.6, ease: "power3" }), iy = gsap.quickTo(img, "y", { duration: 0.6, ease: "power3" });
    c.addEventListener("pointerenter", () => {
      survol = true; c.classList.add("survol"); montrer(c.dataset.k);
      gsap.to(o, { y: -18, scale: 1.07, duration: 0.4, ease: "back.out(2)", overwrite: "auto" });
    });
    c.addEventListener("pointermove", (e) => {
      const r = o.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      ry(nx * 22); rx(-ny * 22); ix(-nx * 8); iy(-ny * 8);
      holo.style.setProperty("--hx", `${(nx + 0.5) * 100}%`); holo.style.setProperty("--hy", `${(ny + 0.5) * 100}%`);
      holo.style.setProperty("--ha", `${110 + nx * 60}deg`);
    });
    c.addEventListener("pointerleave", () => {
      survol = false; c.classList.remove("survol");
      rx(0); ry(0); ix(0); iy(0);
      gsap.to(o, { y: 0, scale: 1, duration: 0.5, ease: "power3.out", overwrite: "auto" });
    });
  });
}

/* ═════════════════════════════════════════════════════════════════
   05 — LE SCRAPBOOK (jouable : déplacer, scotcher, déchirer, fonds)
   ═════════════════════════════════════════════════════════════════ */
const FONDS = [["papier", "Papier"], ["quadrille", "Quadrillé"], ["beton", "Béton"], ["liege", "Liège"], ["kraft", "Kraft"], ["millimetre", "Millimétré"], ["seyes", "Seyès"], ["journal", "Journal"], ["ardoise", "Ardoise"], ["noir", "Noir"]];
const SCOTCHS = [["kraft", "Kraft"], ["transparent", "Transparent"], ["papier", "Papier"], ["noir", "Noir"], ["rubalise", "Rubalise"]];
const PLANCHE_DEPART = [
  // affiche, x, y, largeur (fractions de la planche), rotation, scotchs
  ["alta", 0.04, 0.06, 0.13, -4, [["hg", "kraft"], ["hd", "kraft"]]],
  ["rose", 0.2, 0.12, 0.12, 3, [["hd", "transparent"]]],
  ["seb", 0.36, 0.05, 0.12, -2, [["hg", "noir"]]],
  ["white", 0.53, 0.11, 0.11, 5, [["hg", "papier"], ["hd", "papier"]]],
  ["viudas", 0.69, 0.05, 0.12, -3, [["hd", "rubalise"]]],
  ["skeleton", 0.85, 0.1, 0.095, 4, [["hg", "transparent"]]],
  ["flea", 0.07, 0.52, 0.13, 3, [["hg", "kraft"]]],
  ["sanbimu", 0.25, 0.49, 0.14, -5, [["hd", "transparent"]]],
  ["osaka", 0.45, 0.54, 0.12, 2, [["hg", "papier"]]],
  ["fiasco", 0.62, 0.48, 0.13, -2, [["hg", "kraft"], ["hd", "kraft"]]],
  ["mexico", 0.8, 0.53, 0.12, 6, [["hd", "noir"]]],
];
function scrapbook() {
  const planche = $("#planche"), zone = $("#planche-scraps"), indice = $("#planche-indice");
  let outil = "deplacer", typeScotch = "kraft", fond = "papier", range = false;
  let items = PLANCHE_DEPART.map(([k, x, y, w, r, sc]) => ({ k, x, y, w, r, sc: sc.map((s) => s.slice()), dechire: null }));
  const dim = () => ({ W: planche.clientWidth, H: planche.clientHeight });

  zone.innerHTML = items.map((it, i) => `<div class="p-scrap" data-i="${i}"><div class="feuille"><img src="${IMG(it.k)}" alt="" draggable="false"></div><span class="p-poignee" data-curseur="Agrandir"></span></div>`).join("");
  const els = $$(".p-scrap", zone);
  const scotchsHtml = (it) => it.sc.map(([c, t]) => `<i class="scotch ${t} ${c}"></i>`).join("");
  const poser = (anime) => {
    const { W, H } = dim();
    items.forEach((it, i) => {
      const el = els[i];
      el.style.width = it.w * W + "px";
      const v = { x: it.x * W, y: it.y * H, rotation: it.r };
      anime ? gsap.to(el, { ...v, duration: 1.1, ease: "expo.inOut", delay: i * 0.03 }) : gsap.set(el, v);
    });
  };
  const peindre = (i) => {
    const it = items[i], el = els[i];
    $$(".scotch", el).forEach((s) => s.remove());
    el.insertAdjacentHTML("beforeend", scotchsHtml(it));
    $(".feuille", el).style.clipPath = it.dechire ? poly(it.dechire) : "";
  };
  items.forEach((_, i) => peindre(i));
  poser(false);
  addEventListener("resize", () => poser(false));

  // arrivée : les scraps tombent sur la planche quand on y arrive
  gsap.from(els, { y: "-=260", rotation: () => hasard(-30, 30), opacity: 0, duration: 1.1, ease: "claque", stagger: { each: 0.06, from: "random" },
    scrollTrigger: { trigger: planche, start: "top 75%" } });

  let z = 10;
  const drags = els.map((el, i) => Draggable.create(el, {
    type: "x,y", inertia: true, throwResistance: 2600, bounds: planche, edgeResistance: 0.75, zIndexBoost: false, trigger: $(".feuille", el),
    onPress() { el.style.zIndex = ++z; el.classList.add("attrape"); gsap.to(el, { scale: 1.05, duration: 0.2 }); },
    onDrag() { gsap.to(el, { rotation: items[i].r + clamp(InertiaPlugin.getVelocity(el, "x") * 0.01, -14, 14), duration: 0.3, overwrite: "auto" }); },
    onRelease() { gsap.to(el, { scale: 1, duration: 0.4, ease: "claque" }); },
    onThrowComplete() {
      el.classList.remove("attrape");
      const { W, H } = dim();
      items[i].x = gsap.getProperty(el, "x") / W; items[i].y = gsap.getProperty(el, "y") / H;
      gsap.to(el, { rotation: items[i].r, duration: 0.8, ease: "elastic.out(1,.55)" });
    },
  })[0]);

  // les outils
  const libelles = {
    deplacer: ["Attrape", "Glisse pour déplacer · tire le coin rouge pour agrandir"],
    scotch: ["Touche un coin", "Touche un coin pour scotcher · touche un scotch pour l'enlever"],
    dechirer: ["Déchire", "Glisse à travers une affiche pour la déchirer"],
    dessiner: ["Dessine", "Dessine à main levée · choisis ta couleur"],
  };
  const choisirOutil = (o) => {
    outil = o;
    $$("[data-outil]").forEach((b) => b.classList.toggle("actif", b.dataset.outil === o));
    drags.forEach((d) => (o === "deplacer" ? d.enable() : d.disable()));
    planche.dataset.curseur = libelles[o][0];
    planche.dataset.outil = o;
    $("#outils-crayons").classList.toggle("visible", o === "dessiner");
    indice.textContent = libelles[o][1];
    $("#outils-scotchs").classList.toggle("visible", o === "scotch");
    gsap.fromTo(indice, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "expo.out" });
  };
  $$("[data-outil]").forEach((b) => b.addEventListener("click", () => choisirOutil(b.dataset.outil)));
  choisirOutil("deplacer");

  // agrandir / rétrécir : on tire le coin rouge, l'affiche grandit depuis son centre
  els.forEach((el, i) => {
    const poignee = $(".p-poignee", el);
    poignee.addEventListener("pointerdown", (e) => {
      if (outil !== "deplacer") return;
      e.preventDefault(); e.stopPropagation();
      poignee.setPointerCapture(e.pointerId);
      const { W, H } = dim(), r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const d0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
      const w0 = el.offsetWidth, x0 = gsap.getProperty(el, "x"), y0 = gsap.getProperty(el, "y"), ratio = RATIO[items[i].k];
      el.style.zIndex = ++z; el.classList.add("redim");
      indice.textContent = "Tire vers l'extérieur pour agrandir";
      const bouge = (ev) => {
        const w = clamp((w0 * Math.hypot(ev.clientX - cx, ev.clientY - cy)) / d0, 70, W * 0.45);
        el.style.width = w + "px";
        gsap.set(el, { x: x0 - (w - w0) / 2, y: y0 - (w - w0) / ratio / 2 });
      };
      const fin = () => {
        poignee.removeEventListener("pointermove", bouge);
        poignee.removeEventListener("pointerup", fin);
        poignee.removeEventListener("pointercancel", fin);
        el.classList.remove("redim");
        items[i].w = el.offsetWidth / W; items[i].x = gsap.getProperty(el, "x") / W; items[i].y = gsap.getProperty(el, "y") / H;
        drags[i].update(true);
        gsap.fromTo(el, { scale: 1.03 }, { scale: 1, duration: 0.35, ease: "claque" });
        indice.textContent = libelles.deplacer[1];
      };
      poignee.addEventListener("pointermove", bouge);
      poignee.addEventListener("pointerup", fin);
      poignee.addEventListener("pointercancel", fin);
    });
  });

  // dessiner à main levée, par-dessus les affiches
  const NS = "http://www.w3.org/2000/svg";
  const dessin = document.createElementNS(NS, "svg");
  dessin.classList.add("planche-dessin");
  dessin.setAttribute("viewBox", "0 0 1000 1000");
  dessin.setAttribute("preserveAspectRatio", "none");
  planche.appendChild(dessin);
  const CRAYONS = [["#FF0000", "Rouge"], ["#111111", "Noir"], ["#FFFFFF", "Blanc"], ["#2747FF", "Bleu"]];
  let couleur = CRAYONS[0][0];
  $("#outils-crayons").innerHTML = CRAYONS.map(([c, nom]) => `<button class="crayon${c === couleur ? " actif" : ""}" data-crayon="${c}" data-curseur="${nom}" aria-label="Crayon ${nom}"><i style="background:${c}"></i></button>`).join("")
    + `<button class="crayon-effacer" data-effacer data-curseur="Effacer">Effacer le dessin</button>`;
  $$("[data-crayon]").forEach((b) => b.addEventListener("click", () => { couleur = b.dataset.crayon; $$("[data-crayon]").forEach((x) => x.classList.toggle("actif", x === b)); }));
  const effacerDessin = () => {
    const traits = $$("path", dessin);
    if (traits.length) gsap.to(traits, { opacity: 0, duration: 0.3, stagger: 0.02, onComplete: () => traits.forEach((t) => t.remove()) });
  };
  $("[data-effacer]").addEventListener("click", effacerDessin);
  const lisse = (pts) => {
    if (pts.length < 3) return `M${pts[0][0]} ${pts[0][1]}L${pts[pts.length - 1][0] + 0.1} ${pts[pts.length - 1][1]}`;
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += `Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    return d;
  };
  let trait = null;
  const point = (e) => { const r = planche.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 1000, ((e.clientY - r.top) / r.height) * 1000, e.clientX, e.clientY]; };
  dessin.addEventListener("pointerdown", (e) => {
    if (outil !== "dessiner") return;
    e.preventDefault();
    dessin.setPointerCapture(e.pointerId);
    const el = document.createElementNS(NS, "path");
    el.setAttribute("stroke", couleur);
    el.setAttribute("stroke-width", "5");
    dessin.appendChild(el);
    trait = { el, pts: [point(e)] };
    el.setAttribute("d", lisse(trait.pts));
  });
  dessin.addEventListener("pointermove", (e) => {
    if (!trait) return;
    const p = point(e), der = trait.pts[trait.pts.length - 1];
    if (Math.hypot(p[2] - der[2], p[3] - der[3]) < 3) return;
    trait.pts.push(p);
    trait.el.setAttribute("d", lisse(trait.pts));
  });
  const finTrait = () => { trait = null; };
  dessin.addEventListener("pointerup", finTrait);
  dessin.addEventListener("pointercancel", finTrait);

  // les fonds : le nouveau papier s'ouvre en cercle depuis le clic
  $("#outils-fonds").innerHTML = FONDS.map(([k, nom]) => `<button class="fond-pastille fond-${k}${k === fond ? " actif" : ""}" data-fond="${k}" data-curseur="${nom}" aria-label="Fond ${nom}"></button>`).join("");
  $$("[data-fond]").forEach((b) => b.addEventListener("click", (e) => {
    const k = b.dataset.fond; if (k === fond) return;
    $$("[data-fond]").forEach((x) => x.classList.toggle("actif", x === b));
    const suivant = $("#planche-fond-suivant");
    const r = planche.getBoundingClientRect();
    const cx = clamp(((e.clientX || r.left + r.width / 2) - r.left) / r.width * 100, 0, 100), cy = 100;
    suivant.className = "planche-fond-suivant fond-" + k;
    gsap.fromTo(suivant, { clipPath: `circle(0% at ${cx}% ${cy}%)` }, {
      clipPath: `circle(150% at ${cx}% ${cy}%)`, duration: 1, ease: "expo.inOut",
      onComplete: () => { planche.className = "planche fond-" + k; gsap.set(suivant, { clipPath: "circle(0% at 50% 50%)" }); },
    });
    fond = k;
    indice.style.color = "";
  }));
  $("#outils-scotchs").innerHTML = SCOTCHS.map(([k, nom]) => `<button class="scotch-choix${k === typeScotch ? " actif" : ""}" data-scotch="${k}" data-curseur="${nom}"><i class="scotch ${k}"></i></button>`).join("");
  $$("[data-scotch]").forEach((b) => b.addEventListener("click", () => { typeScotch = b.dataset.scotch; $$("[data-scotch]").forEach((x) => x.classList.toggle("actif", x === b)); }));

  // coordonnées d'un point de l'écran dans le repère d'un scrap (0 à 1), rotation comprise
  const local = (el, it, ex, ey) => {
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const a = (-gsap.getProperty(el, "rotation") * Math.PI) / 180, dx = ex - cx, dy = ey - cy;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    const w = el.offsetWidth, h = w / RATIO[it.k];
    return [lx / w + 0.5, ly / h + 0.5];
  };
  // le scotch
  zone.addEventListener("click", (e) => {
    if (outil !== "scotch") return;
    const el = e.target.closest(".p-scrap"); if (!el) return;
    const i = +el.dataset.i, it = items[i];
    const [lx, ly] = local(el, it, e.clientX, e.clientY);
    const coin = (ly < 0.5 ? "h" : "b") + (lx < 0.5 ? "g" : "d");
    const deja = it.sc.findIndex(([c]) => c === coin);
    if (deja >= 0) {
      const vieux = $(`.scotch.${coin}`, el);
      it.sc.splice(deja, 1);
      gsap.to(vieux, { scaleX: 0, opacity: 0, duration: 0.25, onComplete: () => peindre(i) });
      return;
    }
    if (it.sc.length >= 2) it.sc.shift();
    it.sc.push([coin, typeScotch]);
    peindre(i);
    const neuf = $(`.scotch.${coin}`, el);
    gsap.from(neuf, { scaleX: 0, duration: 0.45, ease: "back.out(2.2)" });
    gsap.fromTo(el, { scale: 0.985 }, { scale: 1, duration: 0.3, ease: "claque" });
  });
  // la déchirure : le geste peut commencer hors de l'affiche
  let geste = null;
  const trace = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  trace.classList.add("trace-geste");
  planche.appendChild(trace);
  planche.addEventListener("pointerdown", (e) => {
    if (outil !== "dechirer") return;
    e.preventDefault();
    geste = { x0: e.clientX, y0: e.clientY };
    planche.setPointerCapture(e.pointerId);
  });
  planche.addEventListener("pointermove", (e) => {
    if (!geste) return;
    const r = planche.getBoundingClientRect();
    trace.innerHTML = `<line x1="${geste.x0 - r.left}" y1="${geste.y0 - r.top}" x2="${e.clientX - r.left}" y2="${e.clientY - r.top}" stroke="#FF0000" stroke-width="2" stroke-dasharray="6 6"/>`;
  });
  const finGeste = (e) => {
    if (!geste) return;
    const g = geste; geste = null; trace.innerHTML = "";
    if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 30) return;
    const mx = (g.x0 + e.clientX) / 2, my = (g.y0 + e.clientY) / 2;
    const sous = document.elementsFromPoint(mx, my).find((n) => n.classList && n.classList.contains("p-scrap"));
    if (!sous) return;
    const i = +sous.dataset.i, it = items[i];
    const res = coupe(local(sous, it, g.x0, g.y0), local(sous, it, e.clientX, e.clientY));
    if (!res) return;
    // le morceau arraché tombe
    const r = planche.getBoundingClientRect();
    const m = document.createElement("div");
    m.className = "morceau";
    m.innerHTML = `<div style="clip-path:${poly(res.arrache)}"><img src="${IMG(it.k)}" alt="" style="width:100%"></div>`;
    planche.appendChild(m);
    gsap.set(m, { width: sous.offsetWidth, x: gsap.getProperty(sous, "x"), y: gsap.getProperty(sous, "y"), rotation: gsap.getProperty(sous, "rotation") });
    it.dechire = res.garde;
    peindre(i);
    gsap.fromTo(sous, { x: "-=3" }, { x: "+=3", duration: 0.05, repeat: 3, yoyo: true });
    gsap.timeline({ onComplete: () => m.remove() })
      .to(m, { rotation: `+=${hasard(-18, 18)}`, x: `+=${hasard(-20, 20)}`, y: "-=14", duration: 0.25, ease: "power2.out" })
      .to(m, { y: r.height + 120, x: `+=${hasard(-80, 80)}`, rotation: `+=${hasard(-120, 120)}`, duration: 1.2, ease: "power2.in" })
      .to(m, { opacity: 0, duration: 0.3 }, "-=0.3");
    indice.textContent = "Déchiré · le morceau reste dans ta collection";
  };
  planche.addEventListener("pointerup", finGeste);
  planche.addEventListener("pointercancel", () => { geste = null; trace.innerHTML = ""; });

  // ranger / éparpiller, et tout recoller
  const sauve = () => items.map((it) => ({ x: it.x, y: it.y, r: it.r }));
  let eparpille = sauve();
  $('[data-action="ranger"]').addEventListener("click", (e) => {
    range = !range;
    e.currentTarget.textContent = range ? "Éparpiller" : "Ranger";
    if (range) {
      eparpille = sauve();
      const { W, H } = dim(), col = 6, w = 0.118, gx = (1 - col * w) / (col + 1);
      items.forEach((it, i) => { it.x = gx + (i % col) * (w + gx); it.y = 0.06 + Math.floor(i / col) * 0.47; it.r = 0; it.w = w; });
    } else items.forEach((it, i) => { Object.assign(it, eparpille[i]); it.w = PLANCHE_DEPART[i][3]; });
    poser(true);
  });
  $('[data-action="remettre"]').addEventListener("click", () => {
    items.forEach((it, i) => { const d = PLANCHE_DEPART[i]; Object.assign(it, { x: d[1], y: d[2], w: d[3], r: d[4], sc: d[5].map((s) => s.slice()), dechire: null }); peindre(i); });
    range = false; $('[data-action="ranger"]').textContent = "Ranger";
    effacerDessin();
    poser(true);
    indice.textContent = "Tout est recollé";
  });
}

/* ═════════════════════════════════════════════════════════════════
   06 — LES COLLECTIONS (et le pack de fin de collection)
   ═════════════════════════════════════════════════════════════════ */
const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"><path d="M12 5v14M5 12h14"/></svg>';
function exclusifSvg() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1000" viewBox="0 0 720 1000"><defs>
    <radialGradient id="f" cx="50%" cy="46%" r="78%"><stop offset="0%" stop-color="#fff"/><stop offset="18%" stop-color="#ffe3f0"/><stop offset="34%" stop-color="#d9fff2"/><stop offset="50%" stop-color="#fff7d2"/><stop offset="66%" stop-color="#d7e6ff"/><stop offset="82%" stop-color="#f0d9ff"/><stop offset="100%" stop-color="#d4fff0"/></radialGradient></defs>
    <rect width="720" height="1000" fill="url(#f)"/><rect x="40" y="40" width="640" height="920" fill="none" stroke="#111" stroke-width="3"/>
    <text x="70" y="140" fill="#111" font-family="Inter,Arial" font-weight="600" font-size="34" letter-spacing="2">SCRAP · ÉDITION EXCLUSIVE</text>
    <text x="64" y="470" fill="#111" font-family="Inter,Arial" font-weight="700" font-size="150" textLength="590" lengthAdjust="spacingAndGlyphs">CONCERTS</text>
    <rect x="70" y="520" width="80" height="80" fill="#FF0000"/>
    <text x="70" y="690" fill="#111" font-family="Inter,Arial" font-weight="500" font-size="40">BELLEVILLE</text>
    <text x="70" y="744" fill="#555" font-family="Inter,Arial" font-weight="500" font-size="40">COLLECTION COMPLÈTE</text>
    <text x="70" y="900" fill="#111" font-family="Inter,Arial" font-weight="600" font-size="120" letter-spacing="-6">N° 001</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
function collections() {
  let courante = "concerts";
  const liste = $("#collections-liste"), grille = $("#collections-grille");
  const compteur = { n: 7 };
  const majListe = () => {
    liste.innerHTML = COLLECTIONS.map((c) => `<li><button class="${c.id === courante ? "active" : ""}" data-col="${c.id}" data-curseur="Ouvrir"><span>${c.nom}</span><span class="compte">${c.ids.length} / ${c.total}</span></button></li>`).join("");
  };
  const cases = (c) => {
    const pleines = c.ids.map((k) => `<div class="c-case"><img src="${IMG(k)}" alt="" style="aspect-ratio:${RATIO[k]}"><div class="meta c-num">N° ${pad3((SCRAPS[k] || [0, 0, 100])[2])}</div></div>`);
    const vides = Array.from({ length: Math.max(0, c.total - c.ids.length) }, (_, i) =>
      c.id === "concerts" && i === 0 ? `<button class="c-vide cherche" data-capturer data-curseur="Capturer">${PLUS}<span class="meta">Capturer le dernier</span></button>`
        : `<div class="c-vide">${PLUS}</div>`);
    return pleines.concat(vides).join("");
  };
  const afficher = (anime) => {
    const c = COLLECTIONS.find((x) => x.id === courante);
    const fini = c.ids.length >= c.total, manque = c.total - c.ids.length;
    $("#collections-total").textContent = "/ " + c.total;
    $("#collections-info").textContent = fini ? "Complète · scrap exclusif débloqué" : c.ids.length === 0 ? "Pas commencée · " + c.total + " scraps à trouver" : `Il manque ${manque} scrap${manque > 1 ? "s" : ""}`;
    gsap.to(compteur, { n: c.ids.length, duration: anime ? 0.8 : 0, ease: "power3.out", onUpdate: () => { $("#collections-n").textContent = Math.round(compteur.n); } });
    gsap.to("#collections-barre", { width: (c.ids.length / c.total) * 100 + "%", duration: anime ? 0.9 : 0, ease: "expo.out" });
    const entrer = () => {
      grille.innerHTML = cases(c);
      gsap.from(grille.children, { y: 50, rotation: () => hasard(-5, 5), opacity: 0, duration: 0.7, ease: "expo.out", stagger: 0.035 });
    };
    if (anime && grille.children.length) gsap.to(grille.children, { y: -24, opacity: 0, duration: 0.25, stagger: 0.012, ease: "power2.in", onComplete: entrer });
    else entrer();
  };
  majListe();
  afficher(false);
  gsap.from(liste, { opacity: 0, y: 30, duration: 0.8, ease: "expo.out", scrollTrigger: { trigger: ".collections-corps", start: "top 80%" } });
  liste.addEventListener("click", (e) => {
    const b = e.target.closest("[data-col]"); if (!b || b.dataset.col === courante) return;
    courante = b.dataset.col; majListe(); afficher(true);
  });
  // la dernière capture des Concerts
  grille.addEventListener("click", (e) => {
    const b = e.target.closest("[data-capturer]"); if (!b) return;
    const c = COLLECTIONS[0];
    if (c.ids.includes("spirito")) return;
    const r = b.getBoundingClientRect();
    const flash = document.createElement("div");
    flash.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:#fff;z-index:100;pointer-events:none`;
    document.body.appendChild(flash);
    gsap.to(flash, { opacity: 0, duration: 0.5, onComplete: () => flash.remove() });
    b.outerHTML = `<div class="c-case" id="case-neuve"><img src="${IMG("spirito")}" alt="" style="aspect-ratio:${RATIO.spirito}"><div class="meta c-num">N° 129</div><span class="tampon" style="position:absolute;right:-8px;bottom:22px">17.11.26<br>Paris 20e</span></div>`;
    const neuve = $("#case-neuve");
    gsap.from($("img", neuve), { y: -240, rotation: -18, scale: 1.3, duration: 0.8, ease: "claque" });
    gsap.from($(".tampon", neuve), { scale: 2.2, opacity: 0, rotation: -30, duration: 0.35, ease: "claque", delay: 0.7 });
    c.ids.push("spirito");
    majListe();
    gsap.to(compteur, { n: 8, duration: 0.8, delay: 0.5, ease: "power3.out", onUpdate: () => { $("#collections-n").textContent = Math.round(compteur.n); } });
    gsap.to("#collections-barre", { width: "100%", duration: 0.9, delay: 0.5, ease: "expo.out" });
    $("#collections-info").textContent = "Complète · scrap exclusif débloqué";
    setTimeout(ouvrirPack, 1600);
  });
}

let fermerPack = null;
function ouvrirPack() {
  const scene = $("#pack-scene"), lang = $("#pack-languette"), carte = $("#pack-carte"), pack = $("#pack");
  $("#pack-carte-int").innerHTML = `<img src="${exclusifSvg()}" alt="Scrap exclusif Concerts">`;
  carte.classList.remove("revelee");
  $(".pack-sur").textContent = "Collection complète";
  scene.classList.add("ouvert");
  scene.setAttribute("aria-hidden", "false");
  if (lenis) lenis.stop();
  gsap.set([lang, ".pack-pochette", carte, ".pack-corps", "#pack-aide"], { clearProps: "all" });
  gsap.set("#pack-fermer", { opacity: 0, pointerEvents: "none" });
  gsap.fromTo(".pack-voile", { opacity: 0 }, { opacity: 1, duration: 0.4 });
  gsap.fromTo("#pack-x", { opacity: 0, rotation: -90 }, { opacity: 1, rotation: 0, duration: 0.5, ease: "back.out(2)", delay: 0.2 });
  gsap.from(".pack-boite > *", { y: 40, opacity: 0, duration: 0.7, ease: "expo.out", stagger: 0.06 });
  gsap.fromTo(pack, { rotation: -6, scale: 0.8 }, { rotation: 0, scale: 1, duration: 0.9, ease: "elastic.out(1,.6)" });
  const largeur = pack.offsetWidth;

  // la carte exclusive suit la souris : elle penche, le holo glisse, la lumière tourne
  const rx = gsap.quickTo(carte, "rotationX", { duration: 0.6, ease: "power3" });
  const ry = gsap.quickTo(carte, "rotationY", { duration: 0.6, ease: "power3" });
  const suivre = (e) => {
    if (!carte.classList.contains("revelee")) return;
    const r = carte.getBoundingClientRect();
    const nx = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.35), -1, 1);
    const ny = clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.35), -1, 1);
    ry(nx * 24); rx(-ny * 20);
    carte.style.setProperty("--hx", `${50 + nx * 50}%`); carte.style.setProperty("--hy", `${50 + ny * 50}%`);
    carte.style.setProperty("--ha", `${115 + nx * 50}deg`);
    carte.style.setProperty("--rx", `${50 + nx * 45}%`); carte.style.setProperty("--ry", `${40 + ny * 45}%`);
  };
  scene.addEventListener("pointermove", suivre);

  const d = Draggable.create(lang, {
    type: "x", bounds: { minX: 0, maxX: largeur * 1.1 }, edgeResistance: 0.9,
    onDrag() { gsap.set(lang, { rotation: (this.x / largeur) * 10 }); if (navigator.vibrate && Math.round(this.x) % 40 === 0) navigator.vibrate(6); },
    onRelease() {
      if (this.x > largeur * 0.72) {
        this.disable();
        gsap.timeline()
          .to(lang, { x: largeur * 1.6, y: -120, rotation: 40, opacity: 0, duration: 0.5, ease: "power2.in" })
          .to(".pack-corps", { yPercent: 115, opacity: 0, duration: 0.7, ease: "expo.in" }, 0.15)
          .to(carte, { y: -30, scale: 1.06, duration: 0.9, ease: "expo.out" }, 0.55)
          .add(() => { carte.classList.add("revelee"); pluieEtoiles(pack, 34, "#111", 320); }, 0.65)
          .to("#pack-aide", { opacity: 0, duration: 0.2 }, 0.3)
          .to("#pack-fermer", { opacity: 1, pointerEvents: "auto", duration: 0.4 }, 1.1);
        $(".pack-sur").textContent = "Scrap exclusif · N° 001 · bouge la souris";
      } else gsap.to(lang, { x: 0, rotation: 0, duration: 0.7, ease: "elastic.out(1,.4)" });
    },
  })[0];

  // on peut toujours sortir : la croix, le bouton, un clic à côté, ou Échap
  const fermer = () => {
    fermerPack = null;
    scene.removeEventListener("pointermove", suivre);
    $(".pack-voile").onclick = null;
    gsap.to(scene, { opacity: 0, duration: 0.35, onComplete: () => { scene.classList.remove("ouvert"); scene.setAttribute("aria-hidden", "true"); gsap.set(scene, { clearProps: "opacity" }); d.kill(); } });
    if (lenis) lenis.start();
  };
  fermerPack = fermer;
  $("#pack-fermer").onclick = fermer;
  $("#pack-x").onclick = fermer;
  $(".pack-voile").onclick = fermer;
}

/* ═════════════════════════════════════════════════════════════════
   07 — SORTIR : la carte se dessine, les repères tombent, le chemin se trace
   ═════════════════════════════════════════════════════════════════ */
function carte() {
  const rues = [
    ["M190 -10 C205 200 215 520 238 800", 26, "Boulevard de Belleville", 150, 200, 86],
    ["M205 330 C420 300 640 250 1010 175", 15, "Rue de Belleville", 640, 238, -9],
    ["M228 620 C450 590 700 560 1010 510", 15, "Rue de Ménilmontant", 640, 560, -6],
    ["M760 -10 C690 250 700 520 830 800", 15, "Rue des Pyrénées", 742, 120, -75],
    ["M330 345 C380 380 430 430 470 480", 8, "Rue Ramponeau", 0, 0, 0],
    ["M236 280 C290 272 340 270 390 262", 8, "Rue Dénoyez", 0, 0, 0],
    ["M430 245 C450 380 480 500 520 610", 9, "Rue Julien-Lacroix", 0, 0, 0],
    ["M236 462 C420 450 600 432 770 418", 10, "Rue des Couronnes", 520, 430, -3],
    ["M560 -10 C580 100 610 200 640 300", 7, "", 0, 0, 0],
    ["M840 130 C890 110 940 90 1010 64", 7, "", 0, 0, 0],
    ["M0 700 C80 690 150 680 232 680", 9, "", 0, 0, 0],
    ["M880 380 C930 470 960 580 1000 690", 7, "", 0, 0, 0],
  ];
  const pins = [[310, 300, 1], [470, 245, 0], [600, 310, 1], [372, 520, 0], [690, 470, 0], [880, 220, 1], [905, 560, 0], [250, 420, 0], [560, 640, 1], [800, 680, 0]];
  const moi = [300, 470], cible = [600, 205];
  $("#carte-svg").innerHTML = `<svg viewBox="0 0 1000 780" preserveAspectRatio="xMidYMid slice" aria-label="Carte de Belleville">
    <defs><pattern id="pts" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1" fill="#111" opacity=".16"/></pattern></defs>
    <rect width="1000" height="780" fill="url(#pts)"/>
    <path class="c-parc" d="M480 300 L640 285 L655 400 L500 420 Z" fill="#DDE3D8"/>
    <text class="c-lib" x="510" y="362" font-family="Inter" font-weight="500" font-size="15" letter-spacing="1.5" fill="#6B6B67">PARC DE BELLEVILLE</text>
    ${rues.map(([d, w]) => `<path class="c-rue" d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="square"/>`).join("")}
    ${rues.filter((r) => r[3]).map(([, , nom, x, y, a]) => `<text class="c-lib" transform="translate(${x} ${y}) rotate(${a})" font-family="Inter" font-weight="500" font-size="15" letter-spacing="1.5" fill="#6B6B67">${nom.toUpperCase()}</text>`).join("")}
    <path id="c-route" d="M${moi[0]} ${moi[1]} L362 462 C390 420 410 380 418 338 L455 330 C470 290 500 262 560 254 L600 248 L${cible[0]} ${cible[1] + 22}" fill="none" stroke="#111" stroke-width="5" stroke-linecap="square" stroke-linejoin="miter"/>
    ${pins.map(([x, y, n]) => `<g class="c-pin" transform="translate(${x} ${y})"><g class="c-pin-int"><rect x="-9" y="-26" width="18" height="26" fill="#fff" stroke="#111" stroke-width="2"/>${n ? '<rect x="4" y="-31" width="9" height="9" fill="#FF0000"/>' : ""}</g></g>`).join("")}
    <g class="c-cible" transform="translate(${cible[0]} ${cible[1]})"><g class="c-pin-int"><rect x="-13" y="-4" width="26" height="36" fill="#111" stroke="#fff" stroke-width="2.5"/><rect x="7" y="-10" width="11" height="11" fill="#FF0000"/></g></g>
    <g transform="translate(${moi[0]} ${moi[1]})"><circle class="c-onde" r="10" fill="none" stroke="#FF0000" stroke-width="2"/><circle r="10" fill="#FF0000" stroke="#fff" stroke-width="4"/></g>
  </svg>`;
  gsap.to(".c-onde", { attr: { r: 46 }, opacity: 0, duration: 1.8, repeat: -1, ease: "power2.out" });
  gsap.set(".c-rue", { drawSVG: "0%" });
  gsap.set("#c-route", { drawSVG: "0%" });
  gsap.set(".c-lib, .c-parc", { opacity: 0 });
  gsap.set(".c-pin-int", { y: -90, opacity: 0 });
  const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".s-carte", start: "top top", end: "+=220%", pin: true, scrub: 0.7, anticipatePin: 1 } });
  tl.to(".c-rue", { drawSVG: "100%", duration: 1.4, stagger: 0.08, ease: "power2.inOut" })
    .to(".c-parc, .c-lib", { opacity: 1, duration: 0.4, stagger: 0.05 }, 0.8)
    .to(".c-pin .c-pin-int", { y: 0, opacity: 1, duration: 0.5, ease: "bounce.out", stagger: { each: 0.07, from: "center" } }, 1.5)
    .to(".c-cible .c-pin-int", { y: 0, opacity: 1, duration: 0.5, ease: "bounce.out" }, 2.1)
    .to("#c-route", { drawSVG: "100%", duration: 1.2, ease: "power1.inOut" }, 2.4)
    .to("#carte-fiche", { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }, 3.4)
    .to({}, { duration: 0.4 });
  $$(".c-pin").forEach((p) => {
    p.addEventListener("pointerenter", () => gsap.to($(".c-pin-int", p), { y: -8, duration: 0.3, ease: "back.out(3)" }));
    p.addEventListener("pointerleave", () => gsap.to($(".c-pin-int", p), { y: 0, duration: 0.4, ease: "bounce.out" }));
  });
}

/* ═════════════════════════════════════════════════════════════════
   08 — LES AFFICHES VIVANTES (les mêmes fichiers que l'app)
   ═════════════════════════════════════════════════════════════════ */
function vivantes() {
  const scene = $("#vivante-scene");
  const fichiers = ["../assets/affiches/scrap-live.svg", "../assets/affiches/terrain-vague.svg"];
  const cache = fichiers.map((f) => fetch(f).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }));
  cache.forEach((c) => c.catch(() => {}));
  let actuelle = 0, vue = false, jeton = 0, finReveil = null;
  const reveiller = () => {
    clearTimeout(finReveil);
    scene.classList.remove("reveil", "posee", "secousse");
    void scene.offsetWidth;
    scene.classList.add("reveil");
    // l'arrivée ne se rejoue pas : une fois finie, l'affiche est « posée »
    finReveil = setTimeout(() => scene.classList.add("posee"), 700);
  };
  const poser = (i) => {
    const mon = ++jeton;
    return cache[i].then((t) => {
      if (mon !== jeton) return;
      scene.innerHTML = t;
      const svg = $("svg", scene); if (svg) { svg.removeAttribute("width"); svg.removeAttribute("height"); }
      if (vue) reveiller(); else scene.classList.remove("reveil", "posee");
    }).catch(() => { if (mon === jeton) scene.innerHTML = `<p class="meta" style="color:#9A9A96">Affiche indisponible hors ligne.</p>`; });
  };
  poser(0);
  ScrollTrigger.create({ trigger: ".s-vivantes", start: "top 55%", once: true, onEnter: () => { vue = true; reveiller(); } });
  $$("#vivantes-choix [data-vivante]").forEach((b) => b.addEventListener("click", () => {
    const i = +b.dataset.vivante; if (i === actuelle) return;
    actuelle = i;
    $$("#vivantes-choix .puce").forEach((x) => x.classList.toggle("active", x === b));
    gsap.killTweensOf(scene);
    gsap.to(scene, { opacity: 0, scale: 0.96, duration: 0.22, ease: "power2.in", onComplete: () => {
      poser(i).then(() => gsap.to(scene, { opacity: 1, scale: 1, duration: 0.4, ease: "expo.out" }));
    } });
  }));
  // la souris joue le rôle du téléphone qu'on penche
  const racine = document.documentElement;
  const px = { x: 0, y: 0 };
  const pxTo = gsap.quickTo(px, "x", { duration: 0.6, ease: "power3", onUpdate: () => racine.style.setProperty("--px", px.x.toFixed(3)) });
  const pyTo = gsap.quickTo(px, "y", { duration: 0.6, ease: "power3", onUpdate: () => racine.style.setProperty("--py", px.y.toFixed(3)) });
  $(".s-vivantes").addEventListener("pointermove", (e) => { pxTo((e.clientX / innerWidth - 0.5) * 2); pyTo((e.clientY / innerHeight - 0.5) * 2); });
  let finSecousse = null;
  scene.addEventListener("click", () => {
    if (!scene.classList.contains("posee")) return;
    clearTimeout(finSecousse);
    scene.classList.remove("secousse"); void scene.offsetWidth; scene.classList.add("secousse");
    pluieEtoiles(scene, 18, "#fff", 280);
    finSecousse = setTimeout(() => scene.classList.remove("secousse"), 900);
  });
}

/* ═════════════════════════════════════════════════════════════════
   09 — LES ENGAGEMENTS : lignes qui montent, tampons qui tombent
   ═════════════════════════════════════════════════════════════════ */
function principes() {
  $$(".principe").forEach((p) => {
    const s = new SplitText(p, { type: "lines", linesClass: "ligne-int", mask: "lines" });
    gsap.from(s.lines, { yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.08, scrollTrigger: { trigger: p, start: "top 88%" } });
  });
  const phrases = ["Sors", "Capture-les", "Colle-les", "Ta ville en morceaux", "Belleville", "Ménilmontant", "Oberkampf", "Jourdain", "Couronnes", "Pyrénées"];
  const piste = $("#defilant");
  piste.innerHTML = phrases.concat(phrases).map((p) => `<span>${p}</span>`).join("");
  const boucle = gsap.to(piste, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
  ScrollTrigger.create({
    trigger: ".defilant", start: "top bottom", end: "bottom top",
    onUpdate: (st) => { const v = st.getVelocity() / 300; gsap.to(boucle, { timeScale: clamp(1 + Math.abs(v), 1, 6) * (v < 0 ? -1 : 1), duration: 0.2, overwrite: true }); gsap.to(boucle, { timeScale: 1, duration: 1.2, delay: 0.2 }); },
  });
}

/* ═════════════════════════════════════════════════════════════════
   10 — TÉLÉCHARGER : le logo s'assemble à coups de papier
   ═════════════════════════════════════════════════════════════════ */
function telecharger() {
  const logo = $("#final-logo");
  logo.innerHTML = "SCRAP".split("").map((l) => `<span class="lettre" data-curseur="Pousse">${l}</span>`).join("") + '<i class="carre"></i>';
  const lettres = $$(".lettre", logo);
  gsap.from(lettres, { y: () => -innerHeight * hasard(0.6, 1), rotation: () => hasard(-60, 60), opacity: 0, duration: 1, ease: "claque", stagger: { each: 0.08, from: "random" }, scrollTrigger: { trigger: logo, start: "top 82%" } });
  gsap.from("#final-logo .carre", { scale: 0, duration: 0.6, ease: "back.out(4)", delay: 0.6, scrollTrigger: { trigger: logo, start: "top 82%" } });
  gsap.from([".final-accroche", ".final-actions", ".lien-discret"], { y: 30, opacity: 0, duration: 0.9, ease: "expo.out", stagger: 0.1, scrollTrigger: { trigger: ".final-accroche", start: "top 92%" } });
  lettres.forEach((l) => l.addEventListener("pointerenter", () => {
    gsap.timeline().to(l, { y: -hasard(20, 50), rotation: hasard(-14, 14), duration: 0.25, ease: "power3.out" }).to(l, { y: 0, rotation: 0, duration: 0.7, ease: "elastic.out(1,.4)" });
  }));
  // la modale
  const modale = $("#modale");
  const ouvrir = () => { modale.classList.add("ouverte"); modale.setAttribute("aria-hidden", "false"); if (lenis) lenis.stop(); };
  const fermer = () => { modale.classList.remove("ouverte"); modale.setAttribute("aria-hidden", "true"); if (lenis) lenis.start(); };
  $$("[data-telecharger]").forEach((b) => b.addEventListener("click", ouvrir));
  $$("[data-fermer]", modale).forEach((b) => b.addEventListener("click", fermer));
  addEventListener("keydown", (e) => { if (e.key === "Escape") { if (modale.classList.contains("ouverte")) fermer(); if (fermerPack) fermerPack(); } });
}

/* ═════════ En-tête : se cache en descendant, réapparaît en remontant */
function entete() {
  const e = $("#entete");
  let dernier = 0;
  ScrollTrigger.create({
    start: 0, end: "max",
    onUpdate: (st) => {
      const y = st.scroll();
      e.classList.toggle("fond", y > 40);
      e.classList.toggle("cache", y > dernier && y > 300);
      dernier = y;
      gsap.set(".progression i", { scaleX: st.progress });
    },
  });
  [["#capture", 0], ["#scrapbook", 1], ["#collections", 2], ["#carte", 3], ["#vivantes", 4]].forEach(([s, i]) => {
    ScrollTrigger.create({ trigger: s, start: "top 50%", end: "bottom 50%", onToggle: (st) => $$(".entete-nav a")[i].classList.toggle("actif", st.isActive) });
  });
  gsap.from(e, { yPercent: -120, duration: 1, ease: "expo.out", delay: 0.2, clearProps: "transform" });
}

/* ═════════ Démarrage */
(async function demarrer() {
  SPLIT_HERO = heroConstruire();
  manifeste();
  capture();
  rarete();
  scrapbook();
  collections();
  carte();
  vivantes();
  principes();
  telecharger();
  ScrollTrigger.refresh();
  await (document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve());
  await ouverture();
  entete();
  ScrollTrigger.refresh();
})();
