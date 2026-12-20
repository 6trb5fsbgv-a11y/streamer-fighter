// Streamer Fighter – Startseite mit Start-Knopf und Intro-Film (Flug durch Wolken über die Streamer-Stadt,
// durchs Fenster an den Schreibtisch, der Livestream geht an, dann das Hauptmenü). Alles selbst gezeichnet.
(function (SF) {
  'use strict';
  const $ = id => document.getElementById(id);
  const box = $('intro'), cv = $('introCv'), ctx = cv.getContext('2d');
  const FONT = '"Press Start 2P","SF Pixel",monospace', FONT2 = '"Chakra Petch","SF Body",system-ui,sans-serif';
  const LW = 1600, LH = 900, T_END = 8.6;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1, phase = 'gate', t0 = 0, raf = 0, lastPop = -1, done = false;
  const waiters = [];

  // ---------- feste Zufallszahlen, damit jedes Mal dieselbe Stadt kommt ----------
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clouds = []; for (let i = 0; i < 26; i++) clouds.push({ x: (rnd() - 0.5) * 2600, y: (rnd() - 0.5) * 1200, z: 0.4 + rnd() * 3.2, s: 0.8 + rnd() * 1.2 });
  const WIN_COLS = ['#ffe14a', '#ffb02e', '#4af0ff', '#ff9ac8'];
  const city = []; { let x = -40; while (x < LW + 40) { const w = 70 + rnd() * 80, h = 180 + rnd() * 320; const wins = []; for (let r = 0; r < Math.floor((h - 30) / 34); r++) for (let c = 0; c < Math.floor((w - 16) / 22); c++) if (rnd() < 0.45) wins.push([c, r, WIN_COLS[(rnd() * 4) | 0]]); city.push({ x, w, h, col: ['#2a1a5c', '#33206b', '#241550', '#3a2470'][(rnd() * 4) | 0], wins }); x += w + 6 + rnd() * 14; } }
  // Zielfenster: das Zimmer des Streamers im Hochhaus in der Mitte
  const tower = { x: 742, w: 116, h: 600 }, TX = tower.x + 58, TY = LH - 330;
  const CHAT = [['PixelLama', '#7ad0ff', 'STREAM STARTET!!'], ['KeksBoss', '#ffe14a', 'Erster!'], ['NudelHase', '#8aff8a', 'Hype hype hype'], ['TurboToast', '#ff9de0', 'Wer gewinnt heute?'], ['WolkeTV', '#c0a0ff', 'Grüße aus Hamburg'], ['GlitzerNinja', '#ffb36a', 'LETS GOOO'], ['Brezel99', '#6affe0', 'Endlich live!']];

  function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  addEventListener('resize', resize); resize();

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  // Bühne 1600×900 bildschirmfüllend (wie "cover")
  function view(zoom, fx, fy) {
    const s = Math.max(W / LW, H / LH) * zoom;
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - fx * s), dpr * (H / 2 - fy * s));
  }

  // ---------- Zeichnen ----------
  function sky(t) {
    const g = ctx.createLinearGradient(0, -400, 0, LH); g.addColorStop(0, '#1d0f45'); g.addColorStop(0.55, '#7a2a7a'); g.addColorStop(0.85, '#ff7a3d'); g.addColorStop(1, '#ffc35a');
    ctx.fillStyle = g; ctx.fillRect(-2000, -1200, LW + 4000, LH + 2400);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 397) % LW, ((i * 211) % 300) - 260, 3, 3);
    ctx.fillStyle = '#ffe680'; ctx.beginPath(); ctx.arc(LW / 2, LH - 170, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,80,0.35)'; for (let i = 0; i < 5; i++) ctx.fillRect(LW / 2 - 130, LH - 200 + i * 22, 260, 6);
  }
  function cloud(x, y, s, a) {
    ctx.globalAlpha = a; ctx.fillStyle = '#fff6ff';
    ctx.fillRect(x - 70 * s, y - 12 * s, 140 * s, 34 * s); ctx.fillRect(x - 42 * s, y - 36 * s, 84 * s, 26 * s); ctx.fillRect(x - 8 * s, y - 52 * s, 44 * s, 18 * s);
    ctx.fillStyle = '#e2d4ff'; ctx.fillRect(x - 70 * s, y + 14 * s, 140 * s, 8 * s); ctx.globalAlpha = 1;
  }
  function drawCity(t) {
    for (const b of city) {
      if (b.x > tower.x - 20 && b.x < tower.x + tower.w + 10) continue;
      ctx.fillStyle = b.col; ctx.fillRect(b.x, LH - b.h, b.w, b.h);
      for (const [c, r, col] of b.wins) { ctx.fillStyle = col; ctx.fillRect(b.x + 10 + c * 22, LH - b.h + 18 + r * 34, 12, 18); }
    }
    // Hochhaus mit dem Streamer-Zimmer
    ctx.fillStyle = '#1a0f3a'; ctx.fillRect(tower.x, LH - tower.h, tower.w, tower.h);
    ctx.fillStyle = '#ff5fb4'; ctx.fillRect(tower.x + 50, LH - tower.h - 40, 16, 40); ctx.fillRect(tower.x + 40, LH - tower.h - 46, 36, 8);
    if ((t * 3 | 0) % 2) { ctx.fillStyle = '#ff3b3b'; ctx.fillRect(tower.x + 54, LH - tower.h - 54, 8, 8); }
    for (let r = 0; r < 16; r++) for (let c = 0; c < 4; c++) { if ((r * 7 + c * 3) % 5 === 0) continue; const wx = tower.x + 17 + c * 26, wy = LH - tower.h + 30 + r * 36; if (Math.abs(wx - TX) < 44 && Math.abs(wy - TY) < 44) continue; ctx.fillStyle = '#ffd27a'; ctx.fillRect(tower.x + 10 + c * 26, LH - tower.h + 20 + r * 36, 14, 20); }
    // das Zielfenster leuchtet pink (Stream-Licht)
    const glow = 0.6 + 0.4 * Math.sin(t * 6);
    ctx.fillStyle = 'rgba(255,95,180,' + (0.25 * glow) + ')'; ctx.fillRect(TX - 26, TY - 26, 52, 56);
    ctx.fillStyle = '#ff5fb4'; ctx.fillRect(TX - 16, TY - 16, 32, 36); ctx.fillStyle = '#4af0ff'; ctx.fillRect(TX - 10, TY - 4, 20, 12);
    ctx.fillStyle = '#120a2e'; ctx.fillRect(TX - 1, TY - 16, 2, 36); ctx.fillRect(TX - 16, TY + 1, 32, 2);
    // Straße
    ctx.fillStyle = '#120a2e'; ctx.fillRect(-2000, LH - 4, LW + 4000, 400);
  }
  // Zimmer: Bildschirm liegt bei (520,190)–(1080,505)
  const SCR = { x: 520, y: 190, w: 560, h: 315 };
  function room(t) {
    const g = ctx.createLinearGradient(0, 0, 0, LH); g.addColorStop(0, '#2a1450'); g.addColorStop(1, '#170a33');
    ctx.fillStyle = g; ctx.fillRect(-800, -600, LW + 1600, LH + 1200);
    ctx.fillStyle = '#ff5fb4'; ctx.fillRect(-800, 40, LW + 1600, 8); ctx.fillStyle = 'rgba(255,95,180,0.15)'; ctx.fillRect(-800, 48, LW + 1600, 60);
    // Fenster mit Stadt bei Nacht
    ctx.fillStyle = '#0d0726'; ctx.fillRect(90, 150, 300, 300); ctx.fillStyle = '#3a2470';
    for (let i = 0; i < 6; i++) ctx.fillRect(100 + i * 48, 330 - (i % 3) * 50, 40, 120 + (i % 3) * 50);
    ctx.fillStyle = '#ffd27a'; for (let i = 0; i < 14; i++) ctx.fillRect(110 + (i * 37) % 270, 350 + (i * 23) % 80, 6, 8);
    ctx.strokeStyle = '#4a3080'; ctx.lineWidth = 12; ctx.strokeRect(90, 150, 300, 300); ctx.fillStyle = '#4a3080'; ctx.fillRect(236, 150, 8, 300);
    // Poster und Regal
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(1210, 140, 170, 230); ctx.fillStyle = '#1a0b2e'; ctx.font = '22px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('GG', 1295, 270);
    ctx.fillStyle = '#4a3080'; ctx.fillRect(1180, 430, 300, 14); ctx.fillStyle = '#4af0ff'; ctx.fillRect(1200, 396, 30, 34); ctx.fillStyle = '#ff7a3d'; ctx.fillRect(1250, 380, 26, 50); ctx.fillStyle = '#5df08a'; ctx.fillRect(1300, 404, 40, 26);
    // Schreibtisch
    ctx.fillStyle = '#3d2a1a'; ctx.fillRect(160, 620, 1280, 34); ctx.fillStyle = '#2a1c12'; ctx.fillRect(200, 654, 40, 260); ctx.fillRect(1360, 654, 40, 260);
    ctx.fillStyle = 'rgba(255,95,180,0.5)'; ctx.fillRect(160, 652, 1280, 4);
    // Monitor
    ctx.fillStyle = '#0a0714'; ctx.fillRect(SCR.x - 22, SCR.y - 22, SCR.w + 44, SCR.h + 44); ctx.fillStyle = '#26203a'; ctx.fillRect(760, SCR.y + SCR.h + 22, 80, 70); ctx.fillRect(700, 600, 200, 20);
    // Tastatur, Maus, Mikro, Tasse, Lampe
    ctx.fillStyle = '#1a1430'; ctx.fillRect(600, 590, 300, 26); for (let i = 0; i < 12; i++) { ctx.fillStyle = 'hsl(' + ((i * 30 + t * 200) % 360) + ',90%,60%)'; ctx.fillRect(610 + i * 24, 596, 16, 6); }
    ctx.fillStyle = '#1a1430'; ctx.fillRect(940, 596, 30, 20);
    ctx.fillStyle = '#26203a'; ctx.fillRect(330, 360, 10, 260); ctx.fillRect(330, 360, 140, 10); ctx.fillStyle = '#111'; ctx.fillRect(450, 330, 34, 70);
    ctx.fillStyle = '#ff5f5f'; ctx.fillRect(1150, 570, 40, 50); ctx.fillStyle = '#fff'; ctx.fillRect(1158, 580, 24, 6);
  }
  function screenContent(t, on) {
    const { x, y, w, h } = SCR;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#05030c'; ctx.fillRect(x, y, w, h);
    if (on <= 0) { ctx.restore(); return; }
    if (on < 1) { // Einschalten: heller Strich, der aufgeht
      const lh = Math.max(2, h * ease(on)); ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 1 - on * 0.5; ctx.fillRect(x, y + h / 2 - lh / 2, w, lh); ctx.restore(); return;
    }
    const s = t - 5.4; // Sekunden seit der Stream läuft
    // Spielbild: Insel im Sonnenuntergang mit zwei Kämpfern
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#3a1260'); g.addColorStop(0.7, '#ff7a3d'); g.addColorStop(1, '#ffc35a');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffe680'; ctx.beginPath(); ctx.arc(x + w * 0.38, y + h * 0.62, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5ac83a'; ctx.fillRect(x + 60, y + 220, 300, 12); ctx.fillStyle = '#7a5230'; ctx.fillRect(x + 60, y + 232, 300, 26); ctx.fillStyle = '#6a6a78'; ctx.fillRect(x + 100, y + 258, 220, 26);
    const j = Math.abs(Math.sin(s * 5)) * 14;
    ctx.fillStyle = '#ff4a5a'; ctx.fillRect(x + 150, y + 180 - j, 20, 40); ctx.fillStyle = '#ffd9a0'; ctx.fillRect(x + 150, y + 166 - j, 20, 16);
    ctx.fillStyle = '#3aa0ff'; ctx.fillRect(x + 250, y + 180, 20, 40); ctx.fillStyle = '#c8e0a0'; ctx.fillRect(x + 250, y + 166, 20, 16);
    if ((s * 4 | 0) % 2) { ctx.fillStyle = '#ffe14a'; ctx.fillRect(x + 220, y + 186, 14, 6); }
    // Stream-Overlay: LIVE, Zuschauer, Chat, Titel
    ctx.fillStyle = (s * 2 | 0) % 2 ? '#ff2b4a' : '#d81f3b'; ctx.fillRect(x + 10, y + 10, 64, 22); ctx.fillStyle = '#fff'; ctx.font = '11px ' + FONT; ctx.textAlign = 'left'; ctx.fillText('LIVE', x + 20, y + 26);
    const viewers = Math.floor(2431 * ease(clamp(s / 2.2, 0, 1)));
    ctx.fillStyle = 'rgba(14,8,32,0.8)'; ctx.fillRect(x + 80, y + 10, 120, 22); ctx.fillStyle = '#fff'; ctx.font = '600 13px ' + FONT2; ctx.fillText(viewers.toLocaleString('de-DE') + ' Zuschauer', x + 88, y + 26);
    ctx.fillStyle = 'rgba(14,8,32,0.7)'; ctx.fillRect(x + w - 170, y + 10, 160, h - 60);
    const n = clamp(Math.floor(s / 0.32), 0, CHAT.length);
    for (let i = 0; i < n; i++) {
      const [u, col, m] = CHAT[i], age = s - i * 0.32, ly = y + h - 64 - (n - 1 - i) * 30, slide = clamp(1 - age * 4, 0, 1) * 40;
      ctx.font = '700 11px ' + FONT2; ctx.fillStyle = col; ctx.fillText(u + ':', x + w - 162 + slide, ly);
      ctx.font = '600 11px ' + FONT2; ctx.fillStyle = '#fff'; ctx.fillText(m, x + w - 162 + slide, ly + 13);
    }
    ctx.fillStyle = 'rgba(14,8,32,0.85)'; ctx.fillRect(x, y + h - 42, w, 42);
    ctx.fillStyle = '#ffe14a'; ctx.font = '13px ' + FONT; ctx.fillText('STREAMER FIGHTER', x + 12, y + h - 16);
    ctx.fillStyle = '#ff5fb4'; ctx.font = '600 12px ' + FONT2; ctx.fillText('jetzt live – Kampf um die Insel', x + 250, y + h - 17);
    ctx.restore();
  }
  function blip(name, at, t) { if (t >= at && lastPop < at) SF.Audio.play(name); }

  // ---------- Ablauf ----------
  function frame(now) {
    if (done) return;
    raf = requestAnimationFrame(frame);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    if (phase === 'gate') { // Startseite: Wolken ziehen langsam vorbei
      const t = now / 1000; view(1, LW / 2, LH / 2); sky(t); drawCity(t);
      clouds.forEach((c, i) => cloud(((c.x + t * 20 * (1 + i % 3)) % 2400 + 2400) % 2400 - 400, 120 + (i * 53) % 260, c.s * 0.8, 0.85));
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(18,10,46,0.45)'; ctx.fillRect(0, 0, cv.width, cv.height);
      return;
    }
    const t = (now - t0) / 1000;
    if (t < 4.3) {
      // 1) durch die Wolken, 2) auf das leuchtende Fenster zu
      const p = seg(t, 1.2, 4.3), z = Math.pow(46, ease(p)), fx = LW / 2 + (TX - LW / 2) * ease(Math.min(1, p * 1.6)), fy = LH * 0.45 + (TY - LH * 0.45) * ease(Math.min(1, p * 1.6));
      view(z, fx, fy); sky(t); drawCity(t);
      view(1, LW / 2, LH / 2);
      for (const c of clouds) { const z2 = c.z - t * 1.6; if (z2 <= 0.05) continue; const k = 1 / z2; cloud(LW / 2 + c.x * k * 0.5, LH / 2 + c.y * k * 0.5, c.s * k, clamp(z2 * 1.5, 0, 1) * clamp((3.4 - t) / 0.6, 0, 1)); }
      if (t > 3.8) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(255,95,180,' + seg(t, 3.8, 4.3) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); }
    } else {
      // 3) im Zimmer: Bildschirm geht an, Stream läuft, dann ganz nah ran
      const zIn = 1.25 - 0.25 * ease(seg(t, 4.3, 5.2)), zOut = ease(seg(t, 7.4, 8.4));
      const fill = Math.max(LW / SCR.w, LH / SCR.h) * 1.02, z = zIn + (fill - zIn) * zOut;
      const cx = SCR.x + SCR.w / 2, cy = SCR.y + SCR.h / 2, fx = LW / 2 + (cx - LW / 2) * Math.max(zOut, 0.4 * ease(seg(t, 4.3, 5.4))), fy = LH / 2 + (cy - LH / 2) * Math.max(zOut, 0.4 * ease(seg(t, 4.3, 5.4)));
      view(z, fx, fy); room(t); screenContent(t, t < 5 ? 0 : t < 5.4 ? (t - 5) / 0.4 : 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (t < 4.7) { ctx.fillStyle = 'rgba(255,95,180,' + (1 - seg(t, 4.3, 4.7)) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); }
      if (t > 8.1) { ctx.fillStyle = 'rgba(255,255,255,' + seg(t, 8.1, T_END) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); }
      for (let i = 0; i < CHAT.length; i++) blip('chat', 5.4 + i * 0.32, t);
    }
    lastPop = t;
    if (t >= T_END) finish();
  }
  function start() {
    if (phase !== 'gate') return;
    SF.Audio.init();
    const p = SF.Profile.p; p.prefs.introSkip = $('introSkipChk').checked; SF.Profile.save();
    if (p.prefs.introSkip || reduce) { SF.Audio.play('select'); finish(); return; }
    phase = 'film'; t0 = performance.now(); lastPop = -1;
    $('introGate').hidden = true; $('btnIntroSkip').hidden = false;
    SF.Audio.introJingle();
  }
  function finish() {
    if (done) return; done = true; cancelAnimationFrame(raf);
    $('btnIntroSkip').hidden = true; $('introGate').hidden = true;
    box.classList.add('out'); setTimeout(() => { box.hidden = true; }, 650);
    waiters.splice(0).forEach(f => { try { f(); } catch (e) { /* weiter */ } });
  }
  $('introSkipChk').checked = !!(SF.Profile.p.prefs.introSkip);
  $('btnStart').onclick = start;
  $('btnIntroSkip').onclick = () => { SF.Audio.play('back'); finish(); };
  addEventListener('keydown', e => {
    if (done) return;
    e.stopPropagation();
    if (phase === 'gate' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); start(); }
    else if (phase === 'film' && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); finish(); }
  }, true);
  if (/^#demo/.test(location.hash)) { done = true; box.hidden = true; }
  else raf = requestAnimationFrame(frame);
  if (!done) setTimeout(() => $('btnStart').focus(), 100);

  SF.Intro = { get active() { return !done; }, onDone(f) { if (done) f(); else waiters.push(f); }, finish };
})(window.SF);
