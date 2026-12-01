/* SCRAP — vitrine v2 · l'histoire d'une affiche
 * Une seule scène 3D, fixe, pilotée par une timeline au défilement (GSAP ScrollTrigger + Lenis).
 * Fil rouge : l'affiche « Seb Radix ». Au début, la ville est en morceaux : des centaines de bouts
 * d'affiches déchirées flottent ; la souris souffle dessus, un appui recolle une affiche entière.
 * Au défilement, chaque morceau file à sa place et le mur se recompose. L'affiche se fait scanner,
 * s'arrache, devient une carte holo, complète une collection, se pose sur ton mur (qui révèle le
 * quartier), se plante sur le plan de Belleville. À la fin, les morceaux reviennent former un QR
 * code qui se scanne vraiment : chaque module cache un bout d'affiche qu'on retourne au survol.
 * Règle des textes animés : leur état de départ est posé dès la création de la timeline
 * (immediateRender), sinon le mot s'affiche, disparaît, puis remonte. */
import * as THREE from "three";
import { materielAffiche, materielMur, materielPlan, poussiere, mosaique, morceaux, codeQR, texture, textureMur, textureFeuille, dosAnime, texturePlan, textureReste, textureMedaille } from "./gl.js";

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin, CustomEase);
history.scrollRestoration = "manual";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lisse = (t) => t * t * (3 - 2 * t);
const REDUIT = matchMedia("(prefers-reduced-motion: reduce)").matches;
let graine = 11;
const hasard = (a = 0, b = 1) => { graine = (graine * 16807) % 2147483647; return a + ((graine - 1) / 2147483646) * (b - a); };
CustomEase.create("claque", "M0,0 C0.2,0 0.25,1.25 0.5,1.05 0.7,0.95 0.85,1 1,1");

/* ═════════ Les affiches */
const HEROS = "seb";
const COLLECTION = ["alta", "fiasco", "rose", "viudas", "sonda", "scrt", "timetable"];
// les huit affiches étiquetées pendant le constat (même ordre que les étiquettes du HTML)
const ETIQUETTES = ["rexclub", "sanbimu", "cuba", "flea", "colectivo", "maldeojo", "osaka", "bday"];
const MUR_CLES = ["citylimits", "juicy", "viudas", "skeleton", "anthem", "habitat", "white", "scrt", "ozkan", "rose", "sonda", "presence",
  "fiasco", "mexico", "goodroom", "organik", "alta", "different", "spirito", "timetable", "kalayaan", "back2base", "chindi", "loquita", "icesea", "saturday"];
const NOMS = {
  seb: "Seb Radix — Rank-O", rose: "Rose Frequency", citylimits: "City Limits", juicy: "Juicy — Summer Art Show", viudas: "Viudas Negras", skeleton: "Danse macabre",
  flea: "Late Edition Flea Market", anthem: "Anthem Night", habitat: "Habitat 67", white: "White Space", scrt: "SCRT Summer Party", colectivo: "Colectivo Mierda",
  cuba: "Cuba", ozkan: "Emre-Audrey Ozkan", rexclub: "Rex Club", sonda: "Sonda at Sonder", presence: "Presence", fiasco: "Club Fiasco", mexico: "Mexico Energy",
  osaka: "Osaka Fashion Issue", goodroom: "Good Room", organik: "Organik", alta: "Alta Fidelidad", different: "Different Form", sanbimu: "Sanbimu — Still Life",
  spirito: "Spirito Cafone", timetable: "Timetable", kalayaan: "Kalayaan", bday: "B-Day Party", back2base: "Back 2 Base", chindi: "Chindi", loquita: "Loquita",
  icesea: "Ice, Sea, Dead People", saturday: "Saturday Party", maldeojo: "Mal de Ojo",
};
const IMG = (k) => `../assets/affiches/${k}.jpg`;

/* ═════════ Les temps du récit (en « écrans » de défilement) */
const T = { ville: 0, passes: 1.0, constat: 2.4, sauf: 5.4, scan: 7.4, arrache: 10.4, rarete: 13.4, collection: 16.2, mur: 19.2, sortir: 24.5, fin: 27.9, FIN: 31.6 };
const CHAPITRES = [["ville", "La ville", 0], ["constat", "Le constat", 4.6], ["sauf", "Le regard", 6.4], ["scan", "Le scan", 9.7], ["arrache", "Le scrap", 11.0],
  ["rarete", "La rareté", 15.1], ["collection", "Collections", 19.0], ["mur", "Ton mur", 22.0], ["sortir", "Sortir", 27.4], ["fin", "À toi", 29.4]];
const ECRAN = 0.9;

/* ═════════ Rendu */
const canvas = $("#gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 300);
const ANISO = renderer.capabilities.getMaxAnisotropy();

/* ═════════ État animé par la timeline */
const cam = { x: 0, y: 0, z: 14, lx: 0, ly: 0, lz: 0, par: 1, secousse: 0 };
const monde = { nuit: 0, mur: 0, grisX: -30, dim: 0, chute: 0, lumAuto: 0, apparition: 0, colle: 0, phares: 0, poussiere: 1 };
const h = { libre: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, curl: 0, wave: 0, scan: 0, scanOn: 0, lock: 0, holo: 0, dos: 0, dosP: 0, flash: 0, glow: 0, couleur: 0, tilt: 0, alpha: 1, scotch: 0 };
const det = { v: 0, d: 0, lock: 0 };
const fx = { plan: 0, planVis: 0, route: 0, toi: 0, cible: 0, vide: 0, balaye: -99, quartier: 0, vie: 0, reste: 0, feuille: 0, qr: 0, tampon: 0, etiq: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 } };
const md = { x: 0, y: 6, z: 1, ry: 0, rx: 0, s: 0.6, a: 0 };
// l'ouverture : la souris (vitesse lissée), l'affiche qu'on recolle en appuyant
const ouv = { tient: false, cible: -1, vx: 0, vy: 0, dx: 0, dy: 0 };

/* ═════════ Chargement */
const gestion = new THREE.LoadingManager();
const chargeur = new THREE.TextureLoader(gestion);
const textures = {};
const aCharger = [...new Set([HEROS, ...COLLECTION, ...ETIQUETTES, ...MUR_CLES])];
const compte = { n: 0 };
gestion.onProgress = (u, fait, total) => gsap.to(compte, { n: (fait / total) * 100, duration: 0.5, overwrite: true, onUpdate: () => {
  $("#chargeur-n").textContent = String(Math.round(compte.n)).padStart(3, "0");
  gsap.set("#chargeur-barre", { scaleX: compte.n / 100 });
} });
const charge = new Promise((ok) => { gestion.onLoad = ok; gestion.onError = () => {}; });
aCharger.forEach((k) => { textures[k] = chargeur.load(IMG(k), (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; }); });
// la photo du mur (vitrine/textures/mur.jpg) ; sans elle, une texture de béton dessinée
const murPhoto = new Promise((ok) => new THREE.TextureLoader().load("textures/mur.jpg", (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; t.wrapS = THREE.MirroredRepeatWrapping; ok(t); }, undefined, () => ok(null)));
const ratios = fetch("../assets/affiches/affiches.json").then((r) => r.json()).catch(() => ({}));
const polices = Promise.race([Promise.all(["600 40px Inter", "700 40px Inter", "500 40px Inter"].map((f) => document.fonts.load(f))).then(() => document.fonts.ready), new Promise((r) => setTimeout(r, 3000))]);
Promise.all([charge, ratios, polices, murPhoto]).then(([, json, , photo]) => demarrer(json, photo));

/* ═════════════════════════════════════════════════════════════════ */
function demarrer(json, photoMur) {
  const RATIO = (k) => (json[k] && json[k].ratio) || 0.75;

  /* ─── Le mur de nuit */
  const mur = new THREE.Mesh(new THREE.PlaneGeometry(46, 11.5), materielMur(photoMur || textureMur()));
  mur.position.set(-1, -0.2, -0.05);
  if (photoMur) { const img = photoMur.image; mur.material.uniforms.uRepete.value.set((46 / 11.5) / (img.width / img.height), 1); }
  mur.renderOrder = -1;
  scene.add(mur);
  const poussieres = poussiere(600);
  scene.add(poussieres);

  /* ─── Les affiches du mur (elles naissent des morceaux de l'ouverture) */
  const fentes = [];
  for (let x = -17; x < 15.5; x += hasard(1.15, 1.45)) {
    const n = hasard() < 0.5 ? 2 : 3;
    for (let j = 0; j < n; j++) {
      const y = n === 2 ? (j ? -1.05 : 1.05) + hasard(-0.25, 0.25) : (j - 1) * 2.0 + hasard(-0.2, 0.2);
      if (x > 1.6 && x < 4.4 && Math.abs(y - 0.15) < 1.6) continue; // la place de l'héroïne
      fentes.push({ x: x + hasard(-0.2, 0.2), y, h: hasard(1.55, 2.05), rz: hasard(-0.06, 0.06) });
    }
  }
  // les affiches étiquetées pendant le constat, réparties sur le trajet de la caméra
  const XS_ETIQ = [-5.7, -4.6, -3.5, -2.4, -1.3, -0.2, 0.9, 1.6];
  const cibles = XS_ETIQ.map((cx, n) => {
    let best = -1, d = 1e9;
    fentes.forEach((f, i) => { const dd = Math.abs(f.x - cx) + (f.y < -1.3 ? 2.5 : 0) + (n % 2 ? (f.y > 0.5 ? 0 : 0.6) : (f.y > 0.5 ? 0.6 : 0)); if (dd < d && !f.cle) { d = dd; best = i; } });
    fentes[best].cle = ETIQUETTES[n];
    return best;
  });
  let ki = 0;
  const affiches = fentes.map((f, i) => {
    const k = f.cle || MUR_CLES[ki++ % MUR_CLES.length], r = RATIO(k);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(f.h * r, f.h, 8, 8), materielAffiche(textures[k], f.h * r, f.h));
    scene.add(m);
    return { m, k, w: f.h * r, hh: f.h, mur: { x: f.x, y: f.y, z: 0.001 + (i % 7) * 0.004, rz: f.rz }, phase: hasard(0, 6.28), delai: hasard(0, 0.45), tourne: hasard(-2, 2) };
  });
  const etiquetees = cibles.map((i) => affiches[i]);

  /* ─── L'héroïne */
  const HH = 2.0, HW = HH * RATIO(HEROS);
  const heros = new THREE.Mesh(new THREE.PlaneGeometry(HW, HH, 64, 64), materielAffiche(textures[HEROS], HW, HH));
  const dos = dosAnime({ num: "004", titre: "Seb Radix", lieu: "Rue Ramponeau, Paris 20e", palier: "Mythique", rang: "4e à l'avoir capturée", date: "17.11.26" });
  heros.material.uniforms.uDos.value = dos.texture;
  heros.renderOrder = 5;
  scene.add(heros);
  const hp = { m: heros, k: HEROS, w: HW, hh: HH, mur: { x: 3, y: 0.15, z: 0.06, rz: -0.02 }, phase: 1, delai: 0.2 };
  const HEROS_MUR = hp.mur;
  const reste = new THREE.Mesh(new THREE.PlaneGeometry(HW, HH), materielAffiche(textureReste(textures[HEROS].image, RATIO(HEROS)), HW, HH));
  reste.material.uniforms.uAlphaTex.value = 1;
  reste.position.set(HEROS_MUR.x, HEROS_MUR.y, 0.03);
  reste.rotation.z = HEROS_MUR.rz;
  scene.add(reste);

  /* ─── La collection Concerts (7 cartes) */
  const CH = 1.75;
  const GRILLE = [[-2.4, 0.75], [-0.8, 0.75], [0.8, 0.75], [2.4, 0.75], [-2.4, -1.35], [-0.8, -1.35], [0.8, -1.35], [2.4, -1.35]].map(([x, y]) => [x + 1.95, y]);
  // ton mur : un collage serré qui laisse le coin bas gauche au texte (x, y, rotation, échelle)
  const MURPERSO = [[-3.0, 1.45, -0.09, 0.95], [-1.3, 1.7, 0.06, 0.9], [0.35, 1.35, -0.05, 0.98], [2.05, 1.65, 0.08, 0.92], [3.75, 1.3, -0.07, 0.95],
    [1.0, -0.6, 0.07, 0.95], [4.1, -0.75, -0.05, 0.92], [2.55, -0.55, -0.03, 1.08]];
  // scotch : il se déroule depuis un bout (scale.x de 0 à 1)
  const scotcher = (m, w, hh) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xEDE3C8, transparent: true, opacity: 0, depthWrite: false });
    const bandes = [[-w * 0.3, hh * 0.5, 0.5], [w * 0.32, -hh * 0.5, -0.45]].map(([x, y, r0]) => {
      const r = r0 + hasard(-0.15, 0.15), g = new THREE.PlaneGeometry(0.56, 0.16).translate(0.28, 0, 0);
      const s = new THREE.Mesh(g, mat);
      s.position.set(x - Math.cos(r) * 0.28, y - Math.sin(r) * 0.28, 0.035); s.rotation.z = r; s.renderOrder = 6; s.scale.x = 0.001; m.add(s);
      return s;
    });
    return { mat, bandes };
  };
  const cartes = COLLECTION.map((k, i) => {
    const r = RATIO(k), m = new THREE.Mesh(new THREE.PlaneGeometry(CH * r, CH, 16, 16), materielAffiche(textures[k], CH * r, CH));
    m.material.uniforms.uAlpha.value = 0;
    scene.add(m);
    const c = { m, k, x: hasard(11, 16), y: hasard(-6, 6), z: hasard(-4, 3), rx: hasard(-1.5, 1.5), ry: hasard(-1.5, 1.5), rz: hasard(-1, 1), s: 1, a: 0, wave: 0, curl: 0, scotch: 0, i };
    c.scotchs = scotcher(m, CH * r, CH);
    return c;
  });
  const scotchHeros = scotcher(heros, HW, HH);
  const vide = (() => {
    const w = CH * 0.72, hh = CH, pts = [[-w / 2, -hh / 2], [w / 2, -hh / 2], [w / 2, hh / 2], [-w / 2, hh / 2], [-w / 2, -hh / 2]].map(([a, b]) => new THREE.Vector3(a, b, 0));
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x111111, dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0 }));
    l.computeLineDistances(); l.position.set(GRILLE[7][0], GRILLE[7][1], 0); scene.add(l); return l;
  })();
  const medaille = new THREE.Group();
  const texMed = textureMedaille();
  const matsMed = [new THREE.MeshBasicMaterial({ color: 0x9a0000, transparent: true }), new THREE.MeshBasicMaterial({ map: texMed, transparent: true }), new THREE.MeshBasicMaterial({ map: texMed, transparent: true })];
  const piece = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.1, 72).rotateX(Math.PI / 2), matsMed);
  piece.rotation.z = Math.PI / 2;
  medaille.add(piece);
  medaille.renderOrder = 8;
  scene.add(medaille);

  /* ─── Les phares des voitures qui passent, la nuit (on ne voit que leur lumière sur le mur) */
  const phare = new THREE.Vector3(0, -1.2, 0);
  let prochainPhare = 2, phareDebut = -10;

  /* ─── Le plan du quartier, toi, la cible, le chemin */
  const PW = 14, PD = 14 * (780 / 1000), PY = -1.6;
  const versPlan = (px, py) => [(px / 1000 - 0.5) * PW, (py / 780 - 0.5) * PD];
  const EPINGLES = [[310, 300], [880, 220], [372, 520], [690, 470], [905, 560], [250, 420], [800, 680], [470, 330]];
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
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(route, false, "catmullrom", 0.2), 240, 0.04, 8), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
  const TUBE_N = tube.geometry.index.count;
  tube.geometry.setDrawRange(0, 0);
  scene.add(tube);
  const [cx, cz] = versPlan(600, 205);
  const cible = new THREE.Group();
  const cibleCadre = (() => {
    const w = 0.42, hh = 0.56, pts = [[-w / 2, 0], [w / 2, 0], [w / 2, hh], [-w / 2, hh], [-w / 2, 0]].map(([a, b]) => new THREE.Vector3(a, b, 0));
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0xff0000, dashSize: 0.05, gapSize: 0.04, transparent: true, opacity: 0 }));
    l.computeLineDistances(); return l;
  })();
  const cibleCube = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0 }));
  cibleCube.position.y = 0.8;
  cible.add(cibleCadre, cibleCube);
  cible.position.set(cx, PY, cz);
  scene.add(cible);

  /* ─── L'atlas des affiches (pour les morceaux, la mosaïque du quartier et le code de la fin) */
  const cles = aCharger.filter((k) => textures[k].image);
  const ATLAS = 3072, atlasC = document.createElement("canvas"); atlasC.width = atlasC.height = ATLAS;
  const ax = atlasC.getContext("2d"), CELL = ATLAS / 6, celluleDe = {};
  const cellules = cles.slice(0, 36).map((k, i) => {
    const img = textures[k].image, r = RATIO(k), hgt = CELL - 8, wid = Math.min(CELL - 8, hgt * r);
    const x0 = (i % 6) * CELL + (CELL - wid) / 2, y0 = Math.floor(i / 6) * CELL + 4;
    ax.drawImage(img, x0, y0, wid, hgt);
    return (celluleDe[k] = { cell: [x0 / ATLAS, 1 - (y0 + hgt) / ATLAS, wid / ATLAS, hgt / ATLAS], ratio: wid / hgt });
  });
  const atlas = texture(atlasC);
  const auHasard = () => cellules[Math.floor(hasard(0, cellules.length))];

  /* ─── Le quartier : des centaines de murs autour du tien */
  const blocs = [];
  for (let by = -5; by <= 5; by++) for (let bx = -7; bx <= 7; bx++) if (bx || by) blocs.push([bx * 10.2 + (by % 2) * 2.5, by * 5.9]);
  const distMax = Math.hypot(7 * 10.2, 5 * 5.9);
  const donneesQ = [];
  blocs.forEach((b) => MURPERSO.forEach((m) => {
    const c = auHasard();
    donneesQ.push({ aQ: [b[0] + (m[0] + hasard(-0.4, 0.4)) * 1.05, b[1] + m[1] * 1.05 + hasard(-0.3, 0.3), hasard(0, 0.2)], aL: [0, 0, 0], aD: [0, 0, 0],
      aRot: [hasard(-0.14, 0.14), 0], aEch: [hasard(1.55, 1.9), 0], aDel: [(Math.hypot(b[0], b[1]) / distMax) * 0.6 + hasard(0, 0.06), hasard(0, 1)], aCell: c.cell, aRatio: c.ratio, aRouge: 0 });
  }));
  const mosa = mosaique(atlas, donneesQ);
  scene.add(mosa);
  const cadreMur = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-3.9, -1.65], [4.85, -1.65], [4.85, 2.65], [-3.9, 2.65]].map(([a, b]) => new THREE.Vector3(a, b, 0.5))), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
  scene.add(cadreMur);

  /* ─── Les morceaux de l'ouverture : chaque affiche du mur découpée en fragments déchirés */
  const toutes = [...affiches, hp];
  const donneesM = [], posterDe = [], locaux = [], parAffiche = toutes.map(() => []);
  const rangs = toutes.map((_, i) => i).sort(() => hasard() - 0.5);
  toutes.forEach((p, pi) => {
    const c = celluleDe[p.k].cell, ny = 5, nx = Math.max(2, Math.round((ny * p.w) / p.hh)), fw = p.w / nx, fh = p.hh / ny;
    const cr = Math.cos(p.mur.rz), sr = Math.sin(p.mur.rz), rang = p === hp ? 0 : rangs[pi] + 1;
    const amas = [hasard(-8, 8), hasard(-4.5, 4.5), hasard(-4, 4.5)];
    for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
      const lx = (-0.5 + (ix + 0.5) / nx) * p.w, ly = (-0.5 + (iy + 0.5) / ny) * p.hh;
      parAffiche[pi].push(donneesM.length); posterDe.push(pi); locaux.push([lx, ly]);
      donneesM.push({
        aMur: [p.mur.x + cr * lx - sr * ly, p.mur.y + sr * lx + cr * ly, p.mur.z + 0.012],
        aTas: [2.7 + lx * 1.35 + (rang % 5 - 2) * 0.03, -0.1 + ly * 1.35 + (rang % 3 - 1) * 0.03, 2 + rang * 0.004],
        aNuage: [lerp(hasard(-9.5, 9.5), amas[0], 0.35), lerp(hasard(-5.2, 5.2), amas[1], 0.35), lerp(hasard(-5, 5.5), amas[2], 0.35)],
        aRot: [hasard(-0.55, 0.55), hasard(-0.55, 0.55), hasard(-3.1, 3.1)], aW: [hasard(-0.12, 0.12), hasard(-0.12, 0.12), hasard(-0.25, 0.25)],
        aPh: [hasard(0, 6.28), hasard(0, 6.28), hasard(0, 6.28)], aTaille: [fw, fh],
        aCell: [c[0] + (ix / nx) * c[2], c[1] + (iy / ny) * c[3], c[2] / nx, c[3] / ny],
        aDivers: [p.mur.rz, clamp(((p.mur.x + 17) / 32) * 0.6 + hasard(0, 0.4), 0, 1), hasard(0, 100)],
      });
    }
  });
  const morc = morceaux(atlas, donneesM);
  morc.mesh.renderOrder = 4;
  scene.add(morc.mesh);
  const NM = donneesM.length, uMo = morc.mesh.material.uniforms;
  const mOff = morc.attrs.aOff.array, mSpin = morc.attrs.aSpin.array, mTient = morc.attrs.aTient.array;
  const mVit = new Float32Array(NM * 3), mSpinV = new Float32Array(NM), mEcran = new Float32Array(NM * 2), mVif = donneesM.map(() => hasard(0.6, 1.4));
  const libre = (i, temps, out) => {
    const d = donneesM[i];
    out[0] = d.aNuage[0] + Math.sin(temps * 0.31 + d.aPh[0]) * 0.55 + mOff[i * 3];
    out[1] = d.aNuage[1] + Math.sin(temps * 0.23 + d.aPh[1]) * 0.4 + mOff[i * 3 + 1];
    out[2] = d.aNuage[2] + Math.cos(temps * 0.27 + d.aPh[2]) * 0.5 + mOff[i * 3 + 2];
    return out;
  };

  /* ─── Le code de la fin : un QR code (vers l'app) fait de morceaux d'affiches, sur une feuille collée */
  const QR = ["11111110011100101101111110111000001111111","10000010111001000000001010001111101000001","10111010011110100011001101010110001011101","10111010001101101010001100110011001011101","10111010010001010011010100111110001011101","10000010101010101010010101001001001000001","11111110101010101010101010101010101111111","00000000101101110010111100011111000000000","00001111010001110101001000111101101100010","11111000111000110001101100011100001111001","10011110100000111110011111010010100000001","00100000100100111110100110011111101111000","01100111110010011011011110100100010000000","01001100001001000010101000000010001111111","01100110101011000010010111110100011111001","11110100011010010111001100100101000001011","00111110100110010000000000010101000101001","01001000110000000000000000011110011110101","10100011010001000000000000110100101101001","01010000110101010000000000011110110101011","00001111010101100000000001110101010001001","01111001110100000000000001011000001110101","10110111010001110000000000010110000001001","01101000001011110000000001000111000110001","01100111000011000000000001000101100001001","11100001011010110011011000011100101110101","00000111011010100111101100111010100110001","11011101011101001001001001010101101011010","00001111011100111110000111000110010000011","11101100011000001110110111010010001111001","00101010101011100001000000110110110000101","00000000111100000001101101010110110001011","11010011010001111010100000000101111111010","00000000110111001000100010111001100011101","11111110100000000100011110011011101010101","10000010110000010111101000001101100010011","10111010101110000101110111000101111111000","10111010001001101011010111011010000100011","10111010010000110111111011111001110001011","10000010010001111001001110100111101101011","11111110001100100000111001011100110111010"];
  const NQ = QR.length, SQ = 5.0, MQ = SQ / (NQ + 8), QX = 2.35, QY = -0.12;
  const donneesC = [], posC = [];
  QR.forEach((ligne, r) => [...ligne].forEach((v, c) => {
    if (v !== "1") return;
    const x = QX + (c - (NQ - 1) / 2) * MQ, y = QY - (r - (NQ - 1) / 2) * MQ, cel = cellules[Math.floor(hasard(0, cellules.length))], su = 0.22, sv = su * cel.ratio;
    posC.push([x, y]);
    donneesC.push({ aCible: [x, y, 0.025], aDepart: [hasard(-9, 9), hasard(-6, 6), hasard(-4, 6)], aRot: [hasard(-3, 3), hasard(-3, 3), hasard(-3, 3)],
      aCell: [cel.cell[0] + hasard(0, 1 - su) * cel.cell[2], cel.cell[1] + hasard(0, 1 - sv) * cel.cell[3], su * cel.cell[2], sv * cel.cell[3]],
      aDel: hasard(0, 0.5) + (Math.hypot(x - QX, y - QY) / SQ) * 0.15 });
  }));
  const code = codeQR(atlas, donneesC);
  code.mesh.material.uniforms.uTaille.value = MQ;
  code.mesh.renderOrder = 6;
  scene.add(code.mesh);
  const NC = donneesC.length, cEtat = code.attrs.aEtat.array, cDernier = new Float32Array(NC).fill(-99);
  const feuille = new THREE.Mesh(new THREE.PlaneGeometry(SQ * 1.03, SQ * 1.03, 24, 24), materielAffiche(textureFeuille(), SQ * 1.03, SQ * 1.03));
  feuille.material.uniforms.uAlphaTex.value = 1;
  feuille.material.uniforms.uRayon.value = 0.5;
  feuille.position.set(QX, QY, 0);
  feuille.renderOrder = 5;
  scene.add(feuille);
  const fe = { scotch: 0 };
  const scotchFeuille = scotcher(feuille, SQ * 0.9, SQ * 1.03);
  // le carré rouge de SCRAP, tamponné au centre du code
  const tampon = new THREE.Mesh(new THREE.PlaneGeometry(MQ * 7, MQ * 7), new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0 }));
  tampon.position.set(QX, QY, 0.03);
  tampon.renderOrder = 7;
  scene.add(tampon);
  let prochainBalayage = 0, balayage = -99;

  /* ═════════ Les textes */
  const lignes = (el) => new SplitText(el, { type: "lines", mask: "lines", linesClass: "ligne-int" }).lines;
  const lettres = (el) => new SplitText($$(".ligne", el), { type: "chars", charsClass: "lettre" }).chars;
  const TX = {
    ville: lettres($("#t-ville")), passes: lignes($("#t-passes")), plus: lignes($("#t-plus")), sauf: lettres($("#t-sauf")), oeil: lignes($("#t-oeil")),
    arrache: lettres($("#t-arrache")), arracheSous: lignes($("#t-arrache-sous")), rarete: lignes($("#t-rarete")), collection: lignes($("#t-collection")),
    mur: lignes($("#t-mur")), quartier: lettres($("#t-quartier")), quartierSous: lignes($("#t-quartier-sous")), sortir: lignes($("#t-sortir")), fin: lignes($("#t-fin")),
  };
  const sec = (n) => $(`.chap[data-chap="${n}"]`);
  const ETIQ = $$("#etiquettes .etiquette");
  const VERBES = $$("#verbes li");

  /* ═════════ Sommaire */
  const sommaire = $("#sommaire");
  sommaire.innerHTML = CHAPITRES.map(([id, nom], i) => `<button data-aller="${id}" data-curseur="${String(i + 1).padStart(2, "0")} ${nom}"><i></i><span>${String(i + 1).padStart(2, "0")} ${nom}</span></button>`).join("");
  const boutonsSommaire = $$("button", sommaire);

  /* ═════════ La timeline du récit */
  const histoire = $("#histoire");
  histoire.style.height = `${(T.FIN * ECRAN + 1) * 100}vh`;
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" } });
  const ROOT = document.documentElement;
  const ENCRE_CLAIRE = { "--encre": "#F2F1EC", "--encre-2": "rgba(242,241,236,.6)" };
  const ENCRE_SOMBRE = { "--encre": "#111111", "--encre-2": "rgba(17,17,17,.6)" };
  const montre = (n, t) => tl.fromTo(sec(n), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: "none" }, t);
  const cache = (n, t) => tl.to(sec(n), { autoAlpha: 0, duration: 0.2, ease: "none" }, t);
  // l'état de départ (caché sous le masque) est posé tout de suite : pas de mot qui s'affiche puis saute
  const entre = (els, t, d = 0.55, st = 0.07) => tl.fromTo(els, { yPercent: 118 }, { yPercent: 0, duration: d, stagger: st, ease: "power3.out" }, t);
  const sort = (els, t, d = 0.35, st = 0.04) => tl.to(els, { yPercent: -118, duration: d, stagger: st, ease: "power2.in" }, t);
  const apparait = (sel, t, d = 0.4) => tl.fromTo(sel, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: d, stagger: 0.08, ease: "power3.out" }, t);
  const rideau = (id, de, vers, t, d = 0.8) => tl.set(id, { visibility: "visible" }, t)
    .fromTo(id, { clipPath: de }, { clipPath: vers, duration: d, ease: "power3.inOut" }, t);
  gsap.set(".rideau", { visibility: "hidden" });

  // 01 — LA VILLE : chaque morceau file à sa place, le mur se recompose, puis la nuit tombe
  tl.to(TX.ville, { yPercent: -118, duration: 0.4, stagger: 0.01, ease: "power2.in" }, 0.12)
    .to(".chap-ville .surtitre, #ville-aide", { opacity: 0, duration: 0.25 }, 0.12)
    .to(sec("ville"), { autoAlpha: 0, duration: 0.15, ease: "none" }, 0.55)
    .to(monde, { colle: 1, duration: 0.95, ease: "none" }, 0.15)
    .to(cam, { x: -5.2, y: 0, z: 7.4, lx: -5.2, ly: 0, lz: 0, duration: 2.0, ease: "power2.inOut" }, 0.3)
    .to(monde, { mur: 1, duration: 0.6, ease: "none" }, 0.35)
    .to(monde, { nuit: 1, duration: 1.0, ease: "none" }, 1.1)
    .to(monde, { phares: 1, duration: 0.4, ease: "none" }, 1.8);
  montre("passes", T.passes + 0.2);
  entre(TX.passes, T.passes + 0.25, 0.6, 0.08);
  sort(TX.passes, T.constat - 0.15);
  cache("passes", T.constat + 0.15);

  // 02 — LE CONSTAT : travelling le long du mur ; des bandeaux discrets nomment les catégories, puis tout devient gris
  tl.to(cam, { x: 1.2, z: 6.9, lx: 1.4, duration: 3.0, ease: "sine.inOut" }, T.constat)
    .to(monde, { nuit: 0.72, duration: 0.6, ease: "none" }, T.constat)
    .to(monde, { grisX: 16, duration: 2.2, ease: "none" }, T.constat + 0.7);
  ETIQ.forEach((_, i) => {
    tl.to(fx.etiq, { [i]: 1, duration: 0.22, ease: "back.out(2)" }, T.constat + 0.15 + i * 0.19)
      .to(fx.etiq, { [i]: 0, duration: 0.2, ease: "power2.in" }, T.constat + 1.6 + i * 0.03);
  });
  montre("constat", T.constat + 1.75);
  entre(TX.plus, T.constat + 1.8, 0.6);
  sort(TX.plus, T.sauf - 0.3);
  cache("constat", T.sauf - 0.05);

  // 03 — SAUF UNE
  tl.to(monde, { phares: 0, duration: 0.3, ease: "none" }, T.sauf - 0.1)
    .to(h, { couleur: 1, duration: 0.6, ease: "power2.out" }, T.sauf)
    .to(h, { glow: 1, duration: 0.3, ease: "power2.out" }, T.sauf + 0.1)
    .to(h, { glow: 0.25, duration: 0.6 }, T.sauf + 0.45)
    .to(monde, { dim: 0.6, lumAuto: 1, duration: 0.9 }, T.sauf)
    .to(cam, { x: 1.5, y: 0.1, z: 5.6, lx: 2.25, ly: 0.12, duration: 1.7, ease: "power3.inOut" }, T.sauf + 0.1);
  montre("sauf", T.sauf + 0.15);
  tl.fromTo(TX.sauf, { yPercent: 118 }, { yPercent: 0, duration: 0.55, stagger: 0.035, ease: "expo.out" }, T.sauf + 0.2);
  entre(TX.oeil, T.sauf + 0.6);
  tl.to(TX.sauf, { yPercent: -118, duration: 0.35, stagger: 0.015, ease: "power2.in" }, T.scan - 0.4);
  sort(TX.oeil, T.scan - 0.4);
  cache("sauf", T.scan - 0.05);

  // 04 — LE SCAN
  const S = T.scan;
  tl.to(cam, { x: 1.9, y: 0.05, z: 4.3, lx: 3, ly: 0.15, par: 0.25, duration: 1.1, ease: "power3.inOut" }, S)
    .to(monde, { dim: 0.78, duration: 0.6 }, S)
    .to(h, { glow: 0, duration: 0.3 }, S)
    .set("#viseur", { visibility: "visible" }, S + 0.15)
    .fromTo(".viseur-cadre i, .viseur-haut, .viseur-tiers", { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: 0.35, stagger: 0.03, ease: "power3.out" }, S + 0.15)
    .to(det, { v: 1, duration: 0.2 }, S + 0.4)
    .to(det, { d: 1, duration: 1.2, ease: "none" }, S + 0.4)
    .to(h, { scanOn: 1, duration: 0.15 }, S + 0.6)
    .to(h, { scan: 1, duration: 1.1, ease: "none" }, S + 0.6)
    .to(det, { lock: 1, duration: 0.3, ease: "back.out(2)" }, S + 1.6)
    .to(h, { lock: 1, duration: 0.2 }, S + 1.7)
    .to("#flash", { opacity: 1, duration: 0.05, ease: "none" }, S + 2.0)
    .to(h, { flash: 1, duration: 0.05, ease: "none" }, S + 2.0)
    .to("#flash", { opacity: 0, duration: 0.45, ease: "power2.out" }, S + 2.05)
    .to(h, { flash: 0, scanOn: 0, lock: 0, duration: 0.4, ease: "power2.out" }, S + 2.05)
    .to(det, { v: 0, duration: 0.2 }, S + 2.05)
    .fromTo(".viseur-resultat", { opacity: 0 }, { opacity: 1, duration: 0.2 }, S + 2.1)
    .fromTo("#v-num", { scrambleText: { text: "N° ???", chars: "0123456789" } }, { scrambleText: { text: "N° 004", chars: "0123456789" }, duration: 0.45, ease: "none", immediateRender: false }, S + 2.1)
    .to(".viseur-cadre i, .viseur-haut, .viseur-tiers, .viseur-resultat", { opacity: 0, duration: 0.3 }, T.arrache - 0.35)
    .set("#viseur", { visibility: "hidden" }, T.arrache - 0.04);

  // 05 — ARRACHE : vu de biais, le papier se décolle en entier depuis le coin ; les autres tombent
  const A = T.arrache;
  montre("arrache", A);
  tl.fromTo(TX.arrache, { yPercent: 118 }, { yPercent: 0, duration: 0.45, stagger: 0.03, ease: "expo.out" }, A + 0.05);
  entre(TX.arracheSous, A + 0.35);
  tl.to(TX.arrache, { yPercent: -150, rotation: () => hasard(-25, 25), duration: 0.4, stagger: 0.02, ease: "power2.in" }, A + 1.25);
  sort(TX.arracheSous, A + 1.25);
  cache("arrache", A + 1.55);
  tl.to(cam, { x: 0.2, y: 0.5, z: 5.2, lx: 1.75, ly: 0.15, par: 0.4, duration: 1.0 }, A)
    .to(fx, { reste: 1, duration: 0.2, ease: "none" }, A + 0.12)
    .to(h, { curl: 0.78, wave: 0.15, duration: 1.3, ease: "power1.inOut" }, A + 0.15)
    .set(h, { libre: 1, x: HEROS_MUR.x, y: HEROS_MUR.y, z: HEROS_MUR.z, rx: 0, ry: 0, rz: HEROS_MUR.rz, s: 1 }, A + 1.45)
    .to(h, { x: 2.3, y: 0.8, z: 2.4, rx: -0.4, ry: 0.8, rz: 0.4, curl: 0, wave: 1, duration: 0.8, ease: "power2.out" }, A + 1.45)
    .to(monde, { chute: 1, duration: 1.3, ease: "none" }, A + 1.6)
    .to(monde, { mur: 0, nuit: 0, dim: 0, poussiere: 0, duration: 0.8, ease: "none" }, A + 1.7);
  rideau("#r-papier", "circle(0% at 60% 38%)", "circle(150% at 60% 38%)", A + 1.8, 0.9);
  tl.to(ROOT, { ...ENCRE_SOMBRE, duration: 0.4, ease: "none" }, A + 2.1)
    .to("#vignette", { opacity: 0, duration: 0.6 }, A + 1.9)
    .to(cam, { x: 0, y: 0, z: 6, lx: 0, ly: 0, lz: 0, par: 0.5, duration: 1.2, ease: "power3.inOut" }, A + 2.0)
    .to(h, { x: 1.55, y: 0.05, z: 0, rx: 0, ry: -0.15, rz: 0.03, s: 1.15, wave: 0.1, duration: 1.0, ease: "power3.inOut" }, A + 2.2);

  // 06 — LA RARETÉ : la carte devient holo, se retourne, sa fiche se dessine
  const R = T.rarete;
  tl.to(h, { holo: 1, wave: 0, duration: 0.5 }, R)
    .set(h, { dos: 1 }, R)
    .to(h, { tilt: 1, duration: 0.4 }, R + 0.2)
    .to(h, { ry: Math.PI, duration: 0.6, ease: "power3.inOut" }, R + 0.8)
    .to(h, { dosP: 1, duration: 0.8, ease: "none" }, R + 1.2)
    .to(h, { ry: Math.PI * 2, duration: 0.5, ease: "power3.inOut" }, R + 2.15)
    .set(h, { ry: 0 }, R + 2.7);
  montre("rarete", R + 0.1);
  entre(TX.rarete, R + 0.15);
  tl.fromTo("#rarete-n", { yPercent: 105 }, { yPercent: 0, duration: 0.4, ease: "power3.out" }, R + 0.35)
    .to("#rarete-n", { scrambleText: { text: "N° 004", chars: "0123456789" }, duration: 0.5, ease: "none" }, R + 0.45);
  apparait(".rarete-bloc .sous-l", R + 0.5);
  apparait("#paliers li", R + 0.6, 0.35);
  apparait("#indice-holo", R + 0.8);
  sort(TX.rarete, T.collection - 0.35);
  tl.to(".rarete-bloc, #indice-holo", { opacity: 0, duration: 0.3 }, T.collection - 0.35);
  cache("rarete", T.collection - 0.05);

  // 07 — LES COLLECTIONS
  const C = T.collection;
  tl.to(h, { tilt: 0, holo: 0.35, x: 2.8, y: 0.5, z: 2.2, s: 1.0, duration: 0.8 }, C)
    .to(cam, { x: 0, y: -0.25, z: 10.8, lx: 0, ly: -0.25, par: 0.6, duration: 1.0, ease: "power3.inOut" }, C);
  cartes.forEach((c, i) => {
    const [gx, gy] = GRILLE[i];
    tl.to(c, { a: 1, duration: 0.1, ease: "none" }, C + 0.2 + i * 0.11)
      .to(c, { x: gx, y: gy, z: 0, rx: 0, ry: 0, rz: 0, duration: 0.85, ease: "power3.out" }, C + 0.2 + i * 0.11);
  });
  tl.to(fx, { vide: 1, duration: 0.3 }, C + 1.15)
    .to(h, { keyframes: [{ x: GRILLE[7][0] + 0.4, y: 1.6, z: 1.6, rz: -0.3, duration: 0.45, ease: "power2.out" }, { x: GRILLE[7][0], y: GRILLE[7][1], z: 0.05, rz: 0, s: CH / HH, duration: 0.45, ease: "power3.in" }] }, C + 1.45)
    .to(fx, { vide: 0, duration: 0.1 }, C + 2.3)
    .to("#compteur-7", { yPercent: -110, duration: 0.25, ease: "power3.in" }, C + 2.35)
    .fromTo("#compteur-8", { yPercent: 110 }, { yPercent: 0, duration: 0.3, ease: "back.out(2)" }, C + 2.45)
    .fromTo("#compteur-badge", { opacity: 0 }, { opacity: 1, duration: 0.3 }, C + 2.6)
    .fromTo(fx, { balaye: -9 }, { balaye: 10, duration: 0.6, ease: "none", immediateRender: false }, C + 2.4)
    .to(fx, { balaye: -99, duration: 0.01 }, C + 3.0)
    .to([...cartes, h], { y: "+=0.28", duration: 0.12, stagger: 0.04, yoyo: true, repeat: 1, ease: "power2.out" }, C + 2.38)
    .fromTo(md, { x: GRILLE[7][0] + 1.2, y: 6, z: 2, ry: -8, s: 0.62, a: 1 }, { x: GRILLE[7][0] + 0.55, y: GRILLE[7][1] + 0.95, z: 0.6, ry: 0, duration: 0.45, ease: "power3.in", immediateRender: false }, C + 2.45)
    .fromTo(cam, { secousse: 1 }, { secousse: 0, duration: 0.35, ease: "power2.out", immediateRender: false }, C + 2.9)
    .fromTo(md, { s: 0.75 }, { s: 0.62, duration: 0.3, ease: "back.out(3)", immediateRender: false }, C + 2.9);
  montre("collection", C + 0.2);
  entre(TX.collection, C + 0.25);
  apparait("#compteur > .mono:first-child, .compteur-n", C + 0.4);
  sort(TX.collection, T.mur - 0.3);
  tl.to("#compteur", { opacity: 0, duration: 0.25 }, T.mur - 0.3);
  cache("collection", T.mur - 0.05);

  // 08 — TON MUR : quatre gestes de l'app, l'un après l'autre : superpose, scotche, déchire, partage
  const M = T.mur;
  rideau("#r-rouge", "inset(100% 0% 0% 0%)", "inset(0% 0% 0% 0%)", M, 0.6);
  tl.to(ROOT, { "--encre": "#FFFFFF", "--encre-2": "rgba(255,255,255,.78)", duration: 0.4, ease: "none" }, M)
    .to(md, { s: 0.001, a: 0, duration: 0.3, ease: "power2.in" }, M)
    .to(h, { holo: 0.12, duration: 0.4 }, M)
    .to(cam, { x: 0.9, y: 0.2, z: 9.2, lx: 0.6, ly: 0.35, par: 0.7, duration: 1.1, ease: "power3.inOut" }, M + 0.6);
  montre("mur", M + 0.25);
  entre(TX.mur, M + 0.3);
  apparait("#verbes li", M + 0.45, 0.3);
  const verbe = (i, t) => { tl.set(VERBES[i], { attr: { "data-etat": "actif" } }, t); if (i) tl.set(VERBES[i - 1], { attr: { "data-etat": "fait" } }, t); };
  // superpose : les cartes glissent sur le mur et se chevauchent, chacune posée à la main (celles du bas à gauche d'abord, pour libérer le texte)
  verbe(0, M + 0.55);
  const ORDRE = [4, 0, 5, 1, 6, 2, 7, 3];
  [...cartes, null].forEach((c, i) => {
    const o = c || h, [x, y, r, s0] = MURPERSO[i], s = c ? s0 : (s0 * CH) / HH, t0 = M + 0.5 + ORDRE.indexOf(i) * 0.1;
    tl.to(o, { keyframes: [
      { x: lerp(o === h ? GRILLE[7][0] : GRILLE[i][0], x, 0.6), y: lerp(o === h ? GRILLE[7][1] : GRILLE[i][1], y, 0.6) + 0.35, z: 1.4, rz: r + hasard(-0.4, 0.4), s: s * 1.08, duration: 0.35, ease: "power2.out" },
      { x, y, z: 0.14 * i, rz: r, s, rx: 0, ry: 0, duration: 0.3, ease: "back.out(1.4)" },
    ] }, t0);
  });
  // scotche : les bandes se déroulent
  verbe(1, M + 1.55);
  [...cartes, h].forEach((o, i) => tl.to(o, { scotch: 1, duration: 0.22, ease: "power2.out" }, M + 1.6 + i * 0.06));
  // déchire : un coin se soulève, l'affiche tremble
  verbe(2, M + 2.25);
  tl.to(cartes[0], { curl: 0.42, duration: 0.45, ease: "power2.inOut" }, M + 2.3)
    .to(cartes[3], { curl: 0.3, duration: 0.4, ease: "power2.inOut" }, M + 2.45)
    .fromTo(cam, { secousse: 0.5 }, { secousse: 0, duration: 0.3, immediateRender: false }, M + 2.5);
  // partage : flash photo, le mur est en ligne
  verbe(3, M + 2.9);
  tl.to("#flash", { opacity: 0.85, duration: 0.05, ease: "none" }, M + 2.95)
    .to("#flash", { opacity: 0, duration: 0.4, ease: "power2.out" }, M + 3.0)
    .fromTo("#partage", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: "back.out(2)" }, M + 3.05);
  sort(TX.mur, M + 3.5);
  tl.to("#verbes, #partage", { opacity: 0, duration: 0.25 }, M + 3.5);
  cache("mur", M + 3.8);
  // recul : ton mur n'est qu'un mur parmi des centaines, et le quartier bouge
  tl.to(cam, { x: 14, y: -9, z: 34, lx: 2.5, ly: 1.5, lz: 0, par: 0.3, duration: 1.4, ease: "power3.inOut" }, M + 3.4)
    .to(fx, { quartier: 1, duration: 1.0, ease: "none" }, M + 3.5)
    .fromTo(cadreMur.material, { opacity: 0 }, { opacity: 1, duration: 0.3, immediateRender: false }, M + 3.7)
    .to(fx, { vie: 1, duration: 0.6 }, M + 4.1);
  montre("quartier", M + 3.85);
  // les encadrés blancs se déroulent, puis les lettres montent dedans
  tl.fromTo(".chap-quartier .titre-geant .ligne, .chap-quartier .sous-l", { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, stagger: 0.08, ease: "power3.inOut" }, M + 3.85)
    .fromTo(TX.quartier, { yPercent: 118 }, { yPercent: 0, duration: 0.5, stagger: 0.02, ease: "expo.out" }, M + 4.05);
  entre(TX.quartierSous, M + 4.25);
  tl.to(TX.quartier, { yPercent: -118, duration: 0.3, stagger: 0.01, ease: "power2.in" }, T.sortir - 0.3);
  sort(TX.quartierSous, T.sortir - 0.3);
  cache("quartier", T.sortir);

  // 09 — SORTIR : on bascule au-dessus du quartier, les scraps se posent sur le plan
  const O = T.sortir;
  rideau("#r-plan", "inset(0% 0% 100% 0%)", "inset(0% 0% 0% 0%)", O, 0.7);
  tl.to(ROOT, { ...ENCRE_SOMBRE, duration: 0.4, ease: "none" }, O)
    .to(fx, { quartier: 0, vie: 0, duration: 0.45, ease: "none" }, O)
    .to(cadreMur.material, { opacity: 0, duration: 0.2 }, O)
    .to([...cartes, h], { scotch: 0, curl: 0, duration: 0.3 }, O)
    .to(cam, { x: 0.4, y: 6.4, z: 6.4, lx: 0.4, ly: PY, lz: -0.7, par: 0.35, duration: 1.3, ease: "power3.inOut" }, O)
    .to(fx, { planVis: 1, duration: 0.3 }, O + 0.4)
    .to(fx, { plan: 1, duration: 1.2, ease: "power2.out" }, O + 0.5);
  [...cartes, null].forEach((c, i) => {
    const [x, z] = versPlan(...EPINGLES[i]);
    const HAUT = c ? 0.82 : 1.0;
    tl.to(c || h, { keyframes: [{ y: 3.0 + i * 0.1, z: 0.5, rz: hasard(-0.3, 0.3), duration: 0.45, ease: "power2.out" }, { x, z, y: PY + HAUT * 0.46, s: HAUT / (c ? CH : HH), rx: -0.55, ry: 0, rz: 0, duration: 0.6, ease: "power3.inOut" }] }, O + 0.25 + i * 0.08);
  });
  tl.to(fx, { toi: 1, duration: 0.3, ease: "back.out(2)" }, O + 1.5)
    .to(fx, { route: 1, duration: 1.0, ease: "power1.inOut" }, O + 1.7)
    .to(fx, { cible: 1, duration: 0.3, ease: "back.out(2)" }, O + 2.5);
  montre("sortir", O + 0.4);
  entre(TX.sortir, O + 0.45);
  apparait("#fiche", O + 2.55);
  sort(TX.sortir, T.fin - 0.3);
  tl.to("#fiche", { opacity: 0, duration: 0.25 }, T.fin - 0.3);
  cache("sortir", T.fin - 0.05);

  // 10 — À TOI : les morceaux reviennent une dernière fois et forment un QR code qui se scanne vraiment
  const F = T.fin;
  tl.to(fx, { planVis: 0, toi: 0, cible: 0, duration: 0.4 }, F)
    .to(fx, { route: 0, duration: 0.4, ease: "power2.in" }, F)
    .to(cartes, { a: 0, y: "-=1.5", duration: 0.5, stagger: 0.03, ease: "power2.in" }, F)
    .to(h, { alpha: 0, y: "-=1.5", duration: 0.5, ease: "power2.in" }, F + 0.05)
    .set("#dessous", { visibility: "visible" }, F + 0.1)
    .fromTo("#dessous", { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.6, ease: "power3.inOut" }, F + 0.1)
    .to(ROOT, { "--encre": "#FFFFFF", "--encre-2": "rgba(255,255,255,.78)", duration: 0.3, ease: "none" }, F + 0.3)
    .to(cam, { x: 0, y: 0, z: 10, lx: 0, ly: 0, lz: 0, par: 0.1, duration: 0.9, ease: "power3.inOut" }, F)
    // la feuille claque sur le mur et se fait scotcher, puis les morceaux arrivent de partout
    .to(fx, { feuille: 1, duration: 0.5, ease: "claque" }, F + 0.4)
    .to(fe, { scotch: 1, duration: 0.3, ease: "power2.out" }, F + 0.85)
    .to(fx, { qr: 1, duration: 1.3, ease: "none" }, F + 0.7)
    .fromTo(cam, { secousse: 0.4 }, { secousse: 0, duration: 0.4, immediateRender: false }, F + 1.95)
    .to(fx, { tampon: 1, duration: 0.35, ease: "claque" }, F + 2.0)
    .fromTo("#dessous-logo span", { yPercent: 105 }, { yPercent: 0, duration: 0.6, ease: "expo.out" }, F + 0.6);
  entre(TX.fin, F + 0.8);
  apparait("#fin-actions, #fin-scan", F + 1.1);
  tl.to({}, { duration: 0.01 }, T.FIN);

  /* ─── Le défilement pilote la timeline */
  const st = ScrollTrigger.create({ trigger: histoire, start: "top top", end: "bottom bottom", scrub: REDUIT ? true : 1.1, animation: tl });
  const yDe = (t) => st.start + (t / T.FIN) * (st.end - st.start);

  /* ═════════ Souris : vent et recollage (ouverture), lampe de poche (nuit), code à retourner (fin) */
  const souris = { x: 0, y: 0, sx: 0, sy: 0, px: innerWidth / 2, py: innerHeight / 2 };
  const lampe = new THREE.Vector2(), rayon = new THREE.Raycaster(), ndc = new THREE.Vector2(), murPlan = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3(), pointBrut = new THREE.Vector3();
  const planTient = new THREE.Plane(new THREE.Vector3(0, 0, 1), -4.5), pointTient = new THREE.Vector3();
  const VERS_HEROS = new THREE.Vector2(HEROS_MUR.x, HEROS_MUR.y);
  const curseur = $("#curseur"), curseurTxt = $("#curseur-txt");
  const cX = gsap.quickTo(curseur, "x", { duration: 0.25, ease: "power3" }), cY = gsap.quickTo(curseur, "y", { duration: 0.25, ease: "power3" });
  let survolDom = null, ouvert = false, proche = -1, procheD = 1e9;
  const enOuverture = () => ouvert && tl.time() < 0.12;
  const enFin = () => tl.time() > T.fin + 1.9;
  const tmpA = [0, 0, 0];
  addEventListener("pointermove", (e) => {
    souris.x = (e.clientX / innerWidth) * 2 - 1; souris.y = -((e.clientY / innerHeight) * 2 - 1);
    ouv.dx += e.clientX - souris.px; ouv.dy += e.clientY - souris.py;
    souris.px = e.clientX; souris.py = e.clientY;
    cX(e.clientX); cY(e.clientY);
  });
  // appuyer : l'affiche du morceau le plus proche se recolle sous la souris
  addEventListener("pointerdown", (e) => {
    if (!enOuverture() || e.target.closest("a, button")) return;
    let P = proche >= 0 && procheD < 260 ? posterDe[proche] : -1;
    if (P < 0 || toutes[P] === hp) P = Math.floor(hasard(0, toutes.length - 1));
    ouv.tient = true; ouv.cible = P;
    const temps = horloge.getElapsedTime();
    parAffiche[P].forEach((i) => { if (mTient[i * 4 + 3] < 0.01) { libre(i, temps, tmpA); mTient.set(tmpA, i * 4); } });
    curseur.classList.add("tient");
  });
  // lâcher : elle éclate de nouveau
  const lacher = () => {
    if (!ouv.tient) return;
    ouv.tient = false;
    curseur.classList.remove("tient");
    const temps = horloge.getElapsedTime(), P = ouv.cible;
    parAffiche[P].forEach((i, n) => {
      const w = mTient[i * 4 + 3];
      libre(i, temps, tmpA);
      for (let a = 0; a < 3; a++) { const vu = lerp(tmpA[a], mTient[i * 4 + a], w); mOff[i * 3 + a] += vu - tmpA[a]; mTient[i * 4 + a] = vu; }
      const [lx, ly] = locaux[i], l = Math.hypot(lx, ly) + 0.2, f = hasard(3, 7);
      mVit[i * 3] += (lx / l) * f; mVit[i * 3 + 1] += (ly / l) * f; mVit[i * 3 + 2] += hasard(-2, 4);
      mSpinV[i] += hasard(-9, 9);
    });
  };
  addEventListener("pointerup", lacher);
  document.addEventListener("pointerover", (e) => { survolDom = e.target.closest("[data-curseur]"); });
  const majCurseur = () => {
    let txt = "";
    if (survolDom) txt = survolDom.dataset.curseur;
    else if (enOuverture()) txt = ouv.tient ? NOMS[toutes[ouv.cible].k] || "" : proche >= 0 && procheD < 40 && Math.hypot(ouv.vx, ouv.vy) < 4 ? NOMS[toutes[posterDe[proche]].k] || "" : "";
    else if (enFin() && surQR) txt = "Scanne-moi";
    curseur.classList.toggle("actif", !!txt);
    if (txt && curseurTxt.textContent !== txt) curseurTxt.textContent = txt;
  };

  /* ═════════ Titre de l'ouverture : la graisse des lettres réagit au curseur */
  let centres = [];
  const mesurerTitre = () => { centres = TX.ville.map((c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
  const graisses = TX.ville.map(() => 600);
  const lentille = () => {
    if (!centres.length || tl.time() > 0.3) return;
    TX.ville.forEach((c, i) => {
      const d = Math.hypot(souris.px - centres[i][0], souris.py - centres[i][1]);
      const cible = 600 - 400 * Math.exp(-(d * d) / (2 * 150 * 150));
      graisses[i] = lerp(graisses[i], cible, 0.12);
      c.style.fontVariationSettings = `"wght" ${graisses[i].toFixed(0)}`;
    });
  };

  /* ═════════ Viseur et étiquettes : calés sur les affiches 3D à l'écran */
  const vZone = $(".v-zone"), vCoins = $(".v-coins"), vStatut = $("#v-statut");
  const COINS = [[-HW / 2, HH / 2], [HW / 2, HH / 2], [HW / 2, -HH / 2], [-HW / 2, -HH / 2]].map(([a, b]) => new THREE.Vector3(a, b, 0));
  const LACHE = [[-0.32, -0.2], [0.3, -0.28], [0.36, 0.22], [-0.24, 0.3]];
  let statut = "";
  const versEcran = (v) => { v.project(camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; };
  const viseur = () => {
    const s = tl.time() > T.scan + 2.0 ? "Capturé" : det.lock > 0.6 ? "Bords trouvés · ne bouge plus" : det.d > 0.55 ? "Presque…" : "Recherche des bords…";
    if (s !== statut) { statut = s; vStatut.textContent = s; }
    if (det.v < 0.001) { vZone.style.opacity = 0; vCoins.style.opacity = 0; return; }
    vZone.style.opacity = det.v; vCoins.style.opacity = det.v;
    const E = COINS.map((c) => versEcran(c.clone().applyMatrix4(heros.matrixWorld)));
    const w = Math.hypot(E[1][0] - E[0][0], E[1][1] - E[0][1]), hh = Math.hypot(E[3][0] - E[0][0], E[3][1] - E[0][1]);
    const k = 1 - Math.pow(1 - det.d, 3), tr = (1 - det.d) * 0.06;
    const P = E.map(([x, y], i) => [x + LACHE[i][0] * w * (1 - k) + Math.sin(det.d * 47 + i * 2.1) * w * tr, y + LACHE[i][1] * hh * (1 - k) + Math.cos(det.d * 39 + i * 1.3) * hh * tr]);
    vZone.setAttribute("points", P.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" "));
    vZone.style.fill = `rgba(255,0,0,${(0.06 + det.lock * 0.14).toFixed(3)})`;
    const L = 0.2 * det.lock;
    vCoins.setAttribute("d", det.lock < 0.01 ? "" : P.map((p, i) => { const a = P[(i + 3) % 4], b = P[(i + 1) % 4]; return `M${p[0] + (a[0] - p[0]) * L} ${p[1] + (a[1] - p[1]) * L}L${p[0]} ${p[1]}L${p[0] + (b[0] - p[0]) * L} ${p[1] + (b[1] - p[1]) * L}`; }).join(""));
  };
  const etiquettes = () => {
    ETIQ.forEach((el, i) => {
      const v = fx.etiq[i];
      if (v < 0.01) { if (el.style.visibility !== "hidden") el.style.visibility = "hidden"; return; }
      const p = etiquetees[i];
      const [x, y] = versEcran(new THREE.Vector3(-p.w / 2 + 0.05, p.hh / 2 - 0.05, 0).applyMatrix4(p.m.matrixWorld));
      el.style.visibility = "visible";
      el.style.opacity = Math.min(1, v * 1.4);
      el.style.transform = `translate(${x.toFixed(1)}px, ${(y - 32).toFixed(1)}px) scaleX(${v.toFixed(3)})`;
    });
  };

  /* ═════════ La boucle */
  const horloge = new THREE.Clock();
  const tmpV = new THREE.Vector3(), tmpL = new THREE.Vector3(), tmpM = new THREE.Matrix4(), tientR = new THREE.Vector3();
  const recul = () => clamp(1.7 / camera.aspect, 1, 1.55);
  let vitesse = 0, dernier = 0, surQR = false, dernierQR = -99;
  const scotchsVisibles = (sc, v) => { sc.mat.opacity = v * 0.92; sc.bandes.forEach((b) => { b.scale.x = Math.max(0.001, v); b.visible = v > 0.01; }); };

  const rendre = () => {
    const temps = horloge.getElapsedTime(), dt = Math.min(0.05, temps - dernier); dernier = temps;
    const t = tl.time();
    souris.sx = lerp(souris.sx, souris.x, 0.06); souris.sy = lerp(souris.sy, souris.y, 0.06);
    vitesse = lerp(vitesse, clamp(((lenis && lenis.velocity) || 0) * 0.006, -0.45, 0.45), 0.1);
    ouv.vx = lerp(ouv.vx, ouv.dx, 0.5); ouv.vy = lerp(ouv.vy, ouv.dy, 0.5); ouv.dx = 0; ouv.dy = 0;
    const vm = Math.hypot(ouv.vx, ouv.vy);

    // caméra
    const k = recul();
    tmpL.set(cam.lx, cam.ly, cam.lz);
    tmpV.set(cam.x, cam.y, cam.z).sub(tmpL).multiplyScalar(k).add(tmpL);
    tmpV.x += souris.sx * 0.55 * cam.par + (Math.random() - 0.5) * 0.12 * cam.secousse;
    tmpV.y += souris.sy * 0.32 * cam.par + (Math.random() - 0.5) * 0.12 * cam.secousse;
    // au-dessus du quartier, la caméra dérive doucement, même sans défiler
    tmpV.x += Math.sin(temps * 0.23) * 2.2 * fx.vie; tmpV.y += Math.cos(temps * 0.17) * 1.4 * fx.vie; tmpV.z += Math.sin(temps * 0.13) * 2.5 * fx.vie;
    camera.position.copy(tmpV);
    camera.lookAt(tmpL);
    camera.updateMatrixWorld();

    // lampe de poche
    ndc.set(souris.sx, souris.sy);
    rayon.setFromCamera(ndc, camera);
    if (rayon.ray.intersectPlane(murPlan, point)) lampe.set(point.x, point.y);
    lampe.lerp(VERS_HEROS, monde.lumAuto);

    // les phares d'une voiture balaient le mur de temps en temps
    if (monde.phares > 0.05 && temps > prochainPhare) { phareDebut = temps; prochainPhare = temps + 4 + Math.random() * 4; }
    const pp = (temps - phareDebut) / 1.4;
    if (pp >= 0 && pp <= 1) phare.set(camera.position.x - 11 + pp * 22, -1.4, Math.sin(pp * Math.PI) * 0.95 * monde.phares);
    else phare.z = 0;
    const majNuit = (u, nuit) => { u.uLight.value.copy(lampe); u.uPhare.value.copy(phare); u.uNuit.value = nuit; };
    const um = mur.material.uniforms;
    majNuit(um, monde.nuit); um.uVis.value = monde.mur;
    mur.visible = monde.mur > 0.002;

    // les morceaux : le vent de la souris, l'affiche recollée, puis chacun à sa place sur le mur
    morc.mesh.visible = monde.colle < 0.999;
    if (morc.mesh.visible) {
      if (monde.colle > 0.001) lacher();
      uMo.uTime.value = temps; uMo.uApp.value = REDUIT ? 1 : monde.apparition; uMo.uColle.value = monde.colle;
      uMo.uAlpha.value = 1 - lisse(clamp((monde.colle - 0.975) / 0.022, 0, 1));
      const actif = enOuverture() && monde.colle < 0.001, E = tmpM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
      const W = innerWidth, H = innerHeight, R = 190;
      let cx = 0, cy = 0;
      if (ouv.tient) { ndc.set(souris.x, souris.y); rayon.setFromCamera(ndc, camera); if (rayon.ray.intersectPlane(planTient, pointTient)) { cx = pointTient.x; cy = pointTient.y; } }
      tientR.x = lerp(tientR.x, clamp(ouv.vy * 0.03, -0.6, 0.6), 0.12); tientR.y = lerp(tientR.y, clamp(ouv.vx * 0.03, -0.6, 0.6), 0.12); tientR.z = lerp(tientR.z, clamp(-ouv.vx * 0.008, -0.25, 0.25), 0.12);
      uMo.uTientR.value.copy(tientR);
      const ET = uMo.uEchTient.value, co = Math.cos(tientR.z), si = Math.sin(tientR.z);
      let pi = -1, pd = 1e9;
      for (let i = 0; i < NM; i++) {
        const i3 = i * 3, i4 = i * 4;
        let w = mTient[i4 + 3];
        if (ouv.tient && posterDe[i] === ouv.cible) {
          const [lx, ly] = locaux[i], k = 0.16 * mVif[i];
          mTient[i4] += (cx + (co * lx - si * ly) * ET - mTient[i4]) * k;
          mTient[i4 + 1] += (cy + (si * lx + co * ly) * ET - mTient[i4 + 1]) * k;
          mTient[i4 + 2] += (4.5 - mTient[i4 + 2]) * k;
          w += (1 - w) * 0.07 * mVif[i];
        } else if (w > 0) w = w < 0.005 ? 0 : w * 0.82;
        mTient[i4 + 3] = w;
        if (actif) {
          libre(i, temps, tmpA);
          const qx = E[0] * tmpA[0] + E[4] * tmpA[1] + E[8] * tmpA[2] + E[12], qy = E[1] * tmpA[0] + E[5] * tmpA[1] + E[9] * tmpA[2] + E[13], qw = E[3] * tmpA[0] + E[7] * tmpA[1] + E[11] * tmpA[2] + E[15];
          if (qw > 0.5) {
            const sx = (qx / qw * 0.5 + 0.5) * W - souris.px, sy = (0.5 - qy / qw * 0.5) * H - souris.py, d = Math.hypot(sx, sy);
            if (d < pd && w < 0.01) { pd = d; pi = i; }
            if (d < R && vm > 0.4) {
              // souffler : le morceau part dans le sens du geste, s'écarte un peu et tourne
              const f = (1 - d / R) ** 2, wpp = (qw * 0.63) / H;
              mVit[i3] += (ouv.vx * 11 + (sx / (d + 1)) * vm * 3) * wpp * f;
              mVit[i3 + 1] -= (ouv.vy * 11 + (sy / (d + 1)) * vm * 3) * wpp * f;
              mVit[i3 + 2] += vm * wpp * f * 5;
              mSpinV[i] += (i % 2 ? 1 : -1) * vm * f * 0.3;
            }
          }
        }
        mVit[i3] += (-mOff[i3] * 2.0 - mVit[i3] * 1.6) * dt; mVit[i3 + 1] += (-mOff[i3 + 1] * 2.0 - mVit[i3 + 1] * 1.6) * dt; mVit[i3 + 2] += (-mOff[i3 + 2] * 2.0 - mVit[i3 + 2] * 1.6) * dt;
        mOff[i3] += mVit[i3] * dt; mOff[i3 + 1] += mVit[i3 + 1] * dt; mOff[i3 + 2] += mVit[i3 + 2] * dt;
        // la rotation revient doucement face à nous (au tour le plus proche) : les morceaux retrouvent leurs couleurs
        const ecart = mSpin[i] - Math.round(mSpin[i] / 6.2832) * 6.2832;
        mSpinV[i] += (-ecart * 2.2 - mSpinV[i] * 1.2) * dt;
        mSpin[i] += mSpinV[i] * dt;
      }
      morc.attrs.aOff.needsUpdate = morc.attrs.aSpin.needsUpdate = morc.attrs.aTient.needsUpdate = true;
      proche = pi; procheD = pd;
    }

    // les affiches du mur : elles prennent le relais des morceaux quand tout est recollé
    const affVis = lisse(clamp((monde.colle - 0.95) / 0.03, 0, 1));
    toutes.forEach((p) => {
      if (p === hp && h.libre > 0.5) return;
      const m = p.mur;
      p.m.position.set(m.x, m.y, m.z); p.m.rotation.set(0, 0, m.rz); p.m.scale.setScalar(1);
      let alpha = affVis;
      if (p !== hp) {
        const c = clamp((monde.chute - p.delai) / 0.55, 0, 1);
        if (c > 0) { p.m.position.y -= c * c * 9; p.m.position.z += c * 1.2; p.m.rotateZ(c * p.tourne); p.m.rotateX(c * 1.1); alpha *= 1 - lisse(clamp((c - 0.4) / 0.6, 0, 1)); }
      }
      p.m.visible = alpha > 0.002;
      if (!p.m.visible) return;
      const u = p.m.material.uniforms;
      u.uTime.value = temps; u.uBend.value = vitesse * 0.3; u.uFlou.value = 0;
      u.uGris.value = clamp((monde.grisX - m.x) / 1.6, 0, 1) * (p === hp ? 1 - h.couleur : 1);
      u.uDim.value = p === hp ? 0 : monde.dim;
      u.uGlow.value = p === hp ? h.glow : 0;
      majNuit(u, monde.nuit * (p === hp ? 1 - h.libre : 1));
      u.uAlpha.value = alpha;
    });

    // l'héroïne quand elle est libre
    const uh = heros.material.uniforms;
    if (h.libre > 0.5) {
      heros.position.set(h.x, h.y, h.z);
      heros.rotation.set(h.rx - souris.sy * 0.28 * h.tilt, h.ry + souris.sx * 0.45 * h.tilt, h.rz);
      heros.scale.setScalar(Math.max(0.0001, h.s));
      heros.visible = h.alpha > 0.002;
      uh.uAlpha.value = h.alpha; uh.uBend.value = t > T.mur && t < T.sortir ? 0 : vitesse * 0.4; uh.uFlou.value = 0; uh.uDim.value = 0; uh.uNuit.value = 0; uh.uGlow.value = 0; uh.uTime.value = temps;
    }
    uh.uCurl.value = h.curl; uh.uWave.value = h.wave; uh.uScan.value = h.scan; uh.uScanOn.value = h.scanOn; uh.uLock.value = h.lock;
    uh.uHolo.value = h.holo; uh.uADos.value = h.dos; uh.uFlash.value = h.flash; uh.uMouse.value.set(souris.sx, souris.sy); uh.uBalaye.value = fx.balaye;
    if (dos.p !== h.dosP) { dos.p = h.dosP; dos.dessiner(h.dosP); }
    scotchsVisibles(scotchHeros, h.scotch);
    const ur = reste.material.uniforms;
    ur.uAlpha.value = fx.reste * monde.mur; majNuit(ur, monde.nuit); ur.uDim.value = monde.dim * 0.6; reste.visible = ur.uAlpha.value > 0.01;

    // la collection
    const enMur = t > T.mur && t < T.sortir;
    cartes.forEach((c) => {
      c.m.position.set(c.x, c.y, c.z); c.m.rotation.set(c.rx, c.ry, c.rz); c.m.scale.setScalar(Math.max(0.0001, c.s));
      c.m.visible = c.a > 0.002;
      const u = c.m.material.uniforms;
      u.uTime.value = temps; u.uAlpha.value = c.a; u.uBend.value = enMur ? 0 : vitesse * 0.4; u.uWave.value = c.wave; u.uCurl.value = c.curl; u.uBalaye.value = fx.balaye;
      scotchsVisibles(c.scotchs, c.scotch);
    });
    vide.material.opacity = fx.vide; vide.visible = fx.vide > 0.01;
    medaille.position.set(md.x, md.y, md.z); medaille.rotation.set(md.rx, md.ry, 0); medaille.scale.setScalar(Math.max(0.0001, md.s));
    medaille.visible = md.a > 0.01; matsMed.forEach((m) => { m.opacity = md.a; });

    // le quartier
    const umo = mosa.material.uniforms;
    umo.uQ.value = fx.quartier; umo.uTime.value = temps; umo.uVie.value = fx.vie;
    mosa.visible = fx.quartier > 0.001;
    cadreMur.visible = cadreMur.material.opacity > 0.01;

    // le plan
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

    // le code de la fin : la feuille claque, les morceaux arrivent, le survol les retourne
    const fv = fx.feuille, uf = feuille.material.uniforms;
    feuille.visible = fv > 0.001;
    if (feuille.visible) {
      feuille.position.z = (1 - Math.min(1, fv)) * 2.5; feuille.scale.setScalar(1.25 - 0.25 * fv);
      uf.uCurl.value = Math.max(0, 0.7 * (1 - fv)); uf.uAlpha.value = clamp(fv * 4, 0, 1); uf.uTime.value = temps;
    }
    scotchsVisibles(scotchFeuille, fe.scotch);
    tampon.visible = fx.tampon > 0.001; tampon.material.opacity = clamp(fx.tampon * 3, 0, 1); tampon.scale.setScalar(Math.max(0.001, 2.2 - 1.2 * fx.tampon));
    code.mesh.visible = fx.qr > 0.001;
    surQR = false;
    if (code.mesh.visible) {
      code.mesh.material.uniforms.uIn.value = fx.qr;
      if (enFin()) {
        ndc.set(souris.x, souris.y); rayon.setFromCamera(ndc, camera);
        surQR = !!rayon.ray.intersectPlane(murPlan, pointBrut) && Math.abs(pointBrut.x - QX) < SQ / 2 && Math.abs(pointBrut.y - QY) < SQ / 2;
        if (surQR && vm > 0.4) {
          dernierQR = temps;
          for (let i = 0; i < NC; i++) { const dx = posC[i][0] - pointBrut.x, dy = posC[i][1] - pointBrut.y; if (dx * dx + dy * dy < 0.18) cDernier[i] = temps; }
        }
        // personne ne touche ? une vague passe en diagonale et montre ce que cachent les morceaux
        if (temps - dernierQR > 5 && temps > prochainBalayage) { balayage = temps; prochainBalayage = temps + 9; }
        const pb = (temps - balayage) / 1.6;
        if (pb >= 0 && pb <= 1) {
          const front = lerp(-SQ * 0.75, SQ * 0.75, pb);
          for (let i = 0; i < NC; i++) if (Math.abs((posC[i][0] - QX - (posC[i][1] - QY)) * 0.7071 - front) < 0.09) cDernier[i] = Math.max(cDernier[i], temps - 0.75);
        }
      }
      for (let i = 0; i < NC; i++) {
        const cible = temps - cDernier[i] < 1.1 ? 1 : 0;
        cEtat[i * 2] += (cible - cEtat[i * 2]) * 0.14;
        cEtat[i * 2 + 1] = Math.sin(cEtat[i * 2] * Math.PI);
      }
      code.attrs.aEtat.needsUpdate = true;
    }

    poussieres.material.uniforms.uTime.value = temps; poussieres.material.uniforms.uVis.value = monde.poussiere;
    poussieres.material.uniforms.uEchelle.value = renderer.getPixelRatio() * innerHeight / 900;
    poussieres.visible = monde.poussiere > 0.01;

    heros.updateMatrixWorld();
    etiquetees.forEach((p) => p.m.updateMatrixWorld());
    viseur();
    etiquettes();
    lentille();
    majCurseur();
    renderer.render(scene, camera);
  };

  const taille = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    if (ouvert) mesurerTitre();
  };
  taille();
  addEventListener("resize", () => { taille(); ScrollTrigger.refresh(); });

  /* ═════════ Interface : sommaire, progression */
  const progN = $("#prog-n"), progB = $("#prog-barre"), enteteT = $("#entete-titre");
  let chapCourant = -1;
  const DEBUTS = CHAPITRES.map(([id]) => T[id]);
  const majInterface = () => {
    const t = tl.time();
    let i = 0;
    DEBUTS.forEach((d, j) => { if (t >= d - 0.05) i = j; });
    if (i !== chapCourant) {
      chapCourant = i;
      boutonsSommaire.forEach((b, j) => b.classList.toggle("actif", j === i));
      progN.textContent = String(i + 1).padStart(2, "0");
      gsap.to(enteteT, { scrambleText: { text: CHAPITRES[i][1], chars: "abcdefghijklmnopqrstuvwxyz", speed: 0.6 }, duration: 0.5, overwrite: true });
    }
    gsap.set(progB, { scaleX: t / T.FIN });
    const fond = t < T.arrache + 2.0 ? "sombre" : t < T.mur ? "clair" : t < T.sortir ? "rouge" : t < T.fin + 0.2 ? "clair" : "rouge";
    if (document.body.dataset.fond !== fond) document.body.dataset.fond = fond;
  };
  $$("[data-aller]").forEach((b) => b.addEventListener("click", (e) => {
    e.preventDefault();
    const id = b.dataset.aller, ch = CHAPITRES.find(([c]) => c === id), t = id === "0" ? 0 : ch ? ch[2] : 0;
    if (lenis) lenis.scrollTo(yDe(t), { duration: 2.4, easing: (x) => 1 - Math.pow(1 - x, 4) });
    else scrollTo(0, yDe(t));
  }));

  gsap.ticker.add(() => { rendre(); majInterface(); });

  /* ═════════ L'ouverture : le compteur s'efface, une pile d'affiches claque puis éclate en morceaux */
  gsap.set(TX.ville, { yPercent: 118 });
  gsap.set("#compteur-8", { yPercent: 110 });
  gsap.set(sec("ville"), { autoAlpha: 1 });
  gsap.set(".chap-ville .surtitre, #ville-aide", { opacity: 0 });
  gsap.timeline({ delay: 0.2, onComplete: () => { ouvert = true; mesurerTitre(); if (lenis) lenis.start(); } })
    .to("#chargeur-n", { yPercent: -30, opacity: 0, duration: 0.6, ease: "power3.in" })
    .to(".chargeur-haut, .chargeur-bas", { opacity: 0, duration: 0.3 }, 0)
    .to("#chargeur", { clipPath: "inset(0% 0% 100% 0%)", duration: 1.0, ease: "expo.inOut" }, 0.35)
    .fromTo(monde, { apparition: 0 }, { apparition: 1, duration: 2.6, ease: "none" }, 0.55)
    .fromTo(cam, { z: 19 }, { z: 14, duration: 2.6, ease: "expo.out" }, 0.45)
    .fromTo(cam, { secousse: 0.5 }, { secousse: 0, duration: 0.7, ease: "power2.out", immediateRender: false }, 0.97)
    .to(TX.ville, { yPercent: 0, duration: 1.1, stagger: 0.035, ease: "expo.out" }, 1.0)
    .to(".chap-ville .surtitre, #ville-aide", { opacity: 1, duration: 0.6, stagger: 0.2 }, 1.5)
    .set("#chargeur", { display: "none" });
  window.__scrap = { tl, st, T, yDe, lenis, ouv, fx, camera, monde };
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
