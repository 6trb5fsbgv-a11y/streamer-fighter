// Streamer Fighter – Kämpfer-Roster, Angriffe und Animationen
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const PI = Math.PI;

  // Keyframe-Interpolation: ks = [[t, wert], ...], t in 0..1
  function K(t, ks) {
    if (t <= ks[0][0]) return ks[0][1];
    for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) {
      const a = ks[i - 1], b = ks[i], u = (t - a[0]) / ((b[0] - a[0]) || 1);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      return a[1] + (b[1] - a[1]) * e;
    }
    return ks[ks.length - 1][1];
  }
  SF.K = K;

  /*
   Angriffe. Hitbox: f0..f1 (Frames), x vorwärts, y relativ zu den Füßen (negativ = oben), r Radius,
   dmg Schaden in %, ang Winkel in Grad (0 = vorwärts, 90 = hoch, -80 = Spike), bkb Grund-Rückstoß, kbg Wachstum.
   charge: Frame, an dem das Halten der Taste auflädt (Smash-Angriff).
  */
  const MOVES = {
    jab: { dur: 15, hits: [{ f0: 3, f1: 5, x: 36, y: -62, r: 24, dmg: 3, ang: 35, bkb: 3, kbg: 0.25 }],
      anim: t => ({ na: K(t, [[0, 0.2], [0.2, 1.65], [0.6, 1.6], [1, 0.2]]), fa: -0.3, lean: K(t, [[0, 0], [0.25, 0.15], [1, 0]]), nl: 0.2, fl: -0.2 }) },
    ftilt: { dur: 30, charge: 5, hits: [{ f0: 9, f1: 12, x: 48, y: -38, r: 28, dmg: 10, ang: 38, bkb: 5, kbg: 1.3, heavy: 1 }],
      anim: t => ({ nl: K(t, [[0, 0], [0.2, -0.6], [0.35, 1.6], [0.6, 1.5], [1, 0]]), fl: K(t, [[0, 0], [0.35, -0.3], [1, 0]]), lean: K(t, [[0, 0], [0.2, 0.1], [0.35, -0.35], [1, 0]]), na: -0.6, fa: 0.8 }) },
    utilt: { dur: 28, charge: 5, hits: [{ f0: 7, f1: 12, x: 12, y: -112, r: 32, dmg: 9, ang: 88, bkb: 6, kbg: 1.1, heavy: 1 }],
      anim: t => ({ na: K(t, [[0, -0.3], [0.2, -0.8], [0.4, 3.0], [0.7, 3.0], [1, 0]]), fa: K(t, [[0, 0], [0.4, -0.5], [1, 0]]), lean: K(t, [[0, 0], [0.2, 0.2], [0.4, -0.2], [1, 0]]), head: K(t, [[0, 0], [0.4, -0.4], [1, 0]]) }) },
    dtilt: { dur: 24, charge: 4, crouch: 1, hits: [{ f0: 6, f1: 9, x: 44, y: -12, r: 26, dmg: 8, ang: 22, bkb: 5, kbg: 1.0 }],
      anim: t => ({ nl: K(t, [[0, 0.2], [0.25, 1.5], [0.6, 1.5], [1, 0.3]]), fl: -0.9, lean: 0.5, na: 0.6, fa: -0.4, bob: 18 }) },
    dash: { dur: 34, slide: 1, hits: [{ f0: 6, f1: 15, x: 34, y: -50, r: 32, dmg: 10, ang: 45, bkb: 6, kbg: 0.95 }],
      anim: t => ({ na: K(t, [[0, 0.5], [0.2, 1.7], [0.7, 1.7], [1, 0]]), fa: K(t, [[0, 0.5], [0.2, 1.5], [0.7, 1.5], [1, 0]]), lean: K(t, [[0, 0.2], [0.2, 0.45], [1, 0]]), nl: -0.4, fl: 0.6, head: 0.2 }) },
    nair: { dur: 30, air: 1, spin: 1, landLag: 7, hits: [{ f0: 5, f1: 17, x: 0, y: -55, r: 46, dmg: 8, ang: 45, bkb: 4, kbg: 0.85 }],
      anim: t => ({ na: 1.6, fa: -1.6, nl: 0.6, fl: -0.6, spin: K(t, [[0, 0], [0.6, 2 * PI], [1, 2 * PI]]) }) },
    fair: { dur: 34, air: 1, landLag: 10, hits: [{ f0: 10, f1: 14, x: 46, y: -58, r: 30, dmg: 12, ang: 40, bkb: 5, kbg: 1.15, heavy: 1 }],
      anim: t => ({ na: K(t, [[0, 0], [0.25, 3.2], [0.45, 0.6], [1, 0.3]]), fa: K(t, [[0, 0], [0.25, 3.0], [0.45, 0.8], [1, 0.3]]), lean: K(t, [[0, 0], [0.25, -0.3], [0.45, 0.35], [1, 0]]), nl: 0.5, fl: 0.2 }) },
    bair: { dur: 28, air: 1, landLag: 9, hits: [{ f0: 7, f1: 10, x: -46, y: -48, r: 30, dmg: 12, ang: 140, bkb: 6, kbg: 1.2, heavy: 1 }],
      anim: t => ({ fl: K(t, [[0, 0], [0.25, -1.7], [0.5, -1.6], [1, -0.2]]), nl: 0.6, lean: K(t, [[0, 0], [0.25, 0.5], [1, 0]]), na: 0.7, fa: 0.4, head: 0.3 }) },
    uair: { dur: 26, air: 1, landLag: 7, hits: [{ f0: 5, f1: 10, x: 6, y: -118, r: 32, dmg: 9, ang: 85, bkb: 5, kbg: 1.0 }],
      anim: t => ({ na: K(t, [[0, 0], [0.2, 3.1], [0.5, 2.6], [1, 0.3]]), fa: K(t, [[0, 0], [0.2, -3.1], [0.5, -2.6], [1, -0.3]]), nl: K(t, [[0, 0], [0.3, 1.2], [1, 0.4]]), fl: -0.3, lean: K(t, [[0, 0], [0.3, -0.25], [1, 0]]) }) },
    dair: { dur: 36, air: 1, landLag: 14, hits: [{ f0: 13, f1: 17, x: 2, y: 2, r: 30, dmg: 13, ang: -78, bkb: 6, kbg: 0.9, heavy: 1, spike: 1 }],
      anim: t => ({ nl: K(t, [[0, 0.8], [0.35, 1.0], [0.42, -0.1], [1, 0.4]]), fl: K(t, [[0, 0.6], [0.35, 0.9], [0.42, 0.1], [1, 0.3]]), na: K(t, [[0, 0], [0.35, 2.8], [0.45, -1.2], [1, 0]]), fa: K(t, [[0, 0], [0.35, -2.8], [0.45, 1.2], [1, 0]]), lean: K(t, [[0, 0], [0.35, -0.2], [0.45, 0.2], [1, 0]]) }) }
  };

  // Spezialattacken je nach Ausrüstung der Figur
  const SPECIALS = {
    bolt: { name: 'Blitz-Stream', dur: 26, fire: 9, proj: { type: 'bolt', vx: 15, vy: 0, g: 0, life: 50, r: 16, dmg: 5, ang: 25, bkb: 4, kbg: 0.35, max: 2 } },
    lob: { name: 'Kartoffel-Wurf', dur: 30, fire: 11, proj: { type: 'potato', vx: 8, vy: -9, g: 0.45, life: 120, r: 18, dmg: 9, ang: 50, bkb: 5, kbg: 0.7, max: 2 } },
    star: { name: 'Schatten-Stern', dur: 22, fire: 7, proj: { type: 'star', vx: 12, vy: 0, g: 0, life: 60, r: 15, dmg: 6, ang: 30, bkb: 4, kbg: 0.45, max: 3 } },
    heart: { name: 'Herz-Welle', dur: 28, fire: 10, proj: { type: 'heart', vx: 7, vy: 0, g: 0, life: 110, r: 22, dmg: 8, ang: 50, bkb: 6, kbg: 0.55, max: 1, wave: 1 } },
    boomer: { name: 'Gebiss-Bumerang', dur: 28, fire: 9, proj: { type: 'teeth', vx: 13, vy: 0, g: 0, life: 90, r: 18, dmg: 6, ang: 40, bkb: 5, kbg: 0.5, max: 1, boomer: 1 } },
    cube: { name: 'Glitch-Würfel', dur: 24, fire: 8, proj: { type: 'cube', vx: 10, vy: 0, g: 0, life: 70, r: 18, dmg: 7, ang: 35, bkb: 4, kbg: 0.5, max: 2, glitch: 1 } },
    pad: { name: 'Controller-Wurf', dur: 30, fire: 10, proj: { type: 'pad', vx: 10, vy: -7, g: 0.42, life: 110, r: 18, dmg: 10, ang: 45, bkb: 6, kbg: 0.75, max: 1 } },
    bubble: { name: 'Chat-Blase', dur: 30, fire: 11, proj: { type: 'bubble', vx: 5, vy: 0, g: 0, life: 130, r: 26, dmg: 9, ang: 60, bkb: 7, kbg: 0.5, max: 1 } },
    // Kräfte aus Shop und Battle Pass
    snow: { name: 'Schneeball', dur: 20, fire: 7, proj: { type: 'snow', vx: 13, vy: -2, g: 0.12, life: 70, r: 13, dmg: 3, ang: 30, bkb: 3, kbg: 0.2, max: 3 } },
    arrow: { name: 'Pfeil und Bogen', dur: 30, fire: 13, proj: { type: 'arrow', vx: 21, vy: 0, g: 0.06, life: 60, r: 14, dmg: 8, ang: 28, bkb: 5, kbg: 0.6, max: 2 } },
    fire: { name: 'Feuerball', dur: 30, fire: 12, proj: { type: 'fire', vx: 10, vy: 0, g: 0, life: 100, r: 20, dmg: 11, ang: 42, bkb: 6, kbg: 0.8, max: 1 } },
    tnt: { name: 'Dynamit-Wurf', dur: 34, fire: 13, proj: { type: 'tnt', vx: 8, vy: -10, g: 0.45, life: 140, r: 18, dmg: 15, ang: 60, bkb: 7, kbg: 1.0, max: 1, boom: 1 } }
  };

  /*
    Eigene Figuren (frei erfunden). Werte:
    weight Gewicht, run Laufen, air Luftgeschwindigkeit, jump Sprungkraft, grav Schwerkraft, fall Fallgeschwindigkeit,
    jumps Anzahl Sprünge, power Schlagkraft, nb/up/down Spezialattacken
  */
  const ROSTER = [
    { id: 'blitz', name: 'BlitzBernd', tag: 'Speedrunner', color: '#ffd21f',
      skin: { skin: '#f0b88a', hair: '#2b1d14', fringe: 1, shirt: '#ffd21f', stripe: '#111111', stripeY: 6, hoodie: 1, pants: '#1b1b24', shoes: '#ffd21f', headset: '#151515', headsetGlow: '#ffe95a', mic: 1, logo: '#111111', logo2: '#ffd21f', eyes: '#2b7bd8' },
      st: { weight: 0.86, run: 9.2, air: 5.6, jump: 15.5, grav: 0.66, fall: 13, jumps: 2, power: 0.92 }, nb: 'bolt', up: 'teleport', down: 'counter',
      bio: 'Schnellster Finger im Chat. Teleportiert sich aus jeder Notlage.' },
    { id: 'kartoffel', name: 'Kartoffelkönig', tag: 'Schwergewicht', color: '#c98b3c',
      skin: { skin: '#e8b48a', hair: '#7a4a1c', shirt: '#8a5a2b', logo: '#e8c06a', pants: '#4a3a2a', shoes: '#2a1d10', crown: '#ffd23a', beard: '#7a4a1c', belt: '#3a2a14', eyes: '#3c8a3c', brows: '#5a3412' },
      st: { weight: 1.25, run: 6.4, air: 4.2, jump: 13.5, grav: 0.62, fall: 12.5, jumps: 2, power: 1.15 }, nb: 'lob', up: 'rocket', down: 'pound',
      bio: 'Regiert seit 3000 Streamstunden über den Acker. Langsam, aber jeder Treffer sitzt.' },
    { id: 'falke', name: 'Nachtfalke', tag: 'Zeigt nie sein Gesicht', color: '#9b4dff',
      skin: { skin: '#d9a57e', shirt: '#1d1430', hoodie: 1, pants: '#120c1e', shoes: '#9b4dff', mask: '#251a3a', maskEyes: '#c07cff', maskMark: '#9b4dff', gloves: '#120c1e', jacket: '#2c1f48', logo: '#9b4dff' },
      st: { weight: 0.92, run: 8.2, air: 5.4, jump: 16, grav: 0.6, fall: 12, jumps: 3, power: 0.98 }, nb: 'star', up: 'teleport', down: 'counter',
      bio: 'Niemand kennt sein Gesicht. Dreifachsprung und Konter aus dem Schatten.' },
    { id: 'pixel', name: 'Pixelprinzessin', tag: 'Combo-Queen', color: '#ff5fb4',
      skin: { skin: '#f3c4a2', hair: '#ff8fd0', hairLong: 1, fringe: 1, shirt: '#ff5fb4', sleeves: 'short', stripe: '#ffffff', stripeY: 3, pants: '#7a2a6a', shoes: '#ffffff', headset: '#ffffff', headsetGlow: '#ff5fb4', eyes: '#8a3ad8', crown: '#9ef7ff' },
      st: { weight: 0.82, run: 7.6, air: 5.9, jump: 15, grav: 0.55, fall: 10.5, jumps: 2, power: 0.95 }, nb: 'heart', up: 'spin', down: 'bomb',
      bio: 'Schwebt elegant über die Insel und verteilt Herzen – mit Rückstoß.' },
    { id: 'ottokar', name: 'Opa Ottokar', tag: 'Retro-Legende', color: '#6fa86a',
      skin: { skin: '#e2b08e', hair: '#d8d8d8', shirt: '#4c7a48', jacket: '#6b5a3e', pants: '#5a5a62', shoes: '#3a2614', beard: '#e8e8e8', glasses: '#1a1a1a', eyes: '#5a7aa0', brows: '#cfcfcf' },
      st: { weight: 1.12, run: 6.8, air: 4.8, jump: 14, grav: 0.6, fall: 12, jumps: 2, power: 1.08 }, nb: 'boomer', up: 'rocket', down: 'pound',
      bio: 'Hat schon gezockt, als Pixel noch groß waren. Sein Gebiss kommt immer zurück.' },
    { id: 'lag', name: 'Lag-Lukas', tag: 'Glitch-Experte', color: '#1fe0c8',
      skin: { skin: '#d6a07a', hair: '#1fe0c8', fringe: 1, shirt: '#16263a', logo: '#1fe0c8', logo2: '#ff2bd6', pants: '#0f1a28', shoes: '#1fe0c8', glasses: '#1fe0c8', eyes: '#ff2bd6', glitch: '#1fe0c8', gloves: '#ff2bd6' },
      st: { weight: 0.95, run: 7.8, air: 5.2, jump: 15, grav: 0.64, fall: 12.5, jumps: 2, power: 1.0 }, nb: 'cube', up: 'teleport', down: 'bomb',
      bio: 'Sein Internet ist so schlecht, dass er durch Wände ruckelt.' },
    { id: 'ronja', name: 'Ragequit Ronja', tag: 'Wutausbruch', color: '#ff3b3b',
      skin: { skin: '#f0bf9a', hair: '#d8401c', hairLong: 1, shirt: '#2a2a2a', logo: '#ff3b3b', jacket: '#b02020', pants: '#1c1c2c', shoes: '#ff3b3b', headset: '#ff3b3b', headsetGlow: '#ffffff', mic: 1, eyes: '#2f9a4a', brows: '#a02a10' },
      st: { weight: 1.0, run: 8.0, air: 5.0, jump: 14.5, grav: 0.66, fall: 13.5, jumps: 2, power: 1.1 }, nb: 'pad', up: 'spin', down: 'pound',
      bio: 'Verliert sie, fliegt der Controller. Gewinnt sie – fliegst du.' },
    { id: 'captain', name: 'Captain Chat', tag: 'Kosmischer Mod', color: '#3aa0ff',
      skin: { skin: '#e8b090', shirt: '#e8eef8', stripe: '#3aa0ff', stripeY: 4, logo: '#3aa0ff', logo2: '#ffffff', pants: '#c8d2e2', shoes: '#3a4a6a', gloves: '#3a4a6a', helmet: '#f2f6ff', hair: '#3a2a1a', belt: '#3aa0ff', scarf: '#ff8a1f' },
      st: { weight: 1.05, run: 7.0, air: 5.0, jump: 14.5, grav: 0.52, fall: 10, jumps: 2, power: 1.02 }, nb: 'bubble', up: 'rocket', down: 'counter',
      bio: 'Moderiert den Chat aus dem Orbit. Schwebt lange und bannt mit Blasen.' },
    // Level-Skins: werden ab einem bestimmten Level von selbst freigeschaltet
    { id: 'neon', name: 'Neon-Nina', tag: 'Leuchtet im Dunkeln', lvl: 10, color: '#39ff9a',
      skin: { skin: '#f0c4a0', hair: '#39ff9a', hairLong: 1, shirt: '#101820', logo: '#39ff9a', pants: '#1a2a30', shoes: '#39ff9a', headset: '#39ff9a', headsetGlow: '#ffffff', eyes: '#39ff9a' },
      st: { weight: 0.85, run: 8.4, air: 5.8, jump: 15.4, grav: 0.56, fall: 11, jumps: 2, power: 0.95 }, nb: 'heart', up: 'spin', down: 'bomb',
      bio: 'Ihr Stream läuft mit 240 Hz. Ihre Schläge auch.' },
    { id: 'brezel', name: 'Brezel-Bernd', tag: 'Bäckermeister', lvl: 15, color: '#c88a3a',
      skin: { skin: '#e8b08a', hair: '#5a3a1a', shirt: '#ffffff', jacket: '#ffffff', pants: '#3a3a3a', shoes: '#3a2614', beard: '#5a3a1a', helmet: '#ffffff', eyes: '#4a3a2a' },
      st: { weight: 1.2, run: 6.6, air: 4.4, jump: 13.6, grav: 0.64, fall: 12.8, jumps: 2, power: 1.14 }, nb: 'lob', up: 'rocket', down: 'pound',
      bio: 'Wirft frische Brezeln. Heiß und mit Rückstoß.' },
    { id: 'frost', name: 'Frost-Freya', tag: 'Eiskalt', lvl: 20, color: '#7ad8ff',
      skin: { skin: '#f6dcd0', hair: '#eaf6ff', hairLong: 1, shirt: '#3a8ad0', jacket: '#7ad8ff', pants: '#1a3a6a', shoes: '#eaf6ff', eyes: '#7ad8ff', crown: '#bff0ff' },
      st: { weight: 0.9, run: 7.8, air: 5.4, jump: 15, grav: 0.58, fall: 11.5, jumps: 2, power: 1 }, nb: 'bubble', up: 'teleport', down: 'counter',
      bio: 'Friert jeden Chat ein. Auch dich.' },
    { id: 'turbo', name: 'Turbo-Tim', tag: 'Speedrunner', lvl: 25, color: '#ffd21f',
      skin: { skin: '#d8a07a', hair: '#ffd21f', fringe: 1, shirt: '#ff3b1f', stripe: '#ffd21f', stripeY: 3, pants: '#2a2a2a', shoes: '#ffd21f', glasses: '#1a1a1a', eyes: '#3a6aff' },
      st: { weight: 0.84, run: 9.2, air: 5.6, jump: 15.4, grav: 0.68, fall: 13.5, jumps: 2, power: 0.92 }, nb: 'bolt', up: 'teleport', down: 'counter',
      bio: 'Rennt schneller, als der Timer zählen kann.' },
    { id: 'ritter', name: 'Ritter Rudi', tag: 'Blechbüchse', lvl: 30, color: '#b8c0cc',
      skin: { skin: '#e2b08e', shirt: '#9aa4b2', jacket: '#b8c0cc', pants: '#6a7280', shoes: '#4a505a', helmet: '#c8d0dc', gloves: '#6a7280', belt: '#c8a030', eyes: '#3a4a6a' },
      st: { weight: 1.3, run: 6.2, air: 4.2, jump: 13.4, grav: 0.64, fall: 13, jumps: 2, power: 1.18 }, nb: 'lob', up: 'rocket', down: 'pound',
      bio: 'Schwer wie ein Kühlschrank, trifft wie ein Kühlschrank.' },
    { id: 'geist', name: 'Geister-Greta', tag: 'Spukt im Stream', lvl: 35, color: '#e6e6ff',
      skin: { skin: '#e6e6ff', hair: '#ffffff', hairLong: 1, shirt: '#c8c8f0', pants: '#a8a8e0', shoes: '#e6e6ff', eyes: '#5a3aff', mask: '#ffffff', maskEyes: '#5a3aff' },
      st: { weight: 0.78, run: 7.6, air: 6, jump: 15.6, grav: 0.5, fall: 10, jumps: 3, power: 0.94 }, nb: 'star', up: 'teleport', down: 'bomb',
      bio: 'Schwebt durch Wände und lacht dabei.' },
    { id: 'dj', name: 'DJ Dröhn', tag: 'Bass-Boost', lvl: 40, color: '#ff2bd6',
      skin: { skin: '#c8885a', hair: '#1a1a1a', shirt: '#1a0a2a', logo: '#ff2bd6', logo2: '#1fe0c8', pants: '#2a1a3a', shoes: '#ff2bd6', headset: '#ff2bd6', headsetGlow: '#1fe0c8', glasses: '#1fe0c8', eyes: '#ffffff' },
      st: { weight: 1, run: 7.8, air: 5.2, jump: 15, grav: 0.62, fall: 12.5, jumps: 2, power: 1.04 }, nb: 'pad', up: 'spin', down: 'pound',
      bio: 'Wenn der Bass droppt, fliegen alle.' },
    { id: 'drache', name: 'Drachen-Dana', tag: 'Feuerspuckerin', lvl: 50, color: '#ff6a1f',
      skin: { skin: '#f0bf9a', hair: '#ff3b1f', hairLong: 1, shirt: '#2a1a1a', jacket: '#ff6a1f', pants: '#3a1a10', shoes: '#ffb02e', horns: '#ffb02e', eyes: '#ffb02e', gloves: '#ff6a1f' },
      st: { weight: 1.06, run: 7.6, air: 5.2, jump: 14.8, grav: 0.6, fall: 12.5, jumps: 2, power: 1.1 }, nb: 'lob', up: 'rocket', down: 'bomb',
      bio: 'Ihr Lieblingsessen: brennende Gegner.' },
    { id: 'kosmo', name: 'Kosmo-Kai', tag: 'Weltraum-Gamer', lvl: 60, color: '#7a5aff',
      skin: { skin: '#d6a07a', shirt: '#1a1040', stripe: '#7a5aff', stripeY: 4, logo: '#ffd84a', pants: '#120a2a', shoes: '#7a5aff', helmet: '#d8d0ff', gloves: '#7a5aff', eyes: '#ffd84a' },
      st: { weight: 0.95, run: 7.4, air: 5.4, jump: 15.4, grav: 0.48, fall: 9.8, jumps: 3, power: 1 }, nb: 'star', up: 'teleport', down: 'counter',
      bio: 'Springt so hoch, dass er manchmal in der Umlaufbahn landet.' },
    { id: 'goldi', name: 'Goldene Gabi', tag: 'Legende', lvl: 75, color: '#ffc82e',
      skin: { skin: '#f3c4a2', hair: '#ffe27a', hairLong: 1, shirt: '#ffc82e', jacket: '#fff1b0', pants: '#c89a1a', shoes: '#ffffff', crown: '#ffd84a', eyes: '#c8641a', headset: '#ffd84a', headsetGlow: '#ffffff' },
      st: { weight: 1, run: 8, air: 5.4, jump: 15.2, grav: 0.6, fall: 12, jumps: 2, power: 1.08 }, nb: 'star', up: 'rocket', down: 'pound',
      bio: 'Nur wer Level 75 schafft, darf mit ihr kämpfen.' }
  ];

  // Vorlage für eigene Skins (64×64-PNG)
  const CUSTOM = { id: 'custom', name: 'Eigener Skin', tag: 'Dein Skin', color: '#ffffff',
    st: { weight: 1.0, run: 7.8, air: 5.2, jump: 15, grav: 0.62, fall: 12.5, jumps: 2, power: 1.0 }, nb: 'bolt', up: 'rocket', down: 'counter',
    bio: 'Lade deinen eigenen Skin als 64×64-PNG.' };

  const KITS = Object.keys(SPECIALS);

  function buildSkins() {
    ROSTER.forEach((c, i) => { c.skinObj = SF.Skins.makeSkin(SF.Skins.paintHuman(c.skin, 1234 + i * 977), { slim: !!c.skin.hairLong }); });
    CUSTOM.skinObj = SF.Skins.makeSkin(SF.Skins.paintHuman({ skin: '#c89070', hair: '#3a2a1a', shirt: '#30b0a8', pants: '#3a3aa0', shoes: '#555555', eyes: '#4a4aff' }, 77), { slim: false });
  }

  // Grundposen
  function basePose(f, t) {
    const s = f.state, v = Math.abs(f.vx);
    if (s === 'run') {
      const ph = f.animT * 0.33 * Math.max(0.6, v / f.st.run);
      const a = Math.sin(ph) * 0.95;
      return { na: -a, fa: a, nl: a, fl: -a, lean: 0.18, bob: -Math.abs(Math.cos(ph)) * 4, head: 0.05 };
    }
    if (s === 'walk') { const ph = f.animT * 0.2, a = Math.sin(ph) * 0.5; return { na: -a, fa: a, nl: a, fl: -a, lean: 0.05 }; }
    if (s === 'crouch') return { na: 0.5, fa: 0.3, nl: 1.0, fl: -0.6, lean: 0.55, bob: 20 };
    if (s === 'shield') return { na: 1.2, fa: 1.0, nl: 0.25, fl: -0.25, lean: -0.05, bob: 4 };
    if (s === 'air' || s === 'helpless') {
      if (s === 'helpless') { const w = Math.sin(f.animT * 0.4) * 0.3; return { na: 2.9 + w, fa: 2.8 - w, nl: 0.3, fl: -0.4, lean: -0.1 }; }
      const up = f.vy < 0;
      return up ? { na: 2.6, fa: -0.6, nl: 0.9, fl: -0.2, lean: 0.05 } : { na: 1.2, fa: -1.0, nl: 0.3, fl: -0.5, lean: -0.05 };
    }
    if (s === 'hitstun' || s === 'tumble') { const w = Math.sin(f.animT * 0.8); return { na: 2.4 + w * 0.6, fa: -2.2 + w * 0.6, nl: 0.8 - w * 0.5, fl: -0.7 + w * 0.5, lean: -0.4, head: -0.3 }; }
    if (s === 'ledge') return { na: 3.0, fa: 2.9, nl: 0.15, fl: -0.1, lean: 0 };
    if (s === 'landing') return { na: 0.4, fa: -0.4, nl: 0.7, fl: -0.5, lean: 0.35, bob: 12 };
    if (s === 'dodge') return { na: 0.6, fa: 0.6, nl: 1.2, fl: -0.9, lean: 0.5, bob: 14 };
    if (s === 'shieldbreak') { const w = Math.sin(f.animT * 0.15) * 0.25; return { na: 0.2, fa: -0.2, lean: 0.3 + w, head: 0.4 + w, bob: 6 }; }
    if (s === 'taunt') { const w = Math.sin(f.animT * 0.3); return { na: 2.8 + w * 0.3, fa: -2.8 - w * 0.3, nl: 0.2 * w, fl: -0.2 * w, head: -0.2, bob: -Math.abs(w) * 8 }; }
    // idle
    const br = Math.sin(f.animT * 0.06);
    return { na: 0.12 + br * 0.05, fa: -0.12 - br * 0.05, nl: 0.06, fl: -0.06, bob: br * 1.5, head: br * 0.03 };
  }

  SF.Fighters = { ROSTER, CUSTOM, MOVES, SPECIALS, KITS, buildSkins, basePose };
})(window.SF);
