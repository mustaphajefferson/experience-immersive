/* SCRAP — vitrine v2 · l'histoire d'une affiche
 * Une seule scène 3D, fixe, pilotée par une timeline au défilement (GSAP ScrollTrigger + Lenis).
 * Le fil rouge : l'affiche « Mal de Ojo ». Elle flotte dans la ville en morceaux, se colle au mur
 * de nuit, se fait scanner, s'arrache, devient une carte holo, complète une collection, rejoint
 * ton mur, se plante sur la carte du quartier, puis reste là, à toi.
 * Le texte vit dans deux couches DOM : derrière la 3D (les géants) et devant (les titres). */
import * as THREE from "three";
import { materielAffiche, materielMur, materielPlan, eclats, textureMur, textureDos, texturePlan, caseVide } from "./gl.js";

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin, CustomEase);
history.scrollRestoration = "manual";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lisse = (t) => t * t * (3 - 2 * t);
const REDUIT = matchMedia("(prefers-reduced-motion: reduce)").matches;
let graine = 7;
const hasard = (a = 0, b = 1) => { graine = (graine * 16807) % 2147483647; return a + ((graine - 1) / 2147483646) * (b - a); };
CustomEase.create("claque", "M0,0 C0.2,0 0.25,1.25 0.5,1.05 0.7,0.95 0.85,1 1,1");

/* ═════════ Les affiches */
const HEROS = "maldeojo";
const COLLECTION = ["alta", "seb", "fiasco", "rose", "viudas", "sonda", "scrt"];
const MUR_CLES = ["rose", "citylimits", "juicy", "viudas", "skeleton", "flea", "anthem", "habitat", "seb", "white", "scrt", "colectivo", "cuba", "ozkan",
  "rexclub", "sonda", "presence", "fiasco", "mexico", "osaka", "goodroom", "organik", "alta", "different", "sanbimu", "spirito", "timetable", "kalayaan",
  "bday", "back2base", "chindi", "loquita", "icesea", "saturday"];
const IMG = (k) => `../assets/affiches/${k}.jpg`;

/* ═════════ Les temps du récit (en écrans de défilement) */
const T = { ville: 0, passes: 1.0, constat: 2.4, sauf: 5.0, scan: 7.0, arrache: 10.0, rarete: 12.6, collection: 15.4, mur: 18.4, sortir: 21.0, fin: 24.4, FIN: 27.2 };
const CHAPITRES = [["ville", "La ville"], ["constat", "Le constat"], ["sauf", "Le regard"], ["scan", "Le scan"], ["arrache", "Le scrap"], ["rarete", "La rareté"], ["collection", "Collections"], ["mur", "Ton mur"], ["sortir", "Sortir"], ["fin", "À toi"]];
const ECRAN = 0.9; // hauteur d'un temps, en hauteur d'écran

/* ═════════ Rendu */
const canvas = $("#gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 200);
const ANISO = renderer.capabilities.getMaxAnisotropy();

/* ═════════ État animé par la timeline */
const cam = { x: 0, y: 0, z: 12, lx: 0, ly: 0, lz: 0, par: 1, roll: 0 };
const monde = { nuit: 0, mur: 0, grisX: -30, dim: 0, chute: 0, lumAuto: 0, apparition: 0 };
const h = { libre: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, curl: 0, wave: 0, scan: 0, scanOn: 0, lock: 0, holo: 0, dos: 0, flash: 0, glow: 0, couleur: 0, tilt: 0, spin: 0 };
const det = { v: 0, d: 0, lock: 0 };
const fx = { eclats: 0, plan: 0, planVis: 0, route: 0, toi: 0, cible: 0, scotch: 0, caseVide: 0 };

/* ═════════ Chargement */
const gestion = new THREE.LoadingManager();
const chargeur = new THREE.TextureLoader(gestion);
const textures = {};
const aCharger = [...new Set([HEROS, ...COLLECTION, ...MUR_CLES])];
const compte = { n: 0 };
gestion.onProgress = (u, fait, total) => gsap.to(compte, { n: (fait / total) * 100, duration: 0.5, overwrite: true, onUpdate: () => {
  $("#chargeur-n").textContent = String(Math.round(compte.n)).padStart(3, "0");
  gsap.set("#chargeur-barre", { scaleX: compte.n / 100 });
} });
const charge = new Promise((ok) => { gestion.onLoad = ok; gestion.onError = () => {}; });
aCharger.forEach((k) => {
  textures[k] = chargeur.load(IMG(k), (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; });
});
const ratios = fetch("../assets/affiches/affiches.json").then((r) => r.json()).catch(() => ({}));
const polices = Promise.race([document.fonts.load("600 40px Inter").then(() => document.fonts.ready), new Promise((r) => setTimeout(r, 2500))]);

Promise.all([charge, ratios, polices]).then(([, json]) => demarrer(json));

/* ═════════════════════════════════════════════════════════════════ */
function demarrer(json) {
  const RATIO = (k) => (json[k] && json[k].ratio) || 0.75;

  /* ─── Le mur */
  const mur = new THREE.Mesh(new THREE.PlaneGeometry(44, 11), materielMur(textureMur()));
  mur.position.set(-1, 0, -0.05);
  mur.material.uniforms.uMap.value.wrapS = THREE.RepeatWrapping;
  mur.renderOrder = -1;
  scene.add(mur);

  /* ─── Les affiches du mur : un nuage au début, un collage à la fin */
  const affiches = [];
  const zoneTitre = (x, y, z) => Math.abs(x / (12 - z)) < 0.42 && Math.abs(y / (12 - z)) < 0.2;
  const nuage = () => {
    let x, y, z, i = 0;
    do { x = hasard(-10, 10); y = hasard(-5.5, 5.5); z = hasard(-9, 7.5); i++; } while ((zoneTitre(x, y, z) || Math.abs(x / (12 - z)) > 0.62) && i < 60);
    return { x, y, z, rx: hasard(-0.6, 0.6), ry: hasard(-0.9, 0.9), rz: hasard(-0.7, 0.7) };
  };
  // le collage : des colonnes serrées, deux ou trois affiches par colonne, qui se chevauchent
  const fentes = [];
  for (let x = -16.5; x < 15; x += hasard(1.15, 1.5)) {
    const n = hasard() < 0.5 ? 2 : 3;
    for (let j = 0; j < n; j++) {
      const y = n === 2 ? (j ? -1.05 : 1.05) + hasard(-0.25, 0.25) : (j - 1) * 2.0 + hasard(-0.2, 0.2);
      if (x > 1.6 && x < 4.4 && Math.abs(y - 0.15) < 1.6) continue; // la place de l'affiche héros
      fentes.push({ x: x + hasard(-0.2, 0.2), y, h: hasard(1.55, 2.05), rz: hasard(-0.06, 0.06) });
    }
  }
  fentes.forEach((f, i) => {
    const k = MUR_CLES[i % MUR_CLES.length], r = RATIO(k);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(f.h * r, f.h, 8, 8), materielAffiche(textures[k], f.h * r, f.h));
    scene.add(m);
    affiches.push({ m, k, t: 0, app: 0, nuage: nuage(), mur: { x: f.x, y: f.y, z: 0.001 + (i % 7) * 0.004, rx: 0, ry: 0, rz: f.rz }, phase: hasard(0, 6.28), delai: hasard(0, 0.45), tourne: hasard(-2, 2) });
  });

  /* ─── L'affiche héros */
  const HH = 2.0, HW = HH * RATIO(HEROS);
  const heros = new THREE.Mesh(new THREE.PlaneGeometry(HW, HH, 56, 56), materielAffiche(textures[HEROS], HW, HH));
  heros.material.uniforms.uDos.value = textureDos({ num: "N° 004", titre: "Mal de Ojo", lieu: "Rue Ramponeau, Paris 20e", palier: "Mythique", rang: "4e à l'avoir capturée", date: "17.11.26" });
  heros.renderOrder = 5;
  scene.add(heros);
  const hp = { t: 0, app: 0, nuage: { x: 4.6, y: -2.3, z: 3.5, rx: 0.3, ry: -0.5, rz: 0.25 }, mur: { x: 3, y: 0.15, z: 0.06, rx: 0, ry: 0, rz: -0.02 }, phase: 1 };
  const HEROS_MUR = hp.mur;

  /* ─── La collection Concerts (7 cartes) + leurs places : grille, mur, carte */
  const CH = 1.75;
  // la grille de la collection occupe la droite ; le titre et le compteur restent à gauche
  const GRILLE = [[-2.4, 0.75], [-0.8, 0.75], [0.8, 0.75], [2.4, 0.75], [-2.4, -1.35], [-0.8, -1.35], [0.8, -1.35], [2.4, -1.35]].map(([x, y]) => [x + 1.95, y]);
  // le mur perso laisse le coin bas gauche au texte
  const MURPERSO = [[-3.5, 1.55, -0.1, 0.92], [-1.55, 1.75, 0.07, 0.88], [0.45, 1.45, -0.05, 0.95], [2.5, 1.7, 0.09, 0.9], [4.35, 1.3, -0.07, 0.92], [1.3, -0.75, 0.08, 0.95], [4.4, -0.95, -0.06, 0.9], [2.85, -0.85, -0.04, 1.08]];
  const PW = 14, PD = 14 * (780 / 1000), PY = -1.6;
  const versPlan = (px, py) => [(px / 1000 - 0.5) * PW, (py / 780 - 0.5) * PD];
  const EPINGLES = [[310, 300], [880, 220], [372, 520], [690, 470], [905, 560], [250, 420], [800, 680], [470, 330]];
  const cartes = COLLECTION.map((k, i) => {
    const r = RATIO(k), m = new THREE.Mesh(new THREE.PlaneGeometry(CH * r, CH, 10, 10), materielAffiche(textures[k], CH * r, CH));
    m.material.uniforms.uAlpha.value = 0;
    scene.add(m);
    const a = hasard(0, 6.28);
    return { m, k, x: Math.cos(a) * 11, y: Math.sin(a) * 7, z: hasard(-6, 3), rx: hasard(-1.5, 1.5), ry: hasard(-1.5, 1.5), rz: hasard(-1, 1), s: 1, a: 0, i };
  });

  /* ─── Scotchs (sur le mur perso) */
  const matScotch = new THREE.MeshBasicMaterial({ color: 0xE9DFC4, transparent: true, opacity: 0, depthWrite: false });
  const scotcher = (m, w, hh) => {
    [[-w * 0.32, hh * 0.5, 0.5], [w * 0.3, -hh * 0.5, -0.4]].forEach(([x, y, r]) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.15), matScotch);
      s.position.set(x, y, 0.01); s.rotation.z = r + hasard(-0.15, 0.15); m.add(s);
    });
  };
  cartes.forEach((c) => scotcher(c.m, CH * RATIO(c.k), CH));
  scotcher(heros, HW, HH);

  /* ─── Case vide, éclats */
  const vide = caseVide(CH * 0.76, CH);
  vide.position.set(GRILLE[7][0], GRILLE[7][1], 0);
  scene.add(vide);
  const burst = eclats(160);
  burst.position.set(GRILLE[7][0], GRILLE[7][1], 0.2);
  scene.add(burst);

  /* ─── Le plan du quartier, toi, la cible, le chemin */
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(PW, PD), materielPlan(texturePlan()));
  plan.rotation.x = -Math.PI / 2; plan.position.y = PY;
  plan.material.uniforms.uCentre.value.set(0.3, 1 - 470 / 780);
  plan.material.uniforms.uVis.value = 0;
  scene.add(plan);
  const [tx, tz] = versPlan(300, 470);
  const toi = new THREE.Group();
  const disque = new THREE.Mesh(new THREE.CircleGeometry(0.15, 40), new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0 }));
  const onde = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.235, 48), new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0 }));
  [disque, onde].forEach((o) => { o.rotation.x = -Math.PI / 2; toi.add(o); });
  toi.position.set(tx, PY + 0.01, tz);
  scene.add(toi);
  const route = [[300, 470], [362, 462], [395, 410], [412, 360], [418, 338], [455, 330], [478, 292], [510, 266], [560, 254], [600, 248], [600, 232]].map(([a, b]) => { const [x, z] = versPlan(a, b); return new THREE.Vector3(x, PY + 0.03, z); });
  const courbe = new THREE.CatmullRomCurve3(route, false, "catmullrom", 0.2);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(courbe, 240, 0.04, 8), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
  const TUBE_N = tube.geometry.index.count;
  tube.geometry.setDrawRange(0, 0);
  scene.add(tube);
  const [cx, cz] = versPlan(600, 205);
  const cible = new THREE.Group();
  const cibleCadre = caseVide(0.42, 0.56);
  cibleCadre.material.color.set(0xff0000);
  cibleCadre.position.y = 0.28;
  const cibleCube = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0 }));
  cibleCube.position.y = 0.8;
  cible.add(cibleCadre, cibleCube);
  cible.position.set(cx, PY, cz);
  scene.add(cible);

  /* ═════════ Les textes */
  const lignes = (el) => new SplitText(el, { type: "lines", mask: "lines", linesClass: "ligne-int" }).lines;
  const lettres = (el) => new SplitText($$(".ligne", el), { type: "chars", charsClass: "lettre" }).chars;
  const TX = {
    ville: lettres($("#t-ville")), passes: lignes($("#t-passes")), plus: lignes($("#t-plus")), mots: $$("#t-mots span"),
    sauf: lettres($("#t-sauf")), oeil: lignes($("#t-oeil")), arrache: lettres($("#t-arrache")), atoi: lignes($("#t-atoi")),
    rarete: lignes($("#t-rarete")), collection: lignes($("#t-collection")), mur: lignes($("#t-mur")), sortir: lignes($("#t-sortir")), fin: lignes($("#t-fin")),
  };
  const sec = (n) => $(`.chap[data-chap="${n}"]`);

  /* ═════════ Sommaire */
  const sommaire = $("#sommaire");
  sommaire.innerHTML = CHAPITRES.map(([id, nom], i) => `<button data-aller="${id}" data-curseur="${String(i + 1).padStart(2, "0")} ${nom}"><i></i><span>${String(i + 1).padStart(2, "0")} ${nom}</span></button>`).join("");
  const boutonsSommaire = $$("button", sommaire);

  /* ═════════ La timeline du récit */
  const histoire = $("#histoire");
  histoire.style.height = `${(T.FIN * ECRAN + 1) * 100}vh`;
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" } });
  const ROOT = document.documentElement;
  const ENCRE_CLAIRE = { "--encre": "#F2F1EC", "--encre-2": "rgba(242,241,236,.55)" };
  const ENCRE_SOMBRE = { "--encre": "#111111", "--encre-2": "rgba(17,17,17,.55)" };
  const montre = (n, t) => tl.set(sec(n), { visibility: "visible" }, t);
  const cache = (n, t) => tl.set(sec(n), { visibility: "hidden" }, t);
  const entre = (els, t, d = 0.55, st = 0.07) => tl.fromTo(els, { yPercent: 115 }, { yPercent: 0, duration: d, stagger: st, ease: "power3.out", immediateRender: false }, t);
  const sort = (els, t, d = 0.4, st = 0.04) => tl.to(els, { yPercent: -115, duration: d, stagger: st, ease: "power2.in" }, t);
  // les fonds changent par rideaux : un cercle qui s'ouvre, un mur qui monte…
  const rideau = (id, de, vers, t, d = 0.8) => tl.set(id, { visibility: "visible" }, t)
    .fromTo(id, { clipPath: de }, { clipPath: vers, duration: d, ease: "power3.inOut", immediateRender: false }, t);

  // 01 — LA VILLE : le nuage d'affiches se colle au mur
  tl.set(sec("ville"), { visibility: "visible" }, 0)
    .to(TX.ville, { yPercent: -115, duration: 0.45, stagger: 0.012, ease: "power2.in" }, 0.2)
    .to(".chap-ville .surtitre, .chap-ville .sous", { opacity: 0, duration: 0.3 }, 0.2)
    .set(sec("ville"), { visibility: "hidden" }, 0.7)
    .to(affiches, { t: 1, duration: 1.0, stagger: { each: 0.025, from: "random" }, ease: "power3.inOut" }, 0.3)
    .to(hp, { t: 1, duration: 1.0, ease: "power3.inOut" }, 0.9)
    .to(cam, { x: -5.2, y: 0, z: 7.4, lx: -5.2, ly: 0, lz: 0, duration: 1.9, ease: "power2.inOut" }, 0.35)
    .to(monde, { mur: 1, duration: 0.8, ease: "none" }, 0.9)
    .to(monde, { nuit: 1, duration: 1.2, ease: "none" }, 0.8);
  montre("passes", T.passes + 0.3);
  entre(TX.passes, T.passes + 0.3, 0.6, 0.08);
  sort(TX.passes, T.constat + 0.15);
  cache("passes", T.constat + 0.65);

  // 02 — LE CONSTAT : travelling le long du mur, les affiches perdent leur couleur
  tl.to(cam, { x: 1.2, z: 6.9, lx: 1.4, duration: 2.6, ease: "sine.inOut" }, T.constat)
    .to(monde, { nuit: 0.74, duration: 0.6, ease: "none" }, T.constat)
    .to(monde, { grisX: 16, duration: 2.3, ease: "none" }, T.constat + 0.2);
  montre("constat", T.constat + 0.3);
  tl.fromTo(TX.mots, { yPercent: 120, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.35, stagger: 0.28, ease: "back.out(2)", immediateRender: false }, T.constat + 0.35);
  entre(TX.plus, T.constat + 1.55, 0.6);
  tl.to(TX.mots, { opacity: 0.25, duration: 0.3, stagger: 0.03 }, T.constat + 1.65);
  sort(TX.plus, T.sauf - 0.25);
  tl.to(TX.mots, { yPercent: -120, opacity: 0, duration: 0.3, stagger: 0.03, ease: "power2.in" }, T.sauf - 0.3);
  cache("constat", T.sauf + 0.2);

  // 03 — SAUF UNE : la seule affiche qui garde ses couleurs, et la lumière qui va vers elle
  tl.to(h, { couleur: 1, duration: 0.6, ease: "power2.out" }, T.sauf)
    .to(h, { glow: 1, duration: 0.3, ease: "power2.out" }, T.sauf + 0.1)
    .to(h, { glow: 0.25, duration: 0.6 }, T.sauf + 0.45)
    .to(monde, { dim: 0.6, lumAuto: 1, duration: 0.9 }, T.sauf)
    .to(cam, { x: 1.5, y: 0.1, z: 5.6, lx: 2.25, ly: 0.12, duration: 1.8, ease: "power3.inOut" }, T.sauf + 0.1);
  montre("sauf", T.sauf + 0.2);
  tl.fromTo(TX.sauf, { yPercent: 115 }, { yPercent: 0, duration: 0.6, stagger: 0.04, ease: "expo.out", immediateRender: false }, T.sauf + 0.2);
  entre(TX.oeil, T.sauf + 0.6);
  tl.to(TX.sauf, { yPercent: -115, duration: 0.4, stagger: 0.02, ease: "power2.in" }, T.scan - 0.35);
  sort(TX.oeil, T.scan - 0.35);
  cache("sauf", T.scan + 0.1);

  // 04 — LE SCAN : le viseur cherche les bords, la grille descend, ça se verrouille, flash
  tl.to(cam, { x: 1.9, y: 0.05, z: 4.3, lx: 3, ly: 0.15, par: 0.25, duration: 1.1, ease: "power3.inOut" }, T.scan)
    .to(monde, { dim: 0.78, duration: 0.6 }, T.scan)
    .to(h, { glow: 0, duration: 0.3 }, T.scan)
    .set("#viseur", { visibility: "visible" }, T.scan + 0.15)
    .fromTo(".viseur-cadre i, .viseur-haut, .viseur-tiers", { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: 0.35, stagger: 0.03, ease: "power3.out", immediateRender: false }, T.scan + 0.15)
    .to(det, { v: 1, duration: 0.2 }, T.scan + 0.4)
    .to(det, { d: 1, duration: 1.2, ease: "none" }, T.scan + 0.4)
    .to(h, { scanOn: 1, duration: 0.15 }, T.scan + 0.6)
    .to(h, { scan: 1, duration: 1.1, ease: "none" }, T.scan + 0.6)
    .to(det, { lock: 1, duration: 0.3, ease: "back.out(2)" }, T.scan + 1.6)
    .to(h, { lock: 1, duration: 0.2 }, T.scan + 1.7)
    .to("#flash", { opacity: 1, duration: 0.05, ease: "none" }, T.scan + 2.0)
    .to(h, { flash: 1, duration: 0.05, ease: "none" }, T.scan + 2.0)
    .to("#flash", { opacity: 0, duration: 0.45, ease: "power2.out" }, T.scan + 2.05)
    .to(h, { flash: 0, scanOn: 0, lock: 0, duration: 0.4, ease: "power2.out" }, T.scan + 2.05)
    .to(det, { v: 0, duration: 0.2 }, T.scan + 2.05)
    .to(".viseur-resultat", { opacity: 1, duration: 0.2 }, T.scan + 2.1)
    .fromTo("#v-num", { scrambleText: { text: "N° ???", chars: "0123456789" } }, { scrambleText: { text: "N° 004", chars: "0123456789" }, duration: 0.45, ease: "none", immediateRender: false }, T.scan + 2.1)
    .to(".viseur-cadre i, .viseur-haut, .viseur-tiers, .viseur-resultat", { opacity: 0, duration: 0.3 }, T.arrache - 0.3)
    .set("#viseur", { visibility: "hidden" }, T.arrache);

  // 05 — ARRACHE : le papier se décolle, le mur tombe dans le noir, le fond devient papier
  montre("arrache", T.arrache);
  tl.fromTo(TX.arrache, { yPercent: 115 }, { yPercent: 0, duration: 0.45, stagger: 0.03, ease: "expo.out", immediateRender: false }, T.arrache)
    .to(TX.arrache, { yPercent: -115, duration: 0.35, stagger: 0.015, ease: "power2.in" }, T.arrache + 0.75)
    .to(h, { curl: 0.58, wave: 0.3, duration: 0.85, ease: "power1.inOut" }, T.arrache + 0.02)
    .to(cam, { x: 2.1, y: 0.2, z: 5.4, lx: 2.6, ly: 0.3, duration: 0.9 }, T.arrache)
    .set(h, { libre: 1, ...HEROS_MUR, s: 1 }, T.arrache + 0.85)
    .to(h, { x: 2.3, y: 0.7, z: 1.9, rx: -0.45, ry: 0.7, rz: 0.35, curl: 0, wave: 1, duration: 0.9, ease: "power2.out" }, T.arrache + 0.85)
    .to(monde, { chute: 1, duration: 1.5, ease: "none" }, T.arrache + 0.9)
    .to(monde, { mur: 0, nuit: 0, dim: 0, duration: 0.8, ease: "none" }, T.arrache + 1.0);
  cache("arrache", T.arrache + 1.25);
  rideau("#r-papier", "circle(0% at 62% 42%)", "circle(150% at 62% 42%)", T.arrache + 1.05, 0.9);
  tl.to(ROOT, { ...ENCRE_SOMBRE, duration: 0.5, ease: "none" }, T.arrache + 1.3)
    .to("#vignette", { opacity: 0, duration: 0.8 }, T.arrache + 1.1)
    .to(cam, { x: 0, y: 0, z: 6, lx: 0, ly: 0, lz: 0, par: 0.5, duration: 1.4, ease: "power3.inOut" }, T.arrache + 1.2)
    .to(h, { x: 1.55, y: 0.1, z: 0, rx: 0, ry: -0.25, rz: 0.04, s: 1.2, wave: 0.15, duration: 1.4, ease: "power3.inOut" }, T.arrache + 1.75);
  montre("atoi", T.arrache + 1.6);
  entre(TX.atoi, T.arrache + 1.65);
  sort(TX.atoi, T.rarete + 0.05);
  cache("atoi", T.rarete + 0.5);

  // 06 — LA RARETÉ : la carte devient holo, se retourne, le numéro géant derrière
  tl.to(h, { holo: 1, dos: 1, wave: 0, duration: 0.6 }, T.rarete)
    .to(h, { x: 0.5, y: -0.05, ry: 0, rz: 0, s: 1.15, duration: 0.8, ease: "power3.inOut" }, T.rarete)
    .to(h, { tilt: 1, duration: 0.4 }, T.rarete + 0.2)
    .set("#geant-num", { visibility: "visible" }, T.rarete + 0.1)
    .fromTo("#geant-num span", { scale: 1.25, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.8, ease: "power3.out", immediateRender: false }, T.rarete + 0.1)
    .to(h, { ry: Math.PI, duration: 0.7, ease: "power3.inOut" }, T.rarete + 0.85)
    .to(h, { ry: Math.PI * 2, duration: 0.7, ease: "power3.inOut" }, T.rarete + 1.9)
    .set(h, { ry: 0 }, T.rarete + 2.62);
  montre("rarete", T.rarete + 0.15);
  entre(TX.rarete, T.rarete + 0.2);
  tl.fromTo("#paliers li", { x: 40, opacity: 0 }, { x: 0, opacity: (i) => (i ? 0.4 : 1), duration: 0.4, stagger: 0.08, ease: "power3.out", immediateRender: false }, T.rarete + 0.35)
    .fromTo(".chap-rarete .sous-l, #indice-holo", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4, immediateRender: false }, T.rarete + 0.4);
  sort(TX.rarete, T.collection - 0.3);
  tl.to("#paliers li, .chap-rarete .sous-l, #indice-holo", { opacity: 0, duration: 0.3 }, T.collection - 0.3)
    .to("#geant-num span", { scale: 0.85, opacity: 0, duration: 0.5, ease: "power2.in" }, T.collection - 0.35)
    .set("#geant-num", { visibility: "hidden" }, T.collection + 0.2);
  cache("rarete", T.collection + 0.1);

  // 07 — LES COLLECTIONS : les sept autres arrivent, la case vide attend, la carte s'y range
  tl.to(h, { tilt: 0, holo: 0.35, duration: 0.4 }, T.collection)
    .to(cam, { x: 0, y: -0.25, z: 10.8, lx: 0, ly: -0.25, par: 0.6, duration: 1.1, ease: "power3.inOut" }, T.collection)
    .to(h, { x: 1.2, y: 0.2, z: 2.2, s: 1.0, duration: 0.8 }, T.collection);
  cartes.forEach((c, i) => {
    const [gx, gy] = GRILLE[i];
    tl.to(c, { a: 1, duration: 0.1, ease: "none" }, T.collection + 0.2 + i * 0.11)
      .to(c, { x: gx, y: gy, z: 0, rx: 0, ry: 0, rz: 0, duration: 0.85, ease: "power3.out" }, T.collection + 0.2 + i * 0.11);
  });
  tl.to(fx, { caseVide: 1, duration: 0.3 }, T.collection + 1.2)
    .to(h, { keyframes: [{ x: 2.6, y: 1.4, z: 1.8, rz: -0.35, duration: 0.45, ease: "power2.out" }, { x: GRILLE[7][0], y: GRILLE[7][1], z: 0.05, rz: 0, s: 0.875, duration: 0.5, ease: "power3.in" }] }, T.collection + 1.45)
    .to(fx, { caseVide: 0, duration: 0.1 }, T.collection + 2.35)
    .to(fx, { eclats: 1, duration: 0.8, ease: "none" }, T.collection + 2.38)
    .to(h, { s: 0.96, duration: 0.08, yoyo: true, repeat: 1, ease: "power1.out" }, T.collection + 2.42);
  montre("collection", T.collection + 0.2);
  entre(TX.collection, T.collection + 0.25);
  tl.fromTo(".chap-collection .compteur > span.mono, .compteur-n", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.08, immediateRender: false }, T.collection + 0.35)
    .to("#compteur-n", { scrambleText: { text: "8", chars: "0123456789" }, duration: 0.15, ease: "none" }, T.collection + 2.38)
    .fromTo("#badge", { opacity: 0, scale: 2.2, rotation: -24 }, { opacity: 1, scale: 1, rotation: -6, duration: 0.3, ease: "claque", immediateRender: false }, T.collection + 2.45);
  sort(TX.collection, T.mur - 0.15);
  tl.to(".chap-collection .compteur", { opacity: 0, duration: 0.3 }, T.mur - 0.15);
  cache("collection", T.mur + 0.3);

  // 08 — TON MUR : tout passe en rouge, les cartes se scotchent en collage
  rideau("#r-rouge", "inset(100% 0% 0% 0%)", "inset(0% 0% 0% 0%)", T.mur, 0.6);
  tl.to(ROOT, { "--encre": "#FFFFFF", "--encre-2": "rgba(255,255,255,.72)", duration: 0.4, ease: "none" }, T.mur)
    .to(h, { holo: 0.15, duration: 0.4 }, T.mur)
    .set("#geant-mur", { visibility: "visible" }, T.mur + 0.1)
    .fromTo("#geant-mur span", { xPercent: 30, opacity: 0 }, { xPercent: -8, opacity: 1, duration: 2.4, ease: "none", immediateRender: false }, T.mur + 0.1)
    .to(cam, { x: 1.4, y: 0.5, z: 9.6, lx: 0.2, ly: 0, par: 1, duration: 1.2, ease: "power3.inOut" }, T.mur)
    .to(cam, { x: -1.3, y: -0.3, z: 9.2, lx: -0.2, duration: 1.4, ease: "sine.inOut" }, T.mur + 1.2);
  [...cartes, null].forEach((c, i) => {
    const [x, y, r, s] = MURPERSO[i];
    tl.to(c || h, { x, y, z: 0.02 * i, rx: 0, ry: 0, rz: r, s: c ? s : (s * CH) / HH, duration: 0.9, ease: "power3.inOut" }, T.mur + 0.15 + i * 0.07);
  });
  tl.to(fx, { scotch: 1, duration: 0.4 }, T.mur + 1.05);
  montre("mur", T.mur + 0.5);
  entre(TX.mur, T.mur + 0.55);
  tl.fromTo(".chap-mur .sous-l", { opacity: 0 }, { opacity: 1, duration: 0.4, immediateRender: false }, T.mur + 0.8);
  sort(TX.mur, T.sortir - 0.25);
  tl.to(".chap-mur .sous-l", { opacity: 0, duration: 0.25 }, T.sortir - 0.25)
    .to("#geant-mur span", { opacity: 0, duration: 0.3 }, T.sortir - 0.2)
    .set("#geant-mur", { visibility: "hidden" }, T.sortir + 0.1);
  cache("mur", T.sortir + 0.2);

  // 09 — SORTIR : on bascule au-dessus du quartier, les scraps se plantent sur la carte
  rideau("#r-plan", "inset(0% 0% 100% 0%)", "inset(0% 0% 0% 0%)", T.sortir, 0.7);
  tl.to(ROOT, { ...ENCRE_SOMBRE, duration: 0.4, ease: "none" }, T.sortir)
    .to(fx, { scotch: 0, duration: 0.3 }, T.sortir)
    .to(cam, { x: 0.4, y: 6.4, z: 6.4, lx: 0.4, ly: PY, lz: -0.7, par: 0.35, duration: 1.3, ease: "power3.inOut" }, T.sortir)
    .to(fx, { planVis: 1, duration: 0.3 }, T.sortir + 0.4)
    .to(fx, { plan: 1, duration: 1.2, ease: "power2.out" }, T.sortir + 0.5);
  [...cartes, null].forEach((c, i) => {
    const [x, z] = versPlan(...EPINGLES[i]);
    const HAUT = c ? 0.82 : 1.0; // hauteur d'une épingle sur le plan (la tienne un peu plus grande)
    tl.to(c || h, { keyframes: [{ y: 3.2 + i * 0.1, duration: 0.45, ease: "power2.out" }, { x, z, y: PY + HAUT * 0.46, s: HAUT / (c ? CH : HH), rx: -0.55, ry: 0, rz: 0, duration: 0.55, ease: "bounce.out" }] }, T.sortir + 0.25 + i * 0.08);
  });
  tl.to(fx, { toi: 1, duration: 0.3, ease: "back.out(2)" }, T.sortir + 1.5)
    .to(fx, { route: 1, duration: 1.0, ease: "power1.inOut" }, T.sortir + 1.7)
    .to(fx, { cible: 1, duration: 0.3, ease: "back.out(2)" }, T.sortir + 2.5);
  montre("sortir", T.sortir + 0.4);
  entre(TX.sortir, T.sortir + 0.45);
  tl.fromTo("#fiche", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out", immediateRender: false }, T.sortir + 2.55);
  sort(TX.sortir, T.fin - 0.2);
  tl.to("#fiche", { opacity: 0, duration: 0.25 }, T.fin - 0.2);
  cache("sortir", T.fin + 0.25);

  // 10 — À TOI : la nuit revient, il ne reste que ta carte, holo, et le logo derrière
  rideau("#r-nuit", "circle(0% at 50% 50%)", "circle(150% at 50% 50%)", T.fin, 0.8);
  tl.to(ROOT, { ...ENCRE_CLAIRE, duration: 0.5, ease: "none" }, T.fin)
    .to("#vignette", { opacity: 1, duration: 0.6 }, T.fin)
    .to(fx, { planVis: 0, toi: 0, cible: 0, duration: 0.5 }, T.fin)
    .to(fx, { route: 0, duration: 0.5, ease: "power2.in" }, T.fin)
    .to(cartes, { a: 0, y: "-=1.5", duration: 0.6, stagger: 0.04, ease: "power2.in" }, T.fin)
    .to(cam, { x: 0, y: 0, z: 6.6, lx: 0, ly: 0, lz: 0, par: 0.6, duration: 1.3, ease: "power3.inOut" }, T.fin + 0.1)
    .to(h, { x: 1.75, y: 0.05, z: 0, rx: 0, ry: 0, rz: 0, s: 1.05, holo: 1, duration: 1.3, ease: "power3.inOut" }, T.fin + 0.25)
    .to(h, { tilt: 1, spin: 1, duration: 0.6 }, T.fin + 1.2)
    .set("#geant-logo", { visibility: "visible" }, T.fin + 0.6)
    .fromTo("#geant-logo span", { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, ease: "expo.out", immediateRender: false }, T.fin + 0.6);
  montre("fin", T.fin + 1.0);
  entre(TX.fin, T.fin + 1.05);
  tl.fromTo(".fin-actions, .engagement", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.1, immediateRender: false }, T.fin + 1.3)
    .to({}, { duration: 0.01 }, T.FIN);

  /* ─── Le défilement pilote la timeline */
  const st = ScrollTrigger.create({ trigger: histoire, start: "top top", end: "bottom bottom", scrub: REDUIT ? true : 1.1, animation: tl });
  const yDe = (t) => st.start + (t / T.FIN) * (st.end - st.start);

  /* ═════════ Souris, lampe, vitesse */
  const souris = { x: 0, y: 0, sx: 0, sy: 0, px: innerWidth / 2, py: innerHeight / 2 };
  addEventListener("pointermove", (e) => { souris.x = (e.clientX / innerWidth) * 2 - 1; souris.y = -((e.clientY / innerHeight) * 2 - 1); souris.px = e.clientX; souris.py = e.clientY; });
  const lampe = new THREE.Vector2(), rayon = new THREE.Raycaster(), ndc = new THREE.Vector2(), murPlan = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3();
  let vitesse = 0;

  /* ═════════ Viseur : le cadre suit les quatre coins de l'affiche à l'écran */
  const vZone = $(".v-zone"), vCoins = $(".v-coins"), vStatut = $("#v-statut");
  const COINS = [[-HW / 2, HH / 2], [HW / 2, HH / 2], [HW / 2, -HH / 2], [-HW / 2, -HH / 2]].map(([a, b]) => new THREE.Vector3(a, b, 0));
  const LACHE = [[-0.32, -0.2], [0.3, -0.28], [0.36, 0.22], [-0.24, 0.3]];
  let statut = "";
  const viseur = () => {
    const s = tl.time() > T.scan + 2.0 ? "Capturé" : det.lock > 0.6 ? "Bords trouvés · ne bouge plus" : det.d > 0.55 ? "Presque…" : "Recherche des bords…";
    if (s !== statut) { statut = s; vStatut.textContent = s; }
    if (det.v < 0.001) { vZone.style.opacity = 0; vCoins.style.opacity = 0; return; }
    vZone.style.opacity = det.v; vCoins.style.opacity = det.v;
    const E = COINS.map((c) => { const p = c.clone().applyMatrix4(heros.matrixWorld).project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; });
    const w = Math.hypot(E[1][0] - E[0][0], E[1][1] - E[0][1]), hh = Math.hypot(E[3][0] - E[0][0], E[3][1] - E[0][1]);
    const k = 1 - Math.pow(1 - det.d, 3), tr = (1 - det.d) * 0.06;
    const P = E.map(([x, y], i) => [x + LACHE[i][0] * w * (1 - k) + Math.sin(det.d * 47 + i * 2.1) * w * tr, y + LACHE[i][1] * hh * (1 - k) + Math.cos(det.d * 39 + i * 1.3) * hh * tr]);
    vZone.setAttribute("points", P.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" "));
    vZone.style.fill = `rgba(255,0,0,${(0.06 + det.lock * 0.14).toFixed(3)})`;
    const L = 0.2 * det.lock;
    vCoins.setAttribute("d", det.lock < 0.01 ? "" : P.map((p, i) => { const a = P[(i + 3) % 4], b = P[(i + 1) % 4]; return `M${p[0] + (a[0] - p[0]) * L} ${p[1] + (a[1] - p[1]) * L}L${p[0]} ${p[1]}L${p[0] + (b[0] - p[0]) * L} ${p[1] + (b[1] - p[1]) * L}`; }).join(""));
  };

  /* ═════════ La boucle */
  const horloge = new THREE.Clock();
  const tmpV = new THREE.Vector3(), tmpL = new THREE.Vector3();
  const recul = () => clamp(1.7 / camera.aspect, 1, 1.55);
  const poseAffiche = (p, temps, sortie) => {
    const e = p.t, f = 1 - e, n = p.nuage, m = p.mur;
    sortie.x = lerp(n.x, m.x, e) + Math.sin(temps * 0.6 + p.phase) * 0.18 * f;
    sortie.y = lerp(n.y, m.y, e) + Math.cos(temps * 0.5 + p.phase) * 0.22 * f;
    sortie.z = lerp(n.z, m.z, e);
    sortie.rx = lerp(n.rx, m.rx, e) + Math.sin(temps * 0.4 + p.phase) * 0.12 * f;
    sortie.ry = lerp(n.ry, m.ry, e) + Math.cos(temps * 0.35 + p.phase) * 0.15 * f;
    sortie.rz = lerp(n.rz, m.rz, e);
    return sortie;
  };
  const pose = {};
  const RESSORT = gsap.parseEase("back.out(1.7)");
  const VERS_HEROS = new THREE.Vector2(HEROS_MUR.x, HEROS_MUR.y);
  const rendre = () => {
    const temps = horloge.getElapsedTime();
    souris.sx = lerp(souris.sx, souris.x, 0.06); souris.sy = lerp(souris.sy, souris.y, 0.06);
    const v = (lenis ? lenis.velocity : 0) || 0;
    vitesse = lerp(vitesse, clamp(v * 0.006, -0.45, 0.45), 0.1);

    // caméra
    const k = recul();
    tmpL.set(cam.lx, cam.ly, cam.lz);
    tmpV.set(cam.x, cam.y, cam.z).sub(tmpL).multiplyScalar(k).add(tmpL);
    tmpV.x += souris.sx * 0.55 * cam.par; tmpV.y += souris.sy * 0.32 * cam.par;
    camera.position.copy(tmpV);
    camera.lookAt(tmpL);
    camera.updateMatrixWorld();

    // lampe de poche : là où pointe la souris sur le mur, ou sur l'affiche quand elle « fait de l'œil »
    ndc.set(souris.sx, souris.sy);
    rayon.setFromCamera(ndc, camera);
    if (rayon.ray.intersectPlane(murPlan, point)) lampe.set(point.x, point.y);
    lampe.lerp(VERS_HEROS, monde.lumAuto);
    const um = mur.material.uniforms;
    um.uLight.value.copy(lampe); um.uNuit.value = monde.nuit; um.uVis.value = monde.mur;

    // affiches du mur
    affiches.forEach((p) => {
      poseAffiche(p, temps, pose);
      const ap = REDUIT ? 1 : clamp((monde.apparition * 1.6 - p.delai), 0, 1);
      let s = ap < 1 ? RESSORT(ap) : 1;
      let alpha = 1;
      const c = clamp((monde.chute - p.delai) / 0.55, 0, 1);
      if (c > 0) { pose.y -= c * c * 9; pose.z += c * 1.2; pose.rz += c * p.tourne; pose.rx += c * 1.1; alpha = 1 - lisse(clamp((c - 0.4) / 0.6, 0, 1)); }
      p.m.position.set(pose.x, pose.y, pose.z);
      p.m.rotation.set(pose.rx, pose.ry, pose.rz);
      p.m.scale.setScalar(Math.max(0.0001, s));
      p.m.visible = alpha > 0.002 && s > 0.002;
      const u = p.m.material.uniforms;
      u.uTime.value = temps; u.uBend.value = vitesse * (1 - p.t * 0.7);
      u.uGris.value = clamp((monde.grisX - p.mur.x) / 1.6, 0, 1);
      u.uDim.value = monde.dim; u.uNuit.value = monde.nuit * p.t; u.uLight.value.copy(lampe); u.uAlpha.value = alpha;
    });

    // l'affiche héros
    if (h.libre < 0.5) {
      poseAffiche(hp, temps, pose);
      const ap = REDUIT ? 1 : clamp(monde.apparition * 1.6 - 0.2, 0, 1);
      heros.position.set(pose.x, pose.y, pose.z);
      heros.rotation.set(pose.rx, pose.ry, pose.rz);
      heros.scale.setScalar(Math.max(0.0001, ap < 1 ? RESSORT(ap) : 1));
    } else {
      heros.position.set(h.x, h.y + Math.sin(temps * 1.1) * 0.05 * h.spin, h.z);
      heros.rotation.set(h.rx - souris.sy * 0.28 * h.tilt, h.ry + souris.sx * 0.45 * h.tilt + Math.sin(temps * 0.5) * 0.25 * h.spin, h.rz);
      heros.scale.setScalar(h.s);
    }
    const uh = heros.material.uniforms;
    uh.uTime.value = temps; uh.uCurl.value = h.curl; uh.uWave.value = h.wave; uh.uScan.value = h.scan; uh.uScanOn.value = h.scanOn; uh.uLock.value = h.lock;
    uh.uHolo.value = h.holo; uh.uADos.value = h.dos; uh.uFlash.value = h.flash; uh.uGlow.value = h.glow;
    uh.uGris.value = clamp((monde.grisX - HEROS_MUR.x) / 1.6, 0, 1) * (1 - h.couleur);
    uh.uNuit.value = monde.nuit * hp.t * (1 - h.libre); uh.uLight.value.copy(lampe); uh.uMouse.value.set(souris.sx, souris.sy);
    uh.uBend.value = h.libre > 0.5 && h.tilt < 0.5 ? vitesse * 0.5 : 0;
    uh.uLumiere.value = 1;

    // la collection
    cartes.forEach((c) => {
      c.m.position.set(c.x, c.y, c.z); c.m.rotation.set(c.rx, c.ry, c.rz); c.m.scale.setScalar(c.s);
      c.m.visible = c.a > 0.002;
      const u = c.m.material.uniforms;
      u.uTime.value = temps; u.uAlpha.value = c.a; u.uBend.value = vitesse * 0.6;
    });
    matScotch.opacity = fx.scotch * 0.92;
    vide.material.opacity = fx.caseVide;
    vide.visible = fx.caseVide > 0.01;
    burst.material.uniforms.uT.value = fx.eclats >= 1 ? 0 : fx.eclats;
    burst.material.uniforms.uEchelle.value = renderer.getPixelRatio() * innerHeight / 300;

    // le quartier
    plan.material.uniforms.uReveal.value = fx.plan; plan.material.uniforms.uVis.value = fx.planVis;
    plan.visible = fx.planVis > 0.01;
    disque.material.opacity = fx.toi;
    onde.material.opacity = fx.toi * (1 - ((temps * 0.7) % 1));
    onde.scale.setScalar(1 + ((temps * 0.7) % 1) * 2.4);
    toi.scale.setScalar(Math.max(0.001, fx.toi));
    tube.geometry.setDrawRange(0, Math.floor((TUBE_N * fx.route) / 3) * 3);
    tube.visible = fx.route > 0.002;
    cibleCadre.material.opacity = fx.cible; cibleCube.material.opacity = fx.cible;
    cibleCube.position.y = 0.85 + Math.sin(temps * 3) * 0.08; cibleCube.rotation.y = temps * 1.5;
    cible.scale.setScalar(Math.max(0.001, fx.cible));

    heros.updateMatrixWorld();
    viseur();
    renderer.render(scene, camera);
  };

  const taille = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  taille();
  addEventListener("resize", () => { taille(); ScrollTrigger.refresh(); });

  /* ═════════ Interface : sommaire, progression, curseur */
  const progN = $("#prog-n"), progB = $("#prog-barre"), enteteT = $("#entete-titre");
  let chapCourant = -1;
  const majInterface = () => {
    const t = tl.time();
    let i = 0;
    CHAPITRES.forEach(([id], j) => { if (t >= T[id] - 0.05) i = j; });
    if (i !== chapCourant) {
      chapCourant = i;
      boutonsSommaire.forEach((b, j) => b.classList.toggle("actif", j === i));
      progN.textContent = String(i + 1).padStart(2, "0");
      gsap.to(enteteT, { scrambleText: { text: CHAPITRES[i][1], chars: "abcdefghijklmnopqrstuvwxyz", speed: 0.6 }, duration: 0.5, overwrite: true });
    }
    gsap.set(progB, { scaleX: t / T.FIN });
    const fond = t < T.arrache + 1.3 ? "sombre" : t < T.mur ? "clair" : t < T.sortir ? "rouge" : t < T.fin ? "clair" : "sombre";
    if (document.body.dataset.fond !== fond) document.body.dataset.fond = fond;
  };
  $$("[data-aller]").forEach((b) => b.addEventListener("click", (e) => {
    e.preventDefault();
    const id = b.dataset.aller, t = id === "0" ? 0 : T[id] + (id === "fin" ? 1.6 : 0.6);
    if (lenis) lenis.scrollTo(yDe(t), { duration: 2.4, easing: (x) => 1 - Math.pow(1 - x, 4) });
    else scrollTo(0, yDe(t));
  }));
  const curseur = $("#curseur"), curseurTxt = $("#curseur-txt");
  const cX = gsap.quickTo(curseur, "x", { duration: 0.25, ease: "power3" }), cY = gsap.quickTo(curseur, "y", { duration: 0.25, ease: "power3" });
  addEventListener("pointermove", (e) => { cX(e.clientX); cY(e.clientY); });
  document.addEventListener("pointerover", (e) => {
    const c = e.target.closest("[data-curseur]");
    curseur.classList.toggle("actif", !!c);
    if (c) curseurTxt.textContent = c.dataset.curseur;
  });

  gsap.ticker.add(() => { rendre(); majInterface(); });

  /* ═════════ L'ouverture : le compteur s'efface, la ville arrive en morceaux */
  gsap.set(TX.ville, { yPercent: 115 });
  gsap.set(sec("ville"), { visibility: "visible" });
  gsap.set(".chap-ville .surtitre, .chap-ville .sous", { opacity: 0 });
  cam.z = 12; // point de départ
  const ouverture = gsap.timeline({ delay: 0.2, onComplete: () => { if (lenis) lenis.start(); } });
  ouverture
    .to("#chargeur-n", { yPercent: -30, opacity: 0, duration: 0.6, ease: "power3.in" })
    .to(".chargeur-haut, .chargeur-bas", { opacity: 0, duration: 0.3 }, 0)
    .to("#chargeur", { clipPath: "inset(0% 0% 100% 0%)", duration: 1.0, ease: "expo.inOut" }, 0.35)
    .fromTo(monde, { apparition: 0 }, { apparition: 1, duration: 2.4, ease: "power2.out" }, 0.5)
    .fromTo(cam, { z: 26 }, { z: 12, duration: 2.6, ease: "expo.out" }, 0.45)
    .to(TX.ville, { yPercent: 0, duration: 1.1, stagger: 0.035, ease: "expo.out" }, 1.0)
    .to(".chap-ville .surtitre, .chap-ville .sous", { opacity: 1, duration: 0.6, stagger: 0.2 }, 1.5)
    .set("#chargeur", { display: "none" });
  window.__scrap = { tl, st, T, yDe, lenis };
}

/* ═════════ Défilement doux */
let lenis = null;
if (!REDUIT) {
  lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.9 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
scrollTo(0, 0);
