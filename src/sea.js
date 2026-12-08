// 第三幕第一輪：穿過大氣、雲層，落到海面，潛進奧陶紀的海裡，看當時的生態，然後結冰。
// 畫面語言跟全站一致：整片是暗的，唯一的光源是那道打下來的光束；生物看的是輪廓、邊光和身上的發光點。
// 生物都是用程式拼出來的簡單實體模型（直角石、三葉蟲、海百合、無頜魚），大小比例不是真實的。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const PI = Math.PI;

export const SKY_IN = 0.22, SEA_IN = 0.36, SEA_OUT = 0.8; // 這一輪的進度：進大氣層、入水、出水
const SKY_C = new THREE.Vector3(0, -9000, 0);  // 海面上空的場景
const SEA_C = new THREE.Vector3(0, -5000, 0);  // 海底場景放在離主場景很遠的地方
const FLOOR_Y = -6;
const floorH = (x, z) => Math.sin(x * 0.11) * Math.cos(z * 0.09) * 1.3 + Math.sin(x * 0.31 + 1.7) * Math.sin(z * 0.27) * 0.4;

const NOISE = `
  float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vnoise(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
`;

export function createSea(scene, isMobile, PX) {
  // 所有材質共用的狀態
  const BEAM_L = new THREE.Vector3(0, 0, -6); // 光束在海底場景裡的位置
  const U = { uTime: { value: 0 }, uSeaT: { value: 0 }, uLight: { value: 1 }, uFrozen: { value: 0 }, uFog: { value: new THREE.Color() },
    uBeam: { value: new THREE.Color(0.7, 0.95, 1.0) }, uBeamP: { value: SEA_C.clone().add(BEAM_L) }, uPtr: { value: new THREE.Vector2(-9999, -9999) }, uScanR: { value: 110 * PX } };
  const grp = new THREE.Group();
  grp.position.copy(SEA_C);
  grp.visible = false;
  scene.add(grp);

  // 生物、海床共用的材質：上方來的光、濕潤的反光、水面的光紋、越遠越融進水色。
  // mode 決定表面的花紋：0 斑駁、1 直角石的殼、2 軟體的皮膚、3 甲殼、4 海百合、5 魚
  const seaMat = (c1, c2 = c1, o = {}) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uColor: { value: new THREE.Color(...c1) }, uColor2: { value: new THREE.Color(...c2) }, uSway: { value: o.sway || 0 }, uMode: { value: o.mode || 0 }, uSpec: { value: o.spec || 0 }, uGlow: { value: o.glow || 0 }, uDotS: { value: o.dotS || 10 },
      uWaveY: { value: o.waveY || 0 }, uWaveZ: { value: o.waveZ || 0 }, uWaveSpd: { value: o.waveSpd || 2.2 } },
    vertexShader: `
      attribute vec2 aAnim; // x：離根部多遠（0～1），y：相位
      uniform float uSeaT, uSway, uFrozen, uWaveY, uWaveZ, uWaveSpd; varying vec3 vW, vN, vL;
      void main(){
        vec3 p = position;
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = modelMatrix * instanceMatrix;
        #endif
        float ph = m[3][0] * 0.7 + m[3][2] * 0.9;
        float bend = uSway * p.y * p.y; // 隨水流擺動，越高擺越多；結冰後垂下來
        p.x += (sin(uSeaT * 0.9 + ph + p.y * 0.6) * 0.03 + uFrozen * 0.035) * bend;
        p.z += cos(uSeaT * 0.7 + ph) * 0.018 * bend;
        p.y -= uFrozen * 0.012 * bend * p.y;
        float t2 = aAnim.x * aAnim.x, live = 1.0 - uFrozen * 0.85; // 觸手、腕、尾巴的擺動：越末端擺越大
        p.y += sin(uSeaT * uWaveSpd - aAnim.x * 5.5 + aAnim.y + ph) * uWaveY * t2 * live - uFrozen * uWaveY * t2 * 1.6;
        p.z += cos(uSeaT * uWaveSpd * 0.83 - aAnim.x * 4.6 + aAnim.y * 1.7 + ph) * uWaveZ * t2 * live;
        vec4 w = m * vec4(p, 1.0);
        vW = w.xyz; vL = position; vN = normalize(mat3(m) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uColor2, uFog, uBeam, uBeamP; uniform vec2 uPtr; uniform float uLight, uFrozen, uTime, uMode, uSpec, uGlow, uDotS, uScanR; varying vec3 vW, vN, vL;
      ${NOISE}
      void main(){
        vec3 v = normalize(cameraPosition - vW), n = normalize(vN);
        if (dot(n, v) < 0.0) n = -n;
        vec3 col; float shade = 1.0;
        if (uMode < 0.5) { // 斑駁
          col = mix(uColor, uColor2, smoothstep(0.35, 0.65, fbm(vW * 0.7)));
        } else if (uMode < 1.5) { // 直角石的殼：寬窄不一的色帶、細密的生長紋、風化的斑
          float gx = vL.x * 2.6 + (fbm(vL * 2.2) - 0.5) * 0.9;
          float band = 0.5 * vnoise(vec3(gx * 1.9, 3.0, 1.0)) + 0.32 * vnoise(vec3(gx * 6.1, 9.0, 2.0)) + 0.18 * vnoise(vec3(gx * 17.0, 4.0, 6.0));
          band = smoothstep(0.34, 0.66, band + (fbm(vL * 7.0) - 0.5) * 0.25);
          col = mix(uColor, uColor2, band);
          col = mix(col, uColor2 * 0.45, smoothstep(0.6, 0.82, fbm(vL * 5.0 + 3.0)) * 0.55);
          col = mix(col, vec3(0.9, 0.88, 0.8), smoothstep(0.68, 0.85, fbm(vL * 9.0)) * 0.3);
          float ridge = sin(vL.x * 120.0);
          shade = 0.93 + 0.07 * ridge;
          col *= mix(1.0, 0.55, smoothstep(-0.1, 0.0, vL.x)); // 殼口的暗邊
        } else if (uMode < 2.5) { // 軟體：紅褐色的斑駁、淺色的斑點、腹面較淡
          col = mix(uColor, uColor2, smoothstep(0.3, 0.7, fbm(vL * 6.0)));
          col = mix(col, vec3(0.95, 0.82, 0.72), smoothstep(0.7, 0.8, vnoise(vL * 26.0)) * 0.6);
          col = mix(col, vec3(0.92, 0.78, 0.7), smoothstep(0.1, -0.7, vN.y) * 0.45);
        } else if (uMode < 3.5) { // 甲殼
          col = mix(uColor, uColor2, smoothstep(0.3, 0.7, fbm(vL * 9.0)));
          col *= 0.8 + 0.4 * vnoise(vL * 40.0);
        } else if (uMode < 4.5) { // 海百合：莖是一節一節的，往上到腕的顏色比較鮮豔
          float up = smoothstep(3.4, 4.6, vL.y);
          col = mix(uColor2, uColor, up);
          col *= mix(0.78 + 0.22 * step(0.5, fract(vL.y * 7.0)), 1.0, up);
          col *= 0.85 + 0.3 * fbm(vL * 8.0);
        } else { // 魚：背深腹淺、細鱗
          col = mix(uColor2, uColor, smoothstep(-0.4, 0.6, vN.y));
          col *= 0.9 + 0.1 * sin(vL.x * 150.0) * sin(vL.y * 190.0 + vL.z * 130.0);
          col *= 0.85 + 0.3 * fbm(vL * 14.0);
        }
        // 唯一的光源是光束：離它越遠越暗
        vec2 toB = uBeamP.xz - vW.xz; float dB = length(toB);
        vec3 Lb = normalize(vec3(toB.x, 1.3 + dB * 0.25, toB.y));
        float att = 1.0 / (1.0 + dB * dB * 0.03);
        float diff = max(dot(n, Lb), 0.0);
        float ca = pow(vnoise(vec3(vW.xz * 0.9, uTime * 0.6)), 3.0) * max(n.y, 0.0) * 2.2 * (1.0 - uFrozen);
        vec3 lit = col * uBeam * (diff * att * (0.75 + ca) + 0.012) * shade;
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); // 輪廓的邊光
        lit += uBeam * rim * (0.05 + att * 0.4);
        lit += uBeam * pow(max(dot(reflect(-Lb, n), v), 0.0), 26.0) * uSpec * att * 0.8;
        // 身上的發光點，銷毀時一顆顆熄滅
        vec3 cell = vL * uDotS, cid = floor(cell);
        float sd = hash(cid), alive = step(uFrozen * 1.25, hash(cid + 7.3));
        float dotI = smoothstep(0.32, 0.06, length(fract(cell) - 0.5)) * step(0.7, sd) * alive;
        lit += vec3(0.25, 1.0, 0.9) * dotI * uGlow * (0.55 + 0.45 * sin(uTime * 2.0 + sd * 40.0));
        // 指標的掃描光
        float sc = smoothstep(uScanR, uScanR * 0.25, distance(gl_FragCoord.xy, uPtr));
        lit += (col * vec3(0.45, 0.95, 1.0) * (0.35 + 0.65 * max(dot(n, v), 0.0)) * 0.55 + vec3(0.2, 0.75, 0.85) * rim * 0.5) * sc;
        lit = mix(lit, vec3(0.5, 0.6, 0.7) * dot(lit, vec3(0.33)), uFrozen * 0.6);
        lit = mix(lit, uFog, 1.0 - exp(-distance(vW, cameraPosition) * 0.055));
        gl_FragColor = vec4(lit, 1.0);
      }`,
  });

  /* ---------- 水體        gl_FragColor = vec4(col, 1.0);
      }`,
  });

  /* ---------- 水體：往上是海面的亮光，往下是深處；結冰後頭頂變成冰蓋 ---------- */
  grp.add(new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: U,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uFog, uBeam; uniform float uLight, uFrozen, uTime; varying vec3 vD;
      ${NOISE}
      void main(){
        vec3 d = normalize(vD);
        vec3 col = mix(uFog * 0.3, uFog, smoothstep(-0.5, 0.05, d.y));
        vec2 q = d.xz / max(d.y, 0.08);
        float open = exp(-dot(q - vec2(0.0, -0.9), q - vec2(0.0, -0.9)) * 0.5); // 光束穿進海面的那一塊
        vec3 top = uBeam * (open * 0.22 + 0.008) * (0.6 + 0.8 * fbm(vec3(q * 1.6, uTime * 0.25)));
        float ice = 0.5 + 0.5 * smoothstep(0.42, 0.5, fbm(vec3(q * 0.9, 3.0)));
        ice *= 1.0 - 0.7 * smoothstep(0.035, 0.0, abs(fbm(vec3(q * 2.2, 7.0)) - 0.5)); // 冰蓋的裂縫
        top = mix(top, (uBeam * (open * 0.6 + 0.05) + vec3(0.03, 0.045, 0.06)) * ice, uFrozen);
        col = mix(col, top, smoothstep(0.02, 0.7, d.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })));

  /* ---------- 海床 ---------- */
  {
    const g = new THREE.PlaneGeometry(260, 260, 180, 180);
    g.rotateX(-PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, FLOOR_Y + floorH(pos.getX(i), pos.getZ(i)) + (Math.random() - 0.5) * 0.06);
    g.computeVertexNormals();
    grp.add(new THREE.Mesh(g, seaMat([0.34, 0.32, 0.25], [0.19, 0.2, 0.18])));
  }

  /* ---------- 穿進水裡的光束：整個場景唯一的光源 ---------- */
  const column = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: U,
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform vec3 uBeam; uniform float uTime, uFrozen; varying vec2 vUv; varying vec3 vW;
      ${NOISE}
      void main(){
        float x = (vUv.x - 0.5) * 2.0, ax = abs(x);
        float core = exp(-x * x * 700.0) * 1.3, glow = exp(-ax * 14.0) * 0.3, haze = exp(-ax * 4.0) * 0.05 * smoothstep(1.0, 0.5, ax);
        float streak = 0.55 + 0.9 * fbm(vec3(x * 9.0, vW.y * 0.25 + uTime * 1.6, 1.0));
        float fade = smoothstep(0.0, 0.1, vUv.y);
        gl_FragColor = vec4(uBeam * (core + (glow + haze) * streak) * fade * (1.0 - uFrozen * 0.25), 1.0);
      }`,
  }));
  column.position.set(BEAM_L.x, FLOOR_Y + 29, BEAM_L.z); column.scale.set(14, 60, 1);
  column.renderOrder = 3; column.frustumCulled = false;
  grp.add(column);

  /* ---------- 漂在水裡的碎屑 ---------- */
  {
    const n = isMobile ? 500 : 1300, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.set([(Math.random() - 0.5) * 60, FLOOR_Y + Math.random() * 20, -32 + Math.random() * 44], i * 3); seed[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...U, uPx: { value: PX } },
      vertexShader: `attribute float aSeed; uniform float uSeaT, uPx; uniform vec3 uBeamP; varying float vA, vB;
        void main(){ vec3 p = position; p.y = ${FLOOR_Y.toFixed(1)} + mod(p.y - ${FLOOR_Y.toFixed(1)} - uSeaT * (0.12 + aSeed * 0.2), 20.0);
          p.x += sin(uSeaT * 0.4 + aSeed * 30.0) * 0.4;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vA = exp(mv.z * 0.06);
          vec4 wp = modelMatrix * vec4(p, 1.0); float db = distance(wp.xz, uBeamP.xz); vB = 1.0 / (1.0 + db * db * 0.03);
          gl_PointSize = clamp(uPx * (1.0 + aSeed * 2.0) * (9.0 / -mv.z), 1.0 * uPx, 5.0 * uPx); }`,
      fragmentShader: `uniform vec3 uBeam; varying float vA, vB; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uBeam * smoothstep(0.5, 0.0, d) * vA * (0.06 + vB * 0.9), 1.0); }`,
    }));
    pts.frustumCulled = false; pts.renderOrder = 4;
    grp.add(pts);
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
  const place = (g, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)));
  // 會變細的管子（觸手、腕、莖）。每個頂點帶著「離根部多遠」和相位，給材質做擺動
  const taperTube = (pts, r0, r1, seg = 14, rad = 6, ph = 0, t0 = 0, t1 = 1) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    const fr = curve.computeFrenetFrames(seg, false);
    const pos = [], nor = [], uv = [], anim = [], idx = [];
    for (let a = 0; a <= seg; a++) {
      const u = a / seg, c = curve.getPointAt(u), r = lerp(r0, r1, u), N = fr.normals[a], Bn = fr.binormals[a];
      for (let b = 0; b <= rad; b++) {
        const an = (b / rad) * PI * 2, cs = Math.cos(an), sn = Math.sin(an);
        const nx = cs * N.x + sn * Bn.x, ny = cs * N.y + sn * Bn.y, nz = cs * N.z + sn * Bn.z;
        pos.push(c.x + r * nx, c.y + r * ny, c.z + r * nz); nor.push(nx, ny, nz); uv.push(u, b / rad); anim.push(lerp(t0, t1, u), ph);
      }
    }
    for (let a = 0; a < seg; a++) for (let b = 0; b < rad; b++) { const k = a * (rad + 1) + b, l = k + rad + 1; idx.push(k, l, k + 1, l, l + 1, k + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aAnim', new THREE.Float32BufferAttribute(anim, 2));
    g.setIndex(idx);
    return g;
  };
  const merge = (parts) => { // 沒有擺動資料的零件補上 0
    for (const g of parts) if (!g.attributes.aAnim) g.setAttribute('aAnim', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return mergeGeometries(parts);
  };
  const one = (g) => merge([g]);

  /* ---------- 海百合：節狀的莖、杯狀的萼、一圈帶羽枝的腕 ---------- */
  const crinoidTops = []; // 靠近鏡頭的幾株，給掃描標籤用
  {
    const H = 3.8, TOP = [0.2, H + 0.12, 0];
    const parts = [taperTube([[0, 0, 0], [0.15, 1.2, 0], [0.05, 2.6, 0.1], [0.2, H, 0]], 0.06, 0.045, 22, 6, 0, 0, 0)];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2 + 0.3; parts.push(taperTube([[0, 0.12, 0], [Math.cos(a) * 0.22, 0.03, Math.sin(a) * 0.22], [Math.cos(a) * 0.42, -0.04, Math.sin(a) * 0.42]], 0.04, 0.012, 4, 5, 0, 0, 0)); } // 固著的根
    parts.push(place(new THREE.SphereGeometry(0.19, 12, 10), TOP[0], H + 0.1, 0, 1, 1.35, 1)); // 萼
    const NA = 14, tmp = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3();
    for (let k = 0; k < NA; k++) {
      const a = (k / NA) * PI * 2, c = Math.cos(a), sn = Math.sin(a), w = 0.85 + (k % 3) * 0.14, ph = k * 1.3;
      const pts = [TOP, [TOP[0] + c * 0.3 * w, H + 0.5, sn * 0.3 * w], [TOP[0] + c * 0.66 * w, H + 1.05, sn * 0.66 * w], [TOP[0] + c * 0.8 * w, H + 1.7, sn * 0.8 * w], [TOP[0] + c * 0.6 * w, H + 2.25, sn * 0.6 * w]];
      parts.push(taperTube(pts, 0.03, 0.008, 12, 5, ph, 0, 0.5));
      const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
      for (let q = 2; q <= 13; q++) { // 羽枝：沿著腕往兩側長的細毛
        const u = q / 14; curve.getPointAt(u, tmp); curve.getTangentAt(u, tan);
        side.set(-sn, 0, c);
        for (const sg of [-1, 1]) {
          const L = 0.24 * (1 - u * 0.45);
          parts.push(taperTube([[tmp.x, tmp.y, tmp.z], [tmp.x + (side.x * sg * 0.7 + tan.x * 0.5) * L, tmp.y + tan.y * 0.5 * L + 0.02, tmp.z + (side.z * sg * 0.7 + tan.z * 0.5) * L]], 0.009, 0.002, 1, 3, ph, u * 0.5, u * 0.5));
        }
      }
    }
    const geo = merge(parts);
    for (const [top, stalk, n] of [[[0.95, 0.5, 0.26], [0.5, 0.36, 0.26], 34], [[0.9, 0.78, 0.36], [0.46, 0.4, 0.28], 28], [[0.7, 0.34, 0.56], [0.4, 0.3, 0.32], 18]]) {
      const im = new THREE.InstancedMesh(geo, seaMat(top, stalk, { sway: 1, mode: 4, waveY: 0.5, waveZ: 0.35, waveSpd: 1.1, glow: 1.4, dotS: 16 }), isMobile ? Math.ceil(n / 2) : n);
      for (let i = 0; i < im.count; i++) {
        const x = (Math.random() - 0.5) * 58, z = -34 + Math.random() * 40, sc = 0.65 + Math.random() * 0.85;
        im.setMatrixAt(i, M.compose(P.set(x, FLOOR_Y + floorH(x, z) - 0.05, z), Q.setFromEuler(E.set(0, Math.random() * PI * 2, 0)), S.set(sc, sc, sc)));
        if (Math.abs(x) < 12 && z > -12) crinoidTops.push(new THREE.Vector3(x + 0.2 * sc, FLOOR_Y + floorH(x, z) + 4.9 * sc, z));
      }
      im.frustumCulled = false;
      grp.add(im);
    }
  }

  /* ---------- 海床上的腕足類與石塊 ---------- */
  {
    const shell = merge([place(new THREE.SphereGeometry(1, 14, 8, 0, PI * 2, 0, PI / 2), 0, 0, 0, 0.16, 0.07, 0.13)]);
    const n = isMobile ? 70 : 170;
    const im = new THREE.InstancedMesh(shell, seaMat([0.72, 0.66, 0.52], [0.46, 0.4, 0.32], { mode: 3, spec: 0.3 }), n);
    for (let i = 0; i < n; i++) {
      const x = (Math.random() - 0.5) * 30, z = -14 + Math.random() * 24, sc = 0.6 + Math.random() * 1.2;
      im.setMatrixAt(i, M.compose(P.set(x, FLOOR_Y + floorH(x, z) + 0.0, z), Q.setFromEuler(E.set((Math.random() - 0.5) * 0.4, Math.random() * PI * 2, (Math.random() - 0.5) * 0.4)), S.set(sc, sc, sc)));
    }
    im.frustumCulled = false; grp.add(im);
    const rock = new THREE.SphereGeometry(1, 18, 12), rp = rock.attributes.position;
    for (let i = 0; i < rp.count; i++) { const k = 1 + Math.sin(rp.getX(i) * 3.1) * 0.14 + Math.cos(rp.getY(i) * 4.3 + rp.getZ(i) * 2.2) * 0.14; rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k * 0.6, rp.getZ(i) * k); }
    rock.computeVertexNormals();
    const rm = new THREE.InstancedMesh(one(rock), seaMat([0.3, 0.3, 0.27], [0.16, 0.18, 0.17]), 26);
    for (let i = 0; i < 26; i++) {
      const x = (Math.random() - 0.5) * 50, z = -30 + Math.random() * 38, sc = 0.3 + Math.random() * 1.1;
      rm.setMatrixAt(i, M.compose(P.set(x, FLOOR_Y + floorH(x, z) - 0.1, z), Q.setFromEuler(E.set(0, Math.random() * PI * 2, 0)), S.set(sc, sc, sc)));
    }
    rm.frustumCulled = false; grp.add(rm);
  }

  /* ---------- 三葉蟲：在海床上爬 ---------- */
  const trilos = (() => {
    const parts = [];
    parts.push(place(new THREE.SphereGeometry(0.3, 22, 12, 0, PI * 2, 0, PI / 2), 0, 0, 0.34, 1.08, 0.5, 0.78)); // 頭甲
    parts.push(place(new THREE.SphereGeometry(0.13, 14, 10), 0, 0.1, 0.36, 1, 0.85, 1.35));                     // 頭鞍
    for (let k = 0; k < 3; k++) parts.push(place(new THREE.TorusGeometry(0.105, 0.012, 5, 14, PI), 0, 0.13, 0.3 + k * 0.07, 1, 0.75, 1, -PI / 2.6, 0, 0)); // 頭鞍溝
    for (const sx of [-1, 1]) {
      parts.push(place(new THREE.SphereGeometry(0.055, 10, 8), sx * 0.17, 0.115, 0.35, 0.8, 1, 1.5));            // 新月形的複眼
      parts.push(place(new THREE.ConeGeometry(0.045, 0.5, 6), sx * 0.32, 0.02, 0.08, 1, 1, 1, -PI / 2, 0, sx * 0.1)); // 頰刺
      parts.push(taperTube([[sx * 0.08, 0.04, 0.6], [sx * 0.16, 0.06, 0.85], [sx * 0.3, 0.04, 1.1]], 0.009, 0.003, 5, 4, sx, 0, 1)); // 觸角
    }
    for (let i = 0; i < 11; i++) { // 胸節：中軸一節、左右肋葉各一節、末端一根刺
      const z = 0.21 - i * 0.07, w = 0.3 * (1 - 0.034 * i);
      parts.push(place(new THREE.SphereGeometry(1, 10, 8), 0, 0.065, z, w * 0.4, 0.13, 0.044));
      for (const sx of [-1, 1]) {
        parts.push(place(new THREE.SphereGeometry(1, 10, 8), sx * w * 0.66, 0.03, z - 0.012, w * 0.46, 0.062, 0.042, 0, sx * 0.18, 0));
        parts.push(place(new THREE.ConeGeometry(0.018, 0.13, 4), sx * (w * 1.1 + 0.02), 0.01, z - 0.045, 1, 1, 1, -PI / 2, 0, sx * 0.9));
      }
    }
    parts.push(place(new THREE.SphereGeometry(0.2, 16, 10, 0, PI * 2, 0, PI / 2), 0, 0, -0.63, 1, 0.42, 0.95)); // 尾甲
    for (let k = 0; k < 4; k++) parts.push(place(new THREE.TorusGeometry(0.06 + k * 0.035, 0.008, 4, 12, PI), 0, 0.03 + (3 - k) * 0.012, -0.6, 1, 1, 1, PI / 2.4, 0, PI));
    const n = isMobile ? 7 : 13;
    const im = new THREE.InstancedMesh(merge(parts), seaMat([0.42, 0.29, 0.18], [0.24, 0.17, 0.12], { mode: 3, spec: 0.9, waveY: 0.06, waveZ: 0.05, waveSpd: 3, glow: 0.5, dotS: 9 }), n);
    im.frustumCulled = false;
    grp.add(im);
    const list = Array.from({ length: n }, (_, i) => ({ x: -9 + Math.random() * 18, z: -5 + Math.random() * 11, a: Math.random() * PI * 2, sp: 0.12 + Math.random() * 0.14, sc: 0.9 + Math.random() * 0.7, ph: Math.random() * 9, i }));
    list[0].x = 1.6; list[0].z = 5.6; list[0].a = -2.2; list[0].sc = 1.5; // 一隻就在鏡頭前面
    return { im, list };
  })();

  /* ---------- 直角石：直筒殼的頭足類，當時的頂級掠食者 ---------- */
  const mkOrtho = () => {
    const g = new THREE.Group();
    const shell = new THREE.ConeGeometry(0.46, 5.2, 40, 48, true);
    shell.rotateZ(PI / 2); shell.translate(-2.6, 0, 0); // 尖端朝後，殼口在 x = 0
    g.add(new THREE.Mesh(one(shell), seaMat([0.86, 0.8, 0.66], [0.5, 0.3, 0.17], { mode: 1, spec: 0.6, glow: 0.5, dotS: 2.4 })));
    const soft = [
      place(new THREE.SphereGeometry(0.43, 20, 14), 0.22, -0.03, 0, 1.25, 0.88, 0.9),   // 頭
      place(new THREE.SphereGeometry(0.47, 20, 12), 0.06, 0.17, 0, 1.0, 0.58, 0.97),    // 頭巾
      taperTube([[0.2, -0.3, 0], [0.5, -0.42, 0], [0.78, -0.4, 0]], 0.1, 0.06, 5, 8, 0, 0, 0),    // 漏斗
    ];
    for (let k = 0; k < 10; k++) { // 十條觸手：從口的周圍往前伸，末端往內捲
      const a = (k / 10) * PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a), L = 1.0 + (k % 3) * 0.14;
      soft.push(taperTube([[0.6, c * 0.14, s * 0.14], [0.6 + 0.55 * L, c * 0.3, s * 0.3], [0.6 + 1.15 * L, c * 0.4, s * 0.4], [0.6 + 1.7 * L, c * 0.3, s * 0.3], [0.6 + 2.0 * L, c * 0.14 - 0.06, s * 0.14]], 0.085, 0.012, 22, 7, k * 1.7, 0.05, 1));
    }
    g.add(new THREE.Mesh(merge(soft), seaMat([0.74, 0.4, 0.3], [0.48, 0.22, 0.17], { mode: 2, spec: 0.9, waveY: 0.3, waveZ: 0.26, waveSpd: 1.8, glow: 1.6, dotS: 7 })));
    g.add(new THREE.Mesh(merge([-1, 1].map((sz) => place(new THREE.SphereGeometry(0.115, 14, 10), 0.4, 0.07, sz * 0.33))), seaMat([0.82, 0.68, 0.3], [0.6, 0.45, 0.2], { mode: 3, spec: 1.5 }))); // 眼
    g.add(new THREE.Mesh(merge([-1, 1].map((sz) => place(new THREE.SphereGeometry(0.07, 12, 8), 0.41, 0.07, sz * 0.385, 1, 1, 0.6))), seaMat([0.02, 0.02, 0.025], [0.02, 0.02, 0.025], { spec: 2.5 }))); // 瞳孔
    g.traverse((o) => { o.frustumCulled = false; });
    grp.add(g);
    return g;
  };
  const orthos = [
    { g: mkOrtho(), x0: -13, x1: 12, y: -1.9, z: 2.6, sc: 1, dir: 1 },
    { g: mkOrtho(), x0: 18, x1: -14, y: 0.6, z: -9, sc: 0.6, dir: -1 },
    { g: mkOrtho(), x0: -22, x1: 10, y: -2.4, z: -16, sc: 0.75, dir: 1 },
  ];

  /* ---------- 無頜魚：頭部有骨甲、沒有下巴，很小的一群 ---------- */
  const fish = (() => {
    const parts = [
      place(new THREE.SphereGeometry(1, 16, 10), -0.05, 0, 0, 0.34, 0.12, 0.1),           // 身體
      place(new THREE.SphereGeometry(1, 14, 10), 0.14, 0, 0, 0.2, 0.135, 0.125),           // 頭甲
      place(new THREE.SphereGeometry(1, 10, 8), -0.46, 0, 0, 0.13, 0.15, 0.012),           // 尾鰭
    ];
    for (const sz of [-1, 1]) parts.push(place(new THREE.SphereGeometry(0.02, 6, 6), 0.3, 0.02, sz * 0.06));
    const geo = merge(parts), gp = geo.attributes.position, an = geo.attributes.aAnim;
    for (let i = 0; i < gp.count; i++) an.setX(i, clamp01((0.12 - gp.getX(i)) / 0.6)); // 越靠尾巴擺越大
    const n = isMobile ? 8 : 16;
    const im = new THREE.InstancedMesh(geo, seaMat([0.3, 0.36, 0.38], [0.66, 0.7, 0.66], { mode: 5, spec: 0.8, waveZ: 0.16, waveSpd: 9, glow: 1.2, dotS: 9 }), n);
    im.frustumCulled = false;
    grp.add(im);
    return { im, list: Array.from({ length: n }, () => ({ ox: (Math.random() - 0.5) * 3, oy: (Math.random() - 0.5) * 1.2, oz: (Math.random() - 0.5) * 2.4, ph: Math.random() * 9 })) };
  })();

  /* ====================== 海面上空（夜面）：大氣 → 被光束照亮的雲層 → 黑色的海面 ====================== */
  const sky = new THREE.Group();
  sky.visible = false;
  scene.add(sky);
  const SKY_BEAM = new THREE.Vector3(SKY_C.x + 190, SKY_C.y, SKY_C.z - 1650); // 光束落在海面上的位置
  const SU = { uTime: U.uTime, uAlt: { value: 1 }, uBeam: U.uBeam, uBeamW: { value: SKY_BEAM }, uToBeam: { value: new THREE.Vector3(0, 1, 0) } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6500, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: SU,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uAlt; varying vec3 vD;
      ${NOISE}
      void main(){
        vec3 d = normalize(vD);
        vec3 hor = mix(vec3(0.012, 0.045, 0.075), vec3(0.008, 0.03, 0.06), uAlt);
        vec3 col = mix(hor, vec3(0.0, 0.003, 0.01), pow(smoothstep(0.0, 0.8, d.y), 0.5));
        vec3 g = d * 190.0, id = floor(g); // 星星
        float st = step(0.985, hash(id)) * smoothstep(0.45, 0.1, length(fract(g) - 0.5)) * smoothstep(0.05, 0.4, d.y);
        col += vec3(0.8, 0.9, 1.0) * st * (0.3 + 0.7 * hash(id + 3.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false;
  sky.add(dome);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(13000, 13000), new THREE.ShaderMaterial({
    uniforms: SU,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform vec3 uBeam, uBeamW; uniform float uTime; varying vec3 vW;
      ${NOISE}
      float h(vec2 q){ return fbm(vec3(q * 0.045, uTime * 0.3)) + fbm(vec3(q * 0.2 + 7.0, uTime * 0.55)) * 0.3; }
      void main(){
        vec3 V = normalize(cameraPosition - vW); float d = distance(cameraPosition, vW);
        float e = 0.6 + d * 0.006; vec2 q = vW.xz;
        float h0 = h(q), hx = h(q + vec2(e, 0.0)), hz = h(q + vec2(0.0, e));
        vec3 n = normalize(vec3(-(hx - h0) / e * 2.2, 1.0, -(hz - h0) / e * 2.2));
        n = normalize(mix(n, vec3(0.0, 1.0, 0.0), smoothstep(150.0, 2600.0, d) * 0.85));
        float fr = pow(1.0 - max(dot(n, V), 0.0), 4.0);
        vec3 hor = vec3(0.012, 0.045, 0.075);
        vec3 col = mix(vec3(0.0, 0.006, 0.014), hor, 0.05 + 0.85 * fr);
        // 光束在海面上的倒影與落點附近的光
        vec3 toB = normalize(vec3(uBeamW.x - vW.x, 900.0, uBeamW.z - vW.z));
        col += uBeam * pow(max(dot(reflect(-V, n), toB), 0.0), 140.0) * 0.6;
        float db = distance(vW.xz, uBeamW.xz);
        col += uBeam * (exp(-db * 0.02) * 0.5 + exp(-db * 0.003) * 0.06) * (0.5 + 0.8 * h0);
        col = mix(col, hor, 1.0 - exp(-d * 0.00042));
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  ocean.rotation.x = -PI / 2; ocean.frustumCulled = false;
  sky.add(ocean);
  const cloudMat = (scale, cover, alpha) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...SU, uScale: { value: scale }, uCover: { value: cover }, uA: { value: alpha } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform vec3 uBeam, uBeamW; uniform float uTime, uScale, uCover, uA; varying vec3 vW;
      ${NOISE}
      void main(){
        vec2 q = vW.xz * uScale + uTime * 0.004;
        float n = fbm(vec3(q, 1.0)) + fbm(vec3(q * 3.7, 5.0)) * 0.28;
        float a = smoothstep(uCover, uCover + 0.2, n);
        float body = smoothstep(uCover, uCover + 0.35, n);
        float db = distance(vW.xz, uBeamW.xz);
        vec3 col = vec3(0.012, 0.03, 0.05) * (0.6 + 0.6 * body) + uBeam * (exp(-db * 0.005) * 0.5 + exp(-db * 0.0012) * 0.06) * (0.35 + 0.65 * body); // 只有光束附近的雲是亮的
        float d = distance(cameraPosition, vW);
        col = mix(col, vec3(0.012, 0.045, 0.075), 1.0 - exp(-d * 0.00035));
        gl_FragColor = vec4(col, a * uA * exp(-d * 0.00012));
      }`,
  });
  const CLOUD_Y = 330;
  const clouds = [[CLOUD_Y, 0.0016, 0.5, 0.96], [CLOUD_Y + 26, 0.0022, 0.56, 0.7], [130, 0.004, 0.66, 0.6]].map(([y, sc, cv, al], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(13000, 13000), cloudMat(sc, cv, al));
    m.rotation.x = -PI / 2; m.userData.y = y; m.renderOrder = 2 + i; m.frustumCulled = false;
    sky.add(m);
    return m;
  });
  // 天上的光束：從看不見的高處一路打到海面
  const skyBeam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: SU,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uBeam; uniform float uTime; varying vec2 vUv;
      ${NOISE}
      void main(){
        float x = (vUv.x - 0.5) * 2.0, ax = abs(x);
        float core = exp(-x * x * 900.0) * 1.6, glow = exp(-ax * 16.0) * 0.3, haze = exp(-ax * 4.0) * 0.04 * smoothstep(1.0, 0.5, ax);
        float streak = 0.6 + 0.8 * fbm(vec3(x * 8.0, vUv.y * 40.0 + uTime * 2.0, 2.0));
        gl_FragColor = vec4(uBeam * (core + (glow + haze) * streak), 1.0);
      }`,
  }));
  skyBeam.position.set(SKY_BEAM.x, SKY_C.y + 2600, SKY_BEAM.z); skyBeam.scale.set(520, 5200, 1);
  skyBeam.renderOrder = 8; skyBeam.frustumCulled = false;
  sky.add(skyBeam);

  /* ---------- 入水時的氣泡 ---------- */
  const bubbles = (() => {
    const n = 260, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.set([(Math.random() - 0.5) * 7, Math.random() * 9, (Math.random() - 0.5) * 6], i * 3); seed[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime, uAlpha: { value: 0 }, uPx: { value: PX } },
      vertexShader: `attribute float aSeed; uniform float uTime, uPx;
        void main(){ vec3 p = position; p.y = mod(p.y + uTime * (2.0 + aSeed * 3.0), 9.0) - 4.5; p.x += sin(uTime * 3.0 + aSeed * 40.0) * 0.12;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * (2.0 + aSeed * 5.0) * (7.0 / -mv.z), 1.5 * uPx, 22.0 * uPx); }`,
      fragmentShader: `uniform float uAlpha; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float ring = smoothstep(1.0, 0.8, d) * (0.25 + 0.75 * smoothstep(0.55, 0.9, d)); gl_FragColor = vec4(vec3(0.75, 0.95, 1.0) * ring * uAlpha, 1.0); }`,
    }));
    pts.frustumCulled = false; pts.renderOrder = 6;
    grp.add(pts);
    return pts;
  })();

  let seaT = 0, lastT = 0;
  const fishC = new THREE.Vector3();

  // v：這一輪的進度。回傳 on（有沒有接管鏡頭）、white（入水的閃光）、fog（穿過雲層時的暗霧）、
  // px／py（掃描圈的位置）、tag（指標停在哪隻生物上）
  const out = { on: false, white: 0, fog: 0, px: 0, py: 0, tag: null };
  const beamCold = new THREE.Color(0.7, 0.95, 1.0), beamKill = new THREE.Color(1.0, 0.24, 0.16);
  const fogDeep = new THREE.Color(0.0, 0.014, 0.03), fogKill = new THREE.Color(0.014, 0.006, 0.012);
  const tv = new THREE.Vector3();
  let tagHold = null;
  function update(v, t, camera, lookAt, ptr, narrow) {
    const inSky = v > SKY_IN && v <= SEA_IN, inSea = v > SEA_IN && v < SEA_OUT;
    sky.visible = inSky; grp.visible = inSea;
    out.on = inSky || inSea; out.white = 0; out.fog = 0; out.tag = null;
    U.uTime.value = t;
    if (inSky) { // 夜面，從高空一路往下：穿過被光束照亮的雲層，落到黑色的海面
      U.uBeam.value.copy(beamCold);
      const s = (v - SKY_IN) / (SEA_IN - SKY_IN);
      const alt = 5 + 1700 * Math.pow(1 - s, 2.4) - sstep(0.93, 1, s) * 6;
      const cx = SKY_C.x, cy = SKY_C.y + alt, cz = SKY_C.z - s * 1100;
      camera.position.set(cx, cy, cz);
      const down = lerp(1.9, 0.16, sstep(0.0, 0.8, s)) + sstep(0.9, 1, s) * 0.9; // 一開始往下看，接近海面時抬平，最後一頭栽進水裡
      lookAt.set(cx + lerp(0.0, 0.1, sstep(0.2, 0.8, s)), cy - down, cz - 1);
      camera.lookAt(lookAt);
      SU.uAlt.value = clamp01(alt / 1500);
      dome.position.copy(camera.position);
      ocean.position.set(cx, SKY_C.y, cz);
      for (const c of clouds) c.position.set(cx, SKY_C.y + c.userData.y, cz);
      skyBeam.rotation.y = Math.atan2(cx - SKY_BEAM.x, cz - SKY_BEAM.z); // 光束永遠正對鏡頭
      out.fog = Math.exp(-Math.pow((alt - CLOUD_Y - 13) / 55, 2)) * 0.9;
      out.white = sstep(0.985, 1, s) * 0.12; out.fog = Math.max(out.fog, sstep(0.95, 1, s) * 0.8);
      lastT = t;
      return out;
    }
    if (!inSea) { lastT = t; return out; }
    const k = clamp01((v - SEA_IN) / (SEA_OUT - SEA_IN));
    const frozen = sstep(0.62, 0.74, v);
    seaT += Math.min(0.1, Math.max(0, t - lastT)) * (1 - frozen); lastT = t; // 結冰之後一切慢慢停下來
    U.uSeaT.value = seaT; U.uFrozen.value = frozen;
    U.uBeam.value.copy(beamCold).lerp(beamKill, sstep(0.0, 0.5, frozen)); // 銷毀：光束轉紅
    U.uFog.value.copy(fogDeep).lerp(fogKill, frozen);

    const sink = 1 - sstep(0.0, 0.16, k); // 剛入水：從海面往下沉到海床附近
    camera.position.set(SEA_C.x + lerp(-1.6, 1.6, k), SEA_C.y - 2.7 + sink * sink * 9 + Math.sin(t * 0.4) * 0.07, SEA_C.z + lerp(10.5, 7.4, k));
    lookAt.set(SEA_C.x + lerp(-3, 2, k), SEA_C.y - 3.3 + sink * 2.5, SEA_C.z);
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();
    out.white = (1 - sstep(0.0, 0.03, k)) * 0.12; out.fog = (1 - sstep(0.0, 0.06, k)) * 0.8;
    bubbles.material.uniforms.uAlpha.value = (1 - sstep(0.02, 0.14, k)) * 0.5;
    bubbles.visible = bubbles.material.uniforms.uAlpha.value > 0.003;
    bubbles.position.copy(camera.position).sub(SEA_C).add(P.set(0, 0, -3.5));
    column.rotation.y = Math.atan2(camera.position.x - U.uBeamP.value.x, camera.position.z - U.uBeamP.value.z);

    // 掃描圈：有滑鼠就跟著滑鼠，沒有（手機）就自己慢慢掃
    const W = innerWidth, Hh = innerHeight;
    out.px = ptr.has ? ptr.x : W * (0.5 + 0.3 * Math.sin(t * 0.31));
    out.py = ptr.has ? ptr.y : Hh * (0.45 + 0.18 * Math.sin(t * 0.47 + 1.0));
    U.uScanR.value = (narrow ? 80 : 110) * PX;
    U.uPtr.value.set(out.px * PX, (Hh - out.py) * PX);

    for (const tr of trilos.list) {
      const wob = Math.sin(seaT * 0.5 + tr.ph) * 0.5;
      const x = tr.x + Math.sin(tr.a) * tr.sp * seaT, z = tr.z + Math.cos(tr.a) * tr.sp * seaT;
      const xx = ((x + 14) % 28 + 28) % 28 - 14, zz = ((z + 8) % 16 + 16) % 16 - 8;
      tr.sx = xx; tr.sz = zz;
      trilos.im.setMatrixAt(tr.i, M.compose(P.set(xx, FLOOR_Y + floorH(xx, zz) + 0.02, zz), Q.setFromEuler(E.set(0, tr.a + wob * 0.12, 0)), S.set(tr.sc, tr.sc, tr.sc)));
    }
    trilos.im.instanceMatrix.needsUpdate = true;

    const drop = frozen * frozen;
    orthos.forEach((o, i) => {
      const u = clamp01(k * 1.25 + seaT * 0.004); // 跟著捲動往前游
      o.g.position.set(lerp(o.x0, o.x1, u), o.y + Math.sin(seaT * 0.5 + i * 2) * 0.25 - drop * (3.2 - i * 0.6), o.z);
      o.g.rotation.set(Math.sin(seaT * 0.3 + i) * 0.04, o.dir > 0 ? 0 : PI, (o.dir > 0 ? -1 : 1) * drop * 0.55 + Math.sin(seaT * 0.4 + i) * 0.03);
      o.g.scale.setScalar(o.sc);
    });

    fish.list.forEach((f, i) => {
      const a = seaT * 0.16 + 0.6;
      const cx = Math.cos(a) * 9 - 2, cz = Math.sin(a) * 5 - 4;
      if (i === 0) fishC.set(cx, -3.2 - drop * 1.5, cz);
      fish.im.setMatrixAt(i, M.compose(
        P.set(cx + f.ox, -3.2 + f.oy + Math.sin(seaT * 1.3 + f.ph) * 0.15 - drop * (1.5 + f.oy), cz + f.oz),
        Q.setFromEuler(E.set(drop * 1.2 * (f.ox > 0 ? 1 : -1), -a - PI / 2 + Math.sin(seaT * 5 + f.ph) * 0.12, 0)), S.set(1, 1, 1)));
    });
    fish.im.instanceMatrix.needsUpdate = true;

    // 指標附近最近的一隻 → 框起來、顯示標本名稱
    let best = null, bestD = (narrow ? 60 : 80) ** 2;
    const tryTag = (x, y, z, name, id) => {
      tv.set(SEA_C.x + x, SEA_C.y + y, SEA_C.z + z).project(camera);
      if (tv.z > 1) return;
      const sx = (tv.x * 0.5 + 0.5) * W, sy = (-tv.y * 0.5 + 0.5) * Hh, d2 = (sx - out.px) ** 2 + (sy - out.py) ** 2;
      if (d2 < bestD) { bestD = d2; best = { x: sx, y: sy, name, id }; }
    };
    orthos.forEach((o, i) => tryTag(o.g.position.x, o.g.position.y, o.g.position.z, '直角石', 'ORD-01-' + String(i + 1).padStart(3, '0')));
    trilos.list.forEach((tr) => { if (tr.sx !== undefined) tryTag(tr.sx, FLOOR_Y + floorH(tr.sx, tr.sz) + 0.1, tr.sz, '三葉蟲', 'ORD-02-' + String(tr.i + 1).padStart(3, '0')); });
    crinoidTops.forEach((c, i) => tryTag(c.x, c.y, c.z, '海百合', 'ORD-03-' + String(i + 1).padStart(3, '0')));
    tryTag(fishC.x, fishC.y, fishC.z, '無頜魚', 'ORD-04-001');
    out.tag = frozen > 0.9 ? null : best;
    return out;
  }
  return { update };
}
