// 聲音全部即時合成。預設關閉，按了才有。
export function createSound(btn) {
  let c = null, on = false, out, drone, lp, wind, windG, pray, prayG, lastId = '', hit = {};
  const osc = (f, type, g, to) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; a.gain.value = g; o.connect(a).connect(to); o.start(); return { o, a }; };
  function start() {
    c = new AudioContext(); out = c.createGain(); out.gain.value = 0;
    const comp = c.createDynamicsCompressor(), rev = c.createConvolver(), len = c.sampleRate * 5, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    rev.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.55; out.connect(comp); out.connect(rev).connect(wet).connect(comp); comp.connect(c.destination);
    lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; lp.Q.value = 3; lp.connect(out);
    drone = [osc(36.7, 'sawtooth', 0.16, lp), osc(36.9, 'sawtooth', 0.16, lp), osc(55.1, 'triangle', 0.13, lp), osc(73.6, 'sine', 0.1, lp)];
    const nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.12; nd[i] = b; }
    wind = c.createBufferSource(); wind.buffer = nb; wind.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8; windG = c.createGain(); windG.gain.value = 0.02; wind.connect(bp).connect(windG).connect(out); wind.start();
    prayG = c.createGain(); prayG.gain.value = 0; prayG.connect(out); pray = [220, 330, 440.7, 660].map((f, i) => osc(f, 'sine', 0.07 / (i + 1), prayG));
  }
  const boom = (f, g, d) => { if (!on) return; const t = c.currentTime, o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(f * 3.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.25); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.015); a.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(a).connect(out); o.start(); o.stop(t + d); };
  const bell = (f, g) => { if (!on) return; const t = c.currentTime; [1, 2.76, 5.4].forEach((m, i) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = f * m; a.gain.setValueAtTime(g / (i * 2 + 1), t); a.gain.exponentialRampToValueAtTime(0.0003, t + 5 / (i + 1)); o.connect(a).connect(out); o.start(); o.stop(t + 5); }); };
  btn.addEventListener('click', async () => { if (!c) start(); await c.resume(); on = !on; btn.setAttribute('aria-pressed', on); btn.textContent = on ? '關閉聲音' : '開啟聲音'; out.gain.setTargetAtTime(on ? 0.55 : 0, c.currentTime, 0.5); });
  const heavy = new Set(['dot', 'trilo', 'dunk', 'gorg', 'ammo1', 'rex', 'babel']);
  return {
    pray(v) { if (on) prayG.gain.setTargetAtTime(v ? 0.9 : 0, c.currentTime, v ? 0.7 : 1.6); },
    at(p, id, T) {
      if (!on) { lastId = id; return; }
      const t = c.currentTime, e = Math.sin(Math.PI * T); lp.frequency.setTargetAtTime(130 + e * 900 + (id === 'eye' ? 120 : 0), t, 0.15); windG.gain.setTargetAtTime(0.015 + e * 0.22, t, 0.12);
      const quiet = id === 'sparks' ? 0.12 : id === 'field' ? 0.5 : 1; for (const d of drone) d.a.gain.setTargetAtTime((d.o.type === 'sine' ? 0.1 : 0.14) * quiet, t, 0.8);
      if (T > 0.12 && !hit[id]) { hit[id] = 1; heavy.has(id) ? boom(id === 'rex' ? 26 : 34, 0.9, id === 'rex' ? 4 : 2.4) : bell(id === 'star' || id === 'sparks' ? 196 : 98, 0.12); }
      if (T < 0.02) hit[id] = 0; lastId = id;
    },
  };
}
