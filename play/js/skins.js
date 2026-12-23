// Stream Fighter – Skin-System: Blockfiguren-Skins (64x64-PNG) lesen, malen und als Blockfigur rendern
window.SF = window.SF || {};
(function (SF) {
  'use strict';

  // Lage der Körperteile im 64x64-Skin (u,v = linke obere Ecke der Abwicklung)
  const PARTS = {
    head: { u: 0, v: 0, w: 8, h: 8, d: 8, ou: 32, ov: 0 },
    body: { u: 16, v: 16, w: 8, h: 12, d: 4, ou: 16, ov: 32 },
    rarm: { u: 40, v: 16, w: 4, h: 12, d: 4, ou: 40, ov: 32 },
    larm: { u: 32, v: 48, w: 4, h: 12, d: 4, ou: 48, ov: 48 },
    rleg: { u: 0, v: 16, w: 4, h: 12, d: 4, ou: 0, ov: 32 },
    lleg: { u: 16, v: 48, w: 4, h: 12, d: 4, ou: 0, ov: 48 }
  };

  function faceRect(p, face, overlay, slim) {
    const u = overlay ? p.ou : p.u, v = overlay ? p.ov : p.v;
    const w = slim && (p === PARTS.rarm || p === PARTS.larm) ? 3 : p.w, h = p.h, d = p.d;
    switch (face) {
      case 'top': return [u + d, v, w, d];
      case 'bottom': return [u + d + w, v, w, d];
      case 'right': return [u, v + d, d, h];
      case 'front': return [u + d, v + d, w, h];
      case 'left': return [u + d + w, v + d, d, h];
      case 'back': return [u + 2 * d + w, v + d, w, h];
    }
  }

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // ---------- Farben & Zufall ----------
  function rng(seed) { let s = (seed % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function hex2rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
  function rgb(r, g, b) { return 'rgb(' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v)))).join(',') + ')'; }
  function tone(hex, f) { const [r, g, b] = hex2rgb(hex); return f >= 0 ? rgb(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f) : rgb(r * (1 + f), g * (1 + f), b * (1 + f)); }
  SF.tone = tone;

  // ---------- Skin-Maler für die eigenen Figuren ----------
  function Painter(seed) {
    this.c = canvas(64, 64); this.x = this.c.getContext('2d'); this.r = rng(seed);
  }
  Painter.prototype = {
    px(x, y, col) { this.x.fillStyle = col; this.x.fillRect(x, y, 1, 1); },
    // Rechteck mit leichtem Pixelrauschen (gibt den typischen Block-Look)
    rect(x, y, w, h, col, noise) {
      const n = noise === undefined ? 0.07 : noise;
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
        const f = (this.r() - 0.5) * 2 * n;
        this.px(x + i, y + j, tone(col, f));
      }
    },
    // lokales Rechteck auf einer Seite eines Körperteils
    on(part, face, x, y, w, h, col, overlay, noise) {
      const [fx, fy, fw, fh] = faceRect(PARTS[part], face, overlay);
      const cx = Math.max(0, x), cy = Math.max(0, y);
      const cw = Math.min(fw, x + w) - cx, ch = Math.min(fh, y + h) - cy;
      if (cw > 0 && ch > 0) this.rect(fx + cx, fy + cy, cw, ch, col, noise);
    },
    // ganzes Teil (alle 6 Seiten) füllen
    fill(part, col, overlay, noise) {
      for (const f of ['top', 'bottom', 'right', 'front', 'left', 'back']) {
        const [fx, fy, fw, fh] = faceRect(PARTS[part], f, overlay);
        this.rect(fx, fy, fw, fh, f === 'top' ? tone(col, 0.08) : f === 'bottom' ? tone(col, -0.15) : col, noise);
      }
    },
    // Band rund um ein Teil (auf allen 4 Seitenflächen, y von oben)
    band(part, y, h, col, overlay, noise) {
      for (const f of ['right', 'front', 'left', 'back']) this.on(part, f, 0, y, 8, h, col, overlay, noise);
    }
  };

  // Mensch nach Optionen malen
  function paintHuman(o, seed) {
    const p = new Painter(seed);
    const S = o.skin || '#e0a878';
    p.fill('head', S, false, 0.04);
    // Haare
    if (o.hair) {
      const H = o.hair;
      p.on('head', 'top', 0, 0, 8, 8, H);
      p.on('head', 'back', 0, 0, 8, o.hairLong ? 8 : 6, H);
      p.on('head', 'right', 0, 0, 8, 2, H); p.on('head', 'left', 0, 0, 8, 2, H);
      p.on('head', 'right', 5, 2, 3, o.hairLong ? 6 : 3, H); p.on('head', 'left', 0, 2, 3, o.hairLong ? 6 : 3, H);
      p.on('head', 'front', 0, 0, 8, 2, H);
      if (o.fringe) { p.on('head', 'front', 0, 2, 3, 1, H); p.on('head', 'front', 6, 2, 2, 1, H); }
      if (o.hairLong) { p.on('head', 'front', 0, 2, 1, 6, H); p.on('head', 'front', 7, 2, 1, 6, H); }
    }
    // Gesicht
    const E = o.eyes || '#3a6fd8';
    p.on('head', 'front', 1, 4, 2, 1, '#ffffff', false, 0); p.on('head', 'front', 5, 4, 2, 1, '#ffffff', false, 0);
    p.on('head', 'front', 2, 4, 1, 1, E, false, 0); p.on('head', 'front', 5, 4, 1, 1, E, false, 0);
    if (o.brows) { p.on('head', 'front', 1, 3, 2, 1, o.brows, false, 0); p.on('head', 'front', 5, 3, 2, 1, o.brows, false, 0); }
    p.on('head', 'front', 3, 5, 2, 1, tone(S, -0.18), false, 0);
    p.on('head', 'front', 2, 6, 4, 1, o.mouth || tone(S, -0.45), false, 0);
    if (o.beard) {
      p.on('head', 'front', 0, 5, 1, 3, o.beard); p.on('head', 'front', 7, 5, 1, 3, o.beard);
      p.on('head', 'front', 1, 7, 6, 1, o.beard); p.on('head', 'front', 2, 6, 1, 1, o.beard); p.on('head', 'front', 5, 6, 1, 1, o.beard);
      p.on('head', 'right', 4, 5, 4, 3, o.beard); p.on('head', 'left', 0, 5, 4, 3, o.beard); p.on('head', 'bottom', 0, 0, 8, 8, o.beard);
    }
    // Oberkörper
    const T = o.shirt || '#3070d0';
    p.fill('body', T); p.fill('rarm', T); p.fill('larm', T);
    const arms = o.sleeves === 'short' ? 4 : 10;
    for (const a of ['rarm', 'larm']) {
      p.band(a, arms, 12 - arms, S, false, 0.04);
      p.on(a, 'bottom', 0, 0, 4, 4, S, false, 0.04);
      if (o.gloves) { p.band(a, 9, 3, o.gloves); p.on(a, 'bottom', 0, 0, 4, 4, o.gloves); }
    }
    if (o.stripe) p.band('body', o.stripeY || 5, 2, o.stripe);
    if (o.logo) { p.on('body', 'front', 2, 3, 4, 4, o.logo, false, 0.02); if (o.logo2) p.on('body', 'front', 3, 4, 2, 2, o.logo2, false, 0); }
    if (o.hoodie) { // Kordeln + Kapuze am Rücken
      p.on('body', 'front', 2, 0, 1, 4, tone(T, 0.5), false, 0); p.on('body', 'front', 5, 0, 1, 4, tone(T, 0.5), false, 0);
      p.on('body', 'back', 1, 0, 6, 3, tone(T, -0.2)); p.on('body', 'front', 1, 8, 6, 3, tone(T, -0.12));
    }
    if (o.cape) { p.on('body', 'back', 0, 0, 8, 12, o.cape, true); }
    // Beine
    const P = o.pants || '#2a3550', F = o.shoes || '#222222';
    p.fill('rleg', P); p.fill('lleg', P);
    for (const l of ['rleg', 'lleg']) { p.band(l, 10, 2, F); p.on(l, 'bottom', 0, 0, 4, 4, F); }
    if (o.belt) p.band('body', 11, 1, o.belt);
    // Zubehör auf der zweiten Ebene (Overlay)
    if (o.headset) {
      const C = o.headset;
      p.on('head', 'top', 3, 0, 2, 8, C, true); p.on('head', 'right', 3, 0, 2, 3, C, true); p.on('head', 'left', 3, 0, 2, 3, C, true);
      p.on('head', 'right', 2, 3, 4, 3, tone(C, -0.25), true); p.on('head', 'left', 2, 3, 4, 3, tone(C, -0.25), true);
      p.on('head', 'right', 3, 4, 2, 1, o.headsetGlow || '#40ffb0', true, 0); p.on('head', 'left', 3, 4, 2, 1, o.headsetGlow || '#40ffb0', true, 0);
      if (o.mic) { p.on('head', 'front', 0, 5, 3, 1, '#333333', true, 0); p.on('head', 'front', 3, 5, 1, 1, '#555555', true, 0); }
    }
    if (o.crown) {
      const C = o.crown;
      for (const f of ['right', 'front', 'left', 'back']) {
        p.on('head', f, 0, 1, 8, 1, C, true); for (let i = 0; i < 8; i += 2) p.on('head', f, i, 0, 1, 1, C, true, 0);
      }
      p.on('head', 'front', 3, 1, 2, 1, '#e02040', true, 0);
    }
    if (o.cap) {
      const C = o.cap;
      p.on('head', 'top', 0, 0, 8, 8, C, true);
      for (const f of ['right', 'front', 'left', 'back']) p.on('head', f, 0, 0, 8, 2, C, true);
      p.on('head', 'front', 0, 2, 8, 1, tone(C, -0.3), true, 0);
      if (o.capLogo) p.on('head', 'front', 3, 0, 2, 2, o.capLogo, true, 0);
    }
    if (o.glasses) {
      const G = o.glasses;
      p.on('head', 'front', 0, 3, 8, 1, G, true, 0);
      p.on('head', 'front', 1, 4, 1, 1, G, true, 0); p.on('head', 'front', 3, 4, 2, 1, G, true, 0); p.on('head', 'front', 6, 4, 1, 1, G, true, 0);
      p.on('head', 'front', 1, 5, 2, 1, G, true, 0); p.on('head', 'front', 5, 5, 2, 1, G, true, 0);
      p.on('head', 'right', 0, 3, 8, 1, G, true, 0); p.on('head', 'left', 0, 3, 8, 1, G, true, 0);
    }
    if (o.mask) { // Figur zeigt ihr Gesicht nicht
      const M = o.mask;
      for (const f of ['right', 'front', 'left', 'back', 'top', 'bottom']) p.on('head', f, 0, 0, 8, 8, M, true, 0.05);
      p.on('head', 'front', 1, 3, 6, 2, '#111111', true, 0);
      p.on('head', 'front', 1, 3, 2, 1, o.maskEyes || '#ff3df0', true, 0); p.on('head', 'front', 5, 3, 2, 1, o.maskEyes || '#ff3df0', true, 0);
      if (o.maskMark) { p.on('head', 'front', 3, 6, 2, 1, o.maskMark, true, 0); p.on('head', 'front', 2, 7, 4, 1, o.maskMark, true, 0); }
    }
    if (o.helmet) {
      const C = o.helmet;
      for (const f of ['right', 'left', 'back', 'top']) p.on('head', f, 0, 0, 8, 8, C, true, 0.04);
      p.on('head', 'front', 0, 0, 8, 1, C, true, 0.04); p.on('head', 'front', 0, 7, 8, 1, C, true, 0.04);
      p.on('head', 'front', 0, 1, 1, 6, C, true, 0.04); p.on('head', 'front', 7, 1, 1, 6, C, true, 0.04);
      p.on('head', 'front', 1, 1, 6, 6, 'rgba(120,200,255,0.55)', true, 0); p.on('head', 'front', 1, 1, 2, 1, 'rgba(255,255,255,0.8)', true, 0);
    }
    if (o.scarf) { p.band('body', 0, 2, o.scarf, true); p.on('body', 'front', 5, 2, 2, 4, o.scarf, true); }
    if (o.jacket) {
      p.on('body', 'front', 0, 0, 3, 12, o.jacket, true); p.on('body', 'front', 5, 0, 3, 12, o.jacket, true);
      for (const f of ['right', 'left', 'back']) p.on('body', f, 0, 0, 8, 12, o.jacket, true);
      for (const a of ['rarm', 'larm']) for (const f of ['right', 'front', 'left', 'back']) p.on(a, f, 0, 0, 4, 9, o.jacket, true);
    }
    if (o.horns) for (const f of ['front', 'right', 'left']) { const a = f === 'front' ? [0, 7] : f === 'right' ? [5] : [2]; a.forEach(x0 => { p.on('head', f, x0, 0, 1, 2, o.horns, true, 0); }); if (f === 'front') { p.on('head', 'top', 0, 5, 2, 3, o.horns, true, 0); p.on('head', 'top', 6, 5, 2, 3, o.horns, true, 0); } }
    if (o.ears) { p.on('head', 'top', 0, 3, 3, 3, o.ears, true); p.on('head', 'top', 5, 3, 3, 3, o.ears, true); p.on('head', 'front', 0, 0, 2, 2, o.ears, true); p.on('head', 'front', 6, 0, 2, 2, o.ears, true); p.on('head', 'right', 3, 0, 3, 2, o.ears, true); p.on('head', 'left', 2, 0, 3, 2, o.ears, true); }
    if (o.eyeRing) { p.on('head', 'front', 0, 3, 3, 3, o.eyeRing, false, 0.03); p.on('head', 'front', 5, 3, 3, 3, o.eyeRing, false, 0.03); p.on('head', 'front', 1, 4, 1, 1, '#ffffff', false, 0); p.on('head', 'front', 6, 4, 1, 1, '#ffffff', false, 0); }
    if (o.bandana) { for (const f of ['right', 'front', 'left', 'back']) p.on('head', f, 0, 0, 8, 2, o.bandana, true); p.on('head', 'top', 0, 0, 8, 8, o.bandana, true); p.on('head', 'back', 3, 2, 2, 4, o.bandana, true); for (let i = 1; i < 8; i += 3) p.on('head', 'front', i, 1, 1, 1, '#ffffff', true, 0); }
    if (o.patch) { p.on('head', 'front', 4, 3, 3, 3, o.patch, true, 0); p.on('head', 'front', 0, 2, 8, 1, o.patch, true, 0); p.on('head', 'left', 0, 2, 8, 1, o.patch, true, 0); }
    if (o.visor) { p.on('head', 'front', 0, 3, 8, 2, '#101820', true, 0); p.on('head', 'front', 1, 3, 6, 1, o.visor, true, 0); p.on('head', 'right', 4, 3, 4, 2, '#101820', true, 0); p.on('head', 'left', 0, 3, 4, 2, '#101820', true, 0); }
    if (o.wrap) for (const part of ['head', 'body', 'rarm', 'larm', 'rleg', 'lleg']) for (let y = 1; y < 12; y += 3) p.band(part, y, 1, o.wrap, false, 0.05); // Bandagen
    if (o.jag) { p.on('head', 'front', 1, 4, 2, 1, o.jag, false, 0); p.on('head', 'front', 5, 4, 2, 1, o.jag, false, 0); p.on('head', 'front', 1, 6, 6, 1, o.jag, false, 0); p.on('head', 'front', 2, 7, 1, 1, o.jag, false, 0); p.on('head', 'front', 5, 7, 1, 1, o.jag, false, 0); for (let i = 1; i < 8; i += 3) for (const f of ['right', 'back', 'left']) p.on('head', f, i, 0, 1, 8, tone(o.skin, -0.2), false, 0.04); } // Kürbisgesicht
    if (o.belly) { p.on('body', 'front', 2, 2, 4, 9, o.belly, false, 0.04); }
    if (o.hat) { p.on('head', 'top', 0, 0, 8, 8, o.hat, true); for (const f of ['right', 'front', 'left', 'back']) { p.on('head', f, 0, 0, 8, 2, o.hat, true); p.on('head', f, 0, 2, 8, 1, o.hatBand || '#ffd23a', true, 0); } }
    if (o.glitch) { // Glitch-Pixel
      for (let i = 0; i < 26; i++) {
        const parts = ['head', 'body', 'rarm', 'larm', 'rleg', 'lleg'], pt = parts[(p.r() * 6) | 0];
        const fs = ['right', 'front', 'left', 'back'], f = fs[(p.r() * 4) | 0];
        p.on(pt, f, (p.r() * 8) | 0, (p.r() * 12) | 0, 1 + ((p.r() * 2) | 0), 1, p.r() < 0.5 ? o.glitch : '#ff2bd6', true, 0);
      }
    }
    return p.c;
  }

  // ---------- Skin normalisieren (64x32 -> 64x64, slim erkennen, dunkle/weiße Varianten) ----------
  function makeSkin(src, opts) {
    opts = opts || {};
    const c = canvas(64, 64), x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
    const k = 64 / sw;
    x.drawImage(src, 0, 0, sw, sh, 0, 0, 64, sh * k);
    if (sh * k <= 32) { // Altes Format: linke Gliedmaßen = rechte
      x.drawImage(c, 0, 16, 16, 16, 16, 48, 16, 16);
      x.drawImage(c, 40, 16, 16, 16, 32, 48, 16, 16);
    }
    let slim = !!opts.slim;
    if (opts.slim === undefined) {
      try { const d = x.getImageData(54, 20, 2, 12).data; slim = true; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) { slim = false; break; } }
      catch (e) { slim = false; }
    }
    const tint = (col, op) => { const t = canvas(64, 64), tx = t.getContext('2d'); tx.drawImage(c, 0, 0); tx.globalCompositeOperation = 'source-atop'; tx.fillStyle = col; tx.globalAlpha = op; tx.fillRect(0, 0, 64, 64); return t; };
    return { img: c, dark: tint('#000', 0.28), white: tint('#fff', 1), slim };
  }

  // ---------- Rendering ----------
  const D2R = Math.PI / 180;
  const YAW_BODY = 52 * D2R, YAW_HEAD = 34 * D2R;

  // Zeichnet einen Block (Front + sichtbare Seite) zentriert bei x=0, von y0 nach unten
  function drawBox(ctx, skin, src, part, overlay, dir, yaw, S, y0, inflate) {
    const p = PARTS[part], slim = skin.slim && (part === 'rarm' || part === 'larm');
    const w = slim ? 3 : p.w;
    const fw = w * Math.cos(yaw) * S, sw = p.d * Math.sin(yaw) * S, tot = fw + sw, h = p.h * S;
    const fr = faceRect(p, 'front', overlay, slim), sr = faceRect(p, dir > 0 ? 'right' : 'left', overlay, slim);
    const k = inflate || 1;
    const ox = -tot / 2 * k, oy = y0 - (h * (k - 1)) / 2;
    const side = src === 'white' ? skin.white : skin.dark, front = src === 'white' ? skin.white : skin.img;
    if (dir > 0) {
      ctx.drawImage(side, sr[0], sr[1], sr[2], sr[3], ox, oy, sw * k, h * k);
      ctx.drawImage(front, fr[0], fr[1], fr[2], fr[3], ox + sw * k, oy, fw * k, h * k);
    } else {
      ctx.drawImage(front, fr[0], fr[1], fr[2], fr[3], ox, oy, fw * k, h * k);
      ctx.drawImage(side, sr[0], sr[1], sr[2], sr[3], ox + fw * k, oy, sw * k, h * k);
    }
  }
  function drawPart(ctx, skin, src, part, dir, yaw, S, y0, layers) {
    drawBox(ctx, skin, src, part, false, dir, yaw, S, y0, 1);
    if (layers) drawBox(ctx, skin, src, part, true, dir, yaw, S, y0, part === 'head' ? 1.125 : 1.08);
  }

  /*
   pose: { lean, head, rarm, larm, rleg, lleg (Radiant, + = nach vorn), bob (px), squash }
   Ursprung = Füße (Mitte), dir = 1 rechts / -1 links
  */
  function drawFigure(ctx, skin, pose, x, y, dir, S, src) {
    src = src || 'normal';
    const nearArm = dir > 0 ? 'rarm' : 'larm', farArm = dir > 0 ? 'larm' : 'rarm';
    const nearLeg = dir > 0 ? 'rleg' : 'lleg', farLeg = dir > 0 ? 'lleg' : 'rleg';
    const ca = Math.cos(YAW_BODY);
    const A = (n) => (pose[n] || 0);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y);
    if (pose.squash) ctx.scale(1 + pose.squash * 0.5, 1 - pose.squash);
    const hipY = -12 * S + (pose.bob || 0);
    const limb = (name, lx, py, ang, isArm) => {
      ctx.save(); ctx.translate(lx, py); ctx.rotate(-ang * dir);
      drawPart(ctx, skin, src, name, dir, YAW_BODY, S, isArm ? -2 * S : 0, true);
      ctx.restore();
    };
    // Beine
    limb(farLeg, dir * 2 * ca * S, hipY, A(farLeg === 'rleg' ? 'rleg' : 'lleg'), false);
    // Oberkörper (mit Neigung um die Hüfte)
    ctx.save(); ctx.translate(0, hipY); ctx.rotate((pose.lean || 0) * dir); ctx.translate(0, -hipY);
    limb(farArm, dir * 6 * ca * S, hipY - 10 * S, A(farArm), true);
    ctx.restore();
    limb(nearLeg, -dir * 2 * ca * S, hipY, A(nearLeg), false);
    ctx.save(); ctx.translate(0, hipY); ctx.rotate((pose.lean || 0) * dir); ctx.translate(0, -hipY);
    ctx.save(); ctx.translate(0, hipY - 12 * S); drawPart(ctx, skin, src, 'body', dir, YAW_BODY, S, 0, true); ctx.restore();
    // Kopf
    ctx.save(); ctx.translate(0, hipY - 12 * S); ctx.rotate((pose.head || 0) * dir);
    drawPart(ctx, skin, src, 'head', dir, YAW_HEAD, S, -8 * S, true);
    if (pose.hat) pose.hat(ctx, S, dir); // Kopfbedeckung aus dem Spind (Ursprung = Hals, Kopf oben bei -8*S)
    ctx.restore();
    limb(nearArm, -dir * 6 * ca * S, hipY - 10 * S, A(nearArm), true);
    ctx.restore();
    ctx.restore();
  }

  // Kopf von vorn (für Menü, HUD)
  function drawHead(ctx, skin, x, y, size) {
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skin.img, 8, 8, 8, 8, x, y, size, size);
    ctx.drawImage(skin.img, 40, 8, 8, 8, x - size / 16, y - size / 16, size * 1.125, size * 1.125);
    ctx.restore();
  }

  // Skin per Spielername laden (nur private Version) (funktioniert, wenn die Seite externe Bilder laden darf)
  function loadImage(url, cors) {
    return new Promise((res, rej) => {
      const im = new Image(); if (cors) im.crossOrigin = 'anonymous';
      const t = setTimeout(() => rej(new Error('timeout')), 8000);
      im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); rej(new Error('load')); };
      im.src = url;
    });
  }
  // Schmale Arme (Alex-Modell) erkennen: beim schmalen Skin ist diese Spalte am rechten Arm durchsichtig
  function isSlim(im) {
    try { if (im.naturalHeight !== 64) return false; const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      return x.getImageData(54, 20, 2, 12).data.filter((v, i) => i % 4 === 3).every(a => a === 0); } catch (e) { return false; }
  }
  async function skinFromName(name) {
    name = encodeURIComponent(name.trim());
    const urls = ['https://mc-heads.net/skin/' + name, 'https://minotar.net/skin/' + name];
    for (const u of urls) {
      for (const cors of [true, false]) {
        try { const im = await loadImage(u, cors); if (im.naturalWidth === 64) return makeSkin(im, { slim: isSlim(im) }); } catch (e) { /* nächster Versuch */ }
      }
    }
    throw new Error('Skin nicht gefunden');
  }
  function skinFromFile(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => loadImage(r.result, false).then(im => {
        if (im.naturalWidth !== 64 || (im.naturalHeight !== 64 && im.naturalHeight !== 32)) rej(new Error('Kein passender Skin (64×64-PNG)'));
        else res(makeSkin(im));
      }, rej);
      r.onerror = rej; r.readAsDataURL(file);
    });
  }

  SF.Skins = { PARTS, paintHuman, makeSkin, drawFigure, drawHead, skinFromName, skinFromFile, isSlim };
})(window.SF);
