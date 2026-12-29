// Every sound is synthesised here; there are no audio files.
const Snd = (() => {
  let ac, master, beds = {}, bin, swell, bufs = {}, bowlT;
  const ctx = () => { if (!ac) { ac = new (window.AudioContext || webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); } if (ac.state !== 'running') ac.resume(); return ac; };
  function noise(kind) {
    if (bufs[kind]) return bufs[kind];
    const sr = ac.sampleRate, n = sr * 12, f = sr, x = new Float32Array(n + f); let b = 0, p = [0,0,0];
    for (let i = 0; i < n + f; i++) { const w = Math.random() * 2 - 1;
      if (kind === 'brown') { b = (b + .02 * w) / 1.02; x[i] = b * 3.2; }
      else if (kind === 'pink') { p[0] = .99765*p[0] + w*.099; p[1] = .963*p[1] + w*.2965; p[2] = .57*p[2] + w*1.0527; x[i] = (p[0]+p[1]+p[2]+w*.1848) * .2; }
      else x[i] = w * .5; }
    const buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0); // crossfade the tail into the head so the loop has no click
    for (let i = 0; i < n; i++) d[i] = i < f ? x[i] * Math.sqrt(i/f) + x[n+i] * Math.sqrt(1 - i/f) : x[i];
    return bufs[kind] = buf;
  }
  const src = k => { const s = ac.createBufferSource(); s.buffer = noise(k); s.loop = true; s.start(0, Math.random() * 10); return s; };
  const filt = (t, f, q = .7) => { const n = ac.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const osc = (f, t = 'sine') => { const o = ac.createOscillator(); o.type = t; o.frequency.value = f; o.start(); return o; };
  const lfo = (f, depth, param) => { const o = osc(f), g = gain(depth); o.connect(g).connect(param); return o; };
  const make = {
    surf(o){ const s = src('pink'), g = gain(.55), f = filt('lowpass', 650); s.connect(f).connect(g).connect(o); return [s, lfo(.085, .38, g.gain), lfo(.085, 350, f.frequency)]; },
    rain(o){ const s = src('white'), g = gain(.22), s2 = src('pink'), g2 = gain(.3); s.connect(filt('highpass', 1800)).connect(filt('lowpass', 9000)).connect(g).connect(o); s2.connect(filt('lowpass', 900)).connect(g2).connect(o); return [s, s2]; },
    stream(o){ const s = src('white'), f = filt('bandpass', 1300, 1.2), g = gain(.45), s2 = src('brown'), g2 = gain(.25); s.connect(f).connect(g).connect(o); s2.connect(g2).connect(o); return [s, s2, lfo(.7, 350, f.frequency), lfo(2.3, 180, f.frequency), lfo(.31, .12, g.gain)]; },
    wind(o){ const s = src('pink'), f = filt('bandpass', 420, 1.6), g = gain(.9); s.connect(f).connect(g).connect(o); return [s, lfo(.07, 190, f.frequency), lfo(.11, .4, g.gain)]; },
    hush(o){ const s = src('brown'), g = gain(.9); s.connect(filt('lowpass', 500)).connect(g).connect(o); return [s]; },
    drone(o){ return [[110,.2,.05],[165.2,.12,.07],[220.6,.09,.043],[277.6,.05,.09],[330.3,.04,.061]].flatMap(([f,v,r]) => { const s = osc(f, 'triangle'), g = gain(v); s.connect(filt('lowpass', 700)).connect(g).connect(o); return [s, lfo(r, v*.6, g.gain)]; }); },
    bowls(o){ const hit = () => { const f = [174.6,196,220,261.6][Math.random()*4|0]; [[1,.3,11],[2.71,.13,7],[5.15,.05,4]].forEach(([m,v,d]) => tone(f*m, v, d, o)); }; hit(); bowlT = setInterval(hit, 13000); return []; }
  };
  function tone(f, v, d, out = master, at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); }
  const stopBed = k => { const b = beds[k]; if (!b) return; delete beds[k]; b.g.gain.setTargetAtTime(0, ac.currentTime, .4); if (k === 'bowls') clearInterval(bowlT); setTimeout(() => { b.n.forEach(x => x.stop()); b.g.disconnect(); }, 2500); };
  const api = {
    playing: false,
    apply(mix, bi) { // bring what is audible in line with the settings
      if (!api.playing) return; ctx();
      SOUNDS.forEach(([k]) => { const v = mix[k] || 0; if (!v) return stopBed(k); if (!beds[k]) { const g = gain(0); g.connect(master); beds[k] = {g, n: make[k](g)}; } beds[k].g.gain.setTargetAtTime(v, ac.currentTime, .3); });
      if (bi.beat && bi.vol) { if (!bin) { const m = ac.createChannelMerger(2), g = gain(0), l = osc(bi.tone), r = osc(bi.tone + bi.beat); l.connect(m, 0, 0); r.connect(m, 0, 1); m.connect(g).connect(master); bin = {g, l, r}; }
        const t = ac.currentTime; bin.l.frequency.setTargetAtTime(bi.tone, t, .1); bin.r.frequency.setTargetAtTime(bi.tone + bi.beat, t, .1); bin.g.gain.setTargetAtTime(bi.vol * .3, t, .3); }
      else api.stopBin();
    },
    stopBin() { if (bin) { const b = bin; bin = null; b.g.gain.setTargetAtTime(0, ac.currentTime, .3); setTimeout(() => { b.l.stop(); b.r.stop(); b.g.disconnect(); }, 2000); } },
    play(mix, bi) { api.playing = true; api.apply(mix, bi); },
    stop() { api.playing = false; if (ac) { Object.keys(beds).forEach(stopBed); api.stopBin(); } },
    cue(kind, mode, vol, secs) {
      if (mode === 'off' || !vol) return; ctx();
      if (mode === 'chime') { const f = {in:523, hold:659, out:392, rest:330, done:523}[kind]; if (!f) return; tone(f, .3*vol, secs < 1.5 ? .5 : 1.8); tone(f*2.01, .08*vol, 1); if (kind === 'done') { tone(659, .25*vol, 2.4, master, .25); tone(784, .25*vol, 3, master, .5); } }
      else { if (kind === 'done') return api.cue(kind, 'chime', vol, 3);
        if (!swell) { const s = src('pink'), f = filt('bandpass', 400, .8), g = gain(0); s.connect(f).connect(g).connect(master); swell = {f, g}; }
        const t = ac.currentTime, up = kind === 'in', g = swell.g.gain, q = swell.f.frequency; [g, q].forEach(p => { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); });
        if (up || kind === 'out') { g.linearRampToValueAtTime((up ? .9 : .7)*vol, t + secs*.55); g.linearRampToValueAtTime(.0, t + secs); q.linearRampToValueAtTime(up ? 1500 : 300, t + secs); } else g.linearRampToValueAtTime(0, t + .3); }
    },
    quiet() { if (swell) { const g = swell.g.gain; g.cancelScheduledValues(0); g.setTargetAtTime(0, ac.currentTime, .1); } },
    unlock: () => ctx()
  };
  return api;
})();
