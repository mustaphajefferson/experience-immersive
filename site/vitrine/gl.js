/* SCRAP — vitrine v2 · matériaux, shaders et textures dessinées
 * - affiche : papier qui flotte, se courbe avec la vitesse, s'arrache en entier depuis un coin
 *   (il roule puis se replie), flou de profondeur, lampe de poche et phares la nuit, scan, holo ;
 * - mur de nuit, plan du quartier, passants et voitures floutés, mosaïque instanciée (quartier, logo). */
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

/* ─── Passants et voitures : silhouettes floues, filées par la vitesse */
const PASSANT_FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform float uFlou, uAlpha;
  varying vec2 vUv;
  void main() {
    vec4 c = vec4(0.0);
    for (int i = -7; i <= 7; i++) c += texture2D(uMap, vUv + vec2(float(i) * uFlou / 15.0, 0.0));
    c /= 15.0;
    if (c.a < 0.003) discard;
    gl_FragColor = vec4(c.rgb / c.a, c.a * uAlpha);
    #include <colorspace_fragment>
  }
`;
export function materielPassant(tex) {
  return new THREE.ShaderMaterial({
    vertexShader: SIMPLE_VERT, fragmentShader: PASSANT_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uMap: { value: tex }, uFlou: { value: 0.05 }, uAlpha: { value: 0 } },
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
  uniform float uQ, uL, uTime, uRepousse;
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
    uniforms: { uAtlas: { value: atlas }, uQ: { value: 0 }, uL: { value: 0 }, uTime: { value: 0 }, uRepousse: { value: 0 }, uSouris: { value: new THREE.Vector3(99, 99, 0) }, uAlpha: { value: 1 } },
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

/* silhouettes de passants (noires, un peu floues) */
export function texturePassant(v) {
  const W = 420, H = 1000, [c, x] = toile(W, H);
  x.filter = "blur(9px)";
  x.fillStyle = x.strokeStyle = "#07070a"; x.lineCap = "round"; x.lineJoin = "round";
  const pas = [0.16, -0.2, 0.1, 0.22][v % 4];
  // tête et nuque d'un seul tenant
  x.beginPath(); x.ellipse(212, 92, 38, 48, 0, 0, 7); x.fill();
  if (v === 2) { x.beginPath(); x.ellipse(212, 96, 54, 62, 0, 0, 7); x.fill(); } // capuche
  if (v === 0) { x.beginPath(); x.ellipse(212, 62, 50, 22, 0, 0, 7); x.fill(); } // bonnet
  x.fillRect(190, 120, 44, 50);
  // buste : épaules larges, manteau long pour certains
  const bas = v === 1 ? 700 : 540;
  x.beginPath(); x.moveTo(108, 210); x.quadraticCurveTo(110, 165, 212, 158); x.quadraticCurveTo(314, 165, 316, 210);
  x.lineTo(v === 1 ? 300 : 286, bas); x.lineTo(v === 1 ? 124 : 138, bas); x.closePath(); x.fill();
  if (v === 3) { x.beginPath(); x.roundRect(286, 200, 70, 230, 24); x.fill(); } // sac à dos
  // bras le long du corps, qui balancent
  x.lineWidth = 50;
  [-1, 1].forEach((sens) => { x.beginPath(); x.moveTo(212 + sens * 92, 220); x.quadraticCurveTo(212 + sens * 104 + pas * 120 * sens, 380, 212 + sens * 92 + pas * 190 * sens, 520); x.stroke(); });
  // jambes en marche
  x.lineWidth = 62;
  [[-30, pas], [30, -pas]].forEach(([dx, k]) => { x.beginPath(); x.moveTo(212 + dx, bas - 40); x.quadraticCurveTo(212 + dx + k * 140, 780, 212 + dx + k * 230, 985); x.stroke(); });
  return texture(c);
}
export function textureVoiture() {
  const W = 2400, H = 640, [c, x] = toile(W, H);
  x.filter = "blur(5px)";
  x.fillStyle = "#08080a";
  x.beginPath(); x.moveTo(60, 520); x.lineTo(80, 380); x.quadraticCurveTo(160, 330, 520, 300); x.lineTo(760, 150); x.quadraticCurveTo(1100, 110, 1500, 140);
  x.lineTo(1850, 300); x.quadraticCurveTo(2250, 320, 2330, 380); x.lineTo(2350, 520); x.closePath(); x.fill();
  x.fillStyle = "#1c1d22"; x.beginPath(); x.moveTo(800, 170); x.quadraticCurveTo(1100, 135, 1450, 160); x.lineTo(1720, 295); x.lineTo(640, 300); x.closePath(); x.fill();
  x.fillStyle = "#050506"; [[520, 520], [1880, 520]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 120, 0, 7); x.fill(); });
  // phares (avant à droite) et feux arrière
  const lumiere = (X, Y, r, coul) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, coul); g.addColorStop(0.25, coul); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
  x.filter = "blur(2px)";
  lumiere(2320, 360, 130, "rgba(255,250,230,1)");
  lumiere(80, 380, 90, "rgba(255,30,20,1)");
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

/* les points du logo SCRAP (pour la mosaïque de la fin) */
export function pointsLogo(pas) {
  const W = 1300, H = 330, [c, x] = toile(W, H);
  x.fillStyle = "#000"; x.font = "800 320px Inter, Arial"; x.textBaseline = "alphabetic";
  x.fillText("SCRAP", 0, 292);
  const larg = Math.ceil(x.measureText("SCRAP").width);
  const carre = { x: larg + 14, y: 44, s: 62 };
  x.fillRect(carre.x, carre.y, carre.s, carre.s);
  const d = x.getImageData(0, 0, W, H).data, pts = [];
  for (let j = 0; j < H; j += pas) for (let i = 0; i < W; i += pas) {
    if (d[(j * W + i) * 4 + 3] > 120) pts.push({ x: i, y: j, rouge: i >= carre.x && j <= carre.y + carre.s + 2 ? 1 : 0 });
  }
  return { pts, largeur: carre.x + carre.s, hauteur: H };
}
