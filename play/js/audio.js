// Streamer Fighter – Synthesizer-Sounds und Chiptune-Musik (WebAudio, keine Dateien nötig)
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  let ac = null, master = null, sfxBus = null, musBus = null, noiseBuf = null;
  let musicOn = true, sfxOn = true, musicTimer = null, step = 0, nextT = 0, song = null;
  let vol = 1, volMus = 1, volSfx = 1, muted = false; // Lautstärke 0..1 (Einstellungen)

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.6 * vol; master.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(); comp.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.8 * volSfx; sfxBus.connect(comp);
    musBus = ac.createGain(); musBus.gain.value = 0.28 * volMus; musBus.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(type, f0, f1, dur, vol, bus, t0) {
    if (!ac) return;
    const t = t0 || ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, fFrom, fTo, q, bus, t0) {
    if (!ac) return;
    const t = t0 || ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(fFrom, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, fTo || fFrom), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t); s.stop(t + dur + 0.02);
  }

  const SFX = {
    jump() { tone('square', 300, 620, 0.12, 0.12); },
    djump() { tone('square', 420, 900, 0.14, 0.11); tone('triangle', 840, 1400, 0.1, 0.06); },
    land() { noise(0.06, 0.12, 600, 200, 1); },
    swing() { noise(0.09, 0.09, 2400, 900, 2); },
    hit(power) { const p = Math.min(1, power || 0.3); noise(0.12 + p * 0.15, 0.35 + p * 0.4, 1800, 300, 0.8); tone('square', 180 + p * 80, 60, 0.12 + p * 0.1, 0.25 + p * 0.2); },
    heavy() { noise(0.35, 0.8, 900, 80, 0.6); tone('sawtooth', 120, 35, 0.4, 0.4); tone('square', 900, 200, 0.15, 0.15); },
    shield() { tone('sine', 900, 700, 0.1, 0.15); tone('triangle', 1400, 1100, 0.08, 0.08); },
    shieldBreak() { tone('square', 800, 100, 0.6, 0.3); noise(0.5, 0.4, 3000, 300, 2); },
    dodge() { noise(0.12, 0.08, 4000, 1500, 3); },
    shoot() { tone('square', 900, 300, 0.12, 0.12); },
    zap() { tone('sawtooth', 1600, 200, 0.2, 0.12); noise(0.15, 0.12, 5000, 2000, 4); },
    boom() { noise(0.9, 1, 700, 40, 0.5); tone('sine', 90, 30, 0.8, 0.6); },
    ko() { noise(1.2, 1, 3000, 60, 0.4); tone('sawtooth', 600, 40, 1.0, 0.35); tone('square', 1200, 80, 0.8, 0.15); },
    item() { tone('square', 660, 660, 0.06, 0.12); tone('square', 990, 990, 0.08, 0.12, null, ac && ac.currentTime + 0.06); },
    heal() { [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.12, 0.14, null, ac && ac.currentTime + i * 0.06)); },
    hype() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone('square', f, f * 1.01, 0.1, 0.1, null, ac && ac.currentTime + i * 0.05)); },
    raid() { for (let i = 0; i < 8; i++) tone('sawtooth', 200 + i * 60, 400 + i * 80, 0.18, 0.08, null, ac && ac.currentTime + i * 0.07); noise(1.2, 0.4, 400, 2000, 0.7); },
    menu() { tone('square', 880, 880, 0.04, 0.08); },
    select() { tone('square', 660, 1320, 0.1, 0.12); },
    back() { tone('square', 500, 300, 0.08, 0.1); },
    count(n) { tone('square', n ? 440 : 880, n ? 440 : 880, n ? 0.15 : 0.45, 0.18); },
    tick() { tone('square', 1200, 1200, 0.03, 0.05); },
    chat() { tone('sine', 1500, 1800, 0.04, 0.03); }
  };

  // ---------- Musik: kleiner Sequenzer ----------
  const N = (s) => s.split(' ').map(x => x === '.' ? 0 : 440 * Math.pow(2, (parseInt(x, 10) - 69) / 12));
  const SONGS = {
    menu: { bpm: 112, bass: N('45 . 45 . 52 . 45 . 41 . 41 . 48 . 41 . 43 . 43 . 50 . 43 . 40 . 40 . 47 . 52 .'),
      lead: N('69 . 72 . 76 . 74 72 . . 69 . 72 74 . 72 . 69 . 72 . 77 . 76 74 . . 72 . 74 . 71 . 67 .'), arp: [57, 60, 64, 67] },
    battle: { bpm: 148, bass: N('40 40 52 40 40 52 40 50 38 38 50 38 38 50 38 48 36 36 48 36 36 48 36 47 43 43 55 43 42 42 54 42'),
      lead: N('76 . 79 . 81 . 79 76 . 74 76 . 79 . . . 74 . 72 . 74 . 76 79 . 81 . 83 . 81 79 . 76 . 79 . 81 . 84 . 83 81 . 79 . 76 . 74 . 76 . . . . . 79 . 76 . 74 . 71 .'), arp: [64, 67, 71, 76] }
  };
  function schedule() {
    if (!ac || !song) return;
    const spb = 60 / song.bpm / 4;
    while (nextT < ac.currentTime + 0.15) {
      const t = nextT, b = song.bass[step % song.bass.length], l = song.lead[step % song.lead.length];
      if (b) tone('triangle', b, b, spb * 1.8, 0.5, musBus, t);
      if (l) { tone('square', l, l, spb * 1.6, 0.16, musBus, t); tone('square', l * 1.005, l * 1.005, spb * 1.4, 0.06, musBus, t); }
      if (step % 2 === 1) { const a = song.arp[(step >> 1) % song.arp.length]; const f = 440 * Math.pow(2, (a + 12 - 69) / 12); tone('square', f, f, spb * 0.6, 0.05, musBus, t); }
      if (step % 4 === 0) { tone('sine', 140, 40, 0.18, 0.7, musBus, t); }
      if (step % 8 === 4) noise(0.12, 0.35, 1800, 900, 0.7, musBus, t);
      if (step % 2 === 1) noise(0.03, 0.12, 9000, 7000, 2, musBus, t);
      nextT += spb; step++;
    }
  }
  function playMusic(name) {
    init(); if (!ac) return;
    stopMusic(); if (!musicOn) { song = SONGS[name]; return; }
    song = SONGS[name]; step = 0; nextT = ac.currentTime + 0.05;
    musicTimer = setInterval(schedule, 40);
  }
  function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; }

  // Eigene kurze Intro-Melodie (ca. 8 Sekunden): Wind, aufsteigende Akkorde, Einschalt-Ton, Schluss-Akkord
  function introJingle() {
    init(); if (!ac) return;
    const t0 = ac.currentTime + 0.05, m = musicOn ? musBus : null;
    if (sfxOn) { noise(2.2, 0.25, 300, 2400, 0.7, sfxBus, t0); noise(1.6, 0.18, 2000, 400, 0.7, sfxBus, t0 + 2.2); }
    if (!m) return;
    const N = n => 440 * Math.pow(2, (n - 69) / 12);
    const chords = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59], [57, 61, 64], [62, 66, 69]];
    chords.forEach((c, i) => {
      const t = t0 + 0.4 + i * 0.75;
      tone('triangle', N(c[0] - 12), 0, 0.7, 0.5, m, t);
      for (let k = 0; k < 6; k++) tone('square', N(c[k % 3] + (k >= 3 ? 12 : 0)), 0, 0.12, 0.16, m, t + k * 0.12);
    });
    // Monitor geht an
    tone('sine', 220, 1760, 0.35, 0.35, m, t0 + 5.0);
    // Melodie im Stream
    [76, 79, 81, 83, 81, 79, 84, 88].forEach((n, i) => tone('square', N(n), 0, 0.16, 0.2, m, t0 + 5.5 + i * 0.2));
    [[69, 73, 76, 81]].forEach(c => c.forEach(n => tone('triangle', N(n), 0, 1.4, 0.32, m, t0 + 7.2)));
  }

  SF.Audio = {
    init, introJingle,
    play(name, arg) { if (!sfxOn || !ac || !SFX[name]) return; try { SFX[name](arg); } catch (e) { /* ignorieren */ } },
    music: playMusic, stopMusic,
    setMusic(on) { musicOn = on; if (!on) stopMusic(); else if (song) { const s = Object.keys(SONGS).find(k => SONGS[k] === song); playMusic(s); } },
    setSfx(on) { sfxOn = on; },
    // Ton als Stream, damit eingeladene Freunde ihn mithören
    stream() { init(); if (!ac || !ac.createMediaStreamDestination) return null; if (!this._dest) { this._dest = ac.createMediaStreamDestination(); master.connect(this._dest); } return this._dest.stream; },
    mute(on) { muted = !!on; if (master) master.gain.value = on ? 0 : 0.6 * vol; },
    volume(all, mus, sfx) {
      vol = Math.max(0, Math.min(1, all)); volMus = Math.max(0, Math.min(1, mus)); volSfx = Math.max(0, Math.min(1, sfx));
      if (master && !muted) master.gain.value = 0.6 * vol; if (musBus) musBus.gain.value = 0.28 * volMus; if (sfxBus) sfxBus.gain.value = 0.8 * volSfx;
    },
    get musicOn() { return musicOn; }, get sfxOn() { return sfxOn; }
  };
})(window.SF);
