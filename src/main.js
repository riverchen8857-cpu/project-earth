// 神不是神：一顆紅點（你）與同一批塵埃。捲動位置決定一切，畫面本身不記狀態，往回捲就會倒帶。
import * as THREE from 'three';
import { makeKit, shapes, ARM, FIELD_ME } from './shapes.js';
import { createSound } from './sound.js';

const Q = new URLSearchParams(location.search), STILL = Q.has('still');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ex = (a, b, t) => Math.exp(mix(Math.log(a), Math.log(b), t)); // 等比例縮放，用來做穿越尺度的鏡頭
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600 || navigator.maxTouchPoints > 1;
const SIZE = Q.has('n') ? +Q.get('n') : small ? 400 : 768;

/* ---------- 顏色：骨白、暖、冷三種光；能量是紫外光；紅色只屬於你 ---------- */
const BONE = [[1.0, 0.9, 0.76], [0.8, 0.86, 1.0]], STARS = [[1.0, 0.7, 0.38], [0.42, 0.5, 1.0]], GOLD = [[1.0, 0.74, 0.36], [1.0, 0.6, 0.25]], EMBER = [[1.0, 0.2, 0.08], [1.0, 0.62, 0.28]], IRIS = [[1.0, 0.56, 0.2], [0.5, 0.56, 1.0]];

const HOT = { uv: [[0.24, 0.1, 1], [0.86, 0.16, 0.85], [0.62, 0.84, 1]], ice: [[0.1, 0.34, 0.85], [0.5, 0.82, 1], [0.92, 0.98, 1]], deep: [[0.02, 0.3, 0.42], [0.16, 0.12, 0.75], [0.3, 0.95, 0.85]], lava: [[1, 0.17, 0.02], [1, 0.42, 0.08], [1, 0.8, 0.45]], ash: [[0.75, 0.2, 0.06], [0.45, 0.3, 0.32], [1, 0.62, 0.3]], sky: [[1, 0.5, 0.16], [1, 0.8, 0.5], [1, 0.97, 0.9]] };

/* ---------- 十八幕。m(u) 回傳形體的大小、角度、位置；u 從這一幕開始出現走到完全消失 ---------- */
// at：紅點在這個形體上的位置。lit：要不要打光。via：變成下一幕的方式
const E = { W: 1, H: 1, tall: false, t: 0, mx: 0, my: 0, gx: 0, gy: 0 };
const side = (x, y = 0.5) => (E.tall ? { x: 0, y } : { x: x * clamp(E.W / E.H / 1.78, 0.6, 1.15), y: 0 });
const fit = (s, tall = 0.62) => (E.tall ? s * tall : s * clamp(E.W / E.H / 1.6, 0.72, 1));
const LON = clamp(-new Date().getTimezoneOffset() / 4, -180, 180), LAT = LON > 100 && LON < 130 ? 23.7 : 30; // 你大概在哪裡：只用瀏覽器的時區推，不連網
const onEarth = [Math.cos(LAT * PI / 180) * Math.sin(LON * PI / 180), Math.sin(LAT * PI / 180), Math.cos(LAT * PI / 180) * Math.cos(LON * PI / 180)];
const ll = (la, lo) => [Math.cos(la * PI / 180) * Math.sin(lo * PI / 180), Math.sin(la * PI / 180), Math.cos(la * PI / 180) * Math.cos(lo * PI / 180)];
// 清空的地球，等著下一次投放。drop：標本落地的時刻
const lab = (id, la, lo, x, via) => ({ id, use: 'earth', me: 0, hold: 1.02, tr: 0.5, drop: 0.64, at: ll(la, lo), pal: BONE, lit: 1, gain: 1.15, m: (u) => ({ s: fit(1.0, 0.5), yaw: -lo * PI / 180 + mix(-0.12, 0.12, u), pitch: la * PI / 180 * 0.8, roll: mix(-0.25, 0.1, u), x: side(x).x, y: E.tall ? 0.36 : 0 }), via: { turb: 0.5, blast: 0.25, fall: -0.5, hot: 'ash', ...via } });
const home = (id, o) => ({ id, use: 'earth', pal: BONE, lit: 1, at: onEarth, ...o });
const REX = [-0.40, 0.13, 0.78];
const S = [
  { id: 'dot', hold: 0.55, tr: 0.5, at: [0, 0, 0], pal: BONE, m: () => ({ s: 1 }), via: { blast: 1.6, turb: 0.4, sweep: 0 } },
  { id: 'web', hold: 0.5, tr: 0.7, at: [0.1, 0.05, 1.2], pal: STARS, gain: 1.5, m: (u) => ({ s: mix(0.75, 1.35, u), yaw: -0.5 + u * 0.7, pitch: 0.12, z: mix(-2, 2.2, u) }), via: { swirl: 1.4, turb: 0.5 } },
  { id: 'galaxy', hold: 0.8, tr: 0.65, at: ARM, pal: STARS, gain: 0.8, spin: 1, m: (u) => { const k = ss(0.45, 1, u); return { s: fit(1.75, 0.8) * ex(1, 26, k * k), yaw: 0.4 + u * 1.1, pitch: mix(1.05, 0.62, ss(0, 0.6, u)), roll: -0.22, piv: ss(0.3, 0.72, u) }; }, via: { turb: 0.25, sweep: 0.3 } },
  { id: 'earth', bin: 1, drop: 1.02, hold: 1.55, tr: 0.7, at: onEarth, pal: BONE, lit: 1, gain: 1.15, m: (u) => ({ s: fit(1.22, 0.56) * mix(0.6, 1, ss(0, 0.3, u)), yaw: -LON * PI / 180 + mix(-0.9, 0.35, u), pitch: 0.34, roll: 0.12, x: side(0.55).x, y: E.tall ? mix(0.32, 0.05, ss(0.3, 0.52, u)) : mix(0, -0.55, ss(0.3, 0.52, u)) }), via: { blast: 0.5, turb: 0.55 } },
  { id: 'trilo', me: 0, bin: 1, hold: 0.85, tr: 0.6, at: [0, -0.62, 0.42], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.42, 0.62), yaw: mix(-0.75, 0.6, u), pitch: mix(-0.5, 0.2, u), roll: mix(0.55, 0.2, u), ...side(0.95, 0.42) }), via: { blast: 0.25, turb: 0.5, fall: 0.5, hot: 'ice' } },
  lab('drop2', 35, -45, -0.93),
  { id: 'fish', me: 0, bin: 1, hold: 0.8, tr: 0.6, at: [0.7, 0.05, 0], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(mix(1.6, 1.95, u), 0.37), yaw: mix(0.25, -0.95, ss(0.1, 0.95, u)), pitch: mix(0.16, 0.02, u), roll: mix(0.1, -0.05, u), ...side(-1.05, 0.42) }), via: { turb: 0.9, sweep: 0.7, fall: -0.4, hot: 'deep' } },
  lab('drop3', 58, 45, 0.93),
  { id: 'gorg', me: 0, bin: 1, hold: 0.75, tr: 0.6, at: [-0.5, 0.42, 0.2], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.72, 0.43), yaw: mix(-0.5, 0.42, u), pitch: mix(0.05, 0.2, u), ...side(0.95, 0.42) }), via: { turb: 1.1, blast: 0.3, fall: -1.1, hot: 'lava' } },
  lab('drop4', 50, 5, -0.93),
  { id: 'ammo1', me: 0, bin: 1, hold: 0.65, tr: 0.6, at: [0, 0.02, -0.05], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.45, 0.52), yaw: mix(0.7, 2.0, u), pitch: 0.1, roll: -u * 1.1, ...side(-0.95, 0.42) }), via: { swirl: 3.2, turb: 0.4, hot: 'ash' } },
  lab('drop5', 47, -105, 0.93),
  { id: 'rex', me: 0, bin: 1, hold: 1.0, tr: 0.65, at: REX, pal: BONE, lit: 1, gain: 1.45, m: (u) => { const k = ss(0.3, 0.92, u); return { s: ex(fit(1.75, 0.42), fit(5.0, 0.42), k), yaw: mix(1.45, 0.52, k), pitch: mix(0.02, 0.1, k), piv: k, x: mix(E.tall ? 0 : 0.72, E.tall ? 0 : 0.35, k), y: mix(0, 0.5, k) + (E.tall ? 0.4 : 0) }; }, via: { blast: 2.6, turb: 0.7, sweep: 0.8, hot: 'sky' } },
  lab('drop6', 9, 38, 0.93, { hot: 'lava' }),
  { id: 'human', bin: 1, hold: 1.15, tr: 0.75, at: [0.27, 0.06, 0.55], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.3, 0.6), yaw: mix(-1.1, 0.06, ss(0.05, 0.85, u)), pitch: mix(0.12, 0, u), ...side(0.8, 0.4) }), via: { turb: 0.45, sweep: 0.6, fall: -0.5 } },
  { id: 'babel', me: 0, bin: 1, hold: 1.1, tr: 0.8, at: [0.1, 0.68, 0.24], pal: BONE, lit: 1, gain: 1.25, m: (u) => { const k = ss(0, 0.75, u); return { s: fit(2.1, 0.46), yaw: mix(-0.6, 1.5, u), pitch: mix(0.42, -0.18, k), y: mix(1.0, -1.0, k) * (E.tall ? 0.42 : 1) + (E.tall ? 0.42 : 0), x: side(-0.75).x }; }, via: { fall: 1.9, turb: 0.5, sweep: -1 } },
  { id: 'pray', bin: 1, hold: 1.2, tr: 0.95, at: [0.0, 0.93, 0.02], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.3, 0.58), yaw: mix(-0.5, 0.75, u), pitch: 0.06, ...side(0.8, 0.4) }), via: { turb: 0.35, sweep: -1, fall: -1.4, hot: 'lava' } },
  { id: 'sparks', hold: 0.9, tr: 0.75, at: [0, 0.4, 0], pal: EMBER, gain: 3.4, flow: 1, m: (u) => ({ s: 1, y: mix(-0.6, -5.2, ss(0.1, 0.9, u)), x: side(0.75).x * (1 - ss(0, 0.6, u)) }), via: { turb: 0.8, swirl: 1.2 } },
  // 正面是「神」，轉九十度是一隻眼睛。鏡頭拉遠、用長焦，兩個方向才會都對得起來
  { id: 'shen', me: 0, bin: 1, hold: 2.0, tr: 0.6, at: [-0.6, 0.8, 0], pal: GOLD, pal2: BONE, gain: 0.62, ortho: 1, still: 1, m: (u) => ({ s: fit(1.3, 0.54) * mix(1, 0.82, ss(0.42, 0.78, u)), yaw: -PI / 2 * ss(0.42, 0.78, u), y: mix(0, 0.34, ss(0.42, 0.78, u)) + (E.tall ? 0.15 : 0) }), via: { turb: 0.25 } },
  { id: 'eye', hold: 1.9, tr: 0.7, at: null, pal: IRIS, lit: 0.45, gain: 0.85, m: (u) => { const k = ss(0.55, 0.8, u), g = (1 - k) * ss(0.08, 0.2, u); return { s: fit(2.5, 0.66) * mix(1, 0.52, k), yaw: E.gx * 0.42 * g + k * 2.75, pitch: -E.gy * 0.34 * g + k * 0.35, y: E.tall ? 0.25 : 0 }; }, via: { blast: 0.5, turb: 0.1 } },
  { id: 'field', hold: 1.5, tr: 0.9, at: FIELD_ME, pal: IRIS, lit: 0.3, gain: 1.25, m: (u) => { const k = ss(0.12, 0.86, u); return { s: fit(1.3, 0.343) * ex(1, 1 / (E.tall ? 88 : 62), k), piv: 1 - ss(0.3, 0.85, u), pitch: mix(0, -0.35, ss(0.2, 0.7, u)), roll: u * 0.5, y: (E.tall ? 0.25 : 0) * (1 - k) }; }, via: { swirl: 2.4, turb: 0.05 } },
  home('empty', { hold: 1.05, tr: 0.5, gain: 0.6, m: (u) => ({ s: fit(0.95, 0.46), yaw: -LON * PI / 180 + mix(-0.5, 0.1, u), pitch: 0.3, roll: 0.12, x: side(0.85).x, y: E.tall ? 0.42 : mix(0, -0.42, ss(0.45, 1, u)) }), via: {} }),
  home('last', { me: 0, hold: 1.6, tr: 0, drop: 0.66, gain: 1.0, m: (u) => ({ s: fit(0.95, 0.46), yaw: -LON * PI / 180 + mix(-0.12, 0.22, u), pitch: 0.3, roll: 0.12, x: side(0.85).x, y: E.tall ? 0.42 : -0.42 }), via: {} }),
];
{ let a = 0; for (const s of S) { s.a = a; a += s.hold; s.b = a; a += s.tr; } }
const LEN = S[S.length - 1].b, idx = (id) => S.findIndex((s) => s.id === id), SC = Object.fromEntries(S.map((s, i) => [s.id + (i ? '' : '0'), s]));
$('#track').style.height = `${(LEN + 1) * 100}vh`;

/* ---------- 舞台 ---------- */
const canvas = $('#gl');
let R;
try { R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: STILL }); } catch (e) { document.documentElement.classList.add('nogl'); throw e; }
R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false; R.setClearColor(0, 1);
const D = 5, FOV = 36, cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400), scene = new THREE.Scene();
const kit = makeKit(SIZE), N = kit.N;

const geo = new THREE.BufferGeometry();
// 位置都在貼圖裡，不需要頂點屬性
geo.setDrawRange(0, N); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
const tex = (d, type, n = SIZE) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
const V3 = () => ({ value: new THREE.Vector3() }), F = (v = 0) => ({ value: v });
const U = {
  PA: F(null), PB: F(null), AA: F(null), AB: F(null), MA: { value: new THREE.Matrix4() }, MB: { value: new THREE.Matrix4() }, uT: F(), uTime: F(), uPx: F(1), uD: F(D),
  cA0: V3(), cA1: V3(), cB0: V3(), cB1: V3(), uLit: { value: new THREE.Vector2() }, uGain: { value: new THREE.Vector2() }, uFlow: { value: new THREE.Vector2() }, uSpin: { value: new THREE.Vector2() },
  uBlast: F(), uTurb: F(), uSwirl: F(), uFall: F(), uSweep: F(), H0: V3(), H1: V3(), H2: V3(), uDrift: F(1), uPtr: V3(), uPtrK: F(), uAsp: F(1), uBlur: F(1), uPray: F(), uDim: F(1), uAwake: F(9), uAt: V3(), uSpot: F(), uScan: F(-9), uC: V3(), uMe: V3(),
};
const dust = new THREE.Points(geo, new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  vertexShader: `
    uniform sampler2D PA, PB, AA, AB; uniform mat4 MA, MB; uniform float uT, uTime, uPx, uD, uBlast, uTurb, uSwirl, uFall, uSweep, uDrift, uPtrK, uAsp, uBlur, uPray, uDim;
    uniform vec3 cA0, cA1, cB0, cB1, uPtr, uMe, H0, H1, H2; uniform vec2 uLit, uGain, uFlow, uSpin; uniform float uAwake, uSpot, uScan; uniform vec3 uC; uniform vec3 uAt; varying vec3 vC;
    vec4 hash4(float n){ vec4 p = fract(vec4(n) * vec4(.1031, .1030, .0973, .1099)); p += dot(p, p.wzxy + 33.33); return fract((p.xxyz + p.yzzw) * p.zywx); }
    vec3 flow(vec3 p){ return vec3(sin(p.y * 1.7 + p.z * 1.1) + sin(p.z * 3.1 - p.y * 2.3) * .5, sin(p.z * 1.9 + p.x * 1.3) + sin(p.x * 2.9 - p.z * 2.1) * .5, sin(p.x * 1.6 + p.y * 1.2) + sin(p.y * 3.3 - p.x * 2.7) * .5); }
    vec3 spin(vec3 p, float k){ float r = length(p.xz), a = k * uTime * .05 / (r + .25), c = cos(a), s = sin(a); p.xz = mat2(c, -s, s, c) * p.xz; return p; }
    float light(vec3 n, vec3 p, float k, out float cool){
      float f = smoothstep(-.12, .3, n.z), key = max(dot(n, normalize(vec3(-.55, .62, .56))), 0.), rim = pow(1. - abs(n.z), 3.) * max(dot(n, normalize(vec3(.8, .1, -.35))), 0.);
      vec3 d = uPtr - p; float dd = dot(d, d), lamp = max(dot(n, d / sqrt(dd + 1e-4)), 0.) / (.25 + dd * 1.6) * uPtrK; // 你靠近的地方會被照亮
      cool = clamp(rim * 3. / (key + .15), 0., 1.);
      return mix(1., (.1 + 1.25 * key + rim * 1.6 + lamp * 1.5) * mix(.035, 1., f), k);
    }
    void main(){
      int i = gl_VertexID; ivec2 ij = ivec2(i % ${SIZE}, i / ${SIZE});
      vec4 a = texelFetch(PA, ij, 0), b = texelFetch(PB, ij, 0), na = texelFetch(AA, ij, 0), nb = texelFetch(AB, ij, 0), h = hash4(float(i) + 1.);
      // 往上升的祈禱
      if (uFlow.x > .5){ a.y = mod(a.y + 1. + uTime * (.16 + .3 * h.x) * (1. + uPray), 7.) - 1.; a.w *= smoothstep(-1., -.7, a.y) * pow(max(1. - (a.y + 1.) / 7., 0.), 1.5) * 1.5; a.xz += flow(vec3(a.y * .9, h.y * 6., uTime * .2)).xz * .05; }
      if (uFlow.y > .5){ b.y = mod(b.y + 1. + uTime * (.16 + .3 * h.x) * (1. + uPray), 7.) - 1.; b.w *= smoothstep(-1., -.7, b.y) * pow(max(1. - (b.y + 1.) / 7., 0.), 1.5) * 1.5; b.xz += flow(vec3(b.y * .9, h.y * 6., uTime * .2)).xz * .05; }
      vec3 oa = spin(a.xyz, uSpin.x), ob = spin(b.xyz, uSpin.y);
      vec3 pa = (MA * vec4(oa, 1.)).xyz, pb = (MB * vec4(ob, 1.)).xyz;
      // 每顆點出發的時間不同：隨機，加上一點方向性（由左而右、由上而下）
      float ord = uSweep < 0. ? .5 - pa.y * .32 : .5 + pa.x * .2, co = clamp(.5 + .3 * flow(pa * 1.35 + 4.).x, 0., 1.), del = clamp(mix(co * .78 + h.x * .22, ord * .72 + co * .16 + h.x * .12, abs(uSweep)), 0., 1.);
      float t = clamp(uT * 2.1 - del * 1.1, 0., 1.), f = t * t * t * (t * (t * 6. - 15.) + 10.), e = sin(3.14159 * t), e2 = e * e;
      vec3 p = mix(pa, pb, f);
      vec3 dir = normalize(pa + (h.yzw - .5) * .5 + flow(pa * 2.1) * .28 + 1e-4);
      p += dir * uBlast * e * (.3 + .55 * co + 1.1 * h.y * h.y * h.y) + (flow(p * 1.05 + h.x * .05 + vec3(0., 0., uTime * .06 + uT * 1.3)) + flow(p * 2.7 + 9. + uT * 2.) * .34) * uTurb * e * (.55 + .45 * h.z);
      p.y -= uFall * e2 * (.4 + h.w);
      float sw = uSwirl * e * (1.2 - .5 * h.x), c = cos(sw), s = sin(sw); p.xy = mat2(c, -s, s, c) * p.xy;
      p += flow(p * 2.3 + uTime * .22 + h.y * 3.) * .0045 * uDrift;
      float ca, cb, la = light(normalize(mat3(MA) * (na.xyz * 2. - 1.)), pa, uLit.x, ca), lb = light(normalize(mat3(MB) * (nb.xyz * 2. - 1.)), pb, uLit.y, cb);
      float L = mix(a.w * la * uGain.x, b.w * lb * uGain.y, f);
      vec3 col = mix(mix(cA0, cA1, max(na.w, ca * uLit.x)), mix(cB0, cB1, max(nb.w, cb * uLit.y)), f);
      // 變動中的點帶著能量的顏色
      vec3 hot = mix(mix(H0, H1, co * co), H2, smoothstep(.45, 1., h.z) * e);
      float go = e * min(1., length(pb - pa) * .5 + uBlast * .4 + uTurb * .5);
      col = mix(col, hot, clamp(go * 1.25, 0., 1.)); L += go * (.07 + .5 * h.w * h.w * h.w);
      if (uScan > -8.){ vec2 sp = (pa.xy - uC.xy) / uC.z; float sx = sp.x * .94 + sp.y * .34, lit = smoothstep(uScan, uScan - .16, sx), bar = exp(-pow((sx - uScan) / .035, 2.));
        vec3 g = a.xyz * 3.1; float cell = 9.; for (int k = 0; k < 14; k++){ vec4 q = hash4(float(k) * 7.3 + 3.); vec3 c = normalize(q.xyz * 2. - 1. + uAt * 1.1); float ag = clamp((uScan - (dot((mat3(MA) * c).xy / uC.z, vec2(.94, .34)))) * .55, 0., 1.); float rr = ag * (.1 + .3 * q.w); float dd = acos(clamp(dot(normalize(a.xyz), c), -1., 1.)) + (flow(g * 2.).x * .03 + flow(g * 5.).y * .018); cell = min(cell, (dd - rr) / .02 + step(ag, .001) * 99.); }
        float inn = smoothstep(1., -1., cell), rim = exp(-cell * cell * .12); L *= mix(mix(.22, .8, lit), 1., f); L += (bar * .9 + (inn * (.10 + .5 * h.y * h.y) + rim * .75)) * (1. - f) * smoothstep(-.05, .3, normalize(mat3(MA) * a.xyz).z); col = mix(col, vec3(1., .8, .46), clamp(inn * .8 + rim, 0., 1.) * (1. - f)); }
      else if (uAwake < 8.){ float an = acos(clamp(dot(normalize(a.xyz), uAt), -1., 1.)), lit = smoothstep(uAwake, uAwake - .5, an), w = exp(-pow((an - uAwake) / .1, 2.)) * smoothstep(3.6, 1.2, uAwake) * step(.001, uAwake); float spot = uSpot * (smoothstep(.5, .3, an) + .5 * exp(-pow((an - .44) / .04, 2.))); L *= mix(max(mix(.26, 1., lit), spot * 1.7), 1., f) ; L += spot * .05 * h.y * (1. - f); L += w * .8 * (1. - f); col = mix(col, vec3(1., .82, .55), w * (1. - f)); }
      vec4 v = viewMatrix * vec4(p, 1.); vec4 clip = projectionMatrix * v;
      float z = max(-v.z, .02), coc = abs(z - uD) / z * uBlur;
      float sz = uPx * uD / z * (1.0 + 1.7 * pow(h.w, 14.)), big = sz + coc * uPx * 7.;
      big = clamp(big, 1.15, 46. * uPx);
      float near = smoothstep(.05, .7, z); vec2 dm = (clip.xy / clip.w - uMe.xy) * vec2(uAsp, 1.); near *= mix(1., smoothstep(.55, 1.15, length(dm) / uMe.z), step(.001, uMe.z));
      gl_Position = clip; gl_PointSize = big;
      vC = max(col, 0.) * L * near * min(1., sz * sz / (big * big)) * (.55 + .9 * h.z) * 1.25 * uDim;
      if (L < .002) gl_Position = vec4(2., 2., 2., 1.);
    }`,
  fragmentShader: `varying vec3 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC * (1. - r) * (1. - r * .4), 1.); }`,
}));
dust.frustumCulled = false; scene.add(dust);

// 你：唯一的紅點
const you = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.ShaderMaterial({
  uniforms: { uPx: U.uPx, uK: F(1), uS: F(1) }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `uniform float uPx, uS; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = 34. * uPx * uS; }`,
  fragmentShader: `uniform float uK; void main(){ float r = length(gl_PointCoord * 2. - 1.); gl_FragColor = vec4(vec3(1., .075, .03) * (smoothstep(.27, .18, r) * 4.6 + exp(-r * 5.5) * .55 * smoothstep(1., .5, r)) * uK, 1.); }`,
}));
you.frustumCulled = false; you.renderOrder = 5; scene.add(you);

// 投放：雲被撥開、光柱打開、標本在光裡降下來
const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending };
const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
  uniforms: { uK: F(), uW: F(1), uHit: F(), uTime: U.uTime }, ...ADD,
  vertexShader: `varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform float uK, uW, uHit, uTime; varying vec2 q; float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); } float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h(vec2(i, 1.)), h(vec2(i + 1., 1.)), f); }
    void main(){ float x = q.x * 2. - 1., y = q.y * 6. - .6, r = max(.46 - .075 * max(y, 0.), .16) * uW + .006, u = x / r, uu = u * u;
      float body = exp(-uu * 2.1) * smoothstep(1.9, 1., abs(u)), core = exp(-uu * 26.);
      float rays = .62 + .5 * vn(u * 5. + uTime * .13 + 20.) * vn(u * 11. - uTime * .21 + 50.) * 2.; // 光束裡的明暗條紋
      float bot = -.26 * r * sqrt(max(1. - uu, 0.)), foot = smoothstep(bot - .02, bot + .1, y), up = mix(.55, 1.25, smoothstep(0., 2.6, y));
      vec2 g = vec2(x * 46., y * 46. + uTime * 1.1), c = floor(g); float dust = step(.965, h(c)) * smoothstep(.32, .05, length(fract(g) - .5)) * exp(-uu * 1.6) * (.4 + .6 * sin(uTime * 2. + h(c + 3.) * 40.));
      float e = length(vec2(x, y * 2.2) / (.12 + .3 * uHit)), pool = exp(-e * e * 1.6) * uHit * 1.1;
      float l = (body * .17 * rays + core * .1) * up * foot * (1. + uHit * 1.1) + max(dust, 0.) * .5 * foot + pool * smoothstep(1., .8, abs(x));
      gl_FragColor = vec4(mix(vec3(1., .84, .62), vec3(1., .95, .86), core) * l * uK, 1.); }`,
}));
beam.frustumCulled = false; beam.visible = false; scene.add(beam);

// 培養皿：玻璃邊、刻度、掃描光
const dish = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { uK: F(), uScan: U.uScan, uTime: U.uTime, uOpen: F(1), uPix: F(1) }, ...ADD,
  vertexShader: `varying vec2 q; void main(){ q = position.xy * 1.6; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform float uK, uScan, uTime, uOpen, uPix; varying vec2 q;
    float ln(float d, float w){ return smoothstep(w + uPix, w, abs(d)); }
    void main(){ float r = length(q), a = atan(q.y, q.x), l = 0.; float on = smoothstep(0., .08, uOpen * 6.4 - (a + 3.1416));
      vec2 L = normalize(vec2(-.6, .8)); float hl = pow(max(dot(normalize(q), L), 0.), 3.), hb = pow(max(dot(normalize(q), -L), 0.), 6.);
      l += ln(r - 1.2, .0015) * (.28 + 1.1 * hl + .5 * hb) + ln(r - 1.245, .001) * (.16 + .8 * hl) + exp(-pow((r - 1.222) / .02, 2.)) * (.03 + .5 * hl * hl + .16 * hb); // 玻璃壁
      l += smoothstep(1.2, .95, r) * .012 + exp(-pow((r - 1.17) / .05, 2.)) * .035 * (1. + 2. * hb);
      float dg = a * 57.29578, t1 = abs(fract(dg / 2. + .5) - .5) * 2. / 57.3 * r, t10 = abs(fract(dg / 10. + .5) - .5) * 10. / 57.3 * r, t30 = abs(fract(dg / 30. + .5) - .5) * 30. / 57.3 * r;
      l += on * (smoothstep(uPix * 1.3, 0., t1) * step(1.29, r) * step(r, 1.312) * .4 + smoothstep(uPix * 1.4, 0., t10) * step(1.29, r) * step(r, 1.335) * .6 + smoothstep(uPix * 1.6, 0., t30) * step(1.29, r) * step(r, 1.37) * .95);
      float sx = q.x * .94 + q.y * .34, sy = -q.x * .34 + q.y * .94; float inside = smoothstep(1.2, 1.17, r); l += inside * (exp(-pow((sx - uScan) / .006, 2.)) * .9 + exp(-abs(sx - uScan) * 26.) * .16 + smoothstep(uScan - .5, uScan, sx) * step(sx, uScan) * .035);
      gl_FragColor = vec4(mix(vec3(.8, .88, 1.), vec3(1., .9, .74), inside) * l * uK, 1.); }`,
}));
dish.frustumCulled = false; dish.visible = false; scene.add(dish);

const CN = small ? 45000 : 90000, clouds = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
  uniforms: { MA: U.MA, uAt: U.uAt, uTime: U.uTime, uPx: U.uPx, uAwake: U.uAwake, uHole: F(), uK: F() }, ...ADD,
  vertexShader: `uniform mat4 MA; uniform vec3 uAt; uniform float uTime, uPx, uAwake, uHole, uK; varying float vL;
    vec3 rot(vec3 p, vec3 k, float a){ return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1. - cos(a)); }
    void main(){ vec3 p = rot(position, vec3(0., 1., 0.), uTime * .012); float an = acos(clamp(dot(p, uAt), -1., 1.)), push = uHole * exp(-an / (uHole * 1.25 + .001)), to = an + push;
      vec3 ax = normalize(cross(uAt, p) + 1e-5); p = rot(p, ax, push); p = rot(p, uAt, push * 1.6);
      float rim = exp(-pow((to - uHole) / .07, 2.)) * smoothstep(0., .1, uHole), gone = uAwake > 0. ? smoothstep(uAwake + .1, uAwake - .3, to) : 0.;
      vec4 w = MA * vec4(p * (1.055 + gone * .12), 1.); vec3 n = normalize(mat3(MA) * p); float f = smoothstep(-.1, .35, n.z), key = max(dot(n, normalize(vec3(-.45, .75, .5))), 0.);
      vL = uK * f * (.3 + 1.5 * key + rim * 2.6) * (1. - gone) * (.5 + fract(position.x * 791.3)); gl_Position = projectionMatrix * viewMatrix * w; gl_PointSize = max(2.6 * uPx, 1.6); if (vL < .002) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `varying float vL; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vec3(.78, .86, 1.) * vL * (1. - r), 1.); }`,
}));
{ // 雲的分佈：帶狀的雜訊，只留下濃的地方
  let sd = 9; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), hs = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
  const vn = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), q = (t) => t * t * (3 - 2 * t), u = q(x - i), v = q(y - j), w = q(z - k); let o = 0; for (let a = 0; a < 8; a++) { const p = a & 1, r = (a >> 1) & 1, l = a >> 2; o += hs(i + p, j + r, k + l) * (p ? u : 1 - u) * (r ? v : 1 - v) * (l ? w : 1 - w); } return o; };
  const d = new Float32Array(CN * 3); let n = 0; while (n < CN) { const y = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - y * y), x = r * Math.cos(a), z = r * Math.sin(a), wx = vn(x * 2 + 9, y * 3, z * 2) * 1.4; let v = 0, am = 0.5, fr = 2.1; for (let o = 0; o < 5; o++) { v += am * vn(x * fr + wx + 20, y * fr * 1.7 + wx + 20, z * fr + 20); am *= 0.55; fr *= 2.15; } if (rnd() < ss(0.5, 0.66, v) ** 1.5 + 0.006) { d.set([x, y, z], n * 3); n++; } }
  clouds.geometry.setAttribute('position', new THREE.BufferAttribute(d, 3)); }
clouds.frustumCulled = false; clouds.visible = false; scene.add(clouds);

// 一批五隻，活的、完整的，陸續降下來
const LS = 256, liveKit = makeKit(LS), live = {}, cargoGeo = new THREE.BufferGeometry(); cargoGeo.setDrawRange(0, small ? 70000 : 150000); cargoGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
const cargo = new THREE.Points(cargoGeo, new THREE.ShaderMaterial({
  uniforms: { P: F(null), A: F(null), M: { value: new THREE.Matrix4() }, uC: V3(), uG: F(1), uDk: F(), uPx: U.uPx, uK: F(), uTime: U.uTime }, ...ADD,
  vertexShader: `uniform sampler2D P, A; uniform mat4 M; uniform vec3 uC; uniform float uG, uDk, uPx, uK, uTime; varying float vL;
    void main(){ int k = gl_VertexID % 5, i = gl_VertexID / 5; ivec2 ij = ivec2(i % ${LS}, i / ${LS}); vec4 a = texelFetch(P, ij, 0), na = texelFetch(A, ij, 0); vec3 h = fract(vec3(float(i)) * vec3(.1031, .7297, .3711));
      vec4 o = k == 0 ? vec4(.02, .1, 0., 1.) : k == 1 ? vec4(-.3, -.12, .05, .6) : k == 2 ? vec4(.31, -.05, .09, .66) : k == 3 ? vec4(-.17, .22, .135, .52) : vec4(.17, -.24, .17, .56); // x、z、晚多少、大小
      float ya = float(k) * .2 * (mod(float(k), 2.) * 2. - 1.) + sin(uTime * .5 + float(k) * 2.) * .14, c = cos(ya), s = sin(ya); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c) * mat3(M);
      float q = uDk - o.z, fall = clamp((q + .36) / .36, 0., 1.), y = mix(2.3, .27 * o.w, 1. - pow(1. - fall, 1.35)) - dot(o.xy, o.xy) * .35 * fall, ou = smoothstep(-.005, .2, q);
      vec3 d = R * a.xyz * o.w, n = normalize(R * (na.xyz * 2. - 1.)); float f = smoothstep(-.15, .3, n.z), rim = pow(1. - abs(n.z), 2.);
      float e = ou * (.6 + .8 * h.x); d = vec3(d.x * (1. + e * 2.6), d.y * (1. - min(e * 1.3, .94)) - e * .1 * uG, d.z * (1. + e * 2.6)); // 落地：散成光，貼著地面往外走
      vec4 v = viewMatrix * vec4(uC + vec3(o.x, y, o.y) * uG + d, 1.);
      vL = uK * smoothstep(-.36, -.25, q) * a.w * (.16 + .9 * max(dot(n, normalize(vec3(-.2, .8, .55))), 0.) + rim * .6) * mix(.04, 1., f) * (1. - ou) * (.6 + .8 * h.y); gl_Position = projectionMatrix * v; gl_PointSize = max(1.05 * uPx, 1.1); if (vL < .002) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `varying float vL; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vec3(1., .93, .8) * vL * (1. - r), 1.); }`,
}));
cargo.frustumCulled = false; cargo.visible = false; cargo.renderOrder = 3; scene.add(cargo);

/* ---------- 後製：柔光、色散、顆粒 ---------- */
const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
const rt = () => new THREE.WebGLRenderTarget(2, 2, HF), main = rt(), down = Array.from({ length: 6 }, rt), up = Array.from({ length: 5 }, rt);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: `varying vec2 v; ${fragmentShader}` });
const mDown = pass(`uniform sampler2D a; uniform vec2 px; void main(){ vec3 c = texture2D(a, v).rgb * 4.; c += texture2D(a, v + px * vec2(1., 1.)).rgb + texture2D(a, v + px * vec2(-1., 1.)).rgb + texture2D(a, v + px * vec2(1., -1.)).rgb + texture2D(a, v - px).rgb; gl_FragColor = vec4(min(c / 8., 24.), 1.); }`, { a: F(null), px: { value: new THREE.Vector2() } });
const mUp = pass(`uniform sampler2D a, b; uniform vec2 px; uniform float k; void main(){ vec3 c = vec3(0.); c += texture2D(a, v + px * vec2(-1., 0.)).rgb * 2. + texture2D(a, v + px * vec2(1., 0.)).rgb * 2. + texture2D(a, v + px * vec2(0., 1.)).rgb * 2. + texture2D(a, v + px * vec2(0., -1.)).rgb * 2. + texture2D(a, v + px).rgb + texture2D(a, v - px).rgb + texture2D(a, v + px * vec2(1., -1.)).rgb + texture2D(a, v + px * vec2(-1., 1.)).rgb; gl_FragColor = vec4(texture2D(b, v).rgb + c / 12. * k, 1.); }`, { a: F(null), b: F(null), px: { value: new THREE.Vector2() }, k: F(1) });
const mOut = pass(`uniform sampler2D a, b; uniform float uTime, uCA, uAsp, uBloom, uFlash; uniform vec2 uAt; 
  float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){ vec2 d = (v - .5) * uCA * dot(v - .5, v - .5) * 4.; vec3 c = vec3(texture2D(a, v - d).r, texture2D(a, v).g, texture2D(a, v + d).b); vec3 g = vec3(texture2D(b, v - d * 1.5).r, texture2D(b, v).g, texture2D(b, v + d * 1.5).b);
    c = c + g * uBloom + vec3(.8, .84, 1.) * uFlash * exp(-dot((v - uAt) * vec2(uAsp, 1.), (v - uAt) * vec2(uAsp, 1.)) * 5.); c = 1. - exp(-c * 1.35); c = pow(c, vec3(.92, .95, .94));
    float r = length((v - .5) * vec2(uAsp, 1.)); c *= mix(1., .62, smoothstep(.45, 1.15, r));
    c += (h(gl_FragCoord.xy + fract(uTime) * 311.) - .5) * (.028 + .03 * sqrt(max(c.g, 0.))) + vec3(.012, .011, .015);
    gl_FragColor = vec4(c, 1.); }`, { a: F(null), b: F(null), uTime: U.uTime, uCA: F(0.004), uAsp: U.uAsp, uBloom: F(0.05), uFlash: F(), uAt: { value: new THREE.Vector2(0.5, 0.5) } });
const draw = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(qs, qc); };
let dpr = Q.has('dpr') ? +Q.get('dpr') : Math.min(devicePixelRatio || 1, small ? 2 : 2);
let unit = innerHeight;
function size() {
  unit = $('#track').offsetHeight / (LEN + 1); // 手機網址列收放時，捲動的刻度不能跟著跳
  // 用畫布實際大小，不含捲軸，標記才會對準
  E.W = canvas.clientWidth; E.H = canvas.clientHeight; E.tall = E.W / E.H < 0.85; R.setPixelRatio(dpr); R.setSize(E.W, E.H, false);
  const w = Math.round(E.W * dpr), h = Math.round(E.H * dpr); main.setSize(w, h);
  down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); up.forEach((t, i) => t.setSize(down[i].width, down[i].height));
  U.uPx.value = (Math.min(h, w * 1.5) / 900) * 1.2 * Math.sqrt(262144 / N) ** 0.9; U.uAsp.value = E.W / E.H;
}
size(); addEventListener('resize', size);
new ResizeObserver(() => { if (canvas.clientWidth !== E.W || canvas.clientHeight !== E.H) size(); }).observe(canvas); // 捲軸是載入完才出現的，那時不會有 resize 事件

/* ---------- 載入 ---------- */
const bank = {};
const store = (id, o, to = bank) => { const n = Math.sqrt(o.P.length / 4); to[id] = { P: tex(o.P, THREE.HalfFloatType, n), A: tex(o.A, THREE.UnsignedByteType, n) }; R.initTexture(to[id].P); R.initTexture(to[id].A); };
const breathe = () => new Promise((r) => setTimeout(r));
store('dot', kit.procedural(shapes.dot, 1)); // 第一格就需要
async function load() {
  const list = S.slice(1).filter((s) => !s.use); let done = 0; const say = () => { $('#load i').style.transform = `scaleX(${(++done / list.length).toFixed(3)})`; };
  const bins = list.filter((s) => s.bin), procs = list.filter((s) => !s.bin);
  await Promise.all([
    (async () => { for (const s of procs) { await breathe(); store(s.id, kit.procedural(shapes[s.id], 40 + S.indexOf(s))); say(); } })(),
    ...['trilo', 'fish', 'gorg', 'ammo1', 'rex', 'human'].map(async (id) => { try { store(id, await liveKit.scanned(`m/live/${id}.bin`), live); } catch (e) { console.warn('活體沒有載到', id); } }),
    ...bins.map(async (s) => { try { store(s.id, await kit.scanned(`m/${small ? 'lo/' : ''}${s.id}.bin`)); } catch (e) { console.warn('標本沒有載到', s.id); } say(); }),
  ]);
}
const got = (s) => bank[s.use || s.id] || bank.dot;

/* ---------- 文字 ---------- */
const words = $$('[data-at]').map((el) => {
  const [id, a, b] = el.dataset.at.split(' '); const s = id === 'end' ? S[S.length - 1] : id === 'dot' ? S[0] : S[idx(id)];
  const chars = $$('.v,.h', el).concat(el.matches('.v,.h') ? [el] : []); 
  for (const c of chars) { const txt = c.textContent.trim(); c.setAttribute('aria-label', txt); c.textContent = ''; let i = 0; for (const line of txt.split('／')) { const l = document.createElement('span'); l.className = 'l'; l.ariaHidden = 'true'; for (const ch of line) { const e = document.createElement('i'); e.textContent = ch; e.style.setProperty('--i', i++); l.append(e); } c.append(l); } c.style.setProperty('--n', i); }
  return { el, a: s.a + +a * s.hold, b: s.a + +b * s.hold, last: -1 };
});
const FADE = 0.2;
function type(p) {
  for (const w of words) {
    const k = clamp((p - w.a) / (FADE * 1.7)), o = 1 - ss(w.b - FADE, w.b, p), key = Math.round(k * 200) + Math.round(o * 200) * 1000;
    if (key === w.last) continue; w.last = key;
    w.el.style.setProperty('--k', k.toFixed(3)); w.el.style.setProperty('--o', o.toFixed(3)); w.el.style.visibility = k > 0 && o > 0.004 ? 'visible' : 'hidden';
  }
}

/* ---------- 輸入 ---------- */
const mouse = { x: 0, y: 0, on: 0, seen: false };
addEventListener('pointermove', (e) => { mouse.x = (e.clientX / E.W) * 2 - 1; mouse.y = 1 - (e.clientY / E.H) * 2; mouse.seen = true; }, { passive: true });
let hold = false; const praying = () => cur > SC.pray.a - 0.1 && cur < SC.sparks.b;
addEventListener('pointerdown', (e) => { if (praying() && !e.target.closest('button,a,dialog')) { hold = true; sound.pray(true); } });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { if (hold) { hold = false; sound.pray(false); } });
addEventListener('contextmenu', (e) => { if (praying()) e.preventDefault(); });

/* ---------- 每一格 ---------- */
let cur = 0, T0 = performance.now(), seen0 = T0, pull = 0, lastI = -1; const vMe = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), eul = new THREE.Euler(), quat = new THREE.Quaternion(), pv = new THREE.Vector3(), sc3 = new THREE.Vector3();
const place = (s, p, M) => {
  const from = s.a - (S[S.indexOf(s) - 1]?.tr || 0), u = clamp((p - from) / (s.b + s.tr - from)), o = s.m(u), k = s.still ? 0.25 * (1 - ss(0.3, 0.42, u)) * 0 : 0.09;
  eul.set((o.pitch || 0) - E.my * k, (o.yaw || 0) + E.mx * k * 1.4, o.roll || 0, 'ZXY'); quat.setFromEuler(eul); sc3.setScalar(o.s);
  pv.set(o.x || 0, o.y || 0, o.z || 0); if (o.piv) pv.add(vB.fromArray(s.at).applyQuaternion(quat).multiplyScalar(-o.s * o.piv));
  M.compose(pv, quat, sc3); return u;
};
const you3 = (s, p, M, out) => { if (s.at) return out.fromArray(s.at).applyMatrix4(M); return out.set(0, E.tall ? 0.25 : 0, fit(2.5, 0.66) * 0.9); };
const hud = { ring: $('#you'), log: $('#log'), num: $$('[data-kill]') };
const NTH = '一二三四五六七', BATCH = { trilo: 0, drop2: 1, fish: 1, drop3: 2, gorg: 2, drop4: 3, ammo1: 3, drop5: 4, rex: 4, drop6: 5, human: 5 };
const log = (A, T, dk, i) => { // 左上角：現在是第幾批、進行到哪
  if (i < idx('earth')) return ''; if (A.id === 'earth') return dk < -0.4 ? '地球　實驗場' : '第一批　投放'; if (A.id === 'last') return dk < -0.4 ? '第六批　觀察中' : '第七批　投放';
  const n = NTH[BATCH[A.id] ?? 5]; if (A.drop) return dk < -0.4 ? '地球　已清空' : `第${n}批　投放`; return `第${n}批　${T > 0.12 && BATCH[A.id] < 5 ? '已毀滅' : '觀察中'}`;
};
function frame(p, t, dt) {
  E.t = t; U.uTime.value = t;
  let i = 0; while (i < S.length - 1 && p >= S[i + 1].a) i++;
  const A = S[i], B = S[Math.min(i + 1, S.length - 1)], T = A.tr ? clamp((p - A.b) / A.tr) : 0;
  // 祂的視線：先跟著你，後來就不跟了
  const auto = !mouse.seen, wx = auto ? Math.sin(t * 0.5) * 0.35 : mouse.x, wy = auto ? Math.sin(t * 0.37 + 1) * 0.2 : mouse.y, f = STILL ? 1 : 1 - Math.exp(-dt * 6), fs = STILL ? 1 : 1 - Math.exp(-dt * 2.4);
  E.gx += (wx - E.gx) * f; E.gy += (wy - E.gy) * f; E.mx += (wx - E.mx) * fs; E.my += (wy - E.my) * fs;
  pull += ((hold ? 1 : 0) - pull) * (1 - Math.exp(-dt * (hold ? 2.2 : 0.7)));

  const ga = got(A), gb = got(B); U.PA.value = ga.P; U.AA.value = ga.A; U.PB.value = gb.P; U.AB.value = gb.A;
  const ua = place(A, p, U.MA.value), ub = place(B, p, U.MB.value);
  const pal = (s, u, c0, c1) => { const k = s.pal2 ? ss(0.45, 0.72, u) : 0; const q = s.pal2 || s.pal; c0.value.set(...s.pal[0].map((x, j) => mix(x, q[0][j], k))); c1.value.set(...s.pal[1].map((x, j) => mix(x, q[1][j], k))); };
  pal(A, ua, U.cA0, U.cA1); pal(B, ub, U.cB0, U.cB1);
  U.uT.value = T; U.uLit.value.set(A.lit || 0, B.lit || 0); U.uGain.value.set(A.gain || 1, B.gain || 1); U.uFlow.value.set(A.flow || 0, B.flow || 0); U.uSpin.value.set(A.spin || 0, B.spin || 0);
  const v = A.via; U.uBlast.value = v.blast || 0; U.uTurb.value = v.turb || 0; U.uSwirl.value = v.swirl || 0; U.uFall.value = v.fall || 0; U.uSweep.value = v.sweep ?? 0.15; HOT[v.hot || 'uv'].forEach((c, j) => U['H' + j].value.set(...c)); U.uPray.value = pull * 2.4;
  // 「神」那一幕用長焦
  const o = (A.ortho || 0) * (1 - T) + (B.ortho || 0) * T, zoom = 1 + ss(0, 1, o) * 11, tan = Math.tan((FOV / 2) * PI / 180);
  cam.fov = 2 * Math.atan(tan / zoom) * 180 / PI; cam.position.z = D * zoom; cam.near = 0.05 * zoom; cam.far = 400 + D * zoom; cam.aspect = E.W / E.H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uD.value = D * zoom;
  U.uBlur.value = mix(1.15, 0.25, o); U.uDrift.value = calm ? 0 : 1 - o * 0.7;
  const hh = D * tan; U.uPtr.value.set(E.gx * hh * E.W / E.H, E.gy * hh, 1.15); U.uPtrK.value = mouse.seen ? 1 : 0.35;

  // 紅點：形體在變的時候，它自己走自己的路
  you3(A, p, U.MA.value, vA); you3(B, p, U.MB.value, vB); const tk = ss(0.12, 0.88, T); vMe.lerpVectors(vA, vB, tk);
  const me = mix(A.me ?? 1, B.me ?? 1, ss(0.15, 0.85, T)); you.visible = me > 0.01; // 紅點只在跟你有關的時候出現
  const end = i === S.length - 1; you.position.copy(vMe); const pulse = 1 + 0.12 * Math.sin(t * 2.6);
  you.material.uniforms.uK.value = (A === S[0] || A.id === 'empty' ? pulse : 0.9 + 0.1 * pulse) * (1 + pull * 1.5) * me; you.material.uniforms.uS.value = A === S[0] ? mix(1.25, 0.6, T) : A.id === 'empty' ? 0.85 : 0.6 + pull * 0.5;
  vB.copy(vMe).project(cam); const x = (vB.x * 0.5 + 0.5) * E.W, y = (0.5 - vB.y * 0.5) * E.H, rk = A.id === 'galaxy' ? ss(0.42, 0.6, (p - A.a) / A.hold) * (1 - ss(0, 0.25, T)) : 0; // 圈只在「你在這裡」出現一次
  U.uMe.value.set(vB.x, vB.y, 38 / E.H * rk);
  hud.ring.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${mix(3, 1, rk).toFixed(3)})`; hud.ring.style.opacity = rk.toFixed(3);

  // 投放
  const dk = A.drop ? p - A.a - A.drop : -9, G = U.MA.value.getMaxScaleOnAxis(); // dk：距離落地還有多少，負的是還在降
  U.uGain.value.set(A.gain || 1, (B.gain || 1) * (B.drop && B !== A ? 0.26 : 1)); U.uAwake.value = A.drop ? (dk < 0 ? 0 : 0.001 + dk * 8.5) : 9; if (A.drop) U.uAt.value.fromArray(A.at);
  const ck = A.drop ? ss(-A.drop - 0.02, -A.drop + 0.16, dk) * (1 - ss(0.3, 0.5, dk)) : 0; clouds.visible = ck > 0.002; clouds.material.uniforms.uK.value = ck; clouds.material.uniforms.uHole.value = 0.58 * ss(-0.52, -0.3, dk);
  const bk = A.drop ? ss(-0.4, -0.33, dk) * Math.max(1 - ss(0.12, 0.42, dk), end ? 0.75 : 0) : 0; beam.visible = bk > 0.002;
  if (beam.visible) { beam.position.copy(vA); beam.position.y -= 0.6 * G; beam.scale.set(2 * G, 6 * G, 1); const b = beam.material.uniforms; b.uK.value = bk; b.uW.value = ss(-0.4, -0.27, dk) * (end ? 1 : 1 - 0.85 * ss(0.08, 0.4, dk)); b.uHit.value = end ? 0 : Math.exp(-(((dk - 0.01) / 0.06) ** 2)); }
  U.uSpot.value = bk * ss(-0.36, -0.24, dk) * (end ? 1 : 1 - ss(0.05, 0.35, dk));
  const load = A.drop && !end && live[B.id]; cargo.visible = !!load && dk > -0.36 && dk < 0.4;
  if (cargo.visible) { const c = cargo.material.uniforms; c.P.value = load.P; c.A.value = load.A; c.uK.value = 2.6; c.uDk.value = dk; c.uC.value.copy(vA); c.uG.value = G;
    eul.set(0.12, ({ trilo: 0.15, fish: 0.3, gorg: 0.35, ammo1: 0.3, rex: 0.35, human: 0.1 })[B.id] + dk * 0.9, B.id === 'trilo' ? 0.45 : B.id === 'fish' ? -0.18 : 0, 'ZXY'); quat.setFromEuler(eul); sc3.setScalar((B.id === 'human' || B.id === 'trilo' ? 0.31 : 0.36) * G); pv.set(0, 0, 0); c.M.value.compose(pv, quat, sc3); }
  if (/^drop/.test(A.id)) { const q = clamp((p - A.a) / A.hold); beam.visible = clouds.visible = cargo.visible = false; U.uAwake.value = 9; pv.setFromMatrixPosition(U.MA.value); U.uC.value.set(pv.x, pv.y, G); U.uScan.value = mix(-1.3, 2.6, ss(0.1, 1, q)); dish.visible = true; dish.position.copy(pv); dish.scale.setScalar(1.6 * G); const c = dish.material.uniforms; c.uK.value = ss(0, 0.12, q) * (1 - ss(0.2, 0.7, T)); c.uOpen.value = ss(0, 0.3, q); c.uPix.value = 2 * D * tan / (E.H * dpr) / G; }
  else { U.uScan.value = -9; dish.visible = false; }
  const flash = end || /^drop/.test(A.id) ? 0 : Math.exp(-(((dk - 0.01) / 0.04) ** 2)) * (A.id === 'earth' ? 0.17 : 0.11), boom = i === 0 ? Math.exp(-(((T - 0.2) / 0.1) ** 2)) * 1.1 : 0; mOut.uniforms.uFlash.value = calm ? 0 : flash + boom + (A.id === 'rex' ? Math.exp(-(((T - 0.16) / 0.07) ** 2)) * 1.6 : 0);
  const en = Math.sin(PI * T); mOut.uniforms.uCA.value = 0.0025 + (calm ? 0 : en * 0.0085 * ((v.blast || 0) * 0.5 + (v.turb || 0) + 0.2)); mOut.uniforms.uBloom.value = 0.05 + en * 0.022;
  mOut.uniforms.uAt.value.set(vB.x * 0.5 + 0.5, vB.y * 0.5 + 0.5);
  U.uDim.value = i === 0 && T === 0 ? 0 : 1;

  const lg = log(A, T, dk, i); if (hud.log.textContent !== lg) hud.log.textContent = lg;
  type(p); for (const n of hud.num) { const s = S[idx(n.dataset.kill)]; n.style.setProperty('--x', ss(s.b - 0.26, s.b - 0.06, p).toFixed(3)); }
  if (!STILL) { const sec = (performance.now() - seen0) / 1000; if (!end) $('#total').textContent = sec < 60 ? `${Math.floor(sec)} 秒` : `${Math.floor(sec / 60)} 分 ${Math.floor(sec % 60)} 秒`; }
  document.documentElement.classList.toggle('praying', praying()); document.documentElement.classList.toggle('at-end', end); document.documentElement.classList.toggle('begun', p > 0.3);
  if (i !== lastI) { lastI = i; } sound.at(p, A.id, T, A.drop ? dk + 0.4 : -9);

  R.setRenderTarget(main); R.clear(); R.render(scene, cam);
  let src = main; for (const d of down) { mDown.uniforms.a.value = src.texture; mDown.uniforms.px.value.set(1 / src.width, 1 / src.height); draw(mDown, d); src = d; }
  for (let k = up.length - 1; k >= 0; k--) { mUp.uniforms.a.value = src.texture; mUp.uniforms.b.value = down[k].texture; mUp.uniforms.px.value.set(1 / src.width, 1 / src.height); mUp.uniforms.k.value = 1.0; draw(mUp, up[k]); src = up[k]; }
  mOut.uniforms.a.value = main.texture; mOut.uniforms.b.value = up[0].texture; draw(mOut, null);
}

const sound = createSound($('#sound'));
$('#again').addEventListener('click', () => { scrollTo({ top: 0, behavior: 'instant' }); cur = 0; seen0 = performance.now(); });
$('#about').addEventListener('click', () => $('#credits').showModal());
$('#credits').addEventListener('click', (e) => { if (e.target.id === 'credits' || e.target.closest('[data-close]')) $('#credits').close(); });

const goal = () => clamp(scrollY / unit, 0, LEN);
let prev = 0, slow = 0, frames = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.1, (now - prev) / 1000 || 0.016); prev = now;
  cur += (goal() - cur) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(goal() - cur) < 1e-4) cur = goal();
  frame(cur, (now - T0) / 1000, dt);
  // 跑不動就先降解析度，再減少點數
  if (document.documentElement.classList.contains('ready') && ++frames > 40 && document.visibilityState === 'visible') { slow += dt > 0.024 ? 1 : -0.5; slow = Math.max(0, slow); if (slow > 45) { slow = 0; if (dpr > 1) { dpr = Math.max(1, dpr - 0.35); size(); } else if (geo.drawRange.count > N * 0.35) geo.setDrawRange(0, Math.floor(geo.drawRange.count * 0.72)); } }
}
if (STILL) { load().then(() => { document.documentElement.classList.add('ready'); window.__still = (p, t = 4, mx, my) => { if (mx !== undefined) { mouse.x = mx; mouse.y = my; mouse.seen = true; } cur = p; frame(p, t, 0.016); R.getContext().finish(); }; window.__S = S.map((s) => [s.id, s.a, s.b, s.tr]); window.__LEN = LEN; }); }
else { history.scrollRestoration = 'manual'; scrollTo(0, 0); frame(0, 0, 0.016); requestAnimationFrame(loop); 
  const root = document.documentElement, go = () => { if (!root.classList.contains('ready')) return; root.classList.add('go'); seen0 = performance.now(); for (const n of ['pointerup', 'keydown']) removeEventListener(n, go); };
  for (const n of ['pointerup', 'keydown']) addEventListener(n, go);
  load().then(async () => { root.classList.add('ready'); if (await sound.auto()) go(); }); }
