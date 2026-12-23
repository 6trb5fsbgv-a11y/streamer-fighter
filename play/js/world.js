// Stream Fighter – Welten (Maps), Kamera, Partikel
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const tone = (c, f) => SF.tone(c, f);

  // ---------- Welten ----------
  // Jede Welt: Hauptinsel (half = halbe Breite), weiche Plattformen [x0, x1, y, Bewegung], Aussehen (Thema).
  const GRASS = { top: '#5fd14a', top2: '#4cb43a', dirt: '#8a5a35', stone: '#7b7f86', moss: '#3f8f3a', mossBase: '#6d7470', ore: ['#ffd65a', '#5ff0ff'] };
  const MAPS = [
    { id: 'sunset', name: 'Sonnenuntergangs-Insel', half: 440, depth: 26, taper: 9,
      plats: [[-330, -140, -150], [140, 330, -150], [-100, 100, -290]],
      T: { sky: ['#120a2e', '#4a1d63', '#d6466a', '#ffae5a'], stars: true, sun: 'retro', clouds: 'pink', far: 'islands', farCol: ['#5b2c6f', '#6e3478', '#552a6a'],
        sea: 'water', seaCol: ['#3a2a7a', '#1d3f7a', '#0b1838'], refl: '255,170,110', ground: GRASS, tuft: 'grass', plat: ['#a8743f', 'grass'], deco: 'palms', fall: 'water' } },
    { id: 'village', name: 'SMP-Dorf', half: 540, depth: 24, taper: 10,
      plats: [[-420, -230, -150], [230, 420, -150], [-110, 110, -280]],
      T: { sky: ['#2f7fd8', '#5aa8ee', '#9fd4ff', '#d9f2ff'], sun: 'day', clouds: 'white', far: 'hills', farCol: ['#3f8f4a', '#4fa556', '#2f7a3c'],
        sea: 'water', seaCol: ['#3d8fd6', '#2a6fb8', '#164a86'], refl: '255,255,220', fx: 'leaves', ground: GRASS, tuft: 'grass', plat: ['#b5834a', 'grass'], deco: 'village', fall: 'water' } },
    { id: 'lava', name: 'Lava-Höhle', half: 400, depth: 22, taper: 9,
      plats: [[-330, -150, -165, { ax: 110, sp: 0.011 }], [150, 330, -165, { ax: -110, sp: 0.011 }], [-90, 90, -300]],
      T: { sky: ['#0d0508', '#2a0b10', '#5a1610', '#a8341a'], sun: 'none', far: 'cave', farCol: ['#2a1012', '#3a1614', '#1e0b0c'],
        sea: 'lava', seaCol: ['#ffb02e', '#ff5a1a', '#8a1a0a'], fx: 'embers',
        ground: { top: '#4a2a2a', top2: '#ff7a1a', dirt: '#3a2226', stone: '#2c262e', moss: '#5a1e1e', mossBase: '#2c262e', ore: ['#ff8a1a', '#ffd23a'] },
        tuft: 'ember', plat: ['#3a3034', 'basalt'], deco: 'lava', fall: 'lava' } },
    { id: 'ice', name: 'Eisberg', half: 470, depth: 24, taper: 9,
      plats: [[-320, -130, -140], [130, 320, -140], [-90, 90, -275]],
      T: { sky: ['#050a1e', '#0d1a3a', '#1c3360', '#33507e'], stars: true, aurora: true, sun: 'moon', far: 'bergs', farCol: ['#9cc8e8', '#cfe6f6', '#7fb0d8'],
        sea: 'water', seaCol: ['#1a3a66', '#0f2a50', '#061630'], refl: '210,230,255', fx: 'snow',
        ground: { top: '#f4f8ff', top2: '#d8ecff', dirt: '#a8d0ec', stone: '#7a8aa0', moss: '#bfe4ff', mossBase: '#8ab6d6', ore: ['#5ff0ff', '#ffffff'] },
        tuft: 'snow', plat: ['#9ccaf0', 'snow'], deco: 'ice', fall: null } },
    { id: 'desert', name: 'Wüstentempel', half: 500, depth: 22, taper: 11,
      plats: [[-210, 210, -170], [-400, -270, -305], [270, 400, -305]],
      T: { sky: ['#ff9a3a', '#ffc46a', '#ffe3a0', '#fff3cf'], sun: 'day', sunCol: '#fff7c0', far: 'pyramids', farCol: ['#e0a85a', '#d0964a', '#c08640'],
        sea: 'sand', seaCol: ['#f0c878', '#e0b060', '#c8964a'], fx: 'sand',
        ground: { top: '#f2d488', top2: '#e8c472', dirt: '#d9b066', stone: '#c49a52', moss: '#b88a48', mossBase: '#c49a52', ore: ['#ffe27a', '#5fd0c0'] },
        tuft: 'sand', plat: ['#d8b468', 'sand'], deco: 'desert', fall: null, pattern: 'layers' } },
    { id: 'sky', name: 'Wolkenreich', half: 330, depth: 12, taper: 22,
      plats: [[-500, -350, -110, { ay: 85, sp: 0.014 }], [350, 500, -110, { ay: -85, sp: 0.014 }], [-100, 100, -260], [-260, -150, -390], [150, 260, -390]],
      T: { sky: ['#6aa8ff', '#9cc4ff', '#ffd0e8', '#fff0f6'], sun: 'day', sunCol: '#fffbe0', clouds: 'white', far: 'castles', farCol: ['#ffffff', '#f2e6ff', '#e6d8ff'],
        sea: 'clouds', seaCol: ['#ffffff', '#f4ecff', '#d8ccf4'], fx: 'sparkle', ground: Object.assign({}, GRASS, { top: '#8ff07a', top2: '#6ad85a', stone: '#c8c4dc', mossBase: '#c8c4dc' }),
        tuft: 'grass', plat: ['#ffffff', 'cloud'], deco: 'sky', fall: null } },
    { id: 'spawn', name: 'Server-Spawn', half: 480, depth: 20, taper: 10,
      plats: [[-380, -200, -150], [200, 380, -150], [-95, 95, -285]],
      T: { sky: ['#0e0724', '#2a1452', '#5a2a86', '#8a4ab0'], stars: true, sun: 'moon', far: 'towers', farCol: ['#2a1a4a', '#3a2460', '#221438'],
        sea: 'void', seaCol: ['#2a1452', '#160a30', '#08041a'], fx: 'sparkle',
        ground: { top: '#9a9aa6', top2: '#7e7e8c', dirt: '#86868f', stone: '#6e6e7a', moss: '#5a7a4a', mossBase: '#6e6e7a', ore: ['#b07aff', '#5ff0ff'] },
        tuft: null, plat: ['#8a8a96', 'stone'], deco: 'spawn', fall: null, pattern: 'bricks' } },
    // Neue Inseln (Dez. 2026) – selbst gezeichnet, mit Leuchten und Teilchen
    { id: 'neoncity', name: 'Neon-Spawnstadt', half: 500, depth: 20, taper: 10,
      plats: [[-390, -210, -150], [210, 390, -150], [-95, 95, -290]],
      T: { sky: ['#05031a', '#140a3a', '#3a1260', '#7a2a8a'], stars: true, sun: 'moon', far: 'city', farCol: ['#120a2e', '#1c1040', '#0c0620'],
        sea: 'water', seaCol: ['#2a1660', '#140c3a', '#060418'], refl: '255,90,220', fx: 'fireflies', glow: ['#ff4ad8', '#3ad8ff', '#ffd84a'],
        ground: { top: '#6a6a80', top2: '#ff4ad8', dirt: '#4a4a5c', stone: '#3a3a4a', moss: '#2a6a8a', mossBase: '#3a3a4a', ore: ['#3ad8ff', '#ff4ad8'] },
        tuft: null, plat: ['#5a5a70', 'stone'], deco: 'spawn', fall: null, pattern: 'bricks' } },
    { id: 'donut', name: 'Donut-Insel', half: 460, depth: 18, taper: 8,
      plats: [[-360, -170, -160, { ay: 40, sp: 0.012 }], [170, 360, -160, { ay: -40, sp: 0.012 }], [-90, 90, -300]],
      T: { sky: ['#1a2a6a', '#4a5ab0', '#ff9ac8', '#ffd8a8'], sun: 'retro', clouds: 'pink', far: 'donut', farCol: ['#ff9ac8', '#c8743a', '#ffd84a'],
        sea: 'clouds', seaCol: ['#ffd8ec', '#f4c0e0', '#c89ad8'], fx: 'sprinkles', donuts: true, glow: ['#ff9ac8', '#ffd84a'],
        ground: { top: '#ff9ac8', top2: '#ffd84a', dirt: '#c8743a', stone: '#a85a2a', moss: '#ff6ab0', mossBase: '#a85a2a', ore: ['#5ff0ff', '#ffffff'] },
        tuft: null, plat: ['#ff9ac8', 'cloud'], deco: 'sky', fall: null } },
    { id: 'fortress', name: 'Glutfestung', half: 430, depth: 22, taper: 9,
      plats: [[-340, -150, -160], [150, 340, -160], [-90, 90, -300, { ax: 120, sp: 0.01 }]],
      T: { sky: ['#14040a', '#3a0a10', '#7a1a12', '#d04a1a'], sun: 'none', far: 'fortress', farCol: ['#2a0a10', '#3a1018', '#1a060a'],
        sea: 'lava', seaCol: ['#ffd23a', '#ff6a1a', '#8a1a0a'], fx: 'embers', glow: ['#ff6a1a', '#ffb02e'],
        ground: { top: '#5a1e24', top2: '#a8341a', dirt: '#3a1418', stone: '#2a1016', moss: '#7a2a1a', mossBase: '#2a1016', ore: ['#ffd23a', '#ff6a1a'] },
        tuft: 'ember', plat: ['#4a1a20', 'basalt'], deco: 'lava', fall: 'lava', pattern: 'bricks' } },
    { id: 'starvoid', name: 'Sternenleere', half: 420, depth: 16, taper: 12,
      plats: [[-330, -160, -150], [160, 330, -150], [-260, -120, -300, { ay: 60, sp: 0.01 }], [120, 260, -300, { ay: -60, sp: 0.01 }]],
      T: { sky: ['#000004', '#080418', '#140a30', '#2a1450'], stars: true, sun: 'none', far: 'pillars', farCol: ['#140a26', '#1e1036', '#0c0618'],
        sea: 'void', seaCol: ['#1a0c36', '#0c061e', '#02010a'], fx: 'sparkle', glow: ['#c07cff', '#5ff0ff'],
        ground: { top: '#e8e4b0', top2: '#d4cf98', dirt: '#cfc890', stone: '#b8b07a', moss: '#a07ad8', mossBase: '#b8b07a', ore: ['#c07cff', '#5ff0ff'] },
        tuft: null, plat: ['#d8d2a0', 'stone'], deco: 'spawn', fall: null } },
    { id: 'blossom', name: 'Kirschblütendorf', half: 520, depth: 22, taper: 10,
      plats: [[-400, -220, -150], [220, 400, -150], [-100, 100, -280]],
      T: { sky: ['#3a5ab8', '#8ab0f0', '#ffc8e0', '#fff0f4'], sun: 'day', sunCol: '#fff4f0', clouds: 'pink', far: 'blossom', farCol: ['#ffb0d0', '#ff8ac0', '#6aa85a'],
        sea: 'water', seaCol: ['#8ac8f0', '#5aa0d8', '#2a6aa8'], refl: '255,220,240', fx: 'petals', glow: ['#ffb0d0'],
        ground: Object.assign({}, GRASS, { top: '#7ad86a', moss: '#ff9ac8' }), tuft: 'grass', plat: ['#c8946a', 'grass'], deco: 'village', fall: 'water' } },
    { id: 'wintercastle', name: 'Winterburg', half: 480, depth: 24, taper: 9,
      plats: [[-370, -190, -150], [190, 370, -150], [-95, 95, -290]],
      T: { sky: ['#040a20', '#0c1a40', '#1a3266', '#3a5a90'], stars: true, aurora: true, sun: 'moon', far: 'castle', farCol: ['#1a2a4a', '#24385e', '#101c36'],
        sea: 'water', seaCol: ['#1a3a66', '#0f2a50', '#061630'], refl: '255,220,150', fx: 'snow', glow: ['#ffd27a', '#9ad8ff'],
        ground: { top: '#f4f8ff', top2: '#d8ecff', dirt: '#8aa0b8', stone: '#6a7a90', moss: '#bfe4ff', mossBase: '#6a7a90', ore: ['#5ff0ff', '#ffd27a'] },
        tuft: 'snow', plat: ['#9ccaf0', 'snow'], deco: 'ice', fall: null, pattern: 'bricks' } },
    // Vier neue Inseln (Version 1.9)
    { id: 'jungle', name: 'Dschungel-Tempel', half: 490, depth: 24, taper: 9,
      plats: [[-390, -200, -160], [200, 390, -160], [-120, 120, -300], [-60, 60, -440]],
      T: { sky: ['#0f3a3a', '#1f6a52', '#6ab86a', '#e8f0a0'], sun: 'day', sunCol: '#fffbd0', far: 'jungle', farCol: ['#1a5a3a', '#257a48', '#0f4030'],
        sea: 'water', seaCol: ['#3aa08a', '#1f7068', '#0c3a40'], refl: '240,255,190', fx: 'leaves', glow: ['#c8ff7a'],
        ground: { top: '#4fb83a', top2: '#3a9a2c', dirt: '#6a4a2c', stone: '#6e7a62', moss: '#3f9a3a', mossBase: '#5e6e54', ore: ['#ffd65a', '#5ff0b0'] },
        tuft: 'grass', plat: ['#7a8468', 'grass'], deco: 'jungle', fall: 'water', pattern: 'bricks' } },
    { id: 'pirate', name: 'Piratenbucht', half: 520, depth: 20, taper: 11,
      plats: [[-420, -250, -170], [250, 420, -170], [-110, 110, -260, { ay: 50, sp: 0.012 }]],
      T: { sky: ['#1a2a5a', '#3a5a9a', '#ff9a6a', '#ffd89a'], sun: 'retro', clouds: 'pink', far: 'ships', farCol: ['#2a2244', '#3a2e58', '#1c1834'],
        sea: 'water', seaCol: ['#2a6a9a', '#184a78', '#0a2344'], refl: '255,200,120', glow: ['#ffb05a'],
        ground: { top: '#f0d490', top2: '#e0c078', dirt: '#c8a060', stone: '#7a6a5a', moss: '#5a8a5a', mossBase: '#6e6252', ore: ['#ffd23a', '#ff5a5a'] },
        tuft: 'sand', plat: ['#8a5a30', 'wood'], deco: 'pirate', fall: null, pattern: 'layers' } },
    { id: 'moon', name: 'Mondbasis', half: 450, depth: 18, taper: 9,
      plats: [[-350, -170, -155, { ay: 45, sp: 0.013 }], [170, 350, -155, { ay: -45, sp: 0.013 }], [-90, 90, -310]],
      T: { sky: ['#000008', '#04061a', '#0a1030', '#1a2450'], stars: true, sun: 'none', far: 'moon', farCol: ['#4a5068', '#6a7088', '#343a50'],
        sea: 'void', seaCol: ['#1a2450', '#0a1030', '#02030e'], fx: 'sparkle', glow: ['#5ad8ff', '#8a7aff'],
        ground: { top: '#d8dce8', top2: '#b8bccc', dirt: '#9a9eb0', stone: '#747a90', moss: '#5a6078', mossBase: '#747a90', ore: ['#5ad8ff', '#ffd23a'] },
        tuft: null, plat: ['#8a92aa', 'stone'], deco: 'moon', fall: null } },
    { id: 'mushroom', name: 'Leuchtpilz-Wald', half: 470, depth: 22, taper: 9,
      plats: [[-380, -210, -145], [210, 380, -145], [-190, -60, -285], [60, 190, -285]],
      T: { sky: ['#0a0620', '#1c1048', '#3a2278', '#5a4aa8'], stars: true, sun: 'moon', far: 'mushroom', farCol: ['#2a1a5a', '#3a2478', '#1a1040'],
        sea: 'water', seaCol: ['#3a2a8a', '#1e1a5a', '#0a0a2a'], refl: '120,255,230', fx: 'fireflies', glow: ['#5affd8', '#ff6ad8', '#8a7aff'],
        ground: { top: '#4a8a9a', top2: '#3a6a8a', dirt: '#4a3a68', stone: '#3a3458', moss: '#3ac8b0', mossBase: '#3a3458', ore: ['#5affd8', '#ff6ad8'] },
        tuft: 'glow', plat: ['#c84a9a', 'cap'], deco: 'mushroom', fall: 'glow' } }
  ];

  // ---------- Stage-Geometrie (Weltkoordinaten, y nach unten) ----------
  const Stage = {
    map: null, main: null, body: null, plats: [], ledges: [], blast: { x0: -1250, x1: 1250, y0: -980, y1: 720 }, spawns: [],
    island: null, platImg: null, bgFar: null, clouds: [], stars: []
  };
  const cache = {};

  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  // Blocktextur (4x4 Texel)
  function block(x, X, Y, B, base, r, kind, T) {
    const t = B / 4, Gd = T.ground;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      let c = tone(base, (r() - 0.5) * 0.22);
      if (kind === 'top' && j === 0) c = tone(Gd.top, (r() - 0.5) * 0.2);
      if (kind === 'top' && j === 1 && r() < 0.45) c = tone(Gd.top2, (r() - 0.5) * 0.2);
      if (kind === 'ore' && r() < 0.28) c = Gd.ore[r() < 0.5 ? 0 : 1];
      if (kind === 'moss' && r() < 0.4) c = tone(Gd.moss, (r() - 0.5) * 0.2);
      x.fillStyle = c; x.fillRect(X + i * t, Y + j * t, t + 0.5, t + 0.5);
    }
    if (T.pattern === 'bricks' && kind !== 'top') { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(X, Y + B / 2 - 1, B, 2); x.fillRect(X + ((Y / B) % 2 ? B / 2 : 0), Y, 2, B / 2); x.fillRect(X + ((Y / B) % 2 ? 0 : B / 2), Y + B / 2, 2, B / 2); }
    if (T.pattern === 'layers' && kind !== 'top') { x.fillStyle = 'rgba(120,70,20,0.18)'; x.fillRect(X, Y + B * 0.3, B, 2); x.fillRect(X, Y + B * 0.75, B, 2); }
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(X, Y + B - 2, B, 2); x.fillRect(X + B - 2, Y, 2, B);
  }

  function buildIsland(m) {
    const T = m.T, Gd = T.ground, B = 20, half = m.half, W = half * 2 + 200, H = m.depth * B + 120, ox = half + 100, oy = 60;
    const c = cv(W, H), x = c.getContext('2d'), r = rnd(4242 + half);
    for (let row = 0; row < m.depth; row++) {
      const hw = row < 3 ? half : half - Math.pow(row - 2, 1.62) * m.taper - (r() * 18);
      if (hw < 30) break;
      for (let X = -half; X < half; X += B) {
        if (X + B / 2 < -hw || X + B / 2 > hw) continue;
        const kind = row === 0 ? 'top' : row < 3 ? 'dirt' : (r() < 0.06 ? 'ore' : (r() < 0.12 ? 'moss' : 'stone'));
        const base = kind === 'top' || kind === 'dirt' ? Gd.dirt : kind === 'moss' ? Gd.mossBase : Gd.stone;
        block(x, ox + X, oy + row * B, B, row > 14 ? tone(base, -0.2) : base, r, kind, T);
      }
    }
    const g = x.createLinearGradient(0, oy + 60, 0, oy + H);
    g.addColorStop(0, 'rgba(20,10,40,0)'); g.addColorStop(1, 'rgba(20,10,40,0.55)');
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, oy + 60, W, H); x.globalCompositeOperation = 'source-over';
    // Oberkante: Gras, Schnee, Sand oder Glut
    for (let X = -half + 4; X < half - 4; X += 6) {
      if (T.tuft === 'grass') {
        if (r() < 0.5) { x.fillStyle = tone('#6fe058', (r() - 0.5) * 0.3); x.fillRect(ox + X, oy - 4 - ((r() * 5) | 0), 3, 8); }
        if (r() < 0.05) { const col = ['#ff5f8a', '#ffe14a', '#ffffff', '#8a7aff'][(r() * 4) | 0]; x.fillStyle = '#3c9a32'; x.fillRect(ox + X + 1, oy - 10, 2, 10); x.fillStyle = col; x.fillRect(ox + X - 1, oy - 14, 6, 5); }
      } else if (T.tuft === 'snow') { if (r() < 0.35) { x.fillStyle = '#ffffff'; x.fillRect(ox + X, oy - 3 - ((r() * 3) | 0), 8, 5); } }
      else if (T.tuft === 'sand') { if (r() < 0.04) { x.fillStyle = '#8a6a3a'; x.fillRect(ox + X, oy - 9, 2, 9); x.fillRect(ox + X - 3, oy - 7, 8, 2); } }
      else if (T.tuft === 'glow') { if (r() < 0.4) { x.fillStyle = tone('#5ab8b0', (r() - 0.5) * 0.4); x.fillRect(ox + X, oy - 4 - ((r() * 6) | 0), 3, 9); } if (r() < 0.06) { x.fillStyle = r() < 0.5 ? '#5affd8' : '#ff6ad8'; x.fillRect(ox + X - 1, oy - 12, 7, 4); x.fillStyle = '#e8e0ff'; x.fillRect(ox + X + 1, oy - 8, 3, 8); } }
      else if (T.tuft === 'ember') { if (r() < 0.12) { x.fillStyle = r() < 0.5 ? '#ff8a1a' : '#ffd23a'; x.fillRect(ox + X, oy + 2 + ((r() * 10) | 0), 4, 3); } }
    }
    return { c, ox, oy };
  }

  function buildPlat(T) {
    const p = cv(480, 40), px = p.getContext('2d'), r = rnd(77), [base, kind] = T.plat;
    if (kind === 'cloud') {
      for (let X = 0; X < 480; X += 10) { px.fillStyle = X % 20 ? '#ffffff' : '#f4eeff'; px.fillRect(X, 4 + ((r() * 4) | 0), 12, 22); }
      px.fillStyle = 'rgba(160,140,220,0.35)'; px.fillRect(0, 22, 480, 6); return p;
    }
    if (kind === 'wood') { // Schiffsplanken
      for (let X = 0; X < 480; X += 40) { px.fillStyle = tone(base, (r() - 0.5) * 0.25); px.fillRect(X, 0, 40, 20); px.fillStyle = 'rgba(0,0,0,0.35)'; px.fillRect(X + 38, 0, 2, 20); px.fillStyle = '#d8b060'; px.fillRect(X + 4, 8, 3, 3); px.fillRect(X + 32, 8, 3, 3); }
      px.fillStyle = 'rgba(255,255,255,0.18)'; px.fillRect(0, 0, 480, 3); px.fillStyle = 'rgba(0,0,0,0.35)'; px.fillRect(0, 20, 480, 5); return p;
    }
    if (kind === 'cap') { // Pilzhut
      px.fillStyle = base; px.fillRect(0, 0, 480, 18); px.fillStyle = tone(base, 0.25); px.fillRect(0, 0, 480, 5); px.fillStyle = '#ffe0f4'; for (let X = 8; X < 480; X += 34) px.fillRect(X + ((r() * 8) | 0), 5, 12, 7);
      px.fillStyle = '#e8d8ff'; px.fillRect(0, 18, 480, 6); px.fillStyle = 'rgba(90,255,216,0.4)'; px.fillRect(0, 24, 480, 4); return p;
    }
    const T2 = Object.assign({}, T, { ground: Object.assign({}, T.ground, kind === 'stone' || kind === 'basalt' ? { top: base, top2: tone(base, -0.1) } : {}) });
    for (let X = 0; X < 480; X += 20) block(px, X, 0, 20, base, r, 'top', T2);
    if (kind === 'basalt') for (let X = 0; X < 480; X += 20) { px.fillStyle = r() < 0.5 ? '#ff7a1a' : '#ffb02e'; px.fillRect(X + 4 + r() * 10, 14 + r() * 4, 4, 2); }
    if (kind === 'grass' || kind === 'snow' || kind === 'sand') for (let X = 0; X < 480; X += 20) { px.fillStyle = 'rgba(0,0,0,0.25)'; px.fillRect(X + 4, 20, 12, 6); px.fillStyle = tone(base, -0.35); px.fillRect(X + 6, 20, 8, 12); }
    else { px.fillStyle = 'rgba(0,0,0,0.3)'; px.fillRect(0, 20, 480, 4); }
    return p;
  }

  // Ferne Silhouetten (2400 x 300)
  function buildFar(T) {
    const c = cv(2400, 300), x = c.getContext('2d'), r = rnd(99), col = T.farCol;
    const hump = (cx, w, h, k) => { for (let i = 0; i < w; i += 12) { const d = Math.abs(i - w / 2) / (w / 2); const hh = h * (1 - d * d) + r() * 8; x.fillStyle = k; x.fillRect(cx + i, 300 - hh, 12, hh); } };
    if (T.far === 'islands') {
      hump(80, 420, 150, col[0]); hump(700, 260, 90, col[1]); hump(1100, 520, 190, col[2]); hump(1800, 360, 120, col[1]); hump(2150, 220, 70, col[0]);
      for (const px of [260, 1330, 1960]) { x.fillStyle = '#44205a'; x.fillRect(px, 120, 8, 90); for (let k = -3; k <= 3; k++) x.fillRect(px + k * 14 - 8, 116 + Math.abs(k) * 6, 22, 8); }
    } else if (T.far === 'hills') {
      for (let i = 0; i < 2400; i += 12) { const h = 110 + Math.sin(i * 0.004) * 50 + Math.sin(i * 0.011) * 22; x.fillStyle = col[1]; x.fillRect(i, 300 - h, 12, h); }
      for (let i = 0; i < 2400; i += 12) { const h = 60 + Math.sin(i * 0.006 + 2) * 30; x.fillStyle = col[2]; x.fillRect(i, 300 - h, 12, h); }
      for (const hx of [300, 820, 1460, 2000]) { // Häuser in der Ferne
        const by = 300 - (110 + Math.sin(hx * 0.004) * 50 + Math.sin(hx * 0.011) * 22);
        x.fillStyle = '#c8a070'; x.fillRect(hx, by - 34, 44, 34); x.fillStyle = '#8a4a2a'; for (let k = 0; k < 4; k++) x.fillRect(hx - 4 + k * 6, by - 46 + k * 4, 52 - k * 12, 4); x.fillStyle = '#5a3a2a'; x.fillRect(hx + 16, by - 18, 10, 18);
      }
      for (let k = 0; k < 18; k++) { const tx = r() * 2400, ty = 300 - 70 - r() * 60; x.fillStyle = '#2e6e34'; x.fillRect(tx - 14, ty - 26, 28, 26); x.fillStyle = '#5a3a20'; x.fillRect(tx - 3, ty, 6, 14); }
    } else if (T.far === 'cave') {
      for (let k = 0; k < 40; k++) { const sx = r() * 2400, w = 30 + r() * 80, h = 60 + r() * 200; x.fillStyle = col[(k % 3)]; for (let s = 0; s < h; s += 10) x.fillRect(sx + (s / h) * w * 0.5, 300 - s, w * (1 - s / h), 10); }
      for (let k = 0; k < 12; k++) { x.fillStyle = 'rgba(255,120,40,0.5)'; x.fillRect(r() * 2400, 220 + r() * 70, 4, 4); }
    } else if (T.far === 'bergs') {
      for (let k = 0; k < 9; k++) { const bx = k * 270 + r() * 80, w = 120 + r() * 160, h = 60 + r() * 140; for (let s = 0; s < h; s += 10) { x.fillStyle = s > h * 0.7 ? '#ffffff' : col[k % 3]; const ww = w * (1 - s / h * 0.8); x.fillRect(bx + (w - ww) / 2, 300 - s, ww, 10); } }
    } else if (T.far === 'pyramids') {
      for (const [px, w, k] of [[200, 520, 0], [900, 760, 1], [1700, 440, 2]]) for (let s = 0; s < w / 2; s += 14) { x.fillStyle = s % 28 ? col[k] : tone(col[k], -0.08); x.fillRect(px + s, 300 - s * 0.9, w - s * 2, 14); }
      for (let i = 0; i < 2400; i += 12) { const h = 30 + Math.sin(i * 0.007) * 16; x.fillStyle = '#e8b866'; x.fillRect(i, 300 - h, 12, h); }
    } else if (T.far === 'castles') {
      for (let k = 0; k < 7; k++) { const bx = 80 + k * 340, h = 100 + r() * 120; x.fillStyle = col[k % 3]; x.fillRect(bx, 300 - h, 60, h); x.fillRect(bx + 70, 300 - h * 0.7, 46, h * 0.7); for (let z = 0; z < 4; z++) x.fillRect(bx + z * 16, 300 - h - 10, 10, 10); x.fillStyle = '#ffd0e8'; x.fillRect(bx + 22, 300 - h + 24, 14, 18); hump(bx - 60, 260, 40, '#ffffff'); }
    } else if (T.far === 'towers') {
      for (let k = 0; k < 10; k++) { const bx = 40 + k * 240 + r() * 60, h = 120 + r() * 160, w = 50 + r() * 40; x.fillStyle = col[k % 3]; x.fillRect(bx, 300 - h, w, h); for (let z = 0; z < w; z += 16) x.fillRect(bx + z, 300 - h - 12, 10, 12); for (let wy = 300 - h + 20; wy < 280; wy += 34) { x.fillStyle = r() < 0.6 ? '#ffcc66' : '#b07aff'; x.fillRect(bx + w / 2 - 4, wy, 8, 12); x.fillStyle = col[k % 3]; } }
    }
    else if (T.far === 'city') { // Stadt bei Nacht mit leuchtenden Fenstern
      for (let k = 0; k < 26; k++) { const bx = k * 92 + r() * 30, w = 50 + r() * 50, h = 90 + r() * 190; x.fillStyle = col[k % 3]; x.fillRect(bx, 300 - h, w, h);
        for (let wy = 300 - h + 10; wy < 290; wy += 14) for (let wx = bx + 6; wx < bx + w - 8; wx += 12) if (r() < 0.45) { x.fillStyle = T.glow[(r() * T.glow.length) | 0]; x.globalAlpha = 0.55 + r() * 0.45; x.fillRect(wx, wy, 6, 7); x.globalAlpha = 1; }
        if (r() < 0.35) { x.fillStyle = T.glow[k % T.glow.length]; x.fillRect(bx + w / 2 - 2, 300 - h - 30, 4, 30); x.fillRect(bx + w / 2 - 5, 300 - h - 34, 10, 6); } }
    } else if (T.far === 'donut') { // schwebende Donut-Insel
      const ring = (cx, cy, R, rr, c1, c2) => { for (let a = 0; a < 6.283; a += 0.05) { const px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R * 0.38; x.fillStyle = py < cy ? c1 : c2; x.fillRect(px - rr, py - rr * 0.6, rr * 2, rr * 1.2); } };
      ring(1200, 170, 380, 46, col[1], tone(col[1], -0.2)); ring(1200, 150, 380, 30, col[0], col[0]);
      for (let a = 0; a < 6.283; a += 0.31) { x.fillStyle = ['#ffffff', '#5ff0ff', '#ffd84a', '#8aff8a'][(a * 10 | 0) % 4]; x.fillRect(1200 + Math.cos(a) * 380 - 3, 150 + Math.sin(a) * 145 - 14, 6, 3); }
      for (const [cx, R] of [[300, 120], [2050, 150]]) { ring(cx, 230, R, 20, col[0], tone(col[1], -0.25)); }
    } else if (T.far === 'fortress') { // Festung aus dunklen Ziegeln mit Glutfenstern
      for (let k = 0; k < 8; k++) { const bx = 60 + k * 300 + r() * 40, h = 140 + r() * 120, w = 140 + r() * 80; x.fillStyle = col[k % 3]; x.fillRect(bx, 300 - h, w, h);
        for (let z = 0; z < w; z += 20) x.fillRect(bx + z, 300 - h - 14, 12, 14);
        x.fillStyle = '#ff7a1a'; for (let wy = 300 - h + 24; wy < 280; wy += 40) for (let wx = bx + 16; wx < bx + w - 20; wx += 36) x.fillRect(wx, wy, 10, 16);
        x.fillStyle = col[(k + 1) % 3]; x.fillRect(bx + w, 300 - h * 0.5, 120, 14); for (let z = 0; z < 120; z += 30) x.fillRect(bx + w + z, 300 - h * 0.5, 10, h * 0.5); }
    } else if (T.far === 'pillars') { // dunkle Säulen mit leuchtenden Spitzen
      for (let k = 0; k < 14; k++) { const bx = 40 + k * 170 + r() * 60, h = 80 + r() * 200, w = 30 + r() * 30; x.fillStyle = col[k % 3]; x.fillRect(bx, 300 - h, w, h);
        x.fillStyle = T.glow[k % 2]; x.fillRect(bx + w / 2 - 6, 300 - h - 14, 12, 12); x.globalAlpha = 0.25; x.fillRect(bx + w / 2 - 16, 300 - h - 24, 32, 32); x.globalAlpha = 1; }
      x.fillStyle = '#d8d2a0'; for (let i = 0; i < 2400; i += 12) { const hh = 16 + Math.sin(i * 0.01) * 8; x.fillRect(i, 300 - hh, 12, hh); }
    } else if (T.far === 'blossom') { // Hügel mit Kirschbäumen und Pagoden
      for (let i = 0; i < 2400; i += 12) { const hh = 90 + Math.sin(i * 0.005) * 40 + Math.sin(i * 0.013) * 16; x.fillStyle = col[2]; x.fillRect(i, 300 - hh, 12, hh); }
      for (let k = 0; k < 22; k++) { const tx = r() * 2400, ty = 300 - 80 - r() * 50, s = 18 + r() * 14; x.fillStyle = '#5a3a2a'; x.fillRect(tx - 3, ty, 6, 30); for (let q = 0; q < 6; q++) { x.fillStyle = col[q % 2]; x.fillRect(tx - s + r() * s, ty - s + r() * s * 0.8, s, s * 0.7); } }
      for (const px of [500, 1500]) { const by = 300 - 120; for (let q = 0; q < 4; q++) { x.fillStyle = '#c8343a'; x.fillRect(px + q * 6, by - q * 34, 80 - q * 12, 24); x.fillStyle = '#2a1a2a'; x.fillRect(px - 12 + q * 6, by - q * 34 - 6, 104 - q * 12, 8); } }
    } else if (T.far === 'castle') { // Burg im Schnee mit warmen Fenstern
      const cx = 1100; x.fillStyle = col[0]; x.fillRect(cx, 120, 300, 180);
      for (const [tx, h] of [[cx - 60, 230], [cx + 120, 260], [cx + 300, 220]]) { x.fillStyle = col[1]; x.fillRect(tx, 300 - h, 70, h); for (let z = 0; z < 70; z += 18) x.fillRect(tx + z, 300 - h - 12, 10, 12); x.fillStyle = '#ffffff'; x.fillRect(tx, 300 - h - 12, 70, 4); x.fillStyle = '#ffd27a'; x.fillRect(tx + 28, 300 - h + 30, 12, 18); }
      x.fillStyle = '#ffd27a'; for (let wx = cx + 20; wx < cx + 290; wx += 40) x.fillRect(wx, 170, 10, 16);
      for (let k = 0; k < 9; k++) { const bx = k * 270 + r() * 80, w = 120 + r() * 160, h = 50 + r() * 100; for (let s2 = 0; s2 < h; s2 += 10) { x.fillStyle = s2 > h * 0.6 ? '#ffffff' : col[2]; const ww = w * (1 - s2 / h * 0.8); x.fillRect(bx + (w - ww) / 2, 300 - s2, ww, 10); } }
    }
    else if (T.far === 'jungle') { // Urwald mit Stufentempeln
      for (let i = 0; i < 2400; i += 12) { const hh = 110 + Math.sin(i * 0.006) * 40 + Math.sin(i * 0.02) * 14; x.fillStyle = col[1]; x.fillRect(i, 300 - hh, 12, hh); }
      for (const [tx, w] of [[420, 360], [1500, 460]]) { for (let q = 0; q < 6; q++) { const ww = w - q * (w / 7); x.fillStyle = q % 2 ? '#8a9070' : '#7a8062'; x.fillRect(tx + (w - ww) / 2, 300 - 60 - q * 30, ww, 32); x.fillStyle = 'rgba(40,90,40,0.6)'; for (let z = 0; z < ww; z += 26) if (r() < 0.5) x.fillRect(tx + (w - ww) / 2 + z, 300 - 60 - q * 30, 10, 14 + r() * 14); } x.fillStyle = '#20281c'; x.fillRect(tx + w / 2 - 14, 300 - 212, 28, 34); x.fillStyle = '#ffd65a'; x.fillRect(tx + w / 2 - 4, 300 - 200, 8, 8); }
      for (let k = 0; k < 34; k++) { const tx = r() * 2400, h = 90 + r() * 90; x.fillStyle = '#3a2a1c'; x.fillRect(tx, 300 - h, 8, h); x.fillStyle = col[(k % 2) * 2]; for (let q = 0; q < 5; q++) x.fillRect(tx - 34 + r() * 40, 300 - h - 20 + r() * 24, 40, 18); }
    } else if (T.far === 'ships') { // Segelschiffe und Klippen
      hump(0, 380, 170, col[0]); hump(1150, 300, 120, col[1]); hump(2050, 350, 190, col[2]);
      for (const [sx2, k] of [[560, 1.2], [1600, 1.5]]) {
        const b = 292; x.fillStyle = '#2a1a1a'; for (let q = 0; q < 5; q++) x.fillRect(sx2 - 120 * k + q * 8 * k, b - 40 * k + q * 8 * k, 240 * k - q * 16 * k, 9 * k);
        x.fillStyle = '#ffcc6a'; for (let q = -3; q <= 3; q++) x.fillRect(sx2 + q * 26 * k, b - 26 * k, 7 * k, 7 * k);
        for (const mx of [-60, 10, 70]) { x.fillStyle = '#3a241c'; x.fillRect(sx2 + mx * k, b - 170 * k, 6 * k, 132 * k); x.fillStyle = mx === 10 ? '#d8d0c4' : '#b8b0a8'; x.fillRect(sx2 + (mx - 24) * k, b - 154 * k, 54 * k, 40 * k); x.fillRect(sx2 + (mx - 30) * k, b - 106 * k, 66 * k, 46 * k); }
        x.fillStyle = '#14101c'; x.fillRect(sx2 + 16 * k, b - 186 * k, 34 * k, 20 * k); x.fillStyle = '#ffffff'; x.fillRect(sx2 + 27 * k, b - 181 * k, 12 * k, 8 * k);
      }
    } else if (T.far === 'moon') { // Krater, Kuppeln und die Erde am Himmel
      for (let a = -120; a < 120; a += 6) for (let b = -120; b < 120; b += 6) if (a * a + b * b < 13200) { const land = Math.sin(a * 0.05 + 2) + Math.sin(b * 0.07) + Math.sin((a + b) * 0.04) > 0.5, dark = a > 40 ? -0.35 : 0; x.fillStyle = tone(land ? '#4fae5a' : '#2f7fd8', dark); x.fillRect(1820 + a, 124 + b, 6, 6); }
      for (let i = 0; i < 2400; i += 12) { const hh = 56 + Math.sin(i * 0.008) * 22 + Math.sin(i * 0.03) * 7; x.fillStyle = col[1]; x.fillRect(i, 300 - hh, 12, hh); x.fillStyle = col[0]; x.fillRect(i, 300 - hh * 0.6, 12, hh * 0.6); }
      for (let k = 0; k < 14; k++) { const cx = r() * 2400, w = 40 + r() * 70; x.fillStyle = col[2]; x.fillRect(cx, 300 - 26 - r() * 14, w, 8); }
      for (const [dx2, R] of [[360, 80], [560, 54], [1250, 96]]) { for (let a = -R; a < R; a += 6) { const hh = Math.sqrt(R * R - a * a); x.fillStyle = Math.abs(a) % 24 < 6 ? '#8ab8d8' : 'rgba(140,220,255,0.55)'; x.fillRect(dx2 + a, 246 - hh, 6, hh); } x.fillStyle = '#c8ccdc'; x.fillRect(dx2 - R - 6, 244, R * 2 + 12, 12); }
    } else if (T.far === 'mushroom') { // Riesenpilze
      for (let k = 0; k < 20; k++) { const mx = k * 122 + r() * 50, h = 70 + r() * 170, w = 60 + r() * 80, cc = T.glow[k % 3]; x.fillStyle = col[k % 3]; x.fillRect(mx - 7, 300 - h, 14, h);
        for (let q = 0; q < 5; q++) { const ww = w * (1 - q * 0.17); x.fillStyle = tone(col[(k + 1) % 3], 0.08 + q * 0.03); x.fillRect(mx - ww / 2, 300 - h - q * 9, ww, 10); }
        x.fillStyle = cc; x.globalAlpha = 0.85; for (let q = 0; q < 4; q++) x.fillRect(mx - w * 0.35 + q * w * 0.2, 300 - h - 8 - (q % 2) * 12, 8, 6); x.globalAlpha = 0.18; x.fillRect(mx - w * 0.6, 300 - h - 4, w * 1.2, 26); x.globalAlpha = 1; }
    }
    return c;
  }

  function buildMap(m) {
    if (cache[m.id]) return cache[m.id];
    const r = rnd(99 + m.half);
    return (cache[m.id] = {
      island: buildIsland(m), platImg: buildPlat(m.T), bgFar: buildFar(m.T),
      clouds: Array.from({ length: 9 }, (_, i) => ({ x: r() * 3000 - 1500, y: -380 + r() * 380, s: 0.6 + r() * 0.9, v: 0.15 + r() * 0.3, seed: i })),
      stars: Array.from({ length: 90 }, () => ({ x: r(), y: r() * 0.45, p: r() * 6.28, s: r() < 0.15 ? 3 : 2 }))
    });
  }

  // Welt aktivieren (verändert das Stage-Objekt, das die Engine benutzt)
  function setMap(id) {
    const m = MAPS.find(k => k.id === id) || MAPS[0], built = buildMap(m), h = m.half;
    // Geometrie nur einmal pro Welt anlegen: die Engine vergleicht Objekte (z. B. ground === Stage.main)
    const g = built.geo || (built.geo = {
      main: { x0: -h, x1: h, y: 0 },
      body: { x0: -h, x1: h, y0: 0, y1: 150 },
      plats: m.plats.map(p => { const o = { x0: p[0], x1: p[1], y: p[2], bx0: p[0], bx1: p[1], by: p[2], dx: 0, dy: 0 }; if (p[3]) o.mv = p[3]; return o; }),
      ledges: [{ x: -h, y: 0, side: -1, who: null }, { x: h, y: 0, side: 1, who: null }],
      blast: { x0: -h - 810, x1: h + 810, y0: -980, y1: 720 },
      spawns: [-Math.round(h * 0.62), Math.round(h * 0.62), -Math.round(h * 0.25), Math.round(h * 0.25)]
    });
    Stage.map = m;
    Object.assign(Stage, g, { island: built.island, platImg: built.platImg, bgFar: built.bgFar, clouds: built.clouds, stars: built.stars });
    return m;
  }
  // Bewegliche Plattformen (einmal pro Spielbild)
  function updateStage(frame) {
    for (const p of Stage.plats) {
      if (!p.mv) continue;
      const s = Math.sin(frame * p.mv.sp), nx = p.bx0 + s * (p.mv.ax || 0), ny = p.by + s * (p.mv.ay || 0);
      p.dx = nx - p.x0; p.dy = ny - p.y; p.x0 = nx; p.x1 = nx + (p.bx1 - p.bx0); p.y = ny;
    }
  }
  // Alte Namen für den Start bleiben gültig
  function buildIsland0() { setMap('sunset'); }
  function buildBackground() { /* steckt jetzt in setMap */ }

  function drawCloud(ctx, x, y, s, seed, kind) {
    const r = rnd(seed + 7), B = 22 * s;
    ctx.fillStyle = kind === 'white' ? 'rgba(255,255,255,0.85)' : 'rgba(255,190,220,0.55)';
    for (let i = 0; i < 7; i++) { const w = (2 + ((r() * 3) | 0)) * B; ctx.fillRect(x + (r() * 5 - 2) * B, y + (r() * 2) * B * 0.6, w, B); }
    ctx.fillStyle = kind === 'white' ? 'rgba(230,240,255,0.7)' : 'rgba(255,240,250,0.35)';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + (r() * 4 - 1) * B, y - B * 0.4, (1 + r() * 2) * B, B * 0.5);
  }

  // Hintergrund im Bildschirmraum mit Parallaxe
  function drawBackground(ctx, W, H, cam, time, noFx) {
    const T = Stage.map.T, z = cam.zoom, horizon = H * 0.66 - cam.y * z * 0.12;
    let g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, T.sky[0]); g.addColorStop(0.45, T.sky[1]); g.addColorStop(0.8, T.sky[2]); g.addColorStop(1, T.sky[3]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon + 1);
    if (T.stars) for (const s of Stage.stars) {
      const a = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.02 + s.p));
      ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.8).toFixed(2) + ')';
      ctx.fillRect(((s.x * W - cam.x * z * 0.02) % W + W) % W, s.y * H, s.s, s.s);
    }
    if (T.aurora) {
      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = b === 1 ? 'rgba(180,90,255,0.10)' : 'rgba(80,255,170,0.12)';
        for (let i = 0; i < W; i += 8) { const y = H * (0.12 + b * 0.07) + Math.sin(i * 0.006 + time * 0.01 + b) * 30; ctx.fillRect(i, y, 8, 40 + Math.sin(i * 0.02 + time * 0.02) * 16); }
      }
    }
    const sx = W * 0.5 - cam.x * z * 0.05, sr = Math.min(W, H) * 0.2;
    if (T.sun === 'retro') {
      const glow = ctx.createRadialGradient(sx, horizon, sr * 0.3, sx, horizon, sr * 2.6);
      glow.addColorStop(0, 'rgba(255,200,90,0.55)'); glow.addColorStop(1, 'rgba(255,120,90,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, horizon - sr * 2.6, W, sr * 2.6);
      ctx.save(); ctx.beginPath(); ctx.arc(sx, horizon, sr, Math.PI, 0); ctx.clip();
      const sg = ctx.createLinearGradient(0, horizon - sr, 0, horizon);
      sg.addColorStop(0, '#fff27a'); sg.addColorStop(0.6, '#ff9d4a'); sg.addColorStop(1, '#ff3d7a');
      ctx.fillStyle = sg; ctx.fillRect(sx - sr, horizon - sr, sr * 2, sr);
      for (let i = 0; i < 6; i++) { const yy = horizon - sr * 0.48 + i * sr * 0.09 + ((time * 0.25) % (sr * 0.09)); ctx.clearRect(sx - sr, yy, sr * 2, 2 + i * 1.3); }
      ctx.restore();
    } else if (T.sun === 'day') {
      const sy = horizon - H * 0.38, rr = sr * 0.5;
      const glow = ctx.createRadialGradient(sx + W * 0.2, sy, rr * 0.5, sx + W * 0.2, sy, rr * 4);
      glow.addColorStop(0, 'rgba(255,250,200,0.7)'); glow.addColorStop(1, 'rgba(255,250,200,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, horizon);
      ctx.fillStyle = T.sunCol || '#fff6b0'; ctx.fillRect(sx + W * 0.2 - rr, sy - rr, rr * 2, rr * 2);
    } else if (T.sun === 'moon') {
      const mx = sx + W * 0.22, my = H * 0.16, rr = sr * 0.28;
      const mg = ctx.createRadialGradient(mx, my, rr * 0.8, mx, my, rr * 3);
      mg.addColorStop(0, 'rgba(220,230,255,0.25)'); mg.addColorStop(1, 'rgba(220,230,255,0)');
      ctx.fillStyle = mg; ctx.fillRect(mx - rr * 3, my - rr * 3, rr * 6, rr * 6);
      ctx.fillStyle = '#eef2ff'; ctx.fillRect(mx - rr, my - rr, rr * 2, rr * 2);
      ctx.fillStyle = '#c8d0e8'; ctx.fillRect(mx - rr * 0.5, my - rr * 0.4, rr * 0.5, rr * 0.5); ctx.fillRect(mx + rr * 0.3, my + rr * 0.2, rr * 0.4, rr * 0.4);
    }
    if (T.far === 'cave') { // Decke mit Tropfsteinen
      ctx.fillStyle = '#1a0a0c';
      for (let i = 0; i < W + 40; i += 20) { const k = Math.floor((i + cam.x * z * 0.1) / 20), h = 20 + ((k * 7919) % 90); ctx.fillRect(i - ((cam.x * z * 0.1) % 20), 0, 20, h); }
    }
    if (T.clouds) for (const c of Stage.clouds) {
      c.x += c.v; if (c.x > 1600) c.x = -1600;
      drawCloud(ctx, W / 2 + (c.x - cam.x * 0.3) * z * 0.5, H * 0.36 + (c.y - cam.y * 0.2) * z * 0.5, c.s * z, c.seed, T.clouds);
    }
    const fw = Stage.bgFar.width * z * 0.55, fx = W / 2 - fw / 2 - cam.x * z * 0.12;
    ctx.drawImage(Stage.bgFar, fx, horizon - Stage.bgFar.height * z * 0.55 + 2, fw, Stage.bgFar.height * z * 0.55);
    // Schwebende, sich drehende Donuts (zwei Ebenen)
    if (T.donuts && !noFx) for (let k = 0; k < 9; k++) {
      const depth = k < 5 ? 0.06 : 0.16, R = (k < 5 ? 14 : 26) * (H / 540) * (1 + (k % 3) * 0.3);
      const dx = (((k * 0.29 + 0.05) * W * 1.3 - cam.x * z * depth) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * 0.15, dy = H * (0.12 + ((k * 0.37) % 0.45)) + Math.sin(time * 0.02 + k) * 12;
      const sq = Math.abs(Math.cos(time * 0.015 + k)); // Drehung um die Hochachse
      ctx.save(); ctx.translate(dx, dy); ctx.scale(0.35 + 0.65 * sq, 1);
      ctx.fillStyle = '#c8743a'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.arc(0, 0, R * 0.42, 0, 6.283, true); ctx.fill();
      ctx.fillStyle = ['#ff9ac8', '#ffffff', '#7a3a1a', '#9ad8ff'][k % 4]; ctx.beginPath(); ctx.arc(0, -R * 0.08, R * 0.88, 0, 6.283); ctx.arc(0, -R * 0.08, R * 0.46, 0, 6.283, true); ctx.fill();
      for (let q = 0; q < 8; q++) { const a = q * 0.785 + k; ctx.fillStyle = ['#ffd84a', '#5ff0ff', '#8aff8a', '#ff5a5a'][q % 4]; ctx.fillRect(Math.cos(a) * R * 0.67 - 2, Math.sin(a) * R * 0.6 - 1 - R * 0.08, 4, 2); }
      ctx.restore();
    }
    // Leuchtschild (nur wenn die Welt eins hat)
    if (T.sign) {
      const fs2 = Math.max(18, H * 0.075), sxp = W / 2 - cam.x * z * 0.1, syp = horizon - H * 0.34, fl = 0.85 + 0.15 * Math.sin(time * 0.3) * (Math.sin(time * 0.013) > 0.95 ? 1 : 0);
      ctx.save(); ctx.font = 'bold ' + fs2 + 'px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(T.sign).width; ctx.fillStyle = 'rgba(20,6,30,0.7)'; ctx.fillRect(sxp - tw / 2 - 20, syp - fs2, tw + 40, fs2 * 2);
      ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 4; ctx.shadowColor = '#ffd84a'; ctx.shadowBlur = 18; ctx.strokeRect(sxp - tw / 2 - 20, syp - fs2, tw + 40, fs2 * 2);
      ctx.globalAlpha = fl; ctx.fillStyle = '#ff6ac8'; ctx.shadowColor = '#ff4ab8'; ctx.shadowBlur = 24; ctx.fillText(T.sign, sxp, syp); ctx.shadowBlur = 0; ctx.fillStyle = '#ffe0f4'; ctx.fillText(T.sign, sxp, syp);
      ctx.restore();
    }
    // Leuchten (Bloom) über der Ferne
    if (T.glow && !noFx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 5; k++) {
        const gx = ((k * 0.23 + 0.08) * W * 1.2 - cam.x * z * 0.12) % (W * 1.2), gy = horizon - H * (0.08 + (k % 3) * 0.06), rr = H * (0.18 + (k % 2) * 0.08) * (0.9 + 0.1 * Math.sin(time * 0.02 + k));
        const gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, rr), c = T.glow[k % T.glow.length];
        gg.addColorStop(0, c + '44'); gg.addColorStop(1, c + '00'); ctx.fillStyle = gg; ctx.fillRect(gx - rr, gy - rr, rr * 2, rr * 2);
      }
      ctx.restore();
    }
    // Unten: Meer, Lava, Sand, Wolken oder Leere
    g = ctx.createLinearGradient(0, horizon, 0, H);
    g.addColorStop(0, T.seaCol[0]); g.addColorStop(0.3, T.seaCol[1]); g.addColorStop(1, T.seaCol[2]);
    ctx.fillStyle = g; ctx.fillRect(0, horizon, W, H - horizon);
    if (T.sea === 'water') {
      if (T.refl) for (let i = 0; i < 26; i++) {
        const yy = horizon + 4 + i * i * 0.9, w = sr * (1.4 - i * 0.035) * (0.7 + 0.3 * Math.sin(time * 0.05 + i));
        if (yy > H) break;
        ctx.fillStyle = 'rgba(' + T.refl + ',' + (0.45 - i * 0.016).toFixed(2) + ')';
        ctx.fillRect((T.sun === 'retro' ? sx : sx + W * 0.2) - w / 2 + Math.sin(time * 0.03 + i * 1.7) * 10, yy, w, 2 + i * 0.12);
      }
      for (let i = 0; i < 40; i++) { const yy = horizon + ((i * 37 + time * 0.3) % (H - horizon)); ctx.fillStyle = 'rgba(200,230,255,0.13)'; ctx.fillRect(((i * 211 + time * (i % 3 + 1) * 0.3) % (W + 80)) - 40, yy, 26 + (i % 4) * 10, 2); }
    } else if (T.sea === 'lava') {
      for (let i = 0; i < 34; i++) {
        const ph = (time * 0.02 + i * 0.37) % 1, bx = ((i * 263) % (W + 60)) - 30 - cam.x * z * 0.05, by = horizon + 10 + ((i * 53) % Math.max(10, H - horizon - 10));
        ctx.fillStyle = 'rgba(255,230,120,' + (0.6 * (1 - ph)).toFixed(2) + ')'; const s = 4 + ph * 12; ctx.fillRect(bx - s / 2, by - s / 2, s, s * 0.6);
      }
      ctx.fillStyle = 'rgba(255,140,40,0.25)'; ctx.fillRect(0, horizon - 6, W, 8);
    } else if (T.sea === 'sand') {
      for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(160,100,40,0.18)'; for (let xx = 0; xx < W; xx += 10) ctx.fillRect(xx, horizon + 20 + i * (H - horizon) / 6 + Math.sin(xx * 0.01 + i + cam.x * 0.001) * 8, 10, 3); }
    } else if (T.sea === 'clouds') {
      for (let i = 0; i < 14; i++) drawCloud(ctx, ((i * 337 + time * 0.2) % (W + 300)) - 150 - cam.x * z * 0.08, horizon + 10 + (i % 4) * (H - horizon) / 4, 1.4 * z + 0.4, i + 40, 'white');
    } else if (T.sea === 'void') {
      for (let i = 0; i < 40; i++) { const yy = horizon + ((i * 41 + time * 0.4) % (H - horizon)); ctx.fillStyle = 'rgba(176,122,255,0.35)'; ctx.fillRect(((i * 197) % W), yy, 3, 3); }
    }
    // Wetter / Teilchen
    if (T.fx && !noFx) {
      const n = T.fx === 'snow' ? 70 : 40;
      for (let i = 0; i < n; i++) {
        const a = (i * 0.618) % 1, b = (i * 0.377) % 1;
        let px, py;
        if (T.fx === 'fireflies') { px = (a * W + Math.sin(time * 0.013 + i * 1.3) * 60 - cam.x * z * 0.05) % W; py = H * 0.25 + b * H * 0.6 + Math.sin(time * 0.017 + i) * 30; }
        else if (T.fx === 'petals' || T.fx === 'sprinkles') { px = (a * W + time * (0.6 + b) + Math.sin(time * 0.02 + i) * 40 - cam.x * z * 0.05) % W; py = (b * H + time * (0.4 + a * 0.5)) % H; }
        else if (T.fx === 'embers' || T.fx === 'sparkle') { px = (a * W + Math.sin(time * 0.02 + i) * 20 - cam.x * z * 0.05) % W; py = H - ((b * H + time * (0.6 + a)) % H); }
        else if (T.fx === 'sand') { px = (a * W + time * (2 + b * 2)) % W; py = (b * H * 0.9 + Math.sin(time * 0.03 + i) * 10); }
        else { px = (a * W + Math.sin(time * 0.015 + i) * 30 - cam.x * z * 0.05) % W; py = (b * H + time * (0.5 + a * 0.8)) % H; }
        if (px < 0) px += W;
        const col = T.fx === 'snow' ? 'rgba(255,255,255,0.8)' : T.fx === 'embers' ? 'rgba(255,' + (120 + ((i * 37) % 100)) + ',40,0.85)' : T.fx === 'sand' ? 'rgba(230,190,120,0.5)' : T.fx === 'leaves' ? (i % 2 ? 'rgba(90,180,70,0.8)' : 'rgba(255,170,60,0.7)') : 'rgba(255,255,255,' + (0.3 + 0.5 * Math.abs(Math.sin(time * 0.05 + i))).toFixed(2) + ')';
        if (T.fx === 'fireflies') { const al = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.05 + i)); ctx.fillStyle = 'rgba(255,240,140,' + (al * 0.25).toFixed(2) + ')'; ctx.fillRect(px - 4, py - 4, 11, 11); ctx.fillStyle = 'rgba(255,250,180,' + al.toFixed(2) + ')'; ctx.fillRect(px, py, 3, 3); continue; }
        if (T.fx === 'sprinkles') { ctx.fillStyle = ['#ff5a8a', '#ffd84a', '#5ff0ff', '#8aff8a', '#ffffff'][i % 5]; ctx.fillRect(px, py, i % 2 ? 6 : 2, i % 2 ? 2 : 6); continue; }
        if (T.fx === 'petals') { ctx.fillStyle = i % 3 ? 'rgba(255,170,210,0.85)' : 'rgba(255,230,240,0.9)'; ctx.fillRect(px, py, 5, 3); continue; }
        ctx.fillStyle = col; const s = T.fx === 'snow' ? 3 + (i % 3) : T.fx === 'leaves' ? 5 : 3; ctx.fillRect(px, py, s, T.fx === 'leaves' ? 3 : s);
      }
    }
  }

  // ---------- Deko in der Welt ----------
  function drawPalm(ctx, x, y, h, t, flip) {
    ctx.save(); ctx.translate(x, y);
    for (let i = 0; i < h; i += 14) { ctx.fillStyle = i % 28 ? '#8a5a2a' : '#73471f'; ctx.fillRect(Math.sin(i * 0.02) * 10 * flip - 7, -i - 14, 14, 15); }
    const tx = Math.sin(h * 0.02) * 10 * flip, ty = -h - 6, sw = Math.sin(t * 0.03) * 0.08;
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.55 + sw;
      for (let s = 1; s < 7; s++) { const px = tx + Math.cos(a) * s * 16, py = ty + Math.sin(a) * s * 14 + s * s * 1.6; ctx.fillStyle = s % 2 ? '#3cc25a' : '#2fa04a'; ctx.fillRect(px - 9, py - 5, 18, 10); }
    }
    ctx.fillStyle = '#6b3d1a'; ctx.fillRect(tx - 12, ty, 10, 10); ctx.fillRect(tx + 2, ty + 2, 10, 10);
    ctx.restore();
  }
  function drawFall(ctx, x0, time, col1, col2) {
    for (let i = 0; i < 5; i++) {
      const x = x0 + i * 9; ctx.fillStyle = i % 2 ? col1 : col2;
      for (let y = 40; y < 700; y += 24) { const o = (time * 6 + i * 13) % 24; ctx.fillRect(x, y + o, 8, 14); }
    }
  }
  function drawHouse(ctx, x0, x1, top) { // Dach oben bei y = top
    const w = x1 - x0;
    for (let y = top + 40; y < 0; y += 16) for (let x = x0 + 10; x < x1 - 10; x += 20) { ctx.fillStyle = ((x + y) / 4) % 2 ? '#b98a52' : '#a87a44'; ctx.fillRect(x, y, 20, 16); }
    ctx.fillStyle = '#6a4424'; ctx.fillRect(x0 + 6, top + 40, 10, -top - 40); ctx.fillRect(x1 - 16, top + 40, 10, -top - 40);
    for (let k = 0; k < 3; k++) { ctx.fillStyle = k % 2 ? '#8a3a2a' : '#9a4632'; ctx.fillRect(x0 - 6 + k * 10, top + 8 + k * 11, w + 12 - k * 20, 12); }
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(x0 + w / 2 - 14, -50, 28, 50);
    ctx.fillStyle = '#9fd8ff'; ctx.fillRect(x0 + 24, top + 62, 22, 22); ctx.fillRect(x1 - 46, top + 62, 22, 22);
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(x0 + 34, top + 62, 2, 22); ctx.fillRect(x1 - 36, top + 62, 2, 22);
  }
  function drawTree(ctx, x, h, leaf) {
    ctx.fillStyle = '#6a4424'; ctx.fillRect(x - 8, -h, 16, h);
    ctx.fillStyle = leaf; ctx.fillRect(x - 46, -h - 50, 92, 56); ctx.fillStyle = tone(leaf, 0.12); ctx.fillRect(x - 30, -h - 74, 60, 30);
  }
  function drawPine(ctx, x, h) {
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(x - 6, -30, 12, 30);
    for (let k = 0; k < 4; k++) { const w = 70 - k * 15, y = -30 - k * (h / 4); ctx.fillStyle = '#1f5a3a'; ctx.fillRect(x - w / 2, y - h / 4, w, h / 4); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - w / 2, y - h / 4, w, 6); }
  }
  function drawCactus(ctx, x, h) {
    ctx.fillStyle = '#3a9a4a'; ctx.fillRect(x - 9, -h, 18, h); ctx.fillRect(x - 30, -h * 0.65, 12, 30); ctx.fillRect(x - 30, -h * 0.65 + 18, 22, 12); ctx.fillRect(x + 18, -h * 0.8, 12, 34); ctx.fillRect(x + 8, -h * 0.8 + 22, 22, 12);
    ctx.fillStyle = '#2e7a3a'; for (let y = -h + 6; y < 0; y += 14) ctx.fillRect(x - 2, y, 4, 4);
  }
  function drawColumn(ctx, x, h) { for (let y = 0; y > -h; y -= 20) { ctx.fillStyle = (y / 20) % 2 ? '#e0c07a' : '#d4b26a'; ctx.fillRect(x - 18, y - 20, 36, 20); } ctx.fillStyle = '#c8a45c'; ctx.fillRect(x - 26, -h - 12, 52, 12); }
  function drawPortal(ctx, x, time) {
    ctx.fillStyle = '#1a1030'; ctx.fillRect(x - 50, -200, 100, 200); ctx.fillStyle = '#2a1a4a'; ctx.fillRect(x - 50, -200, 100, 20); ctx.fillRect(x - 50, -20, 100, 20); ctx.fillRect(x - 50, -200, 20, 200); ctx.fillRect(x + 30, -200, 20, 200);
    for (let i = 0; i < 18; i++) { const yy = -180 + ((i * 17 + time * 1.4) % 160); ctx.fillStyle = 'rgba(' + (150 + (i * 23) % 100) + ',80,255,' + (0.35 + (i % 3) * 0.15) + ')'; ctx.fillRect(x - 30 + ((i * 29) % 56), yy, 8, 8); }
    ctx.fillStyle = 'rgba(176,122,255,0.25)'; ctx.fillRect(x - 30, -180, 60, 160);
  }
  function drawBanner(ctx, x, time) {
    ctx.fillStyle = '#6a6a76'; ctx.fillRect(x - 4, -170, 8, 170);
    const sw = Math.sin(time * 0.05 + x) * 3;
    ctx.fillStyle = '#ff4a5a'; ctx.fillRect(x + 4, -165, 40 + sw, 60); ctx.fillStyle = '#ffe14a'; ctx.fillRect(x + 14, -150, 20 + sw, 8); ctx.fillRect(x + 14, -130, 20 + sw, 8);
  }

  function drawTotem(ctx, x, time) {
    for (let k = 0; k < 3; k++) { const y = -44 * (k + 1); ctx.fillStyle = k % 2 ? '#8a9070' : '#737a5c'; ctx.fillRect(x - 26, y, 52, 42); ctx.fillStyle = '#20281c'; ctx.fillRect(x - 16, y + 10, 10, 9); ctx.fillRect(x + 6, y + 10, 10, 9); ctx.fillRect(x - 12, y + 27, 24, 6); ctx.fillStyle = 'rgba(255,214,90,' + (0.5 + 0.4 * Math.sin(time * 0.06 + k)).toFixed(2) + ')'; ctx.fillRect(x - 13, y + 12, 5, 5); ctx.fillRect(x + 8, y + 12, 5, 5); }
    ctx.fillStyle = '#3f9a3a'; ctx.fillRect(x - 30, -138, 60, 8); ctx.fillRect(x + 14, -132, 6, 40); ctx.fillRect(x - 22, -132, 6, 24);
  }
  function drawBarrel(ctx, x, y) { ctx.fillStyle = '#8a5a30'; ctx.fillRect(x - 15, y - 36, 30, 36); ctx.fillStyle = '#a87040'; ctx.fillRect(x - 9, y - 36, 7, 36); ctx.fillStyle = '#4a4a52'; ctx.fillRect(x - 17, y - 30, 34, 5); ctx.fillRect(x - 17, y - 11, 34, 5); }
  function drawMast(ctx, x, time) {
    ctx.fillStyle = '#6a4424'; ctx.fillRect(x - 6, -330, 12, 330); ctx.fillRect(x - 74, -290, 148, 7);
    for (let k = 0; k < 9; k++) { const w = 130 + Math.sin(time * 0.04 + k * 0.4) * 5; ctx.fillStyle = k % 2 ? '#e8e0d0' : '#c83a3a'; ctx.fillRect(x - w / 2, -283 + k * 13, w, 13); }
    ctx.fillStyle = '#14101c'; const sw = Math.sin(time * 0.07) * 4; ctx.fillRect(x + 6, -330, 50 + sw, 30); ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 22 + sw / 2, -324, 16, 11); ctx.fillRect(x + 25 + sw / 2, -313, 10, 5);
  }
  function drawRocket(ctx, x, time) {
    ctx.fillStyle = '#e8ecf6'; ctx.fillRect(x - 22, -190, 44, 160); ctx.fillStyle = '#c4cad8'; ctx.fillRect(x + 8, -190, 14, 160); ctx.fillStyle = '#ff4a5a'; for (let k = 0; k < 5; k++) ctx.fillRect(x - 22 + k * 4, -200 - k * 10, 44 - k * 8, 11);
    ctx.fillRect(x - 40, -70, 18, 60); ctx.fillRect(x + 22, -70, 18, 60); ctx.fillStyle = '#5ad8ff'; ctx.fillRect(x - 10, -165, 20, 20); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 8, -163, 6, 6); ctx.fillStyle = '#4a5068'; ctx.fillRect(x - 16, -30, 32, 12);
    ctx.fillStyle = (time >> 4) % 2 ? '#ff4a5a' : '#5a1a22'; ctx.fillRect(x - 3, -258, 6, 6);
  }
  function drawDome(ctx, x, R) { for (let a = -R; a < R; a += 6) { const h = Math.sqrt(R * R - a * a) * 0.95; ctx.fillStyle = Math.abs(a) % 30 < 6 ? '#aab4cc' : 'rgba(130,220,255,0.32)'; ctx.fillRect(x + a, -h, 6, h); } ctx.fillStyle = '#c8ccdc'; ctx.fillRect(x - R - 4, -8, R * 2 + 8, 8); ctx.fillStyle = '#ffd86a'; ctx.fillRect(x - 12, -34, 24, 26); }
  function drawShroom(ctx, x, h, col, dot, time) {
    ctx.fillStyle = '#e8dcff'; ctx.fillRect(x - 9, -h, 18, h); ctx.fillStyle = '#c4b4e8'; ctx.fillRect(x + 3, -h, 6, h);
    const gl = 0.16 + 0.08 * Math.sin(time * 0.05 + x); ctx.fillStyle = 'rgba(90,255,216,' + gl.toFixed(2) + ')'; ctx.fillRect(x - 58, -h - 12, 116, 52);
    for (let k = 0; k < 5; k++) { const w = 100 - k * 17; ctx.fillStyle = tone(col, k * 0.07); ctx.fillRect(x - w / 2, -h - 10 - k * 11, w, 12); }
    ctx.fillStyle = dot; ctx.fillRect(x - 32, -h - 14, 14, 9); ctx.fillRect(x + 4, -h - 26, 16, 10); ctx.fillRect(x - 12, -h - 42, 11, 8); ctx.fillRect(x + 26, -h - 9, 11, 7);
  }
  // Wasseroberfläche vor den Kämpfern (hier landet man, wenn man von der Insel fällt)
  function drawSeaFront(ctx, time) {
    const T = Stage.map.T, y0 = SF.Engine ? SF.Engine.WATER_Y : 520, x0 = Stage.blast.x0 - 900, x1 = Stage.blast.x1 + 900, sea = T.sea, solid = sea === 'lava' || sea === 'sand';
    const g = ctx.createLinearGradient(0, y0, 0, y0 + 330), c = T.seaCol;
    ctx.save(); ctx.globalAlpha = solid ? 0.85 : sea === 'clouds' ? 0.7 : 0.58; g.addColorStop(0, c[0]); g.addColorStop(0.5, c[1]); g.addColorStop(1, c[2]); ctx.fillStyle = g;
    ctx.fillRect(x0, y0 + 10, x1 - x0, 900);
    for (let x = x0; x < x1; x += 24) { const h = Math.sin(x * 0.012 + time * 0.05) * 6 + Math.sin(x * 0.031 - time * 0.035) * 3; ctx.fillRect(x, y0 + h, 24.5, 14); }
    ctx.globalAlpha = 0.75; ctx.fillStyle = sea === 'lava' ? '#ffe96a' : sea === 'void' ? '#b08aff' : sea === 'sand' ? '#fff0c0' : '#ffffff';
    for (let x = x0; x < x1; x += 24) { const h = Math.sin(x * 0.012 + time * 0.05) * 6 + Math.sin(x * 0.031 - time * 0.035) * 3; if (((x / 24) | 0) % 5 < 3) ctx.fillRect(x, y0 + h - 2, 24.5, 3); }
    ctx.restore();
  }

  function drawDeco(ctx, time) {
    const m = Stage.map, h = m.half, d = m.T.deco;
    if (m.T.fall === 'water') drawFall(ctx, h * 0.57, time, 'rgba(150,220,255,0.55)', 'rgba(220,245,255,0.65)');
    if (m.T.fall === 'lava') { drawFall(ctx, -h * 0.4, time, 'rgba(255,120,30,0.8)', 'rgba(255,210,80,0.8)'); drawFall(ctx, h * 0.45, time + 30, 'rgba(255,120,30,0.8)', 'rgba(255,210,80,0.8)'); }
    if (m.T.fall === 'glow') drawFall(ctx, -h * 0.55, time, 'rgba(90,255,216,0.45)', 'rgba(180,160,255,0.5)');
    if (d === 'jungle') { drawTotem(ctx, -h + 70, time); drawTotem(ctx, h - 70, time + 40); drawPalm(ctx, -120, 0, 170, time, 1); drawPalm(ctx, 140, 0, 130, time + 60, -1); }
    else if (d === 'pirate') { drawMast(ctx, 0, time); drawBarrel(ctx, -h + 60, 0); drawBarrel(ctx, -h + 98, 0); drawBarrel(ctx, -h + 79, -36); drawPalm(ctx, h - 60, 0, 150, time, -1);
      ctx.fillStyle = '#26262e'; ctx.fillRect(h - 190, -34, 62, 20); ctx.fillRect(h - 134, -37, 10, 26); ctx.fillStyle = '#6a4424'; ctx.fillRect(h - 184, -14, 40, 14);
      ctx.fillStyle = '#8a5a30'; ctx.fillRect(-190, -28, 50, 28); ctx.fillStyle = '#ffd23a'; ctx.fillRect(-184, -36, 38, 10); ctx.fillRect(-170, -20, 10, 9); }
    else if (d === 'moon') { drawRocket(ctx, h - 80, time); drawDome(ctx, -h + 130, 84); ctx.fillStyle = '#c8ccdc'; ctx.fillRect(40, -110, 5, 110); ctx.fillStyle = '#8a7aff'; ctx.fillRect(45, -110, 54, 32); ctx.fillStyle = '#ffe14a'; ctx.fillRect(60, -100, 22, 12); }
    else if (d === 'mushroom') { drawShroom(ctx, -h + 80, 150, '#c84a9a', '#ffe0f4', time); drawShroom(ctx, h - 90, 180, '#3a8ad8', '#c8fff4', time); drawShroom(ctx, -130, 80, '#5ab8b0', '#e8fff8', time); drawShroom(ctx, 150, 60, '#c84a9a', '#ffe0f4', time); }
    else if (d === 'palms') { drawPalm(ctx, -h + 55, 0, 150, time, 1); drawPalm(ctx, h - 45, 0, 120, time + 40, -1); }
    else if (d === 'village') {
      drawTree(ctx, 0, 230, '#3f9a3a');
      drawHouse(ctx, -410, -240, -150); drawHouse(ctx, 240, 410, -150);
      ctx.fillStyle = '#8a5a30'; for (let x = -200; x < -120; x += 20) { ctx.fillRect(x, -30, 6, 30); } ctx.fillRect(-200, -24, 86, 5); ctx.fillRect(-200, -12, 86, 5);
      for (let x = 130; x < 210; x += 20) ctx.fillRect(x, -30, 6, 30); ctx.fillRect(130, -24, 86, 5); ctx.fillRect(130, -12, 86, 5);
    } else if (d === 'lava') {
      for (const [x, c] of [[-h + 40, '#ff7a1a'], [h - 60, '#c06aff'], [-60, '#ff7a1a'], [80, '#ffd23a']]) { ctx.fillStyle = c; ctx.fillRect(x, -26, 10, 26); ctx.fillRect(x + 12, -40, 10, 40); ctx.fillRect(x + 24, -20, 10, 20); ctx.fillStyle = 'rgba(255,180,80,0.25)'; ctx.fillRect(x - 10, -50, 54, 50); }
    } else if (d === 'ice') {
      drawPine(ctx, -h + 50, 160); drawPine(ctx, -h + 120, 110); drawPine(ctx, h - 60, 150);
      ctx.fillStyle = '#bfe8ff'; for (const x of [-40, 60, h - 140]) { ctx.fillRect(x, -60, 12, 60); ctx.fillRect(x + 14, -36, 10, 36); }
    } else if (d === 'desert') {
      drawCactus(ctx, -h + 50, 90); drawCactus(ctx, h - 70, 70);
      drawColumn(ctx, -150, 140); drawColumn(ctx, 150, 140);
    } else if (d === 'sky') {
      for (const x of [-h + 40, h - 60, -40]) { ctx.fillStyle = '#ff9ad0'; ctx.fillRect(x, -16, 10, 10); ctx.fillStyle = '#ffe14a'; ctx.fillRect(x + 3, -13, 4, 4); ctx.fillStyle = '#3c9a32'; ctx.fillRect(x + 4, -6, 2, 6); }
    } else if (d === 'spawn') {
      drawPortal(ctx, -h + 70, time); drawPortal(ctx, h - 70, time + 50);
      drawBanner(ctx, -150, time); drawBanner(ctx, 110, time);
      ctx.fillStyle = '#ffcc66'; for (const x of [-60, 50]) { ctx.fillRect(x, -24, 12, 14); ctx.fillStyle = '#4a4a56'; ctx.fillRect(x - 2, -28, 16, 4); ctx.fillStyle = '#ffcc66'; }
    }
  }

  // Welt zeichnen (Kamera ist bereits gesetzt)
  function drawStage(ctx, time) {
    const I = Stage.island;
    drawDeco(ctx, time);
    ctx.drawImage(I.c, -I.ox, -I.oy);
    for (const p of Stage.plats) {
      const w = p.x1 - p.x0;
      ctx.drawImage(Stage.platImg, 0, 0, w, 40, p.x0, p.y - 2, w, 40);
      if (p.mv) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(p.x0 + w / 2 - 10, p.y + 24, 20, 4); }
    }
  }

  // Vorschaubild einer Welt
  function mapThumb(id, w, h) {
    const prev = Stage.map ? Stage.map.id : 'sunset', c = cv(w, h), x = c.getContext('2d');
    setMap(id); x.imageSmoothingEnabled = false;
    const cam = { x: 0, y: -170, zoom: w / 1500 };
    drawBackground(x, w, h, cam, 0, true);
    x.setTransform(cam.zoom, 0, 0, cam.zoom, w / 2 - cam.x * cam.zoom, h / 2 - cam.y * cam.zoom);
    drawStage(x, 0); x.setTransform(1, 0, 0, 1, 0, 0);
    setMap(prev);
    return c;
  }

  // ---------- Kamera ----------
  const Cam = { x: 0, y: -150, zoom: 1, shake: 0, flash: 0, flashCol: '#fff', punch: 0, W: 1280, H: 720, shakeOn: true,
    update(targets) {
      const M = Stage.main, wh = Math.max(360, M.x1 - 80);
      let x0 = -wh - 40, x1 = wh + 40, y0 = -380, y1 = 120;
      if (targets.length) {
        x0 = Infinity; x1 = -Infinity; y0 = Infinity; y1 = -Infinity;
        for (const t of targets) { x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); y0 = Math.min(y0, t.y - 110); y1 = Math.max(y1, t.y); }
        const B = Stage.blast;
        x0 = Math.max(x0, B.x0 + 300); x1 = Math.min(x1, B.x1 - 300); y0 = Math.max(y0, B.y0 + 250); y1 = Math.min(y1, B.y1 - 150);
        x0 = Math.min(x0 - 300, -360); x1 = Math.max(x1 + 300, 360); y0 = Math.min(y0 - 190, -330); y1 = Math.max(y1 + 190, 170);
      }
      const base = this.H / 720;
      let z = Math.min(this.W / (x1 - x0), this.H / (y1 - y0)) / base;
      z = Math.max(0.45, Math.min(1.05, z)) * base;
      const tx = (x0 + x1) / 2, ty = Math.min((y0 + y1) / 2, 60);
      this.x += (tx - this.x) * 0.08; this.y += (ty - this.y) * 0.08;
      this.zoom += (z * (1 + this.punch) - this.zoom) * 0.08;
      this.shake *= 0.86; this.flash *= 0.85; this.punch *= 0.9;
      if (!this.shakeOn) this.shake = 0;
    },
    apply(ctx) {
      const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
      ctx.setTransform(this.zoom * this.dpr, 0, 0, this.zoom * this.dpr, (this.W / 2 - this.x * this.zoom + sx) * this.dpr, (this.H / 2 - this.y * this.zoom + sy) * this.dpr);
    },
    toScreen(x, y) { return [this.W / 2 + (x - this.x) * this.zoom, this.H / 2 + (y - this.y) * this.zoom]; },
    dpr: 1
  };

  // ---------- Partikel ----------
  const FX = { list: [],
    add(p) { if (this.list.length < 900) this.list.push(Object.assign({ vx: 0, vy: 0, g: 0, life: 30, max: 30, size: 6, drag: 0.96, rot: 0, vr: 0 }, p, { max: p.life || 30 })); },
    burst(x, y, col, n, spd, size, life) {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = spd * (0.3 + Math.random()); this.add({ type: 'sq', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, col, size: size * (0.5 + Math.random()), life: life * (0.6 + Math.random() * 0.6), g: 0.15 }); }
    },
    spark(x, y, ang, col, power) {
      this.add({ type: 'ring', x, y, col: '#fff', size: 10 + power * 3, grow: 3 + power * 0.5, life: 12 });
      this.add({ type: 'flash', x, y, col, size: 30 + power * 6, life: 8 });
      for (let i = 0; i < 6 + power; i++) { const a = ang + (Math.random() - 0.5) * 1.6, s = 6 + Math.random() * 8 + power; this.add({ type: 'line', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, col: i % 2 ? '#fff' : col, size: 3, life: 10 + Math.random() * 8, drag: 0.85 }); }
    },
    dust(x, y, n) { for (let i = 0; i < n; i++) this.add({ type: 'sq', x: x + (Math.random() - 0.5) * 30, y: y - 4, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 1.5, col: 'rgba(240,230,210,0.8)', size: 5 + Math.random() * 6, life: 20 + Math.random() * 10, drag: 0.92 }); },
    text(x, y, str, col, size, life) { this.add({ type: 'text', x, y, vy: -1.2, drag: 0.97, str, col, size: size || 28, life: life || 60 }); },
    update() {
      const L = this.list;
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i]; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= p.drag; p.vy *= p.drag; p.rot += p.vr; p.life--;
        if (p.grow) p.size += p.grow;
        if (p.life <= 0) L.splice(i, 1);
      }
    },
    draw(ctx) {
      for (const p of this.list) {
        const a = Math.max(0, p.life / p.max);
        ctx.globalAlpha = Math.min(1, a * 1.4);
        if (p.type === 'sq') { ctx.fillStyle = p.col; const s = p.size * (0.4 + a * 0.6); ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
        else if (p.type === 'line') { ctx.strokeStyle = p.col; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); ctx.stroke(); }
        else if (p.type === 'ring') { ctx.strokeStyle = p.col; ctx.lineWidth = 4 * a + 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke(); }
        else if (p.type === 'flash') { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); g.addColorStop(0, '#fff'); g.addColorStop(0.4, p.col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2); }
        else if (p.type === 'heart' || p.type === 'star') { // Pixel-Herz / Pixel-Stern
          const s = p.size, rows = p.type === 'heart' ? ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'] : ['...#...', '..###..', '#######', '.#####.', '.##.##.', '##...##'];
          ctx.fillStyle = p.col;
          for (let j = 0; j < rows.length; j++) for (let i = 0; i < 7; i++) if (rows[j][i] === '#') ctx.fillRect(p.x + (i - 3.5) * s, p.y + (j - 3) * s, s, s);
        }
        else if (p.type === 'smoke') { ctx.fillStyle = p.col; const s = p.size * (1.6 - a * 0.6); ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
        else if (p.type === 'text') { ctx.font = '900 ' + p.size + 'px "Press Start 2P", "SF Pixel", monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = '#1a0b2e'; ctx.strokeText(p.str, p.x, p.y); ctx.fillStyle = p.col; ctx.fillText(p.str, p.x, p.y); }
        else if (p.type === 'beam') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
          const w = p.size * a, g = ctx.createLinearGradient(0, -w, 0, w);
          g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, p.col); g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g; ctx.fillRect(0, -w, 2600, w * 2); ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; ctx.fillRect(0, -w * 0.18, 2600, w * 0.36);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    }
  };

  setMap('sunset');
  SF.World = { Stage, Cam, FX, MAPS, setMap, updateStage, mapThumb, buildIsland: buildIsland0, buildBackground, drawBackground, drawStage, drawSeaFront };
})(window.SF);
