/* SCRAP — vitrine v2 · l'histoire d'une affiche
 * Une seule scène 3D, fixe, pilotée par une timeline au défilement (GSAP ScrollTrigger + Lenis).
 * Fil rouge : l'affiche « Seb Radix ». Elle tourne dans un tourbillon d'affiches (qu'on fait tourner
 * à la souris), se colle au mur de nuit, se fait scanner, s'arrache en entier, devient une carte holo,
 * complète une collection, se pose sur ton mur (qui révèle le quartier), se plante sur le plan de
 * Belleville. À la fin, un mur d'affiches couvre l'écran : on l'arrache pour découvrir SCRAP.
 * Règle des textes animés : leur état de départ est posé dès la création de la timeline
 * (immediateRender), sinon le mot s'affiche, disparaît, puis remonte. */
import * as THREE from "three";
import { materielAffiche, materielMur, materielPlan, poussiere, mosaique, murArrache, texture, textureMur, dosAnime, texturePlan, textureReste, textureMedaille } from "./gl.js";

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
const monde = { nuit: 0, mur: 0, grisX: -30, dim: 0, chute: 0, lumAuto: 0, apparition: 0, phares: 0, poussiere: 1 };
const h = { libre: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, curl: 0, wave: 0, scan: 0, scanOn: 0, lock: 0, holo: 0, dos: 0, dosP: 0, flash: 0, glow: 0, couleur: 0, tilt: 0, alpha: 1, scotch: 0 };
const det = { v: 0, d: 0, lock: 0 };
const fx = { plan: 0, planVis: 0, route: 0, toi: 0, cible: 0, vide: 0, balaye: -99, quartier: 0, vie: 0, reste: 0, murIn: 0, dechire: 0, etiq: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 } };
const md = { x: 0, y: 6, z: 1, ry: 0, rx: 0, s: 0.6, a: 0 };
const vortex = { angle: 0, vitesse: 0.12, tient: false, dernierX: 0, bouge: 0, cible: null };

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

  /* ─── Les affiches : un tourbillon au début, un collage sur le mur ensuite */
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
  const N_TOUR = fentes.length + 1;
  const tour = (i) => ({ theta: (i / N_TOUR) * Math.PI * 2 * 2.3 + hasard(-0.15, 0.15), yv: lerp(-4.0, 4.0, i / N_TOUR) + hasard(-0.3, 0.3), r: hasard(5.6, 7.4), rx: hasard(-0.25, 0.25), rz: hasard(-0.3, 0.3) });
  const affiches = fentes.map((f, i) => {
    const k = f.cle || MUR_CLES[ki++ % MUR_CLES.length], r = RATIO(k);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(f.h * r, f.h, 8, 8), materielAffiche(textures[k], f.h * r, f.h));
    scene.add(m);
    return { m, k, w: f.h * r, hh: f.h, t: 0, flip: 0, survol: 0, ...tour(i), mur: { x: f.x, y: f.y, z: 0.001 + (i % 7) * 0.004, rz: f.rz }, phase: hasard(0, 6.28), delai: hasard(0, 0.45), tourne: hasard(-2, 2) };
  });
  const etiquetees = cibles.map((i) => affiches[i]);

  /* ─── L'héroïne */
  const HH = 2.0, HW = HH * RATIO(HEROS);
  const heros = new THREE.Mesh(new THREE.PlaneGeometry(HW, HH, 64, 64), materielAffiche(textures[HEROS], HW, HH));
  const dos = dosAnime({ num: "004", titre: "Seb Radix", lieu: "Rue Ramponeau, Paris 20e", palier: "Mythique", rang: "4e à l'avoir capturée", date: "17.11.26" });
  heros.material.uniforms.uDos.value = dos.texture;
  heros.renderOrder = 5;
  scene.add(heros);
  const hp = { m: heros, k: HEROS, w: HW, hh: HH, t: 0, flip: 0, survol: 0, ...tour(N_TOUR - 1), theta: 0.5, yv: -0.6, r: 6.4, mur: { x: 3, y: 0.15, z: 0.06, rz: -0.02 }, phase: 1, delai: 0.2 };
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

  /* ─── L'atlas des affiches (pour la mosaïque du quartier et le mur final) */
  const cles = aCharger.filter((k) => textures[k].image);
  const atlasC = document.createElement("canvas"); atlasC.width = atlasC.height = 2048;
  const ax = atlasC.getContext("2d"), CELL = 2048 / 6;
  const cellules = cles.slice(0, 36).map((k, i) => {
    const img = textures[k].image, r = RATIO(k), hgt = CELL - 8, wid = Math.min(CELL - 8, hgt * r);
    const x0 = (i % 6) * CELL + (CELL - wid) / 2, y0 = Math.floor(i / 6) * CELL + 4;
    ax.drawImage(img, x0, y0, wid, hgt);
    return { cell: [x0 / 2048, 1 - (y0 + hgt) / 2048, wid / 2048, hgt / 2048], ratio: wid / hgt };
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

  /* ─── Le mur final, qui couvre l'écran ; on l'arrache pour découvrir SCRAP */
  const donneesF = [], autoF = [];
  for (let couche = 0; couche < 2; couche++) {
    for (let y = -4.6; y <= 4.7; y += 0.74) for (let x = -10.5; x <= 10.6; x += 0.62) {
      const c = auHasard(), px = x + hasard(-0.18, 0.18) + (couche ? 0.31 : 0), py = y + hasard(-0.15, 0.15) + (couche ? 0.37 : 0);
      donneesF.push({ aPos: [px, py, couche * 0.02 + hasard(0, 0.25)], aCell: c.cell, aRatio: c.ratio, aEch: hasard(1.0, 1.35), aRot: hasard(-0.22, 0.22), aDel: hasard(0, 0.6), aDir: hasard(-1, 1), aK: 0 });
      autoF.push(Math.hypot(px * 0.8, py) / 11 + hasard(0, 0.12));
    }
  }
  const murFin = murArrache(atlas, donneesF);
  scene.add(murFin.mesh);
  const N_F = donneesF.length, kF = murFin.attrK.array, debutF = new Float32Array(N_F).fill(1e9), posF = donneesF.map((d) => d.aPos);

  /* ═════════ Les textes */
  const lignes = (el) => new SplitText(el, { type: "lines", mask: "lines", linesClass: "ligne-int" }).lines;
  const lettres = (el) => new SplitText($$(".ligne", el), { type: "chars", charsClass: "lettre" }).chars;
  const TX = {
    ville: lettres($("#t-ville")), passes: lignes($("#t-passes")), plus: lignes($("#t-plus")), sauf: lettres($("#t-sauf")), oeil: lignes($("#t-oeil")),
    arrache: lettres($("#t-arrache")), arracheSous: lignes($("#t-arrache-sous")), rarete: lignes($("#t-rarete")), collection: lignes($("#t-collection")),
    mur: lignes($("#t-mur")), quartier: lettres($("#t-quartier")), quartierSous: lignes($("#t-quartier-sous")), sortir: lignes($("#t-sortir")),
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

  // 01 — LA VILLE : le tourbillon se pose sur le mur, la nuit tombe
  tl.to(TX.ville, { yPercent: -118, duration: 0.4, stagger: 0.01, ease: "power2.in" }, 0.12)
    .to(".chap-ville .surtitre, #ville-aide", { opacity: 0, duration: 0.25 }, 0.12)
    .to(sec("ville"), { autoAlpha: 0, duration: 0.15, ease: "none" }, 0.55)
    .to(affiches, { t: 1, duration: 1.0, stagger: { each: 0.022, from: "random" }, ease: "power3.inOut" }, 0.25)
    .to(hp, { t: 1, duration: 1.0, ease: "power3.inOut" }, 0.8)
    .to(cam, { x: -5.2, y: 0, z: 7.4, lx: -5.2, ly: 0, lz: 0, duration: 2.0, ease: "power2.inOut" }, 0.3)
    .to(monde, { mur: 1, duration: 0.8, ease: "none" }, 0.9)
    .to(monde, { nuit: 1, duration: 1.2, ease: "none" }, 0.8)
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

  // 10 — À TOI : un mur d'affiches recouvre tout ; on l'arrache (souris ou défilement) et SCRAP apparaît dessous
  const F = T.fin;
  tl.to(fx, { planVis: 0, toi: 0, cible: 0, duration: 0.4 }, F)
    .to(fx, { route: 0, duration: 0.4, ease: "power2.in" }, F)
    .to(cartes, { a: 0, y: "-=1.5", duration: 0.5, stagger: 0.03, ease: "power2.in" }, F)
    .to(h, { alpha: 0, y: "-=1.5", duration: 0.5, ease: "power2.in" }, F + 0.05)
    .set("#dessous", { visibility: "visible" }, F + 0.1)
    .fromTo("#dessous", { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.6, ease: "power3.inOut" }, F + 0.1)
    .fromTo("#dessous-logo, #t-fin, #fin-actions", { opacity: 0 }, { opacity: 1, duration: 0.01 }, F + 1.1)
    .to(ROOT, { "--encre": "#FFFFFF", "--encre-2": "rgba(255,255,255,.78)", duration: 0.3, ease: "none" }, F + 0.3)
    .to(cam, { x: 0, y: 0, z: 10, lx: 0, ly: 0, lz: 0, par: 0.12, duration: 0.9, ease: "power3.inOut" }, F)
    .to(fx, { murIn: 1, duration: 1.0, ease: "none" }, F + 0.35)
    .fromTo(cam, { secousse: 0.6 }, { secousse: 0, duration: 0.6, immediateRender: false }, F + 0.9);
  montre("fin", F + 1.25);
  tl.fromTo(".indice-fin", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: "back.out(2)" }, F + 1.3)
    .to(fx, { dechire: 1, duration: 2.0, ease: "power1.in" }, F + 1.5)
    .to(".indice-fin", { opacity: 0, duration: 0.3 }, F + 2.4);
  cache("fin", F + 2.7);
  tl.fromTo("#dessous-logo span", { scale: 0.86 }, { scale: 1, duration: 1.5, ease: "power2.out" }, F + 1.6)
    .to({}, { duration: 0.01 }, T.FIN);

  /* ─── Le défilement pilote la timeline */
  const st = ScrollTrigger.create({ trigger: histoire, start: "top top", end: "bottom bottom", scrub: REDUIT ? true : 1.1, animation: tl });
  const yDe = (t) => st.start + (t / T.FIN) * (st.end - st.start);

  /* ═════════ Souris : lampe de poche, tourbillon, survol, arrachage */
  const souris = { x: 0, y: 0, sx: 0, sy: 0, px: innerWidth / 2, py: innerHeight / 2 };
  const lampe = new THREE.Vector2(), rayon = new THREE.Raycaster(), ndc = new THREE.Vector2(), murPlan = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3(), pointBrut = new THREE.Vector3();
  const VERS_HEROS = new THREE.Vector2(HEROS_MUR.x, HEROS_MUR.y);
  const curseur = $("#curseur"), curseurTxt = $("#curseur-txt");
  const cX = gsap.quickTo(curseur, "x", { duration: 0.25, ease: "power3" }), cY = gsap.quickTo(curseur, "y", { duration: 0.25, ease: "power3" });
  let survolDom = null, survolAffiche = null, ouvert = false;
  const enOuverture = () => ouvert && tl.time() < 0.12;
  const enFin = () => tl.time() > T.fin + 1.0;
  addEventListener("pointermove", (e) => {
    souris.x = (e.clientX / innerWidth) * 2 - 1; souris.y = -((e.clientY / innerHeight) * 2 - 1); souris.px = e.clientX; souris.py = e.clientY;
    cX(e.clientX); cY(e.clientY);
    if (vortex.tient) { const dx = e.clientX - vortex.dernierX; vortex.dernierX = e.clientX; vortex.angle += dx * 0.006; vortex.vitesse = dx * 0.35; vortex.bouge += Math.abs(dx); }
    // à la fin, la souris arrache les affiches sur son passage
    if (enFin()) {
      ndc.set(souris.x, souris.y);
      rayon.setFromCamera(ndc, camera);
      if (rayon.ray.intersectPlane(murPlan, pointBrut)) {
        const maintenant = performance.now() / 1000;
        for (let i = 0; i < N_F; i++) {
          if (debutF[i] < 1e8) continue;
          const dx = posF[i][0] - pointBrut.x, dy = posF[i][1] - pointBrut.y;
          if (dx * dx + dy * dy < 0.75) debutF[i] = maintenant + Math.random() * 0.08;
        }
      }
    }
  });
  addEventListener("pointerdown", (e) => {
    if (!enOuverture() || e.target.closest("a, button")) return;
    vortex.tient = true; vortex.dernierX = e.clientX; vortex.bouge = 0; vortex.cible = survolAffiche;
    curseur.classList.add("tient");
  });
  addEventListener("pointerup", () => {
    if (!vortex.tient) return;
    vortex.tient = false;
    curseur.classList.remove("tient");
    const p = vortex.cible; // l'affiche sous la souris au moment du clic (le survol est suspendu pendant l'appui)
    if (vortex.bouge < 6 && p) gsap.to(p, { flip: Math.round(p.flip) + 1, duration: 1.1, ease: "power3.inOut" });
    vortex.cible = null;
  });
  document.addEventListener("pointerover", (e) => { survolDom = e.target.closest("[data-curseur]"); });
  const majCurseur = () => {
    let txt = "";
    if (survolDom) txt = survolDom.dataset.curseur;
    else if (enOuverture()) txt = vortex.tient ? "Ça tourne" : survolAffiche ? NOMS[survolAffiche.k] || "" : "";
    else if (enFin() && fx.dechire < 0.9) txt = "Arrache";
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
  const tmpV = new THREE.Vector3(), tmpL = new THREE.Vector3(), qV = new THREE.Quaternion(), qM = new THREE.Quaternion(), qF = new THREE.Quaternion(), eul = new THREE.Euler(), AXE_Y = new THREE.Vector3(0, 1, 0);
  const RESSORT = gsap.parseEase("back.out(1.7)"), DOUX = gsap.parseEase("power2.inOut");
  const recul = () => clamp(1.7 / camera.aspect, 1, 1.55);
  let vitesse = 0, dernier = 0;
  const poserAffiche = (p, temps) => {
    const a = p.theta + vortex.angle;
    let vx = Math.sin(a) * p.r, vy = p.yv + Math.sin(temps * 0.5 + p.phase) * 0.18, vz = Math.cos(a) * p.r - 2.5;
    const ix = souris.sy * 0.12, iz = -souris.sx * 0.1;
    [vy, vz] = [vy * Math.cos(ix) - vz * Math.sin(ix), vy * Math.sin(ix) + vz * Math.cos(ix)];
    [vx, vy] = [vx * Math.cos(iz) - vy * Math.sin(iz), vx * Math.sin(iz) + vy * Math.cos(iz)];
    const e = DOUX(p.t), m = p.mur;
    p.m.position.set(lerp(vx, m.x, e), lerp(vy, m.y, e), lerp(vz, m.z, e));
    qV.setFromEuler(eul.set(p.rx + Math.sin(temps * 0.4 + p.phase) * 0.1, Math.sin(a) * 0.7, p.rz));
    qM.setFromEuler(eul.set(0, 0, m.rz));
    p.m.quaternion.slerpQuaternions(qV, qM, e);
    if (p.flip) p.m.quaternion.multiply(qF.setFromAxisAngle(AXE_Y, p.flip * Math.PI * 2));
    return e;
  };
  const scotchsVisibles = (sc, v) => { sc.mat.opacity = v * 0.92; sc.bandes.forEach((b) => { b.scale.x = Math.max(0.001, v); b.visible = v > 0.01; }); };

  const rendre = () => {
    const temps = horloge.getElapsedTime(), dt = Math.min(0.05, temps - dernier); dernier = temps;
    const t = tl.time();
    souris.sx = lerp(souris.sx, souris.x, 0.06); souris.sy = lerp(souris.sy, souris.y, 0.06);
    vitesse = lerp(vitesse, clamp(((lenis && lenis.velocity) || 0) * 0.006, -0.45, 0.45), 0.1);
    if (!vortex.tient) { vortex.vitesse = lerp(vortex.vitesse, 0.12, 0.025); vortex.angle += vortex.vitesse * dt * (1 - clamp(t / 0.6, 0, 1)); }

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
    const focale = camera.position.length();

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

    // survol des affiches pendant l'ouverture
    survolAffiche = null;
    if (enOuverture() && !vortex.tient) {
      ndc.set(souris.x, souris.y);
      rayon.setFromCamera(ndc, camera);
      const hit = rayon.intersectObjects([...affiches.map((p) => p.m), heros], false)[0];
      if (hit) survolAffiche = hit.object === heros ? hp : affiches.find((p) => p.m === hit.object);
    }

    // les affiches
    [...affiches, hp].forEach((p) => {
      if (p === hp && h.libre > 0.5) return;
      const e = poserAffiche(p, temps);
      p.survol = lerp(p.survol, survolAffiche === p ? 1 : 0, 0.15);
      const ap = REDUIT ? 1 : clamp(monde.apparition * 1.6 - p.delai, 0, 1);
      const s = (ap < 1 ? RESSORT(ap) : 1) * (1 + p.survol * 0.1);
      let alpha = 1;
      if (p !== hp) {
        const c = clamp((monde.chute - p.delai) / 0.55, 0, 1);
        if (c > 0) { p.m.position.y -= c * c * 9; p.m.position.z += c * 1.2; p.m.rotateZ(c * p.tourne); p.m.rotateX(c * 1.1); alpha = 1 - lisse(clamp((c - 0.4) / 0.6, 0, 1)); }
      }
      p.m.scale.setScalar(Math.max(0.0001, s));
      p.m.visible = alpha > 0.002 && s > 0.002;
      if (!p.m.visible) return;
      const u = p.m.material.uniforms, dist = camera.position.distanceTo(p.m.position);
      u.uTime.value = temps; u.uBend.value = vitesse * (1 - e * 0.7);
      u.uFlou.value = clamp(Math.abs(dist - focale) - 2.2, 0, 6) * 0.7 * (1 - e);
      u.uGris.value = clamp((monde.grisX - p.mur.x) / 1.6, 0, 1) * (p === hp ? 1 - h.couleur : 1);
      tmpV.copy(p.m.position).project(camera);
      const derriereTitre = tmpV.x > -1.0 && tmpV.x < 0.25 && Math.abs(tmpV.y) < 0.34 ? 0.5 : 0;
      u.uDim.value = (p === hp ? 0 : monde.dim * e) + Math.min(0.85, clamp((dist - focale) / 6, 0, 0.8) + derriereTitre) * (1 - e);
      u.uGlow.value = (p === hp ? h.glow : 0) + p.survol * 0.7;
      majNuit(u, monde.nuit * e * (p === hp ? 1 - h.libre : 1));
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

    // le mur final : arraché par le défilement (du centre vers les bords) et par la souris
    murFin.mesh.visible = fx.murIn > 0.001;
    if (murFin.mesh.visible) {
      murFin.mesh.material.uniforms.uIn.value = fx.murIn;
      const maintenant = performance.now() / 1000;
      if (t < T.fin + 0.5) debutF.fill(1e9);
      for (let i = 0; i < N_F; i++) {
        const auto = clamp((fx.dechire * 1.35 - autoF[i]) / 0.25, 0, 1), main = clamp((maintenant - debutF[i]) / 0.9, 0, 1);
        kF[i] = Math.max(auto, main);
      }
      murFin.attrK.needsUpdate = true;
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

  /* ═════════ L'ouverture : le compteur s'efface, le tourbillon arrive */
  gsap.set(TX.ville, { yPercent: 118 });
  gsap.set("#compteur-8", { yPercent: 110 });
  gsap.set(sec("ville"), { autoAlpha: 1 });
  gsap.set(".chap-ville .surtitre, #ville-aide", { opacity: 0 });
  gsap.timeline({ delay: 0.2, onComplete: () => { ouvert = true; mesurerTitre(); if (lenis) lenis.start(); } })
    .to("#chargeur-n", { yPercent: -30, opacity: 0, duration: 0.6, ease: "power3.in" })
    .to(".chargeur-haut, .chargeur-bas", { opacity: 0, duration: 0.3 }, 0)
    .to("#chargeur", { clipPath: "inset(0% 0% 100% 0%)", duration: 1.0, ease: "expo.inOut" }, 0.35)
    .fromTo(monde, { apparition: 0 }, { apparition: 1, duration: 2.4, ease: "power2.out" }, 0.5)
    .fromTo(cam, { z: 30 }, { z: 14, duration: 2.6, ease: "expo.out" }, 0.45)
    .fromTo(vortex, { vitesse: 2.4 }, { vitesse: 0.12, duration: 2.6, ease: "power2.out" }, 0.45)
    .to(TX.ville, { yPercent: 0, duration: 1.1, stagger: 0.035, ease: "expo.out" }, 1.0)
    .to(".chap-ville .surtitre, #ville-aide", { opacity: 1, duration: 0.6, stagger: 0.2 }, 1.5)
    .set("#chargeur", { display: "none" });
  window.__scrap = { tl, st, T, yDe, lenis, vortex, fx, camera };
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
