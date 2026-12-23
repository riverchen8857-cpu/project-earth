// 配樂五軌等長（64 秒）同時循環，捲到哪一幕就換哪幾軌出聲。全部由 tools/score.py 產生。
// 順序：管風琴、男聲聖詠、弦樂、鐘、合唱
const MIX = { dot: [0, 0, 0.7, 0.7, 0.15], web: [0.2, 0, 0.9, 0.6, 0.35], galaxy: [0.35, 0, 1, 0.6, 0.6], earth: [0.7, 0.3, 0.8, 0.7, 0.8], trilo: [0.3, 0.5, 0.7, 0.4, 0.2], drop2: [0.7, 0.3, 0.8, 0.7, 0.8], fish: [0.3, 0.5, 0.75, 0.4, 0.25], drop3: [0.75, 0.3, 0.85, 0.7, 0.85], gorg: [0.3, 0.55, 0.8, 0.4, 0.25], drop4: [0.8, 0.35, 0.85, 0.7, 0.9], ammo1: [0.35, 0.55, 0.8, 0.4, 0.3], drop5: [0.8, 0.35, 0.9, 0.7, 0.95], rex: [0.35, 0.5, 0.9, 0.4, 0.4], drop6: [0.85, 0.4, 0.9, 0.8, 1], human: [0.15, 0.3, 0.9, 0.5, 0.35], babel: [0.8, 0.6, 0.9, 0.5, 0.9], pray: [0.35, 0.9, 0.5, 0.5, 0.8], sparks: [0, 0, 0.55, 0.4, 0.1], shen: [0.9, 0.7, 0.8, 0.8, 1.1], eye: [0.35, 0.3, 0.9, 0.4, 0.5], field: [0.6, 0.3, 1, 0.6, 0.9], empty: [0.1, 0.2, 0.8, 0.6, 0.35], last: [0.8, 0.5, 0.9, 0.9, 1] };
export function createSound(btn) {
  let c = null, on = false, out, off, wind, windG, begging = false, hush = 0, shots = {}, lastId = '', hit = {}, stems = [], was = -9;
  function start() {
    c = new AudioContext(); out = c.createGain(); out.gain.value = 0;
    off = c.createGain(); off.gain.value = 0; off.connect(c.destination);
    const comp = c.createDynamicsCompressor(), rev = c.createConvolver(), len = c.sampleRate * 5, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    rev.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.55; out.connect(comp); out.connect(rev).connect(wet).connect(comp); comp.connect(off);
    const nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.12; nd[i] = b; }
    wind = c.createBufferSource(); wind.buffer = nb; wind.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8; windG = c.createGain(); windG.gain.value = 0.02; wind.connect(bp).connect(windG).connect(out); wind.start();
    const bus = c.createGain(); bus.gain.value = 1.3; bus.connect(comp);
    Promise.all(['organ', 'chant', 'strings', 'toll', 'choir'].map(async (n) => c.decodeAudioData(await (await fetch(`a/${n}.mp3?v=7`)).arrayBuffer()))).then((bs) => {
      const t = c.currentTime + 0.1; stems = bs.map((b) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.3; s.loopEnd = 64.3; g.gain.value = 0; s.connect(g).connect(bus); s.start(t, 0.5); return g.gain; }); bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1.3, t + 4);
    }).catch(() => {});
    for (const n of ['drop', 'fall', 'bell']) fetch(`a/${n}.mp3?v=7`).then((x) => x.arrayBuffer()).then((x) => c.decodeAudioData(x)).then((x) => { shots[n] = x; }).catch(() => {});
  }
  const play = (n, g, rate = 1) => { if (!on || !shots[n]) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = shots[n]; s.playbackRate.value = rate; a.gain.value = g; s.connect(a).connect(out); s.start(); };
  const set = async (v) => { if (!c) start(); await c.resume(); on = v; btn.setAttribute('aria-pressed', on); btn.textContent = on ? '關閉聲音' : '開啟聲音'; out.gain.setTargetAtTime(on ? 0.55 : 0, c.currentTime, 0.5); off.gain.setTargetAtTime(on ? 1 : 0, c.currentTime, 0.4); };
  btn.addEventListener('click', () => { chosen = true; set(!on); });
  // 聲音預設開啟。瀏覽器規定要先有一次點擊或按鍵才能出聲，所以開場那一下點擊就是開關
  let chosen = false; const first = (e) => { if (chosen || e.target.closest?.('#sound')) return; chosen = true; set(true); }; for (const n of ['pointerup', 'keydown']) addEventListener(n, first, { once: true });
  document.addEventListener('visibilitychange', () => { if (c && on) document.hidden ? c.suspend() : c.resume(); });
  const heavy = new Set(['dot', 'trilo', 'fish', 'gorg', 'ammo1', 'rex', 'babel', 'earth0']);
  return {
    // 有些瀏覽器對常來的人允許直接出聲，先試試看
    async auto() { if (chosen) return true; if (!c) start(); await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 250))]); if (c.state !== 'running' || chosen) return chosen; chosen = true; set(true); return true; },
    pray(v, long) { begging = v; if (!v && long && c) hush = c.currentTime + 2.2; }, // 放開之後安靜一下：沒有人回應
    at(p, id, T, dk) {
      if (!on) { lastId = id; was = dk; return; }
      if (dk >= 0 && was < 0 && was > -1 && id === lastId) play('drop', 0.85); was = dk;
      const t = c.currentTime, e = Math.sin(Math.PI * T); windG.gain.setTargetAtTime(0.006 + e * 0.05, t, 0.12);
      const mx = MIX[id] || MIX.dot; stems.forEach((g, i) => g.setTargetAtTime(t < hush ? mx[i] * 0.08 : mx[i] + (begging && (i === 1 || i === 4) ? 0.8 : 0), t, t < hush ? 0.25 : begging ? 0.5 : 1.1));
      if (T > 0.12 && !hit[id] && !/^drop|earth|empty/.test(id)) { hit[id] = 1; heavy.has(id) ? play('fall', 0.6) : play('bell', 0.25); }
      if (T < 0.02) hit[id] = 0; lastId = id;
    },
  };
}
