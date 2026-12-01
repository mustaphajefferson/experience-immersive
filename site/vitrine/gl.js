/* SCRAP — vitrine v2 · matériaux, shaders et textures dessinées
 * - affiche : papier qui flotte, se courbe avec la vitesse, s'arrache en entier depuis un coin
 *   (il roule puis se replie), flou de profondeur, lampe de poche et phares la nuit, scan, holo ;
 * - mur de nuit, plan du quartier, mosaïque du quartier ;
 * - les morceaux d'affiches de l'ouverture, et le QR code en morceaux de la fin. */
import * as THREE from "three";

const BRUIT = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;
// éclairage de nuit partagé : lampe de poche (souris) + phares d'une voiture qui passe
const NUIT = /* glsl */ `
  uniform vec2 uLight; uniform vec3 uPhare; uniform float uNuit;
  float eclairage(vec3 w, float ambiant, float force) {
    float spot = smoothstep(2.9, 0.1, length(w.xy - uLight));
    vec2 dp = (w.xy - uPhare.xy) / vec2(2.6, 3.2);
    float phare = exp(-dot(dp, dp)) * uPhare.z;
    return mix(1.0, ambiant + spot * force + phare * 1.1, uNuit);
  }
`;

const AFFICHE_VERT = /* glsl */ `
  uniform float uTime, uBend, uCurl, uWave, uW, uH, uRayon;
  uniform vec2 uCurlDir;
  varying vec2 vUv;
  varying vec3 vWPos;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += (sin(p.x * 2.3 + uTime * 3.1) * 0.10 + sin(p.y * 1.9 + uTime * 2.2) * 0.07) * uWave;
    p.z += uBend * (sin(uv.x * 3.14159) * 0.6 + sin(uv.y * 3.14159) * 0.4);
    // arrachage depuis le coin haut gauche : le papier s'enroule sur un pli, puis la partie
    // décollée se dresse vers nous (comme un rabat qu'on tire), jusqu'à ce que tout soit décollé
    if (uCurl > 0.0001) {
      vec2 dir = normalize(uCurlDir);
      float dMax = abs(dir.x) * uW * 0.5 + abs(dir.y) * uH * 0.5;
      const float AMAX = 1.75;
      float arc = AMAX * uRayon;
      float ligne = mix(dMax, -dMax - 0.05, uCurl);
      float d = dot(p.xy, dir);
      if (d > ligne) {
        float dist = d - ligne, nd, z;
        if (dist < arc) { float a = dist / uRayon; nd = ligne + sin(a) * uRayon; z = (1.0 - cos(a)) * uRayon; }
        else { float r = dist - arc; nd = ligne + sin(AMAX) * uRayon + cos(AMAX) * r; z = (1.0 - cos(AMAX)) * uRayon + sin(AMAX) * r; }
        p.xy += dir * (nd - d);
        p.z += z;
      }
    }
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWPos = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const AFFICHE_FRAG = /* glsl */ `
  uniform sampler2D uMap, uDos;
  uniform float uADos, uGris, uDim, uScan, uScanOn, uLock, uHolo, uFlash, uAlpha, uGlow, uTime, uW, uH, uFlou, uAlphaTex, uBalaye;
  uniform vec2 uMouse;
  varying vec2 vUv;
  varying vec3 vWPos;
  ${BRUIT}
  ${NUIT}
  void main() {
    vec3 n = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
    vec3 V = normalize(cameraPosition - vWPos);
    if (dot(n, V) < 0.0) n = -n;
    vec4 t;
    vec3 col;
    if (gl_FrontFacing) {
      t = texture2D(uMap, vUv, uFlou);
      col = t.rgb;
    } else {
      vec2 uvd = vec2(1.0 - vUv.x, vUv.y);
      t = texture2D(uMap, uvd, uFlou);
      vec3 papier = vec3(0.93, 0.92, 0.88) * (0.95 + 0.05 * hash(floor(vUv * 300.0)));
      papier = mix(papier, t.rgb, 0.08);
      col = mix(papier, texture2D(uDos, uvd).rgb, uADos);
    }
    float alpha = uAlpha * mix(1.0, t.a, uAlphaTex);
    if (alpha < 0.004) discard;
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(lum) * vec3(1.0, 0.99, 0.97), uGris);
    float diff = clamp(dot(n, normalize(vec3(0.35, 0.55, 1.0))), 0.0, 1.0);
    col *= 0.55 + 0.5 * diff;
    col *= eclairage(vWPos, 0.06, 1.15);
    col *= 1.0 - uDim;
    if (uScanOn > 0.001) {
      float y = 1.0 - uScan;
      float faisceau = exp(-abs(vUv.y - y) * 70.0);
      float derriere = step(y, vUv.y);
      vec2 g = abs(fract(vec2(vUv.x * uW, vUv.y * uH) * 5.0) - 0.5);
      float grille = (1.0 - smoothstep(0.0, 0.04, min(g.x, g.y))) * 0.6;
      col = mix(col, col * vec3(1.0, 0.85, 0.85), derriere * 0.2 * uScanOn);
      col = mix(col, vec3(1.0, 0.0, 0.0), grille * derriere * uScanOn);
      col += vec3(1.0, 0.25, 0.2) * faisceau * 1.4 * uScanOn;
    }
    float bord = min(min(vUv.x, 1.0 - vUv.x) * uW, min(vUv.y, 1.0 - vUv.y) * uH);
    col = mix(col, vec3(1.0, 0.0, 0.0), (1.0 - smoothstep(0.012, 0.03, bord)) * uLock);
    col += vec3(1.0, 0.05, 0.0) * (1.0 - smoothstep(0.0, 0.22, bord)) * uGlow * 0.8;
    if (uHolo > 0.001) {
      float f = dot(n, V);
      float teinte = fract(f * 1.7 + vUv.x * 0.55 + vUv.y * 0.35 + uMouse.x * 0.35 - uMouse.y * 0.2 + uTime * 0.02);
      vec3 arc = 0.5 + 0.5 * cos(6.2831 * (teinte + vec3(0.0, 0.33, 0.67)));
      float masque = 0.25 + 0.75 * smoothstep(0.25, 0.95, lum);
      float paillettes = step(0.993, hash(floor(vUv * vec2(uW, uH) * 90.0) + floor(uTime * 6.0))) * 1.5;
      float reflet = pow(1.0 - abs(f), 3.0) * 0.6 + smoothstep(0.35, 0.0, abs(vUv.x + vUv.y * 0.6 - 0.8 - uMouse.x * 0.5)) * 0.35;
      col += (arc * masque * 0.42 + paillettes * arc + reflet) * uHolo;
    }
    // un reflet de lumière qui balaie (collection complète)
    col += vec3(1.0) * smoothstep(0.55, 0.0, abs(vWPos.x * 0.8 + vWPos.y * 0.45 - uBalaye)) * step(-50.0, uBalaye) * 0.55;
    col = mix(col, vec3(1.0), uFlash);
    col += (hash(vUv * 900.0 + fract(uTime)) - 0.5) * 0.035;
    gl_FragColor = vec4(col, alpha);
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
      uMap: { value: tex }, uDos: { value: BLANC }, uADos: { value: 0 }, uAlphaTex: { value: 0 },
      uW: { value: w }, uH: { value: h }, uRayon: { value: h * 0.09 },
      uTime: { value: 0 }, uBend: { value: 0 }, uCurl: { value: 0 }, uCurlDir: { value: new THREE.Vector2(-0.6, 1) }, uWave: { value: 0 },
      uGris: { value: 0 }, uDim: { value: 0 }, uNuit: { value: 0 }, uLight: { value: new THREE.Vector2(0, 0) }, uPhare: { value: new THREE.Vector3(0, 0, 0) },
      uScan: { value: 0 }, uScanOn: { value: 0 }, uLock: { value: 0 }, uHolo: { value: 0 }, uMouse: { value: new THREE.Vector2() },
      uFlash: { value: 0 }, uAlpha: { value: 1 }, uGlow: { value: 0 }, uFlou: { value: 0 }, uBalaye: { value: -99 },
    },
  });
}

/* ─── Le mur de nuit */
const SIMPLE_VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vWPos;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const MUR_FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform float uVis; uniform vec2 uRepete;
  varying vec2 vUv; varying vec3 vWPos;
  ${NUIT}
  void main() {
    vec3 col = texture2D(uMap, vUv * uRepete).rgb;
    col *= eclairage(vWPos, 0.05, 0.95);
    float bords = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x) * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
    gl_FragColor = vec4(col, uVis * bords);
    #include <colorspace_fragment>
  }
`;
export function materielMur(tex) {
  return new THREE.ShaderMaterial({
    vertexShader: SIMPLE_VERT, fragmentShader: MUR_FRAG, transparent: true, depthWrite: false,
    uniforms: { uMap: { value: tex }, uLight: { value: new THREE.Vector2() }, uPhare: { value: new THREE.Vector3() }, uNuit: { value: 1 }, uVis: { value: 0 }, uRepete: { value: new THREE.Vector2(1, 1) } },
  });
}

/* ─── Le plan du quartier */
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

/* ─── Poussière dans la lumière */
export function poussiere(n = 500) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p.set([(Math.random() - 0.5) * 40, (Math.random() - 0.5) * 14, Math.random() * 9 - 1], i * 3); s[i] = Math.random(); }
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uVis: { value: 0 }, uEchelle: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aS; uniform float uTime, uEchelle; varying float vA;
      void main() {
        vec3 q = position;
        q.y = mod(position.y + 7.0 + uTime * (0.05 + aS * 0.12), 14.0) - 7.0;
        q.x += sin(uTime * 0.3 + aS * 30.0) * 0.4;
        vec4 mv = modelViewMatrix * vec4(q, 1.0);
        vA = 0.25 + aS * 0.5;
        gl_PointSize = (1.5 + aS * 3.0) * uEchelle / -mv.z * 6.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uVis; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.95, 0.85), smoothstep(0.5, 0.0, d) * vA * uVis); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}

/* ─── La mosaïque : des centaines de petites affiches (les murs des autres, puis le logo) */
const MOSAIQUE_VERT = /* glsl */ `
  attribute vec3 aQ, aL, aD;
  attribute vec2 aRot, aEch, aDel;
  attribute vec4 aCell;
  attribute float aRatio, aRouge;
  uniform float uQ, uL, uTime, uRepousse, uVie;
  uniform vec3 uSouris;
  varying vec2 vUv; varying float vRouge;
  void main() {
    float eQ = clamp(uQ * 1.6 - aDel.x, 0.0, 1.0), kQ = 1.0 - pow(1.0 - eQ, 3.0);
    float eL = clamp(uL * 1.6 - aDel.y, 0.0, 1.0), kL = 1.0 - pow(1.0 - eL, 3.0);
    vec3 base; float rz, s;
    if (uL > 0.0005) {
      base = mix(aD, aL, kL);
      base.y += sin(uTime * 0.8 + aD.x) * 0.04 * kL;
      rz = mix(aRot.y + 4.0, aRot.y, kL);
      s = aEch.y * smoothstep(0.0, 0.25, eL);
    } else {
      base = aQ + vec3(0.0, 0.0, (1.0 - kQ) * 7.0);
      rz = aRot.x + (1.0 - kQ) * 1.4;
      s = aEch.x * smoothstep(0.0, 0.2, eQ);
      // le quartier bouge : une vague passe, des affiches se retournent, d'autres arrivent
      base.z += sin(aQ.x * 0.16 + uTime * 1.4) * cos(aQ.y * 0.2 + uTime * 0.9) * 0.9 * uVie;
      rz += sin(uTime * 0.8 + aQ.x * 0.5 + aQ.y) * 0.07 * uVie;
      float ph = fract(uTime * 0.09 + aDel.y * 7.31);
      float tour = clamp(ph / 0.045, 0.0, 1.0) * step(ph, 0.045);
      s *= mix(1.0, abs(cos(tour * 3.14159)) * 0.9 + 0.1, uVie);
      float pop = smoothstep(0.5, 0.52, ph) * (1.0 - smoothstep(0.52, 0.6, ph));
      s *= 1.0 + pop * 0.35 * uVie;
      base.z += pop * 1.2 * uVie;
    }
    vec2 dm = base.xy - uSouris.xy;
    float f = exp(-dot(dm, dm) / 2.2) * uRepousse;
    base.z += f * 1.6;
    base.xy += normalize(dm + 0.0001) * f * 0.7;
    rz += f * 0.9;
    vec2 q = position.xy * vec2(aRatio, 1.0) * s;
    float c = cos(rz), sn = sin(rz);
    q = vec2(c * q.x - sn * q.y, sn * q.x + c * q.y);
    vUv = aCell.xy + uv * aCell.zw;
    vRouge = aRouge;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(base + vec3(q, f * 0.2), 1.0);
  }
`;
const MOSAIQUE_FRAG = /* glsl */ `
  uniform sampler2D uAtlas; uniform float uAlpha;
  varying vec2 vUv; varying float vRouge;
  void main() {
    vec3 c = texture2D(uAtlas, vUv).rgb;
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, vec3(1.0, 0.02, 0.0) * (0.55 + 0.6 * l), vRouge);
    gl_FragColor = vec4(c, uAlpha);
    #include <colorspace_fragment>
  }
`;
export function mosaique(atlas, donnees) {
  const plan = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plan.index;
  g.setAttribute("position", plan.getAttribute("position"));
  g.setAttribute("uv", plan.getAttribute("uv"));
  const n = donnees.length;
  const tab = (k, taille) => { const a = new Float32Array(n * taille); donnees.forEach((d, i) => a.set([].concat(d[k]), i * taille)); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, taille)); };
  tab("aQ", 3); tab("aL", 3); tab("aD", 3); tab("aRot", 2); tab("aEch", 2); tab("aDel", 2); tab("aCell", 4); tab("aRatio", 1); tab("aRouge", 1);
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    vertexShader: MOSAIQUE_VERT, fragmentShader: MOSAIQUE_FRAG, side: THREE.DoubleSide, transparent: true,
    uniforms: { uAtlas: { value: atlas }, uQ: { value: 0 }, uL: { value: 0 }, uTime: { value: 0 }, uRepousse: { value: 0 }, uVie: { value: 0 }, uSouris: { value: new THREE.Vector3(99, 99, 0) }, uAlpha: { value: 1 } },
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

/* ═════════ Textures dessinées */
function toile(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
export function texture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const alea = (a, b) => a + Math.random() * (b - a);

/* bruit en couches : de grandes taches douces, comme du béton sali */
function taches(x, w, h, echelle, alpha, clair) {
  const [pc, px] = toile(Math.ceil(w / echelle), Math.ceil(h / echelle));
  const img = px.createImageData(pc.width, pc.height);
  for (let i = 0; i < img.data.length; i += 4) { const v = clair ? 255 : 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.random() * 255 * alpha; }
  px.putImageData(img, 0, 0);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  x.drawImage(pc, 0, 0, w, h);
}
/* un bord déchiré */
function dechire(x, pts, amp) {
  x.beginPath();
  pts.forEach(([a, b], i) => {
    const [c, d] = pts[(i + 1) % pts.length];
    if (!i) x.moveTo(a, b);
    const n = Math.max(2, Math.round(Math.hypot(c - a, d - b) / 9));
    for (let k = 1; k <= n; k++) x.lineTo(a + ((c - a) * k) / n + alea(-amp, amp), b + ((d - b) * k) / n + alea(-amp, amp));
  });
  x.closePath();
}

export function textureMur() {
  const W = 4096, H = 1024, [c, x] = toile(W, H);
  x.fillStyle = "#6a6862"; x.fillRect(0, 0, W, H);
  taches(x, W, H, 256, 0.55, false); taches(x, W, H, 64, 0.35, true); taches(x, W, H, 16, 0.25, false); taches(x, W, H, 4, 0.22, true);
  // joints et fissures
  x.strokeStyle = "rgba(20,20,18,.5)"; x.lineWidth = 3;
  for (let i = 0; i < 9; i++) { const X = alea(0, W); x.beginPath(); x.moveTo(X, 0); x.lineTo(X + alea(-6, 6), H); x.stroke(); }
  x.strokeStyle = "rgba(15,15,14,.55)"; x.lineWidth = 1.5;
  for (let i = 0; i < 26; i++) { let X = alea(0, W), Y = alea(0, H); x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 14; k++) { X += alea(-18, 18); Y += alea(4, 22); x.lineTo(X, Y); } x.stroke(); }
  // restes d'anciennes affiches arrachées, papier jauni, colle
  const teintes = ["#e9e2cf", "#efe9da", "#d8cfb8", "#c9b99a", "#e7d8c4", "#d64a3a", "#e2c34a", "#5a7fb0", "#f1f0ea"];
  for (let i = 0; i < 120; i++) {
    const X = alea(-50, W), Y = alea(-40, H), w = alea(40, 260), h = alea(30, 220), r = alea(-0.25, 0.25);
    x.save(); x.translate(X, Y); x.rotate(r);
    x.globalAlpha = alea(0.25, 0.75);
    x.fillStyle = teintes[Math.floor(Math.random() * teintes.length)];
    dechire(x, [[0, 0], [w, 0], [w, h], [0, h]], 7); x.fill();
    x.globalAlpha *= 0.5; x.fillStyle = "rgba(0,0,0,.25)";
    for (let k = 0; k < 6; k++) x.fillRect(alea(0, w), alea(0, h), alea(10, w * 0.6), alea(2, 7));
    x.restore();
  }
  x.globalAlpha = 1;
  // coulures de colle et salissures
  for (let i = 0; i < 70; i++) {
    const X = alea(0, W), Y = alea(0, H * 0.7), L = alea(40, 300);
    const g = x.createLinearGradient(X, Y, X, Y + L); g.addColorStop(0, "rgba(240,235,220,.18)"); g.addColorStop(1, "rgba(240,235,220,0)");
    x.fillStyle = g; x.fillRect(X, Y, alea(2, 6), L);
  }
  taches(x, W, H, 8, 0.16, false);
  // le bas du mur, plus sale
  const sol = x.createLinearGradient(0, H * 0.78, 0, H); sol.addColorStop(0, "rgba(10,10,8,0)"); sol.addColorStop(1, "rgba(10,10,8,.6)");
  x.fillStyle = sol; x.fillRect(0, 0, W, H);
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/* le dos de la carte : une fiche qui se dessine (progression 0 → 1) */
export function dosAnime({ num, titre, lieu, palier, rang, date }) {
  const [c, x] = toile(900, 1272);
  const t = texture(c);
  const W = 900, H = 1272;
  const clampe = (v) => Math.min(1, Math.max(0, v));
  const etape = (p, a, b) => clampe((p - a) / (b - a));
  const dessiner = (p) => {
    x.fillStyle = "#F4F3EF"; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(17,17,17,.12)";
    for (let i = 30; i < W; i += 30) for (let j = 30; j < H; j += 30) x.fillRect(i, j, 2, 2);
    // le cadre se trace
    const k = etape(p, 0, 0.25), per = 2 * (820 + (H - 80)), L = k * per;
    x.strokeStyle = "#111"; x.lineWidth = 4; x.beginPath(); x.moveTo(40, 40);
    const seg = [[860, 40], [860, H - 40], [40, H - 40], [40, 40]];
    let reste = L, cx = 40, cy = 40;
    for (const [a, b] of seg) { const d = Math.hypot(a - cx, b - cy); if (reste <= 0) break; const f = Math.min(1, reste / d); x.lineTo(cx + (a - cx) * f, cy + (b - cy) * f); reste -= d; cx = a; cy = b; }
    x.stroke();
    x.globalAlpha = etape(p, 0.05, 0.2);
    x.fillStyle = "#111"; x.font = "600 30px Inter, Arial"; x.fillText("SCRAP", 80, 112);
    x.fillStyle = "#FF0000"; x.fillRect(190, 88, 20, 20);
    x.fillStyle = "#111"; x.font = "500 24px Inter, Arial"; x.textAlign = "right"; x.fillText(date, 820, 110); x.textAlign = "left";
    // le numéro compte
    x.globalAlpha = etape(p, 0.12, 0.2);
    const n = Math.round(etape(p, 0.12, 0.42) * parseInt(num, 10));
    x.font = "700 230px Inter, Arial"; x.fillText("N° " + String(n).padStart(3, "0"), 70, 420);
    // le palier se pose
    const kp = etape(p, 0.38, 0.5);
    x.globalAlpha = 1; x.fillStyle = "#FF0000"; x.fillRect(80, 490, 300 * kp, 64);
    x.globalAlpha = kp; x.fillStyle = "#fff"; x.font = "600 34px Inter, Arial"; x.fillText(palier.toUpperCase(), 102, 534);
    // le titre s'écrit
    const kt = etape(p, 0.48, 0.66);
    x.globalAlpha = 1; x.fillStyle = "#111"; x.font = "600 70px Inter, Arial"; x.fillText(titre.slice(0, Math.round(kt * titre.length)), 80, 680);
    x.globalAlpha = etape(p, 0.6, 0.72); x.fillStyle = "#555"; x.font = "500 34px Inter, Arial"; x.fillText(lieu, 80, 740); x.fillText(rang, 80, 790);
    // l'échelle de rareté se remplit
    ["Mythique", "Rare", "Peu vue", "Commune"].forEach((nom, i) => {
      const kb = etape(p, 0.7 + i * 0.06, 0.82 + i * 0.06), y = 930 + i * 62;
      x.globalAlpha = 1;
      x.fillStyle = "rgba(17,17,17,.1)"; x.fillRect(80, y - 26, 460, 32);
      x.fillStyle = i === 0 ? "#FF0000" : "rgba(17,17,17,.35)"; x.fillRect(80, y - 26, (4 - i) * 115 * kb, 32);
      x.globalAlpha = kb; x.fillStyle = "#111"; x.font = "500 26px Inter, Arial"; x.fillText(nom.toUpperCase(), 570, y);
    });
    x.globalAlpha = 1;
    t.needsUpdate = true;
  };
  dessiner(0);
  return { texture: t, dessiner };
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
  lib.forEach(([tx, a, b, r]) => { x.save(); x.translate(a * k, b * k); x.rotate((r * Math.PI) / 180); x.fillText(tx, 0, 0); x.restore(); });
  return texture(c);
}

/* ce qui reste sur le mur quand on a arraché l'affiche : colle, bouts de papier, un coin de l'affiche */
export function textureReste(image, ratio) {
  const H = 1024, W = Math.round(H * ratio), [c, x] = toile(W, H);
  x.fillStyle = "rgba(235,232,220,.16)"; dechire(x, [[6, 6], [W - 6, 6], [W - 6, H - 6], [6, H - 6]], 5); x.fill();
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(250,248,240,${alea(0.05, 0.16)})`; x.fillRect(alea(0, W), alea(0, H), alea(20, 160), alea(2, 6)); }
  const morceau = (poly) => {
    x.save(); dechire(x, poly, 9); x.clip();
    x.drawImage(image, 0, 0, W, H);
    x.restore();
    x.save(); dechire(x, poly, 9); x.strokeStyle = "rgba(255,255,255,.85)"; x.lineWidth = 5; x.stroke(); x.restore();
  };
  morceau([[W * 0.62, H], [W, H * 0.7], [W, H]]);
  morceau([[0, H * 0.82], [W * 0.18, H], [0, H]]);
  morceau([[W * 0.3, H - 2], [W * 0.5, H * 0.95], [W * 0.56, H - 2]]);
  morceau([[W - 2, H * 0.1], [W - 2, H * 0.32], [W * 0.95, H * 0.2]]);
  return texture(c);
}

/* la médaille de la collection complète */
export function textureMedaille() {
  const S = 1024, [c, x] = toile(S, S), m = S / 2;
  x.fillStyle = "#FF0000"; x.beginPath(); x.arc(m, m, m, 0, 7); x.fill();
  x.strokeStyle = "#fff"; x.lineWidth = 10; x.beginPath(); x.arc(m, m, m - 70, 0, 7); x.stroke();
  x.lineWidth = 4; x.beginPath(); x.arc(m, m, m - 200, 0, 7); x.stroke();
  x.fillStyle = "#fff"; x.font = "700 52px Inter, Arial"; x.textAlign = "center"; x.textBaseline = "middle";
  const txt = " COLLECTION COMPLÈTE · CONCERTS · BELLEVILLE ·";
  [...txt].forEach((ch, i) => { const a = (i / txt.length) * Math.PI * 2 - Math.PI / 2; x.save(); x.translate(m + Math.cos(a) * (m - 135), m + Math.sin(a) * (m - 135)); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); });
  x.font = "700 230px Inter, Arial"; x.fillText("8/8", m, m - 10);
  x.font = "600 46px Inter, Arial"; x.fillText("SCRAP", m - 12, m + 150);
  x.fillRect(m + 72, m + 118, 18, 18);
  return texture(c);
}

/* ─── Les morceaux : chaque affiche du mur découpée en fragments déchirés.
 * Ils dérivent dans le vide (ouverture), le vent de la souris les souffle, un appui en recolle une,
 * puis au défilement chacun file à sa place exacte sur le mur et l'affiche se recompose. */
const MORCEAUX_VERT = /* glsl */ `
  attribute vec3 aMur, aTas, aNuage, aRot, aW, aPh, aOff, aDivers; // aDivers : rotation sur le mur, délai, graine
  attribute vec2 aTaille;
  attribute vec4 aCell, aTient;
  attribute float aSpin;
  uniform float uTime, uApp, uColle, uEch, uEchTas, uEchTient;
  uniform vec3 uTientR;
  varying vec2 vUv, vLoc; varying float vDech, vOmbre, vDim, vGraine;
  mat3 rot(vec3 r) {
    float a = cos(r.x), b = sin(r.x), c = cos(r.y), d = sin(r.y), e = cos(r.z), f = sin(r.z);
    return mat3(1.0, 0.0, 0.0, 0.0, a, b, 0.0, -b, a) * mat3(c, 0.0, -d, 0.0, 1.0, 0.0, d, 0.0, c) * mat3(e, f, 0.0, -f, e, 0.0, 0.0, 0.0, 1.0);
  }
  void main() {
    float aMurRz = aDivers.x, aDel = aDivers.y, aGraine = aDivers.z;
    // libre : le nuage dérive doucement, le vent ajoute son décalage (aOff, calculé en JS)
    vec3 libre = aNuage + vec3(sin(uTime * 0.31 + aPh.x) * 0.55, sin(uTime * 0.23 + aPh.y) * 0.4, cos(uTime * 0.27 + aPh.z) * 0.5) + aOff;
    vec3 r = aRot + aW * uTime + vec3(aSpin * 0.8, aSpin, aSpin * 0.35);
    // ouverture : la pile d'affiches claque puis éclate
    float eA = clamp((uApp - 0.16) * 1.35 - aDel * 0.25, 0.0, 1.0), kA = 1.0 - pow(1.0 - eA, 4.0);
    vec3 p = mix(aTas, libre, kA);
    r = mix(vec3(0.0), r, kA);
    float s = mix(uEchTas * smoothstep(0.0, 0.1, uApp), uEch, kA);
    // tenu : recollé sous la souris
    p = mix(p, aTient.xyz, aTient.w); r = mix(r, uTientR, aTient.w); s = mix(s, uEchTient, aTient.w);
    // collé : chaque morceau file à sa place sur le mur
    float eC = clamp((uColle - aDel * 0.4) / 0.6, 0.0, 1.0), kC = eC * eC * (3.0 - 2.0 * eC);
    p = mix(p, aMur, kC) + vec3(0.0, 0.0, sin(kC * 3.14159) * 1.6);
    r = mix(r, vec3(0.0, 0.0, aMurRz), kC);
    s = mix(s, 1.0, kC);
    mat3 R = rot(r);
    vec3 v = R * vec3(position.xy * aTaille * s, 0.0);
    vUv = aCell.xy + uv * aCell.zw; vLoc = uv; vGraine = aGraine;
    vDech = (1.0 - kC) * (1.0 - aTient.w * 0.75);
    vOmbre = 0.62 + 0.36 * abs((R * vec3(0.0, 0.0, 1.0)).z);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p + v, 1.0);
    // derrière le titre (à gauche), les morceaux s'assombrissent pour qu'on le lise
    vec2 n = gl_Position.xy / gl_Position.w;
    float zone = (1.0 - smoothstep(0.1, 0.35, n.x)) * (1.0 - smoothstep(0.3, 0.5, abs(n.y)));
    vDim = 0.72 * zone * (1.0 - kC) * (1.0 - aTient.w) * kA;
  }
`;
const MORCEAUX_FRAG = /* glsl */ `
  uniform sampler2D uAtlas; uniform float uAlpha;
  varying vec2 vUv, vLoc; varying float vDech, vOmbre, vDim, vGraine;
  ${BRUIT}
  float bruit1(float x) { float i = floor(x); return mix(hash(vec2(i, vGraine)), hash(vec2(i + 1.0, vGraine)), smoothstep(0.0, 1.0, fract(x))); }
  void main() {
    // bords déchirés : une dentelure par bord, qui disparaît une fois le morceau recollé
    float g = vDech * 0.1;
    float dg = vLoc.x - bruit1(vLoc.y * 13.0) * g, dd = 1.0 - vLoc.x - bruit1(vLoc.y * 13.0 + 31.0) * g;
    float db = vLoc.y - bruit1(vLoc.x * 13.0 + 57.0) * g, dh = 1.0 - vLoc.y - bruit1(vLoc.x * 13.0 + 83.0) * g;
    float m = min(min(dg, dd), min(db, dh));
    if (m < 0.0) discard;
    vec3 papier = vec3(0.94, 0.93, 0.89) * (0.94 + 0.06 * hash(floor(vLoc * 60.0) + vGraine));
    vec3 c = gl_FrontFacing ? texture2D(uAtlas, vUv).rgb : papier * mix(1.0, 0.72, vDech);
    c = mix(c, papier, (1.0 - smoothstep(0.0, 0.035, m)) * step(0.001, vDech) * 0.9);
    c *= vOmbre * (1.0 - vDim);
    gl_FragColor = vec4(c, uAlpha);
    #include <colorspace_fragment>
  }
`;
const instancie = (donnees, champs, dynamiques) => {
  const plan = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plan.index;
  g.setAttribute("position", plan.getAttribute("position"));
  g.setAttribute("uv", plan.getAttribute("uv"));
  const n = donnees.length, attrs = {};
  Object.entries({ ...champs, ...dynamiques }).forEach(([k, taille]) => {
    const a = new Float32Array(n * taille); donnees.forEach((d, i) => a.set([].concat(d[k] ?? new Array(taille).fill(0)), i * taille));
    const attr = new THREE.InstancedBufferAttribute(a, taille); if (k in dynamiques) attr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(k, attr); attrs[k] = attr;
  });
  g.instanceCount = n;
  return { g, attrs };
};
export function morceaux(atlas, donnees) {
  const { g, attrs } = instancie(donnees, { aMur: 3, aTas: 3, aNuage: 3, aRot: 3, aW: 3, aPh: 3, aTaille: 2, aCell: 4, aDivers: 3 }, { aOff: 3, aSpin: 1, aTient: 4 });
  const m = new THREE.ShaderMaterial({ vertexShader: MORCEAUX_VERT, fragmentShader: MORCEAUX_FRAG, side: THREE.DoubleSide, transparent: true,
    uniforms: { uAtlas: { value: atlas }, uTime: { value: 0 }, uApp: { value: 0 }, uColle: { value: 0 }, uEch: { value: 1.45 }, uEchTas: { value: 1.35 }, uEchTient: { value: 1.9 }, uTientR: { value: new THREE.Vector3() }, uAlpha: { value: 1 } } });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, attrs };
}

/* ─── Le code de la fin : un QR code dont chaque module est un morceau d'affiche.
 * Face avant : noir (le code se lit). Au survol, le module se retourne et montre son bout d'affiche. */
const QR_VERT = /* glsl */ `
  attribute vec3 aCible, aDepart, aRot;
  attribute vec4 aCell;
  attribute float aDel;
  attribute vec2 aEtat;
  uniform float uIn, uTaille;
  varying vec2 vUv, vLoc; varying float vOmbre; varying vec4 vCell;
  mat3 rot(vec3 r) {
    float a = cos(r.x), b = sin(r.x), c = cos(r.y), d = sin(r.y), e = cos(r.z), f = sin(r.z);
    return mat3(1.0, 0.0, 0.0, 0.0, a, b, 0.0, -b, a) * mat3(c, 0.0, -d, 0.0, 1.0, 0.0, d, 0.0, c) * mat3(e, f, 0.0, -f, e, 0.0, 0.0, 0.0, 1.0);
  }
  void main() {
    float e = clamp((uIn - aDel) / 0.35, 0.0, 1.0), k = 1.0 - pow(1.0 - e, 3.0);
    vec3 p = mix(aDepart, aCible, k) + vec3(0.0, 0.0, sin(k * 3.14159) * 1.2);
    vec3 r = mix(aRot, vec3(0.0), k) + vec3(0.0, aEtat.x * 3.14159, 0.0);
    p.z += aEtat.y * 0.3;
    float s = uTaille * mix(2.2, 1.02, k) * step(0.0001, e) * (1.0 + aEtat.y * 0.3);
    mat3 R = rot(r);
    vUv = aCell.xy + uv * aCell.zw; vLoc = uv; vCell = aCell;
    vOmbre = 0.7 + 0.3 * abs((R * vec3(0.0, 0.0, 1.0)).z);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p + R * vec3(position.xy * s, 0.0), 1.0);
  }
`;
const QR_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  varying vec2 vUv, vLoc; varying float vOmbre; varying vec4 vCell;
  ${BRUIT}
  void main() {
    // au dos, l'image est retournée : on la remet à l'endroit
    vec3 t = texture2D(uAtlas, gl_FrontFacing ? vUv : vec2(vCell.x + (1.0 - vLoc.x) * vCell.z, vUv.y)).rgb;
    vec3 c = gl_FrontFacing ? vec3(0.006) + t * 0.012 + (hash(floor(vLoc * 12.0)) - 0.5) * 0.004 : t;
    gl_FragColor = vec4(c * vOmbre, 1.0);
    #include <colorspace_fragment>
  }
`;
export function codeQR(atlas, donnees) {
  const { g, attrs } = instancie(donnees, { aCible: 3, aDepart: 3, aRot: 3, aCell: 4, aDel: 1 }, { aEtat: 2 });
  const m = new THREE.ShaderMaterial({ vertexShader: QR_VERT, fragmentShader: QR_FRAG, side: THREE.DoubleSide,
    uniforms: { uAtlas: { value: atlas }, uIn: { value: 0 }, uTaille: { value: 0.1 } } });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, attrs };
}

/* ─── La feuille blanche sur laquelle le code est collé (papier, bords déchirés) */
export function textureFeuille() {
  const [c, x] = toile(1024, 1024);
  x.fillStyle = "#F3F1EA";
  x.beginPath();
  const pts = [];
  const bord = (x0, y0, x1, y1) => { for (let i = 0; i <= 40; i++) { const t = i / 40, n = [-(y1 - y0), x1 - x0], l = Math.hypot(...n); pts.push([x0 + (x1 - x0) * t + (n[0] / l) * alea(-7, 7), y0 + (y1 - y0) * t + (n[1] / l) * alea(-7, 7)]); } };
  bord(14, 14, 1010, 14); bord(1010, 14, 1010, 1010); bord(1010, 1010, 14, 1010); bord(14, 1010, 14, 14);
  pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.closePath(); x.fill();
  x.save(); x.clip();
  const im = x.getImageData(0, 0, 1024, 1024), d = im.data;
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const n = (Math.random() - 0.5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(im, 0, 0);
  x.restore();
  return texture(c);
}
