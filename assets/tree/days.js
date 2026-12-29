/* The six days: the moving picture on worksheet page 3, in 3D (three.js, the same copy the tree uses).

   It follows the talk's own account of Genesis 1, not a general one:
     the beginning  a dark, wet, formless something. No globe: "we can't even say it's a circle".
     day 1          light with no source. No sun is drawn until day 4. Light is parted from dark.
     day 2          one body of water becomes two, with sky between: moisture above, ocean below.
     day 3          the water gathers, wet ground comes up, then it turns green.
     day 4          two great lights and the stars, and the sky begins to turn ("the clock starts ticking").
     day 5          fish first, then birds.
     day 6          land animals, then man, then woman.

   One turn lasts LOOP seconds: six days of RUN seconds each. The scene itself is written on a shorter
   score of 30 beats (t, with the days beginning at BEATS); score() says which beat a second falls on.
   Everything is a function of that time, so any moment can be asked for. Fish, whale and birds keep to
   real seconds (alive), so they swim and fly at one steady speed from day 5 into day 6. Colours are written straight to the screen (no tone mapping).

     createDays({ still }) → { canvas, put(el), play(), pause(), at(t), time(), day(), playing(), onday }   */
import * as THREE from './three.module.min.js';

const RUN = 8, LOOP = RUN * 6, BEATS = [0, 4.4, 8.8, 13.2, 17.6, 22, 30], DAWN = 1.25;    // DAWN: the beat on which the light comes
const score = (c) => { const i = Math.min(5, Math.floor(c / RUN)); return BEATS[i] + (c / RUN - i) * (BEATS[i + 1] - BEATS[i]); };
const clockOf = (b) => { let i = 5; while (i && b < BEATS[i]) i--; return (i + (b - BEATS[i]) / (BEATS[i + 1] - BEATS[i])) * RUN; };
const START = [DAWN, ...BEATS.slice(1, 6)], STARTS = START.map(clockOf);                 // in beats, and in seconds
const BEST = [3.5, 7.7, 12.7, 16.75, 20.9, 27.7];                                     // the fullest moment of each day, for a still picture
const V3 = THREE.Vector3, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, step = (a, b, t) => smooth((t - a) / (b - a));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
function rand(s) { return () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; }; }
const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = smooth(x - X), v = smooth(y - Y); return 2 * mix(mix(hash(X, Y), hash(X + 1, Y), u), mix(hash(X, Y + 1), hash(X + 1, Y + 1), u), v) - 1; };
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 9) * 0.13 + noise(x * 8.7, y * 8.7) * 0.06;

/* ── the land ── the sea is y = 0 and its cut face is z = 0; behind it an island, open sea to the right */
const X0 = -8, X1 = 8, Z0 = -15, Z1 = 0.7;
const HILLS = [[-3.0, -9.2, 2.7, 1.7], [-5.6, -8.4, 2.0, 1.5], [-0.5, -10.4, 1.75, 1.5], [-1.7, -7.6, 0.75, 1.1], [1.4, -2.85, 0.13, 0.7]];
function ground(x, z) {
  const bed = -1.2 + 0.16 * fbm(x * 1.4 + 3, z * 1.4), e = 1 - ((x + 1.5) / 4.9) ** 2 - ((z + 5.6) / 4.6) ** 2 + 0.13 * noise(x * 0.8, z * 0.8) + 0.62 * Math.exp(-((x - 1.55) ** 2) / 0.95 - ((z + 2.95) ** 2) / 0.6), up = smooth(e / 0.42);
  let y = mix(bed, 0.3 + 0.1 * fbm(x * 0.9, z * 0.9), up);
  HILLS.forEach(([a, b, h, r]) => { const q = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (q < 9) y += up * h * Math.exp(-q) * (h > 0.6 ? 1 + 0.5 * fbm(x * 1.5, z * 1.5) - 0.32 * Math.abs(noise(x * 2.3 + 7, z * 2.3)) : 1); });
  return y;
}

/* ── shared shader code ── */
const LIB = `
  uniform float uT, uStars, uSunS, uMoonS, uCloud, uTurn, uLand, uGreen; uniform vec3 uZen, uHor, uKey, uKeyD, uAmb, uSunD, uMoonD, uSea;
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fb(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
  float wave(vec2 p) { return 0.022 * sin(p.x * 2.1 + uT * 1.1) + 0.016 * sin(p.x * 3.7 - p.y * 2.3 - uT * 1.5) + 0.012 * sin(p.y * 4.1 + p.x * 1.3 + uT * 1.9); }
  vec3 dome(float y) { return mix(uHor, uZen, pow(clamp(y * 2.6, 0.0, 1.0), 0.62)); }
  vec3 far(vec3 c, float d) { return mix(c, uHor, 1.0 - exp(-max(d - 9.0, 0.0) * 0.05)); }
  vec3 shade(vec3 c, vec3 n, float wrap) { float d = clamp((dot(n, uKeyD) + wrap) / (1.0 + wrap), 0.0, 1.0); return c * (uKey * d + uAmb * (0.72 + 0.28 * n.y)); }
`;
const MAP = `vec2 landUv(vec2 p) { return vec2((p.x - ${X0.toFixed(1)}) / ${(X1 - X0).toFixed(1)}, (p.y - (${Z0.toFixed(1)})) / ${(Z1 - Z0).toFixed(1)}); }`;

/* ── small modelling kit ── tubes with oval sections, joined into one mesh with a colour on every point.
   aJ says how a point moves: a leg (hip x, hip y, phase, 1), a wing (0, 0, 0, 2), or not at all. */
function kit() {
  const P = [], N = [], C = [], J = [], I = [];
  const add = (geo, col, joint) => {
    const o = P.length / 3; if (!geo.attributes.normal) geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal, c = hex(col);
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(...c); J.push(...(joint || [0, 0, 0, 0])); }
    const x = geo.index; if (x) for (let i = 0; i < x.count; i++) I.push(x.getX(i) + o); else for (let i = 0; i < p.count; i++) I.push(i + o); return K;
  };
  // rows of [x, y, z, half height, half width]; the path runs through them smoothly
  const tube = (rows, col, joint, seg = 9, fine = 4) => {
    const pos = [], idx = [], at = (i) => rows[clamp(i, 0, rows.length - 1)], m = (rows.length - 1) * fine, pt = [];
    for (let k = 0; k <= m; k++) { const i = Math.min(rows.length - 2, Math.floor(k / fine)), t = k / fine - i, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); pt.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    const T = new V3(), S = new V3(), U = new V3(), v = new V3();
    pt.forEach((q, k) => {
      const a = pt[Math.max(0, k - 1)], b = pt[Math.min(m, k + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.set(0, 0, 1); if (Math.abs(T.z) > 0.8) S.set(1, 0, 0); U.crossVectors(S, T).normalize(); S.crossVectors(T, U);
      for (let j = 0; j < seg; j++) { const w = j / seg * TAU; v.set(q[0], q[1], q[2]).addScaledVector(U, Math.cos(w) * Math.max(0.001, q[3])).addScaledVector(S, Math.sin(w) * Math.max(0.001, q[4])); pos.push(v.x, v.y, v.z); }
    });
    for (let k = 0; k < m; k++) for (let j = 0; j < seg; j++) { const a = k * seg + j, b = k * seg + (j + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return add(g, col, joint);
  };
  const ball = (x, y, z, a, b, c, col, joint) => { const g = new THREE.SphereGeometry(1, 12, 9); g.scale(a, b, c); g.translate(x, y, z); return add(g, col, joint); };
  const flat = (pts, col, joint) => { const g = new THREE.BufferGeometry(), p = []; for (let i = 1; i < pts.length - 1; i++) p.push(...pts[0], ...pts[i], ...pts[i + 1]); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return add(g, col, joint); };
  const K = { tube, ball, flat, add, done(inst) { const g = inst ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['aCol', C, 3], ['aJ', J, 4]].forEach(([k, a, n]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n))); g.setIndex(I); return g; } };
  return K;
}

/* ── creatures ── all face +x and stand on y = 0, about life-size to one another */
function legs(k, col, at, hip, r, foot, hoof) {          // at: [x front, x back, z]; r: thigh, shin
  [[at[0], at[2], 0], [at[0], -at[2], 0.5], [at[1], at[2], 0.5], [at[1], -at[2], 0]].forEach(([x, z, ph], i) => {
    const b = i > 1 ? 1 : 0, bend = b ? 0.05 * hip : -0.01 * hip, j = [x, hip, ph, 1];
    k.tube([[x, hip * 1.12, z, r[0] * 1.15, r[0] * 0.8], [x + bend, hip * 0.74, z, r[0] * 0.92, r[0] * 0.75], [x - bend * 1.3, hip * 0.42, z, r[1], r[1]], [x - bend, hip * 0.12, z, r[1] * 0.85, r[1] * 0.85], [x, 0.0, z, foot, foot]], col, j, 7, 3); if (hoof) k.ball(x + foot * 0.3, foot * 0.35, z, foot * 1.25, foot * 0.55, foot, hoof, j);
  });
}
const BEASTS = {
  elephant() {
    const k = kit(), c = '#7d7568'; legs(k, c, [0.27, -0.3, 0.13], 0.42, [0.1, 0.07], 0.075, '#5d564c');
    k.tube([[-0.5, 0.62, 0, 0.02, 0.02], [-0.44, 0.63, 0, 0.17, 0.14], [-0.22, 0.65, 0, 0.27, 0.22], [0.08, 0.66, 0, 0.27, 0.23], [0.32, 0.72, 0, 0.22, 0.18], [0.46, 0.8, 0, 0.13, 0.12]], c, null, 12);
    k.ball(0.52, 0.84, 0, 0.17, 0.19, 0.14, c); k.ball(0.5, 0.95, 0, 0.11, 0.1, 0.11, c);
    k.tube([[0.6, 0.86, 0, 0.09, 0.08], [0.71, 0.7, 0, 0.07, 0.06], [0.74, 0.48, 0, 0.05, 0.045], [0.73, 0.28, 0, 0.036, 0.034], [0.8, 0.16, 0, 0.026, 0.026], [0.87, 0.19, 0, 0.018, 0.018]], c);
    [1, -1].forEach((s) => { k.ball(0.4, 0.8, s * 0.17, 0.15, 0.2, 0.025, '#8a8172'); k.tube([[0.64, 0.7, s * 0.075, 0.022, 0.022], [0.76, 0.6, s * 0.1, 0.017, 0.017], [0.88, 0.62, s * 0.1, 0.004, 0.004]], '#efe4cb', null, 6); });
    k.tube([[-0.47, 0.7, 0, 0.02, 0.02], [-0.55, 0.52, 0, 0.012, 0.012], [-0.55, 0.34, 0, 0.02, 0.02], [-0.55, 0.3, 0, 0.002, 0.002]], c, null, 5); return k.done();
  },
  giraffe() {
    const k = kit(), c = '#c08a45'; legs(k, '#c99a5a', [0.2, -0.22, 0.08], 0.62, [0.062, 0.03], 0.034, '#5a4028');
    k.tube([[-0.34, 0.72, 0, 0.02, 0.02], [-0.28, 0.72, 0, 0.12, 0.09], [-0.08, 0.76, 0, 0.15, 0.12], [0.14, 0.84, 0, 0.17, 0.12], [0.26, 0.93, 0, 0.1, 0.08], [0.3, 1.02, 0, 0.05, 0.05]], c, null, 11);
    k.tube([[0.16, 0.84, 0, 0.13, 0.09], [0.28, 1.04, 0, 0.085, 0.06], [0.37, 1.28, 0, 0.055, 0.042], [0.44, 1.52, 0, 0.044, 0.038], [0.47, 1.62, 0, 0.04, 0.035]], c);
    k.tube([[0.42, 1.64, 0, 0.03, 0.03], [0.48, 1.65, 0, 0.058, 0.045], [0.58, 1.6, 0, 0.042, 0.034], [0.67, 1.55, 0, 0.028, 0.026], [0.69, 1.54, 0, 0.004, 0.004]], c);
    const r = rand(77); for (let i = 0; i < 34; i++) { const n = i > 19, u = r(), x = n ? mix(0.24, 0.45, u) : mix(-0.26, 0.2, u), y = n ? mix(0.98, 1.54, u) + r() * 0.03 : 0.72 + r() * 0.17 + u * 0.06, w = n ? 0.046 - u * 0.012 : 0.105; [1, -1].forEach((s) => k.ball(x, y, s * w * (n ? 1 : 0.98), 0.024 + r() * 0.012, 0.026 + r() * 0.012, 0.016, '#7a4a22')); }
    [1, -1].forEach((s) => { k.tube([[0.45, 1.68, s * 0.02, 0.009, 0.009], [0.44, 1.76, s * 0.025, 0.012, 0.012]], '#5a3a20', null, 5); k.ball(0.42, 1.66, s * 0.06, 0.018, 0.018, 0.034, c); });
    k.tube([[-0.33, 0.78, 0, 0.012, 0.012], [-0.38, 0.6, 0, 0.008, 0.008], [-0.38, 0.45, 0, 0.018, 0.018], [-0.38, 0.4, 0, 0.002, 0.002]], '#4b331f', null, 5); return k.done();
  },
  deer() {
    const k = kit(), c = '#9a653a'; legs(k, c, [0.14, -0.17, 0.05], 0.3, [0.045, 0.017], 0.018, '#33241a');
    k.tube([[-0.27, 0.4, 0, 0.01, 0.01], [-0.23, 0.4, 0, 0.075, 0.06], [-0.08, 0.4, 0, 0.085, 0.075], [0.1, 0.42, 0, 0.092, 0.07], [0.2, 0.46, 0, 0.055, 0.045]], c, null, 10);
    k.tube([[0.12, 0.44, 0, 0.07, 0.05], [0.22, 0.54, 0, 0.045, 0.034], [0.27, 0.65, 0, 0.034, 0.028]], c); k.tube([[0.24, 0.67, 0, 0.02, 0.02], [0.29, 0.68, 0, 0.04, 0.032], [0.37, 0.645, 0, 0.025, 0.02], [0.415, 0.63, 0, 0.004, 0.004]], c);
    k.ball(-0.25, 0.43, 0, 0.03, 0.045, 0.025, '#e9dcc2');
    [1, -1].forEach((s) => { k.ball(0.25, 0.7, s * 0.045, 0.014, 0.018, 0.034, c); const h = '#d8c49c', t = (r) => k.tube(r, h, null, 5, 3); t([[0.28, 0.71, s * 0.015, 0.009, 0.009], [0.22, 0.82, s * 0.07, 0.009, 0.009], [0.26, 0.94, s * 0.11, 0.004, 0.004]]); t([[0.25, 0.77, s * 0.045, 0.007, 0.007], [0.34, 0.86, s * 0.07, 0.003, 0.003]]); t([[0.22, 0.84, s * 0.075, 0.007, 0.007], [0.14, 0.93, s * 0.09, 0.003, 0.003]]); });
    return k.done();
  },
  lion() {
    const k = kit(), c = '#c4924f'; legs(k, c, [0.17, -0.2, 0.06], 0.25, [0.056, 0.032], 0.034, '#b07f40');
    k.tube([[-0.31, 0.37, 0, 0.01, 0.01], [-0.26, 0.36, 0, 0.09, 0.07], [-0.08, 0.35, 0, 0.09, 0.08], [0.1, 0.37, 0, 0.105, 0.08], [0.24, 0.42, 0, 0.07, 0.06]], c, null, 10);
    k.ball(0.23, 0.46, 0, 0.125, 0.155, 0.12, '#6b3f1e'); k.ball(0.17, 0.4, 0, 0.12, 0.14, 0.095, '#7a4a24'); k.ball(0.31, 0.49, 0, 0.075, 0.08, 0.068, c); k.ball(0.38, 0.465, 0, 0.045, 0.038, 0.04, '#d8b078'); k.ball(0.42, 0.475, 0, 0.012, 0.012, 0.016, '#2f2018');
    k.tube([[-0.3, 0.38, 0, 0.018, 0.018], [-0.41, 0.28, 0, 0.012, 0.012], [-0.48, 0.22, 0, 0.011, 0.011], [-0.55, 0.28, 0, 0.026, 0.026], [-0.58, 0.31, 0, 0.002, 0.002]], c, null, 6); return k.done();
  },
  sheep() {
    const k = kit(), w = '#ece2cc', r = rand(5); legs(k, '#4a3a2c', [0.1, -0.11, 0.045], 0.15, [0.022, 0.014], 0.016);
    k.tube([[-0.2, 0.25, 0, 0.01, 0.01], [-0.15, 0.25, 0, 0.09, 0.08], [0, 0.26, 0, 0.105, 0.1], [0.13, 0.27, 0, 0.09, 0.08], [0.18, 0.28, 0, 0.01, 0.01]], w, null, 10); for (let i = 0; i < 46; i++) { const a = r() * TAU, x = -0.16 + r() * 0.31, q = 0.09 + 0.02 * r(); k.ball(x, 0.255 + Math.cos(a) * q, Math.sin(a) * q * 0.95, 0.036, 0.034, 0.034, w); }
    k.tube([[0.14, 0.33, 0, 0.03, 0.03], [0.19, 0.35, 0, 0.042, 0.034], [0.26, 0.31, 0, 0.026, 0.022], [0.28, 0.3, 0, 0.004, 0.004]], '#4a3a2c'); [1, -1].forEach((s) => k.ball(0.17, 0.35, s * 0.045, 0.014, 0.011, 0.026, '#4a3a2c')); return k.done();
  },
  ox() {
    const k = kit(), c = '#6d4327'; legs(k, c, [0.21, -0.24, 0.085], 0.28, [0.07, 0.034], 0.036, '#2b1e15');
    k.tube([[-0.38, 0.44, 0, 0.02, 0.02], [-0.33, 0.44, 0, 0.13, 0.1], [-0.1, 0.44, 0, 0.145, 0.125], [0.13, 0.47, 0, 0.155, 0.12], [0.26, 0.5, 0, 0.12, 0.09], [0.36, 0.52, 0, 0.07, 0.06]], c, null, 11);
    k.tube([[0.32, 0.55, 0, 0.05, 0.05], [0.4, 0.55, 0, 0.075, 0.06], [0.5, 0.47, 0, 0.05, 0.042], [0.56, 0.42, 0, 0.034, 0.034], [0.58, 0.41, 0, 0.004, 0.004]], c); k.ball(0.55, 0.425, 0, 0.032, 0.03, 0.036, '#d9c3a2');
    [1, -1].forEach((s) => { k.tube([[0.38, 0.61, s * 0.04, 0.016, 0.016], [0.41, 0.65, s * 0.12, 0.012, 0.012], [0.45, 0.74, s * 0.13, 0.003, 0.003]], '#e8dabb', null, 6); k.ball(0.36, 0.57, s * 0.09, 0.016, 0.02, 0.04, c); });
    k.tube([[-0.37, 0.5, 0, 0.014, 0.014], [-0.41, 0.35, 0, 0.009, 0.009], [-0.41, 0.2, 0, 0.018, 0.018], [-0.41, 0.15, 0, 0.002, 0.002]], c, null, 5); return k.done();
  },
  // seen from behind and against the light: plain figures, hand in hand
  man() { return figure(false); }, woman() { return figure(true); }
};
function figure(w) {
  const k = kit(), c = w ? '#7b4c30' : '#6d4229', h = w ? 0.94 : 1, s = w ? 0.86 : 1, y = (v) => v * h, side = w ? -1 : 1;
  [1, -1].forEach((q) => k.tube([[q * 0.048, y(0.52), 0, 0.058, 0.055 * (w ? 1.05 : 1)], [q * 0.05, y(0.36), 0, 0.046, 0.046], [q * 0.048, y(0.26), 0, 0.032, 0.033], [q * 0.048, y(0.18), 0, 0.032, 0.035], [q * 0.047, y(0.03), 0, 0.02, 0.022], [q * 0.05, 0, 0, 0.02, 0.026]], c, null, 9));
  k.tube([[0, y(0.46), 0, 0.02, 0.02], [0, y(0.5), 0, w ? 0.108 : 0.092, 0.066], [0, y(0.58), 0, w ? 0.092 : 0.085, 0.056], [0, y(0.64), 0, w ? 0.076 : 0.086, 0.052], [0, y(0.74), 0, 0.105 * s, 0.062], [0, y(0.8), 0, 0.118 * s, 0.056], [0, y(0.835), 0, 0.075 * s, 0.045], [0, y(0.86), 0, 0.032, 0.032], [0, y(0.89), 0, 0.03, 0.03]], c, null, 12);
  k.ball(0, y(0.945), 0, 0.05, 0.063, 0.056, c);
  if (w) { k.ball(0, y(0.955), 0.006, 0.061, 0.069, 0.062, '#2b1a10'); k.tube([[0, y(0.96), 0.03, 0.055, 0.045], [0, y(0.86), 0.045, 0.066, 0.036], [0.004, y(0.74), 0.056, 0.064, 0.026], [0, y(0.63), 0.056, 0.03, 0.014], [0, y(0.6), 0.055, 0.003, 0.003]], '#2b1a10', null, 10); } else k.ball(0, y(0.963), 0.006, 0.056, 0.056, 0.06, '#24160e');
  const a = 0.102 * s;                                                          // one arm hangs, the other reaches the hand beside it
  k.tube([[side * a, y(0.8), 0, 0.03, 0.03], [side * (a + 0.028), y(0.66), 0, 0.026, 0.026], [side * (a + 0.036), y(0.52), -0.01, 0.019, 0.02], [side * (a + 0.034), y(0.43), -0.015, 0.017, 0.012], [side * (a + 0.034), y(0.41), -0.015, 0.003, 0.003]], c, null, 7);
  k.tube([[-side * a, y(0.8), 0, 0.03, 0.03], [-side * (a + 0.045), y(0.66), 0, 0.026, 0.026], [-side * (a + 0.085), 0.52, 0, 0.019, 0.02], [-side * (a + 0.105), 0.455, 0, 0.018, 0.016], [-side * (a + 0.108), 0.44, 0, 0.004, 0.004]], c, null, 7);
  return k.done();
}
function fishGeo() {
  const k = kit(); k.tube([[0.5, 0, 0, 0.01, 0.01], [0.42, 0.005, 0, 0.09, 0.05], [0.2, 0.01, 0, 0.17, 0.085], [-0.1, 0.005, 0, 0.14, 0.07], [-0.34, 0, 0, 0.055, 0.03], [-0.42, 0, 0, 0.04, 0.012]], '#ffffff', null, 9);
  k.flat([[-0.38, 0, 0], [-0.62, 0.2, 0], [-0.54, 0, 0], [-0.62, -0.2, 0]], '#e8e8e8'); k.flat([[0.2, 0.15, 0], [0.02, 0.28, 0], [-0.2, 0.09, 0]], '#e0e0e0'); k.flat([[0.12, -0.13, 0.02], [-0.02, -0.25, 0.05], [-0.06, -0.11, 0.02]], '#e0e0e0'); k.ball(0.38, 0.035, 0.036, 0.022, 0.022, 0.014, '#101010'); return k.done(true);
}
function birdGeo() {
  const k = kit(); k.tube([[0.5, 0.02, 0, 0.004, 0.004], [0.38, 0.04, 0, 0.05, 0.045], [0.18, 0.01, 0, 0.09, 0.08], [-0.12, 0, 0, 0.075, 0.07], [-0.36, 0.01, 0, 0.025, 0.05], [-0.56, 0.02, 0, 0.006, 0.09]], '#ffffff', null, 7, 3);
  [1, -1].forEach((s) => { const a = [0.2, 0.03, s * 0.05], b = [-0.16, 0.03, s * 0.05], c = [0.2, 0.03, s * 0.5], d = [-0.14, 0.03, s * 0.5], e = [-0.12, 0.03, s * 1.12], j = [0, 0, 0, 2]; k.flat([a, c, d, b], '#f4f4f4', j); k.flat([c, e, d], '#8a8a8a', j); }); return k.done(true);
}
function whaleGeo() {
  const k = kit(); k.tube([[1.0, -0.02, 0, 0.02, 0.02], [0.92, 0, 0, 0.13, 0.12], [0.6, 0.02, 0, 0.22, 0.2], [0.2, 0.02, 0, 0.24, 0.22], [-0.25, 0.03, 0, 0.17, 0.15], [-0.65, 0.05, 0, 0.08, 0.06], [-0.92, 0.06, 0, 0.035, 0.03]], '#34505e', null, 14);
  [1, -1].forEach((s) => { k.flat([[-0.86, 0.06, 0], [-1.0, 0.07, s * 0.14], [-1.2, 0.09, s * 0.3], [-1.08, 0.07, s * 0.08], [-1.04, 0.06, 0]], '#2c4552'); k.tube([[0.45, -0.1, s * 0.17, 0.05, 0.02], [0.28, -0.24, s * 0.3, 0.045, 0.014], [0.08, -0.33, s * 0.38, 0.006, 0.004]], '#2c4552', null, 6); }); k.flat([[-0.3, 0.19, 0], [-0.46, 0.28, 0], [-0.48, 0.13, 0]], '#2c4552'); return k.done();
}

/* ── plants ── a stem, then leaves that unfold from where they are fixed */
function plant(kind, seed) {
  const r = rand(seed), P = [], N = [], C = [], L = [], I = [], v = new V3(), n = new V3(), a = new V3(), b = new V3();
  const put = (p, nn, c, l) => { P.push(p.x, p.y, p.z); N.push(nn.x, nn.y, nn.z); C.push(c[0], c[1], c[2]); L.push(...l); return P.length / 3 - 1; };
  const wood = (pts, col) => { const seg = 6; let o = P.length / 3; pts.forEach(([x, y, z, q]) => { for (let j = 0; j < seg; j++) { const w = j / seg * TAU; n.set(Math.cos(w), 0.15, Math.sin(w)); v.set(x + n.x * q, y, z + n.z * q); put(v, n, col, [0, 0, 0, 0]); } }); for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < seg; j++) { const p = o + i * seg + j, q = o + i * seg + (j + 1) % seg; I.push(p, p + seg, q, q, p + seg, q + seg); } };
  const leaf = (c, out, size, col, long = 1) => {
    n.copy(out).normalize(); a.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize(); b.crossVectors(n, a); const k = 0.82 + r() * 0.36, q = col.map((x) => x * k), l = [c.x, c.y, c.z, 1], o = [];
    [[-long, 0], [0, 0.5], [long, 0], [0, -0.5]].forEach(([s, t]) => { v.copy(c).addScaledVector(a, s * size).addScaledVector(b, t * size); o.push(put(v, n, q, l)); }); I.push(o[0], o[1], o[2], o[0], o[2], o[3]);
  };
  const c = new V3(), out = new V3();
  const crown = (x, y, z, rx, ry, m, size, cols) => { for (let i = 0; i < m; i++) { const u = r() * 2 - 1, w = r() * TAU, q = Math.sqrt(1 - u * u), d = 0.62 + 0.38 * Math.cbrt(r()); out.set(q * Math.cos(w), u, q * Math.sin(w)); c.set(x + out.x * rx * d, y + out.y * ry * d, z + out.z * rx * d); out.y += 0.35; const g = cols[Math.floor(r() * cols.length)], sh = 0.7 + 0.3 * clamp((out.y + 0.9) / 1.6); leaf(c, out, size, g.map((k) => k * sh)); } };
  const bark = hex('#5b4029');
  if (kind === 'broad') {
    const cols = ['#5f7a35', '#718a3c', '#4e6a31', '#889545'].map(hex); wood([[0, -0.05, 0, 0.07], [0.01, 0.18, 0, 0.045], [-0.01, 0.42, 0.01, 0.036], [0, 0.66, 0, 0.02]], bark); wood([[0, 0.32, 0, 0.024], [0.17, 0.55, 0.05, 0.012]], bark); wood([[0, 0.36, 0, 0.024], [-0.18, 0.58, -0.03, 0.012]], bark);
    crown(0, 0.82, 0, 0.27, 0.23, 210, 0.055, cols); crown(0.21, 0.63, 0.05, 0.2, 0.16, 120, 0.052, cols); crown(-0.22, 0.66, 0, 0.21, 0.17, 130, 0.052, cols); crown(0.02, 0.65, 0.16, 0.2, 0.15, 90, 0.052, cols);
    for (let i = 0; i < 16; i++) { const w = r() * TAU; c.set(Math.cos(w) * 0.33 * (0.5 + r() * 0.5), 0.54 + r() * 0.36, 0.16 + Math.abs(Math.sin(w)) * 0.13); out.set(0, 0.2, 1); leaf(c, out, 0.021, hex('#c2492c'), 0.8); leaf(c, out, 0.021, hex('#c2492c'), 0.8); }
  } else if (kind === 'cypress') {
    wood([[0, -0.05, 0, 0.035], [0, 0.3, 0, 0.022]], bark); const cols = ['#3f5a33', '#4b6637', '#35502f'].map(hex); for (let i = 0; i < 230; i++) { const u = r(), y = 0.1 + u * 0.95, q = 0.125 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72) * 0.97 + 0.05), 0.8) * (0.75 + r() * 0.3), w = r() * TAU; c.set(Math.cos(w) * q, y, Math.sin(w) * q); out.set(Math.cos(w), 0.5, Math.sin(w)); leaf(c, out, 0.042, cols[i % 3]); }
  } else if (kind === 'palm') {
    wood([[0, -0.05, 0, 0.04], [0.03, 0.25, 0, 0.028], [0.09, 0.55, 0, 0.024], [0.18, 0.84, 0, 0.022]], hex('#7a5a3a')); const cols = ['#6a8538', '#7c9440', '#587432'].map(hex);
    for (let f = 0; f < 11; f++) { const w = f / 11 * TAU + r() * 0.3, reach = 0.36 + r() * 0.08, up = 0.12 + r() * 0.12; for (let i = 1; i < 12; i++) { const u = i / 12; [1, -1].forEach((s) => { const q = w + s * 0.1 * (1 - u); c.set(0.18 + Math.cos(q) * reach * u, 0.85 + up * Math.sin(u * 2.1) * 1.3 - 0.26 * u * u, Math.sin(q) * reach * u); out.set(Math.cos(w) * 0.4 + s * 0.3, 0.45, 0.9); leaf(c, out, 0.05, cols[f % 3], 1.15); }); } }
  } else {                                                                       // a low bush
    const cols = ['#76873d', '#667a37', '#90964b'].map(hex); crown(0, 0.13, 0, 0.18, 0.13, 100, 0.04, cols); crown(0.14, 0.09, 0.05, 0.12, 0.09, 50, 0.036, cols); const f = hex(['#e6c65a', '#d98a6b', '#f1e6d0'][seed % 3]); for (let i = 0; i < 12; i++) { const w = r() * TAU; c.set(Math.cos(w) * 0.17, 0.12 + r() * 0.13, Math.abs(Math.sin(w)) * 0.15); out.set(0, 0.6, 1); leaf(c, out, 0.02, f, 0.7); }
  }
  const g = new THREE.InstancedBufferGeometry(); [['position', P, 3], ['normal', N, 3], ['aCol', C, 3], ['aLeaf', L, 4]].forEach(([k, d, m]) => g.setAttribute(k, new THREE.Float32BufferAttribute(d, m))); g.setIndex(I); return g;
}

/* ── light through the thirty seconds ── */
const LIGHT = {                                                                 // zenith, horizon, key light, all-round light, sea
  dark: ['#030407', '#07090d', '#000000', '#0a0c10', '#04070a'], none: ['#8db3bf', '#f3ead6', '#6f6758', '#b9b9ae', '#2f6a74'], dim: ['#39424e', '#7d7168', '#241f1c', '#4d4c50', '#1b3540'],
  day: ['#4c8db3', '#d6e6e0', '#a8987a', '#8f9ba0', '#1f6777'], dusk: ['#33406a', '#eb9a58', '#94582f', '#5f5866', '#21404f'], night: ['#060a1a', '#1c2c4c', '#26324a', '#2a3650', '#0b1c2c'], gold: ['#6b8fa3', '#ffd08a', '#b77d3e', '#7d6a5c', '#2b5a64']
};
Object.values(LIGHT).forEach((a) => a.forEach((h, i) => { a[i] = hex(h); }));
// dark, then a sourceless light on days 1 to 3, with an evening and a morning between the days; the sun only from day 4
const SKY = [[0, 'dark'], [DAWN, 'dark'], [2.3, 'none'], [4.0, 'none'], [4.4, 'dim'], [5.0, 'none'], [8.3, 'none'], [8.8, 'dim'], [9.4, 'none'], [12.7, 'none'], [13.2, 'dim'], [14.0, 'day'], [14.9, 'day'], [15.5, 'dusk'], [16.0, 'night'], [17.3, 'night'], [18.0, 'dusk'], [18.8, 'day'], [21.3, 'day'], [22.0, 'dusk'], [22.7, 'day'], [23.8, 'day'], [25.6, 'gold'], [30, 'gold']];
const SUN = [[13.2, -0.2, 0.2], [14.3, -0.17, 0.195], [15.7, 0.28, -0.06], [17.4, -0.3, -0.06], [18.9, -0.26, 0.13], [21.3, -0.18, 0.195], [22.0, -0.15, 0.2], [23.6, 0.05, 0.19], [25.6, 0.16, 0.1], [30, 0.17, 0.066]];
const MOON = [[13.2, -0.34, -0.06], [15.3, -0.33, -0.05], [16.6, -0.13, 0.15], [17.9, 0.12, 0.195], [30, 0.12, 0.195]];
function along(list, t) { let i = 0; while (i < list.length - 2 && t >= list[i + 1][0]) i++; const a = list[i], b = list[i + 1]; return [a, b, clamp((t - a[0]) / (b[0] - a[0]))]; }

function createDays({ still = false } = {}) {
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); let ratio = Math.min(2, window.devicePixelRatio || 1); R.setPixelRatio(ratio); R.setClearColor(0x000000, 1);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1.35, 0.3, 120), rnd = rand(4242);
  const u = (v) => ({ value: v }), U = { uT: u(0), uStars: u(0), uSunS: u(0), uMoonS: u(0), uCloud: u(0), uTurn: u(0), uLand: u(0), uGreen: u(0), uPlant: u(0), uLife: u(0), uZen: u(new V3()), uHor: u(new V3()), uKey: u(new V3()), uAmb: u(new V3()), uSea: u(new V3()), uKeyD: u(new V3(0, 1, 0)), uSunD: u(new V3(0, 0, -1)), uMoonD: u(new V3(0, 0, -1)) };
  const mat = (vertexShader, fragmentShader, more = {}, opt = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, more), vertexShader, fragmentShader }, opt));
  const mesh = (g, m, order = 0) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));

  /* the sky: air, clouds, sun, moon, and stars that wheel about one point */
  const eye = { uInv: u(new THREE.Matrix4()), uPx: u(0.002) };
  mesh(quad, mat(`varying vec3 vD; uniform mat4 uInv; void main() { vec4 a = uInv * vec4(position.xy, 1.0, 1.0); vD = a.xyz / a.w - cameraPosition; gl_Position = vec4(position.xy, 1.0, 1.0); }`, LIB + `
    varying vec3 vD; uniform float uPx;
    void main() {
      vec3 d = normalize(vD); vec2 q = d.xy / max(0.05, -d.z); vec3 c = dome(q.y);
      if (uStars > 0.01) {
        vec2 o = q - vec2(-0.05, 0.13); float r = length(o), a = atan(o.y, o.x) - uTurn, s = 0.0;
        for (int k = 0; k < 2; k++) { float N = k == 0 ? 58.0 : 96.0, R = r * N, i = floor(R), m = 3.0 + floor(i * 1.3), g = fract(a / 6.28318 + h2(vec2(i, 7.0 + float(k)))) * m, j = floor(g), rr = h2(vec2(i, j + 19.0 * float(k)));
          float y = (fract(R) - 0.25 - 0.5 * h2(vec2(j, i + 3.0))) / N / uPx, x = (fract(g) - 0.55) / m * 6.28318 * r / uPx, tail = (0.05 + 0.25 * rr) * 6.28318 * r / m / uPx * 1.2;
          float head = exp(-(x * x + y * y) * 0.5), run = x < 0.0 ? exp(-y * y * 1.1) * exp(x / max(tail, 1.0)) * 0.4 : 0.0; s += (head * (0.4 + rr) + run * rr) * step(0.35, rr); }
        float milk = fb(q * 5.0 + 3.0) * exp(-pow((q.y - 0.12 - q.x * 0.5) * 7.0, 2.0)); c += uStars * (vec3(0.95, 0.93, 0.85) * s + vec3(0.12, 0.13, 0.2) * milk) * smoothstep(-0.005, 0.07, q.y);
      }
      if (uSunS > 0.0) { vec2 o = q - uSunD.xy / max(0.05, -uSunD.z); float r = length(o); c = 1.0 - (1.0 - min(c, 1.0)) * (1.0 - uSunS * min(vec3(0.94, 0.90, 0.80), vec3(1.0, 0.62, 0.28) * exp(-r * 7.0) * 0.5 + vec3(1.0, 0.85, 0.55) * exp(-r * 24.0) * 0.6)); c = mix(c, vec3(1.0, 0.995, 0.95), uSunS * smoothstep(0.029, 0.026, r)); }
      if (uMoonS > 0.0) { vec2 o = (q - uMoonD.xy / max(0.05, -uMoonD.z)) / 0.026; float r = length(o), lit = smoothstep(-0.25, 0.5, dot(vec3(o, sqrt(max(0.0, 1.0 - r * r))), normalize(vec3(0.45, 0.25, 0.8)))); c += uMoonS * vec3(0.3, 0.38, 0.55) * exp(-r * 0.62) * 0.55; c = mix(c, vec3(0.94, 0.92, 0.84) * (0.86 - 0.3 * smoothstep(0.45, 0.7, vn(o * 2.3 + 4.0))) * (0.1 + 0.9 * lit), uMoonS * smoothstep(1.03, 0.97, r)); }
      if (uCloud > 0.0 && q.y > 0.0) { vec2 p = vec2(q.x * 5.0, q.y * 11.0) + vec2(uT * 0.035, 0.0); float f = fb(p + 0.6 * fb(p * 1.7)), k = smoothstep(0.52, 0.8, f) * smoothstep(0.015, 0.1, q.y) * uCloud, up = fb(p + vec2(0.0, 0.35)); vec3 w = mix(uAmb * 1.12 + uHor * 0.12, uAmb * 0.55 + uKey * 0.8 + uHor * 0.36, clamp(0.55 + (f - up) * 2.6, 0.0, 1.0)); c = mix(c, w, k * 0.86); }
      gl_FragColor = vec4(c + (h2(gl_FragCoord.xy) - 0.5) / 160.0, 1.0);
    }`, eye, { depthTest: false, depthWrite: false }), -10);

  /* the land */
  const NX = 170, NZ = 130, P = [], G = [], I = [], zOf = (k) => mix(Z1, Z0, Math.pow(k / NZ, 1.35));
  for (let k = 0; k <= NZ; k++) for (let i = 0; i <= NX; i++) { const x = mix(X0, X1, i / NX), z = zOf(k), e = 0.04; P.push(x, ground(x, z), z); const n = new V3(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize(); G.push(n.x, n.y, n.z); }
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const a = k * (NX + 1) + i, b = a + NX + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const landG = new THREE.BufferGeometry(); landG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); landG.setAttribute('normal', new THREE.Float32BufferAttribute(G, 3)); landG.setIndex(I);
  // two small maps of the land: its height (for shallows and foam) and the shade under the trees
  const S = 192, hd = new Uint8Array(S * S * 4), shade = document.createElement('canvas'), sg = shade.getContext('2d'); shade.width = shade.height = 256; sg.fillStyle = '#fff'; sg.fillRect(0, 0, 256, 256);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const h = ground(mix(X0, X1, (i + 0.5) / S), mix(Z0, Z1, (j + 0.5) / S)); hd.set([clamp((h + 1.5) / 2) * 255, 0, 0, 255], (j * S + i) * 4); }
  const hTex = new THREE.DataTexture(hd, S, S); hTex.magFilter = hTex.minFilter = THREE.LinearFilter; hTex.needsUpdate = true;
  const sTex = new THREE.CanvasTexture(shade); sTex.flipY = false; sTex.generateMipmaps = false; sTex.minFilter = THREE.LinearFilter;
  const blot = (x, z, r, k = 0.5) => { const px = (x - X0) / (X1 - X0) * 256, py = (z - Z0) / (Z1 - Z0) * 256, a = r / (X1 - X0) * 256, b = r / (Z1 - Z0) * 256 * 0.8; sg.save(); sg.translate(px, py); sg.scale(a, b); const g = sg.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(0,0,0,' + k + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = g; sg.fillRect(-1, -1, 2, 2); sg.restore(); };
  // land that will stand clear of the water starts below it, and comes up unevenly
  const RISE = `float rise(vec2 p) { return smoothstep(0.0, 1.0, uLand * 1.5 - 0.5 * vn(p * 0.55 + 2.0)); } float lift(float y, vec2 p) { return mix(min(y, -0.2 - 0.2 * vn(p)), y, rise(p)); }`;
  const maps = { uShade: u(sTex), uH: u(hTex) };
  mesh(landG, mat(LIB + RISE + `varying vec3 vP, vN; varying float vD, vY; void main() { vec3 p = position; vY = p.y; p.y = lift(p.y, p.xz); vP = p; vN = normal; vec4 m = viewMatrix * vec4(p, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`, LIB + MAP + `
    varying vec3 vP, vN; varying float vD, vY; uniform sampler2D uShade; uniform float uPlant;
    void main() {
      vec3 n = normalize(vN); float a = vn(vP.xz * 9.0), b = vn(vP.xz * 31.0), s = 1.0 - n.y; n = normalize(n + vec3(vn(vP.xz * 22.0) - 0.5, 0.0, vn(vP.zx * 22.0 + 5.0) - 0.5) * 0.35);
      vec3 sand = mix(vec3(0.80, 0.69, 0.50), vec3(0.68, 0.56, 0.39), b), soil = mix(vec3(0.42, 0.30, 0.20), vec3(0.55, 0.40, 0.26), a * 0.6 + b * 0.4), rock = mix(vec3(0.46, 0.42, 0.37), vec3(0.62, 0.55, 0.46), vn(vec2(vP.x * 3.0, vP.y * 16.0)) * 0.7 + b * 0.3);
      vec3 grass = mix(vec3(0.36, 0.45, 0.20), vec3(0.56, 0.58, 0.28), vn(vP.xz * 2.6) * 0.65 + b * 0.35), c = mix(sand, soil, smoothstep(0.05, 0.17, vY + (a - 0.5) * 0.07)); c = mix(c, rock, smoothstep(0.2, 0.42, s + (a - 0.5) * 0.12));
      float g = smoothstep(0.0, 0.16, uGreen * 1.25 - vn(vP.xz * 1.3 + 8.0) * 0.55 - vn(vP.xz * 7.0) * 0.25 - clamp(vY, 0.0, 2.6) * 0.16) * smoothstep(0.07, 0.17, vY + (a - 0.5) * 0.06) * (1.0 - smoothstep(0.34, 0.56, s + (a - 0.5) * 0.2)); c = mix(c, grass, g);
      c = mix(c, vec3(0.93, 0.93, 0.9), smoothstep(1.95, 2.35, vY + (a - 0.5) * 0.5) * smoothstep(0.75, 0.4, s) * uPlant);
      c *= mix(0.5, 1.0, smoothstep(0.35, 1.0, uLand - 0.25 * a)) * mix(0.62, 1.0, smoothstep(-0.02, 0.1, vP.y)) * mix(1.0, texture2D(uShade, landUv(vP.xz)).r, uPlant);   // wet as it comes up
      c = shade(c, n, 0.25);
      if (vP.z > -0.02) { float k = 1.0 - smoothstep(-1.25, 0.0, vP.y) * 0.5; c = mix(c, uSea * 0.55, 0.62 * k + 0.14); }
      gl_FragColor = vec4(far(c, vD), 1.0);
    }`, maps));

  /* the sea: its surface, running to the horizon, and its cut face in front */
  const SP = [], SI = [], sx = 90, sz = 90; for (let k = 0; k <= sz; k++) for (let i = 0; i <= sx; i++) { const z = -Math.pow(k / sz, 2.6) * 95; SP.push((i / sx * 2 - 1) * (6.5 - z * 0.75), 0, z); }
  for (let k = 0; k < sz; k++) for (let i = 0; i < sx; i++) { const a = k * (sx + 1) + i, b = a + sx + 1; SI.push(a, a + 1, b, b, a + 1, b + 1); }
  const seaG = new THREE.BufferGeometry(); seaG.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3)); seaG.setIndex(SI);
  mesh(seaG, mat(LIB + `varying vec3 vP; varying float vD; void main() { vec3 p = position; p.y = wave(p.xz) * smoothstep(-22.0, -1.0, p.z); vP = p; vec4 m = viewMatrix * vec4(p, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`, LIB + MAP + RISE + `
    varying vec3 vP; varying float vD; uniform sampler2D uH;
    void main() {
      vec2 p = vP.xz; float k = 1.0 / (1.0 + vD * 0.09), t = uT * 0.5; vec2 e = vec2(0.02, 0.0);
      vec2 q = p * vec2(2.4, 3.6); float a = fb(q + t), dx = fb(q + e.xy * 6.0 + t) - a, dz = fb(q + e.yx * 6.0 + t) - a; vec3 n = normalize(vec3(-dx * 2.4 * k, 1.0, -dz * 2.4 * k)), v = normalize(cameraPosition - vP);
      vec3 r = reflect(-v, n); float f = 0.05 + 0.95 * pow(1.0 - max(dot(n, v), 0.0), 4.0); vec3 sky = dome(max(0.02, r.y / max(0.2, length(r.xz))));
      float h = texture2D(uH, landUv(p)).r * 2.0 - 1.5; h = p.x < ${X0.toFixed(1)} || p.x > ${X1.toFixed(1)} || p.y < ${Z0.toFixed(1)} ? -1.2 : h; h = mix(-0.7, h, rise(p));
      vec3 deep = mix(uSea, uSea * 1.5 + uAmb * vec3(0.05, 0.22, 0.18), smoothstep(-0.75, -0.02, h)), c = mix(deep, sky, clamp(f, 0.0, 0.82));
      float g = max(dot(r, uKeyD), 0.0); c += uKey * (pow(g, 220.0) * 3.2 + pow(g, 26.0) * 0.32);
      float foam = smoothstep(-0.17, -0.01, h + 0.035 * sin(uT * 1.3 + p.x * 2.0) - 0.05 * vn(p * 6.0)) * smoothstep(0.38, 0.6, vn(p * 13.0 + vec2(uT * 0.25, 0.0)) * 0.6 + 0.4 * vn(p * 5.0 - t)); c = mix(c, uAmb + uKey * 0.75 + 0.06, foam * 0.75 * smoothstep(0.02, 0.4, uLand));
      gl_FragColor = vec4(mix(c, uHor, smoothstep(26.0, 95.0, vD) * 0.75), 1.0);
    }`, maps));
  const faceG = new THREE.PlaneGeometry(16, 1, 160, 1);
  mesh(faceG, mat(LIB + `varying vec2 vP; void main() { vec3 p = position; p.y = p.y > 0.0 ? wave(vec2(p.x, 0.0)) : -2.6; p.z = 0.0; vP = p.xy; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, LIB + `
    varying vec2 vP;
    void main() {
      float top = wave(vec2(vP.x, 0.0)) - vP.y, d = clamp(top / 1.35, 0.0, 1.0); vec3 c = mix(uSea * 1.25 + uAmb * vec3(0.03, 0.13, 0.12), uSea * 0.42, pow(d, 0.75));
      float x = vP.x + top * 0.28, ray = vn(vec2(x * 2.6 + uT * 0.12, uT * 0.18)) * vn(vec2(x * 6.1 - uT * 0.16, 3.0)); c += (uAmb + uKey) * vec3(0.5, 0.8, 0.72) * ray * exp(-d * 2.4) * 0.62;
      float net = abs(vn(vP * vec2(7.0, 10.0) + uT * 0.3) - vn(vP * vec2(9.0, 8.0) - uT * 0.25)); c += (uAmb + uKey) * smoothstep(0.09, 0.0, net) * exp(-d * 7.0) * 0.09;
      c = mix(c, uAmb * 0.75 + uKey * 0.6 + uHor * 0.2, smoothstep(0.028, 0.006, top) * 0.8); gl_FragColor = vec4(c, 1.0);
    }`));

  /* plants */
  const spots = []; { const r = rand(91), keep = (x, z, d) => spots.every((s) => (s.x - x) ** 2 + (s.z - z) ** 2 > d * d);
    // the ones that frame the picture are placed by hand, the rest find their own ground
    [['broad', -2.55, -2.35, 1.5], ['palm', -3.5, -2.7, 1.25], ['palm', 0.62, -4.0, 1.05], ['bush', 1.12, -2.4, 1.35], ['bush', 1.44, -2.38, 1.5], ['cypress', -4.1, -3.7, 1.35], ['cypress', -0.35, -5.6, 1.4], ['cypress', 0.05, -5.8, 1.15], ['broad', -1.2, -5.0, 1.3], ['broad', 0.95, -5.6, 1.1]].forEach(([k, x, z, s]) => spots.push({ k, x, z, s }));
    for (let i = 0; i < 1500 && spots.length < 74; i++) { const x = mix(-6, 3, r()), z = mix(-9, -1.4, Math.sqrt(r())), y = ground(x, z), sl = Math.abs(ground(x + 0.1, z) - y) + Math.abs(ground(x, z + 0.1) - y); if (y < 0.2 || y > 1.5 || sl > 0.13 || (x > 1 && z < -3)) continue; const back = z < -5.2; if (!back && x > -2.2 && x < 2.6) { if (spots.length % 3 || !keep(x, z, 0.4) || Math.abs(x - 1.35) < 0.75 || z > -1.9 && x > 0) continue; spots.push({ k: 'bush', x, z, s: 0.7 + r() * 0.5 }); continue; } if (!keep(x, z, back ? 0.42 : 0.6)) continue; spots.push({ k: back ? ['broad', 'cypress', 'broad'][i % 3] : ['bush', 'broad', 'palm', 'bush'][i % 4], x, z, s: back ? 0.75 + r() * 0.5 : 0.8 + r() * 0.4 }); }
    spots.forEach((s) => blot(s.x + 0.05, s.z, (s.k === 'broad' ? 0.5 : s.k === 'cypress' ? 0.24 : 0.3) * s.s, s.k === 'bush' ? 0.35 : 0.55)); sTex.needsUpdate = true; }
  const plantM = mat(LIB + `attribute vec3 aCol; attribute vec4 aLeaf, iAt; attribute vec3 iHow; uniform float uPlant; varying vec3 vC, vN; varying float vD, vB;
    void main() {
      float g = clamp((uPlant * 1.55 - iHow.y) / 0.55, 0.0, 1.0), up = 1.0 - pow(1.0 - g, 3.0), open = smoothstep(0.3, 0.95, g); vec3 p = mix(position, aLeaf.xyz + (position - aLeaf.xyz) * open, aLeaf.w); p *= up * (1.0 + 0.05 * sin(g * 3.1416));
      float c = cos(iHow.x), s = sin(iHow.x); mat3 r = mat3(c, 0, -s, 0, 1, 0, s, 0, c); p = r * p * iAt.w; float w = p.y * p.y * 0.05; p.x += w * sin(uT * 1.4 + iAt.x * 1.7) + aLeaf.w * 0.006 * sin(uT * 4.0 + position.x * 40.0); p += iAt.xyz;
      vN = r * normal; vC = aCol * iHow.z; vB = aLeaf.w; vec4 m = viewMatrix * vec4(p, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`, LIB + `
    varying vec3 vC, vN; varying float vD, vB; void main() { vec3 n = normalize(vN), c = shade(vC * 1.12, n, 0.5); c += vC * vec3(1.1, 1.0, 0.5) * uKey * vB * clamp(-uKeyD.z, 0.0, 1.0) * 0.4; gl_FragColor = vec4(far(c, vD), 1.0); }`, {}, { side: THREE.DoubleSide });
  ['broad', 'cypress', 'palm', 'bush'].forEach((k, n) => { const g = plant(k, 31 + n * 7), l = spots.filter((s) => s.k === k), at = [], how = []; l.forEach((s) => { at.push(s.x, ground(s.x, s.z), s.z, s.s); how.push(rnd() * TAU, clamp(0.12 + (-s.z - 1.5) * 0.06 + rnd() * 0.35) * 0.95, 0.88 + rnd() * 0.24); }); g.setAttribute('iAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('iHow', new THREE.InstancedBufferAttribute(new Float32Array(how), 3)); g.instanceCount = l.length; mesh(g, plantM); });
  { // grass and small flowers over the near meadow
    const g = new THREE.InstancedBufferGeometry(), at = [], how = [], r = rand(12); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.3, 0.55, 0, 0.3, 0.55, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    const bloom = ['#e8c95c', '#e7dcc8', '#c9694a', '#a78bb4'].map(hex), gr = ['#6d8239', '#838f45', '#59703a', '#9a9a52'].map(hex); for (let i = 0; i < 9000 && at.length < 3400 * 4; i++) { const x = mix(-5.2, 3, r()), z = mix(-5, -1.2, Math.pow(r(), 0.7)), y = ground(x, z); if (y < 0.17 || y > 0.75) continue; const f = r() < 0.07, c = f ? bloom[Math.floor(r() * 4)] : gr[Math.floor(r() * 4)]; at.push(x, y - 0.005, z, f ? -1 : 0.045 + r() * 0.06); how.push(c[0], c[1], c[2], r() * 0.8); }
    g.setAttribute('iAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('iHow', new THREE.InstancedBufferAttribute(new Float32Array(how), 4)); g.instanceCount = at.length / 4;
    mesh(g, mat(LIB + `attribute vec4 iAt, iHow; uniform float uPlant; varying vec3 vC; varying float vD, vH; void main() { float g = smoothstep(0.0, 0.35, uPlant * 1.3 - iHow.w), f = step(iAt.w, 0.0), h = mix(iAt.w, 0.034, f), a = iHow.w * 40.0; vec3 p = vec3(position.x * mix(0.013, 0.034, f), position.y * h + f * 0.055, 0.0) * g; p.x += position.y * position.y * h * (0.5 * sin(a) + 0.18 * sin(uT * 1.8 + iAt.x * 3.0)); p += iAt.xyz; vC = iHow.rgb; vH = mix(position.y, 1.0, f); vec4 m = viewMatrix * vec4(p, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`, LIB + `
      varying vec3 vC; varying float vD, vH; void main() { vec3 c = shade(vC, normalize(vec3(0.0, 1.0, 0.35)), 0.5) * (0.6 + 0.5 * vH) + vC * uKey * vH * clamp(-uKeyD.z, 0.0, 1.0) * 0.35; gl_FragColor = vec4(far(c, vD), 1.0); }`, {}, { side: THREE.DoubleSide })); }

  /* living things */
  const swim = (n, seed, size, y, z, x, v, cols) => { const r = rand(seed), at = [], how = [], col = []; for (let i = 0; i < n; i++) { at.push(x[0] + (x[1] - x[0]) * r(), mix(y[0], y[1], r()), mix(z[0], z[1], r()), size * (0.75 + r() * 0.5)); how.push(v * (0.9 + r() * 0.2), r() * TAU); const c = hex(cols[Math.floor(r() * cols.length)]); col.push(...c); } return [at, how, col]; };
  const herd = (g, sets) => { const j = (k) => new Float32Array(sets.flatMap((s) => s[k])); g.setAttribute('iAt', new THREE.InstancedBufferAttribute(j(0), 4)); g.setAttribute('iHow', new THREE.InstancedBufferAttribute(j(1), 2)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(j(2), 3)); g.instanceCount = sets.reduce((a, s) => a + s[1].length / 2, 0); return g; };
  const HEAD = LIB + 'attribute vec3 aCol; attribute vec4 aJ; varying vec3 vC, vN; varying float vD, vY; ';
  const fish = mesh(herd(fishGeo(), [swim(26, 3, 0.2, [-0.62, -0.24], [0.12, 0.4], [-3.4, -7.4], 1.35, ['#d98a4a', '#e0a65c', '#c96f42']), swim(20, 8, 0.15, [-1.0, -0.62], [0.2, 0.5], [3.4, 6.8], -1.05, ['#b9c9c4', '#9db7bb', '#d8d8c4']), swim(9, 15, 0.3, [-0.8, -0.35], [0.1, 0.3], [-5.5, -11], 1.1, ['#6f8f8a', '#c3b06a'])]), mat(HEAD + `attribute vec4 iAt; attribute vec2 iHow; attribute vec3 iCol; uniform float uLife;
    void main() { float s = sign(iHow.x); vec3 p = position; float w = sin(p.x * 5.0 + uLife * 13.0 + iHow.y) * (0.12 - 0.16 * p.x); p.z += w * 0.5; p.x *= 1.0 - 0.06 * abs(w); p *= iAt.w; p.xz *= s; vec3 o = vec3(iAt.x + iHow.x * uLife, iAt.y + 0.05 * sin(uLife * 1.6 + iHow.y), iAt.z); p += o; vN = normal * vec3(s, 1, 1); vC = aCol * iCol; vY = p.y; vec4 m = viewMatrix * vec4(p, 1.0); vD = p.z; gl_Position = projectionMatrix * m; }`, LIB + `
    varying vec3 vC, vN; varying float vD, vY; void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float up = 0.75 + 0.45 * n.y; vec3 c = vC * (uAmb + uKey * 0.8) * up; c += (uAmb + uKey) * pow(max(0.0, n.y), 6.0) * 0.25; float k = clamp(0.2 - vY * 0.34 + (0.5 - vD) * 0.35, 0.0, 0.75); gl_FragColor = vec4(mix(c, uSea * 0.85, k), 1.0); }`, {}, { side: THREE.DoubleSide }));
  const whaleAt = u(0), whale = mesh(whaleGeo(), mat(HEAD + `uniform float uSwim; void main() { vec3 p = position * vec3(1.0, 1.0, 0.45); float b = 0.3 - p.x; p.y += sin(uSwim * 2.3 + p.x * 1.6) * 0.055 * b * b - p.x * 0.05; p *= vec3(-0.92, 0.92, -0.92); vN = normal * vec3(-1, 1, -1); vC = mix(aCol, vec3(0.62, 0.68, 0.66), smoothstep(-0.25, -0.7, normal.y)); p += vec3(4.6 - uSwim * 1.16, -0.66 + 0.07 * sin(uSwim * 0.9), 0.05); vY = p.y; vec4 m = viewMatrix * vec4(p, 1.0); vD = 0.0; gl_Position = projectionMatrix * m; }`, LIB + `
    varying vec3 vC, vN; varying float vD, vY; void main() { vec3 n = normalize(vN); float net = abs(vn(gl_FragCoord.xy * 0.03 + uT * 0.4) - vn(gl_FragCoord.yx * 0.035 - uT * 0.3)); vec3 c = vC * (uAmb + uKey * 0.7) * (0.75 + 0.5 * n.y) + (uAmb + uKey) * smoothstep(0.1, 0.0, net) * max(0.0, n.y) * 0.12; gl_FragColor = vec4(mix(c, uSea * 0.7, 0.4), 1.0); }`, { uSwim: whaleAt }, { side: THREE.DoubleSide }));
  const flock = (() => { const r = rand(23), at = [], how = [], col = []; for (let i = 0; i < 11; i++) { const k = Math.ceil(i / 2), s = i % 2 ? 1 : -1; at.push(4.6 + k * 0.36 + r() * 0.08, 1.95 + s * k * 0.09 + r() * 0.05, -3.2 - s * k * 0.35, 0.17); how.push(-1.28, r() * 1.5); col.push(...hex('#f3ecdc')); } for (let i = 0; i < 9; i++) { at.push(-4.8 - r() * 2.2, 1.2 + r() * 0.75, -2 - r() * 2.4, 0.13 + r() * 0.04); how.push(1.0 + r() * 0.2, r() * TAU); col.push(...hex(['#b5512f', '#3f5a70', '#c99a3e'][i % 3])); } return [at, how, col]; })();
  const birds = mesh(herd(birdGeo(), [flock]), mat(HEAD + `attribute vec4 iAt; attribute vec2 iHow; attribute vec3 iCol; uniform float uAir; void main() { float s = sign(iHow.x), f = sin(uAir * 10.0 + iHow.y * 3.0) * 0.75 + 0.12; vec3 p = position; if (aJ.w > 1.5) { float a = f * min(1.0, abs(p.z) * 1.4); p.y += sin(a) * abs(p.z); p.z *= cos(a); } p.y -= f * 0.06; p *= iAt.w; p.xz *= s; p += vec3(iAt.x + iHow.x * uAir, iAt.y + 0.05 * sin(uAir * 1.3 + iHow.y), iAt.z); vN = normal * vec3(s, 1, 1); vC = aCol * iCol; vY = p.y; vec4 m = viewMatrix * vec4(p, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`, LIB + `
    varying vec3 vC, vN; varying float vD, vY; void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(far(shade(vC, n, 0.6), vD), 1.0); }`, { uAir: u(0) }, { side: THREE.DoubleSide }));

  // land animals and the two people: each comes up out of the ground, darker while it is still earth
  const beastV = HEAD + `varying float vG; uniform float uUp, uGait, uSoft, uTall; void main() { vec3 p = position, n = normal; if (aJ.w > 0.5) { float a = sin((uGait + aJ.z) * 6.28318) * 0.42 * uSoft, c = cos(a), s = sin(a); p.xy -= aJ.xy; p.xy = mat2(c, s, -s, c) * p.xy; n.xy = mat2(c, s, -s, c) * n.xy; p.xy += aJ.xy; } p.y += uSoft * 0.006 * sin(uGait * 12.566); p.y -= (1.0 - uUp) * uTall; vC = aCol; vY = position.y; vN = normalize((modelMatrix * vec4(n, 0.0)).xyz); vG = (modelMatrix * vec4(p, 1.0)).y; vec4 m = modelViewMatrix * vec4(p, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`;
  const beastF = LIB + `varying float vG; uniform float uUp, uRim, uShow, uFloor; varying vec3 vC, vN; varying float vD, vY; void main() { vec3 n = normalize(vN); if (h2(floor(gl_FragCoord.xy * 0.5)) > uShow || (uUp < 0.999 && vG < uFloor)) discard; vec3 c = shade(mix(vec3(0.42, 0.30, 0.19), vC, smoothstep(0.55, 1.0, uUp)), n, 0.35) * (0.62 + 0.38 * smoothstep(0.0, 0.35, vY)); c += (uKey * 1.1 + vec3(1.0, 0.72, 0.36) * uRim * 0.5) * pow(1.0 - abs(n.z), 2.6) * (0.35 + uRim) * smoothstep(-0.6, 0.7, n.y + 0.3); gl_FragColor = vec4(far(c, vD), 1.0); }`;
  const shadowG = new THREE.CircleGeometry(1, 20); shadowG.rotateX(-Math.PI / 2);
  const cast = (kind, x, z, s, face, speed, born) => { const q = { uUp: u(0), uGait: u(rnd()), uSoft: u(0), uRim: u(0), uShow: u(1), uFloor: u(0), uTall: u({ elephant: 1.1, giraffe: 1.8, deer: 0.98, lion: 0.65, sheep: 0.42, ox: 0.78 }[kind] || 0) }, m = mesh(BEASTS[kind](), mat(beastV, beastF, q)); m.scale.setScalar(s); const sh = mesh(shadowG, mat('varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', 'varying vec2 vP; uniform float uUp; void main() { float a = 1.0 - length(vP); gl_FragColor = vec4(0.07, 0.05, 0.03, a * a * 0.62 * uUp); }', { uUp: q.uUp }, { transparent: true, depthWrite: false }), 1); return { kind, x, z, s, face, speed, born, q, m, sh }; };
  const D6 = START[5], ANIMALS = [cast('elephant', -1.35, -3.5, 0.92, 0.12, 0.1, D6 + 0.3), cast('giraffe', -0.1, -4.5, 0.84, -0.2, 0.07, D6 + 0.75), cast('lion', -0.75, -1.95, 0.74, 0.25, 0.11, D6 + 1.3), cast('deer', 0.35, -2.85, 0.74, 0.35, 0.09, D6 + 1.0), cast('ox', -2.05, -2.35, 0.7, 0.05, 0.08, D6 + 1.6), cast('sheep', 0.05, -1.95, 0.66, 0.5, 0.05, D6 + 1.9), cast('sheep', 0.38, -2.2, 0.6, 2.6, 0.04, D6 + 2.15), cast('sheep', 0.3, -1.78, 0.52, 0.2, 0.045, D6 + 2.35), cast('elephant', -2.15, -4.2, 0.6, 0.3, 0.1, D6 + 1.2)];
  const MAN = D6 + 3.0, WOMAN = D6 + 3.9, PX = 1.42, PZ = -2.6, PEOPLE = [cast('man', PX, PZ, 0.6, 0, 0, MAN), cast('woman', PX - 0.257, PZ, 0.6, 0, 0, WOMAN)];

  /* specks of light: over the deep on day 1, and drawing together where the man and the woman will stand */
  const pix = u(1), motes = (n, seed, vs, more) => { const r = rand(seed), a = new Float32Array(n * 4), g = new THREE.BufferGeometry(); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4)); const m = new THREE.Points(g, mat('attribute vec4 aR; varying float vA; uniform float uT, uAt, uPix; ' + vs, 'varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.86, 0.58) * vA * (exp(-r * r * 5.0) - 0.007), 1.0); }', Object.assign({ uAt: u(0), uPix: pix }, more), { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 30; scene.add(m); return m; };
  const spark = motes(130, 61, `void main() { float g = uAt; vec2 o = (aR.xy * 2.0 - 1.0) * vec2(1.05); vec2 p = o * (0.94 + 0.05 * g) + 0.02 * vec2(sin(uT * 0.9 + aR.z * 40.0), cos(uT * 0.7 + aR.w * 40.0)); vA = smoothstep(0.02, 0.3, g) * (0.35 + 0.65 * aR.z) * (0.6 + 0.4 * sin(uT * 3.0 + aR.w * 50.0)) * (1.0 - smoothstep(1.6, 2.4, g)); gl_Position = vec4(p, 0.0, 1.0); gl_PointSize = uPix * (3.0 + 9.0 * aR.w * aR.w); }`);
  const dust = PEOPLE.map((p, i) => motes(90, 70 + i, `uniform vec3 uFoot; void main() { float k = clamp(uAt * 1.35 - aR.w * 0.35, 0.0, 1.0), e = k * k * (3.0 - 2.0 * k), a = aR.x * 6.28318 + (1.0 - e) * 3.4; float r = mix(0.5 + 0.35 * aR.y, 0.07, e); vec3 p = uFoot + vec3(cos(a) * r, mix(0.02, 0.6 * aR.z, e), sin(a) * r * 0.6); vA = smoothstep(0.0, 0.25, k) * (1.0 - smoothstep(0.82, 1.45, uAt)) * 0.75; vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = uPix * (2.5 + 4.0 * aR.y) * 8.0 / -m.z; }`, { uFoot: u(new V3(p.x, ground(p.x, p.z), p.z)) }));

  /* the deep: before there is a sky there is only this, a dark wet something with no edge and no shape.
     Light passes into it, is parted from the dark, and then the whole body of it opens along one line. */
  const D = { uRes: u(new THREE.Vector2(1.35, 1)), uLine: u(0.5), uGlow: u(0), uPart: u(0), uOpen: u(0), uFall: u(1), uVeil: u(0) };
  const deep = mesh(quad, mat('varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }', LIB + `
    varying vec2 vP; uniform vec2 uRes; uniform float uLine, uGlow, uPart, uOpen, uFall, uVeil;
    float H(vec2 p) { vec2 w = vec2(fb(p * 0.9 + uT * 0.07), fb(p * 0.9 + 5.2 - uT * 0.06)); return fb(p + 2.3 * w + vec2(0.0, uT * 0.05)); }
    void main() {
      vec2 p = vP * vec2(uRes.x, 1.0) * 1.25; float h = H(p), e = 0.035; vec3 n = normalize(vec3(h - H(p + vec2(e, 0.0)), h - H(p + vec2(0.0, e)), 0.055)); float w = fb(vec2(vP.x * 2.2, uT * 0.22)) - 0.47;
      // before the light: only a wet gleam, enough to tell that something is there
      vec3 c = vec3(0.010, 0.016, 0.021) + vec3(0.05, 0.08, 0.10) * h * h * 0.7 + vec3(0.12, 0.17, 0.20) * pow(max(dot(n, normalize(vec3(-0.35, 0.75, 0.55))), 0.0), 14.0) * 0.8;
      // it comes from no one place: the water itself begins to shine, everywhere at once
      float on = smoothstep(0.0, 0.55, uGlow * 1.7 - (1.0 - h) * 1.15), burst = (0.1 + 0.36 * h) * smoothstep(0.1, 0.5, uGlow) * (1.0 - smoothstep(0.5, 1.0, uGlow));
      float side = smoothstep(-0.34, 0.34, -vP.x + 0.55 * w + 0.35 * (h - 0.5)); on *= mix(1.0, side, uPart);
      vec3 l = mix(vec3(0.42, 0.62, 0.64), vec3(0.99, 0.94, 0.80), smoothstep(0.22, 0.78, h + 0.22 * n.y)) + vec3(1.0, 0.95, 0.8) * pow(max(dot(n, normalize(vec3(0.1, 0.6, 0.8))), 0.0), 22.0) * 0.35; c = mix(c, l, on) + vec3(1.0, 0.88, 0.62) * burst;
      // day 2: apart
      float lo = uLine - 0.02 * uOpen + 0.07 * w * (1.0 - uOpen), hi = uLine + uOpen * 1.6 * (1.0 + 0.55 * w) + 0.05 * w + 0.16 * (h - 0.5) * smoothstep(0.0, 0.3, uOpen), a = 1.0;
      if (uOpen > 0.001) { float under = vP.y < lo ? uFall : 0.0, q = vP.y - hi, over = smoothstep(-0.004, 0.012 + 0.3 * uOpen, q) * (1.0 - smoothstep(0.35, 0.8, uOpen)); float rim = exp(-abs(q) * 34.0) * step(0.0, q) + exp(-abs(vP.y - lo) * 34.0) * step(vP.y, lo) * uFall; c = mix(c, mix(vec3(0.93, 0.94, 0.90), vec3(0.62, 0.71, 0.73), h), smoothstep(0.1, 0.65, uOpen) * step(lo, vP.y)); c = mix(c, uSea * (0.7 + 0.8 * h), smoothstep(0.1, 0.6, uOpen) * step(vP.y, lo)); c += rim * vec3(0.6, 0.62, 0.56) * (1.0 - uOpen); a = max(under, over); }
      c = mix(c, vec3(0.010, 0.016, 0.021), uVeil); gl_FragColor = vec4(c + (h2(gl_FragCoord.xy) - 0.5) / 160.0, a * (uVeil > 0.0 ? uVeil : 1.0));
    }`, D, { transparent: true, depthTest: false, depthWrite: false }), 20);

  /* ── one moment ── */
  let c0 = 0, t = 0, run = 0, w0 = 0, h0 = 0; const look = new V3(), dir = (o, a, b) => o.set(a, b, -1).normalize();
  const tone = (o, i, a, b, k) => { const p = LIGHT[a][i], q = LIGHT[b][i]; o.set(mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)); };
  function pose() {
    const alive = Math.max(0, c0 - STARTS[4]) * 0.775;
    U.uT.value = run + 40; let [a, b, k] = along(SKY, t); k = smooth(k); [U.uZen, U.uHor, U.uKey, U.uAmb, U.uSea].forEach((o, i) => tone(o.value, i, a[1], b[1], k));
    let s = along(SUN, t); const sx = mix(s[0][1], s[1][1], smooth(s[2])), sy = mix(s[0][2], s[1][2], smooth(s[2])); dir(U.uSunD.value, sx, sy); s = along(MOON, t); const mx = mix(s[0][1], s[1][1], s[2]), my = mix(s[0][2], s[1][2], s[2]); dir(U.uMoonD.value, mx, my);
    U.uSunS.value = step(13.35, 14.1, t) * step(-0.05, -0.01, sy); U.uMoonS.value = step(15.0, 16.0, t) * (1 - step(17.5, 18.1, t)); U.uStars.value = step(15.5, 16.2, t) * (1 - step(17.4, 18.0, t)); U.uTurn.value = -1.5 * step(14.6, 18.4, t);
    // light from nowhere in particular until there is a sun; then from the sun, or the moon by night. The light on things comes from higher and nearer than the disc, so faces are not lost.
    const night = U.uMoonS.value * step(15.7, 16.1, t) * (1 - step(17.3, 17.7, t)), on = step(13.4, 14.2, t), g = step(24, 25.8, t); look.set(mix(sx, mx, night) * 3, Math.max(0.08, mix(sy, my, night)) * mix(4.2, 2.2, g) + 0.12, mix(0.35, -0.8, g)).normalize(); U.uKeyD.value.set(0.1, 1, 0.45).normalize().lerp(look, on).normalize();
    U.uCloud.value = step(4.9, 6.3, t) * mix(1, 0.55, night); U.uLand.value = clamp((t - 8.5) / 2.5); U.uGreen.value = step(10.0, 12.5, t); U.uPlant.value = clamp((t - 10.3) / 4.2); U.uLife.value = alive;
    fish.visible = whale.visible = t > START[4]; birds.visible = alive > 1.6; birds.material.uniforms.uAir.value = Math.max(0, alive - 1.6); whaleAt.value = Math.max(0, alive - 0.9);
    const v = new V3(); [...ANIMALS, ...PEOPLE].forEach((c) => {
      const d = t - c.born, up = c.speed ? smooth(d / 1.15) : 1, on = c.speed ? d > 0 : t > c.born; c.m.visible = c.sh.visible = on; if (!on) return; const go = c.speed * Math.max(0, d - 0.9) * step(0.9, 1.7, d), x = c.x + Math.cos(c.face) * go, z = c.z + Math.sin(-c.face) * go * 0.5, y = ground(x, z);
      c.m.position.set(x, y - 0.006, z); c.m.rotation.y = c.face; c.q.uFloor.value = y - 0.01; c.q.uUp.value = 0.02 + 0.98 * up; c.q.uSoft.value = c.speed ? step(0.9, 1.5, d) : 0; c.q.uGait.value = c.x * 3 + Math.max(0, d) * c.speed / c.s * 3.2; c.q.uRim.value = c.speed ? g * 0.15 : 0.85 * step(0.2, 1.4, d); c.q.uShow.value = c.speed ? 1 : step(0.35, 1.15, d); if (!c.speed) c.q.uUp.value = 1;
      c.sh.position.set(x, y + 0.012, z); v.set(ground(x - 0.1, z) - ground(x + 0.1, z), 0.2, ground(x, z - 0.1) - ground(x, z + 0.1)).normalize(); c.sh.quaternion.setFromUnitVectors(new V3(0, 1, 0), v); const q = c.speed ? c.s * (c.kind === 'deer' || c.kind === 'giraffe' ? 0.34 : 0.45) : 0.13; c.sh.scale.set(q, 1, q * 0.5);
    });
    dust.forEach((m, i) => { const q = (t - PEOPLE[i].born + 0.35) / 1.3; m.visible = q > 0 && q < 1.5; m.material.uniforms.uAt.value = q; });
    // the deep, and the soft dark that closes the round
    const veil = step(28.7, 29.85, t); deep.visible = t < 8.3 || veil > 0; D.uVeil.value = veil; D.uGlow.value = veil ? 0 : clamp((t - DAWN) / 1.5); D.uPart.value = step(2.6, 3.5, t) * (1 - step(4.15, 4.75, t)); D.uOpen.value = veil ? 0 : Math.pow(step(4.55, 8.3, t), 1.05); D.uFall.value = 1 - step(5.5, 6.9, t); spark.visible = t > DAWN && t < 5; spark.material.uniforms.uAt.value = (t - DAWN) / 1.3;
    // the eye: a slow drift in, then close behind the two at the end
    const near = step(24.9, 28.4, t), z = mix(8.9, 8.1, c0 / LOOP), sway = still ? 0 : Math.sin(c0 * 0.21) * 0.16; cam.position.set(mix(sway - 0.1, 0.98, near), mix(0.98, 0.93, near), mix(z, 3.0, near)); look.set(mix(sway * 0.4 - 0.1, 1.16, near), mix(0.74, 0.82, near), mix(0, -2.6, near)); cam.lookAt(look); cam.updateMatrixWorld();
    eye.uInv.value.copy(cam.projectionMatrix).invert().premultiply(cam.matrixWorld); D.uLine.value = v.set(cam.position.x, cam.position.y, cam.position.z - 90).project(cam).y;
  }
  const api = { canvas, onday: null }; let shown = -2, raf = 0, last = 0, wants = !still, seen = true, slow = 0, frames = 0;
  const day = () => { let i = 5; while (i >= 0 && t < START[i]) i--; return i; };              // -1 is the beginning
  function draw() { pose(); R.render(scene, cam); const d = day(); if (d !== shown) { shown = d; if (api.onday) api.onday(d); } if (api.onframe) api.onframe(c0); }
  function fit() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false; w0 = w; h0 = h; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 1.3 ? 2 * Math.atan(Math.tan(15 * Math.PI / 180) * 1.3 / (w / h)) * 180 / Math.PI : 30; cam.updateProjectionMatrix(); D.uRes.value.set(w / h, 1); eye.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / (h * ratio) * Math.max(1, ratio * 0.62); pix.value = ratio * h / 260; return true; }
  function tick(ms) {
    if (!canvas.isConnected) { raf = 0; return; } raf = requestAnimationFrame(tick); const dt = (ms - last) / 1000; if (dt < 0.015) return; last = ms; const s = Math.min(dt, 0.4);                                    // keeps to the clock, even when pictures come slowly
    c0 = (c0 + s) % LOOP; t = score(c0); run += s; draw();
    if (++frames > 10 && dt < 0.25) { slow = mix(slow, dt, 0.08); if (slow > 0.036 && ratio > 1) { ratio = Math.max(1, ratio - 0.5); R.setPixelRatio(ratio); fit(); slow = 0; frames = 0; } }        // a slow device gets a lighter picture first
  }
  function go() { cancelAnimationFrame(raf); raf = 0; if (!wants || !seen || document.hidden || !canvas.isConnected || !canvas.clientWidth) return; last = performance.now(); frames = 0; slow = 0; raf = requestAnimationFrame(tick); }
  new ResizeObserver(() => { if (canvas.clientWidth === w0 && canvas.clientHeight === h0) return; if (fit()) { draw(); if (!raf) go(); } }).observe(canvas);
  new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; go(); }).observe(canvas); document.addEventListener('visibilitychange', go);
  return Object.assign(api, {
    put(el) { el.appendChild(canvas); seen = true; shown = -2; if (fit()) draw(); go(); }, play() { wants = true; go(); }, pause() { wants = false; go(); }, playing: () => wants, time: () => c0, day,
    at(v) { c0 = ((v % LOOP) + LOOP) % LOOP; t = score(c0); draw(); }, to(i) { api.at(wants ? STARTS[i] : clockOf(BEST[i])); go(); }, best: BEST.map(clockOf), stats: () => ({ tris: R.info.render.triangles, calls: R.info.render.calls, ratio, slow })
  });
}
export { createDays, LOOP, STARTS as START };
