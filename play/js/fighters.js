// Stream Fighter – Kämpfer-Roster, Angriffe und Animationen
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
  const ADMIN_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAHbklEQVR4AeyaX4jUVRTHz/zcXXd1Ny2rNdelJNOyEushLELUemglECoTraAglP4J0UM9GGEvRdSLSYGBPViUYKQv9RD9gTIiLEWsVKyMxXTLtdVdd/afTfP5sWc4e/femd/OzLozoezXc+4533Puved378z9ze8XSYF/rZdfkcmHq6ZNz4CmyZMzzY1NGSTABgqkT+TW/pXsttVejCxYgGKSljOGyYby5fOFYlz7mApwrrfXjZeevnQM1xGyu7yk7fZTf6eUa3W1FSsTF2BocFAGzw9JzaRJMYrtcKxxTBZo3JzmmRl0bAC9FCQqAJOur6+P+xk6f15A3Mj+N6W2TsAv2zfLD9teFyTABrKUsvzpxH/vOJkqS8LhJIkKwIQBMawEpKJ3cCCe+LTr54sFxcCnvFJluSeu40lUACXXTqqRmtpabcaSq83E44b5Dxs+Y6pItWABTp09I4r00GBOV1tFzmoMg4r4Kgmhoa4uQ4Xy4bqHn5EFy1d5cfuTGyWUW+2M1eq0S4WbL1+bueX648MOYKhbuFpm3blOZmaxYuVaAZctul8AOsAHBy4xxAJ0H/AB62Nwtl1OndwglBNfxICAkqIbHxAm9O9PO+XkN1tj/NjZKOD0/o8EoAP1wyWGWM1DTgu1q7Q+dL7S+KS/dvnTGaA8JG3AgAE6wKegDchBLnJaYMMH0NU3YgUMXb1MmMzAgR1x3sk1tQL++e5daatvl8fubouBjg0fgEwMseSgnRR8ugP4FJAcv36xZcRXHbn/2vNOfP5g4PixEaPARiw5sJHTApuF+nIF4Out5o8vYw56rAz/d7r3nGz5ZPdwS2IdW86QVTSGHKpnzbk/a7N6jpBVmEBW5P64lwAYuvv7pa+vTxh4tp2hEKwGkG3n/twcOUdAyRWgP3vSU86Rr3fJgc8+lP7spz5Yu2adzJ7ZLC88ukJeefXZWMeGD8AlRuNtLp/N51eelXqcHi5Y6sSZLl0ZqeFCWHpResQBB3DMpcLoZw4dlh3bduYSvr1pvex6+an4oNM4vSHWsSkBLjHEkoNc6BbY8GFDRwLNgWRSAB1kr3oKmIljzoG9DNRALNC2K/EBa4+oLsBIxQeyy+yGRzbIPXfcLIffezNG1Nct8xcvgSI9XelYx6Z+uMQQSw6I5LTAhg8OuvrQLyTcviKqC6g0qFtwrxz6s0NSd62Okbl1mXRNmRXjhEyTpoVLU4rZD65PKYjt6OlO7Tt8NI7f+9sxsSAnvj0Hfx7hP97ZlVEcPdaecQfoti3X6i4vaTv3GaABdY0zVK0Kecnx/SWNc1QBBno6S0pogxkcsLZK00cVoNpWwNmWRSXVNLpp5UvxyUtlQ9PILRBdeqUoprbMEd13SE5e7FuLJKNJd3eLhcY0NDWNyE9e+rFQLlJzoMMFysWWBFG6u1NY9lYubntClqzaKIUkcfk64eqAfJxCvpq6yeJDKE65Ib9rj7jiLPviZZNw5Sx0EK60HKu7PG3DcQesbXw+qD+p9K4ArqxdEfnaSTuqVF7JK6BSJ5Z0XBdXQPF7f4bw2ZG00pXKu7gCfCtg78evybfbn4+vsM/PlVd7pV7ZpOOKPn/r8XiyVmrwV1s3yKdvPCSupDjKV261ylFH4UqbyNBAv/igp0BXKjfpPKKBdFpCSGd/CvPB8pN2NFG8Qv1GrXPnpUKYt/CWVMOUqWKBzfJbZkxPuWhuakj54PK07eNiU79Pzr2mNeWDcgtNXP0VvwV0oOMlLxZgvCpbLXkLrgC739GrZWJJx1mwAEkTVStv1C9C+ssQMjQpfgnCjwxxqsWe914gNAn7+0CIUy57R3c640Mov3JDftce8VCx/fsPUj7pkrVt+WqrVhmxjFtvWxP/MOrK0KQsL8SpFnukd3U+GZrEhbwb5EToQ2hsyg35XXt0cPemePn7pEvWNttF+WobL6l72pWh/pQX8rt279dgx/H2DHDJ/8d2xERdNLe0pkD70SMZHyy/2osSMVEXOkFOfj7opIlTfbyk7mlXhvpTXsjv2iPfFdb7fZ8Pm/W7CSe6Pdb+8/4ewNV3E2KzcP36bA7JV+yRA/tGbCOX77bt8z2ru7xytb0fguVKzldrqbnG+/H6uBaAx2ulFmC84wsWwC539LEMqBwroNSny4XGW7AAhRKw1y0snxVw34u7ZOm6zdL23Pux5C7S8tnnFjaep7/admPUXqr0FsCe9fkgC7XpPN97BPaukWJo2753QA4X+ng8JF1+KW1vAexZn2UcatNxPn8obqR99PsF5M0HuzLy8ZL4vAWwZ3098/skHdgrq1d4LJIc5YbeD4Sk7c9bAJY9e7WQJFGpK4AcEwlvAZJeQQZeiSuAcSWFtwD2Fx+2Q6hNJ5W4AvR+ICQZt8JbAHUmkZW4AkJ7X+12Xt4C6N2gJYZ03wqopvcLvHeD3OYCLURIcmfoe39Ai2XfI9D3CazkvQPlTpT03g3qhCmCDzrYsR6NNc5K9/k+bX3GH5JwbA5XD+19tVu+dwXY+32usgvrL/T+gHJ9klg7mGL0UmP+AwAA//+b+U7gAAAABklEQVQDAIZXOwFcFmUSAAAAAElFTkSuQmCC';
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
      bio: 'Nur wer Level 75 schafft, darf mit ihr kämpfen.' },
    // Neue Figuren (Version 1.9): mit einem Schlüssel oder ab einem Level
    { id: 'pirat', name: 'Piraten-Paula', tag: 'Kapitänin', color: '#e04a3a',
      skin: { skin: '#e8b088', hair: '#5a2a14', hairLong: 1, bandana: '#c8202a', patch: '#111111', shirt: '#f0ead8', jacket: '#7a1a22', pants: '#2a2430', shoes: '#3a2414', belt: '#d8a830', eyes: '#2f8a5a' },
      st: { weight: 1.04, run: 7.6, air: 5.1, jump: 14.8, grav: 0.61, fall: 12.4, jumps: 2, power: 1.07 }, nb: 'tnt', up: 'rocket', down: 'bomb',
      bio: 'Sucht den Schatz und findet immer nur Streit.' },
    { id: 'ninja', name: 'Ninja-Nico', tag: 'Lautlos', color: '#4a5a7a',
      skin: { skin: '#e2b08e', shirt: '#1a1e2a', pants: '#14161e', shoes: '#0c0e14', mask: '#1c2030', maskEyes: '#ffffff', belt: '#c8202a', scarf: '#c8202a', gloves: '#0c0e14' },
      st: { weight: 0.82, run: 9.0, air: 5.8, jump: 15.8, grav: 0.63, fall: 12.8, jumps: 3, power: 0.92 }, nb: 'star', up: 'teleport', down: 'counter',
      bio: 'War schon weg, bevor du ihn gesehen hast.' },
    { id: 'robo', name: 'Robo-Rita', tag: 'Version 2.0', color: '#7ad0e0',
      skin: { skin: '#a8b4c0', shirt: '#8a96a4', logo: '#4af0ff', logo2: '#ffffff', pants: '#5a6674', shoes: '#2a3440', visor: '#4af0ff', gloves: '#5a6674', eyes: '#4af0ff', belt: '#ffb02e', mouth: '#4a5664' },
      st: { weight: 1.18, run: 7.0, air: 4.6, jump: 14.2, grav: 0.64, fall: 13, jumps: 2, power: 1.1 }, nb: 'bolt', up: 'rocket', down: 'pound',
      bio: 'Braucht kein WLAN zum Gewinnen.' },
    { id: 'kuerbis', name: 'Kürbis-Karl', tag: 'Gruselig lecker', color: '#ff8a1a',
      skin: { skin: '#f0841e', jag: '#2a1408', mouth: '#2a1408', eyes: '#ffd23a', shirt: '#2a2a1e', pants: '#3a2a1a', shoes: '#1a120a', cape: '#1a0f24', gloves: '#4a8a2a', belt: '#4a8a2a' },
      st: { weight: 1.1, run: 7.1, air: 4.9, jump: 14.4, grav: 0.6, fall: 12, jumps: 2, power: 1.08 }, nb: 'fire', up: 'spin', down: 'bomb',
      bio: 'Hat das ganze Jahr Halloween.' },
    { id: 'panda', name: 'Panda-Paul', tag: 'Kuschelig stark', color: '#e8e8f0',
      skin: { skin: '#f4f4f6', ears: '#17171c', eyeRing: '#17171c', mouth: '#17171c', eyes: '#ffffff', shirt: '#17171c', belly: '#f4f4f6', pants: '#17171c', shoes: '#17171c', gloves: '#17171c' },
      st: { weight: 1.28, run: 6.5, air: 4.5, jump: 13.9, grav: 0.61, fall: 12.2, jumps: 2, power: 1.15 }, nb: 'lob', up: 'spin', down: 'pound',
      bio: 'Frisst Bambus und Gegner. Meistens Bambus.' },
    { id: 'vampir', name: 'Vampir-Viktor', tag: 'Nur Nachtstreams', color: '#b01a3a',
      skin: { skin: '#e4dce8', hair: '#14101a', fringe: 1, shirt: '#f0f0f4', jacket: '#1a1422', cape: '#8a1024', pants: '#1a1422', shoes: '#0c0a10', eyes: '#e0203a', mouth: '#a01a2a', brows: '#14101a' },
      st: { weight: 0.94, run: 7.9, air: 5.7, jump: 15.2, grav: 0.55, fall: 10.8, jumps: 3, power: 1.0 }, nb: 'star', up: 'teleport', down: 'counter',
      bio: 'Streamt nie bei Tageslicht. Aus Gründen.' },
    { id: 'hexe', name: 'Hexe Hilda', tag: 'Zaubertrank-Profi', color: '#8a4ad8',
      skin: { skin: '#a8d88a', hair: '#e07a1a', hairLong: 1, hat: '#241634', hatBand: '#ffb02e', shirt: '#3a2058', stripe: '#8a4ad8', stripeY: 7, pants: '#241634', shoes: '#14101a', eyes: '#ffd23a', mouth: '#4a7a3a' },
      st: { weight: 0.88, run: 7.5, air: 5.8, jump: 15.2, grav: 0.53, fall: 10.4, jumps: 2, power: 1.02 }, nb: 'cube', up: 'teleport', down: 'bomb',
      bio: 'Ihr Zauberspruch: Abo dalassen, sonst Frosch.' },
    { id: 'surfer', name: 'Surfer-Sven', tag: 'Immer locker', color: '#ffb84a',
      skin: { skin: '#d8965e', hair: '#ffe08a', fringe: 1, glasses: '#1a1a22', shirt: '#28b8c8', logo: '#ffffff', logo2: '#ff7a5a', sleeves: 'short', pants: '#ff7a5a', shoes: '#d8965e', eyes: '#2f7fd8' },
      st: { weight: 0.98, run: 8.0, air: 5.5, jump: 15, grav: 0.6, fall: 12, jumps: 2, power: 1.0 }, nb: 'bubble', up: 'spin', down: 'counter',
      bio: 'Fällt extra ins Wasser. Die Welle war einfach zu gut.' },
    { id: 'koch', name: 'Koch Kevin', tag: 'Scharf gewürzt', color: '#ff5a3a',
      skin: { skin: '#f0bc94', hair: '#3a2414', hat: '#ffffff', hatBand: '#d8d8e0', shirt: '#ffffff', stripe: '#d8d8e0', stripeY: 6, pants: '#2a2a34', shoes: '#1a1a20', scarf: '#e0303a', beard: '#3a2414', eyes: '#5a3a1a' },
      st: { weight: 1.14, run: 6.9, air: 4.7, jump: 14.1, grav: 0.62, fall: 12.5, jumps: 2, power: 1.12 }, nb: 'fire', up: 'rocket', down: 'pound',
      bio: 'Heute auf der Karte: Watschen mit Pommes.' },
    { id: 'fee', name: 'Feen-Fiona', tag: 'Glitzer überall', color: '#ff9af0', lvl: 18,
      skin: { skin: '#fbd8c4', hair: '#c88aff', hairLong: 1, crown: '#ffe680', shirt: '#ffb0ee', stripe: '#ffffff', stripeY: 9, cape: '#c8f4ff', sleeves: 'short', pants: '#ff8ae0', shoes: '#ffe680', eyes: '#8a4ad8' },
      st: { weight: 0.76, run: 7.8, air: 6.1, jump: 15.6, grav: 0.49, fall: 9.8, jumps: 3, power: 0.92 }, nb: 'heart', up: 'spin', down: 'counter',
      bio: 'Jeder Treffer glitzert noch drei Tage lang.' },
    { id: 'mumie', name: 'Mumien-Mia', tag: '3000 Jahre AFK', color: '#d8cca0', lvl: 28,
      skin: { skin: '#e0d4b0', wrap: '#b8a878', eyes: '#4affc8', mouth: '#5a4a2a', shirt: '#dccfa8', pants: '#d4c69c', shoes: '#c4b48a', gloves: '#c4b48a' },
      st: { weight: 1.08, run: 6.8, air: 5.0, jump: 14.6, grav: 0.57, fall: 11.4, jumps: 2, power: 1.09 }, nb: 'boomer', up: 'teleport', down: 'pound',
      bio: 'War kurz AFK. Kommt jetzt zurück.' },
    { id: 'hai', name: 'Hai-Hannes', tag: 'Bissig', color: '#5a9ac8', lvl: 38,
      skin: { skin: '#7aa8c8', belly: '#f0f6fa', mouth: '#ffffff', eyes: '#111111', brows: '#4a7a9a', horns: '#4a7a9a', shirt: '#6a9abc', pants: '#5a8aac', shoes: '#4a7a9a', gloves: '#4a7a9a' },
      st: { weight: 1.16, run: 7.7, air: 5.2, jump: 14.7, grav: 0.6, fall: 12.2, jumps: 2, power: 1.12 }, nb: 'boomer', up: 'spin', down: 'pound',
      bio: 'Im Wasser zu Hause, auf der Insel hungrig.' },
    { id: 'cyber', name: 'Cyber-Cem', tag: 'Aus dem Jahr 2099', color: '#ff2b8a', lvl: 45,
      skin: { skin: '#c88a62', hair: '#ff2b8a', fringe: 1, visor: '#ffe14a', shirt: '#14141e', stripe: '#ff2b8a', stripeY: 4, jacket: '#22223a', logo: '#4af0ff', pants: '#1a1a2a', shoes: '#ffe14a', gloves: '#ff2b8a', eyes: '#ffe14a' },
      st: { weight: 0.96, run: 8.7, air: 5.5, jump: 15.2, grav: 0.63, fall: 12.8, jumps: 2, power: 1.03 }, nb: 'cube', up: 'teleport', down: 'counter',
      bio: 'Kennt das Ergebnis schon. Spielt trotzdem.' },
    { id: 'wikinger', name: 'Wiki-Wotan', tag: 'Donnerbart', color: '#c8862a', lvl: 55,
      skin: { skin: '#eab890', hair: '#d8701a', beard: '#d8701a', horns: '#fff4d8', hat: '#8a929e', hatBand: '#d8a830', shirt: '#5a3a22', jacket: '#8a6a44', pants: '#3a3a44', shoes: '#5a3a22', belt: '#d8a830', gloves: '#5a3a22', eyes: '#3a7ac8' },
      st: { weight: 1.27, run: 6.7, air: 4.4, jump: 13.8, grav: 0.63, fall: 12.9, jumps: 2, power: 1.19 }, nb: 'bolt', up: 'rocket', down: 'pound',
      bio: 'Plündert keine Dörfer mehr, nur noch Ranglisten.' },
    // Admin-Kämpfer: für alle ab Level 100, mit festen Kräften (gear) und normalen Werten (st). Nur der echte Admin bekommt gearAdmin und stAdmin. Bleibt am Ende der Liste, steht in der Auswahl aber ganz vorn.
    { id: 'admin', name: 'God_knax', tag: 'Admin', lvl: 100, color: '#ff3b3b',
      gear: { atk: 'a_neth', spec: 's_tnt', spec2: 's_fire', shield: 'h_mirror', ultra: 'u_meteor' },
      gearAdmin: { atk: 'a_neth', spec: 's_tnt', spec2: 's_fire', shield: 'h_mirror', ultra: 'u_meteor' },
      skin: { skin: '#f3d4c4', hair: '#1a1214', shirt: '#eaf2f6', pants: '#2a4a7a', shoes: '#e8e0dc', eyes: '#1a1214' }, slim: true, png: ADMIN_PNG,
      st: { weight: 1.0, run: 7.8, air: 5.2, jump: 15, grav: 0.62, fall: 12.5, jumps: 2, power: 1.0 },
      stAdmin: { weight: 1.22, run: 8.7, air: 5.8, jump: 15.6, grav: 0.6, fall: 12.5, jumps: 3, power: 1.18 }, nb: 'star', up: 'teleport', down: 'bomb',
      bio: 'Der Chef persönlich. Kämpft immer mit seinen eigenen Kräften.' }
  ];

  // Vorlage für eigene Skins (64×64-PNG)
  const CUSTOM = { id: 'custom', name: 'Eigener Skin', tag: 'Dein Skin', color: '#ffffff',
    st: { weight: 1.0, run: 7.8, air: 5.2, jump: 15, grav: 0.62, fall: 12.5, jumps: 2, power: 1.0 }, nb: 'bolt', up: 'rocket', down: 'counter',
    bio: 'Lade deinen eigenen Skin als 64×64-PNG.' };

  const KITS = Object.keys(SPECIALS);

  function buildSkins() {
    ROSTER.forEach((c, i) => { c.skinObj = SF.Skins.makeSkin(SF.Skins.paintHuman(c.skin, 1234 + i * 977), { slim: !!c.skin.hairLong }); });
    ROSTER.forEach(c => { if (!c.png) return; const im = new Image(); im.onload = () => { c.skinObj = SF.Skins.makeSkin(im, { slim: !!c.slim }); }; im.src = c.png; }); // fertige Skin-Bilder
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
