/* SCRAP — vitrine v2 · matériaux et textures 3D
 * Un seul matériau pour toutes les affiches : papier qui se décolle (enroulement
 * en diagonale), qui flotte, qui se tord avec la vitesse du défilement, éclairé
 * à la lampe de poche la nuit, scanné (balayage + grille), puis holographique. */
import * as THREE from "three";

const BRUIT = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

const AFFICHE_VERT = /* glsl */ `
  uniform float uTime, uBend, uCurl, uWave, uW, uH, uRayon;
  uniform vec2 uCurlDir;
  varying vec2 vUv;
  varying vec3 vWPos;
  void main() {
    vUv = uv;
    vec3 p = position;
    // flottement du papier
    p.z += (sin(p.x * 2.3 + uTime * 3.1) * 0.10 + sin(p.y * 1.9 + uTime * 2.2) * 0.07) * uWave;
    // le papier se courbe avec la vitesse du défilement
    p.z += uBend * (sin(uv.x * 3.14159) * 0.6 + sin(uv.y * 3.14159) * 0.4);
    // enroulement en diagonale depuis le coin haut gauche
    if (uCurl > 0.0001) {
      vec2 dir = normalize(uCurlDir);
      float dMax = abs(dir.x) * uW * 0.5 + abs(dir.y) * uH * 0.5;
      float ligne = mix(dMax, -dMax, uCurl);
      float d = dot(p.xy, dir);
      if (d > ligne) {
        float a = (d - ligne) / uRayon;
        float nd = ligne + sin(a) * uRayon;
        p.xy += dir * (nd - d);
        p.z += (1.0 - cos(a)) * uRayon;
      }
    }
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWPos = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const AFFICHE_FRAG = /* glsl */ `
  uniform sampler2D uMap, uDos;
  uniform float uADos, uGris, uDim, uNuit, uScan, uScanOn, uLock, uHolo, uFlash, uAlpha, uGlow, uTime, uW, uH, uLumiere;
  uniform vec2 uLight, uMouse;
  varying vec2 vUv;
  varying vec3 vWPos;
  ${BRUIT}
  void main() {
    vec3 n = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
    vec3 V = normalize(cameraPosition - vWPos);
    if (dot(n, V) < 0.0) n = -n;
    vec3 col;
    if (gl_FrontFacing) {
      col = texture2D(uMap, vUv).rgb;
    } else {
      // le dos : papier, avec l'affiche qui transparaît un peu… ou le dos de la carte
      vec2 uvd = vec2(1.0 - vUv.x, vUv.y);
      vec3 papier = vec3(0.93, 0.92, 0.88) * (0.96 + 0.04 * hash(floor(vUv * 300.0)));
      papier = mix(papier, texture2D(uMap, uvd).rgb, 0.07);
      col = mix(papier, texture2D(uDos, uvd).rgb, uADos);
    }
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(lum) * vec3(1.0, 0.99, 0.97), uGris);

    // lumière douce + ombre dans les plis
    float diff = clamp(dot(n, normalize(vec3(0.35, 0.55, 1.0))), 0.0, 1.0);
    col *= mix(1.0, 0.55 + 0.5 * diff, uLumiere);

    // la nuit : seule la lampe de poche éclaire
    float spot = smoothstep(2.9, 0.1, length(vWPos.xy - uLight));
    col *= mix(1.0, 0.06 + spot * 1.15, uNuit);
    col *= 1.0 - uDim;

    // le scan : un faisceau descend, la grille rouge reste derrière lui
    if (uScanOn > 0.001) {
      float y = 1.0 - uScan;
      float faisceau = exp(-abs(vUv.y - y) * 70.0);
      float derriere = step(y, vUv.y);
      vec2 g = abs(fract(vec2(vUv.x * uW, vUv.y * uH) * 5.0) - 0.5);
      float grille = (1.0 - smoothstep(0.0, 0.04, min(g.x, g.y))) * 0.55;
      col = mix(col, col * vec3(1.0, 0.82, 0.82), derriere * 0.25 * uScanOn);
      col += vec3(1.0, 0.0, 0.0) * grille * derriere * uScanOn;
      col += vec3(1.0, 0.25, 0.2) * faisceau * 1.4 * uScanOn;
    }
    // verrouillé : un liseré rouge colle aux bords du papier
    float bord = min(min(vUv.x, 1.0 - vUv.x) * uW, min(vUv.y, 1.0 - vUv.y) * uH);
    col = mix(col, vec3(1.0, 0.0, 0.0), (1.0 - smoothstep(0.012, 0.03, bord)) * uLock);
    col += vec3(1.0, 0.05, 0.0) * (1.0 - smoothstep(0.0, 0.22, bord)) * uGlow * 0.8;

    // holographique : la couleur tourne avec l'angle de vue et la souris
    if (uHolo > 0.001) {
      float f = dot(n, V);
      float teinte = fract(f * 1.7 + vUv.x * 0.55 + vUv.y * 0.35 + uMouse.x * 0.35 - uMouse.y * 0.2 + uTime * 0.02);
      vec3 arc = 0.5 + 0.5 * cos(6.2831 * (teinte + vec3(0.0, 0.33, 0.67)));
      float masque = 0.25 + 0.75 * smoothstep(0.25, 0.95, lum);
      float paillettes = step(0.993, hash(floor(vUv * vec2(uW, uH) * 90.0) + floor(uTime * 6.0))) * 1.5;
      float reflet = pow(1.0 - abs(f), 3.0) * 0.6 + smoothstep(0.35, 0.0, abs(vUv.x + vUv.y * 0.6 - 0.8 - uMouse.x * 0.5)) * 0.35;
      col += (arc * masque * 0.42 + paillettes * arc + reflet) * uHolo;
    }
    col = mix(col, vec3(1.0), uFlash);
    col += (hash(vUv * 900.0 + fract(uTime)) - 0.5) * 0.035;
    gl_FragColor = vec4(col, uAlpha);
    #include <colorspace_fragment>
  }
`;

export const BLANC = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BLANC.needsUpdate = true;

export function materielAffiche(tex, w, h) {
  return new THREE.ShaderMaterial({
    vertexShader: AFFICHE_VERT,
    fragmentShader: AFFICHE_FRAG,
    side: THREE.DoubleSide,
    transparent: true,
    uniforms: {
      uMap: { value: tex }, uDos: { value: BLANC }, uADos: { value: 0 },
      uW: { value: w }, uH: { value: h }, uRayon: { value: h * 0.11 },
      uTime: { value: 0 }, uBend: { value: 0 }, uCurl: { value: 0 }, uCurlDir: { value: new THREE.Vector2(-0.55, 1) }, uWave: { value: 0 },
      uGris: { value: 0 }, uDim: { value: 0 }, uNuit: { value: 0 }, uLight: { value: new THREE.Vector2(0, 0) }, uLumiere: { value: 1 },
      uScan: { value: 0 }, uScanOn: { value: 0 }, uLock: { value: 0 }, uHolo: { value: 0 }, uMouse: { value: new THREE.Vector2() },
      uFlash: { value: 0 }, uAlpha: { value: 1 }, uGlow: { value: 0 },
    },
  });
}

/* ─── Le mur de nuit : béton, traces de colle, éclairé à la lampe */
const MUR_FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform vec2 uLight; uniform float uNuit, uVis;
  varying vec2 vUv; varying vec3 vWPos;
  void main() {
    vec3 col = texture2D(uMap, vUv).rgb;
    float spot = smoothstep(3.4, 0.0, length(vWPos.xy - uLight));
    col *= mix(1.0, 0.05 + spot * 0.95, uNuit);
    float bords = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
    gl_FragColor = vec4(col, uVis * bords);
    #include <colorspace_fragment>
  }
`;
const SIMPLE_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vWPos;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
export function materielMur(tex) {
  return new THREE.ShaderMaterial({
    vertexShader: SIMPLE_VERT, fragmentShader: MUR_FRAG, transparent: true, depthWrite: false,
    uniforms: { uMap: { value: tex }, uLight: { value: new THREE.Vector2() }, uNuit: { value: 1 }, uVis: { value: 0 } },
  });
}

/* ─── Le plan du quartier : il se révèle en cercle autour de toi */
const PLAN_FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform float uReveal, uVis; uniform vec2 uCentre;
  varying vec2 vUv;
  void main() {
    vec4 t = texture2D(uMap, vUv);
    float d = length((vUv - uCentre) * vec2(1.6, 1.0));
    float r = uReveal * 1.3;
    float rev = smoothstep(r, r - 0.06, d);
    float onde = smoothstep(0.012, 0.0, abs(d - r)) * step(0.001, uReveal) * step(uReveal, 0.999);
    vec3 col = mix(t.rgb, vec3(1.0, 0.0, 0.0), onde);
    float bords = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
    gl_FragColor = vec4(col, max(rev, onde) * uVis * bords);
    #include <colorspace_fragment>
  }
`;
export function materielPlan(tex) {
  return new THREE.ShaderMaterial({
    vertexShader: SIMPLE_VERT, fragmentShader: PLAN_FRAG, transparent: true, depthWrite: false,
    uniforms: { uMap: { value: tex }, uReveal: { value: 0 }, uVis: { value: 1 }, uCentre: { value: new THREE.Vector2(0.5, 0.5) } },
  });
}

/* ─── Éclats : des petits carrés (le carré rouge du logo) qui explosent */
const ECLATS_VERT = /* glsl */ `
  attribute vec3 aDir; attribute float aTaille, aCouleur;
  uniform float uT, uEchelle;
  varying float vC; varying float vA;
  void main() {
    float t = uT;
    vec3 p = position + aDir * (1.0 - pow(1.0 - t, 3.0)) * 2.6;
    p.y -= t * t * 1.4;
    vC = aCouleur; vA = (1.0 - smoothstep(0.6, 1.0, t)) * step(0.001, t);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = aTaille * uEchelle / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const ECLATS_FRAG = /* glsl */ `
  varying float vC; varying float vA;
  void main() {
    vec3 c = vC < 0.5 ? vec3(1.0, 0.0, 0.0) : (vC < 0.8 ? vec3(0.07) : vec3(1.0));
    gl_FragColor = vec4(c, vA);
    #include <colorspace_fragment>
  }
`;
export function eclats(n = 140) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), dir = new Float32Array(n * 3), taille = new Float32Array(n), coul = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), r = 0.4 + Math.random() * 0.9;
    dir.set([Math.sin(b) * Math.cos(a) * r, Math.abs(Math.cos(b)) * r * 1.1 + 0.2, Math.sin(b) * Math.sin(a) * r * 0.6], i * 3);
    taille[i] = 30 + Math.random() * 70;
    coul[i] = Math.random();
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
  g.setAttribute("aTaille", new THREE.BufferAttribute(taille, 1));
  g.setAttribute("aCouleur", new THREE.BufferAttribute(coul, 1));
  const m = new THREE.ShaderMaterial({ vertexShader: ECLATS_VERT, fragmentShader: ECLATS_FRAG, transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uEchelle: { value: 1 } } });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}

/* ─── Textures dessinées */
function toile(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function texture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function textureMur() {
  const [c, x] = toile(2048, 512);
  x.fillStyle = "#5d5c58"; x.fillRect(0, 0, 2048, 512);
  // grain du béton
  const img = x.getImageData(0, 0, 2048, 512), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const v = (Math.random() - 0.5) * 34; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
  x.putImageData(img, 0, 0);
  // taches, coulures, restes de colle
  for (let i = 0; i < 140; i++) {
    x.fillStyle = `rgba(${Math.random() < 0.5 ? "20,20,18" : "220,215,200"},${Math.random() * 0.07})`;
    x.beginPath(); x.ellipse(Math.random() * 2048, Math.random() * 512, 20 + Math.random() * 160, 10 + Math.random() * 90, Math.random() * 3, 0, 7); x.fill();
  }
  for (let i = 0; i < 60; i++) {
    x.fillStyle = `rgba(235,230,215,${0.08 + Math.random() * 0.15})`;
    x.save(); x.translate(Math.random() * 2048, Math.random() * 512); x.rotate((Math.random() - 0.5) * 0.4);
    x.fillRect(0, 0, 30 + Math.random() * 140, 4 + Math.random() * 30); x.restore();
  }
  x.fillStyle = "rgba(0,0,0,.35)";
  for (let i = 0; i < 18; i++) x.fillRect(Math.random() * 2048, 0, 1.5, 512);
  x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(0, 430, 2048, 82);
  return texture(c);
}

/* le dos de la carte : la fiche du scrap */
export function textureDos({ num, titre, lieu, palier, rang, date }) {
  const [c, x] = toile(900, 1084);
  x.fillStyle = "#F4F3EF"; x.fillRect(0, 0, 900, 1084);
  x.fillStyle = "rgba(17,17,17,.13)";
  for (let i = 30; i < 900; i += 30) for (let j = 30; j < 1084; j += 30) x.fillRect(i, j, 2, 2);
  x.strokeStyle = "#111"; x.lineWidth = 4; x.strokeRect(40, 40, 820, 1004);
  x.fillStyle = "#111"; x.font = "600 30px Inter, Arial"; x.fillText("SCRAP", 80, 112);
  x.fillStyle = "#FF0000"; x.fillRect(190, 88, 20, 20);
  x.fillStyle = "#111"; x.font = "500 22px Inter, Arial"; x.textAlign = "right"; x.fillText(date, 820, 110); x.textAlign = "left";
  x.font = "600 280px Inter, Arial"; x.fillText(num, 64, 420);
  x.fillStyle = "#FF0000"; x.fillRect(80, 470, 250, 56);
  x.fillStyle = "#fff"; x.font = "600 30px Inter, Arial"; x.fillText(palier.toUpperCase(), 100, 509);
  x.fillStyle = "#111"; x.font = "600 64px Inter, Arial"; x.fillText(titre, 80, 640);
  x.fillStyle = "#555"; x.font = "500 32px Inter, Arial"; x.fillText(lieu, 80, 696); x.fillText(rang, 80, 744);
  // l'échelle de rareté
  const paliers = ["Mythique", "Rare", "Peu vue", "Commune"];
  paliers.forEach((p, i) => {
    const y = 840 + i * 42;
    x.fillStyle = i === 0 ? "#FF0000" : "rgba(17,17,17,.18)"; x.fillRect(80, y - 18, (4 - i) * 110, 22);
    x.fillStyle = "#111"; x.font = "500 22px Inter, Arial"; x.fillText(p.toUpperCase(), 80 + (4 - i) * 110 + 20, y);
  });
  return texture(c);
}

/* le plan de Belleville, mêmes rues que la v1 */
export function texturePlan() {
  const W = 2000, H = 1560, [c, x] = toile(W, H), k = 2;
  x.fillStyle = "#E4E3DD"; x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(17,17,17,.16)";
  for (let i = 0; i < W; i += 40) for (let j = 0; j < H; j += 40) x.fillRect(i + 19, j + 19, 2.5, 2.5);
  x.fillStyle = "#CFD8C8";
  x.beginPath(); [[480, 300], [640, 285], [655, 400], [500, 420]].forEach(([a, b], i) => (i ? x.lineTo(a * k, b * k) : x.moveTo(a * k, b * k))); x.fill();
  const rues = [
    ["M190 -10 C205 200 215 520 238 800", 26], ["M205 330 C420 300 640 250 1010 175", 15], ["M228 620 C450 590 700 560 1010 510", 15],
    ["M760 -10 C690 250 700 520 830 800", 15], ["M330 345 C380 380 430 430 470 480", 8], ["M236 280 C290 272 340 270 390 262", 8],
    ["M430 245 C450 380 480 500 520 610", 9], ["M236 462 C420 450 600 432 770 418", 10], ["M560 -10 C580 100 610 200 640 300", 7],
    ["M840 130 C890 110 940 90 1010 64", 7], ["M0 700 C80 690 150 680 232 680", 9], ["M880 380 C930 470 960 580 1000 690", 7],
  ];
  x.save(); x.scale(k, k); x.lineCap = "square"; x.strokeStyle = "#fff";
  rues.forEach(([d, w]) => { x.lineWidth = w; x.stroke(new Path2D(d)); });
  x.restore();
  x.fillStyle = "#6B6B67"; x.font = "500 30px Inter, Arial";
  const lib = [["BOULEVARD DE BELLEVILLE", 150, 200, 86], ["RUE DE BELLEVILLE", 640, 238, -9], ["RUE DE MÉNILMONTANT", 640, 560, -6], ["RUE DES PYRÉNÉES", 742, 120, -75], ["RUE DES COURONNES", 520, 430, -3], ["PARC DE BELLEVILLE", 505, 362, 0]];
  lib.forEach(([t, a, b, r]) => { x.save(); x.translate(a * k, b * k); x.rotate((r * Math.PI) / 180); x.fillText(t, 0, 0); x.restore(); });
  return texture(c);
}

/* le contour en pointillé de la case vide */
export function caseVide(w, h) {
  const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]].map(([a, b]) => new THREE.Vector3(a, b, 0));
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const m = new THREE.LineDashedMaterial({ color: 0x111111, dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0 });
  const l = new THREE.Line(g, m);
  l.computeLineDistances();
  return l;
}
