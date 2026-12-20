// Streamer Fighter – Geheim-Codes im Shop (z. B. für Social Media)
// Jeder Code geht pro Spieler nur einmal. Die Codes stehen hier nicht im Klartext, sondern als SHA-256 von "sf:" + CODE.
// Neuen Code hinzufügen:  node scripts/code-hash.js MEINCODE   -> den ausgegebenen Wert unten eintragen.
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  // h = Hash, coins = Münzen, until = letzter gültiger Tag (JJJJ-MM-TT) oder leer, note = nur für uns (wird nicht angezeigt)
  const CODES = [
    // Normale Codes (vom kleinsten zum besten)
    { h: 'ed360bb06ae4db78fa327421206879fdd34edded6c2c17886e7ce3abec3d9509', coins: 50, until: '', note: '50 Münzen' },
    { h: '7bb7f33fff1a5384766cfba70335e53538d2bbbead1347ffd7350b3a6836fd87', coins: 100, until: '', note: '100 Münzen' },
    { h: '90e3a55ca343c3f26f0440eb757fc2e5338b4313ebcfa0152192fb0ae6cadd2a', coins: 250, until: '', note: '250 Münzen' },
    { h: 'ae7d82d1d96f85d15bac5f40ac15663506fa04be9cb0a6bad1801b47fdc10384', coins: 500, until: '', note: '500 Münzen' },
    { h: '6b53ddae005d311ef3d9c109b3189c225287a8092418fa202ae21421a64ab164', coins: 1000, until: '', note: '1.000 Münzen' },
    { h: 'f2b95ba945aa85c0a434e084bfec73cfbbff3e52c6030cc718ff2dc0ce297c37', coins: 2500, until: '', note: '2.500 Münzen' },
    { h: 'e7bbca69346b7db011746ec876ade961e9ef46c316cbbe08d318c809faa594bc', coins: 5000, until: '', note: '5.000 Münzen' },
    // TikTok-Codes (Dez. 2026)
    { h: '8639fcf7a5f107e2b719febf420748d2c5a9b40fb3e89bd239959c4eac665ae0', coins: 25, until: '', note: 'TikTok, 25 Münzen' },
    { h: 'da342fbc7115c6575f0faf4ff023e39bcad43ccb31beaa0e65975e9b224ba254', coins: 75, until: '', note: 'TikTok, 75 Münzen' },
    { h: 'cf067faed795c9c5ffc685070ab3e4fff8a97514102a1f8afd1a363685f4e2c0', coins: 150, until: '', note: 'TikTok, 150 Münzen' },
    { h: '23de861e3cd07241be59c5868af96c28fd9389b09c8a3a876ce112db845731bf', coins: 300, until: '', note: 'TikTok, 300 Münzen' },
    { h: '4d83a0d0f0c763415c9d2c314e4f97d1416dd79c874522c123001414e0d0fcc9', coins: 400, until: '', note: 'TikTok, 400 Münzen' },
    { h: 'a0f0616df7c802383e59c7b928d43d764dc45e542583af82610e990f48c1121c', coins: 750, until: '', note: 'TikTok, 750 Münzen' },
    { h: '20ccf451f83eb297bf3f7dc9d1c7ccfe49dc8dbdfbbf6c18c3f08bff31512fda', coins: 1500, until: '', note: 'TikTok, 1.500 Münzen' },
    { h: '49eb8c3705bc70c827859a98c29eab4f3db50620dcf1de7e2404a883291a2294', coins: 2000, until: '', note: 'TikTok, 2.000 Münzen' },
    { h: 'dcbb7657729d0807371c5b554653b1b2e1225a2f9717f8f0badf3420bd227b7a', coins: 3000, until: '', note: 'TikTok, 3.000 Münzen' },
    { h: '5d0dc94122cdcca5c098db69007d7d1623432803cbc14dc17754860bce45fdf8', coins: 10000, until: '', note: 'TikTok, 10.000 Münzen' },
    // Titel-Codes: geben einen Titel neben dem Namen (bleibt für immer). Zum Abschalten später: off: true setzen.
    { h: '1cad556e48d33df2f10d0d65085bdc0cea13b3ba68a45d7de26a190a8b6a5b58', coins: 0, title: 'OG', until: '', off: false, note: 'OG-Titel' },
    // Admin-Code: macht das Profil für immer zum Admin (pro Profil nur einmal einlösbar, geheim halten!)
    { h: '1e53cef3f337b23df8d9f9e3c5e574116e03bde2e1ae9937d1394c69500ed5de', coins: 0, admin: true, off: true, until: '', note: 'Admin-Code (abgeschaltet, schon vergeben)' }
  ];

  const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9ÄÖÜ]/g, '').slice(0, 32);
  async function sha(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  }
  // Ergebnis: { ok: true, coins } oder { ok: false, msg }
  async function redeem(input) {
    const code = norm(input);
    if (code.length < 2) return { ok: false, msg: 'Bitte gib einen Code ein.' };
    if (!(window.crypto && crypto.subtle)) return { ok: false, msg: 'Codes gehen in diesem Browser leider nicht.' };
    const h = await sha('sf:' + code), c = CODES.find(k => k.h === h);
    if (!c) return { ok: false, msg: 'Diesen Code gibt es nicht. Schau nochmal genau hin!' };
    if (c.admin && SF.Profile.p.admin) return { ok: false, msg: 'Du bist schon Admin! Das Admin-Menü findest du unter Einstellungen.' };
    if (c.off) return { ok: false, msg: c.admin ? 'Dieser Code ist limitiert und schon vergeben.' : 'Diesen Code gibt es leider nicht mehr.' };
    const p = SF.Profile.p; if (!p.codes || typeof p.codes !== 'object') p.codes = {};
    if (p.codes[h] || (c.admin && p.admin)) return { ok: false, msg: c.admin ? 'Du bist schon Admin! Das Admin-Menü findest du unter Einstellungen.' : 'Diesen Code hast du schon eingelöst.' };
    if (c.admin) { p.codes[h] = Date.now(); p.admin = true; p.adminEver = true; SF.Profile.save(); return { ok: true, coins: 0, admin: true }; }
    if (c.until) { const d = new Date(), today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if (today > c.until) return { ok: false, msg: 'Dieser Code ist leider abgelaufen.' }; }
    p.codes[h] = Date.now(); p.coins += c.coins;
    if (c.title) { p.titles = Array.isArray(p.titles) ? p.titles : []; if (!p.titles.includes(c.title)) p.titles.push(c.title); }
    SF.Profile.save();
    return { ok: true, coins: c.coins, title: c.title || '' };
  }
  SF.Codes = { redeem };
})(window.SF);
