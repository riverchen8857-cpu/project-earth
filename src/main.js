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
const lab = (id, la, lo, x, via) => ({ id, use: 'earth', me: 0, hold: 1.02, tr: 0.5, drop: 0.64, at: ll(la, lo), pal: BONE, lit: 1, gain: 1.15, m: (u) => ({ s: E.tall ? 0.53 : 0.78, yaw: -lo * PI / 180 + mix(-0.3, 0.3, u), pitch: 0.3, roll: 0.1, x: side(x).x, y: E.tall ? -0.12 : -0.69 }), via: { turb: 0.5, blast: 0.25, fall: -0.5, hot: 'ash', ...via } });
// 望遠鏡：位置、視野半徑、地球大小、湊近眼睛的程度、手拿著的晃動
const SX = 0.87, SY = () => (E.tall ? 0.46 : 0), SR = () => (E.tall ? 0.218 * Math.min(1, (E.W / E.H) / 0.462) : 0.44), SE = () => SR() * 3.25 * 0.4, near = (q) => ex(0.36, 1, ss(0.8, 1.36, q));
const drift = () => ({ x: side(SX).x - E.mx * 0.07 + Math.sin(E.t * 0.43) * 0.018, y: SY() - E.my * 0.055 + Math.sin(E.t * 0.61 + 1) * 0.018 });
const home = (id, o) => ({ id, use: 'earth', pal: BONE, lit: 1, at: onEarth, ...o });
const REX = [-0.40, 0.13, 0.78];
const S = [
  { id: 'dot', hold: 0.55, tr: 0.5, at: [0, 0, 0], pal: BONE, m: () => ({ s: 1 }), via: { blast: 1.6, turb: 0.4, sweep: 0 } },
  { id: 'web', hold: 0.5, tr: 0.7, at: [0.1, 0.05, 1.2], pal: STARS, gain: 1.5, m: (u) => ({ s: mix(0.75, 1.35, u), yaw: -0.5 + u * 0.7, pitch: 0.12, z: mix(-2, 2.2, u) }), via: { swirl: 1.4, turb: 0.5 } },
  { id: 'galaxy', hold: 0.8, tr: 0.65, at: ARM, pal: STARS, gain: 0.8, spin: 1, m: (u) => { const k = ss(0.45, 1, u); return { s: fit(1.75, 0.8) * ex(1, 26, k * k), yaw: 0.4 + u * 1.1, pitch: mix(1.05, 0.62, ss(0, 0.6, u)), roll: -0.22, piv: ss(0.3, 0.72, u) }; }, via: { turb: 0.25, sweep: 0.3 } },
  { id: 'earth', bin: 1, drop: 1.02, hold: 1.55, tr: 0.7, at: onEarth, pal: BONE, lit: 1, gain: 1.15, m: (u) => ({ s: mix(fit(1.22, 0.56) * mix(0.6, 1, ss(0, 0.3, u)), E.tall ? 0.62 : 0.8, ss(0.24, 0.46, u)), yaw: -LON * PI / 180 + mix(-0.9, 0.35, u), pitch: 0.34, roll: 0.12, x: side(0.55).x, y: E.tall ? mix(0.32, -0.12, ss(0.24, 0.46, u)) : mix(0, -0.68, ss(0.24, 0.46, u)) }), via: { blast: 0.5, turb: 0.55 } },
  { id: 'trilo', me: 0, bin: 1, hold: 0.85, tr: 0.6, at: [0, -0.62, 0.42], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.42, 0.62), yaw: mix(-0.75, 0.6, u), pitch: mix(-0.5, 0.2, u), roll: mix(0.55, 0.2, u), ...side(0.95, 0.42) }), via: { blast: 0.25, turb: 0.5, fall: 0.5, hot: 'ice' } },
  lab('drop2', 35, -45, -0.93),
  { id: 'fish', me: 0, bin: 1, hold: 0.8, tr: 0.6, at: [0.7, 0.05, 0], pal: BONE, lit: 1, gain: 1.7, m: (u) => { const k = ss(E.tall ? 0.08 : 0.2, 0.88, u), o = side(-1.05, 0.42), v = { pitch: mix(0.14, 0.04, k), roll: mix(0.1, -0.03, k) }; return E.tall ? { ...v, s: ex(0.55, 3.1, k), yaw: mix(0.05, -0.98, k), piv: ss(0, 0.7, k), x: mix(0, -0.06, k), y: mix(0.42, 0.5, k), g: mix(1, 1.7, k) } : { ...v, s: ex(1.42, 5.2, k), yaw: mix(-0.02, -0.95, k), piv: k, x: mix(o.x + 0.06, -0.85, k), y: mix(o.y || 0, 0.05, k), g: mix(1, 1.35, k) }; }, via: { turb: 0.9, sweep: 0.7, fall: -0.4, hot: 'deep' } },
  lab('drop3', 58, 45, 0.93),
  { id: 'gorg', me: 0, bin: 1, hold: 0.75, tr: 0.6, at: [-0.5, 0.42, 0.2], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.72, 0.43), yaw: mix(-0.5, 0.42, u), pitch: mix(0.05, 0.2, u), ...side(0.95, 0.42) }), via: { turb: 1.1, blast: 0.3, fall: -1.1, hot: 'lava' } },
  lab('drop4', 50, 5, -0.93),
  { id: 'ammo1', me: 0, bin: 1, hold: 0.65, tr: 0.6, at: [0, 0.02, -0.05], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.45, 0.52), yaw: mix(0.7, 2.0, u), pitch: 0.1, roll: -u * 1.1, ...side(-0.95, 0.42) }), via: { swirl: 3.2, turb: 0.4, hot: 'ash' } },
  lab('drop5', 47, -105, 0.93),
  { id: 'rex', me: 0, bin: 1, hold: 1.0, tr: 0.65, at: REX, pal: BONE, lit: 1, gain: 1.45, m: (u) => { if (E.tall) { const k = ss(0.06, 0.95, u), h = ss(0, 0.7, k); return { s: ex(0.69, 7.4, k), yaw: mix(1.45, 0.42, k), pitch: mix(0.02, 0.08, k), piv: h, x: mix(-0.05, -0.2, k), y: mix(0.4, 0.46, k), g: mix(1, 3.2, ss(0.3, 1, k)) }; } const k = ss(0.3, 0.92, u); return { s: ex(fit(1.75, 0.42), fit(5.0, 0.42), k), yaw: mix(1.45, 0.52, k), pitch: mix(0.02, 0.1, k), piv: k, x: mix(E.tall ? 0 : 0.72, E.tall ? 0 : 0.35, k), y: mix(0, 0.5, k) + (E.tall ? 0.4 : 0) }; }, via: { blast: 2.6, turb: 0.7, sweep: 0.8, hot: 'sky' } },
  lab('drop6', 9, 38, 0.93, { hot: 'lava' }),
  { id: 'human', bin: 1, hold: 1.15, tr: 0.75, at: [0.27, 0.06, 0.55], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.3, 0.6), yaw: mix(-1.1, 0.06, ss(0.05, 0.85, u)), pitch: mix(0.12, 0, u), ...side(0.8, 0.4) }), via: { turb: 0.45, sweep: 0.6, fall: -0.5 } },
  { id: 'babel', me: 0, bin: 1, hold: 1.1, tr: 0.8, at: [0.1, 0.68, 0.24], pal: BONE, lit: 1, gain: 1.25, m: (u) => { const k = ss(0, 0.75, u); return { s: fit(2.1, 0.46), yaw: mix(-0.6, 1.5, u), pitch: mix(0.42, -0.18, k), y: mix(1.0, -1.0, k) * (E.tall ? 0.42 : 1) + (E.tall ? 0.42 : 0), x: side(-0.75).x }; }, via: { fall: 1.9, turb: 0.5, sweep: -1 } },
  { id: 'pray', me: 0, bin: 1, hold: 1.2, tr: 0.95, at: [0.0, 0.93, 0.02], pal: BONE, lit: 1, gain: 1.7, m: (u) => ({ s: fit(1.3, 0.58), yaw: mix(-0.5, 0.75, u), pitch: 0.06, ...side(0.8, 0.4) }), via: { turb: 0.35, sweep: -1, fall: -1.4, hot: 'lava' } },
  { id: 'sparks', hold: 0.9, tr: 0.75, at: [0, 0.4, 0], pal: EMBER, gain: 3.4, flow: 1, m: (u) => ({ s: 1, y: mix(-0.6, -5.2, ss(0.1, 0.9, u)), x: side(0.75).x * (1 - ss(0, 0.6, u)) }), via: { turb: 0.8, swirl: 1.2 } },
  // 正面是「神」，轉九十度是一隻眼睛。鏡頭拉遠、用長焦，兩個方向才會都對得起來
  { id: 'shen', me: 0, bin: 1, hold: 2.0, tr: 0.6, at: [-0.6, 0.8, 0], pal: GOLD, pal2: BONE, gain: 0.62, ortho: 1, still: 1, m: (u) => ({ s: fit(1.3, 0.54) * mix(1, 0.82, ss(0.42, 0.78, u)), yaw: -PI / 2 * ss(0.42, 0.78, u), y: mix(0, 0.34, ss(0.42, 0.78, u)) + (E.tall ? 0.15 : 0) }), via: { turb: 0.25 } },
  { id: 'eye', hold: 1.9, tr: 0.7, at: null, pal: IRIS, lit: 0.45, gain: 0.85, m: (u) => { const k = ss(0.55, 0.8, u), g = (1 - k) * ss(0.08, 0.2, u); return { s: fit(2.5, 0.66) * mix(1, 0.52, k), yaw: E.gx * 0.42 * g + k * 2.75, pitch: -E.gy * 0.34 * g + k * 0.35, y: E.tall ? 0.25 : 0 }; }, via: { blast: 0.5, turb: 0.1 } },
  { id: 'field', hold: 1.5, tr: 0.9, at: FIELD_ME, pal: IRIS, lit: 0.3, gain: 1.25, m: (u) => { const k = ss(0.12, 0.86, u); return { s: fit(1.3, 0.343) * ex(1, 1 / (E.tall ? 88 : 62), k), piv: 1 - ss(0.3, 0.85, u), pitch: mix(0, -0.35, ss(0.2, 0.7, u)), roll: u * 0.5, y: (E.tall ? 0.25 : 0) * (1 - k) }; }, via: { swirl: 2.4, turb: 0.05 } },
  home('empty', { hold: 2.05, tr: 0.35, gain: 1.1, m: (u) => ({ s: SE() * near(u * 3.3 - 0.9) * mix(0.42, 1, ss(0.45, 0.86, u * 3.3 - 0.9)), yaw: -LON * PI / 180 + mix(-0.4, 0.06, u), pitch: 0.3, roll: 0.12, ...drift() }), via: {} }),
  home('last', { hold: 1.6, tr: 0, gain: 1.1, m: (u) => ({ s: SE(), yaw: -LON * PI / 180 + mix(0.04, 0.3, u), pitch: 0.3, roll: 0.12, ...drift() }), via: {} }),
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
  uBlast: F(), uTurb: F(), uSwirl: F(), uFall: F(), uSweep: F(), H0: V3(), H1: V3(), H2: V3(), uDrift: F(1), uPtr: V3(), uPtrK: F(), uAsp: F(1), uBlur: F(1), uDef: F(), uPray: F(), uBeg: F(), uRise: F(), uTr: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) }, uTv: { value: Array.from({ length: 9 }, () => new THREE.Vector2()) }, uTk: F(), uDim: F(1), uAwake: F(9), uAt: V3(), uBase: F(1), uMap: F(null), uE: { value: new THREE.Vector2() }, uCl: { value: new THREE.Vector2() }, uMe: V3(),
};
const dust = new THREE.Points(geo, new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  vertexShader: `
    uniform sampler2D PA, PB, AA, AB; uniform mat4 MA, MB; uniform float uT, uTime, uPx, uD, uBlast, uTurb, uSwirl, uFall, uSweep, uDrift, uPtrK, uAsp, uBlur, uDef, uPray, uBeg, uRise, uDim, uTk; uniform vec4 uTr[9]; uniform vec2 uTv[9];
    uniform vec3 cA0, cA1, cB0, cB1, uPtr, uMe, H0, H1, H2; uniform vec2 uLit, uGain, uFlow, uSpin; uniform float uAwake, uBase; uniform sampler2D uMap; uniform vec2 uE, uCl; uniform vec3 uAt; varying vec3 vC;
    vec4 hash4(float n){ vec4 p = fract(vec4(n) * vec4(.1031, .1030, .0973, .1099)); p += dot(p, p.wzxy + 33.33); return fract((p.xxyz + p.yzzw) * p.zywx); }
    vec3 flow(vec3 p){ return vec3(sin(p.y * 1.7 + p.z * 1.1) + sin(p.z * 3.1 - p.y * 2.3) * .5, sin(p.z * 1.9 + p.x * 1.3) + sin(p.x * 2.9 - p.z * 2.1) * .5, sin(p.x * 1.6 + p.y * 1.2) + sin(p.y * 3.3 - p.x * 2.7) * .5); }
    vec3 spin(vec3 p, float k){ float r = length(p.xz), a = k * uTime * .05 / (r + .25), c = cos(a), s = sin(a); p.xz = mat2(c, -s, s, c) * p.xz; return p; }
    float light(vec3 n, vec3 p, float k, out float cool){
      float f = smoothstep(-.12, .3, n.z), key = max(dot(n, normalize(vec3(-.55, .62, .56))), 0.), rim = pow(1. - abs(n.z), 3.) * max(dot(n, normalize(vec3(.8, .1, -.35))), 0.);
      vec3 d = uPtr - p; float dd = dot(d, d), lamp = max(dot(n, d / sqrt(dd + 1e-4)), 0.) / (.25 + dd * 1.6) * uPtrK; // 你靠近的地方會被照亮
      cool = clamp(rim * 3. / (key + .15), 0., 1.);
      return mix(1., (.1 + 1.25 * key + rim * 1.6 + lamp * 1.5) * mix(.035, 1., f), k);
    }
    vec3 land(vec3 p, float e){ p = normalize(p); vec3 c = texture2D(uMap, vec2(atan(p.x, p.z) / 6.28319 + .5, asin(clamp(p.y, -1., 1.)) / 3.14159 + .5)).rgb; c = c * c * 1.3 + c * .42; float l = dot(c, vec3(.3, .55, .15)); c = mix(l * mix(vec3(.84, .92, 1.08), vec3(1.08, .98, .84), smoothstep(-.08, .08, c.r - c.b)), c, .42) * .86 + vec3(.012, .013, .016); return c * mix(1., .5, smoothstep(.02, .2, c.b - c.r) * step(.9, e)); }
    void main(){
      int i = gl_VertexID; ivec2 ij = ivec2(i % ${SIZE}, i / ${SIZE});
      vec4 a = texelFetch(PA, ij, 0), b = texelFetch(PB, ij, 0), na = texelFetch(AA, ij, 0), nb = texelFetch(AB, ij, 0), h = hash4(float(i) + 1.);
      // 往上升的祈禱
      if (uFlow.x > .5){ a.y = mod(a.y + 1. + uRise * (.16 + .3 * h.x), 7.) - 1.; a.w *= smoothstep(-1., -.7, a.y) * pow(max(1. - (a.y + 1.) / 7., 0.), 1.5) * 1.5; a.xz += flow(vec3(a.y * .9, h.y * 6., uTime * .2)).xz * .05; }
      if (uFlow.y > .5){ b.y = mod(b.y + 1. + uRise * (.16 + .3 * h.x), 7.) - 1.; b.w *= smoothstep(-1., -.7, b.y) * pow(max(1. - (b.y + 1.) / 7., 0.), 1.5) * 1.5; b.xz += flow(vec3(b.y * .9, h.y * 6., uTime * .2)).xz * .05; }
      vec3 oa = spin(a.xyz, uSpin.x), ob = spin(b.xyz, uSpin.y);
      float an = 9., rip = 0.; if (uAwake < 8.){ an = acos(clamp(dot(normalize(a.xyz), uAt), -1., 1.)); float w = an - uAwake; rip = cos(w * 30.) * exp(-pow((w + .16) / .2, 2.)) * smoothstep(0., .12, uAwake) * exp(-uAwake * .75); oa *= 1. + rip * .032; }
      vec3 pa = (MA * vec4(oa, 1.)).xyz, pb = (MB * vec4(ob, 1.)).xyz;
      // 按住祈禱：一部分的點離開雙手往上飄，放開就掉回來
      float beg = 0., ember = 0.;
      if (uBeg > .002){ beg = uBeg * smoothstep(-1.5, 1.1, pa.y); float w = smoothstep(h.z * .5, h.z * .5 + .3, uBeg * .62), age = fract(uTime * (.13 + .17 * h.x) + h.y); ember = w * step(h.z, .55);
        pa.y += ember * age * (1.5 + 1.1 * h.w); pa += flow(vec3(pa.x * 1.6, pa.y * 1.1 - uTime * .35, h.x * 4.)) * vec3(.13, .03, .13) * ember * age * (1. + age); ember *= smoothstep(0., .06, age); a.w = mix(a.w, max(a.w, .5) * pow(1. - age, 1.3) * 1.5, ember); }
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
      float lit0 = uAwake < 8. ? smoothstep(uAwake, uAwake - .55, an) : 0.;
      vec3 colA = mix(cA0, cA1, max(na.w, ca * uLit.x)), colB = mix(cB0, cB1, max(nb.w, cb * uLit.y)); // 地球：彩色；清空時褪成灰；光滴下去顏色才回來
      if (uE.x > .5) colA = mix(colA, land(a.xyz, a.w), max(uCl.x, lit0)); if (uE.y > .5) colB = mix(colB, land(b.xyz, b.w), uCl.y);
      vec3 col = mix(colA, colB, f);
      if (uBeg > .002){ float k = 1. - f; col = mix(col, mix(vec3(1., .5, .18), vec3(1., .8, .5), h.w), clamp(beg * .75 + ember, 0., 1.) * k); L *= 1. + (beg * 1.1 + ember * 1.2) * k; }
      // 變動中的點帶著能量的顏色
      vec3 hot = mix(mix(H0, H1, co * co), H2, smoothstep(.45, 1., h.z) * e);
      float go = e * min(1., length(pb - pa) * .5 + uBlast * .4 + uTurb * .5);
      col = mix(col, hot, clamp(go * 1.25, 0., 1.)); L += go * (.07 + .5 * h.w * h.w * h.w);
      if (uAwake < 8.){ float lit = smoothstep(uAwake, uAwake - .55, an), front = exp(-pow((an - uAwake) / .07, 2.)) * smoothstep(3.6, 1.6, uAwake), glow = exp(-max(uAwake - an, 0.) * 1.5) * lit;
        L *= mix(mix(uBase, 1., lit), 1., f); L += (front * .55 + max(rip, 0.) * 1.5 + glow * (.03 + .3 * h.y * h.y * h.y)) * (1. - f) * smoothstep(-.1, .3, normalize(mat3(MA) * a.xyz).z); col = mix(col, vec3(1., .86, .6), clamp(front + glow * .3, 0., 1.) * (1. - f)); }
      vec4 v = viewMatrix * vec4(p, 1.); vec4 clip = projectionMatrix * v;
      // 滑鼠劃過：光點被撥開、亮起來，再慢慢合回去
      if (uTk > .01){ vec2 q = clip.xy / clip.w * vec2(uAsp, 1.), push = vec2(0.); float g = 0.;
        for (int k = 0; k < 9; k++){ vec2 d = q - uTr[k].xy; float r = uTr[k].w, w = exp(-dot(d, d) / (r * r)) * uTr[k].z; g += w; push += (d / (length(d) + .03) * .6 + uTv[k] * .55) * w; }
        g = 1. - exp(-g * .75); push *= .03 + .3 * h.x * h.x * h.x + .1 * h.w * h.w; clip.xy += push / vec2(uAsp, 1.) * clip.w; col = mix(col, mix(vec3(1., .62, .3), vec3(1., .9, .72), h.y), g * .85); L = L * (1. + g * (2.2 + 5. * h.z * h.z)) + g * .05 * step(.002, L); }
      float z = max(-v.z, .02), coc = abs(z - uD) / z * uBlur;
      float sz = uPx * uD / z * (1.0 + 1.7 * pow(h.w, 14.)), big = sz + coc * uPx * 7. + uDef * uPx * 1.6;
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
you.frustumCulled = false; you.renderOrder = 1; scene.add(you);

// 投放：滴管懸在上面，一滴光落下，就是一批
const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending };
const pip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  uniforms: { uK: F(), uSz: { value: new THREE.Vector2(1, 1) }, uTip: F(), uY: F(), uR: F(), uTail: F(1), uTrail: F(), uTime: U.uTime, uPix: F(0.002), uTube: F(1), uPs: F(1) }, ...ADD,
  vertexShader: `uniform vec2 uSz; varying vec2 q; void main(){ q = position.xy * uSz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * vec3(uSz, 1.), 1.); }`,
  fragmentShader: `uniform float uK, uTip, uY, uR, uTail, uTrail, uTime, uPix, uTube, uPs; varying vec2 q;
    void main(){ vec3 c = vec3(0.); float x = q.x / uPs, y = (q.y - uTip) / uPs, ax = abs(x);
      // 玻璃管＋橡皮頭
      float w = mix(.012, .03, smoothstep(.0, .11, y)), in1 = smoothstep(-uPix, uPix, y) * smoothstep(.235 + uPix, .235 - uPix, y) * uTube, wall = exp(-pow((ax - w) / (.0025 + uPix), 2.)), side = x < 0. ? 1. : .5;
      c += vec3(.8, .88, 1.) * in1 * (wall * .9 * side + step(ax, w) * (.03 + .14 * pow(ax / w, 3.)) + exp(-pow((x + w * .5) / (.002 + uPix), 2.)) * .4);
      c += vec3(1., .9, .72) * in1 * smoothstep(w * .92, w * .5, ax) * (.2 + .7 * exp(-y * 14.)) * smoothstep(.2, .02, y);
      float bw = .052 * sqrt(max(1. - pow((y - .335) / .115, 2.), 0.)), bi = smoothstep(bw + uPix, bw - uPix, ax) * step(.001, bw) * uTube, be = ax / max(bw, 1e-3); c += vec3(.78, .74, .7) * bi * (.05 + .5 * pow(be, 4.) * side + .3 * exp(-pow((x + bw * .45) / .008, 2.)));
      c += vec3(.8, .88, 1.) * uTube * smoothstep(.04, .036, ax) * exp(-pow((y - .235) / (.006 + uPix), 2.)) * .6;
      // 水滴：下圓上尖
      x = q.x; ax = abs(x); vec2 p = vec2(x, q.y - uY); float ya = clamp(p.y / (uR * uTail), 0., 1.), re = p.y > 0. ? uR * (1. - ya) * sqrt(1. + 2. * ya) : sqrt(max(uR * uR - p.y * p.y, 0.)), e = p.y > 0. ? ax / max(re, 1e-4) : length(p) / uR;
      if (uR > .001){ float inside = step(ya, .995) * smoothstep(1. + uPix / uR * 1.5, 1. - uPix / uR * 1.5, e), rim = pow(clamp(e, 0., 1.), 5.); vec2 g = p / uR;
        float hi = exp(-dot((g - vec2(-.38, .30)) * vec2(3.4, 2.2), (g - vec2(-.38, .30)) * vec2(3.4, 2.2))), ca = exp(-pow((length(g - vec2(.08, .12)) - .74) / .16, 2.)) * smoothstep(.1, -.8, g.y + g.x * -.3);
        c += inside * (vec3(1., .87, .64) * (.32 + rim * .9 + ca * 1.5) + vec3(1., .98, .94) * hi * 2.6);
        float d = length(p * vec2(1., p.y > 0. ? .8 : 1.)); c += vec3(1., .82, .55) * (exp(-d / uR * 1.5) * .34 + exp(-d * 5.) * .05); 
        c += vec3(1., .88, .66) * uTrail * exp(-ax * ax / (uR * uR * .12)) * smoothstep(0., uR, p.y) * exp(-p.y * 3.2) * .35; }
      gl_FragColor = vec4(c * uK, 1.); }`,
}));
pip.frustumCulled = false; pip.visible = false; pip.renderOrder = 4; scene.add(pip);
// 結尾：第一視角。把望遠鏡湊到眼前，對焦，圓形視野裡是遠遠的地球。拿望遠鏡的就是看網站的人
const scope = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { uAsp: U.uAsp, uTime: U.uTime, uC: { value: new THREE.Vector2() }, uR: F(0.3), uK: F(), uEye: F(), uPix: F(0.001), uSway: { value: new THREE.Vector2() }, uDef: F() }, ...ADD,
  vertexShader: `uniform float uAsp; varying vec2 q; void main(){ q = position.xy * .5 * vec2(uAsp, 1.); gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `uniform float uTime, uR, uK, uEye, uPix, uDef; uniform vec2 uC, uSway; varying vec2 q;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float h1(float n){ return fract(sin(n * 91.17) * 47453.5); } float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
    float stars(vec2 p, float n, float w){ vec2 g = p * n, i = floor(g), f = fract(g) - .5; float k = h(i), d = length(f - (vec2(h(i + 3.), h(i + 7.)) - .5) * .7); return step(.86, k) * exp(-d * d / (w * w)) * (.3 + 1.4 * pow(h(i + 11.), 4.)) * (.75 + .25 * sin(uTime * (1. + k * 3.) + k * 90.)); }
    void main(){ vec2 p = (q - uC) / uR; float r = length(p), a = atan(p.y, p.x), px = uPix / uR; vec3 c = vec3(0.);
      float edge = .035 + uDef * .05, in1 = smoothstep(1. + edge, 1. - edge, r); // 離眼睛很近的鏡筒邊緣是糊的
      vec2 s = p * (1. + .06 * r * r) + uSway; float w = .05 + uDef * .22, st = stars(s, 13., w * 1.1) + stars(s + 4.7, 27., w * 1.7) * .6; c += in1 * mix(vec3(1., .9, .78), vec3(.72, .82, 1.), h(floor(s * 13.))) * st * .8 / (1. + uDef * 9.);
      c += in1 * (vec3(.030, .036, .052) * (1. - .55 * r * r) + vec3(.02, .035, .07) * exp(-r * r * 5.));
      // 鏡片邊緣的色散與鏡筒內壁
      float e = r - 1.; c += vec3(1., .42, .14) * exp(-pow((e + .030) / .022, 2.)) * .10 + vec3(.2, .45, 1.) * exp(-pow((e + .004) / .024, 2.)) * .17;
      float wall = smoothstep(0., .05, e) * smoothstep(.62, .04, e), gl = pow(max(cos(a - 2.25), 0.), 3.), gb = pow(max(cos(a + .75), 0.), 5.); c += vec3(1., .88, .7) * wall * (.010 + .085 * gl + .04 * gb) + vec3(1., .9, .75) * exp(-pow((e - .1) / .035, 2.)) * (.10 * gl + .04 * gb) + vec3(1., .88, .7) * exp(-pow((e - .27) / .03, 2.)) * .03 * gl;
      // 鏡片上的反光，和貼近鏡片的那隻眼睛
      vec2 f1 = p - vec2(-.5, .56), f2 = p - vec2(.42, -.5); c += in1 * (vec3(.6, .75, 1.) * exp(-dot(f1, f1) * 9.) * .035 + vec3(.9, .5, .3) * exp(-pow((length(f2) - .12) / .03, 2.)) * .02);
      vec2 g = p + uSway * .8; float d = length(g), an = atan(g.y, g.x), fib = pow(vn(an * 14. + sin(d * 8.) * .4 + 40.) * .6 + vn(an * 37. + 9.) * .4, 1.6); c += in1 * uEye * smoothstep(.5, .62, d) * smoothstep(1.02, .86, d) * fib * mix(vec3(1., .6, .28), vec3(.45, .55, 1.), smoothstep(.55, .95, d)) * .17;
      // 細十字線
      float cx = smoothstep(px * 1.2, 0., abs(p.y)) + smoothstep(px * 1.2, 0., abs(p.x)); c += in1 * vec3(.85, .88, .95) * cx * smoothstep(.56, .62, r) * smoothstep(1., .9, r) * .16 * (1. - uDef);
      gl_FragColor = vec4(c * uK, 1.); }`,
}));
scope.frustumCulled = false; scope.visible = false; scope.renderOrder = -1; scene.add(scope);

// 拿著滴管的手。只有手，看不到是誰
const HS = small ? 256 : 384, handGeo = new THREE.BufferGeometry(); handGeo.setDrawRange(0, HS * HS); handGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); const held = {};
const PINCH = [-0.31, -0.515, 0.39], hand = new THREE.Points(handGeo, new THREE.ShaderMaterial({
  uniforms: { P: F(null), A: F(null), M: { value: new THREE.Matrix4() }, uL: V3(), uLK: F(), uPx: U.uPx, uK: F(), uTime: U.uTime }, ...ADD,
  vertexShader: `uniform sampler2D P, A; uniform mat4 M; uniform vec3 uL; uniform float uLK, uPx, uK, uTime; varying vec3 vC;
    void main(){ int i = gl_VertexID; ivec2 ij = ivec2(i % ${HS}, i / ${HS}); vec4 a = texelFetch(P, ij, 0), na = texelFetch(A, ij, 0); vec3 h = fract(vec3(float(i)) * vec3(.1031, .7297, .3711));
      vec4 w = M * vec4(a.xyz, 1.); vec3 n = normalize(mat3(M) * (na.xyz * 2. - 1.)); float f = smoothstep(-.05, .3, n.z), key = max(dot(n, normalize(vec3(-.35, .8, .5))), 0.), rim = pow(1. - abs(n.z), 3.);
      vec3 d = uL - w.xyz; float dd = dot(d, d), warm = max(dot(n, d / sqrt(dd + 1e-4)) * .7 + .3, 0.) / (.05 + dd * 5.) * .07 * uLK; // 被那一滴光照亮
      float arm = smoothstep(.95, .1, a.x); vC = (mix(vec3(1., .9, .78), vec3(.8, .88, 1.), rim) * (.09 + 1.0 * key + rim * .7) + vec3(1., .82, .55) * warm) * a.w * f * arm * uK * (.55 + .9 * h.y);
      w.xyz += (h - .5) * .003; gl_Position = projectionMatrix * viewMatrix * w; gl_PointSize = max(1.35 * uPx, 1.15); if (vC.b + vC.r < .003) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `varying vec3 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC * (1. - r), 1.); }`,
}));
hand.frustumCulled = false; hand.visible = false; hand.renderOrder = 3; scene.add(hand);
// 結尾：手拿著的單筒望遠鏡。原點在目鏡中心，鏡筒往 -z
const spyMat = (tint, dim) => new THREE.ShaderMaterial({
  uniforms: { P: F(null), A: F(null), M: { value: new THREE.Matrix4() }, uPx: U.uPx, uK: F(), uKeep: F(0), uDef: F(), uT: { value: new THREE.Vector3(...tint) }, uCam: V3() }, ...ADD,
  vertexShader: `uniform sampler2D P, A; uniform mat4 M; uniform float uPx, uK, uKeep, uDef; uniform vec3 uT, uCam; varying vec3 vC;
    // 望遠鏡是實心的：從眼睛看過去，被鏡筒擋住的點不畫
    float hid(vec3 p, float r, float z0, float z1){ vec3 d = uCam - p; float A = dot(d.xy, d.xy), B = dot(p.xy, d.xy), C = dot(p.xy, p.xy) - r * r, q = B * B - A * C; if (q > 0.){ float t = (-B + sqrt(q)) / A, z = p.z + d.z * t; if (t > .004 && t < 1. && z > z0 && z < z1) return 0.; } float tc = (z1 - p.z) / d.z; vec2 c = p.xy + d.xy * tc; return (tc > .004 && tc < 1. && dot(c, c) < r * r) ? 0. : 1.; }
    // 手也是實心的：拳頭後面的鏡筒不畫
    float fist(vec3 p){ vec3 R = vec3(.30, .29, .35), o = (p - vec3(.05, .05, -.73)) / R, d = (uCam - p) / R; float A = dot(d, d), t = clamp(-dot(o, d) / A, 0., 1.); vec3 c = o + d * t; return smoothstep(.85, 1.05, dot(c, c)); }
    void main(){ int i = gl_VertexID; ivec2 ij = ivec2(i % 256, i / 256); vec4 a = texelFetch(P, ij, 0), na = texelFetch(A, ij, 0); vec3 h = fract(vec3(float(i)) * vec3(.1031, .7297, .3711));
      vec3 l = a.xyz * 2. + vec3(1.6, 0., -1.6); vec4 w = M * vec4(l, 1.); vec3 n = normalize(mat3(M) * (na.xyz * 2. - 1.)); float f = smoothstep(-.05, .3, n.z), key = max(dot(n, normalize(vec3(-.4, .75, .55))), 0.), rim = pow(1. - abs(n.z), 3.), spec = pow(key, 14.);
      float cut = smoothstep(3.4, 2.4, l.x) * mix(1., smoothstep(-.30, -.12, l.z), uKeep); float inGrip = ${dim ? 'mix(1., .14, smoothstep(-1.16, -1.10, l.z) * smoothstep(-.46, -.58, l.z))' : '1.'}; cut *= inGrip * ${dim ? '(l.z < -1.12 ? fist(l) : 1.)' : '1.'} * mix(hid(l, .14, -2.7, -.16) * hid(l, .158, -2.7, -1.58) * hid(l, .166, -.075, -.004), 1., step(.5, uKeep) * ${dim.toFixed(1)}); vC = (uT * (.08 + .95 * key + spec * 1.3 * ${dim.toFixed(2)}) + vec3(.8, .88, 1.) * rim * .55) * a.w * f * cut * uK * (.55 + .9 * h.y);
      vec4 v = viewMatrix * w; float big = max(1.35 * uPx, 1.15) + uDef * uPx * 9.; vC *= pow(max(1.35 * uPx, 1.15) / big, 1.6); w.xyz += (h - .5) * .003; gl_Position = projectionMatrix * v; gl_PointSize = big; if (max(vC.r, vC.b) < .0015 || -v.z < .1) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `varying vec3 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC * (1. - r), 1.); }`,
});
const spyGeo = new THREE.BufferGeometry(); spyGeo.setDrawRange(0, 65536); spyGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
const spyKit = makeKit(256), grip = new THREE.Points(spyGeo, spyMat([1, 0.9, 0.78], 0)), tube = new THREE.Points(spyGeo, spyMat([1, 0.72, 0.38], 1)); for (const o of [grip, tube]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 3; scene.add(o); }
// 手和望遠鏡擋得住後面的地球：先用黑色把輪廓蓋掉，再畫光點。只有對準目鏡時，中間才看得穿
const INK = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.NormalBlending }, inkMat = () => new THREE.MeshBasicMaterial({ color: 0, ...INK });
const inkHand = new THREE.Points(spyGeo, new THREE.ShaderMaterial({ ...INK, uniforms: { P: F(null), M: { value: new THREE.Matrix4() }, uCam: V3(), uS: F(1), uO: F(1) },
  vertexShader: `uniform sampler2D P; uniform mat4 M; uniform vec3 uCam; uniform float uS; void main(){ int i = gl_VertexID; vec4 a = texelFetch(P, ivec2(i % 256, i / 256), 0); vec3 l = a.xyz * 2. + vec3(1.6, 0., -1.6), d = uCam - l; float t = -l.z / d.z; vec2 c = l.xy + d.xy * t; vec4 v = viewMatrix * M * vec4(l, 1.); gl_Position = projectionMatrix * v; gl_PointSize = uS * 5. / max(-v.z, .5); if (a.w < .001 || (t > 0. && t < 1. && dot(c, c) < .034)) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `uniform float uO; void main(){ vec2 q = gl_PointCoord * 2. - 1.; if (dot(q, q) > 1.) discard; gl_FragColor = vec4(0., 0., 0., uO); }` }));
const inkTube = new THREE.Group(), inkSide = inkMat(), inkCap = inkMat();
for (const [r0, r1, z0, z1] of [[0.18, 0.152, 0, 0.2], [0.152, 0.152, 0.2, 1.42], [0.18, 0.2, 1.42, 2.72]]) { const g = new THREE.CylinderGeometry(r0, r1, z1 - z0, 48, 1, true); g.rotateX(PI / 2); g.translate(0, 0, -(z0 + z1) / 2); inkTube.add(new THREE.Mesh(g, inkSide)); }
inkTube.add(new THREE.Mesh(new THREE.RingGeometry(0.145, 0.181, 64), inkSide), new THREE.Mesh(new THREE.CircleGeometry(0.15, 48), inkCap)); inkTube.matrixAutoUpdate = false;
for (const o of [inkHand, ...inkTube.children]) { o.frustumCulled = false; o.renderOrder = 2; } inkHand.visible = inkTube.visible = false; scene.add(inkHand, inkTube);
const SN = 1400, splash = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
  uniforms: { uT: F(), uC: V3(), uG: F(1), uPx: U.uPx }, ...ADD,
  vertexShader: `uniform float uT, uG, uPx; uniform vec3 uC; varying float vL; void main(){ float a = position.x * 6.2832, v = .55 + .6 * position.y, k = position.z; vec3 d = vec3(cos(a) * v * .42, 0., sin(a) * v * .42) * uT; d.y = (v * (1.1 + .5 * sin(a * 9.)) * uT - 1.75 * uT * uT) * .55; if (k > .93) d = vec3(d.x * .12, (1.5 * uT - 1.7 * uT * uT) * (.4 + .8 * position.y) * .6, d.z * .12);
    gl_Position = projectionMatrix * viewMatrix * vec4(uC + d * uG, 1.); vL = smoothstep(0., .06, uT) * smoothstep(1., .35, uT) * step(-.03, d.y) * (.4 + k); gl_PointSize = uPx * (1.6 + 2.6 * pow(position.y, 6.)); if (vL < .002) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `varying float vL; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vec3(1., .88, .66) * vL * 1.5 * (1. - r), 1.); }`,
}));
splash.geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: SN * 3 }, (_, i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); }), 3)); splash.frustumCulled = false; splash.visible = false; splash.renderOrder = 4; scene.add(splash);

/* ---------- 後製：柔光、色散、顆粒 ---------- */
const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
const rt = () => new THREE.WebGLRenderTarget(2, 2, HF), main = rt(), down = Array.from({ length: 6 }, rt), up = Array.from({ length: 5 }, rt);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: `varying vec2 v; ${fragmentShader}` });
const mDown = pass(`uniform sampler2D a; uniform vec2 px; void main(){ vec3 c = texture2D(a, v).rgb * 4.; c += texture2D(a, v + px * vec2(1., 1.)).rgb + texture2D(a, v + px * vec2(-1., 1.)).rgb + texture2D(a, v + px * vec2(1., -1.)).rgb + texture2D(a, v - px).rgb; gl_FragColor = vec4(min(c / 8., 24.), 1.); }`, { a: F(null), px: { value: new THREE.Vector2() } });
const mUp = pass(`uniform sampler2D a, b; uniform vec2 px; uniform float k; void main(){ vec3 c = vec3(0.); c += texture2D(a, v + px * vec2(-1., 0.)).rgb * 2. + texture2D(a, v + px * vec2(1., 0.)).rgb * 2. + texture2D(a, v + px * vec2(0., 1.)).rgb * 2. + texture2D(a, v + px * vec2(0., -1.)).rgb * 2. + texture2D(a, v + px).rgb + texture2D(a, v - px).rgb + texture2D(a, v + px * vec2(1., -1.)).rgb + texture2D(a, v + px * vec2(-1., 1.)).rgb; gl_FragColor = vec4(texture2D(b, v).rgb + c / 12. * k, 1.); }`, { a: F(null), b: F(null), px: { value: new THREE.Vector2() }, k: F(1) });
const mOut = pass(`uniform sampler2D a, b; uniform float uTime, uCA, uAsp, uBloom, uFlash, uLid; uniform vec2 uAt; 
  float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){ vec2 d = (v - .5) * uCA * dot(v - .5, v - .5) * 4.; vec3 c = vec3(texture2D(a, v - d).r, (texture2D(a, v - d * .5).g + texture2D(a, v + d * .5).g) * .5, texture2D(a, v + d).b); vec3 g = vec3(texture2D(b, v - d * 1.5).r, texture2D(b, v).g, texture2D(b, v + d * 1.5).b);
    c = c + g * uBloom + vec3(.8, .84, 1.) * uFlash * exp(-dot((v - uAt) * vec2(uAsp, 1.), (v - uAt) * vec2(uAsp, 1.)) * 5.); c = 1. - exp(-c * 1.35); c = pow(c, vec3(.92, .95, .94));
    float r = length((v - .5) * vec2(uAsp, 1.)); c *= mix(1., .62, smoothstep(.45, 1.15, r));
    c += (h(gl_FragCoord.xy + fract(uTime) * 311.) - .5) * (.028 + .03 * sqrt(max(c.g, 0.))) + vec3(.012, .011, .015);
    if (uLid > .001){ float o = (1. - uLid) * 1.02, xx = (v.x - .5) * 1.3, up = o * (.62 - .5 * xx * xx), lo = -o * (.56 - .4 * xx * xx); c *= smoothstep(up, up - .09, v.y - .5) * smoothstep(lo, lo + .09, v.y - .5); }
    gl_FragColor = vec4(c, 1.); }`, { a: F(null), b: F(null), uTime: U.uTime, uCA: F(0.004), uAsp: U.uAsp, uBloom: F(0.05), uFlash: F(), uLid: F(), uAt: { value: new THREE.Vector2(0.5, 0.5) } });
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
  const map = new THREE.TextureLoader().loadAsync('earth.jpg').then((t) => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.wrapS = THREE.RepeatWrapping; U.uMap.value = t; R.initTexture(t); }).catch(() => {});
  const list = S.slice(1).filter((s) => !s.use); let done = 0; const say = () => { $('#load i').style.transform = `scaleX(${(++done / list.length).toFixed(3)})`; };
  const bins = list.filter((s) => s.bin), procs = list.filter((s) => !s.bin);
  await Promise.all([map,
    (async () => { for (const s of procs) { await breathe(); store(s.id, kit.procedural(shapes[s.id], 40 + S.indexOf(s))); say(); } })(),
    (async () => { try { store('hand', await makeKit(HS).scanned('m/hand.bin'), held); store('grip', await spyKit.scanned('m/grip.bin'), held); store('spy', await spyKit.scanned('m/spy.bin'), held); } catch (e) { console.warn('手沒有載到'); } })(),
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
const mouse = { x: 0, y: 0, on: 0, seen: false }, hist = [];
addEventListener('pointermove', (e) => { mouse.x = (e.clientX / E.W) * 2 - 1; mouse.y = 1 - (e.clientY / E.H) * 2; mouse.seen = true; }, { passive: true });
let hold = false, since = 0, unasked = 0; const root = document.documentElement.classList, praying = () => cur > SC.pray.a - 0.1 && cur < SC.sparks.b;
addEventListener('pointerdown', (e) => { if (praying() && !e.target.closest('button,a,dialog')) { hold = true; since = performance.now(); clearTimeout(unasked); root.remove('unheard'); root.add('begging'); sound.pray(true); } });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { if (hold) { hold = false; const long = performance.now() - since > 500; root.remove('begging'); sound.pray(false, long); if (long) { root.add('unheard'); unasked = setTimeout(() => root.remove('unheard'), 4500); } } });
addEventListener('contextmenu', (e) => { if (praying()) e.preventDefault(); });

/* ---------- 每一格 ---------- */
const qz = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1), flip = new THREE.Matrix4().makeScale(-1, 1, 1); let cur = 0, T0 = performance.now(), seen0 = T0, pull = 0, rise0 = 0, lastI = -1; const vMe = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), eul = new THREE.Euler(), quat = new THREE.Quaternion(), pv = new THREE.Vector3(), sc3 = new THREE.Vector3();
// 滑鼠左右上下移動時，標本跟著轉多少（弧度）；撥散的效果只留給人類那一幕
const TURN = { web: 0.25, galaxy: 0.3, earth: 0.2, trilo: 0.72, fish: 0.46, gorg: 0.6, ammo1: 0.7, rex: 0.6, human: 0.5, babel: 0.7, pray: 0.75 };
const place = (s, p, M) => {
  const from = s.a - (S[S.indexOf(s) - 1]?.tr || 0), u = clamp((p - from) / (s.b + s.tr - from)), o = s.m(u), k = s.still ? 0.25 * (1 - ss(0.3, 0.42, u)) * 0 : 0.09;
  const w = (TURN[s.id] || 0) * (E.tall ? 0.5 : 1) * (1 - 0.8 * ss(0.72, 0.95, u)), dx = E.mx - E.sk * clamp((o.x || 0) / (D * Math.tan(FOV * PI / 360) * E.W / E.H), -0.6, 0.6);
  eul.set((o.pitch || 0) - E.my * (w ? w * 0.45 : k), (o.yaw || 0) + (w ? dx * w * 1.75 : E.mx * k * 1.4), o.roll || 0, 'ZXY'); quat.setFromEuler(eul); sc3.setScalar(o.s);
  pv.set(o.x || 0, o.y || 0, o.z || 0); if (o.piv) pv.add(vB.fromArray(s.at).applyQuaternion(quat).multiplyScalar(-o.s * o.piv));
  s.g = o.g || 1; M.compose(pv, quat, sc3); return u;
};
const you3 = (s, p, M, out) => { if (s.at) return out.fromArray(s.at).applyMatrix4(M); return out.set(0, E.tall ? 0.25 : 0, fit(2.5, 0.66) * 0.9); };
const hud = { ring: $('#you'), log: $('#log'), num: $$('[data-kill]') };
const NTH = '一二三四五六七', BATCH = { trilo: 0, drop2: 1, fish: 1, drop3: 2, gorg: 2, drop4: 3, ammo1: 3, drop5: 4, rex: 4, drop6: 5, human: 5 };
const log = (A, T, dk, i) => { // 左上角：現在是第幾批、進行到哪
  if (i < idx('earth')) return ''; if (A.id === 'earth') return dk < -0.5 ? '地球　實驗場' : '第一批　投放'; if (A.id === 'last') return dk < -0.5 ? '第六批　觀察中' : '第六批　觀察中';
  const n = NTH[BATCH[A.id] ?? 5]; if (A.drop) return dk < -0.5 ? '地球　已清空' : `第${n}批　投放`; return `第${n}批　${T > 0.12 && BATCH[A.id] < 5 ? '已毀滅' : '觀察中'}`;
};
function frame(p, t, dt) {
  E.t = t; U.uTime.value = t;
  let i = 0; while (i < S.length - 1 && p >= S[i + 1].a) i++;
  const A = S[i], B = S[Math.min(i + 1, S.length - 1)], T = A.tr ? clamp((p - A.b) / A.tr) : 0;
  // 祂的視線：先跟著你，後來就不跟了
  const auto = !mouse.seen, wx = auto ? Math.sin(t * 0.5) * 0.35 : mouse.x, wy = auto ? Math.sin(t * 0.37 + 1) * 0.2 : mouse.y, f = STILL ? 1 : 1 - Math.exp(-dt * 6), fs = STILL ? 1 : 1 - Math.exp(-dt * 2.4);
  E.gx += (wx - E.gx) * f; E.gy += (wy - E.gy) * f; E.mx += (wx - E.mx) * fs; E.my += (wy - E.my) * fs;
  E.sk = (E.sk || 0) + ((mouse.seen ? 1 : 0) - (E.sk || 0)) * fs;
  pull += ((hold ? 1 : 0) - pull) * (1 - Math.exp(-dt * (hold ? 2.2 : 0.7)));

  const ga = got(A), gb = got(B); U.PA.value = ga.P; U.AA.value = ga.A; U.PB.value = gb.P; U.AB.value = gb.A;
  const ua = place(A, p, U.MA.value), ub = place(B, p, U.MB.value);
  const pal = (s, u, c0, c1) => { const k = s.pal2 ? ss(0.45, 0.72, u) : 0; const q = s.pal2 || s.pal; c0.value.set(...s.pal[0].map((x, j) => mix(x, q[0][j], k))); c1.value.set(...s.pal[1].map((x, j) => mix(x, q[1][j], k))); };
  pal(A, ua, U.cA0, U.cA1); pal(B, ub, U.cB0, U.cB1);
  U.uT.value = T; U.uLit.value.set(A.lit || 0, B.lit || 0); U.uGain.value.set(A.gain || 1, B.gain || 1); U.uFlow.value.set(A.flow || 0, B.flow || 0); U.uSpin.value.set(A.spin || 0, B.spin || 0);
  const v = A.via; U.uBlast.value = v.blast || 0; U.uTurb.value = v.turb || 0; U.uSwirl.value = v.swirl || 0; U.uFall.value = v.fall || 0; U.uSweep.value = v.sweep ?? 0.15; HOT[v.hot || 'uv'].forEach((c, j) => U['H' + j].value.set(...c)); U.uPray.value = pull; U.uBeg.value = A.id === 'pray' ? pull : 0; U.uRise.value = rise0 = STILL ? t : rise0 + dt * (1 + pull * 2.4);
  // 「神」那一幕用長焦
  const o = (A.ortho || 0) * (1 - T) + (B.ortho || 0) * T, zoom = 1 + ss(0, 1, o) * 11, tan = Math.tan((FOV / 2) * PI / 180);
  cam.fov = 2 * Math.atan(tan / zoom) * 180 / PI; cam.position.z = D * zoom; cam.near = 0.05 * zoom; cam.far = 400 + D * zoom; cam.aspect = E.W / E.H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uD.value = D * zoom;
  U.uBlur.value = mix(1.15, 0.25, o); U.uDrift.value = calm ? 0 : 1 - o * 0.7;
  { // 滑鼠最近 0.8 秒走過的路
    if (!STILL) { const h0 = hist[hist.length - 1], a = h0 ? 1 - Math.exp(-dt * 18) : 1; if (mouse.seen) hist.push(h0 ? [t, h0[1] + (mouse.x - h0[1]) * a, h0[2] + (mouse.y - h0[2]) * a] : [t, mouse.x, mouse.y]); while (hist.length > 2 && hist[1][0] < t - 1.1) hist.shift(); }
    const H = STILL ? window.__hist || [] : hist, asp = E.W / E.H, pos = (x) => { let j = H.length - 1; while (j > 0 && H[j - 1][0] > x) j--; if (j <= 0) return H[0]; const a = H[j - 1], b = H[j], f = clamp((x - a[0]) / (b[0] - a[0] || 1)); return [0, mix(a[1], b[1], f), mix(a[2], b[2], f)]; }; let sum = 0;
    for (let k = 0; k < 9; k++) { const age = k * 0.09; if (H.length < 2 || calm) { U.uTr.value[k].set(0, 0, 0, 1); continue; } const a = pos(t - age), b = pos(t - age - 0.06), vx = (a[1] - b[1]) * asp / 0.06, vy = (a[2] - b[2]) / 0.06, sp = Math.hypot(vx, vy), z = (1 - Math.exp(-sp * 1.3)) * (1 - k / 9) ** 1.3 * (A.id === 'human' ? ss(A.a, A.a + 0.12, p) * (1 - ss(A.a + 0.55, A.a + 0.8, p)) : 0); sum += z; U.uTr.value[k].set(a[1] * asp, a[2], z, 0.15 + age * 0.2); U.uTv.value[k].set(vx / (sp + 0.2), vy / (sp + 0.2)); }
    U.uTk.value = sum;
  }
  const hh = D * tan; U.uPtr.value.set(E.gx * hh * E.W / E.H, E.gy * hh, 1.15); U.uPtrK.value = mouse.seen ? 1 : 0.35;

  // 紅點：形體在變的時候，它自己走自己的路
  you3(A, p, U.MA.value, vA); you3(B, p, U.MB.value, vB); const tk = ss(0.12, 0.88, T); vMe.lerpVectors(vA, vB, tk);
  const me = mix(A.me ?? 1, B.me ?? 1, ss(0.15, 0.85, T)); you.visible = me > 0.01; // 紅點只在跟你有關的時候出現
  const end = i === S.length - 1; you.position.copy(vMe); const pulse = 1 + 0.12 * Math.sin(t * 2.6);
  you.material.uniforms.uK.value = (A === S[0] || (A.id === 'empty' || end) ? pulse : 0.9 + 0.1 * pulse) * (1 + pull * 1.5) * me; you.material.uniforms.uS.value = A === S[0] ? mix(1.25, 0.6, T) : (A.id === 'empty' || end) ? 0.7 : 0.6 + pull * 0.5;
  vB.copy(vMe).project(cam); const x = (vB.x * 0.5 + 0.5) * E.W, y = (0.5 - vB.y * 0.5) * E.H, rk = A.id === 'galaxy' ? ss(0.42, 0.6, (p - A.a) / A.hold) * (1 - ss(0, 0.25, T)) : 0; // 圈只在「你在這裡」出現一次
  U.uMe.value.set(vB.x, vB.y, 38 / E.H * rk);
  hud.ring.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${mix(3, 1, rk).toFixed(3)})`; hud.ring.style.opacity = rk.toFixed(3);

  // 投放
  // dk：距離滴到地球還有多少。-0.6 滴管出現，-0.24 脫離，0 碰到地球。結尾沒有投放
  const dk = A.drop ? p - A.a - A.drop : -9, dq = end ? Math.min(dk, -0.25) : dk, G = U.MA.value.getMaxScaleOnAxis();
  U.uGain.value.set((A.gain || 1) * (A.g || 1), (B.gain || 1) * (B.g || 1) * (/^drop/.test(B.id) ? 0.3 : 1)); U.uAwake.value = A.drop && !end ? (dq < 0 ? 0 : 0.001 + dk * 6.6) : 9; if (A.drop) U.uAt.value.fromArray(A.at);
  const isE = (s) => +(s.id === 'earth' || s.use === 'earth'), fade = A.id === 'earth' ? ss(-0.66, -0.42, dk) : 1; U.uE.value.set(isE(A), isE(B)); U.uBase.value = mix(1, 0.3, fade); U.uCl.value.set(/^drop/.test(A.id) ? 0 : A.id === 'earth' ? 1 - fade : 1, /^drop/.test(B.id) ? 0 : 1);
  pip.visible = !!A.drop && dq > -0.66 && dq < 0.34; hand.visible = pip.visible && !!held.hand;
  if (pip.visible) { const c = pip.material.uniforms, ps = E.tall ? 0.62 : 1, cy = pv.setFromMatrixPosition(U.MA.value).y, away = (1 - ss(-0.66, -0.46, dq)) + (end ? 0 : ss(0.02, 0.32, dq)), idle = Math.sin(t * 0.9) * 0.006, top = cy + G + (E.tall ? 0.3 : 0.4) + away * 1.5 * ps + idle * ps, form = ss(-0.5, -0.27, dq), fall = clamp((dq + 0.24) / 0.24), R0 = 0.058 * ps * Math.cbrt(clamp((dq + 0.52) / 0.25)), sway = Math.sin(t * 2.1) * 0.003 * form * (1 - Math.min(1, fall * 5));
    const hang = top - 0.006 - R0 * mix(1.15, 2.1, form), y = mix(hang + sway, vA.y, fall * fall), H = 5; pip.position.set(vA.x, vA.y + H / 2 - 0.3, vA.z); c.uSz.value.set(1.4, H); const o = pip.position.y; c.uPs.value = ps; c.uTip.value = top - o; c.uY.value = y - o; c.uR.value = dq < 0.004 ? R0 * (1 + sway * 4) : 0; c.uTail.value = mix(mix(1.25, 2.15, form), 1.5, ss(0, 0.35, fall)); c.uTrail.value = ss(0.15, 0.8, fall); c.uK.value = 1; c.uPix.value = 2 * D * tan / (E.H * dpr);
    if (hand.visible) { const h = hand.material.uniforms, hs = (E.tall ? 1.2 : 1.05) * ps, dir = vA.x < -0.2 ? -1 : 1, press = 0.012 * Math.exp(-(((dq + 0.24) / 0.05) ** 2)); h.P.value = held.hand.P; h.A.value = held.hand.A; eul.set(0, 0, 0.5 + idle * 2, 'ZXY'); quat.setFromEuler(eul); sc3.setScalar(hs * (1 - press)); const q = vB.fromArray(PINCH).multiplyScalar(hs).applyQuaternion(quat); h.M.value.compose(pv.set(-q.x, -q.y, -q.z), quat, sc3); if (dir < 0) h.M.value.premultiply(flip); h.M.value.setPosition(h.M.value.elements[12] + vA.x, h.M.value.elements[13] + top + 0.27 * ps, h.M.value.elements[14] + vA.z); h.uL.value.set(vA.x, y, vA.z + 0.05); h.uLK.value = form * (1 - ss(0, 0.05, dq)); h.uK.value = E.tall ? 1.3 : 2.1; } }
  const seeing = A.id === 'empty' || end; scope.visible = seeing; grip.visible = tube.visible = A.id === 'empty' && !!held.spy && !!held.grip && p - A.a < 1.5; inkHand.visible = inkTube.visible = tube.visible; let lid = 0, def = 0;
  if (seeing) { const c = scope.material.uniforms, q = end ? 9 : p - A.a, hh2 = 2 * D * tan; def = end ? 0 : ss(0.9, 1.08, q) * (1 - ss(1.12, 1.5, q)) + 0.12 * Math.exp(-(((q - 1.58) / 0.05) ** 2)); // 湊近、對焦、微微過頭再修回來
    c.uC.value.set(side(SX).x / hh2, SY() / hh2); c.uR.value = SR() * near(q); c.uK.value = end ? 1 : ss(0.84, 1.02, q); c.uDef.value = def; c.uEye.value = end ? ss(0.1, 0.9, p - A.a) : 0; c.uPix.value = 1 / (E.H * dpr); c.uSway.value.set(E.mx * 0.05 + Math.sin(t * 0.43) * 0.012, E.my * 0.04 + Math.sin(t * 0.61 + 1) * 0.012);
    if (tube.visible) { // 自己的手：從下面把望遠鏡舉起來，目鏡一直朝著自己，鏡筒指著地球，再抬到眼前
      // 照 River 的第二支示範影片：貼得很近，從右下角斜著進來，目鏡一開始就朝著自己，邊靠近邊對準；手臂幾乎不入鏡
      const tall = E.tall, come = ss(0, 0.4, q), up = ss(0.4, 0.96, q), ek = SR() * hh2 * 1.04 / 0.178, k = ek * near(q) * mix(tall ? 1.3 : 0.76, 1, up), lx = side(SX).x, ly = SY(), sw = Math.sin(t * 0.9) * 0.014 * (1 - up);
      eul.set(mix(mix(-1.2, -0.98, come), 0, up) + sw, sw * 0.6, mix(-0.42, -0.36, up), 'YXZ'); quat.setFromEuler(eul); qz.setFromAxisAngle(zAxis, mix(0.52, 0, up) + sw); quat.premultiply(qz); sc3.setScalar(k);
      pv.set(lx + hh2 * (mix(tall ? 0.4 : 0.7, tall ? -0.12 : -0.42, come) * (1 - up)), ly + hh2 * (mix(tall ? -1.7 : -1.35, tall ? -0.1 : -0.03, come) * (1 - up)) + sw, 0); vA.set(0, 0, cam.position.z).sub(pv).applyQuaternion(quat.clone().invert()).multiplyScalar(1 / k);
      for (const [o, tx] of [[grip, held.grip], [tube, held.spy]]) { const v = o.material.uniforms; v.M.value.compose(pv, quat, sc3); v.uCam.value.copy(vA); v.P.value = tx.P; v.A.value = tx.A; v.uK.value = (tall ? 3.2 : 9) * ss(0, 0.12, q) * (1 - ss(1.12, 1.42, q)); v.uKeep.value = ss(0.62, 0.86, q); v.uDef.value = ss(0.95, 1.35, q); } { const v = inkHand.material.uniforms, o = 1 - ss(1.05, 1.4, q); v.P.value = held.grip.P; v.M.value.compose(pv, quat, sc3); v.uCam.value.copy(vA); v.uS.value = k * 0.05 * E.H * dpr / (2 * hh2); v.uO.value = o; inkTube.matrix.copy(v.M.value); inkTube.matrixWorldNeedsUpdate = true; inkSide.opacity = o; inkCap.opacity = 1 - ss(0.74, 0.92, q); } grip.material.uniforms.uKeep.value *= 0.3; grip.material.uniforms.uK.value *= mix(2.1, 1.3, ss(0.6, 1, q)); }
    lid = Math.exp(-((((end ? p - A.a : p - A.b - A.tr) + 0.02) / 0.09) ** 2)); } // 眨一下眼
  U.uDef.value = def * 9; mOut.uniforms.uLid.value = calm ? 0 : lid;
  splash.visible = !!A.drop && !end && dk > 0 && dk < 0.3; if (splash.visible) { splash.material.uniforms.uT.value = dk / 0.3; splash.material.uniforms.uC.value.copy(vA); splash.material.uniforms.uG.value = G; }
  const flash = end ? 0 : Math.exp(-(((dk - 0.01) / 0.04) ** 2)) * (A.id === 'earth' ? 0.12 : 0.08), boom = i === 0 ? Math.exp(-(((T - 0.2) / 0.1) ** 2)) * 1.1 : 0; mOut.uniforms.uFlash.value = calm ? 0 : flash + boom + (A.id === 'rex' ? Math.exp(-(((T - 0.16) / 0.07) ** 2)) * 1.6 : 0);
  const en = Math.sin(PI * T); mOut.uniforms.uCA.value = 0.0008 + (calm ? 0 : en * 0.0085 * ((v.blast || 0) * 0.5 + (v.turb || 0) + 0.2)); mOut.uniforms.uBloom.value = 0.05 + en * 0.022;
  mOut.uniforms.uAt.value.set(vB.x * 0.5 + 0.5, vB.y * 0.5 + 0.5);
  U.uDim.value = i === 0 && T === 0 ? 0 : 1;

  const lg = log(A, T, dk, i); if (hud.log.textContent !== lg) hud.log.textContent = lg;
  type(p); for (const n of hud.num) { const s = S[idx(n.dataset.kill)]; n.style.setProperty('--x', ss(s.b - 0.26, s.b - 0.06, p).toFixed(3)); }
  if (!STILL) { const sec = (performance.now() - seen0) / 1000; if (!end) $('#total').textContent = sec < 60 ? `${Math.floor(sec)} 秒` : `${Math.floor(sec / 60)} 分 ${Math.floor(sec % 60)} 秒`; }
  document.documentElement.classList.toggle('praying', praying()); document.documentElement.classList.toggle('at-end', end); document.documentElement.classList.toggle('begun', p > 0.3);
  if (i !== lastI) { lastI = i; } sound.at(p, A.id, T, A.drop && !end ? dk : -9);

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
if (STILL) { load().then(() => { document.documentElement.classList.add('ready'); window.__still = (p, t = 4, mx, my) => { if (window.__pull != null) pull = window.__pull; if (mx !== undefined) { mouse.x = mx; mouse.y = my; mouse.seen = true; } cur = p; frame(p, t, 0.016); R.getContext().finish(); }; window.__S = S.map((s) => [s.id, s.a, s.b, s.tr]); window.__LEN = LEN; }); }
else { history.scrollRestoration = 'manual'; scrollTo(0, 0); frame(0, 0, 0.016); requestAnimationFrame(loop); 
  const root = document.documentElement, go = () => { if (!root.classList.contains('ready')) return; root.classList.add('go'); seen0 = performance.now(); for (const n of ['pointerup', 'keydown']) removeEventListener(n, go); };
  for (const n of ['pointerup', 'keydown']) addEventListener(n, go);
  load().then(async () => { root.classList.add('ready'); if (await sound.auto()) go(); }); }
