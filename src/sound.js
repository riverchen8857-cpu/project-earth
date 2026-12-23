// 配樂四軌等長（64 秒）同時循環，捲到哪一幕就換哪幾軌出聲。撞擊聲與光柱聲即時合成。
// 順序：弦樂、鋼琴、脈動、合唱
const MIX = { dot: [.25, .9, 0, 0], web: [.8, .7, 0, .15], galaxy: [.9, .8, 0, .25], earth: [.8, .5, .3, .35], trilo: [.7, .5, .45, 0], drop2: [.8, .1, .55, .45], fish: [.75, .4, .55, 0], drop3: [.8, .1, .65, .5], gorg: [.8, .35, .7, .1], drop4: [.85, .1, .75, .55], ammo1: [.85, .3, .8, .15], drop5: [.9, 0, .9, .6], rex: [1, .15, 1, .3], drop6: [.7, .3, .4, .7], human: [.5, .9, .25, 0], babel: [.9, .2, .8, .8], pray: [.45, .5, 0, 1], sparks: [.12, .8, 0, .1], shen: [.6, .2, .3, 1], eye: [.8, 0, .6, .8], field: [1, .3, .15, 1], empty: [.35, 1, 0, .1], last: [.5, .8, .35, .5] };
export function createSound(btn) {
  let c = null, on = false, out, off, drone, lp, wind, windG, pray, prayG, lastId = '', hit = {}, stems = [], ready = false, was = -9;
  const osc = (f, type, g, to) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; a.gain.value = g; o.connect(a).connect(to); o.start(); return { o, a }; };
  function start() {
    c = new AudioContext(); out = c.createGain(); out.gain.value = 0;
    off = c.createGain(); off.gain.value = 0; off.connect(c.destination);
    const comp = c.createDynamicsCompressor(), rev = c.createConvolver(), len = c.sampleRate * 5, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    rev.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.55; out.connect(comp); out.connect(rev).connect(wet).connect(comp); comp.connect(off);
    lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; lp.Q.value = 3; lp.connect(out);
    drone = [osc(36.7, 'sawtooth', 0.16, lp), osc(36.9, 'sawtooth', 0.16, lp), osc(55.1, 'triangle', 0.13, lp), osc(73.6, 'sine', 0.1, lp)];
    const nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.12; nd[i] = b; }
    wind = c.createBufferSource(); wind.buffer = nb; wind.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8; windG = c.createGain(); windG.gain.value = 0.02; wind.connect(bp).connect(windG).connect(out); wind.start();
    const bus = c.createGain(); bus.gain.value = 1.5; bus.connect(comp);
    Promise.all(['strings', 'piano', 'pulse', 'choir'].map(async (n) => c.decodeAudioData(await (await fetch(`a/${n}.mp3`)).arrayBuffer()))).then((bs) => {
      const t = c.currentTime + 0.1; stems = bs.map((b) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.3; s.loopEnd = 64.3; g.gain.value = 0; s.connect(g).connect(bus); s.start(t, 0.5); return g.gain; }); ready = true; bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1.5, t + 3);
    }).catch(() => {});
    prayG = c.createGain(); prayG.gain.value = 0; prayG.connect(out); pray = [220, 330, 440.7, 660].map((f, i) => osc(f, 'sine', 0.07 / (i + 1), prayG));
  }
  const boom = (f, g, d) => { if (!on) return; const t = c.currentTime, o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(f * 3.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.25); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.015); a.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(a).connect(out); o.start(); o.stop(t + d); };
  const bell = (f, g) => { if (!on) return; const t = c.currentTime; [1, 2.76, 5.4].forEach((m, i) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = f * m; a.gain.setValueAtTime(g / (i * 2 + 1), t); a.gain.exponentialRampToValueAtTime(0.0003, t + 5 / (i + 1)); o.connect(a).connect(out); o.start(); o.stop(t + 5); }); };
  // 投放：由高往低墜的光
  const fallIn = () => { if (!on) return; const t = c.currentTime; for (const f of [1760, 1318, 880]) { const o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f / 8, t + 1.3); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(0.06, t + 0.04); a.gain.exponentialRampToValueAtTime(0.0004, t + 1.6); o.connect(a).connect(out); o.start(); o.stop(t + 1.7); } boom(41, 0.6, 2); };
  const set = async (v) => { if (!c) start(); await c.resume(); on = v; btn.setAttribute('aria-pressed', on); btn.textContent = on ? '關閉聲音' : '開啟聲音'; out.gain.setTargetAtTime(on ? 0.55 : 0, c.currentTime, 0.5); off.gain.setTargetAtTime(on ? 1 : 0, c.currentTime, 0.4); };
  btn.addEventListener('click', () => { chosen = true; set(!on); });
  // 瀏覽器規定要先有一次點擊或按鍵才能出聲；第一次碰到就開始放
  let chosen = false; const first = (e) => { if (chosen || e.target.closest?.('#sound')) return; chosen = true; set(true); }; for (const n of ['pointerup', 'keydown']) addEventListener(n, first, { once: true });
  document.addEventListener('visibilitychange', () => { if (c && on) document.hidden ? c.suspend() : c.resume(); });
  const heavy = new Set(['dot', 'trilo', 'fish', 'gorg', 'ammo1', 'rex', 'babel', 'earth0']);
  return {
    pray(v) { if (on) prayG.gain.setTargetAtTime(v ? 0.9 : 0, c.currentTime, v ? 0.7 : 1.6); },
    at(p, id, T, dk) {
      if (!on) { lastId = id; was = dk; return; }
      if (dk >= 0 && was < 0 && was > -1 && id === lastId) fallIn(); was = dk;
      const t = c.currentTime, e = Math.sin(Math.PI * T); lp.frequency.setTargetAtTime(130 + e * 900 + (id === 'eye' ? 120 : 0), t, 0.15); windG.gain.setTargetAtTime(0.015 + e * 0.22, t, 0.12);
      const quiet = id === 'sparks' ? 0.12 : id === 'field' ? 0.5 : 1; for (const d of drone) d.a.gain.setTargetAtTime((ready ? 0.03 : d.o.type === 'sine' ? 0.1 : 0.14) * quiet, t, 0.8);
      const mx = MIX[id] || MIX.dot; stems.forEach((g, i) => g.setTargetAtTime(mx[i], t, 1.1));
      if (T > 0.12 && !hit[id] && !/^drop|earth|empty/.test(id)) { hit[id] = 1; heavy.has(id) ? boom(id === 'rex' ? 26 : 34, 0.9, id === 'rex' ? 4 : 2.4) : bell(id === 'sparks' ? 196 : 98, 0.12); }
      if (T < 0.02) hit[id] = 0; lastId = id;
    },
  };
}
