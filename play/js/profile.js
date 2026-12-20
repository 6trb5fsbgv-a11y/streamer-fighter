// Streamer Fighter – Profil, Münzen, Spind (Inventar), Shop, Battle Pass, Tastenbelegung, Ranglisten
window.SF = window.SF || {};
(function (SF) {
  'use strict';

  // ---------- Speicher ----------
  const KEY = 'sf-profile';
  const mem = {};
  // Speichern läuft über das Konto-Modul (js/account.js), sonst direkt auf dem Gerät
  const store = (SF.Account && SF.Account.storage) || {
    get(k) { try { const v = localStorage.getItem(k); return v == null ? mem[k] : v; } catch (e) { return mem[k]; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* nur im Speicher */ } }
  };
  const hex = n => { const a = new Uint8Array(n); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; }); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); };

  // ---------- Länder (für Ranglisten) ----------
  const COUNTRIES = [
    ['DE', 'Deutschland', 1], ['AT', 'Österreich', 1], ['CH', 'Schweiz', 1], ['LI', 'Liechtenstein', 1], ['LU', 'Luxemburg', 1],
    ['NL', 'Niederlande', 1], ['BE', 'Belgien', 1], ['FR', 'Frankreich', 1], ['IT', 'Italien', 1], ['ES', 'Spanien', 1], ['PT', 'Portugal', 1],
    ['PL', 'Polen', 1], ['CZ', 'Tschechien', 1], ['SK', 'Slowakei', 1], ['HU', 'Ungarn', 1], ['SI', 'Slowenien', 1], ['HR', 'Kroatien', 1],
    ['DK', 'Dänemark', 1], ['SE', 'Schweden', 1], ['NO', 'Norwegen', 1], ['FI', 'Finnland', 1], ['GB', 'Großbritannien', 1], ['IE', 'Irland', 1],
    ['RO', 'Rumänien', 1], ['BG', 'Bulgarien', 1], ['GR', 'Griechenland', 1], ['RS', 'Serbien', 1], ['BA', 'Bosnien und Herzegowina', 1],
    ['UA', 'Ukraine', 1], ['TR', 'Türkei', 1], ['LT', 'Litauen', 1], ['LV', 'Lettland', 1], ['EE', 'Estland', 1],
    ['US', 'USA', 0], ['CA', 'Kanada', 0], ['BR', 'Brasilien', 0], ['MX', 'Mexiko', 0], ['AU', 'Australien', 0], ['JP', 'Japan', 0], ['XX', 'Anderes Land', 0]
  ];
  const countryName = c => (COUNTRIES.find(k => k[0] === c) || [c, c])[1];
  function guessCountry() {
    const l = (navigator.languages && navigator.languages[0]) || navigator.language || 'de-DE';
    const m = /-([A-Z]{2})$/i.exec(l); const c = m ? m[1].toUpperCase() : (l.startsWith('de') ? 'DE' : 'XX');
    return COUNTRIES.some(k => k[0] === c) ? c : 'XX';
  }

  // ---------- Tastenbelegung ----------
  const ACTIONS = [['l', 'Links'], ['r', 'Rechts'], ['u', 'Oben'], ['d', 'Unten'], ['jump', 'Springen'], ['attack', 'Angriff'], ['special', 'Spezial 1'], ['special2', 'Spezial 2'], ['shield', 'Schild'], ['ultra', 'Ultra'], ['inv', 'Inventar'], ['e1', 'Emote 1'], ['e2', 'Emote 2'], ['e3', 'Emote 3'], ['e4', 'Emote 4']];
  const DEFAULT_KEYS = {
    kb1: { l: ['KeyA'], r: ['KeyD'], u: ['KeyW'], d: ['KeyS'], jump: ['Space', 'KeyW'], attack: ['KeyJ', 'KeyF'], special: ['KeyK', 'KeyG'], special2: ['KeyU', 'KeyE'], shield: ['KeyL', 'ShiftLeft'], ultra: ['KeyO', 'KeyR'], inv: ['KeyI', 'Tab'], e1: ['Digit1'], e2: ['Digit2'], e3: ['Digit3'], e4: ['Digit4'] },
    kb2: { l: ['ArrowLeft'], r: ['ArrowRight'], u: ['ArrowUp'], d: ['ArrowDown'], jump: ['ArrowUp'], attack: ['Numpad1', 'Comma'], special: ['Numpad2', 'Period'], special2: ['Numpad4', 'KeyM'], shield: ['Numpad3', 'Slash'], ultra: ['Numpad5', 'KeyN'], inv: ['Numpad0', ''], e1: ['Numpad6'], e2: ['Numpad7'], e3: ['Numpad8'], e4: ['Numpad9'] }
  };
  const DEFAULT_MOUSE = { left: 'attack', right: 'special', middle: 'shield', aim: true };
  function keyName(code) {
    if (!code) return '—';
    const m = { Space: 'Leertaste', ShiftLeft: 'Shift links', ShiftRight: 'Shift rechts', ControlLeft: 'Strg links', ControlRight: 'Strg rechts', AltLeft: 'Alt', AltRight: 'Alt Gr',
      ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Comma: ',', Period: '.', Slash: '-', Minus: 'ß', Equal: '´', Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü', BracketRight: '+',
      Backslash: '#', IntlBackslash: '<', Backquote: '^', Enter: 'Enter', Tab: 'Tab', CapsLock: 'Feststell', Backspace: 'Rück' };
    if (m[code]) return m[code];
    if (code.startsWith('Key')) return code === 'KeyY' ? 'Z' : code === 'KeyZ' ? 'Y' : code.slice(3); // deutsche Tastatur
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'Num ' + code.slice(6).replace('Add', '+').replace('Subtract', '-').replace('Multiply', '*').replace('Divide', '/').replace('Decimal', ',').replace('Enter', 'Enter');
    return code;
  }

  // ---------- Kosmetik ----------
  const RARITY = { c: ['Gewöhnlich', '#c8d0dc', 250], r: ['Selten', '#4aa8ff', 500], e: ['Episch', '#c07cff', 900], l: ['Legendär', '#ffb02e', 1500] };
  // src: 'shop' (kaufbar) oder 'pass' (nur Battle Pass)
  const ITEMS = [
    { id: 'cap_red', kind: 'hat', name: 'Basecap Rot', r: 'c', src: 'shop' },
    { id: 'cap_blue', kind: 'hat', name: 'Basecap Blau', r: 'c', src: 'shop' },
    { id: 'cat', kind: 'hat', name: 'Katzenohren', r: 'r', src: 'shop' },
    { id: 'party', kind: 'hat', name: 'Partyhut', r: 'r', src: 'shop' },
    { id: 'antenna', kind: 'hat', name: 'Alien-Antennen', r: 'r', src: 'pass' },
    { id: 'tophat', kind: 'hat', name: 'Zylinder', r: 'e', src: 'shop' },
    { id: 'horns', kind: 'hat', name: 'Teufelshörner', r: 'e', src: 'shop' },
    { id: 'propeller', kind: 'hat', name: 'Propellermütze', r: 'e', src: 'pass' },
    { id: 'viking', kind: 'hat', name: 'Wikingerhelm', r: 'e', src: 'pass' },
    { id: 'halo', kind: 'hat', name: 'Heiligenschein', r: 'l', src: 'shop' },
    { id: 'crown', kind: 'hat', name: 'Krone', r: 'l', src: 'pass' },
    { id: 't_snow', kind: 'trail', name: 'Schneeflocken', r: 'c', src: 'shop' },
    { id: 't_pixels', kind: 'trail', name: 'Pixelregen', r: 'r', src: 'shop' },
    { id: 't_hearts', kind: 'trail', name: 'Herzchen', r: 'r', src: 'pass' },
    { id: 't_fire', kind: 'trail', name: 'Feuerspur', r: 'e', src: 'shop' },
    { id: 't_stars', kind: 'trail', name: 'Sternenstaub', r: 'e', src: 'pass' },
    { id: 't_rainbow', kind: 'trail', name: 'Regenbogen', r: 'l', src: 'shop' },
    { id: 't_gold', kind: 'trail', name: 'Goldrausch', r: 'l', src: 'pass' },
    { id: 'ti_rookie', kind: 'title', name: 'Neuling', r: 'c', src: 'free' },
    { id: 'ti_fighter', kind: 'title', name: 'Inselkämpfer', r: 'c', src: 'shop' },
    { id: 'ti_ice', kind: 'title', name: 'Eiskalt', r: 'r', src: 'shop' },
    { id: 'ti_chat', kind: 'title', name: 'Chat-Liebling', r: 'r', src: 'pass' },
    { id: 'ti_lava', kind: 'title', name: 'Lavaläufer', r: 'r', src: 'pass' },
    { id: 'ti_raid', kind: 'title', name: 'Raid-Boss', r: 'e', src: 'pass' },
    { id: 'ti_king', kind: 'title', name: 'Inselkönig', r: 'l', src: 'shop' },
    { id: 'ti_legend', kind: 'title', name: 'Legende', r: 'l', src: 'pass' },
    // ----- Kräfte: pow = Stärke 1 (schlecht) … 5 (sehr gut). Ohne Ausrüstung: „Standard“ (Stärke 3) -----
    { id: 'a_pool', kind: 'atk', name: 'Poolnudel', r: 'c', src: 'pass', pow: 1, desc: 'Kaum Schaden, schubst aber weit' },
    { id: 'a_wood', kind: 'atk', name: 'Holzschwert', r: 'c', src: 'shop', pow: 1, desc: 'Schwach, etwas mehr Reichweite' },
    { id: 'a_fist', kind: 'atk', name: 'Turbo-Fäuste', r: 'c', src: 'shop', pow: 2, desc: 'Sehr schnell, aber wenig Schaden' },
    { id: 'a_stone', kind: 'atk', name: 'Steinaxt', r: 'r', src: 'pass', pow: 3, desc: 'Mehr Schaden, dafür langsamer' },
    { id: 'a_iron', kind: 'atk', name: 'Eisenschwert', r: 'r', src: 'shop', pow: 3, desc: 'Solide, etwas mehr Reichweite' },
    { id: 'a_ice', kind: 'atk', name: 'Frostklinge', r: 'e', src: 'pass', pow: 4, desc: 'Friert Gegner kurz ein' },
    { id: 'a_fire', kind: 'atk', name: 'Feuerfaust', r: 'e', src: 'shop', pow: 4, desc: 'Viel Schaden und Rückstoß' },
    { id: 'a_neth', kind: 'atk', name: 'Sternenklinge', r: 'l', src: 'shop', pow: 5, desc: 'Stark, schnell, große Reichweite' },
    { id: 's_snow', kind: 'spec', name: 'Schneeball', r: 'c', src: 'pass', pow: 1, desc: 'Kleine Bälle, kaum Wirkung' },
    { id: 's_bubble', kind: 'spec', name: 'Chat-Blase', r: 'c', src: 'shop', pow: 2, desc: 'Langsam, aber groß' },
    { id: 's_bolt', kind: 'spec', name: 'Blitz-Stream', r: 'r', src: 'shop', pow: 3, desc: 'Schneller Blitz geradeaus' },
    { id: 's_star', kind: 'spec', name: 'Schatten-Stern', r: 'r', src: 'shop', pow: 3, desc: 'Bis zu drei Sterne auf einmal' },
    { id: 's_boomer', kind: 'spec', name: 'Gebiss-Bumerang', r: 'r', src: 'shop', pow: 3, desc: 'Fliegt zu dir zurück' },
    { id: 's_arrow', kind: 'spec', name: 'Pfeil und Bogen', r: 'e', src: 'pass', pow: 4, desc: 'Sehr schnell und weit' },
    { id: 's_fire', kind: 'spec', name: 'Feuerball', r: 'e', src: 'shop', pow: 4, desc: 'Großer Ball, viel Schaden' },
    { id: 's_tnt', kind: 'spec', name: 'Dynamit-Wurf', r: 'l', src: 'pass', pow: 5, desc: 'Explodiert – auch für dich gefährlich' },
    { id: 'h_leaf', kind: 'shield', name: 'Blätter-Schild', r: 'c', src: 'pass', pow: 1, desc: 'Bricht sehr schnell' },
    { id: 'h_wood', kind: 'shield', name: 'Holzschild', r: 'c', src: 'shop', pow: 2, desc: 'Etwas schwächer als normal' },
    { id: 'h_iron', kind: 'shield', name: 'Eisenschild', r: 'r', src: 'pass', pow: 3, desc: 'Hält mehr aus' },
    { id: 'h_slime', kind: 'shield', name: 'Schleim-Schild', r: 'e', src: 'pass', pow: 4, desc: 'Schleudert Angreifer weg' },
    { id: 'h_gold', kind: 'shield', name: 'Gold-Schild', r: 'e', src: 'shop', pow: 4, desc: 'Lädt sich sehr schnell auf' },
    { id: 'h_mirror', kind: 'shield', name: 'Spiegel-Schild', r: 'l', src: 'shop', pow: 5, desc: 'Wirft Geschosse zurück' },
    // ----- Ultra-Angriffe: sehr stark, lange Abklingzeit. Ohne Ausrüstung: „Hype-Welle“ -----
    { id: 'u_freeze', kind: 'ultra', name: 'Eiszeit', r: 'r', src: 'shop', pow: 3, desc: 'Friert alle Gegner kurz ein' },
    { id: 'u_quake', kind: 'ultra', name: 'Erdbeben', r: 'r', src: 'shop', pow: 3, desc: 'Schleudert alle am Boden hoch' },
    { id: 'u_tornado', kind: 'ultra', name: 'Tornado', r: 'e', src: 'shop', pow: 4, desc: 'Zieht Gegner in den Wirbel' },
    { id: 'u_laser', kind: 'ultra', name: 'Mega-Laser', r: 'e', src: 'shop', pow: 4, desc: 'Riesiger Strahl nach vorne' },
    { id: 'u_meteor', kind: 'ultra', name: 'Meteoritenregen', r: 'l', src: 'shop', pow: 5, desc: 'Feuerbrocken regnen auf alle' },
    // ----- Emotes: Sprechblasen im Kampf und in der Party-Lobby. src 'free' = hat jeder, 'level' = Level-Belohnung -----
    { id: 'e_hi', kind: 'emote', name: 'Hallo!', ico: '\uD83D\uDC4B', r: 'c', src: 'free' },
    { id: 'e_gg', kind: 'emote', name: 'GG', ico: '\uD83E\uDD1D', r: 'c', src: 'free' },
    { id: 'e_lol', kind: 'emote', name: 'LOL', ico: '\uD83D\uDE02', r: 'c', src: 'free' },
    { id: 'e_cry', kind: 'emote', name: 'Nein!', ico: '\uD83D\uDE2D', r: 'c', src: 'free' },
    { id: 'e_heart', kind: 'emote', name: 'Liebe', ico: '\u2764\uFE0F', r: 'c', src: 'shop' },
    { id: 'e_sleep', kind: 'emote', name: 'Langweilig', ico: '\uD83D\uDCA4', r: 'c', src: 'shop' },
    { id: 'e_eyes', kind: 'emote', name: 'Hmm …', ico: '\uD83D\uDC40', r: 'c', src: 'shop' },
    { id: 'e_fire', kind: 'emote', name: 'Zu heiß!', ico: '\uD83D\uDD25', r: 'r', src: 'shop' },
    { id: 'e_clown', kind: 'emote', name: 'Clown', ico: '\uD83E\uDD21', r: 'r', src: 'shop' },
    { id: 'e_rocket', kind: 'emote', name: "Ab geht's!", ico: '\uD83D\uDE80', r: 'r', src: 'shop' },
    { id: 'e_crown', kind: 'emote', name: 'König', ico: '\uD83D\uDC51', r: 'e', src: 'shop' },
    { id: 'e_party', kind: 'emote', name: 'Party!', ico: '\uD83C\uDF89', r: 'e', src: 'shop' },
    { id: 'e_cool', kind: 'emote', name: 'Cool', ico: '\uD83D\uDE0E', r: 'r', src: 'level' },
    { id: 'e_skull', kind: 'emote', name: 'RIP', ico: '\uD83D\uDC80', r: 'r', src: 'level' },
    { id: 'e_star', kind: 'emote', name: 'Star', ico: '\u2B50', r: 'e', src: 'level' },
    { id: 'e_brain', kind: 'emote', name: 'Big Brain', ico: '\uD83E\uDDE0', r: 'l', src: 'level' }
  ];
  const item = id => ITEMS.find(i => i.id === id);
  const price = it => RARITY[it.r][2];
  const KIND_NAME = { hat: 'Kopfbedeckung', trail: 'Spur', title: 'Titel', atk: 'Angriff', spec: 'Spezial-Attacke', shield: 'Schild', ultra: 'Ultra-Angriff', emote: 'Emote' };
  const POWER_KINDS = ['atk', 'spec', 'shield', 'ultra'];
  // Ausrüstungs-Plätze (Loadout): Platz -> Art der Gegenstände
  const SLOTS = [['atk', 'atk', 'Angriff'], ['spec', 'spec', 'Spezial 1'], ['spec2', 'spec', 'Spezial 2'], ['shield', 'shield', 'Schild'], ['ultra', 'ultra', 'Ultra']];
  const EMO_SLOTS = ['em1', 'em2', 'em3', 'em4'];
  const slotKind = s => { if (EMO_SLOTS.includes(s)) return 'emote'; const e = SLOTS.find(x => x[0] === s); return e ? e[1] : s; };
  // Werte der Kräfte für die Kampf-Engine
  const ATK = {
    a_pool: { dmg: 0.6, kb: 1.25, spd: 1.05, rng: 1.3, col: '#ff6ad5' },
    a_wood: { dmg: 0.85, kb: 0.9, spd: 1, rng: 1.1, col: '#b5884e' },
    a_fist: { dmg: 0.8, kb: 0.85, spd: 0.78, rng: 0.95, col: '#ffd9a0' },
    a_stone: { dmg: 1.1, kb: 1.05, spd: 1.12, rng: 1, col: '#9a9a9a' },
    a_iron: { dmg: 1.06, kb: 1.06, spd: 1, rng: 1.1, col: '#e6e6e6' },
    a_ice: { dmg: 1.05, kb: 1, spd: 0.95, rng: 1.1, stun: 1.3, col: '#9fe8ff' },
    a_fire: { dmg: 1.18, kb: 1.1, spd: 0.95, rng: 1, col: '#ff7a2e' },
    a_neth: { dmg: 1.22, kb: 1.16, spd: 0.92, rng: 1.2, col: '#8a6cff' }
  };
  const SPEC = { s_snow: 'snow', s_bubble: 'bubble', s_bolt: 'bolt', s_star: 'star', s_boomer: 'boomer', s_arrow: 'arrow', s_fire: 'fire', s_tnt: 'tnt' };
  // cd = Abklingzeit in Bildern (60 = 1 Sekunde) nach dem Loslassen
  const SHIELD = {
    h_leaf: { max: 70, regen: 0.12, drain: 0.34, take: 1.8, cd: 100, col: '#7ed957' },
    h_wood: { max: 90, regen: 0.14, drain: 0.3, take: 1.6, cd: 80, col: '#c9925a' },
    h_iron: { max: 125, regen: 0.14, drain: 0.26, take: 1.35, cd: 70, col: '#d8dde3' },
    h_slime: { max: 110, regen: 0.2, drain: 0.26, take: 1.3, bounce: 1, cd: 70, col: '#7cff6b' },
    h_gold: { max: 115, regen: 0.32, drain: 0.24, take: 1.4, cd: 35, col: '#ffd23e' },
    h_mirror: { max: 110, regen: 0.18, drain: 0.26, take: 1.4, reflect: 1, cd: 75, col: '#e9f7ff' }
  };
  const ULTRA = { u_freeze: 'freeze', u_quake: 'quake', u_tornado: 'tornado', u_laser: 'laser', u_meteor: 'meteor' };
  const gear = eq => { eq = eq || {}; return { atk: ATK[eq.atk] || null, spec: SPEC[eq.spec] || null, spec2: SPEC[eq.spec2] || null, shield: SHIELD[eq.shield] || null, ultra: ULTRA[eq.ultra] || null }; };
  // Abklingzeit in Sekunden (für die Anzeige im Shop und Inventar)
  function cdText(it) {
    const E = SF.Engine;
    if (!E) return '';
    let s = 0;
    if (it.kind === 'spec') s = E.specCD(SPEC[it.id]) / 60;
    else if (it.kind === 'shield') s = SHIELD[it.id].cd / 60;
    else if (it.kind === 'ultra') s = E.ULTRAS[ULTRA[it.id]].cd / 60;
    return s ? 'Abklingzeit ' + (Math.round(s * 10) / 10).toString().replace('.', ',') + ' s' : '';
  }

  // Kopfbedeckungen: Ursprung = Hals, Kopf oben bei y = -8*S, halbe Kopfbreite ~4.5*S
  const T = -8.7;
  function hatFn(id) {
    const now = () => performance.now() / 1000;
    const P = (ctx, S) => (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x * S, (T + y) * S, w * S, h * S); };
    const cap = col => (ctx, S, dir) => { const R = P(ctx, S); R(-4.7, -2.4, 9.4, 2.6, col); R(-4, -3.2, 8, 1, col); R(dir > 0 ? 2.6 : -8.6, -0.3, 6, 1.1, SF.tone(col, -0.3)); R(-1, -2, 2, 1.3, '#ffffff'); };
    const F = {
      cap_red: cap('#e0303a'), cap_blue: cap('#2f6fe0'),
      cat(ctx, S) { const R = P(ctx, S); for (const s of [-1, 1]) { const x = s < 0 ? -4.6 : 2; R(x, -1.6, 2.6, 1.8, '#3a3a44'); R(x + 0.4, -3, 1.8, 1.6, '#3a3a44'); R(x + 0.8, -4, 1, 1.1, '#3a3a44'); R(x + 0.8, -2.2, 1, 1.6, '#ff9ac8'); } },
      party(ctx, S) { const R = P(ctx, S); for (let i = 0; i < 6; i++) { const w = 7 - i * 1.1; R(-w / 2, -1.4 - i * 1.2, w, 1.25, i % 2 ? '#ffe14a' : '#ff4a9a'); } R(-1, -9.2, 2, 2, '#4af0ff'); },
      antenna(ctx, S) { const R = P(ctx, S), b = Math.sin(now() * 6) * 0.4; R(-2.6, -4.6, 0.6, 4.8, '#5ad85a'); R(2, -4.6, 0.6, 4.8, '#5ad85a'); R(-3.2 + b, -6, 1.8, 1.8, '#a0ff6a'); R(1.4 - b, -6, 1.8, 1.8, '#a0ff6a'); },
      tophat(ctx, S) { const R = P(ctx, S); R(-5.8, -1, 11.6, 1.3, '#1a1a20'); R(-3.8, -7, 7.6, 6.2, '#26262e'); R(-3.8, -2.4, 7.6, 1.2, '#c0203a'); R(-3.2, -6.6, 1, 4, 'rgba(255,255,255,0.12)'); },
      horns(ctx, S) { const R = P(ctx, S); for (const s of [-1, 1]) { const x = s < 0 ? -4.8 : 3.2; R(x, -1.6, 1.6, 1.8, '#c0202a'); R(x + s * 0.6, -3.2, 1.4, 1.8, '#d8303a'); R(x + s * 1.1, -4.6, 1.1, 1.6, '#ff4a4a'); } },
      propeller(ctx, S) { const R = P(ctx, S), w = 5.4 * Math.abs(Math.cos(now() * 14)) + 0.6; R(-4.7, -2.2, 3.2, 2.4, '#e0303a'); R(-1.5, -2.2, 3, 2.4, '#ffe14a'); R(1.5, -2.2, 3.2, 2.4, '#2f6fe0'); R(-4, -3, 8, 0.9, '#3ddc6a'); R(-0.3, -4.8, 0.6, 1.9, '#444'); R(-w / 2, -5.4, w, 0.7, '#ff4a9a'); },
      viking(ctx, S) { const R = P(ctx, S); R(-4.9, -2.6, 9.8, 2.8, '#9aa0aa'); R(-4, -3.4, 8, 1, '#b8bec8'); R(-0.5, -2.6, 1, 2.8, '#ffe14a'); for (const s of [-1, 1]) { const x = s < 0 ? -6.2 : 4.6; R(x, -2.6, 1.6, 1.4, '#fff4d8'); R(x + s * 0.5, -4.2, 1.3, 1.8, '#fff4d8'); R(x + s * 0.7, -5.4, 0.9, 1.4, '#ffffff'); } },
      halo(ctx, S) { const y = (T - 3.2 + Math.sin(now() * 3) * 0.3) * S; ctx.save(); ctx.strokeStyle = '#ffe680'; ctx.lineWidth = 1.1 * S; ctx.shadowColor = '#ffe14a'; ctx.shadowBlur = 3 * S; ctx.beginPath(); ctx.ellipse(0, y, 4.6 * S, 1.3 * S, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); },
      crown(ctx, S) { const R = P(ctx, S); R(-4.9, -2, 9.8, 2.2, '#ffc81f'); for (const x of [-4.9, -1, 2.9]) R(x, -3.8, 2, 1.9, '#ffd84a'); R(-0.4, -1.6, 0.8, 1, '#e0203a'); R(-3.6, -1.6, 0.8, 1, '#2f8fff'); R(2.8, -1.6, 0.8, 1, '#3ddc6a'); R(-4.9, -0.4, 9.8, 0.5, '#c8961a'); }
    };
    return F[id] || null;
  }
  // Spuren: Teilchen hinter dem Kämpfer
  function trailFX(id, f, FX, frame) {
    if (!id || !f.alive() || f.state === 'respawn' || f.state === 'ledge') return;
    const fast = Math.abs(f.vx) > 2.5 || Math.abs(f.vy) > 3 || !f.ground;
    if (!fast || frame % 2) return;
    const x = f.x - f.dir * 10 + (Math.random() - 0.5) * 16, y = f.y - 20 - Math.random() * 60;
    if (id === 't_fire') FX.add({ type: 'sq', x, y, vy: -0.8, g: -0.06, col: Math.random() < 0.5 ? '#ff7a1a' : '#ffd23a', size: 9, life: 20, drag: 0.94 });
    else if (id === 't_snow') FX.add({ type: 'sq', x, y, vx: (Math.random() - 0.5), g: 0.04, col: '#ffffff', size: 6, life: 32, drag: 0.97 });
    else if (id === 't_pixels') FX.add({ type: 'sq', x, y, g: 0.12, col: ['#ff4a9a', '#4af0ff', '#ffe14a', '#5df08a'][(Math.random() * 4) | 0], size: 7, life: 26, drag: 0.95 });
    else if (id === 't_rainbow') FX.add({ type: 'sq', x: f.x - f.dir * 8, y: f.y - 50 + Math.sin(frame * 0.3) * 6, col: 'hsl(' + ((frame * 9) % 360) + ',90%,62%)', size: 12, life: 24, drag: 0.9 });
    else if (id === 't_hearts') FX.add({ type: 'heart', x, y, vy: -0.6, col: Math.random() < 0.5 ? '#ff4a7a' : '#ff9ac8', size: 3, life: 34, drag: 0.97 });
    else if (id === 't_stars') FX.add({ type: 'star', x, y, vy: -0.3, col: Math.random() < 0.5 ? '#ffffff' : '#9fd8ff', size: 3, life: 30, drag: 0.96 });
    else if (id === 't_gold') { FX.add({ type: 'star', x, y, vy: -0.2, col: '#ffd23a', size: 3, life: 30, drag: 0.96 }); if (Math.random() < 0.4) FX.add({ type: 'sq', x, y, g: 0.15, col: '#ffb02e', size: 6, life: 24 }); }
  }

  // ---------- Battle Pass ----------
  const PASS_XP = 600, PASS_TIERS = 30, PASS_PRICE = 1000, SEASON = 'Saison 1: Inselfieber';
  // gratis: eher schwache Kräfte, Premium: eher starke – ein paar gute, ein paar schlechte
  const FREE_ITEMS = { 2: 'a_pool', 5: 't_hearts', 7: 'h_leaf', 10: 'antenna', 12: 's_snow', 15: 'ti_chat', 17: 'a_stone', 20: 'ti_lava', 22: 'h_iron', 25: 'propeller' };
  const PREM_ITEMS = { 3: 't_stars', 6: 'h_slime', 8: 'viking', 11: 's_arrow', 13: 'ti_raid', 16: 'a_ice', 18: 'ti_legend', 24: 't_gold', 27: 's_tnt', 30: 'crown' };
  const PASS = [];
  for (let t = 1; t <= PASS_TIERS; t++) {
    PASS.push({ t, free: FREE_ITEMS[t] ? { i: FREE_ITEMS[t] } : (t % 2 ? { c: 50 + Math.floor(t / 5) * 25 } : null),
      prem: PREM_ITEMS[t] ? { i: PREM_ITEMS[t] } : { c: 75 + Math.floor(t / 6) * 25 } });
  }

  // ---------- Profil ----------
  function fresh() {
    return { v: 2, id: hex(8), key: hex(12), name: 'Spieler' + (1000 + ((Math.random() * 9000) | 0)), country: guessCountry(),
      coins: 300, xp: 0, premium: false, claimed: { free: 0, prem: 0 },
      owned: ['ti_rookie', 'e_hi', 'e_gg', 'e_lol', 'e_cry'], eq: { hat: '', trail: '', title: 'ti_rookie', atk: '', spec: '', spec2: '', shield: '', ultra: '', em1: 'e_hi', em2: 'e_gg', em3: 'e_lol', em4: 'e_cry' },
      testBuys: 0, friendsOn: false,
      friends: [], reqIn: [], reqOut: [],
      stats: { fights: 0, wins: 0, kos: 0, rp: 0 },
      keys: JSON.parse(JSON.stringify(DEFAULT_KEYS)), mouse: Object.assign({}, DEFAULT_MOUSE),
      prefs: { vol: 1, volMus: 1, volSfx: 1, music: true, sfx: true, shake: true } };
  }
  let P;
  function load() {
    let p = null; try { p = JSON.parse(store.get(KEY) || 'null'); } catch (e) { p = null; }
    const d = fresh();
    if (!p || typeof p !== 'object') p = d;
    for (const k in d) if (p[k] === undefined) p[k] = d[k];
    for (const k of ['eq', 'stats', 'prefs', 'mouse', 'claimed']) p[k] = Object.assign({}, d[k], p[k] || {});
    p.keys = { kb1: Object.assign({}, DEFAULT_KEYS.kb1, (p.keys || {}).kb1), kb2: Object.assign({}, DEFAULT_KEYS.kb2, (p.keys || {}).kb2) };
    if (!Array.isArray(p.owned)) p.owned = ['ti_rookie'];
    for (const k of ['friends', 'reqIn', 'reqOut']) if (!Array.isArray(p[k])) p[k] = [];
    ITEMS.forEach(i => { if (i.src === 'free' && !p.owned.includes(i.id)) p.owned.push(i.id); });
    P = p;
    // Version 2: neue Battle-Pass-Kräfte für schon erreichte Stufen nachliefern
    if ((p.v | 0) < 2) {
      for (let k = 1; k <= p.claimed.free; k++) { const r = PASS[k - 1].free; if (r && r.i && !owns(r.i)) p.owned.push(r.i); }
      if (p.premium) for (let k = 1; k <= p.claimed.prem; k++) { const r = PASS[k - 1].prem; if (r && r.i && !owns(r.i)) p.owned.push(r.i); }
      p.v = 2;
    }
    save();
  }
  function save() { store.set(KEY, JSON.stringify(P)); }
  const b64e = t => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  async function sig(b) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sf-save-7Qx!' + b + '#k2')); return Array.from(new Uint8Array(d), x => x.toString(16).padStart(2, '0')).join('').slice(0, 20); }
  const owns = id => P.owned.includes(id);
  const tier = () => Math.min(PASS_TIERS, Math.floor(P.xp / PASS_XP));

  // Belohnungen bis zur aktuellen Stufe vergeben (gibt Liste der neuen Belohnungen zurück)
  function grant(r, out) {
    if (!r) return;
    if (r.c) { P.coins += r.c; out.push(r.c + ' Münzen'); }
    if (r.i && !owns(r.i)) { P.owned.push(r.i); out.push(item(r.i).name); }
  }
  function claimPass() {
    const t = tier(), out = [];
    for (let k = P.claimed.free + 1; k <= t; k++) grant(PASS[k - 1].free, out);
    P.claimed.free = Math.max(P.claimed.free, t);
    if (P.premium) { for (let k = P.claimed.prem + 1; k <= t; k++) grant(PASS[k - 1].prem, out); P.claimed.prem = Math.max(P.claimed.prem, t); }
    return out;
  }

  // Ergebnis eines Kampfes: place (1..n), kos, sd, n (Anzahl Kämpfer), str (Stärke der Gegner 0..1)
  function reward(r) {
    const place = r.place | 0, kos = Math.max(0, Math.min(30, r.kos | 0)), sd = Math.max(0, r.sd | 0), str = Math.max(0, Math.min(1, +r.str || 0));
    const win = place === 1;
    const xp = 80 + 25 * kos + (win ? 120 : place === 2 ? 50 : 0);
    const coins = 15 + 10 * kos + (win ? 60 : place === 2 ? 25 : place === 3 ? 10 : 0);
    const rp = Math.max(0, Math.min(80, Math.round(((win ? 30 : place === 2 ? 12 : place === 3 ? 4 : 0) + 5 * kos - 3 * sd) * str)));
    const before = tier();
    P.xp += xp; P.coins += coins;
    P.stats.fights++; if (win) P.stats.wins++; P.stats.kos += kos; P.stats.rp += rp;
    const items = claimPass();
    save();
    return { xp, coins, rp, win, tierUp: tier() > before ? tier() : 0, items };
  }

  function buy(id) {
    const it = item(id);
    if (!it || it.src !== 'shop' || owns(id)) return 'Nicht kaufbar.';
    if (P.coins < price(it)) return 'Nicht genug Münzen.';
    P.coins -= price(it); P.owned.push(id); save(); return '';
  }
  function buyPremium() {
    if (P.premium) return '';
    if (P.coins < PASS_PRICE) return 'Nicht genug Münzen.';
    P.coins -= PASS_PRICE; P.premium = true; const out = claimPass(); save(); return out;
  }
  // slot: Platz im Loadout (z. B. 'spec2'); dieselbe Spezial-Attacke kann nicht auf beiden Plätzen liegen
  function equip(slot, id) {
    const kind = slotKind(slot);
    if (id && (!owns(id) || !item(id) || item(id).kind !== kind)) return;
    if (id && kind === 'spec') { const other = slot === 'spec' ? 'spec2' : 'spec'; if (P.eq[other] === id) P.eq[other] = P.eq[slot] || ''; }
    P.eq[slot] = id || (slot === 'title' ? 'ti_rookie' : ''); save();
  }

  // ---------- Tagesangebot (wechselt jeden Tag um Mitternacht) ----------
  // Tag-Nummer nach Ortszeit: wechselt genau um 0 Uhr
  function dayNum(d) { d = d || new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  // Jede Gruppe wird einmal fest gemischt; jeder Tag zeigt das nächste Stück davon.
  // So kommt am nächsten Tag nie dasselbe wieder, und es gibt immer gute und schlechte Sachen.
  function shuffled(arr, seed) {
    let s = seed >>> 0; const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a;
  }
  function slice(arr, n, day) { const out = []; for (let k = 0; k < n; k++) out.push(arr[(day * n + k) % arr.length]); return out; }
  function shopFor(day) {
    const pool = ITEMS.filter(i => i.src === 'shop');
    const good = shuffled(pool.filter(i => i.r === 'e' || i.r === 'l'), 7331);
    const mid = shuffled(pool.filter(i => i.r === 'r'), 4242), bad = shuffled(pool.filter(i => i.r === 'c'), 1717);
    const g = slice(good, 4, day), m = slice(mid, 2, day), b = slice(bad, 2, day);
    return { featured: [g[0], g[1]], daily: [g[2], m[0], b[0], g[3], m[1], b[1]], day };
  }
  function shopToday() { return shopFor(dayNum()); }
  function msToMidnight() { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); return m - n; }

  // ---------- Namen prüfen ----------
  function cleanName(n) { return String(n || '').replace(/[^A-Za-z0-9_ äöüÄÖÜß.-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16); }

  // ---------- Ranglisten (über den Party-Server) ----------
  async function api(base, path, body) {
    const ctl = window.AbortController ? new AbortController() : null; const t = ctl && setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(base.replace(/\/+$/, '') + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl && ctl.signal } : { signal: ctl && ctl.signal });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Server-Fehler (' + r.status + ').');
      return j;
    } finally { if (t) clearTimeout(t); }
  }
  function submitScore(base, res) {
    if (!base) return Promise.resolve(null);
    return api(base, '/api/score', { id: P.id, key: P.key, name: P.name, country: P.country, title: (item(P.eq.title) || {}).name || '', rp: res.rp, win: res.win ? 1 : 0 }).catch(() => null);
  }
  function top(base, scope) { return api(base, '/api/top?scope=' + encodeURIComponent(scope) + '&id=' + encodeURIComponent(P.id)); }

  load();
  SF.Profile = {
    get p() { return P; }, save, load,
    // Neu anfangen; Admin und Titel können bleiben
    reset(keepBadges) { const o = P; P = fresh(); if (keepBadges && o) { if (o.admin) { P.admin = true; P.adminEver = true; } if (Array.isArray(o.titles)) P.titles = o.titles.slice(); if (o.codes) P.codes = Object.assign({}, o.codes); P.name = o.name; } save(); },
    // Spielstand als Text (mit Prüfsumme, damit niemand von Hand Admin oder Münzen dazuschreibt)
    async exportCode() { const b = b64e(JSON.stringify(P)); return 'SF1.' + b + '.' + (await sig(b)); },
    async importCode(txt) {
      const m = String(txt || '').replace(/\s+/g, '').match(/^SF1\.([A-Za-z0-9_-]+)\.([0-9a-f]{20})$/);
      if (!m) return 'Das ist kein gültiger Spielstand-Code.';
      if ((await sig(m[1])) !== m[2]) return 'Der Code wurde verändert oder ist unvollständig.';
      let p; try { p = JSON.parse(b64d(m[1])); } catch (e) { return 'Der Code ist kaputt.'; }
      if (!p || typeof p !== 'object' || typeof p.coins !== 'number') return 'Der Code ist kaputt.';
      store.set(KEY, JSON.stringify(p)); load(); return '';
    },
    COUNTRIES, countryName, ACTIONS, DEFAULT_KEYS, DEFAULT_MOUSE, keyName,
    ITEMS, RARITY, KIND_NAME, POWER_KINDS, SLOTS, EMO_SLOTS, slotKind, item, price, owns, hatFn, trailFX, gear, cdText, SPEC, ULTRA,
    PASS, PASS_XP, PASS_TIERS, PASS_PRICE, SEASON, tier, claimPass,
    reward, buy, buyPremium, equip, shopToday, shopFor, dayNum, msToMidnight, cleanName, submitScore, top
  };
})(window.SF);
