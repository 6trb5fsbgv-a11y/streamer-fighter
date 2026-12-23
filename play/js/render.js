// Stream Fighter – Zeichnen von Kämpfern, Projektilen, Items, Raid und HUD
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const { Stage, Cam, FX } = SF.World;
  const { Skins } = SF;
  const FONT = '"Press Start 2P", "SF Pixel", monospace', FONT2 = '"Chakra Petch", "SF Body", system-ui, sans-serif';

  // Pixelbild aus Zeichenketten
  function pix(ctx, x, y, rows, pal, s) {
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
      const c = pal[rows[j][i]]; if (!c) continue; ctx.fillStyle = c; ctx.fillRect(x + i * s, y + j * s, s, s);
    }
  }
  const SPR = {
    heart: ['.11.11.', '1221111', '1211111', '1111111', '.11111.', '..111..', '...1...'],
    star: ['...1...', '...1...', '..121..', '1112111', '..121..', '...1...', '...1...'],
    potato: ['..111..', '.12111.', '1111211', '1211111', '.11121.', '..111..'],
    teeth: ['.33333.', '3121213', '3111113', '.33333.'],
    pad: ['.11111111.', '1121111311', '1222114141', '1121111311', '111....111', '11......11'],
    bomb: ['.....44', '....4..', '..111..', '.11111.', '1121111', '1211111', '1111111', '.11111.', '..111..'],
    drink: ['.333.', '11111', '12121', '12221', '12121', '11111', '11111', '.111.'],
    sub: ['.3.3.', '11311', '12321', '11311', '12321', '11311']
  };

  function poseFor(f) {
    let p = SF.Fighters.basePose(f);
    if ((f.state === 'attack' || f.state === 'special') && f.move && f.move.anim) p = Object.assign({}, p, f.move.anim(Math.min(1, f.mt / f.move.dur)));
    if (f.state === 'raid') p = SF.Fighters.basePose(Object.assign({}, f, { state: 'taunt' }));
    // Salto (Doppelsprung) und Drehung beim Zurückfliegen von unten
    if (f.state === 'air' && f.flipT > 0) { const k = 1 - f.flipT / 26; p = Object.assign({}, p, { na: 1.2, fa: -1.2, nl: 1.1, fl: 0.9, spin: -k * Math.PI * 2 }); }
    if (f.state === 'respawn' && f.y > -318) { const k = Math.min(1, (f.y + 320) / 960); p = Object.assign({}, p, { na: 2.6, fa: -2.6, nl: 0.2, fl: -0.2, spin: -(f.t * 0.35) * k }); }
    if (f.sq) p = Object.assign({}, p, { squash: (p.squash || 0) + f.sq }); // Stauchen beim Landen, Strecken beim Absprung
    const n = f.dir > 0;
    return { rarm: n ? p.na : p.fa, larm: n ? p.fa : p.na, rleg: n ? p.nl : p.fl, lleg: n ? p.fl : p.nl, lean: p.lean, head: p.head, bob: p.bob, squash: p.squash, spin: p.spin };
  }

  function drawFighter(ctx, f, frame) {
    if (f.state === 'dead' || f.state === 'out' || f.invisible) return;
    const S = SF.Engine.S_SCALE;
    let x = f.x, y = f.y;
    if (f.state === 'respawn' && f.y > -318) { ctx.globalAlpha = 0.5; ctx.fillStyle = f.color; for (let k = 1; k < 6; k++) ctx.fillRect(x - 6 + k, y + k * 22, 12 - 2 * k, 14); ctx.globalAlpha = 1; } // Flugspur
    else if (f.state === 'respawn') { // Respawn-Plattform
      ctx.fillStyle = f.color; ctx.globalAlpha = 0.85; ctx.fillRect(x - 46, y, 92, 12); ctx.globalAlpha = 0.35; ctx.fillRect(x - 54, y + 12, 108, 6); ctx.globalAlpha = 1;
    }
    if (f.state === 'ledge') { /* Hände an der Kante */ }
    if (f.hitlag > 0 && f.state === 'hitstun') { x += (Math.random() - 0.5) * 8; y += (Math.random() - 0.5) * 4; }
    if (f.inv > 0 && f.inv < 999 && f.state !== 'respawn' && (frame >> 2) % 2) ctx.globalAlpha = 0.55;
    drawShadow(ctx, f);
    const pose = poseFor(f);
    // Bewegungsschatten bei hohem Tempo
    const spd = Math.hypot(f.vx, f.vy);
    if (spd > 13 && f.hitlag <= 0 && f.state !== 'respawn') for (let k = 2; k >= 1; k--) {
      ctx.globalAlpha = 0.13 * (3 - k); Skins.drawFigure(ctx, f.skin, pose, x - f.vx * k * 1.5, y - f.vy * k * 1.5, f.dir, S, 'normal'); ctx.globalAlpha = 1;
    }
    if (f.hat) pose.hat = f.hat; // Kopfbedeckung aus dem Spind
    const src = f.flash > 0 && (f.flash % 2 === 0) ? 'white' : 'normal';
    ctx.save();
    if (pose.spin) { ctx.translate(x, y - 50); ctx.rotate(pose.spin * f.dir); ctx.translate(-x, -(y - 50)); }
    if (f.state === 'hitstun' && f.trail && f.hitstun > 24 && f.hitlag <= 0 && !f.ground) { f.spinA = (f.spinA || 0) + 0.14 * Math.min(2, spd / 12); ctx.translate(x, y - 50); ctx.rotate(-f.spinA * f.dir); ctx.translate(-x, -(y - 50)); } // Überschlag bei hartem Treffer
    else if (f.state === 'hitstun' && f.trail) { ctx.translate(x, y - 50); ctx.rotate(Math.atan2(f.vy, Math.abs(f.vx) + 0.01) * 0.6 * f.dir - 0.3 * f.dir); ctx.translate(-x, -(y - 50)); }
    // Leuchten für Konter / Aufladen
    if (f.counter || f.charge > 0) {
      const g = ctx.createRadialGradient(x, y - 50, 10, x, y - 50, 90);
      g.addColorStop(0, f.counter ? 'rgba(255,255,255,0.5)' : 'rgba(255,240,120,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 90, y - 140, 180, 180);
    }
    Skins.drawFigure(ctx, f.skin, pose, x, y, f.dir, S, src);
    ctx.restore();
    ctx.globalAlpha = 1;
    // Schild
    if (f.state === 'shield') {
      const sh = f.gear && f.gear.shield, sc = sh ? sh.col : f.color;
      const r = 26 + 40 * Math.min(1.3, f.shieldHP / 100);
      const g = ctx.createRadialGradient(f.x, f.y - 50, r * 0.3, f.x, f.y - 50, r);
      g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(0.85, hexA(sc, 0.35)); g.addColorStop(1, hexA(sc, 0.75));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y - 50, r, 0, Math.PI * 2); ctx.fill();
    }
    // Eiszeit: Eisblock um den Kämpfer
    if (f.frozen > 0) {
      ctx.fillStyle = 'rgba(170,235,255,0.42)'; ctx.fillRect(f.x - 38, f.y - 118, 76, 120);
      ctx.strokeStyle = 'rgba(235,252,255,0.9)'; ctx.lineWidth = 3; ctx.strokeRect(f.x - 38, f.y - 118, 76, 120);
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(f.x - 30, f.y - 110, 10, 40); ctx.fillRect(f.x - 16, f.y - 110, 6, 18);
    }
    // Mega-Laser (Ultra)
    if (f.state === 'special' && f.moveName === 'ultra_laser' && f.move) {
      const t = f.mt, y = f.y - 55, x0 = f.x + f.dir * 30;
      if (t < 15) { ctx.fillStyle = 'rgba(255,61,208,' + (0.3 + t / 30) + ')'; ctx.beginPath(); ctx.arc(x0, y, 8 + t * 1.6, 0, Math.PI * 2); ctx.fill(); }
      else if (t <= 60) {
        const w = 1150, hh = 46 + Math.sin(frame * 0.8) * 6, xs = f.dir > 0 ? x0 : x0 - w;
        ctx.fillStyle = 'rgba(255,61,208,0.45)'; ctx.fillRect(xs, y - hh, w, hh * 2);
        ctx.fillStyle = 'rgba(255,170,240,0.75)'; ctx.fillRect(xs, y - hh * 0.55, w, hh * 1.1);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(xs, y - hh * 0.2, w, hh * 0.4);
        ctx.beginPath(); ctx.arc(x0, y, hh * 1.1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
      }
    }
    if (f.state === 'shieldbreak') { for (let k = 0; k < 3; k++) { const a = frame * 0.1 + k * 2.1; ctx.fillStyle = '#ffe14a'; ctx.fillRect(f.x + Math.cos(a) * 26 - 4, f.y - 118 + Math.sin(a) * 6 - 4, 8, 8); } }
    // Spieler-Marker
    const tag = f.label || (f.cpu ? 'CPU' : 'P' + (f.idx + 1));
    ctx.font = '12px ' + FONT; ctx.textAlign = 'center';
    const ty = f.y - (f.state === 'crouch' ? 100 : 128);
    ctx.fillStyle = f.color; ctx.fillText(tag, f.x, ty);
    ctx.beginPath(); ctx.moveTo(f.x - 6, ty + 4); ctx.lineTo(f.x + 6, ty + 4); ctx.lineTo(f.x, ty + 11); ctx.fill();
    // Emote: Sprechblase über dem Kopf (2,5 Sekunden)
    const gf = SF.G ? SF.G.frame : frame;
    if (f.emote && gf - f.emote.t < 150 && gf >= f.emote.t) drawBubble(ctx, f.x, ty - 18, f.emote.ico, f.emote.txt, gf - f.emote.t, f.color);
  }
  // Weicher Schatten auf der Fläche darunter: je höher, desto kleiner und blasser
  function drawShadow(ctx, f) {
    let gy = f.ground ? f.ground.y : null;
    if (gy === null) for (const s of [Stage.main].concat(Stage.plats)) if (f.x > s.x0 && f.x < s.x1 && s.y >= f.y - 2 && (gy === null || s.y < gy)) gy = s.y;
    if (gy === null) return;
    const h = Math.max(0, gy - f.y), k = Math.max(0, 1 - h / 460); if (k <= 0.05) return;
    const w = 32 * (0.45 + 0.55 * k);
    ctx.fillStyle = 'rgba(15,6,34,' + (0.16 * k).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(f.x, gy + 1, w * 1.35, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(15,6,34,' + (0.34 * k).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(f.x, gy + 1, w * 0.85, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // „ACHTUNG RAID!“ in Regenbogenfarben, oben im Bild, bevor und während ein Raid läuft
  function drawRaidBanner(ctx, W, H, raids, frame) {
    if (!raids.length) return;
    const R = raids[raids.length - 1], warn = R.wait > 0, age = warn ? SF.Engine.RAID_WARN - R.wait : 60, inn = Math.min(1, age / 10);
    const big = Math.max(15, Math.min(46, W / 22)), bh = big * 2.35, y = Math.max(62, H * 0.12) - (1 - inn) * 160;
    ctx.save(); ctx.globalAlpha = 0.94;
    const g = ctx.createLinearGradient(0, 0, W, 0); for (let k = 0; k <= 8; k++) g.addColorStop(k / 8, 'hsl(' + ((k * 45 + frame * 5) % 360) + ',95%,56%)');
    ctx.fillStyle = 'rgba(18,6,40,0.88)'; ctx.fillRect(0, y, W, bh);
    ctx.fillStyle = g; ctx.fillRect(0, y - 6, W, 8); ctx.fillRect(0, y + bh - 2, W, 8);
    ctx.font = big + 'px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const txt = 'ACHTUNG RAID!', pulse = 1 + 0.05 * Math.sin(frame * 0.35), tw = ctx.measureText(txt).width;
    ctx.translate(W / 2, y + bh * 0.42); ctx.scale(pulse, pulse);
    let x = -tw / 2;
    for (let k = 0; k < txt.length; k++) { // jeder Buchstabe eigene Farbe, läuft durch
      const c = txt[k], dy = Math.sin(frame * 0.25 + k * 0.6) * big * 0.09;
      ctx.lineWidth = big * 0.24; ctx.strokeStyle = '#ffffff'; ctx.strokeText(c, x, dy); ctx.lineWidth = big * 0.12; ctx.strokeStyle = '#1a0b2e'; ctx.strokeText(c, x, dy);
      ctx.fillStyle = 'hsl(' + ((k * 28 + frame * 6) % 360) + ',100%,62%)'; ctx.fillText(c, x, dy); x += ctx.measureText(c).width;
    }
    ctx.font = '700 ' + Math.max(12, big * 0.42) + 'px ' + FONT2; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.fillText((R.owner.name || '') + ' schickt die Community! Schild hoch!', 0, big * 1.0);
    ctx.restore();
  }
  function drawBubble(ctx, x, y, ico, txt, age, col) {
    const pop = Math.min(1, age / 8), fade = age > 130 ? (150 - age) / 20 : 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, fade); ctx.translate(x, y); ctx.scale(pop, pop);
    ctx.font = '700 17px ' + FONT2; const tw = ctx.measureText(txt).width, w = tw + 52, h = 38;
    ctx.fillStyle = '#fff6e8'; ctx.strokeStyle = col || '#1a0b2e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.rect(-w / 2, -h, w, h); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -1); ctx.lineTo(8, -1); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '20px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; ctx.fillText(ico, -w / 2 + 7, -h / 2 + 1);
    ctx.font = '700 17px ' + FONT2; ctx.fillStyle = '#1a0b2e'; ctx.fillText(txt, -w / 2 + 38, -h / 2 + 1);
    ctx.restore();
  }
  function hexA(hex, a) { const h = hex.replace('#', ''); return 'rgba(' + parseInt(h.substr(0, 2), 16) + ',' + parseInt(h.substr(2, 2), 16) + ',' + parseInt(h.substr(4, 2), 16) + ',' + a + ')'; }
  SF.hexA = hexA;

  function drawGiftMark(ctx, p, frame) { // Zielmarke: hier schlägt gleich eine Bombe ein
    let gy = null; for (const s of [Stage.main].concat(Stage.plats)) if (p.x > s.x0 && p.x < s.x1 && s.y >= p.y && (gy === null || s.y < gy)) gy = s.y;
    if (gy === null) return;
    const k = Math.max(0.25, Math.min(1, 1 - (gy - p.y) / 950));
    ctx.save(); ctx.globalAlpha = 0.35 + 0.45 * k * ((frame >> 2) % 2 ? 1 : 0.6); ctx.strokeStyle = '#ff3b5a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(p.x, gy, p.R * (1.5 - 0.5 * k), 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.22 * k; ctx.fillStyle = '#ff3b5a'; ctx.fill(); ctx.restore();
  }
  // Riesige Ansage über den ganzen Bildschirm
  function drawSubBanner(ctx, W, H, B, frame) {
    if (!B || B.t > SF.Engine.SUB_SHOW) return;
    const t = B.t, D = SF.Engine.SUB_SHOW, inn = Math.min(1, t / 14), out = Math.max(0, (t - D + 22) / 22), a = 1 - out;
    const COL = ['#ff5fb4', '#ffe14a', '#5ff0ff', '#c07cff'], cx = W / 2, cy = H * 0.4;
    ctx.save();
    ctx.globalAlpha = 0.3 * a * inn; for (let k = 0; k < 16; k++) { const w = Math.PI / 16, r0 = k * w * 2 + frame * 0.012; ctx.fillStyle = COL[k % 4]; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, Math.hypot(W, H), r0, r0 + w); ctx.fill(); }
    ctx.globalAlpha = 0.95 * a;
    for (let k = 0; k < 46; k++) { const x = (k * 97.3 + Math.sin(t * 0.05 + k) * 24) % W, y = ((k * 61.7 + t * (4 + k % 4)) % (H + 40)) - 20; ctx.fillStyle = COL[k % 4]; ctx.fillRect(x, y, 8, 5 + (k + (t >> 2)) % 3 * 4); }
    const fit = (txt, max) => { let s = max; ctx.font = s + 'px ' + FONT; const w = ctx.measureText(txt).width; if (w > W * 0.9) s = s * W * 0.9 / w; ctx.font = s + 'px ' + FONT; return s; };
    const jit = t < 36 ? (36 - t) * 0.35 : 0;
    ctx.translate(cx + (Math.random() - 0.5) * jit, cy + (Math.random() - 0.5) * jit); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const word = (txt, y, max, col, t0) => {
      if (t < t0) return; const p = Math.min(1, (t - t0) / 10), z = 1 + (1 - p) * 2.2 + 0.03 * Math.sin(frame * 0.3);
      ctx.save(); ctx.globalAlpha = a * p; ctx.translate(0, y); ctx.scale(z, z); const s = fit(txt, max);
      ctx.lineWidth = s * 0.3; ctx.strokeStyle = '#1a0b2e'; ctx.strokeText(txt, 0, 0); ctx.lineWidth = s * 0.1; ctx.strokeStyle = '#ffffff'; ctx.strokeText(txt, 0, 0); ctx.fillStyle = col; ctx.fillText(txt, 0, 0); ctx.restore();
    };
    const m = Math.min(W / 9, H / 5.5, 110);
    word('SUB-BOMBE!', -m * 0.75, m, COL[(frame >> 2) % 4], 0);
    word(B.n + ' Subs für ' + (B.f.name || 'dich') + '!', m * 0.4, m * 0.52, '#ffe14a', 12);
    word('Achtung, Bomben von oben!', m * 1.15, m * 0.26, '#ffffff', 40);
    ctx.restore();
  }
  function drawProj(ctx, p, frame) {
    if (p.type === 'gift') drawGiftMark(ctx, p, frame);
    ctx.save(); ctx.translate(p.x, p.y);
    switch (p.type) {
      case 'bolt':
        ctx.fillStyle = '#fff27a';
        for (let i = 0; i < 6; i++) ctx.fillRect(-i * 6 * Math.sign(p.vx) - 4, ((i % 2) ? -6 : 0) - 3, 10, 6);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-4, -3, 8, 6); break;
      case 'gift': { // Bombe als Geschenk mit Schleife und Zündschnur
        const q = p.r / 18; ctx.rotate(Math.sin(p.t * 0.12) * 0.25); ctx.scale(q, q);
        ctx.fillStyle = '#1a0b2e'; ctx.fillRect(-21, -21, 42, 42); ctx.fillStyle = '#8a3ae0'; ctx.fillRect(-18, -18, 36, 36); ctx.fillStyle = '#a85cff'; ctx.fillRect(-18, -18, 36, 9);
        ctx.fillStyle = '#ffe14a'; ctx.fillRect(-4, -18, 8, 36); ctx.fillRect(-18, -4, 36, 8);
        ctx.fillStyle = '#ff5fb4'; ctx.fillRect(-16, -30, 13, 10); ctx.fillRect(3, -30, 13, 10); ctx.fillStyle = '#ffffff'; ctx.fillRect(-4, -27, 8, 8);
        ctx.fillStyle = '#5a4a3a'; ctx.fillRect(-2, -42, 4, 15); ctx.fillStyle = (frame >> 2) % 2 ? '#ffe14a' : '#ff7a1a'; ctx.fillRect(-5, -50, 10, 9); break;
      }
      case 'potato': ctx.rotate(p.t * 0.2); pix(ctx, -14, -12, SPR.potato, { 1: '#c98b3c', 2: '#7a4a1c' }, 4); break;
      case 'star': ctx.rotate(p.t * 0.4); pix(ctx, -14, -14, SPR.star, { 1: '#9b4dff', 2: '#ffffff' }, 4); break;
      case 'heart': { const s = 4 + Math.sin(p.t * 0.3) * 0.4; pix(ctx, -3.5 * s, -3.5 * s, SPR.heart, { 1: '#ff5fb4', 2: '#ffd0ea' }, s); break; }
      case 'teeth': ctx.rotate(Math.sin(p.t * 0.6) * 0.4); pix(ctx, -14, -8, SPR.teeth, { 1: '#ffffff', 2: '#d8d8d8', 3: '#ff7a9a' }, 4); break;
      case 'cube':
        ctx.fillStyle = '#ff2bd6'; ctx.fillRect(-14 + 3, -14 - 2, 28, 28); ctx.fillStyle = '#1fe0c8'; ctx.fillRect(-14, -14, 28, 28);
        ctx.fillStyle = '#0f1a28'; ctx.fillRect(-8, -8, 16, 16); ctx.fillStyle = '#1fe0c8'; ctx.fillRect(-4, -4, 8, 8); break;
      case 'pad': ctx.rotate(p.t * 0.25); pix(ctx, -20, -12, SPR.pad, { 1: '#2a2a32', 2: '#888', 3: '#ff3b3b', 4: '#3aa0ff' }, 4); break;
      case 'bubble':
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-28, -20, 56, 34); ctx.fillRect(-20, 14, 10, 8);
        ctx.fillStyle = '#3aa0ff'; for (let i = 0; i < 3; i++) ctx.fillRect(-16 + i * 13, -6 + (((frame >> 3) + i) % 3 === 0 ? -3 : 0), 7, 7); break;
      case 'snow': ctx.rotate(p.t * 0.3); ctx.fillStyle = '#dfefff'; ctx.fillRect(-11, -11, 22, 22); ctx.fillStyle = '#ffffff'; ctx.fillRect(-11, -11, 14, 14); ctx.fillStyle = '#b8d4f0'; ctx.fillRect(3, 3, 8, 8); break;
      case 'arrow': {
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-26, -2, 40, 4);
        ctx.fillStyle = '#d8d8d8'; ctx.fillRect(14, -5, 6, 10); ctx.fillRect(20, -3, 5, 6);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-30, -6, 8, 4); ctx.fillRect(-30, 2, 8, 4); break;
      }
      case 'fire': {
        const fl = (frame >> 2) % 2;
        ctx.fillStyle = '#ff4a1a'; ctx.fillRect(-20, -20, 40, 40);
        ctx.fillStyle = '#ffa21a'; ctx.fillRect(-14 + fl * 2, -14, 28, 28);
        ctx.fillStyle = '#ffe96a'; ctx.fillRect(-7, -7 - fl * 2, 14, 14); break;
      }
      case 'tnt': {
        ctx.rotate(p.t * 0.15);
        ctx.fillStyle = '#d8282a'; ctx.fillRect(-18, -18, 36, 36);
        ctx.fillStyle = '#f0f0f0'; ctx.fillRect(-18, -6, 36, 12);
        ctx.fillStyle = '#1a1a1a'; ctx.font = '9px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('BUM', 0, 4);
        ctx.fillStyle = (frame >> 2) % 2 ? '#ffe14a' : '#ff7a1a'; ctx.fillRect(-2, -26, 4, 8); break;
      }
      case 'meteor': {
        const fl = (frame >> 2) % 2;
        ctx.fillStyle = 'rgba(255,122,26,0.35)'; ctx.fillRect(-34, -70, 40, 60); // Feuerschweif
        ctx.rotate(p.t * 0.2);
        ctx.fillStyle = '#5a2a1a'; ctx.fillRect(-22, -22, 44, 44);
        ctx.fillStyle = '#a0401a'; ctx.fillRect(-16, -16, 32, 32);
        ctx.fillStyle = fl ? '#ffb02e' : '#ff7a1a'; ctx.fillRect(-8, -8, 16, 16);
        ctx.fillStyle = '#ffe96a'; ctx.fillRect(-14 + fl * 4, -18, 8, 8); break;
      }
      case 'mine': {
        const blink = p.fuse < 60 ? (p.fuse >> 2) % 2 : (p.fuse >> 4) % 2;
        ctx.fillStyle = blink ? '#ffffff' : '#d8282a'; ctx.fillRect(-18, -26, 36, 28);
        ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-18, -16, 36, 8); ctx.fillStyle = '#fff'; ctx.font = '8px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('BUM', 0, -9);
        ctx.fillStyle = '#ffe14a'; ctx.fillRect(-2 + Math.random() * 3, -34, 4, 6); break;
      }
    }
    ctx.restore();
  }

  function drawItem(ctx, it, frame) {
    ctx.save(); ctx.translate(it.x, it.y);
    const bob = it.holder || it.thrown ? 0 : Math.sin(frame * 0.08 + it.x) * 2;
    if (!it.holder && !it.thrown && it.vy === 0) { ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.2 * Math.sin(frame * 0.1)).toFixed(2) + ')'; ctx.fillRect(-20, -2, 40, 3); }
    if (it.type === 'bomb') { if (it.thrown) ctx.rotate(it.t * 0.3); pix(ctx, -14, -36 + bob, SPR.bomb, { 1: '#26262e', 2: '#8a8a9a', 4: frame % 6 < 3 ? '#ffe14a' : '#ff6a2e' }, 4); }
    else if (it.type === 'drink') pix(ctx, -10, -34 + bob, SPR.drink, { 1: '#1fe0a0', 2: '#ffffff', 3: '#b8b8c0' }, 4);
    else pix(ctx, -15, -28 + bob, SPR.sub, { 1: '#9b4dff', 2: '#c07cff', 3: '#ffe14a' }, 5);
    ctx.restore();
  }

  function drawRaid(ctx, R, frame) {
    for (const c of R.crowd) {
      const x = R.x + c.dx * R.dir;
      const onStage = x > Stage.main.x0 && x < Stage.main.x1;
      const fly = c.dy < -200 || !onStage;
      const y = fly ? c.dy * 0.9 - 60 + Math.sin(frame * 0.2 + c.ph) * 10 : -Math.abs(Math.sin(frame * 0.5 + c.ph)) * 10;
      const leg = Math.sin(frame * 0.5 + c.ph) > 0;
      ctx.fillStyle = '#2a2040'; ctx.fillRect(x - 6, y - 12, 5, 12 - (leg ? 3 : 0)); ctx.fillRect(x + 1, y - 12, 5, 12 - (leg ? 0 : 3));
      ctx.fillStyle = c.col; ctx.fillRect(x - 8, y - 28, 16, 17);
      ctx.fillStyle = c.head; ctx.fillRect(x - 8, y - 44, 16, 16);
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(x - 4 + R.dir * 2, y - 38, 3, 3); ctx.fillRect(x + 2 + R.dir * 2, y - 38, 3, 3);
      ctx.fillStyle = c.col; ctx.fillRect(x - 8, y - 46, 16, 4);
      if (c.sign) {
        ctx.fillStyle = '#6b4a2a'; ctx.fillRect(x + 6, y - 76, 3, 40);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 14, y - 96, 46, 24);
        ctx.fillStyle = R.owner.color; ctx.font = '10px ' + FONT; ctx.textAlign = 'center'; ctx.fillText(c.sign, x + 9, y - 79);
      }
    }
    // Front-Welle
    const g = ctx.createLinearGradient(R.x - R.dir * 200, 0, R.x + R.dir * 40, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, hexA(R.owner.color, 0.35));
    ctx.fillStyle = g; ctx.fillRect(Math.min(R.x - R.dir * 200, R.x + R.dir * 40), -600, 240, 700);
  }

  // ---------- HUD (Bildschirmraum) ----------
  function dmgColor(d) {
    const stops = [[0, [255, 255, 255]], [50, [255, 236, 120]], [100, [255, 150, 60]], [150, [255, 60, 60]], [220, [160, 20, 30]]];
    for (let i = 1; i < stops.length; i++) if (d <= stops[i][0]) {
      const a = stops[i - 1], b = stops[i], u = (d - a[0]) / (b[0] - a[0]);
      return 'rgb(' + a[1].map((v, k) => Math.round(v + (b[1][k] - v) * u)).join(',') + ')';
    }
    return 'rgb(160,20,30)';
  }

  function drawHUD(ctx, W0, H0, fighters, frame, timeLeft, timed, lay) {
    lay = lay || { L: 0, R: 0, s: 1 };
    ctx.save(); ctx.translate(lay.L, 0); ctx.scale(lay.s, lay.s);
    const W = (W0 - lay.L - lay.R) / lay.s, H = H0 / lay.s;
    drawCards(ctx, W, H, fighters, frame, timeLeft, timed, lay.keys);
    ctx.restore();
    drawPointers(ctx, W0, H0, fighters);
  }
  // Abklingzeit-Räder über der Karte: Angriff (immer bereit), Spezial 1, Spezial 2, Schild, Ultra
  const WHEELS = [['at', 'ANG', '#ffffff'], ['s1', 'SP1', '#4af0ff'], ['s2', 'SP2', '#5df08a'], ['sh', 'SCH', '#7fe0ff'], ['ul', 'ULT', '#ff5fb4']];
  function drawWheels(ctx, f, x, y, w, frame, keys) {
    const n = WHEELS.length, r = Math.max(10, Math.min(18, (w - 6) / n / 2 - 4)), gap = (w - n * r * 2) / (n + 1);
    const gf = SF.G ? SF.G.frame : frame;
    WHEELS.forEach(([k, label, col], i) => {
      const cx = x + gap + r + i * (2 * r + gap), cy = y - r - 16;
      const left = k === 'at' ? 0 : f.cd[k], max = k === 'at' ? 1 : f.cdMax[k], ready = left <= 0;
      const blocked = f.cdFlashK === k && gf - f.cdFlashT < 14;
      const ult = k === 'ul' && ready;
      ctx.fillStyle = blocked ? 'rgba(120,10,30,0.9)' : 'rgba(14,8,32,0.85)';
      ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      // Füllung: wie weit wieder aufgeladen (beim gehaltenen Schild: wie viel Schild noch übrig ist)
      let frac = ready ? 1 : 1 - left / Math.max(1, max);
      if (k === 'sh' && f.state === 'shield') frac = Math.max(0, f.shieldHP / f.sh().max);
      ctx.strokeStyle = ready ? (ult && frame % 20 < 10 ? '#ffe14a' : col) : hexA(col, 0.65);
      ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.stroke();
      if (!ready) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r - 2, -Math.PI / 2 + Math.PI * 2 * frac, Math.PI * 1.5); ctx.closePath(); ctx.fill(); }
      if (ult) { ctx.strokeStyle = hexA('#ffe14a', 0.5 + 0.4 * Math.sin(frame * 0.2)); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2); ctx.stroke(); }
      // Mitte: Taste (bereit) oder Sekunden
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let txt = ready ? ((keys && keys[k]) || label) : String(Math.ceil(left / 60));
      if (ready && txt.length > 3) txt = label;
      ctx.font = (ready ? (txt.length > 2 ? 7 : 10) : 11) + 'px ' + FONT; ctx.fillStyle = ready ? '#ffffff' : '#ffe6a0';
      ctx.fillText(txt, cx, cy + 1);
      ctx.font = '7px ' + FONT; ctx.fillStyle = hexA(col, 0.95); ctx.fillText(label, cx, cy + r + 9);
      ctx.textBaseline = 'alphabetic';
    });
  }
  function drawCards(ctx, W, H, fighters, frame, timeLeft, timed, keyFn) {
    const n = fighters.length, cw = Math.min(230, (W - 40) / n - 10), ch = 92;
    const total = n * cw + (n - 1) * 12, x0 = (W - total) / 2, y0 = H - ch - 14;
    fighters.forEach((f, i) => {
      const x = x0 + i * (cw + 12), y = y0;
      if (!f.cpu && !f.dummy && f.cd && f.state !== 'out') drawWheels(ctx, f, x, y, cw, frame, keyFn ? keyFn(f) : null);
      ctx.fillStyle = 'rgba(14,8,32,0.78)'; ctx.fillRect(x, y, cw, ch);
      ctx.fillStyle = f.color; ctx.fillRect(x, y, cw, 4);
      if (f.state === 'out') ctx.globalAlpha = 0.4;
      Skins.drawHead(ctx, f.skin, x + 10, y + 16, 44);
      ctx.font = '600 13px ' + FONT2; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
      ctx.fillText((f.cpu ? 'CPU ' + f.cpu : (f.label || 'P' + (f.idx + 1))) + ' · ' + f.name + (f.plvl ? ' · Lv ' + f.plvl : ''), x + 10, y + 78, cw - 20);
      // Schaden
      const sh = f.dmgShake > 0 ? (Math.random() - 0.5) * f.dmgShake * 0.6 : 0;
      ctx.font = (cw < 180 ? 22 : 28) + 'px ' + FONT; ctx.textAlign = 'right';
      const txt = f.state === 'out' ? 'AUS' : Math.floor(f.damage) + '%';
      ctx.lineWidth = 6; ctx.strokeStyle = '#1a0b2e'; ctx.strokeText(txt, x + cw - 10 + sh, y + 52 + sh);
      ctx.fillStyle = f.state === 'out' ? '#888' : dmgColor(f.damage); ctx.fillText(txt, x + cw - 10 + sh, y + 52 + sh);
      // Leben
      if (!timed) for (let s = 0; s < Math.min(f.stocks, 6); s++) Skins.drawHead(ctx, f.skin, x + 62 + s * 15, y + 12, 11);
      // Hype
      const hw = cw - 20, hy = y + ch - 9;
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 10, hy, hw, 5);
      const full = f.hype >= 100;
      ctx.fillStyle = full ? (frame % 20 < 10 ? '#ffe14a' : '#ff5fb4') : '#c07cff'; ctx.fillRect(x + 10, hy, hw * f.hype / 100, 5);
      if (full) {
        ctx.font = '10px ' + FONT; ctx.textAlign = 'left'; ctx.fillStyle = frame % 20 < 10 ? '#ffe14a' : '#ff5fb4'; ctx.fillText('RAID!', x + 62, y + 40);
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
      }
      ctx.globalAlpha = 1;
    });
    if (timed) {
      const s = Math.max(0, Math.ceil(timeLeft / 60)), txt = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      ctx.font = '26px ' + FONT; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = '#1a0b2e'; ctx.strokeText(txt, W / 2, 46);
      ctx.fillStyle = s <= 10 ? '#ff5f5f' : '#fff'; ctx.fillText(txt, W / 2, 46);
    }
  }
  function drawPointers(ctx, W, H, fighters) {
    // Zeiger für Kämpfer außerhalb des Bildes
    for (const f of fighters) {
      if (!f.alive() || f.state === 'respawn') continue;
      const [sx, sy] = Cam.toScreen(f.x, f.y - 50);
      if (sx > 0 && sx < W && sy > 0 && sy < H) continue;
      const cx = Math.max(40, Math.min(W - 40, sx)), cy = Math.max(40, Math.min(H - 130, sy));
      ctx.fillStyle = 'rgba(14,8,32,0.8)'; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = f.color; ctx.lineWidth = 3; ctx.stroke();
      Skins.drawHead(ctx, f.skin, cx - 14, cy - 14, 28);
    }
  }

  function bigText(ctx, W, H, txt, t, col) {
    const s = 1 + Math.max(0, 1 - t * 4) * 1.5;
    ctx.save(); ctx.translate(W / 2, H * 0.42); ctx.scale(s, s);
    ctx.font = Math.round(Math.min(W / 9, 86)) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 14; ctx.strokeStyle = '#1a0b2e'; ctx.strokeText(txt, 0, 0);
    ctx.fillStyle = col || '#ffe14a'; ctx.fillText(txt, 0, 0);
    ctx.restore();
  }

  SF.Render = { drawSubBanner, drawRaidBanner, drawFighter, drawProj, drawItem, drawRaid, drawHUD, bigText, dmgColor, FONT, FONT2 };
})(window.SF);
