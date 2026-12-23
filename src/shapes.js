// 形體：每一個都是同樣數量的點。索引順序沿著空間排好，所以從一個形體變成下一個時，相鄰的點會一起走。
const TAU = Math.PI * 2;
export const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
const half = (v) => { // float → half float
  f32[0] = v; const x = u32[0], s = (x >> 16) & 0x8000; let e = ((x >> 23) & 255) - 112; const m = (x >> 13) & 1023;
  if (e <= 0) return s; if (e > 30) return s | 0x7bff; return s | (e << 10) | m;
};
const spread = (x) => { x &= 1023; x = (x | (x << 16)) & 0x030000ff; x = (x | (x << 8)) & 0x0300f00f; x = (x | (x << 4)) & 0x030c30c3; return (x | (x << 2)) & 0x09249249; };

export function makeKit(size) {
  const N = size * size, r = rng(7), perm = new Uint32Array(N);
  for (let i = 0; i < N; i++) perm[i] = i;
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  // P：xyz ＋ 亮度；A：法線 ＋ 色彩位置
  const blank = () => ({ P: new Uint16Array(N * 4), A: new Uint8Array(N * 4) });
  const put = (o, k, x, y, z, l, nx, ny, nz, c) => {
    const i = perm[k] * 4;
    o.P[i] = half(x); o.P[i + 1] = half(y); o.P[i + 2] = half(z); o.P[i + 3] = half(l);
    o.A[i] = nx * 127.5 + 127.5; o.A[i + 1] = ny * 127.5 + 127.5; o.A[i + 2] = nz * 127.5 + 127.5; o.A[i + 3] = c * 255;
  };
  function procedural(fn, seed) {
    const g = rng(seed), d = new Float32Array(N * 8), v = [0, 0, 0, 1, 0, 0, 1, 0];
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < N; i++) { fn(g, v, i / N); d.set(v, i * 8); for (let k = 0; k < 3; k++) { if (v[k] < lo) lo = v[k]; if (v[k] > hi) hi = v[k]; } }
    const keys = new Float64Array(N), q = 1023 / (hi - lo || 1);
    for (let i = 0; i < N; i++) { const b = i * 8; keys[i] = (spread((d[b] - lo) * q) + spread((d[b + 1] - lo) * q) * 2 + spread((d[b + 2] - lo) * q) * 4) * 1048576 + i; }
    keys.sort();
    const o = blank();
    for (let k = 0; k < N; k++) { const b = (keys[k] % 1048576) * 8; put(o, k, d[b], d[b + 1], d[b + 2], d[b + 3], d[b + 4], d[b + 5], d[b + 6], d[b + 7]); }
    return o;
  }
  async function scanned(url) {
    const res = await fetch(url); if (!res.ok) throw new Error(url);
    const raw = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const M = raw.length / 9, X = [0, 1, 2].map((a) => { const out = new Float32Array(M); let acc = 0; for (let i = 0; i < M; i++) { const z = raw[a * 2 * M + i] | (raw[(a * 2 + 1) * M + i] << 8); acc += (z >>> 1) ^ -(z & 1); out[i] = acc / 2047.5 - 1; } return out; });
    const o = blank(), g = rng(3);
    for (let k = 0; k < N; k++) {
      const i = Math.min(M - 1, Math.floor((k * M) / N)), j = 0.0022;
      let nx = raw[6 * M + i] / 31.5 - 1, ny = raw[7 * M + i] / 31.5 - 1; const nz = 1 - Math.abs(nx) - Math.abs(ny);
      if (nz < 0) { const t = nx; nx = (1 - Math.abs(ny)) * (nx >= 0 ? 1 : -1); ny = (1 - Math.abs(t)) * (ny >= 0 ? 1 : -1); }
      const l = Math.hypot(nx, ny, nz) || 1;
      put(o, k, X[0][i] + (g() - 0.5) * j, X[1][i] + (g() - 0.5) * j, X[2][i] + (g() - 0.5) * j, raw[8 * M + i] / 31, nx / l, ny / l, nz / l, 0);
    }
    return o;
  }
  return { N, procedural, scanned };
}

const nrm = (g) => { let s = 0; for (let i = 0; i < 4; i++) s += g(); return (s - 2) * 1.732; };
const set = (v, ...a) => { for (let i = 0; i < 8; i++) v[i] = a[i]; };
export const ARM = [0.52, 0, 0.3]; // 我們在星系裡的位置
export const FIELD_C = [0, 0, 0], FIELD_ME = [31, 17, 0]; // 眾多的眼睛排成另一隻眼睛；祂在裡面的位置

export const shapes = {
  dot: (g, v) => set(v, nrm(g) * 0.004, nrm(g) * 0.004, nrm(g) * 0.004, 0, 0, 0, 1, 0),

  // 許多星系：沿著看不見的絲線聚集
  web: (() => {
    const g0 = rng(21), nodes = Array.from({ length: 130 }, () => [(g0() - 0.5) * 9, (g0() - 0.5) * 5.4, (g0() - 0.5) * 9]);
    const links = []; nodes.forEach((a, i) => nodes.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), j]).sort((p, q) => p[0] - q[0]).slice(1, 4).forEach((e) => links.push([i, e[1]])));
    const gal = Array.from({ length: 900 }, () => { const l = links[Math.floor(g0() * links.length)], t = g0(), a = nodes[l[0]], b = nodes[l[1]]; const th = g0() * TAU, ph = Math.acos(g0() * 2 - 1);
      return { c: a.map((x, k) => x + (b[k] - x) * t + nrm(g0) * 0.09), s: 0.02 + g0() ** 5 * 0.2, u: [Math.cos(th), Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph)], w: [-Math.sin(th), Math.cos(th) * Math.cos(ph), Math.cos(th) * Math.sin(ph)], k: g0(), sp: g0() < 0.6 }; });
    return (g, v) => {
      if (g() < 0.42) { const l = links[Math.floor(g() * links.length)], t = g(), a = nodes[l[0]], b = nodes[l[1]], w = 0.05 + 0.1 * Math.sin(t * Math.PI); set(v, a[0] + (b[0] - a[0]) * t + nrm(g) * w, a[1] + (b[1] - a[1]) * t + nrm(g) * w, a[2] + (b[2] - a[2]) * t + nrm(g) * w, 0.1 + g() * 0.25, 0, 0, 1, 0.75 + g() * 0.25); return; }
      const q = gal[Math.floor(g() ** 1.5 * gal.length)], r = -Math.log(1 - g() * 0.97) * 0.3, arm = q.sp ? (g() < 0.5 ? 0 : Math.PI) + r * 5 + nrm(g) * 0.35 : g() * TAU, x = Math.cos(arm) * r * q.s, y = Math.sin(arm) * r * q.s;
      set(v, q.c[0] + q.u[0] * x + q.w[0] * y, q.c[1] + q.u[1] * x + q.w[1] * y, q.c[2] + q.u[2] * x + q.w[2] * y, 0.35 + 0.65 * Math.exp(-r * 3), 0, 0, 1, q.sp ? 0.3 + r * 0.6 : q.k * 0.25);
    };
  })(),

  galaxy: (g, v) => {
    const k = g(); let x, y, z, c, l;
    if (k < 0.2) { const a = 0.6; const bx = nrm(g) * 0.13, bz = nrm(g) * 0.05; x = bx * Math.cos(a) - bz * Math.sin(a); z = bx * Math.sin(a) + bz * Math.cos(a); y = nrm(g) * 0.04; c = 0; l = 0.75; }
    else {
      const arms = k < 0.82, r = arms ? 0.16 + 0.95 * g() ** 0.85 : Math.min(1.2, -Math.log(1 - g() * 0.98) * 0.3), A = Math.floor(g() * 4), w = (A % 2 ? 0.3 : 0.19) * (0.4 + 1.5 * g() ** 2);
      const th = arms ? 0.6 + Math.log(r / 0.16) / 0.26 + (A * TAU) / 4 + nrm(g) * w * (0.6 + 0.5 / (r + 0.4)) : g() * TAU;
      x = Math.cos(th) * r; z = Math.sin(th) * r; y = nrm(g) * 0.014 * (1.3 - r * 0.6); c = arms ? (g() < 0.12 ? 0.35 : 0.75 + g() * 0.25) : 0.15 + r * 0.4; l = (arms ? 0.6 + 0.9 * Math.max(0, Math.sin(th * 7 + r * 19) * Math.sin(r * 31 - th * 3)) : 0.35) * (0.12 + 1.3 * g() ** 3) * (1.2 - r * 0.6);
    }
    set(v, x, y, z, l, 0, 1, 0, c);
  },

  // 祈禱：往上升的火花，越高越稀
  sparks: (g, v) => { const y = g() ** 1.7, w = 0.05 + y * 0.9; set(v, nrm(g) * w, y * 7 - 1, nrm(g) * w * 0.8, (1 - y) * (g() < 0.045 ? 2.6 : 0.09), 0, 0, 1, g()); },

  // 眼睛：放射狀的虹膜纖維、空的瞳孔、帶血絲的眼白
  eye: (g, v) => {
    const k = g(), IR = 0.6, PU = 0.23;
    if (k < 0.72) {
      const a = Math.floor(g() * 520) / 520 * TAU + nrm(g) * 0.0022, u = g() ** 0.8; let r = PU + (IR - PU) * u;
      const wob = Math.sin(a * 37 + r * 20) * 0.012 + Math.sin(a * 91 - r * 34) * 0.007, an = a + wob * (1 + u), collar = Math.exp(-(((r - 0.335 - Math.sin(a * 23) * 0.012) / 0.018) ** 2)), limb = r > IR * 0.94 ? 0.25 : 1;
      const crypt = Math.sin(an * 61 + Math.sin(r * 30) * 2) * 0.5 + 0.5, z = Math.sqrt(1 - IR * IR) - 0.1 + 0.05 * u - 0.03 * crypt + collar * 0.02;
      set(v, Math.cos(an) * r, Math.sin(an) * r, z, Math.min(1, (0.16 + 0.5 * crypt ** 2 + collar * 0.6 + (r < PU + 0.02 ? 0.5 : 0)) * limb), Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.93, 0.1 + 0.9 * u ** 0.8);
    } else {
      let z = g() * 2 - 1, a = g() * TAU; if (z > 0.78) z = -z; const s = Math.sqrt(1 - z * z), vein = Math.abs(Math.sin(a * 9 + Math.sin(z * 9 + a * 3) * 1.6 + Math.sin(z * 23) * 0.5)) < 0.05;
      const rim = z > 0.74 ? 1 : 0; set(v, Math.cos(a) * s, Math.sin(a) * s, z, vein ? 0.75 : rim ? 0.7 : 0.13 + 0.1 * g(), Math.cos(a) * s, Math.sin(a) * s, z, vein ? 0.02 : 1);
    }
  },

  // 往外看：祂只是無數顆裡的一顆，而它們排成了另一隻眼睛
  field: (() => {
    const g0 = rng(5), balls = Array.from({ length: 1500 }, () => { const a = g0() * TAU, r = 19 + 46 * g0() ** 0.75; return [Math.cos(a) * r, Math.sin(a) * r, nrm(g0) * 1.6, 0.25 + g0() ** 3 * 1.1, g0()]; }).filter((b) => Math.hypot(b[0] - FIELD_ME[0], b[1] - FIELD_ME[1]) > 2.6);
    return (g, v) => {
      const k = g();
      if (k < 0.05) { const z = g() * 2 - 1, a = g() * TAU, s = Math.sqrt(1 - z * z); set(v, FIELD_ME[0] + Math.cos(a) * s, FIELD_ME[1] + Math.sin(a) * s, z, 0.36 + g() * 0.2, Math.cos(a) * s, Math.sin(a) * s, z, 0.9); return; }
      if (k < 0.62) { const b = balls[Math.floor(g() * balls.length)], z = g() * 2 - 1, a = g() * TAU, s = Math.sqrt(1 - z * z); set(v, b[0] + Math.cos(a) * s * b[3], b[1] + Math.sin(a) * s * b[3], b[2] + z * b[3], 0.5, Math.cos(a) * s, Math.sin(a) * s, z, 0.2 + b[4] * 0.8); return; }
      const a = (Math.floor(g() * 420) / 420) * TAU, u = g(), r = 17 + 50 * u, an = a + Math.sin(a * 31 + r * 0.25) * 0.012, cr = Math.sin(an * 53 + Math.sin(r * 0.4) * 2) * 0.5 + 0.5, col = Math.exp(-(((r - 27) / 1.4) ** 2));
      set(v, Math.cos(an) * r, Math.sin(an) * r, nrm(g) * 0.5, 0.12 + 0.4 * cr * cr + col * 0.5 + (r < 18 ? 0.5 : 0) + (r > 65 ? 0.4 : 0), 0, 0, 1, u);
    };
  })(),
};
