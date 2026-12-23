// Stream Fighter – Computergegner (Stufe 1–9)
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const { Stage } = SF.World;
  const R = Math.random;

  function nearestFoe(f, G) {
    let best = null, bd = Infinity;
    for (const o of G.fighters) {
      if (o === f || !o.alive() || o.state === 'respawn') continue;
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  function think(f, G) {
    const ai = f.ai || (f.ai = { wait: 0, hold: null, holdT: 0, upB: false, charge: 0, shieldT: 0 });
    const lvl = f.cpu, inp = { x: 0, y: 0, attack: 0, special: 0, special2: 0, shield: 0, ultra: 0, jump: 0 };
    const M = Stage.main;
    const st = f.state;
    if (f.ground || st === 'ledge') ai.upB = false;

    // Aufladen halten
    if (ai.charge > 0) { ai.charge--; inp.attack = 1; inp.x = ai.hold ? ai.hold.x : 0; inp.y = ai.hold ? ai.hold.y : 0; f.in = inp; return; }
    if (ai.shieldT > 0) { ai.shieldT--; inp.shield = 1; f.in = inp; return; }

    // ---------- Zurück auf die Insel ----------
    const off = !f.ground && (f.x < M.x0 - 6 || f.x > M.x1 + 6 || f.y > 10);
    if (off && (st === 'air' || st === 'helpless' || st === 'hitstun')) {
      const toStage = f.x < 0 ? 1 : -1;
      const ledgeX = toStage > 0 ? M.x0 : M.x1, distX = Math.abs(f.x - ledgeX);
      inp.x = toStage;
      if (st === 'air') {
        if (f.vy > -1 && f.y > -60 && f.jumps > 0 && !f.pin.jump && R() < 0.3 + lvl * 0.055) inp.jump = 1;
        else if (f.jumps === 0 && !f.sideB && distX > 260 && f.y < 60 && R() < 0.3) { inp.special = 1; inp.x = toStage; }
        else if (f.jumps === 0 && !ai.upB && f.vy > 0 && (f.y > -30 || distX > 200)) { inp.special = 1; inp.y = -1; inp.x = toStage * (distX > 100 ? 0.8 : 0.2); ai.upB = true; }
      }
      if (st !== 'helpless' && f.y < -80 && distX < 120 && R() < 0.02 * lvl) inp.x = toStage; // ruhig landen
      f.in = inp; return;
    }

    // ---------- An der Kante ----------
    if (st === 'ledge') {
      if (f.t > 12 + (10 - lvl) * 4) {
        const c = R();
        if (c < 0.4) inp.x = -f.ledge.side; else if (c < 0.7) inp.jump = 1; else inp.attack = 1;
      }
      f.in = inp; return;
    }

    // ---------- Raid kommt: Schild (je besser der Bot, desto öfter klappt es) ----------
    const raid = G.raids.find(r => r.owner !== f && !(r.wait > 0) && (f.x - r.x) * r.dir > 0 && Math.abs(f.x - r.x) < 175);
    if (raid && ai.raid !== raid) { ai.raid = raid; if (f.ground && f.cd.sh <= 0 && R() < 0.08 + lvl * 0.07) { ai.shieldT = 18; inp.shield = 1; f.in = inp; return; } }

    // ---------- Geschenk-Bombe von oben: Schild ----------
    const gift = G.projs.find(p => p.type === 'gift' && p.owner !== f && Math.abs(p.x - f.x) < p.R + 10 && f.y - p.y > 0 && f.y - p.y < 260);
    if (gift && ai.gift !== gift) { ai.gift = gift; if (f.ground && f.cd.sh <= 0 && R() < 0.06 + lvl * 0.06) { ai.shieldT = 24; inp.shield = 1; f.in = inp; return; } }

    // ---------- Reaktionszeit ----------
    if (ai.wait > 0) {
      ai.wait--;
      if (ai.hold) { inp.x = ai.hold.x; inp.y = ai.hold.y; inp.shield = ai.hold.shield || 0; }
      f.in = inp; return;
    }
    // Langsamer als früher (Spieler fanden die CPU zu stark); ab und zu kurz abgelenkt
    ai.wait = Math.max(3, Math.round(20 - lvl * 1.45 + R() * 6)) + (R() < 0.12 ? 8 + ((R() * 14) | 0) : 0);
    ai.hold = null;

    const t = nearestFoe(f, G);
    if (!t) { f.in = inp; return; }
    const dx = t.x - f.x, dy = t.y - f.y, adx = Math.abs(dx), face = Math.sign(dx) || 1;
    const tOff = !t.ground && (t.x < M.x0 || t.x > M.x1 || t.y > 20);

    // RAID!
    if (f.hype >= 100 && adx < 650 && (f.ground || f.y < 0) && R() < 0.5) { f.raidReq = true; f.in = inp; return; }
    // Ultra und Spezial 2 (wenn bereit)
    if (f.cd && f.cd.ul <= 0 && !tOff && adx < 420 && Math.abs(dy) < 200 && R() < 0.01 + lvl * 0.006) { inp.ultra = 1; f.dir = face; f.in = inp; return; }
    if (f.cd && f.cd.s2 <= 0 && f.ground && adx > 180 && adx < 700 && Math.abs(dy) < 80 && R() < 0.01 + lvl * 0.006) { inp.special2 = 1; inp.x = face; f.in = inp; return; }

    // Verteidigung
    const threat = (t.state === 'attack' || t.state === 'special') && t.move && t.move.hits && t.move.hits.length && t.mt < t.move.hits[0].f0 && adx < 130 && Math.abs(dy) < 120;
    const proj = G.projs.find(p => p.owner !== f && p.type !== 'mine' && Math.abs(p.x - f.x) < 140 && Math.abs(p.y - (f.y - 50)) < 70 && Math.sign(p.vx) === Math.sign(f.x - p.x));
    if ((threat || proj) && f.ground && R() < lvl * 0.045) {
      const c = R();
      if (c < 0.55) { ai.shieldT = 8 + ((R() * 10) | 0); inp.shield = 1; }
      else if (c < 0.8) { inp.shield = 1; inp.y = 1; }
      else inp.jump = 1;
      f.in = inp; return;
    }

    // Item benutzen / aufheben
    if (f.item) { if (adx < 420 && Math.abs(dy) < 160 && R() < 0.5) { inp.attack = 1; inp.x = face; inp.y = dy < -120 ? -1 : 0; } else inp.x = face; f.in = inp; return; }
    if (f.ground && R() < 0.6) {
      const it = G.items.find(i => !i.holder && !i.thrown && Math.abs(i.x - f.x) < 260 && Math.abs(i.y - f.y) < 40);
      if (it) { if (Math.abs(it.x - f.x) < 34 && it.type === 'bomb') inp.attack = 1; else inp.x = Math.sign(it.x - f.x); ai.hold = { x: inp.x, y: 0 }; f.in = inp; return; }
    }

    // ---------- Angriff ----------
    const close = adx < 78 + (f.st.power > 1.05 ? 6 : 0), vClose = Math.abs(dy) < 60;
    if (f.ground) {
      if (close && vClose) {
        inp.x = 0;
        if (f.dir !== face) inp.x = face * 0.4;
        const c = R(), killy = t.damage > 110 - lvl * 2;
        if (killy && c < 0.6) { inp.attack = 1; inp.x = face; ai.charge = Math.round(R() * 12 * (lvl / 9)); ai.hold = { x: face, y: 0 }; }
        else if (c < 0.35) inp.attack = 1;
        else if (c < 0.6) { inp.attack = 1; inp.x = face; }
        else if (c < 0.78) { inp.attack = 1; inp.y = 1; }
        else if (c < 0.9) { inp.special = 1; inp.y = 1; }
        else { inp.special = 1; inp.x = face; }
        f.in = inp; return;
      }
      if (adx < 90 && dy < -60 && dy > -170) { if (R() < 0.5) { inp.attack = 1; inp.y = -1; } else inp.jump = 1; f.in = inp; return; }
      if (adx < 120 && dy < -150) { inp.jump = 1; ai.hold = { x: face * 0.5, y: 0 }; f.in = inp; return; }
      // Fernkampf
      if (adx > 260 && Math.abs(dy) < 80 && R() < 0.04 + lvl * 0.015) { inp.special = 1; f.dir = face; f.in = inp; return; }
      // Annähern / Kantenwache
      let tx = t.x;
      if (tOff) tx = Math.max(M.x0 + 30, Math.min(M.x1 - 30, t.x));
      const d2 = tx - f.x;
      if (Math.abs(d2) > 40) inp.x = Math.sign(d2);
      if (f.x + inp.x * 40 < M.x0 + 20 || f.x + inp.x * 40 > M.x1 - 20) { if (f.ground === M) inp.x = 0; }
      if (f.ground !== M && dy > 60 && adx < 260 && R() < 0.4) { inp.y = 1; ai.hold = { x: 0, y: 0 }; ai.wait = 1; f.in = inp; f.pin.y = 0; return; }
      if (dy < -110 && adx < 240 && R() < 0.25) inp.jump = 1;
      if (adx > 200 && R() < 0.025 * lvl && !tOff) { inp.special = 1; inp.x = face; }
      ai.hold = { x: inp.x, y: 0 };
    } else {
      // In der Luft
      inp.x = Math.abs(dx) > 30 ? face : 0;
      if (adx < 95 && Math.abs(dy + 10) < 95) {
        if (dy < -55) { inp.attack = 1; inp.y = -1; }
        else if (dy > 55) { inp.attack = 1; inp.y = 1; }
        else if (f.dir === face) { inp.attack = 1; inp.x = face; }
        else if (R() < 0.6) { inp.attack = 1; inp.x = face; } // Rückwärtsangriff
        else inp.attack = 1;
      } else if (dy < -120 && f.jumps > 0 && f.vy > -2 && R() < 0.3) inp.jump = 1;
      else if (dy > 80 && f.vy > 0 && !tOff && R() < 0.5) { inp.y = 1; }
      // nicht von der Insel weg treiben
      if ((f.x < M.x0 + 40 && inp.x < 0) || (f.x > M.x1 - 40 && inp.x > 0)) if (!tOff || lvl < 6) inp.x = -inp.x;
      ai.hold = { x: inp.x, y: 0 };
    }
    // Fehler auf niedrigen Stufen
    // Fehler auf allen Stufen, unten mehr (Stufe 1: ca. 45 %, Stufe 9: ca. 13 %)
    if (R() < 0.49 - lvl * 0.04) { inp.attack = 0; inp.special = 0; inp.special2 = 0; inp.ultra = 0; }
    f.in = inp;
  }

  SF.AI = { think };
})(window.SF);
