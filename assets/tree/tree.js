/* The tree: Origins' loading screen and Home picture, in 3D (three.js, same foundation as the
   WorkCrew shield: procedural geometry, a studio light, one canvas moved between two places).

   It is the teaching tree from the last worksheet page. The trunk and the four main limbs follow the
   hand-drawn ones (Young Earth low on the left; Gap, Day-age and Theistic evolution off the "old Earth"
   trunk). Everything finer is grown by space colonisation: points are scattered through the crown and
   the branches reach for them. Each limb carries its own leaf colour.

   Growth happens on the graphics card. Every bark vertex knows its offset from the middle of its
   branch and its birth time; before that time the branch has no width, after it the branch thickens.
   Every leaf knows its own birth time and unfolds from its stem.

     createTree({ still, night }) → { canvas, play(el, onWhole), rest(el), finish(), night(on),
                                      points(), onframe, dispose() }                                  */
import * as THREE from './three.module.min.js';

const V3 = THREE.Vector3;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
function rand(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; }; }
// Smooth 3D value noise, -1..1
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z);
  const l = (a, b, t) => a + (b - a) * t;
  return 2 * l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
    l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) - 1;
}
const fbm = (x, y, z) => noise(x, y, z) * 0.6 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.12;

/* ── Earth ── */
const R0 = 1.62, DEEP = 1.18;                                                  // the block of ground: radius and depth
const lay = (x, z) => { const r = Math.hypot(x, z); return 0.13 * Math.exp(-r * r / 0.42) + 0.045 * fbm(x * 1.7 + 4, 0.3, z * 1.7) - 0.07 * Math.pow(r / R0, 4); };
// The layers, top to bottom: [depth where it ends, colour]
const STRATA = [[0.05, '#33261a'], [0.17, '#46311f'], [0.3, '#6f4a2e'], [0.35, '#8a6038'], [0.47, '#7a4c30'], [0.52, '#b8965c'], [0.63, '#a88149'], [0.67, '#8b5236'], [0.79, '#74432e'], [0.82, '#c6b08a'], [0.9, '#b19a72'], [0.95, '#6d736a'], [1.06, '#555c56'], [1.09, '#4a4239'], [1.5, '#332d28']];
function strataRamp() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 4; c.height = 512; let y = 0;
  STRATA.forEach(([d, col]) => { const e = Math.round(d / 1.5 * 512); g.fillStyle = col; g.fillRect(0, y, 4, e - y + 1); y = e; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
// The soil is worked out per pixel, so its grain, grit and seams stay crisp at any size.
function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uRamp = { value: strataRamp() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDepth; varying float vDepth; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepth = aDepth; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uRamp; varying float vDepth; varying vec3 vP;
      float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float soilH(vec3 p) { return vn(p * vec3(9.0, 13.0, 9.0)) * 0.5 + vn(p * 24.0) * 0.3 + vn(p * 58.0) * 0.2; }`)
    .replace('#include <color_fragment>', `
      float side = smoothstep(0.012, 0.05, vDepth + (vn(vP * 26.0) - 0.5) * 0.05);
      float warp = (vn(vP * vec3(2.4, 1.0, 2.4) + 3.0) - 0.5) * 0.13 + (vn(vP * 9.0) - 0.5) * 0.035;
      float dd = clamp(vDepth + warp * smoothstep(0.0, 0.2, vDepth), 0.0, 1.45);
      vec3 rock = texture2D(uRamp, vec2(0.5, 1.0 - dd / 1.5)).rgb;
      float grain = vn(vP * 70.0), lam = vn(vec3(vP.x * 2.0, dd * 62.0, vP.z * 2.0));
      rock *= 0.8 + 0.26 * grain + 0.2 * (lam - 0.5) + 0.16 * (vn(vP * 14.0) - 0.5);
      rock = mix(rock, rock * 1.5 + 0.04, smoothstep(0.86, 0.93, vn(vP * 42.0 + 9.0)) * 0.7);
      rock *= mix(0.5, 1.0, smoothstep(0.0, 0.16, vDepth));
      vec3 sod = vColor.rgb * (0.72 + 0.5 * vn(vP * vec3(44.0, 9.0, 44.0))) * (0.8 + 0.4 * vn(vP * 13.0));
      diffuseColor.rgb = mix(sod, rock, side);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float hh = soilH(vP) * mix(0.012, 0.03, side); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(det) * normal - gr); }`);
  };
  return m;
}
function buildGround(r) {
  const g = new THREE.Group(), seg = 144, top = 14, side = 44, pos = [], col = [], dep = [], idx = [], c = new THREE.Color(), moss = new THREE.Color('#66753f'), moss2 = new THREE.Color('#969152'), umber = new THREE.Color('#4b3522');
  const rim = (a) => R0 * (1 + 0.055 * fbm(Math.cos(a) * 1.6 + 9, 0, Math.sin(a) * 1.6));
  for (let i = 0; i <= top + side; i++) for (let j = 0; j <= seg; j++) {
    const a = (j % seg) / seg * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
    let x, y, z;
    if (i <= top) {
      const q = rim(a) * Math.pow(i / top, 0.8); x = cs * q; z = sn * q; y = lay(x, z);
      const m = clamp(0.62 + fbm(x * 2.3, 5, z * 2.3) * 1.1 - Math.exp(-q * q / 0.12) * 0.8);
      c.copy(umber).lerp(moss, m).lerp(moss2, clamp(fbm(x * 3 + 7, 2, z * 3) * 1.2)).multiplyScalar(0.86 + 0.2 * noise(x * 9, 1, z * 9));
    } else {
      const k = (i - top) / side, y0 = lay(cs * rim(a), sn * rim(a)), d = k * DEEP;
      const taper = Math.pow(1 - Math.pow(k, 2.6), 0.62), rough = 1 + (0.085 * fbm(cs * 2.6, d * 3.4, sn * 2.6) + 0.04 * noise(cs * 9, d * 11, sn * 9)) * Math.min(1, k * 7);
      const ledge = 1 + 0.02 * (noise(cs * 1.2, d * 19, sn * 1.2)) * Math.min(1, k * 8), q = rim(a) * taper * rough * ledge;
      x = cs * q; z = sn * q; y = y0 - d - (1 - taper) * 0.12;
      c.copy(moss);
    }
    pos.push(x, y, z); col.push(c.r, c.g, c.b); dep.push(i <= top ? 0 : (i - top) / side * DEEP);
  }
  const w = seg + 1;
  for (let i = 0; i < top + side; i++) for (let j = 0; j < seg; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1)); geo.setIndex(idx); geo.computeVertexNormals();
  seam(geo, w, top + side + 1);
  const m = new THREE.Mesh(geo, groundMaterial()); m.receiveShadow = true; m.castShadow = true; g.add(m);

  // Stones: some lie on the grass, most are set into the cut face.
  const greys = ['#8a8474', '#6e6a5f', '#a59a80', '#7b6a55', '#59605a'];
  const stone = (s, x, y, z, k) => {
    const q = new THREE.IcosahedronGeometry(s, 2), p = q.attributes.position, v = new V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + 0.22 * noise(v.x / s * 1.3 + k * 7, v.y / s * 1.3, v.z / s * 1.3)); p.setXYZ(i, v.x, v.y * 0.68, v.z); }
    q.computeVertexNormals();
    const e = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: greys[k % greys.length], roughness: 0.9 })); e.position.set(x, y, z); e.rotation.set(r() * 0.5, r() * 6, r() * 0.5); e.castShadow = e.receiveShadow = true; g.add(e);
  };
  [[0.115, 0.92, 0.72], [0.07, 1.08, 0.62], [0.085, -1.02, 0.62], [0.05, -0.88, 0.76], [0.1, -0.6, -1.0], [0.06, 0.45, 1.2]].forEach(([s, x, z], k) => stone(s, x, lay(x, z) + s * 0.25, z, k));
  for (let k = 0; k < 26; k++) { const a = r() * Math.PI * 2, d = 0.2 + r() * 0.72, t = Math.pow(1 - Math.pow(d / DEEP, 2.6), 0.62), q = rim(a) * t * 0.985; stone(0.022 + r() * r() * 0.075, Math.cos(a) * q, lay(Math.cos(a) * R0, Math.sin(a) * R0) - d, Math.sin(a) * q, k); }
  return g;
}
// The first and last column of a rolled-up sheet are the same edge: give them the same normal.
function seam(geo, w, rows) {
  const n = geo.attributes.normal, a = new V3(), b = new V3();
  for (let i = 0; i < rows; i++) { const p = i * w, q = p + w - 1; a.fromBufferAttribute(n, p).add(b.fromBufferAttribute(n, q)).normalize(); n.setXYZ(p, a.x, a.y, a.z); n.setXYZ(q, a.x, a.y, a.z); }
}

/* ── The branches ── */
const LIMBS = {                                                                  // the teaching tree's own lines
  trunk: [[0, 0.1, 0], [0.05, 0.36, 0.01], [0.03, 0.68, 0.03], [-0.03, 0.98, 0.02]],
  young: [[-0.03, 0.98, 0.02], [-0.28, 1.26, 0.1], [-0.68, 1.5, 0.16], [-1.08, 1.8, 0.14], [-1.42, 2.02, 0.06]],
  old: [[-0.03, 0.98, 0.02], [0.05, 1.24, 0.0], [0.13, 1.52, -0.02]],
  gap: [[0.13, 1.52, -0.02], [0.02, 1.9, -0.08], [-0.22, 2.3, -0.12], [-0.52, 2.68, -0.1], [-0.74, 3.02, -0.04]],
  dayage: [[0.13, 1.52, -0.02], [0.24, 1.96, 0.06], [0.28, 2.42, 0.1], [0.38, 2.88, 0.06], [0.44, 3.26, 0.0]],
  theistic: [[0.13, 1.52, -0.02], [0.42, 1.74, 0.02], [0.8, 1.94, 0.1], [1.18, 2.2, 0.12], [1.5, 2.44, 0.06]]
};
const OWN = { young: 1, gap: 2, dayage: 3, theistic: 4 };
// Overlapping rounded masses, like the scalloped outline on the worksheet: x, y, z, rx, ry, rz
const CROWN = [[-1.38, 2.12, 0.05, 0.74, 0.56, 0.72], [-1.02, 2.62, -0.05, 0.66, 0.56, 0.7], [-0.72, 3.16, 0.0, 0.7, 0.58, 0.72], [-0.12, 3.52, -0.05, 0.66, 0.5, 0.7], [0.48, 3.56, 0.0, 0.74, 0.56, 0.74], [1.04, 3.08, 0.0, 0.7, 0.6, 0.72], [1.5, 2.6, 0.05, 0.72, 0.58, 0.7], [1.22, 2.18, 0.1, 0.62, 0.42, 0.62], [-0.1, 2.72, 0.42, 0.7, 0.5, 0.5], [0.42, 2.7, -0.45, 0.8, 0.6, 0.5], [-0.62, 1.98, 0.36, 0.5, 0.36, 0.42], [0.62, 2.36, 0.46, 0.5, 0.4, 0.42]];

function growTree(r) {
  const nodes = [], add = (p, parent, own, kind = 0) => { const n = { p, parent, kids: [], own, kind, d: parent ? parent.d + p.distanceTo(parent.p) : 0, r: 0 }; if (parent) parent.kids.push(n); nodes.push(n); return n; };
  const step = 0.085, ends = {};
  const run = (name, from, own) => { const c = new THREE.CatmullRomCurve3(LIMBS[name].map((q) => new V3(...q))), n = Math.round(c.getLength() / step); let at = from; for (let i = from ? 1 : 0; i <= n; i++) at = add(c.getPointAt(i / n), at, own, 1); ends[name] = at; return at; };
  const base = run('trunk', null, 0), fork = run('old', base, 0);
  run('young', base, 1); run('gap', fork, 2); run('dayage', fork, 3); run('theistic', fork, 4);
  // points to reach for
  const pts = [];
  CROWN.forEach(([x, y, z, a, b, c]) => { const n = Math.round(290 * Math.cbrt(a * b * c) ** 2 * 1.5); for (let i = 0; i < n; i++) { const u = r() * 2 - 1, th = r() * 6.2832, s = Math.sqrt(1 - u * u), q = Math.pow(r(), 0.42); pts.push({ p: new V3(x + a * q * s * Math.cos(th), y + b * q * u, z + c * q * s * Math.sin(th)), n: null, d: 1e9 }); } });
  const reach = 1.0, kill = 0.17, dir = new Map(), v = new V3();
  let fresh = nodes.slice();
  for (let it = 0; it < 90 && pts.length; it++) {
    for (const a of pts) for (const n of fresh) { if (n.kind === 1 && n.own === 0 && n.p.y < 1.3) continue; const d = a.p.distanceTo(n.p); if (d < a.d) { a.d = d; a.n = n; } }
    for (let i = pts.length - 1; i >= 0; i--) if (pts[i].d < kill) pts.splice(i, 1);
    dir.clear();
    for (const a of pts) if (a.d < reach && a.n) { v.copy(a.p).sub(a.n.p).normalize(); const q = dir.get(a.n); if (q) q.add(v); else dir.set(a.n, v.clone()); }
    fresh = [];
    for (const [n, q] of dir) {
      if (n.kids.length >= 3) { for (const a of pts) if (a.n === n) { a.d = 1e9; a.n = null; } continue; }
      q.normalize(); if (n.parent) q.addScaledVector(v.copy(n.p).sub(n.parent.p).normalize(), 0.55);
      q.y += 0.1; q.x += (r() - 0.5) * 0.35; q.y += (r() - 0.5) * 0.35; q.z += (r() - 0.5) * 0.35; q.normalize();
      const p = n.p.clone().addScaledVector(q, step);
      if (n.kids.some((k) => k.p.distanceTo(p) < step * 0.45)) { for (const a of pts) if (a.n === n && r() < 0.5) { a.d = 1e9; a.n = null; } continue; }
      fresh.push(add(p, n, n.own));
    }
    if (!fresh.length) break;
  }
  // smooth the kinks, then give every branch its thickness from what it carries
  for (let k = 0; k < 2; k++) nodes.forEach((n) => { if (n.kind || !n.parent || !n.kids.length) return; n.p.lerp(v.copy(n.parent.p).add(n.kids[0].p).multiplyScalar(0.5), 0.45); });
  const tip = 0.0062;
  for (let i = nodes.length - 1; i >= 0; i--) { const n = nodes[i]; n.r = n.kids.length ? Math.pow(n.kids.reduce((s, k) => s + Math.pow(k.r, 2.1), 0), 1 / 2.1) : tip; n.kids.sort((a, b) => b.r - a.r); }
  const pw = Math.log(0.185 / tip) / Math.log(nodes[0].r / tip);
  let far = 0; nodes.forEach((n) => { n.r = tip * Math.pow(n.r / tip, pw); n.d = n.parent ? n.parent.d + n.p.distanceTo(n.parent.p) : 0; far = Math.max(far, n.d); });
  nodes.forEach((n) => { n.b = 0.07 + 0.6 * Math.pow(n.d / far, 0.8); });
  const chains = [], walk = (n, from) => { const c = from ? [{ p: from.p, r: Math.min(n.r * 1.35, from.r * 0.92), b: from.b }] : []; let q = n; while (q) { c.push(q); for (let i = 1; i < q.kids.length; i++) walk(q.kids[i], q); q = q.kids[0]; } if (c.length > 1) chains.push(c); };
  walk(nodes[0], null);
  // no sudden steps in thickness where a limb leaves: spread each change along the branch
  chains.forEach((c) => { for (let k = 0; k < 14; k++) for (let i = 1; i < c.length - 1; i++) c[i].r = (c[i - 1].r + c[i].r * 2 + c[i + 1].r) / 4; });
  for (let k = 0; k < 10; k++) for (let i = 2; i < chains[0].length - 1; i++) if (chains[0][i].kind) chains[0][i].p.lerp(v.copy(chains[0][i - 1].p).add(chains[0][i + 1].p).multiplyScalar(0.5), 0.5);
  chains[0].forEach((n) => { n.r *= 1 + 0.85 * Math.exp(-Math.max(0, n.p.y - 0.08) / 0.13); });
  return { nodes, chains, ends };
}

// Roots: out over the ground, then down; and the ones that show again below the block.
function growRoots(r) {
  const chains = [], put = (pts, r0, r1, b0, b1) => { const c = new THREE.CatmullRomCurve3(pts), n = Math.max(6, Math.round(c.getLength() / 0.07)); chains.push(Array.from({ length: n + 1 }, (_, i) => ({ p: c.getPointAt(i / n), r: mix(r0, r1, Math.pow(i / n, 0.75)), b: mix(b0, b1, i / n) }))); };
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * 6.2832 + (r() - 0.5) * 0.4, len = 0.5 + r() * 0.72, bend = (r() - 0.5) * 1.5, pts = [new V3(Math.cos(a) * 0.03, 0.36 + r() * 0.1, Math.sin(a) * 0.03)];
    for (let i = 1; i <= 6; i++) { const t = i / 6, q = 0.1 + len * t, th = a + bend * t * t, x = Math.cos(th) * q, z = Math.sin(th) * q; pts.push(new V3(x, lay(x, z) + mix(0.075, -0.07, Math.pow(t, 1.3)) + 0.018 * Math.sin(t * 9 + k), z)); }
    put(pts, 0.075 + r() * 0.035, 0.01, 0.3, 0.52);
  }
  // the ones below wander, thin out and fork
  const hang = (p0, th, L, r0, b0, lvl) => {
    const pts = [p0.clone()], q = p0.clone(), n = 8; let dx = Math.cos(th) * 0.5, dz = Math.sin(th) * 0.5;
    for (let i = 1; i <= n; i++) { dx += (r() - 0.5) * 0.75; dz += (r() - 0.5) * 0.75; const l = Math.hypot(dx, dz) || 1, m = Math.min(1, 0.85 / l); q.add(new V3(dx * m * L / n, -L / n * (0.55 + 0.6 * i / n), dz * m * L / n)); pts.push(q.clone()); }
    put(pts, r0, 0.0028, b0, b0 + 0.2);
    if (lvl) for (let k = 0; k < 2 + (r() < 0.5); k++) { const i = 3 + Math.floor(r() * 4); hang(pts[i], r() * 6.28, L * (0.35 + r() * 0.3), r0 * 0.42, b0 + 0.2 * i / n, lvl - 1); }
  };
  for (let k = 0; k < 13; k++) { const a = k * 2.4, q = 0.18 + 0.78 * Math.sqrt((k + 0.5) / 13), y = -DEEP * Math.pow(1 - Math.pow(q / 1.5, 3), 0.5); hang(new V3(Math.cos(a) * q * 0.9, y + 0.12, Math.sin(a) * q * 0.9), a, 0.42 + r() * 0.5 * (1.15 - q * 0.5), 0.017 + r() * 0.017, r() * 0.08, 2); }
  // a few run down the cut face, half in the soil
  for (let k = 0; k < 11; k++) {
    let a = k / 11 * 6.2832 + r() * 0.4; const pts = [], y0 = -0.03, y1 = -0.45 - r() * 0.6;
    for (let i = 0; i <= 8; i++) { const t = i / 8, d = -mix(y0, y1, t), tp = Math.pow(1 - Math.pow(d / DEEP, 2.6), 0.62); a += (r() - 0.5) * 0.13; const q = R0 * (1 + 0.055 * fbm(Math.cos(a) * 1.6 + 9, 0, Math.sin(a) * 1.6)) * tp * (1.0 + 0.012 * Math.sin(i * 2.1)); pts.push(new V3(Math.cos(a) * q, lay(Math.cos(a) * R0, Math.sin(a) * R0) - d, Math.sin(a) * q)); }
    put(pts, 0.024 + r() * 0.02, 0.004, 0.1, 0.4);
  }
  return chains;
}

// One skin over all the chains.
function skin(chains) {
  const pos = [], off = [], birth = [], uv = [], col = [], idx = [], P = new V3(), T = new V3(), N = new V3(), B = new V3(), O = new V3(), c = new THREE.Color(), rings = [];
  const deep = new THREE.Color('#4a3524'), mid = new THREE.Color('#7a5a3d'), young = new THREE.Color('#8e7148'), lichen = new THREE.Color('#8d9070');
  for (const ch of chains) {
    const R = ch[0].r, seg = R > 0.09 ? 30 : R > 0.04 ? 14 : R > 0.018 ? 8 : 5; let v = 0;
    N.set(0, 0, 1);
    for (let i = 0; i < ch.length; i++) {
      const n = ch[i], a = ch[Math.max(0, i - 1)].p, b = ch[Math.min(ch.length - 1, i + 1)].p;
      T.copy(b).sub(a).normalize(); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-4) N.set(1, 0, 0).addScaledVector(T, -T.x); N.normalize(); B.crossVectors(T, N);
      if (i) v += n.p.distanceTo(ch[i - 1].p);
      const thick = smooth((n.r - 0.02) / 0.09), end = i === ch.length - 1 ? 0.35 : 1;
      rings.push([pos.length / 3, seg + 1]);
      for (let j = 0; j <= seg; j++) {
        const th = (j % seg) / seg * 6.2832, cs = Math.cos(th), sn = Math.sin(th);
        O.set(0, 0, 0).addScaledVector(N, cs).addScaledVector(B, sn);
        const ridge = 1 + thick * (0.17 * noise(cs * 2.1 + 3 + v * 0.8, v * 1.1, sn * 2.1) + 0.1 * noise(cs * 5 + 1 + v * 1.2, v * 1.6, sn * 5)), rr = n.r * ridge * end;
        P.copy(n.p).addScaledVector(O, rr); pos.push(P.x, P.y, P.z); off.push(O.x * rr, O.y * rr, O.z * rr); birth.push(n.b, mix(0.1, 0.52, smooth(n.r / 0.17)));
        uv.push(j / seg * Math.max(1, Math.round(n.r * 26)), v * 1.5);
        c.copy(young).lerp(mid, smooth(n.r / 0.03)).lerp(deep, thick * 0.55).lerp(lichen, thick * clamp(noise(P.x * 5, P.y * 3, P.z * 5) * 1.1 - 0.25)).multiplyScalar(0.9 + 0.22 * noise(cs * 5, v * 6, sn * 5));
        c.multiplyScalar(mix(0.74, 1, smooth((P.y + 0.05) / 0.4)));                // darker where it meets the ground
        col.push(c.r, c.g, c.b);
      }
      if (i) { const w = seg + 1, q = pos.length / 3 - w * 2; for (let j = 0; j < seg; j++) idx.push(q + j, q + j + 1, q + w + j, q + w + j, q + j + 1, q + w + j + 1); }
    }
  }
  const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
  g.setAttribute('position', new F(pos, 3)); g.setAttribute('aOff', new F(off, 3)); g.setAttribute('aBirth', new F(birth, 2)); g.setAttribute('uv', new F(uv, 2)); g.setAttribute('color', new F(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal, a = new V3(), b = new V3();
  rings.forEach(([s, w]) => { a.fromBufferAttribute(n, s).add(b.fromBufferAttribute(n, s + w - 1)).normalize(); n.setXYZ(s, a.x, a.y, a.z); n.setXYZ(s + w - 1, a.x, a.y, a.z); });
  return g;
}
function barkMaps() {
  const make = (draw, srgb) => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; draw(c.getContext('2d'), 256, 512); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const cracks = (g, W, H, ink, n, seed) => { const r = rand(seed); for (let k = 0; k < n; k++) { const x = r() * W, y = r() * H, L = 40 + r() * 150, w = 1 + r() * 4.5; g.strokeStyle = ink(r()); g.lineWidth = w; g.lineCap = 'round'; for (const dx of [0, W, -W]) for (const dy of [0, H, -H]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.bezierCurveTo(x + dx + (hash(k, 1, 1) - 0.5) * 26, y + dy + L * 0.3, x + dx + (hash(k, 2, 1) - 0.5) * 26, y + dy + L * 0.7, x + dx + (hash(k, 3, 1) - 0.5) * 18, y + dy + L); g.stroke(); } } };
  return {
    map: make((g, W, H) => { g.fillStyle = '#e9e2d8'; g.fillRect(0, 0, W, H); cracks(g, W, H, (q) => `rgba(60,40,26,${0.1 + q * 0.28})`, 120, 5); cracks(g, W, H, (q) => `rgba(255,250,238,${0.08 + q * 0.16})`, 70, 9); }, true),
    bump: make((g, W, H) => { g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, W, H); cracks(g, W, H, (q) => `rgba(0,0,0,${0.18 + q * 0.4})`, 120, 5); cracks(g, W, H, (q) => `rgba(255,255,255,${0.1 + q * 0.25})`, 70, 9); })
  };
}

/* ── Growth on the graphics card ── */
const U = { uG: { value: 0 }, uT: { value: 0 }, uWind: { value: 1 } };
const WIND = /* glsl */`
  uniform float uG, uT, uWind;
  vec3 wind(vec3 p, float loose) {
    float h = smoothstep(0.3, 3.6, p.y); h *= h;
    float a = sin(uT * 0.9 + p.x * 0.7 + p.z * 0.4) * 0.6 + sin(uT * 1.7 + p.y * 1.3) * 0.25;
    vec3 o = vec3(a * 0.05, 0.0, cos(uT * 0.75 + p.x) * 0.03) * h;
    o += loose * vec3(sin(uT * 2.3 + p.x * 7.0 + p.y * 5.0), cos(uT * 2.0 + p.z * 8.0), sin(uT * 2.6 + p.y * 9.0)) * 0.012;
    return o * uWind;
  }
  float spring(float t) { t = clamp(t, 0.0, 1.0); float q = t - 1.0; return 1.0 + 2.3 * q * q * q + 1.3 * q * q; }
`;
const BARK = /* glsl */`
  float rad = max(length(aOff), 1e-5), age = uG - aBirth.x;
  float gk = max(pow(smoothstep(0.0, aBirth.y, age), 0.85), min(1.0, 0.013 / rad) * smoothstep(0.0, 0.03, age));   // a new shoot is thin, never a thread
  vec3 transformed = position - aOff * (1.0 - gk);
  transformed += wind(transformed, 0.0);
`;
const LEAF = /* glsl */`
  float open = spring((uG - aLeaf.x) / 0.13), ok = clamp(open, 0.0, 1.0);
  vec3 transformed = position;
  transformed.x *= mix(0.12, 1.0, ok); transformed.z += abs(position.x) * (1.0 - ok) * 1.4;      // unfolds along its midrib
  transformed.z += sin(uT * 2.1 + aLeaf.y * 6.28) * 0.06 * position.y * uWind;
  transformed *= max(open, 0.0);
`;
function grown(mat, attrs, body, after) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + attrs + WIND).replace('#include <begin_vertex>', body);
    if (after) after(s);
  };
  mat.customProgramCacheKey = () => attrs + body + (after ? after.toString().length : '');
  return mat;
}
// Leaves are placed by the instance matrix, so the sway of the branch they sit on is added after it.
const leafSway = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
  vec4 mvPosition = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  mvPosition.xyz += wind(mvPosition.xyz, 1.0);
  mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`); };

function leafShape(len = 1, wide = 0.3, n = 5) {
  const pos = [], idx = [], uv = [];
  for (let i = 0; i <= n; i++) { const t = i / n, w = wide * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.85) * (i === n ? 0 : 1), y = t * len, z = -0.16 * t * t * len; pos.push(-w, y, z + w * 0.42, 0, y, z, w, y, z + w * 0.42); uv.push(0, t, 0.5, t, 1, t); if (i) { const a = (i - 1) * 3, b = i * 3; idx.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Leaf colours by limb: old Earth and young Earth side by side in one crown.
const HUES = [['#6b7a3c'], ['#4f7040', '#64834a', '#7f9c56', '#3f6140'], ['#7c8440', '#8f9548', '#6a7436', '#a5a452'], ['#bb9640', '#cdaa52', '#a68634', '#b59146'], ['#ad603a', '#c07a45', '#98502f', '#c9914f']].map((a) => a.map((c) => new THREE.Color(c)));

function buildLeaves(tree, r, dense) {
  const spots = [], mid = new V3(0.05, 2.62, 0);
  tree.nodes.forEach((n) => { if (n.kind || n.r > 0.02) return; const k = n.kids.length ? 4.6 : 13; for (let i = 0; i < Math.floor(k * dense + r()); i++) spots.push(n); });
  const geo = new THREE.InstancedBufferGeometry().copy(leafShape(1, 0.33, 3)), N = spots.length, nrm = new Float32Array(N * 3), lf = new Float32Array(N * 2);
  const mat = grown(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.62 }), 'attribute vec2 aLeaf; attribute vec3 aN; varying float vMid;\n', LEAF + ' vMid = abs(uv.x - 0.5) * 2.0;', (s) => {
    leafSway(s);
    // The crown is lit as rounded masses: each leaf mostly takes the normal of the mass it belongs to.
    s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n transformedNormal = normalize(mix(normalize(transformedNormal), normalize(normalMatrix * aN), 0.68));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vMid;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(1.16, 0.96, smoothstep(0.0, 0.3, vMid));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (gl_FrontFacing ? 0.05 : 0.13);');
  });
  const mesh = new THREE.InstancedMesh(geo, mat, N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3(), o = new V3(), up = new V3(0, 1, 0), c = new THREE.Color(), d = new V3();
  for (let i = 0; i < N; i++) {
    const n = spots[i];
    d.copy(n.p).sub(n.parent.p).normalize(); o.set(r() - 0.5, r() - 0.35, r() - 0.5).normalize(); d.addScaledVector(o, 1.25).normalize();
    p.copy(n.p).lerp(n.parent.p, r()).addScaledVector(o, 0.02 + r() * 0.085);
    q.setFromUnitVectors(up, d); e.set(0, r() * 6.28, 0); q.multiply(new THREE.Quaternion().setFromEuler(e));
    const z = 0.082 + r() * 0.05; s.set(z, z, z); M.compose(p, q, s); mesh.setMatrixAt(i, M);
    // the nearest rounded mass gives the light direction; how deep inside it is gives the shade
    let best = 9, nx = 0, ny = 1, nz = 0, all = 9;
    CROWN.forEach(([x, y, w, a, b, k]) => { const X = (p.x - x) / a, Y = (p.y - y) / b, Z = (p.z - w) / k, L = Math.sqrt(X * X + Y * Y + Z * Z); all = Math.min(all, L); if (L < best) { best = L; nx = X / a; ny = Y / b; nz = Z / k; } });
    o.set(nx, ny, nz).normalize().lerp(d.copy(p).sub(mid).normalize(), 0.35).normalize(); nrm.set([o.x, o.y + 0.12, o.z], i * 3);
    const set = HUES[n.own], shade = mix(0.5, 1.1, smooth((all - 0.25) / 0.75)) * mix(0.82, 1.08, smooth((p.y - 1.7) / 1.9));
    c.copy(set[Math.floor(r() * set.length)]); if (r() < 0.12) c.lerp(HUES[1 + Math.floor(r() * 4)][0], 0.5);
    c.multiplyScalar(shade * (0.88 + r() * 0.24)); mesh.setColorAt(i, c);
    lf[i * 2] = n.b + 0.12 + r() * 0.24; lf[i * 2 + 1] = r();
  }
  geo.setAttribute('aN', new THREE.InstancedBufferAttribute(nrm, 3)); geo.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(lf, 2));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  mesh.customDepthMaterial = grown(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), 'attribute vec2 aLeaf;\n', LEAF, leafSway);
  return mesh;
}
// Grass on the ground, and small pale blossoms, the last thing to open.
function buildScatter(kind, tree, r) {
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3(), c = new THREE.Color(), list = [];
  if (kind === 'grass') { for (let i = 0; i < 1900; i++) { const a = r() * 6.2832, d = Math.sqrt(r()) * R0 * 0.99; if (d < 0.2 || fbm(Math.cos(a) * d * 2.3, 5, Math.sin(a) * d * 2.3) < -0.28) continue; list.push([Math.cos(a) * d, Math.sin(a) * d, d]); } }
  else tree.nodes.forEach((n) => { if (!n.kids.length && r() < 0.3) list.push(n); });
  const geo = new THREE.InstancedBufferGeometry(), N = list.length, lf = new Float32Array(N * 2);
  if (kind === 'grass') geo.copy(leafShape(1, 0.055, 3));
  else { const pos = [], idx = [], col = []; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.2832, b = pos.length / 3, w = 0.42, C = (t, u, h) => pos.push(Math.cos(a + u) * t, h, Math.sin(a + u) * t); C(0.05, 0, 0); C(0.6, -w, 0.16); C(0.95, 0, 0.3); C(0.6, w, 0.16); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); col.push(0.86, 0.62, 0.36, 1, 1, 1, 1, 1, 1, 1, 1, 1); } geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals(); }
  const mat = grown(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75, vertexColors: kind !== 'grass', emissive: kind === 'grass' ? 0x000000 : 0x4a3a28 }), 'attribute vec2 aLeaf;\n', kind === 'grass' ? LEAF : 'float open = spring((uG - aLeaf.x) / 0.16); vec3 transformed = position; transformed.y += (1.0 - clamp(open, 0.0, 1.0)) * length(position.xz) * 0.9; transformed.xz *= mix(0.25, 1.0, clamp(open, 0.0, 1.0)); transformed *= max(open, 0.0);', leafSway);
  const mesh = new THREE.InstancedMesh(geo, mat, N), up = new V3(0, 1, 0), o = new V3(), greens = ['#66763c', '#7d8446', '#4d5f33', '#9a9550'].map((x) => new THREE.Color(x)), pale = ['#f4e8d2', '#efd9bb', '#f7efe0'].map((x) => new THREE.Color(x));
  list.forEach((n, i) => {
    if (kind === 'grass') { const [x, z, d] = n, h = 0.05 + r() * 0.085; p.set(x, lay(x, z) - 0.008, z); e.set((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.7); q.setFromEuler(e); s.set(h, h, h); c.copy(greens[Math.floor(r() * 4)]); lf[i * 2] = 0.04 + d * 0.22 + r() * 0.12; }
    else { o.copy(n.p).sub(new V3(0.05, 2.6, 0)).normalize(); p.copy(n.p).addScaledVector(o, 0.13); o.add(new V3(r() - 0.5, r() - 0.2, r() - 0.5)).normalize(); q.setFromUnitVectors(up, o); const h = 0.062 + r() * 0.026; s.set(h, h, h); c.copy(pale[Math.floor(r() * 3)]); lf[i * 2] = 0.96 + r() * 0.2; }
    lf[i * 2 + 1] = r(); M.compose(p, q, s); mesh.setMatrixAt(i, M); mesh.setColorAt(i, c);
  });
  geo.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(lf, 2)); mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

/* ── Putting it together ── */
const END = 1.34;                                                                // growth value at which the last blossom is open
function build(dense) {
  const root = new THREE.Group(), r = rand(23), tree = growTree(rand(11)), roots = growRoots(rand(7));
  root.add(buildGround(r));
  const maps = barkMaps(), geo = skin(tree.chains.concat(roots));
  const bark = new THREE.Mesh(geo, grown(new THREE.MeshStandardMaterial({ vertexColors: true, map: maps.map, bumpMap: maps.bump, bumpScale: 2.2, roughness: 0.9 }), 'attribute vec3 aOff; attribute vec2 aBirth;\n', BARK));
  bark.castShadow = bark.receiveShadow = true; bark.frustumCulled = false;
  bark.customDepthMaterial = grown(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'attribute vec3 aOff; attribute vec2 aBirth;\n', BARK);
  root.add(bark, buildLeaves(tree, r, dense), buildScatter('grass', tree, r), buildScatter('blossom', tree, r));
  // the seedling: two first leaves carried up on the tip of the stem
  const first = new THREE.Group(), lm = new THREE.MeshStandardMaterial({ color: '#8fa24e', roughness: 0.6, side: THREE.DoubleSide, emissive: '#2c3512' });
  [2.55, -0.62].forEach((a, i) => { const m = new THREE.Mesh(leafShape(0.27, 0.1, 6), lm); m.rotation.set(0.85, 0, 0); const h = new THREE.Group(); h.add(m); h.rotation.y = a; h.scale.setScalar(i ? 0.88 : 1); m.castShadow = true; first.add(h); }); root.add(first);
  const line = []; let n = tree.nodes[0]; while (n && n.b < 0.5) { line.push(n); n = n.kids[0]; }
  // leaves on the air, once the tree is whole
  const fall = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(leafShape(0.15, 0.047, 4), new THREE.MeshStandardMaterial({ color: HUES[1 + i % 4][1], side: THREE.DoubleSide, roughness: 0.6 })); m.visible = false; root.add(m); return { m, x: -1.7 + i * 0.56, z: 0.4 + (i % 3) * 0.35, ph: i / 7, sp: 0.055 + (i % 3) * 0.012 }; });
  return { root, tree, first, line, fall };
}

function createTree({ still = false, night = false } = {}) {
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const small = Math.min(screen.width, screen.height) < 700;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  let ratio = Math.min(2, window.devicePixelRatio || 1); R.setPixelRatio(ratio);
  R.toneMapping = THREE.NeutralToneMapping; R.setClearColor(0x000000, 0);
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.5, 60);
  { // a studio of soft panels: warm key above, cool fill from the left, dark floor
    const s = new THREE.Scene(), P = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color('#8f8a7c'); P('#fff0d6', 4.6, 9, 9, 6, 10, 5); P('#d7e2e4', 2.2, 10, 7, -10, 5, 3); P('#ffe9c8', 1.6, 14, 4, 0, 5, -9); P('#4a3a2a', 1, 22, 22, 0, -8, 0);
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(s, 0.05).texture; pm.dispose();
  }
  const sun = new THREE.DirectionalLight('#ffe7c2', 3.1); sun.position.set(3.4, 6.4, 4.6); sun.target.position.set(0, 1.6, 0); sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.6, bottom: -3.2, near: 1, far: 16 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.022; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const back = new THREE.DirectionalLight('#ffd9a0', 0.9); back.position.set(-4, 3.5, -5); scene.add(back);
  const T = build(small ? 0.92 : 1.15); scene.add(T.root);

  const SECONDS = 6.2, GLIDE = 0.8;
  let mode = '', g = 0, e = 0, t = 0, last = 0, raf = 0, seen = true, whole = null, turn = 0, spin = 0, slow = 0, dark = night, frames = 0, glide = 1, t0 = 0;
  const p = new V3(), up = new V3(0, 1, 0), api = { canvas, onframe: null };
  const anchor = Object.fromEntries(Object.entries(T.tree.ends).map(([k, n]) => [k, n.p.clone()]));
  anchor.trunk = new V3(0, 0.62, 0.2); anchor.roots = new V3(0, -0.5, R0); anchor.old.set(0.16, 1.62, 0.1); anchor.young.set(-1.45, 2.12, 0.5); anchor.gap.set(-0.78, 3.12, 0.55); anchor.dayage.set(0.5, 3.5, 0.55); anchor.theistic.set(1.5, 2.55, 0.5);

  function camera() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const asp = w / h, half = Math.tan(cam.fov * Math.PI / 360);
    // far enough back for the whole tree, whichever way the screen is turned
    const fit = (wide, tall) => Math.max(wide / (2 * half * asp), tall / (2 * half));
    if (mode === 'play') {
      const full = fit(4.9, 8.2), sky = Math.max(1, 4.13 - 0.27 * Math.max(4.9 / asp, 8.2)), k = still ? 1 : ease(clamp((g - 0.1) / 0.86)), d = mix(Math.min(full * 0.5, 6.2), full, k), y = mix(0.3, sky, k);
      cam.position.set(0, y + mix(1.9, 1.15, k) * d * 0.16, d); cam.lookAt(0, y, 0);
    } else { const d = fit(4.75, 6.35), y = 1.14; cam.position.set(0, y + d * mix(0.184, 0.1, smooth(glide)), d); cam.lookAt(0, y, 0); }     // glide: from the loading screen's height of eye to Home's
  }
  function fit() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); camera(); }
  function pose() {
    U.uG.value = g; U.uT.value = t; U.uWind.value = still ? 0 : smooth(g / 0.8);
    // the same light from the first shoot to the picture on Home
    R.toneMappingExposure = dark ? 0.86 : 1.06; sun.intensity = dark ? 2.2 : 3.1; scene.environmentIntensity = dark ? 0.5 : 0.82;
    // the seedling rides the growing tip, then gives way to real leaves
    const gt = g - 0.012; let i = 1; while (i < T.line.length - 1 && T.line[i].b < gt) i++;
    const a = T.line[i - 1], b = T.line[i], q = clamp((gt - a.b) / Math.max(1e-4, b.b - a.b)); T.first.position.copy(a.p).lerp(b.p, q);
    const s = smooth((g - 0.085) / 0.09) * (1 - smooth((g - 0.3) / 0.14)); T.first.visible = s > 0.01; T.first.scale.setScalar(s * 1.05); T.first.rotation.y = g * 3;
    const air = still ? 0 : smooth((g - 1.05) / 0.2);
    T.fall.forEach((f) => { const u = (t * f.sp + f.ph) % 1; f.m.visible = air > 0 && u < 0.9; if (!f.m.visible) return; const y = mix(2.9 - (f.ph * 3 % 1) * 0.8, 0.02, u / 0.9); f.m.position.set(f.x + Math.sin(u * 14 + f.ph * 9) * 0.22 + u * 0.3, y, f.z + Math.cos(u * 11) * 0.12); f.m.rotation.set(1.2 + Math.sin(u * 17) * 0.9, u * 9, Math.cos(u * 13) * 0.8); f.m.scale.setScalar(air * smooth(u / 0.06) * (1 - smooth((u - 0.8) / 0.1))); });
    T.root.rotation.y = mode === 'play' ? (still ? 0 : -1.15 * (1 - ease(g / 1.05))) : turn + (still ? 0 : Math.sin((t - t0) * 0.22) * 0.07);
  }
  function draw() { pose(); if (mode === 'play') camera(); R.render(scene, cam); if (api.onframe) api.onframe(); if (g >= END && whole) { const f = whole; whole = null; f(); } }
  function tick(ms) {
    raf = requestAnimationFrame(tick);
    const dt = (ms - last) / 1000; if (mode === 'rest' && dt < 0.03 && !spin && glide === 1) return;             // at rest, 30 pictures a second are plenty
    last = ms; const s = Math.min(dt, 0.05); t += s; e += Math.min(dt, 0.3);                  // growth keeps to the clock, even on a slow device
    if (mode === 'play') { const u = clamp(e / SECONDS); g = Math.max(g, END * mix(u, smooth(u), 0.45)); }
    if (mode === 'rest' && !spin) turn *= Math.pow(0.35, s);                                       // drifts back to face front
    if (glide < 1) { glide = Math.min(1, glide + s / GLIDE); camera(); }
    // a slow device gets a lighter picture before it gets a stuttering one
    if (++frames > 8) { slow = mix(slow, dt, 0.12); if (slow > 0.04 && ratio > 1 && mode === 'play') { ratio = Math.max(1, ratio - 0.5); R.setPixelRatio(ratio); fit(); slow = 0; frames = 0; } }
    if (mode === 'rest') { R.shadowMap.autoUpdate = false; if (frames % 3 === 0) R.shadowMap.needsUpdate = true; }
    draw();
  }
  function run() { cancelAnimationFrame(raf); raf = 0; if (!mode || !seen || document.hidden || !canvas.clientWidth) return; if (still) { draw(); return; } last = performance.now(); raf = requestAnimationFrame(tick); }
  function put(el, m) { mode = m; el.appendChild(canvas); seen = true; R.shadowMap.autoUpdate = true; fit(); }
  let w0 = 0, h0 = 0;
  const ro = new ResizeObserver(() => { if (canvas.clientWidth === w0 && canvas.clientHeight === h0) return; w0 = canvas.clientWidth; h0 = canvas.clientHeight; fit(); if (mode) { if (!raf) run(); draw(); } }); ro.observe(canvas);
  document.addEventListener('visibilitychange', run);
  const io = new IntersectionObserver((en) => { seen = en[en.length - 1].isIntersecting; run(); }); io.observe(canvas);
  return Object.assign(api, {
    play(el, onWhole) { put(el, 'play'); e = 0; g = still ? END : 0; whole = onWhole || null; draw(); run(); },
    rest(el, from) { g = END; whole = null; glide = from && !still ? 0 : 1; t0 = t; put(el, 'rest'); draw(); run(); },
    finish() { g = END; e = SECONDS; draw(); },
    at(v) { mode = mode || 'play'; g = v; t = 3; cancelAnimationFrame(raf); draw(); },                                          // for looking at one moment of the growth
    turnBy(x) { spin = 1; turn = clamp(turn + x, -1.2, 1.2); if (still) { draw(); spin = 0; } }, letGo() { spin = 0; },
    grown: () => clamp(g / END), night(on) { dark = on; if (mode && !raf) draw(); },
    // where each limb is on the canvas, in CSS pixels, for the labels on Home
    points() { const w = canvas.clientWidth, h = canvas.clientHeight, o = {}; T.root.updateMatrixWorld(); for (const k in anchor) { p.copy(anchor[k]).applyMatrix4(T.root.matrixWorld).project(cam); o[k] = [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; } return o; },
    stats: () => ({ tris: R.info.render.triangles, calls: R.info.render.calls, nodes: T.tree.nodes.length, chains: T.tree.chains.length, ratio })
  });
}
export { createTree };
