// 配樂六軌等長（64 秒）同時循環，捲到哪一幕就換哪幾軌出聲。全部由 tools/score.py 產生。
// 順序：管風琴、男聲聖詠、弦樂、鐘、合唱、遠處的獨唱
const MIX = { dot: [0, 0, 0.7, 0.7, 0.15,0.9], web: [0.2, 0, 0.9, 0.6, 0.35,0.8], galaxy: [0.35, 0, 1, 0.6, 0.6,0.6], earth: [0.7, 0.3, 0.8, 0.7, 0.8,0.45], trilo: [0.3, 0.5, 0.7, 0.4, 0.2,0.7], drop2: [0.7, 0.3, 0.8, 0.7, 0.8,0.3], fish: [0.3, 0.5, 0.75, 0.4, 0.25,0.75], drop3: [0.75, 0.3, 0.85, 0.7, 0.85,0.3], gorg: [0.3, 0.55, 0.8, 0.4, 0.25,0.85], drop4: [0.8, 0.35, 0.85, 0.7, 0.9,0.35], ammo1: [0.35, 0.55, 0.8, 0.4, 0.3,0.9], drop5: [0.8, 0.35, 0.9, 0.7, 0.95,0.35], rex: [0.35, 0.5, 0.9, 0.4, 0.4,1], drop6: [0.85, 0.4, 0.9, 0.8, 1,0.5], human: [0.15, 0.3, 0.9, 0.5, 0.35,1.1], babel: [0.8, 0.6, 0.9, 0.5, 0.9,0.45], pray: [0.35, 0.9, 0.5, 0.5, 0.8,0.4], sparks: [0, 0, 0.55, 0.4, 0.1,0.9], shen: [0.9, 0.7, 0.8, 0.8, 1.1,0.5], eye: [0.35, 0.3, 0.9, 0.4, 0.5,1.3], field: [0.6, 0.3, 1, 0.6, 0.9,0.9], empty: [0.1, 0.2, 0.8, 0.6, 0.35,1.1], last: [0.8, 0.5, 0.9, 0.9, 1,0.8] };
export function createSound(btn) {
  let c = null, on = false, out, off, wind, windG, begging = false, shots = {}, lastId = '', hit = {}, stems = [], was = -9;
  function start() {
    c = new AudioContext(); out = c.createGain(); out.gain.value = 0;
    off = c.createGain(); off.gain.value = 0; off.connect(c.destination);
    const comp = c.createDynamicsCompressor(), rev = c.createConvolver(), len = c.sampleRate * 5, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    rev.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.55; out.connect(comp); out.connect(rev).connect(wet).connect(comp); comp.connect(off);
    const nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.12; nd[i] = b; }
    wind = c.createBufferSource(); wind.buffer = nb; wind.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8; windG = c.createGain(); windG.gain.value = 0.02; wind.connect(bp).connect(windG).connect(out); wind.start();
    const bus = c.createGain(); bus.gain.value = 1.3; bus.connect(comp);
    Promise.all(['organ', 'chant', 'strings', 'toll', 'choir', 'veil'].map(async (n) => c.decodeAudioData(await (await fetch(`a/${n}.mp3?v=5`)).arrayBuffer()))).then((bs) => {
      const t = c.currentTime + 0.1; stems = bs.map((b) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.3; s.loopEnd = 64.3; g.gain.value = 0; s.connect(g).connect(bus); s.start(t, 0.5); return g.gain; }); bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1.3, t + 4);
    }).catch(() => {});
    for (const n of ['drop', 'fall', 'bell']) fetch(`a/${n}.mp3?v=5`).then((x) => x.arrayBuffer()).then((x) => c.decodeAudioData(x)).then((x) => { shots[n] = x; }).catch(() => {});
  }
  const play = (n, g, rate = 1) => { if (!on || !shots[n]) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = shots[n]; s.playbackRate.value = rate; a.gain.value = g; s.connect(a).connect(out); s.start(); };
  const set = async (v) => { if (!c) start(); await c.resume(); on = v; btn.setAttribute('aria-pressed', on); btn.textContent = on ? '關閉聲音' : '開啟聲音'; out.gain.setTargetAtTime(on ? 0.55 : 0, c.currentTime, 0.5); off.gain.setTargetAtTime(on ? 1 : 0, c.currentTime, 0.4); };
  btn.addEventListener('click', () => { chosen = true; set(!on); });
  // 瀏覽器規定要先有一次點擊或按鍵才能出聲；第一次碰到就開始放
  let chosen = false; const first = (e) => { if (chosen || e.target.closest?.('#sound')) return; chosen = true; set(true); }; for (const n of ['pointerup', 'keydown']) addEventListener(n, first, { once: true });
  document.addEventListener('visibilitychange', () => { if (c && on) document.hidden ? c.suspend() : c.resume(); });
  const heavy = new Set(['dot', 'trilo', 'fish', 'gorg', 'ammo1', 'rex', 'babel', 'earth0']);
  return {
    pray(v) { begging = v; },
    at(p, id, T, dk) {
      if (!on) { lastId = id; was = dk; return; }
      if (dk >= 0 && was < 0 && was > -1 && id === lastId) play('drop', 0.85); was = dk;
      const t = c.currentTime, e = Math.sin(Math.PI * T); windG.gain.setTargetAtTime(0.006 + e * 0.05, t, 0.12);
      const mx = MIX[id] || MIX.dot; stems.forEach((g, i) => g.setTargetAtTime(mx[i] + (begging && (i === 1 || i === 4) ? 0.8 : 0), t, begging ? 0.5 : 1.1));
      if (T > 0.12 && !hit[id] && !/^drop|earth|empty/.test(id)) { hit[id] = 1; heavy.has(id) ? play('fall', 0.6) : play('bell', 0.25); }
      if (T < 0.02) hit[id] = 0; lastId = id;
    },
  };
}
