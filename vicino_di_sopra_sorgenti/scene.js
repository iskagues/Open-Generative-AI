import * as THREE from './node_modules/three/build/three.module.js';

const W = 720, H = 1280, PI = Math.PI;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.4;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 200);

// ---------- helpers ----------
const mats = {};
function M(c, o = {}) { const k = c + JSON.stringify(o); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o })); }
function mesh(geo, mat, parent, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent && parent.add(m); return m;
}
function box(w, h, d, c, parent, x, y, z, o) { return mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'object' ? c : M(c, o), parent, x, y, z); }
const cap = (r, l, c, p, x, y, z) => mesh(new THREE.CapsuleGeometry(r, l, 6, 14), typeof c === 'object' ? c : M(c), p, x, y, z);
const sph = (r, c, p, x, y, z) => mesh(new THREE.SphereGeometry(r, 24, 16), typeof c === 'object' ? c : M(c), p, x, y, z);
const grp = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p && p.add(g); return g; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function key(t, ks) { // ks: [[t, value(number|array)],...] smooth interpolation
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 0; i < ks.length - 1; i++) {
    const [t0, v0] = ks[i], [t1, v1] = ks[i + 1];
    if (t <= t1) { const u = ss(t0, t1, t); return Array.isArray(v0) ? v0.map((v, j) => lerp(v, v1[j], u)) : lerp(v0, v1, u); }
  }
  return ks[ks.length - 1][1];
}
function wallWithHoles(w, h, th, holes, mat, parent, x, y, z) { // wall in XY plane centered at x, bottom at y
  const g = grp(parent, x, y, z);
  const xs = [-w / 2, w / 2]; holes.forEach(o => xs.push(o[0], o[1])); xs.sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1]; if (b - a < 1e-4) continue; const mid = (a + b) / 2;
    const cov = holes.filter(o => o[0] <= mid && o[1] >= mid).map(o => [o[2], o[3]]).sort((p, q) => p[0] - q[0]);
    let cy = 0; const spans = [];
    cov.forEach(([y0, y1]) => { if (y0 > cy) spans.push([cy, y0]); cy = Math.max(cy, y1); }); if (cy < h) spans.push([cy, h]);
    spans.forEach(([y0, y1]) => box(b - a, y1 - y0, th, mat, g, mid, (y0 + y1) / 2, 0));
  }
  return g;
}

// ---------- characters ----------
function person(o) {
  const bw = o.bw || 1, s = o.scale || 1;
  const skin = M(o.skin || '#e0b294'), shirt = M(o.shirt), pants = M(o.pants || '#3b3f4a'), shoe = M(o.shoes || '#222');
  const root = grp(scene); root.scale.setScalar(s); root.rotation.order = 'YXZ';
  const c = { root, o };
  cap(0.15 * bw, 0.12, pants, root, 0, 0.02, 0).scale.set(1.05, 1, 0.8);
  const spine = c.spine = grp(root, 0, 0.08, 0);
  const torso = cap(0.165 * bw, 0.28, shirt, spine, 0, 0.24, 0); torso.scale.z = 0.72;
  if (o.vest) { const v = cap(0.172 * bw, 0.22, M(o.vest), spine, 0, 0.25, 0.004); v.scale.set(1.0, 1, 0.74); }
  if (o.belly) sph(0.15 * bw, shirt, spine, 0, 0.16, 0.05).scale.set(1, 0.9, 0.8);
  cap(0.055, 0.08, skin, spine, 0, 0.5, 0);
  const head = c.head = grp(spine, 0, 0.53, 0);
  sph(0.12, skin, head, 0, 0.12, 0).scale.set(0.9, 1.12, 1.0);
  [-1, 1].forEach(k => sph(0.028, skin, head, k * 0.108, 0.12, -0.005).scale.set(0.5, 1, 0.8));
  const eye = (k) => {
    const e = grp(head, k * 0.042, 0.138, 0.098);
    sph(0.021, '#f4f1ec', e, 0, 0, 0, false);
    const pu = sph(0.0115, '#1b1410', e, 0, 0, 0.014, false);
    return { e, pu };
  };
  c.eyes = [eye(-1), eye(1)];
  c.brows = [-1, 1].map(k => { const b = box(0.05, 0.011, 0.012, o.browColor || o.hairColor || '#3a2a20', head, k * 0.043, 0.172, 0.108); return b; });
  mesh(new THREE.ConeGeometry(0.018, 0.05, 10), skin, head, 0, 0.11, 0.122).rotation.x = PI / 2;
  sph(0.019, skin, head, 0, 0.098, 0.115);
  c.mouth = box(0.048, 0.009, 0.012, '#6a2f2f', head, 0, 0.062, 0.106);
  if (o.hair === 'short') { const h = mesh(new THREE.SphereGeometry(0.128, 24, 12, 0, 2 * PI, 0, PI * 0.47), M(o.hairColor), head, 0, 0.135, -0.012); h.scale.set(0.92, 1.12, 1.03); }
  if (o.hair === 'ring') { const h = mesh(new THREE.SphereGeometry(0.125, 24, 8, 0.85 * PI, 1.3 * PI, 0.32 * PI, 0.22 * PI), M(o.hairColor), head, 0, 0.12, 0); h.scale.set(0.93, 1.12, 1.03); }
  if (o.hair === 'pony') { const h = mesh(new THREE.SphereGeometry(0.13, 24, 12, 0, 2 * PI, 0, PI * 0.55), M(o.hairColor), head, 0, 0.13, -0.012); h.scale.set(0.93, 1.12, 1.04); sph(0.06, o.hairColor, head, 0, 0.12, -0.14).scale.set(0.8, 1.5, 0.8); }
  if (o.glasses) {
    const gm = M('#151515', { metalness: 0.4, roughness: 0.4 });
    [-1, 1].forEach(k => mesh(new THREE.TorusGeometry(0.026, 0.004, 6, 20), gm, head, k * 0.042, 0.138, 0.125, false));
    box(0.03, 0.005, 0.005, gm, head, 0, 0.142, 0.127);
  }
  if (o.mustache) box(0.06, 0.016, 0.014, o.hairColor, head, 0, 0.08, 0.118);
  if (o.beard) { const b = sph(0.1, o.beardColor || o.hairColor, head, 0, 0.06, 0.03); b.scale.set(0.95, 0.65, 0.95); }
  // arms
  const arm = (k) => {
    const sh = grp(spine, k * (0.17 * bw + 0.04), 0.42, 0);
    cap(0.052, 0.2, o.longSleeve ? shirt : skin, sh, 0, -0.14, 0);
    cap(0.06, 0.06, shirt, sh, 0, -0.04, 0);
    const el = grp(sh, 0, -0.28, 0);
    cap(0.045, 0.19, o.longSleeve ? shirt : skin, el, 0, -0.12, 0);
    const hand = grp(el, 0, -0.27, 0); sph(0.05, skin, hand, 0, 0, 0).scale.set(0.8, 1.1, 0.6);
    return { sh, el, hand };
  };
  c.armL = arm(1); c.armR = arm(-1);
  const leg = (k) => {
    const hp = grp(root, k * 0.09, -0.02, 0);
    cap(0.078 * Math.max(1, bw * 0.9), 0.3, pants, hp, 0, -0.2, 0);
    const kn = grp(hp, 0, -0.43, 0);
    cap(0.063, 0.3, pants, kn, 0, -0.2, 0);
    const shoeM = box(0.1, 0.08, 0.25, shoe, kn, 0, -0.44, 0.05);
    const boot = grp(kn, 0, 0, 0); boot.visible = false;
    box(0.14, 0.13, 0.32, '#141414', boot, 0, -0.43, 0.06); cap(0.085, 0.14, M('#141414'), boot, 0, -0.32, 0);
    box(0.15, 0.03, 0.33, '#3a2a18', boot, 0, -0.49, 0.06);
    return { hp, kn, shoeM, boot };
  };
  c.legL = leg(1); c.legR = leg(-1);
  c.pose = (p = {}) => {
    const z = (v) => v || 0;
    spine.rotation.set(z(p.sx), z(p.sy), z(p.sz)); head.rotation.set(z(p.hx), z(p.hy), z(p.hz));
    c.armL.sh.rotation.set(z(p.lsx), z(p.lsy), 0.08 + z(p.lsz)); c.armR.sh.rotation.set(z(p.rsx), z(p.rsy), -0.08 - z(p.rsz));
    c.armL.el.rotation.set(-z(p.le), 0, 0); c.armR.el.rotation.set(-z(p.re), 0, 0);
    c.legL.hp.rotation.set(z(p.lh), 0, z(p.lhz)); c.legR.hp.rotation.set(z(p.rh), 0, -z(p.rhz));
    c.legL.kn.rotation.set(z(p.lk), 0, 0); c.legR.kn.rotation.set(z(p.rk), 0, 0);
  };
  c.face = (f = {}) => { // brow: + angry/-worried, open: mouth, wide: eye scale, gx/gy gaze, blink
    const br = f.brow || 0;
    c.brows[0].rotation.z = -br * 0.5; c.brows[1].rotation.z = br * 0.5;
    c.brows.forEach(b => b.position.y = 0.172 + (f.raise || 0) * 0.012);
    c.mouth.scale.set(1 - (f.open || 0) * 0.3, 1 + (f.open || 0) * 4, 1);
    c.mouth.position.y = 0.062 - (f.open || 0) * 0.008;
    c.eyes.forEach(e => { const w = (f.wide || 1); e.e.scale.set(w, w * (1 - (f.blink || 0) * 0.92), w); e.pu.position.set((f.gx || 0) * 0.008, (f.gy || 0) * 0.008, 0.014); });
  };
  c.boots = (on) => [c.legL, c.legR].forEach(l => { l.boot.visible = on; l.shoeM.visible = !on; });
  c.place = (x, y, z, ry = 0, rx = 0, rz = 0) => { root.position.set(x, y, z); root.rotation.set(rx, ry, rz); };
  c.pose(); c.face();
  return c;
}
function walk(ph, amp = 1) {
  const s = Math.sin(ph * 2 * PI), c2 = Math.cos(ph * 2 * PI);
  return { lh: -0.45 * s * amp, rh: 0.45 * s * amp, lk: Math.max(0, c2) * 0.7 * amp + 0.05, rk: Math.max(0, -c2) * 0.7 * amp + 0.05,
    lsx: 0.4 * s * amp, rsx: -0.4 * s * amp, le: 0.25, re: 0.25, sx: 0.05 };
}

const P = person({ shirt: '#2f8f8a', pants: '#5a5f6b', hair: 'short', hairColor: '#2b1d14', glasses: true, skin: '#e3b596', longSleeve: false }); // you
const N = person({ shirt: '#c0392b', pants: '#2c3e50', hair: 'none', beard: true, hairColor: '#2a1c12', bw: 1.3, belly: true, scale: 1.06, skin: '#d9a07f' }); // neighbor
const Wm = person({ shirt: '#e6b631', pants: '#384a6b', hair: 'pony', hairColor: '#b5562a', skin: '#f0c3a5', longSleeve: true, bw: 0.9, scale: 0.95 }); // polite woman
const L = person({ shirt: '#e8e4da', vest: '#6b4a2e', pants: '#a8957a', hair: 'ring', hairColor: '#cfcfcf', browColor: '#bdbdbd', mustache: true, glasses: true, skin: '#e8b99c', longSleeve: true, bw: 1.1, belly: true }); // landlord
const chars = [P, N, Wm, L];

// props
const envelope = box(0.16, 0.1, 0.01, '#efe6cf', null, 0, -0.03, 0.05);
const cash = box(0.15, 0.03, 0.07, '#7fb069', null, 0, -0.03, 0.05);

// ---------- SET 1 : apartment building cross-section (origin 0) ----------
const S1 = grp(scene, 0, 0, 0);
box(6.4, 0.3, 5.2, '#4a3b30', S1, 0, -0.15, 0);
box(6.4, 0.2, 5.2, '#d8d2c4', S1, 0, 3.1, 0);
box(6.4, 0.25, 5.2, '#d8d2c4', S1, 0, 6.35, 0);
box(6.2, 3.0, 0.2, '#1f3a5f', S1, 0, 1.5, -2.6); box(6.2, 3.0, 0.2, '#b9a27a', S1, 0, 4.7, -2.6);
[-1, 1].forEach(k => { box(0.2, 3, 5.2, '#1b3352', S1, k * 3.1, 1.5, 0); box(0.2, 3, 5.2, '#a8916a', S1, k * 3.1, 4.7, 0); });
box(6.2, 0.04, 5, '#6b4f3a', S1, 0, 3.22, 0); // upper wood floor
const bed1 = grp(S1, 0, 0, -1.1);
box(1.6, 0.35, 2.2, '#3d2b20', bed1, 0, 0.18, 0); box(1.6, 1.0, 0.1, '#3d2b20', bed1, 0, 0.5, -1.1);
box(1.5, 0.2, 2.1, '#eeeeee', bed1, 0, 0.45, 0); box(0.7, 0.08, 0.38, '#f6f6f6', bed1, 0, 0.58, -0.8);
const blanket1 = box(1.56, 0.14, 1.45, '#3e5f8a', bed1, 0, 0.68, 0.33);
box(0.5, 0.55, 0.45, '#3d2b20', S1, 1.2, 0.27, -2.2);
const lampNS = sph(0.12, M('#ffd9a0', { emissive: '#ffb860', emissiveIntensity: 1.2 }), S1, 1.2, 0.75, -2.2);
const pend1 = grp(S1, 0, 3.0, -0.6); box(0.01, 0.5, 0.01, '#111', pend1, 0, -0.25, 0);
mesh(new THREE.ConeGeometry(0.2, 0.18, 20, 1, true), M('#d0d0d0', { side: THREE.DoubleSide }), pend1, 0, -0.55, 0);
sph(0.05, M('#fff', { emissive: '#fff2cc', emissiveIntensity: 0.6 }), pend1, 0, -0.6, 0, false);
// upper furniture
box(1.8, 0.45, 0.8, '#57606f', S1, -1.9, 3.45, -2.0); box(1.8, 0.5, 0.2, '#57606f', S1, -1.9, 3.85, -2.35);
box(1.2, 0.7, 0.08, '#111', S1, 1.8, 4.5, -2.45);
const tvGlow = box(1.1, 0.6, 0.02, M('#6fb6ff', { emissive: '#5aa7ff', emissiveIntensity: 1.2 }), S1, 1.8, 4.5, -2.4);
box(1.4, 0.04, 2.0, '#8c2f39', S1, 0.4, 3.25, -0.6);
const l1a = new THREE.PointLight('#ffb870', 14, 7, 1.4); l1a.position.set(0.9, 1.5, -1.3); l1a.castShadow = true; S1.add(l1a);
const l1b = new THREE.PointLight('#ffe6c0', 26, 9, 1.4); l1b.position.set(0, 5.9, 0.3); l1b.castShadow = true; S1.add(l1b);
const l1c = new THREE.DirectionalLight('#8fb0ff', 0.9); l1c.position.set(-4, 4, 6); S1.add(l1c);
S1.add(new THREE.HemisphereLight('#6d86b8', '#201810', 0.45));
// dust
const dustN = 90, dustG = new THREE.BufferGeometry(); dustG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustN * 3), 3));
const dust = new THREE.Points(dustG, new THREE.PointsMaterial({ color: '#ffffff', size: 0.025, transparent: true, opacity: 0.9 })); S1.add(dust);
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function updDust(t) { const a = dustG.attributes.position; for (let i = 0; i < dustN; i++) { const ph = (t * (0.18 + rnd(i) * 0.2) + rnd(i + 7)) % 1; a.setXYZ(i, -1.2 + rnd(i + 3) * 2.4, 2.98 - ph * 2.6, -2.2 + rnd(i + 5) * 2.6); } a.needsUpdate = true; }

// ---------- SET 2 : hallway (origin 30) ----------
const S2 = grp(scene, 30, 0, 0);
box(8, 0.2, 6, '#5b4a3e', S2, 0, -0.1, 0.5);
wallWithHoles(8, 3.2, 0.2, [[-0.5, 0.5, 0, 2.15]], M('#4f6f6b'), S2, 0, 0, -1.0);
box(0.12, 2.25, 0.25, '#e8e0d0', S2, -0.56, 1.12, -1.0); box(0.12, 2.25, 0.25, '#e8e0d0', S2, 0.56, 1.12, -1.0); box(1.24, 0.12, 0.25, '#e8e0d0', S2, 0, 2.2, -1.0);
const door2 = grp(S2, -0.5, 0, -1.05); box(1.0, 2.12, 0.06, '#7a3f22', door2, 0.5, 1.06, 0); sph(0.035, M('#d4af37', { metalness: 0.8, roughness: 0.3 }), door2, 0.88, 1.0, 0.06);
box(4, 3.2, 0.2, '#6d4c35', S2, 0, 1.6, -3.0); // inside apt back wall
const l2in = new THREE.PointLight('#ffb070', 10, 6, 1.5); l2in.position.set(0, 2.2, -2.2); S2.add(l2in);
box(0.3, 0.05, 0.3, M('#fff', { emissive: '#fff', emissiveIntensity: 1 }), S2, 0, 3.0, 0.4);
const l2 = new THREE.PointLight('#fff1d6', 22, 10, 1.4); l2.position.set(0.3, 2.9, 0.8); l2.castShadow = true; S2.add(l2);
S2.add(new THREE.HemisphereLight('#a0b8d0', '#302820', 0.6));
box(0.3, 0.2, 0.02, '#c9a227', S2, 0.9, 1.6, -0.89);
box(8, 0.25, 0.04, '#33403e', S2, 0, 0.12, -0.88);

// ---------- SET 3 : street at night (origin 60) ----------
const S3 = grp(scene, 60, 0, 0);
box(60, 0.1, 12, '#2a2b2e', S3, 8, -0.05, 6); box(60, 0.2, 2.2, '#5a5a5c', S3, 8, 0.05, 0.0);
wallWithHoles(20, 7, 0.3, [[-0.7, 0.7, 0.1, 2.4], [-5, -3, 1.2, 2.6], [3, 5, 1.2, 2.6], [-5, -3, 4, 5.4], [3, 5, 4, 5.4], [-0.9, 0.9, 4, 5.4]], M('#7a6a5c'), S3, 0, 0, -1.2);
const winM = M('#ffd58a', { emissive: '#ffc56a', emissiveIntensity: 0.9 });
[[-4, 1.9], [4, 1.9], [-4, 4.7], [0, 4.7]].forEach(([x, y]) => box(2, 1.4, 0.05, winM, S3, x, y, -1.3));
box(1.4, 2.3, 0.05, M('#ffe2a8', { emissive: '#ffd27a', emissiveIntensity: 1.3 }), S3, 0, 1.25, -1.3);
const dashes = grp(S3, 0, 0, 0); for (let i = -10; i < 25; i++) box(1.4, 0.02, 0.15, '#d8d8c0', dashes, i * 3, 0.01, 5.5);
const poles = grp(S3, 0, 0, 0);
function streetlight(p, x, z) { box(0.12, 4.5, 0.12, '#333', p, x, 2.25, z); box(0.8, 0.1, 0.12, '#333', p, x, 4.5, z + 0.35); box(0.4, 0.08, 0.3, M('#fff3c4', { emissive: '#ffe7a0', emissiveIntensity: 2 }), p, x, 4.44, z + 0.6); }
for (let i = -2; i < 8; i++) streetlight(poles, i * 9 - 6, 1.0);
const l3a = new THREE.SpotLight('#ffe2a0', 110, 14, 0.9, 0.5, 1.3); l3a.position.set(-6, 4.4, 1.6); l3a.target.position.set(-5, 0, 3); l3a.castShadow = true; S3.add(l3a, l3a.target);
const l3b = new THREE.SpotLight('#ffe2a0', 110, 14, 0.9, 0.5, 1.3); l3b.position.set(3, 4.4, 1.6); l3b.target.position.set(3.5, 0, 3); l3b.castShadow = true; S3.add(l3b, l3b.target);
const l3c = new THREE.PointLight('#ffcc80', 8, 6, 1.5); l3c.position.set(0, 2.6, 0.2); S3.add(l3c);
S3.add(new THREE.HemisphereLight('#3a4e7a', '#151515', 0.5));
const dump = box(1.6, 1.2, 1.0, '#2e5b3a', S3, -4.2, 0.7, -0.2); box(1.7, 0.08, 1.1, '#244a2f', S3, -4.2, 1.33, -0.2);
function car(p, x, z, color) {
  const g = grp(p, x, 0, z);
  box(4.2, 0.55, 1.8, M(color, { roughness: 0.35, metalness: 0.4 }), g, 0, 0.72, 0);
  box(2.2, 0.55, 1.6, M(color, { roughness: 0.35, metalness: 0.4 }), g, -0.2, 1.27, 0);
  box(2.0, 0.45, 1.62, M('#1a2230', { roughness: 0.1, metalness: 0.6 }), g, -0.2, 1.27, 0);
  box(0.05, 0.12, 0.35, M('#fff', { emissive: '#fff6d8', emissiveIntensity: 2 }), g, 2.1, 0.8, 0.6); box(0.05, 0.12, 0.35, M('#fff', { emissive: '#fff6d8', emissiveIntensity: 2 }), g, 2.1, 0.8, -0.6);
  box(0.05, 0.1, 0.3, M('#f00', { emissive: '#ff2020', emissiveIntensity: 2 }), g, -2.1, 0.85, 0.6); box(0.05, 0.1, 0.3, M('#f00', { emissive: '#ff2020', emissiveIntensity: 2 }), g, -2.1, 0.85, -0.6);
  box(4.0, 0.06, 1.6, '#111', g, 0, 0.46, 0);
  g.wheels = [];
  [[-1.35, 0.85], [1.35, 0.85], [-1.35, -0.85], [1.35, -0.85]].forEach(([a, b]) => { const w = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 18), M('#151515'), g, a, 0.36, b); w.rotation.x = PI / 2; box(0.3, 0.3, 0.26, '#888', w, 0, 0, 0).rotation.set(0, 0, 0); g.wheels.push(w); });
  return g;
}
const car3 = car(S3, 4.5, 2.4, '#8a8f96');
const car3b = car(S3, 30, 4.2, '#8a8f96'); // driving car for under-shot
const hl = new THREE.SpotLight('#fff3d0', 40, 18, 0.5, 0.6, 1.2); hl.position.set(32, 0.8, 4.2); hl.target.position.set(40, 0, 4.2); S3.add(hl, hl.target);
const l3u = new THREE.PointLight('#ffd9a0', 4, 4, 1.5); l3u.position.set(30, 0.15, 5.6); S3.add(l3u);
const l3d = new THREE.PointLight('#ff3020', 3, 4, 1.5); l3d.position.set(27.4, 0.5, 4.2); S3.add(l3d);

// ---------- SET 4 : landlord's house (origin 100) ----------
const S4 = grp(scene, 100, 0, 0);
box(40, 0.1, 30, '#1f2a1c', S4, 0, -0.05, 6); box(40, 0.11, 3, '#2a2b2e', S4, 0, -0.04, 7);
box(7.4, 0.3, 5.4, '#3d3128', S4, 0, -0.1, 0); box(7.4, 0.2, 5.4, '#d8d2c4', S4, 0, 3.1, 0); box(7.8, 0.3, 5.8, '#5a3a2a', S4, 0, 6.35, 0);
const roofShape = new THREE.Shape(); roofShape.moveTo(-4, 0); roofShape.lineTo(4, 0); roofShape.lineTo(0, 2); roofShape.lineTo(-4, 0);
mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 5.8, bevelEnabled: false }), M('#6b3b2a'), S4, 0, 6.5, -2.9);
box(7.2, 3.0, 0.2, '#1e3a5c', S4, 0, 1.5, -2.6); box(7.2, 3.0, 0.2, '#8d8a84', S4, 0, 4.7, -2.6);
[-1, 1].forEach(k => { box(0.2, 3, 5.4, '#1a3352', S4, k * 3.6, 1.5, 0); box(0.2, 3, 5.4, '#7d7a74', S4, k * 3.6, 4.7, 0); });
box(7.2, 0.04, 5.2, '#7a5a40', S4, 0, 3.22, 0);
const facade = wallWithHoles(7.4, 6.2, 0.2, [[-2.6, -0.8, 1.0, 2.3], [1.0, 2.1, 0, 2.3], [-2.6, -0.8, 4.2, 5.4], [0.8, 2.4, 4.2, 5.4]], M('#d9c38a'), S4, 0, 0, 2.6);
const fwin = grp(S4); [[-1.7, 1.65], [-1.7, 4.8], [1.6, 4.8]].forEach(([x, y]) => { box(1.9, 0.08, 0.3, '#f0f0f0', fwin, x, y - 0.66, 2.7); });
const door4 = grp(S4, 1.0, 0, 2.62); box(1.1, 2.3, 0.06, '#5a3a22', door4, 0.55, 1.15, 0);
const porch = new THREE.PointLight('#ffd690', 14, 8, 1.4); porch.position.set(1.55, 2.6, 3.2); porch.castShadow = true; S4.add(porch);
box(0.2, 0.25, 0.15, M('#fff', { emissive: '#ffd690', emissiveIntensity: 2 }), S4, 1.55, 2.6, 2.75);
const doorGlow = box(1.05, 2.25, 0.02, M('#ffe2a8', { emissive: '#ffcf80', emissiveIntensity: 1.6 }), S4, 1.55, 1.13, 2.55);
const bed4 = grp(S4, -1.7, 0, -1.2);
box(1.7, 0.35, 2.2, '#5a3d2a', bed4, 0, 0.18, 0); box(1.7, 1.0, 0.1, '#5a3d2a', bed4, 0, 0.5, -1.1);
box(1.6, 0.2, 2.1, '#f2f2f2', bed4, 0, 0.45, 0); box(0.7, 0.08, 0.38, '#fafafa', bed4, 0, 0.58, -0.8);
const blanket4 = box(1.66, 0.14, 1.45, '#8a3b3b', bed4, 0, 0.68, 0.33);
box(0.5, 0.55, 0.45, '#5a3d2a', S4, -0.4, 0.27, -2.2);
sph(0.11, M('#ffd9a0', { emissive: '#ffb860', emissiveIntensity: 1.2 }), S4, -0.4, 0.73, -2.2);
const pend4 = grp(S4, -1.7, 3.0, -0.6); box(0.01, 0.5, 0.01, '#111', pend4, 0, -0.25, 0);
mesh(new THREE.ConeGeometry(0.2, 0.18, 20, 1, true), M('#d0d0d0', { side: THREE.DoubleSide }), pend4, 0, -0.55, 0);
const bulb = grp(S4, -1.2, 6.2, -0.4); box(0.01, 0.4, 0.01, '#111', bulb, 0, -0.2, 0); sph(0.05, M('#fff', { emissive: '#fff0c0', emissiveIntensity: 1.5 }), bulb, 0, -0.43, 0, false);
box(0.9, 0.6, 0.6, '#9b8466', S4, 2.4, 3.54, -1.8); box(0.7, 0.4, 0.5, '#a58d6e', S4, 2.3, 4.04, -1.8); // boxes
const l4a = new THREE.PointLight('#ffb870', 16, 7, 1.4); l4a.position.set(-0.7, 1.6, -1.2); l4a.castShadow = true; S4.add(l4a);
const l4b = new THREE.PointLight('#fff0d0', 12, 7, 1.4); l4b.position.set(-1.2, 5.7, -0.4); l4b.castShadow = true; S4.add(l4b);
const l4c = new THREE.DirectionalLight('#7f9cff', 0.8); l4c.position.set(-6, 8, 10); l4c.castShadow = true; l4c.shadow.camera.left = -8; l4c.shadow.camera.right = 8; l4c.shadow.camera.top = 10; l4c.shadow.camera.bottom = -2; S4.add(l4c);
S4.add(new THREE.HemisphereLight('#3c5282', '#101010', 0.5));
const car4 = car(S4, 0.5, 6.4, '#8a8f96');
const sets = [S1, S2, S3, S4];

// ---------- timeline ----------
const imp = []; // impacts: [time, strength]
for (let t = 0.15; t < 3.7; t += 0.62) imp.push([t, 1]);
for (let t = 6.35; t < 11.95; t += 0.62) imp.push([t, 1]);
for (let t = 23.75; t < 28.2; t += 0.5) imp.push([t, 1.2]);
const knocks = [3.95, 4.15, 4.35];
window.TIMELINE = { imp, knocks };
function shake(t, amp) {
  let s = 0; for (const [ti, k] of imp) { const d = t - ti; if (d >= 0 && d < 0.5) s += k * Math.exp(-d * 10); }
  return [Math.sin(t * 91) * s * amp, Math.sin(t * 73 + 1) * s * amp, Math.sin(t * 57 + 2) * s * amp * 0.5];
}
function lastImp(t) { let r = 9; for (const [ti] of imp) if (t >= ti) r = t - ti; return r; }
function jump(c, t, t0, per, baseY, x, z, ry, height = 0.45) {
  const ph = (((t - t0) % per) + per) % per / per;
  const air = Math.sin(PI * ph);
  const cr = Math.max(0, 1 - ph / 0.18) + Math.max(0, (ph - 0.82) / 0.18);
  c.place(x, baseY + air * height - cr * 0.12, z, ry);
  c.pose({ lh: -0.7 * cr - 0.2 * air, rh: -0.7 * cr - 0.2 * air, lk: 1.2 * cr + 0.4 * air, rk: 1.2 * cr + 0.4 * air, sx: 0.25 * cr,
    lsx: -0.3 * air, rsx: -0.3 * air, lsz: 2.2 * air + 0.2, rsz: 2.2 * air + 0.2, le: 0.6, re: 0.6, hx: -0.1 * air });
}
const lyingPose = { lsz: 0.05, rsz: 0.05, le: 0.15, re: 0.15 };

let gray = false, fade = 0;
const shots = [
  { t0: 0, t1: 2.35, set: 0, ch: [P, N], f: (t, u) => { // close-up you in bed, ceiling thumps
    bedYou(t); upstairsJump(t);
    const sh = shake(t, 0.025);
    cam([0.1 + sh[0], 1.55 + sh[1], -1.68 + 0.04 * u], [0, 0.76, -2.03], 34 - 5 * u);
    P.face({ brow: 0.9, gx: 0, gy: 1, blink: lastImp(t) < 0.12 ? 0.8 : 0 });
  } },
  { t0: 2.35, t1: 3.75, set: 0, ch: [P, N], f: (t, u) => { // cross-section reveal
    bedYou(t); upstairsJump(t);
    const sh = shake(t, 0.03);
    cam([lerp(0.6, 0.2, u) + sh[0], 3.0 + sh[1], lerp(9.0, 10.4, u)], [0, 3.0, -0.6], 42);
  } },
  { t0: 3.75, t1: 6.3, set: 1, ch: [N, Wm], f: (t, u) => { // polite woman asks neighbor
    const lt = t - 3.75; door2.rotation.y = -key(lt, [[0.7, 0], [1.1, 1.3]]);
    N.place(30 + key(lt, [[0.8, 0], [1.3, 0]]), 0.95 * 1.06, key(lt, [[0.7, -2.2], [1.4, -1.25]]), 0);
    N.pose({ ...(lt < 1.4 && lt > 0.7 ? walk(lt * 1.5, 0.6) : {}), lsz: 0.1, rsz: 0.1, le: 0.3, re: 0.3 }); N.face({ brow: 0.2, raise: 0.5 });
    const knock = knocks.some(k => t > k - 0.08 && t < k + 0.05);
    Wm.place(30.15, 0.95 * 0.95, 0.15, PI);
    if (lt < 0.7) Wm.pose({ rsx: -1.4, re: 1.0 + (knock ? 0.35 : 0), hy: 0 });
    else Wm.pose({ rsx: -0.7 - 0.25 * Math.sin(lt * 5), re: 1.3, lsx: -0.6 - 0.25 * Math.sin(lt * 5 + 1), le: 1.3, rsz: 0.2, lsz: 0.2, hz: 0.12 * Math.sin(lt * 2), hx: -0.08 });
    Wm.face({ brow: -0.5, raise: 1 });
    cam([lerp(33.2, 32.9, u), 1.55, lerp(2.2, 1.9, u)], [29.95, 1.35, -0.5], 42);
  } },
  { t0: 6.3, t1: 8.35, set: 0, ch: [P, N], gray: true, f: (t, u) => { // gray close-up
    bedYou(t); upstairsJump(t); updDust(t); dust.visible = true;
    const sh = shake(t, 0.02);
    cam([-0.28 + sh[0], 1.45 + sh[1], -1.65], [0, 0.76, -2.03], 30 - 4 * u);
    P.face({ brow: -0.8, raise: 0.6, wide: 1.15, gy: 1, gx: -0.4, blink: lastImp(t) < 0.12 ? 0.9 : 0 });
  } },
  { t0: 8.35, t1: 10.3, set: 0, ch: [P, N], gray: true, f: (t, u) => { // gray side wide
    bedYou(t, 0.15); upstairsJump(t); updDust(t); dust.visible = true;
    const sh = shake(t, 0.02);
    cam([1.7 + sh[0], 1.35 + sh[1], lerp(1.2, 0.9, u)], [-0.1, 0.75, -1.7], 40);
    P.face({ brow: -0.8, raise: 0.6, wide: 1.1, gy: 1 });
  } },
  { t0: 10.3, t1: 11.9, set: 0, ch: [P, N], gray: true, f: (t, u) => { // push-in "per mesi"
    bedYou(t, 0.2); upstairsJump(t); updDust(t); dust.visible = true;
    const sh = shake(t, 0.012);
    cam([0.03 + sh[0], lerp(1.7, 1.25, u) + sh[1], -1.78], [0, 0.76, -2.03], 30);
    P.face({ brow: -0.6, raise: 0.4, wide: 1.2, gy: 0.2 });
  } },
  { t0: 11.9, t1: 15.1, set: 1, ch: [P, L], f: (t, u) => { // landlord collects rent, smug
    const lt = t - 11.9; door2.rotation.y = -0.4;
    L.place(30.35, 0.95, -0.2, -0.15); P.place(29.6, 0.95, 0.9, PI - 0.4);
    const take = ss(0.5, 1.2, lt);
    P.pose({ rsx: -1.2 * (1 - take * 0.6), re: 0.3, hx: 0.15 }); P.face({ brow: -0.4 });
    L.pose({ lsx: -1.1, le: 0.9 + 0.15 * Math.sin(lt * 9) * ss(1.3, 1.6, lt), rsx: -1.0 * ss(0.3, 0.8, lt), re: 0.9, rsy: -0.3, hx: -0.05, hy: -0.15 + 0.1 * Math.sin(lt * 1.5), sx: -0.06 });
    L.face({ brow: 0.25, open: 0.4 + 0.3 * Math.abs(Math.sin(lt * 6)), gy: -0.4 });
    envelope.visible = true; (lt < 1.0 ? P.armR.hand : L.armR.hand).add(envelope); L.armL.hand.add(cash); cash.visible = lt > 1.3;
    cam([lerp(29.35, 29.3, u), 1.7, lerp(2.4, 2.1, u)], [30.35, 1.55, -0.2], 38);
  } },
  { t0: 15.1, t1: 17.1, set: 2, ch: [P, L], f: (t, u) => { // street: follow landlord
    const lt = t - 15.1;
    const lx = key(lt, [[0, 0.2], [2.0, 3.0]]), lz = key(lt, [[0, -0.6], [2.0, 1.2]]);
    L.place(60 + lx, 1.1, lz, Math.atan2(2.8, 1.8)); L.pose(walk(lt * 1.6)); L.face({ brow: 0.2 });
    P.place(60 - 2.6, 1.1, key(lt, [[0.6, 0.1], [1.6, 0.55]]), PI / 2 + 0.25); P.pose({ sx: 0.25, sz: -0.2, rsx: -0.4, re: 1.2, lsx: -0.9, le: 1.2 }); P.face({ brow: 1, gx: 0.6 });
    cam([60 - 4.4, 1.75, 1.9], [60 + 0.6, 1.2, 0.5], 46);
  } },
  { t0: 17.1, t1: 18.55, set: 2, ch: [P], f: (t, u) => { // clinging under moving car
    const lt = t - 17.1; const speed = 9;
    dashes.position.x = -((lt * speed) % 3); poles.position.x = -((lt * speed) % 9);
    car3b.wheels.forEach(w => w.rotation.y = lt * speed / 0.36);
    car3b.position.y = 0.02 * Math.sin(lt * 23);
    P.place(90.1, 0.21 + 0.015 * Math.sin(lt * 31), 4.2, -PI / 2, -PI / 2, 0);
    P.pose({ lsx: -PI / 2, rsx: -PI / 2, lsz: 0, rsz: 0, le: 0.3, re: 0.3, lh: -0.35, rh: -0.35, lk: 0.5, rk: 0.5, hx: 0.25 });
    P.face({ brow: 1, wide: 1.15, open: 0.3 });
    cam([89.2, 0.45, 8.2], [90.3, 0.38, 4.2], 34);
  } },
  { t0: 18.55, t1: 20.25, set: 3, ch: [P, L], f: (t, u) => { // landlord's house door
    const lt = t - 18.55; doorGlow.visible = true; door4.rotation.y = -key(lt, [[0.3, 0], [0.7, 1.4], [1.45, 1.4], [1.7, 0]]);
    const lz = key(lt, [[0, 5.0], [1.2, 2.4], [1.6, 1.8]]);
    L.place(100 + 1.55, 1.0, lz, PI); L.pose(walk(lt * 1.6)); L.root.visible = lt < 1.5;
    P.place(100 + 1.4, 0.2, 7.6 + key(lt, [[0.5, 0], [1.6, -1.2]]), PI, PI / 2 - 0.25, 0);
    P.pose({ lsx: -2.6, rsx: -2.6, le: 0.4, re: 0.4, hx: -0.5 }); P.face({ brow: 1 });
    cam([100 + 4.8, 0.7, 10.0], [100 + 1.4, 1.1, 3.4], 36);
  } },
  { t0: 20.25, t1: 21.1, set: 3, ch: [P, L], f: (t, u) => { // climbing the wall, landlord asleep inside
    facade.visible = true; fwin.visible = true; sleepL(t);
    const lt = t - 20.25; const cl = Math.sin(lt * 7);
    P.place(100 - 0.25, 3.0 + lt * 0.35, 2.95, PI);
    P.pose({ lsx: -2.6 + 0.3 * cl, rsx: -2.6 - 0.3 * cl, lsz: 0.4, rsz: 0.4, le: 0.3, re: 0.3, lh: -0.4 - 0.3 * cl, rh: -0.4 + 0.3 * cl, lhz: 0.5, rhz: 0.5, lk: 0.8, rk: 0.8, hy: 0.7 });
    cam([100 + 1.6, 2.3, 8.6], [100 - 0.9, 2.6, 2.5], 40);
  } },
  { t0: 21.1, t1: 22.55, set: 3, ch: [P, L], f: (t, u) => { // inside the empty room above
    facade.visible = false; fwin.visible = false; sleepL(t);
    const lt = t - 21.1;
    P.place(100 + key(lt, [[0, 1.4], [1.45, -1.4]]), 3.2 + 0.95 + 0.03 * Math.abs(Math.sin(lt * 5)), -0.6, -PI / 2);
    const w = walk(lt * 1.1, 0.7); P.pose({ ...w, sx: 0.3, lsx: -0.9, rsx: -0.9, le: 1.6, re: 1.6, lsz: 0.4, rsz: 0.4 }); P.face({ brow: 1, gy: -0.7 });
    cam([100 - 0.5, 3.3, 10.8], [100 - 0.6, 3.1, -0.5], 36);
  } },
  { t0: 22.55, t1: 23.65, set: 3, ch: [P, L], f: (t, u) => { // putting on boots
    facade.visible = false; sleepL(t); P.boots(true);
    const lt = t - 22.55; const tug = Math.sin(lt * 14) * 0.08;
    P.place(100 - 1.7, 3.2 + 0.53, -0.4, 0.3);
    P.pose({ sx: 0.7, lh: -1.5, lk: 1.9, rh: 0.1, rk: 1.6, lsx: -0.9 + tug, rsx: -0.7 - tug, le: 0.9, re: 1.1, hx: 0.3 });
    P.face({ brow: 1.1, gy: -1 });
    cam([100 - 1.0, 3.55, 1.1], [100 - 1.7, 3.45, -0.3], 46);
  } },
  { t0: 23.65, t1: 25.4, set: 3, ch: [P, L], f: (t, u) => { // jumping, landlord jolts
    facade.visible = false; P.boots(true);
    jump(P, t, 23.75, 0.5, 3.2 + 0.95, 100 - 1.7, -0.6, 0.2, 0.5); P.face({ brow: 1.2, open: 0.5, gy: -0.6 });
    sleepL(t, true);
    const sh = shake(t, 0.03);
    cam([100 - 1.2 + sh[0], 3.0 + sh[1], lerp(8.6, 7.4, u)], [100 - 1.6, 2.9, -0.6], 40);
  } },
  { t0: 25.4, t1: 26.65, set: 3, ch: [P, L], f: (t, u) => { // landlord horrified close-up
    facade.visible = false; P.boots(true); jump(P, t, 23.75, 0.5, 3.2 + 0.95, 100 - 1.7, -0.6, 0.2, 0.5);
    const j = Math.exp(-lastImp(t) * 10);
    L.place(100 - 1.7, 0.6 + 0.05 * j, -1.45, 0, 0, 0);
    L.pose({ sx: -0.15, lh: -1.5, rh: -1.5, lsx: -2.4, rsx: -2.4, lsz: 0.5, rsz: 0.5, le: 2.1, re: 2.1, hx: -0.15 });
    L.face({ brow: -1, raise: 1.2, wide: 1.3, open: 1, gy: 1 });
    const sh = shake(t, 0.03);
    cam([100 - 1.3 + sh[0], 1.55 + sh[1], 0.75], [100 - 1.7, 1.3, -1.45], 36 - 4 * u);
  } },
  { t0: 26.65, t1: 28.2, set: 3, ch: [P, L], f: (t, u) => { // final wide
    facade.visible = false; P.boots(true); jump(P, t, 23.75, 0.5, 3.2 + 0.95, 100 - 1.7, -0.6, 0.2, 0.5); P.face({ brow: 1.2, open: 0.5 });
    sleepL(t, true);
    const sh = shake(t, 0.02);
    cam([100 + 0.3 + sh[0], lerp(3.2, 3.6, u) + sh[1], lerp(11, 13, u)], [100 - 0.6, 3.1, -0.6], 38);
    fade = ss(27.5, 28.1, t);
  } },
];
function cam(p, l, fov) { camera.position.set(...p); camera.lookAt(...l); camera.fov = fov; camera.updateProjectionMatrix(); }
function bedYou(t, cover = 0) {
  P.place(0, 0.66, -1.25 - 1.1 + 1.1, 0, -PI / 2, 0); P.root.position.z = -1.3;
  P.pose({ ...lyingPose, hx: -0.12 + Math.exp(-lastImp(t) * 12) * 0.04 });
  blanket1.position.z = 0.33 - cover; blanket1.scale.z = 1 + cover * 1.2;
  pend1.rotation.z = 0.12 * Math.sin(t * 4.2); pend1.rotation.x = 0.08 * Math.sin(t * 3.1);
}
function upstairsJump(t) { jump(N, t, 0.15, 0.62, 3.2 + 0.95 * 1.06, 0.4, -0.6, 0.3, 0.5); N.face({ brow: 0, open: 0.6 }); }
function sleepL(t, jolt = false) {
  const j = jolt ? Math.exp(-lastImp(t) * 10) : 0;
  L.place(100 - 1.7, 0.66 + 0.06 * j, -1.35, 0, -PI / 2, 0);
  L.pose({ ...lyingPose, hx: -0.12 });
  L.face(jolt ? { brow: -1, raise: 1, wide: 1.3, open: 0.7 + 0.3 * j, gy: 1 } : { blink: 1, open: 0.15 });
  pend4.rotation.z = jolt ? 0.15 * Math.sin(t * 4.5) : 0;
}

// ---------- composite (captions, grade) ----------
const out = document.createElement('canvas'); out.width = W; out.height = H; document.body.appendChild(out);
const ctx = out.getContext('2d');
let WORDS = [];
window.setWords = (w) => { WORDS = w; };
function captionAt(t) {
  let cur = null;
  for (let i = 0; i < WORDS.length; i++) { const [w, s] = WORDS[i]; const nx = WORDS[i + 1]; const e = nx ? Math.min(nx[1], WORDS[i][2] + 0.7) : WORDS[i][2] + 0.6; if (t >= s && t < e) cur = w; }
  return cur;
}
window.renderFrame = (t) => {
  const sh = shots.find(s => t >= s.t0 && t < s.t1) || shots[shots.length - 1];
  sets.forEach((s, i) => s.visible = i === sh.set);
  chars.forEach(c => { c.root.visible = sh.ch.includes(c); c.boots(false); c.face(); });
  envelope.visible = false; cash.visible = false; dust.visible = false; facade.visible = true; fwin.visible = true; doorGlow.visible = false;
  door4.rotation.y = 0; fade = 0;
  if (sh.set === 2) { dashes.position.x = 0; poles.position.x = 0; }
  sh.f(t, (t - sh.t0) / (sh.t1 - sh.t0));
  scene.background = new THREE.Color(sh.set === 2 || sh.set === 3 ? '#0b1020' : '#07090f');
  renderer.render(scene, camera);
  ctx.filter = sh.gray ? 'grayscale(1) contrast(1.08) brightness(1.18)' : 'none';
  ctx.drawImage(renderer.domElement, 0, 0); ctx.filter = 'none';
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, W, H); }
  const w = captionAt(t);
  if (w) {
    ctx.font = '800 54px Inter, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 12; ctx.strokeText(w, W / 2, H * 0.775); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff'; ctx.fillText(w, W / 2, H * 0.775);
  }
  return out.toDataURL('image/jpeg', 0.92);
};
window.READY = true;
