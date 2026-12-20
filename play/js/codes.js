// Streamer Fighter – Geheim-Codes im Shop (z. B. für Social Media)
// Jeder Code geht pro Spieler nur einmal. Die Codes stehen hier nicht im Klartext, sondern als SHA-256 von "sf:" + CODE.
// Neuen Code hinzufügen:  node scripts/code-hash.js MEINCODE   -> den ausgegebenen Wert unten eintragen.
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  // h = Hash, coins = Münzen, until = letzter gültiger Tag (JJJJ-MM-TT) oder leer, note = nur für uns (wird nicht angezeigt)
  const CODES = [
    { h: '7bb7f33fff1a5384766cfba70335e53538d2bbbead1347ffd7350b3a6836fd87', coins: 100, until: '', note: 'Beispiel-Code, 100 Münzen' },
    // Admin-Modus: öffnet das Admin-Menü (geheim halten! geht beliebig oft)
    { h: '1e53cef3f337b23df8d9f9e3c5e574116e03bde2e1ae9937d1394c69500ed5de', coins: 0, admin: true, until: '', note: 'Admin-Code' }
  ];

  const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9ÄÖÜ]/g, '').slice(0, 32);
  async function sha(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  }
  // Ergebnis: { ok: true, coins } oder { ok: false, msg }
  async function redeem(input) {
    const code = norm(input);
    if (code.length < 3) return { ok: false, msg: 'Bitte gib einen Code ein.' };
    if (!(window.crypto && crypto.subtle)) return { ok: false, msg: 'Codes gehen in diesem Browser leider nicht.' };
    const h = await sha('sf:' + code), c = CODES.find(k => k.h === h);
    if (!c) return { ok: false, msg: 'Diesen Code gibt es nicht. Schau nochmal genau hin!' };
    const p = SF.Profile.p; if (!p.codes || typeof p.codes !== 'object') p.codes = {};
    if (c.admin) { p.admin = true; p.adminEver = true; SF.Profile.save(); return { ok: true, coins: 0, admin: true }; }
    if (p.codes[h]) return { ok: false, msg: 'Diesen Code hast du schon eingelöst.' };
    if (c.until) { const d = new Date(), today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if (today > c.until) return { ok: false, msg: 'Dieser Code ist leider abgelaufen.' }; }
    p.codes[h] = Date.now(); p.coins += c.coins;
    SF.Profile.save();
    return { ok: true, coins: c.coins };
  }
  SF.Codes = { redeem };
})(window.SF);
