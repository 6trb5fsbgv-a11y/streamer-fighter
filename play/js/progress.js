// Stream Fighter – Tagesbonus, Aufgaben, Spieler-Level, Erfolge (alles im lokalen Profil gespeichert)
(function (SF) {
  'use strict';
  const Profile = SF.Profile;
  const P = () => Profile.p;
  const today = () => Profile.dayNum();
  const weekNum = d => Math.floor(((d === undefined ? today() : d) + 3) / 7); // neue Woche am Montag
  const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v || 0)));

  // ---------- Spieler-Level (aus denselben XP wie der Battle Pass, aber ohne Obergrenze) ----------
  const need = L => 300 + 100 * (L - 1);
  function levelInfo(xp) {
    let L = 1, x = Math.max(0, xp | 0);
    while (x >= need(L) && L < 999) { x -= need(L); L++; }
    return { lvl: L, into: x, need: need(L) };
  }
  const level = () => levelInfo(P().xp).lvl;
  const LEVEL_EMOTES = { 5: 'e_cool', 10: 'e_skull', 15: 'e_star', 20: 'e_brain' };
  const levelReward = L => ({ c: 50 + 10 * L + (L % 5 === 0 ? 150 : 0), i: LEVEL_EMOTES[L] || '' });
  function checkLevel(out) {
    const p = P(), L = level();
    while (p.lvlGot < L) {
      p.lvlGot++;
      const r = levelReward(p.lvlGot); p.coins += r.c;
      let t = 'Level ' + p.lvlGot + '! +' + r.c + ' Münzen';
      if (r.i && !Profile.owns(r.i)) { p.owned.push(r.i); t += ' + Emote „' + Profile.item(r.i).name + '“'; }
      out.push(t);
    }
  }

  // ---------- Ränge (aus den Ranglistenpunkten: Siege gegen starke CPUs und online geben viele Punkte) ----------
  const RANKS = [['Bronze', 0, '#d08a4a'], ['Silber', 250, '#c8d0dc'], ['Gold', 750, '#ffd23e'], ['Platin', 1750, '#6ae8d8'], ['Diamant', 3500, '#7ab8ff'], ['Champion', 6000, '#ff5fb4']];
  function rankOf(rp) {
    rp = Math.max(0, rp | 0); let i = 0; while (i < RANKS.length - 1 && rp >= RANKS[i + 1][1]) i++;
    const nx = RANKS[i + 1];
    return { i, name: RANKS[i][0], col: RANKS[i][2], rp, next: nx ? nx[0] : '', need: nx ? nx[1] - rp : 0 };
  }
  const rank = () => rankOf(P().stats.rp);

  // ---------- Ranked: eigener Modus mit Stufen und Divisionen, Punkte für Siege, Abzug bei Niederlagen, Saisons ----------
  const RK_TIERS = [['Bronze', '#d08a4a'], ['Silber', '#c8d0dc'], ['Gold', '#ffd23e'], ['Platin', '#6ae8d8'], ['Diamant', '#7ab8ff'], ['Elite', '#c07cff'], ['Champion', '#ff5fb4'], ['Legende', '#ff3b3b']];
  const DIV = 100, ROMAN = ['I', 'II', 'III'], TOP = (RK_TIERS.length - 1) * 3 * DIV; // ab hier Legende (ohne Divisionen)
  const seasonId = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const seasonName = id => { const [y, m] = String(id).split('-'); return 'Saison ' + ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][(+m || 1) - 1] + ' ' + y; };
  function rkInfo(rp) {
    rp = Math.max(0, rp | 0);
    if (rp >= TOP) { const t = RK_TIERS.length - 1; return { t, d: -1, name: RK_TIERS[t][0], full: RK_TIERS[t][0], col: RK_TIERS[t][1], rp, pct: 1, key: t * 3, into: rp - TOP, need: 0, nextName: '' }; }
    const k = Math.floor(rp / DIV), t = Math.floor(k / 3), d = k % 3, into = rp - k * DIV;
    const nk = k + 1, nextName = nk * DIV >= TOP ? RK_TIERS[RK_TIERS.length - 1][0] : RK_TIERS[Math.floor(nk / 3)][0] + ' ' + ROMAN[nk % 3];
    return { t, d, name: RK_TIERS[t][0], full: RK_TIERS[t][0] + ' ' + ROMAN[d], col: RK_TIERS[t][1], rp, pct: into / DIV, key: k, into, need: DIV - into, nextName };
  }
  // Saison wechseln: Belohnung für den besten Rang, dann halb zurücksetzen
  function rkSeason() {
    const p = P(), id = seasonId();
    if (!p.rk || typeof p.rk !== 'object') p.rk = { s: id, rp: 0, best: 0, games: 0, wins: 0 };
    if (p.rk.s === id) return null;
    const best = rkInfo(p.rk.best), coins = 150 * (best.t + 1) + (best.d > 0 ? 50 * best.d : 0), old = p.rk.s, played = p.rk.games | 0;
    if (played) p.coins += coins;
    p.rk = { s: id, rp: Math.max(0, Math.floor(p.rk.rp / 2) - 50), best: 0, games: 0, wins: 0 }; p.rk.best = p.rk.rp;
    Profile.save();
    const res = played ? { old: seasonName(old), best: best.full, coins } : null;
    if (res) p.rkSeasonNote = res;
    return res;
  }
  function rkGame(win, kos, sd) {
    rkSeason(); const p = P(), before = rkInfo(p.rk.rp);
    let d = win ? 24 + 3 * Math.min(4, kos | 0) - 2 * Math.min(3, sd | 0) : -(4 + 3 * before.t) + Math.min(6, 2 * (kos | 0));
    if (win && p.rk.wins && p.rk.streak >= 2) d += 5; // Siegesserie
    if (!win) d = Math.min(-2, d);
    p.rk.rp = Math.max(0, p.rk.rp + d); p.rk.games++; if (win) { p.rk.wins++; p.rk.streak = (p.rk.streak | 0) + 1; } else p.rk.streak = 0;
    p.rk.best = Math.max(p.rk.best | 0, p.rk.rp); Profile.save();
    const after = rkInfo(p.rk.rp);
    return { d, before, after, up: after.key > before.key, down: after.key < before.key };
  }
  const ranked = () => { rkSeason(); return rkInfo(P().rk.rp); };

  // ---------- Tagesbonus: 7-Tage-Kalender ----------
  const DAILY = [{ c: 50 }, { c: 75 }, { c: 100 }, { c: 125 }, { c: 150 }, { c: 200 }, { c: 300, pow: 1 }];
  function loginInfo() {
    const L = P().login, d = today(), can = L.last !== d, cont = L.last === d - 1;
    const done = can ? (cont ? L.n % 7 : 0) : ((L.n - 1) % 7) + 1; // abgeholte Tage in dieser Woche
    return { can, done, next: can ? done : -1, streak: can ? (cont ? L.n : 0) : L.n, days: DAILY };
  }
  // Tag 7: eine zufällige Kraft aus dem Shop, die du noch nicht hast
  function randomPower() {
    const all = Profile.ITEMS.filter(i => Profile.POWER_KINDS.includes(i.kind) && i.src === 'shop' && i.r !== 'l' && !Profile.owns(i.id));
    const good = all.filter(i => i.r !== 'c'), pool = good.length ? good : all; // lieber seltene und epische Kräfte
    return pool.length ? pool[(Math.random() * pool.length) | 0] : null;
  }
  function claimLogin() {
    const p = P(), L = p.login, d = today();
    if (L.last === d) return null;
    L.n = L.last === d - 1 ? L.n + 1 : 1; L.last = d; L.best = Math.max(L.best | 0, L.n);
    const r = DAILY[(L.n - 1) % 7], got = [];
    p.coins += r.c; got.push(r.c + ' Münzen');
    if (r.pow) { const it = randomPower(); if (it) { p.owned.push(it.id); got.push(Profile.KIND_NAME[it.kind] + ' „' + it.name + '“'); } else { p.coins += 300; got.push('300 Bonus-Münzen'); } }
    const notes = []; checkAch(notes); Profile.save();
    return { day: ((L.n - 1) % 7) + 1, got, notes };
  }

  // ---------- Aufgaben ----------
  // [id, Text, Zähler, Ziel, Münzen]
  const DAILY_M = [
    ['d_fight', 'Spiele 3 Kämpfe', 'fights', 3, 60],
    ['d_win', 'Gewinne 2 Kämpfe', 'wins', 2, 100],
    ['d_ko', 'Schaffe 5 KOs', 'kos', 5, 80],
    ['d_ult', 'Benutze 3-mal deinen Ultra', 'ultras', 3, 80],
    ['d_dmg', 'Mach insgesamt 300 % Schaden', 'dmg', 300, 80],
    ['d_raid', 'Starte einen Raid', 'raids', 1, 70],
    ['d_spec', 'Benutze 15 Spezial-Attacken', 'specs', 15, 60],
    ['d_hard', 'Gewinne gegen eine CPU ab Stufe 7', 'hardWins', 1, 120]
  ];
  const WEEK_M = [
    ['w_fight', 'Spiele 15 Kämpfe', 'fights', 15, 300],
    ['w_win', 'Gewinne 10 Kämpfe', 'wins', 10, 400],
    ['w_ko', 'Schaffe 30 KOs', 'kos', 30, 350],
    ['w_ult', 'Benutze 20-mal deinen Ultra', 'ultras', 20, 350],
    ['w_dmg', 'Mach insgesamt 2000 % Schaden', 'dmg', 2000, 350],
    ['w_online', 'Spiele 3 Kämpfe online mit Freunden', 'online', 3, 400],
    ['w_raid', 'Starte 5 Raids', 'raids', 5, 300]
  ];
  function pick3(list, seed, all) {
    let s = (seed * 2654435761) >>> 0; const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return all ? a : a.slice(0, 3);
  }
  // Jeden Tag / jede Woche das nächste Stück einer fest gemischten Liste: so ist keine Aufgabe zweimal hintereinander dran
  function turn3(list, n, seed) { const a = pick3(list, seed, 1), o = []; for (let k = 0; k < 3; k++) o.push(a[(n * 3 + k) % a.length]); return o; }
  function roll() {
    const m = P().miss, d = today(), w = weekNum(d);
    if (m.d !== d) { m.d = d; m.dp = {}; m.dc = []; }
    if (m.w !== w) { m.w = w; m.wp = {}; m.wc = []; }
  }
  function missions() {
    roll(); const m = P().miss;
    const map = (list, prog, claimed) => list.map(([id, text, stat, goal, c]) => {
      const have = Math.min(goal, prog[stat] | 0);
      return { id, text, stat, goal, have, c, done: have >= goal, claimed: claimed.includes(id) };
    });
    return { daily: map(turn3(DAILY_M, m.d, 11), m.dp, m.dc), weekly: map(turn3(WEEK_M, m.w, 77), m.wp, m.wc) };
  }
  const claimable = () => { const x = missions(); return x.daily.concat(x.weekly).filter(k => k.done && !k.claimed).length + chalList().filter(k => k.done && !k.claimed).length + (loginInfo().can ? 1 : 0); };
  function claimMission(id) {
    const x = missions(), k = x.daily.concat(x.weekly).find(o => o.id === id);
    if (!k || !k.done || k.claimed) return null;
    const p = P(), m = p.miss; (id[0] === 'd' ? m.dc : m.wc).push(id);
    p.coins += k.c; p.stats.missions = (p.stats.missions | 0) + 1;
    const st = p.stats, d = today();
    if (id[0] === 'd' && m.dc.length >= 3 && m.allLast !== d) { st.allDaily = m.allLast === d - 1 ? (st.allDaily | 0) + 1 : 1; m.allLast = d; st.bestAllDaily = Math.max(st.bestAllDaily | 0, st.allDaily); }
    if (id[0] === 'w' && m.wc.length >= 3 && m.weekAll !== m.w) { m.weekAll = m.w; st.weeksAll = (st.weeksAll | 0) + 1; }
    const notes = []; checkAch(notes); checkChal(notes); Profile.save();
    return { c: k.c, notes };
  }
  function track(add) {
    roll(); const m = P().miss, before = missions(), out = [];
    for (const k in add) { const v = add[k] | 0; if (!v) continue; m.dp[k] = (m.dp[k] | 0) + v; m.wp[k] = (m.wp[k] | 0) + v; }
    const after = missions();
    after.daily.concat(after.weekly).forEach((k, i) => { const b = before.daily.concat(before.weekly)[i]; if (k.done && !b.done) out.push('Aufgabe geschafft: ' + k.text + ' (+' + k.c + ' Münzen abholen)'); });
    return out;
  }

  // ---------- Erfolge ----------
  const S = k => () => P().stats[k] | 0;
  // [id, Name, Beschreibung, Wert, Ziel, Münzen]
  const ACH = [
    ['a_first', 'Erster Kampf', 'Spiele deinen ersten Kampf', S('fights'), 1, 50],
    ['a_win1', 'Erster Sieg', 'Gewinne einen Kampf', S('wins'), 1, 100],
    ['a_win10', 'Gewinner', 'Gewinne 10 Kämpfe', S('wins'), 10, 200],
    ['a_win50', 'Champion', 'Gewinne 50 Kämpfe', S('wins'), 50, 500],
    ['a_win100', 'Inselkönig', 'Gewinne 100 Kämpfe', S('wins'), 100, 1000],
    ['a_ko100', 'KO-Maschine', 'Schaffe insgesamt 100 KOs', S('kos'), 100, 400],
    ['a_ult50', 'Ultra-Fan', 'Benutze 50-mal deinen Ultra', S('ultras'), 50, 300],
    ['a_raid10', 'Raid-Boss', 'Starte 10 Raids', S('raids'), 10, 300],
    ['a_cpu9', 'Bezwinger', 'Gewinne gegen eine CPU auf Stufe 9', S('cpu9'), 1, 300],
    ['a_flaw', 'Makellos', 'Gewinne, ohne ein Leben zu verlieren', S('flawless'), 1, 250],
    ['a_combo', 'Combo-Profi', 'Schaffe im Training eine 10er-Combo', S('maxCombo'), 10, 200],
    ['a_lvl10', 'Aufsteiger', 'Erreiche Level 10', level, 10, 300],
    ['a_lvl25', 'Veteran', 'Erreiche Level 25', level, 25, 800],
    ['a_items', 'Sammler', 'Besitze 25 Gegenstände', () => P().owned.length, 25, 300],
    ['a_rich', 'Münzberg', 'Hab 5.000 Münzen auf einmal', () => P().coins, 5000, 100],
    ['a_streak', 'Treue', 'Hol dir 7 Tage hintereinander den Tagesbonus', () => P().login.best | 0, 7, 300],
    ['a_friends', 'Freundeskreis', 'Hab 3 Freunde', () => P().friends.length, 3, 200],
    ['a_online', 'Partylöwe', 'Spiele 5 Kämpfe online', S('online'), 5, 300],
    ['a_miss', 'Fleißig', 'Schaffe 25 Aufgaben', S('missions'), 25, 400]
  ];
  function achList() {
    const p = P();
    return ACH.map(([id, name, desc, val, goal, c]) => ({ id, name, desc, goal, c, have: Math.min(goal, val()), got: !!p.ach[id] }));
  }
  // Neu erreichte Erfolge vergeben (Münzen gibt es sofort)
  function checkAch(out) {
    const p = P();
    ACH.forEach(([id, name, , val, goal, c]) => {
      if (p.ach[id] || val() < goal) return;
      p.ach[id] = today(); p.coins += c;
      out.push('Erfolg: „' + name + '“ +' + c + ' Münzen');
    });
  }
  function checkAll() { const out = []; checkLevel(out); checkAch(out); checkChal(out); if (out.length) Profile.save(); return out; }

  // ---------- Große Herausforderungen (einmalig, viele Münzen, selbst abholen) ----------
  // [id, Name, Beschreibung, Wert, Ziel, Münzen]
  const CHAL = [
    ['c_str5', 'Siegesserie', 'Gewinne 5 Kämpfe hintereinander', S('bestStreak'), 5, 200],
    ['c_str10', 'Unaufhaltsam', 'Gewinne 10 Kämpfe hintereinander', S('bestStreak'), 10, 300],
    ['c_flaw9', 'Perfekter Boss-Sieg', 'Gewinne gegen eine CPU auf Stufe 9, ohne ein Leben zu verlieren', S('cpu9flaw'), 1, 250],
    ['c_hard3', 'Boss-Jäger', 'Gewinne 3-mal hintereinander gegen eine CPU auf Stufe 9', S('bestHard'), 3, 700],
    ['c_lvl10', 'Level 10', 'Erreiche Spieler-Level 10', level, 10, 500],
    ['c_lvl20', 'Level 20', 'Erreiche Spieler-Level 20', level, 20, 1000],
    ['c_alld7', 'Aufgaben-Woche', 'Schaffe 7 Tage hintereinander alle Tagesaufgaben', S('bestAllDaily'), 7, 400],
    ['c_week', 'Wochen-Profi', 'Schaffe in einer Woche alle 3 Wochenaufgaben', S('weeksAll'), 1, 300],
    ['c_ko500', 'KO-Legende', 'Schaffe insgesamt 500 KOs', S('kos'), 500, 600],
    ['c_dmg', 'Schadens-König', 'Mach insgesamt 10.000 % Schaden', S('dmgTotal'), 10000, 400],
    ['c_on25', 'Online-Star', 'Spiele 25 Kämpfe online mit Freunden', S('online'), 25, 500],
    ['c_combo', 'Combo-Meister', 'Schaffe im Training eine 20er-Combo', S('maxCombo'), 20, 250],
    ['c_win250', 'Unsterblich', 'Gewinne 250 Kämpfe', S('wins'), 250, 1500]
  ];
  function chalList() {
    const p = P();
    return CHAL.map(([id, name, desc, val, goal, c]) => { const have = Math.min(goal, val()); return { id, text: name + ': ' + desc, goal, have, c, done: have >= goal, claimed: !!p.chal[id] }; });
  }
  // Nur Hinweis, wenn eine Herausforderung gerade fertig wurde (Münzen holt man selbst ab)
  function checkChal(out) {
    const p = P();
    chalList().forEach(k => { if (k.done && !k.claimed && !p.chalSeen[k.id]) { p.chalSeen[k.id] = 1; out.push('Herausforderung geschafft! +' + k.c + ' Münzen unter „Aufgaben“ abholen'); } });
  }
  function claimChal(id) {
    const k = chalList().find(o => o.id === id); if (!k || !k.done || k.claimed) return null;
    const p = P(); p.chal[id] = today(); p.coins += k.c;
    const notes = []; checkAch(notes); Profile.save(); return { c: k.c, notes };
  }

  // ---------- Nach jedem Kampf ----------
  // r: place, kos, plus Kampfwerte dmg, ultras, specs, raids, online, hard (stärkste CPU), falls
  function afterFight(r) {
    const p = P(), st = p.stats, win = (r.place | 0) === 1;
    const v = { dmg: clamp(r.dmg, 0, 3000), ultras: clamp(r.ultras, 0, 30), specs: clamp(r.specs, 0, 300), raids: clamp(r.raids, 0, 20), hard: clamp(r.hard, 0, 9), online: r.online ? 1 : 0, falls: clamp(r.falls, 0, 99) };
    st.ultras = (st.ultras | 0) + v.ultras; st.raids = (st.raids | 0) + v.raids; st.online = (st.online | 0) + v.online;
    if (win && v.hard >= 9) st.cpu9 = (st.cpu9 | 0) + 1;
    if (win && !v.falls && (r.n | 0) >= 2) st.flawless = (st.flawless | 0) + 1;
    if (win && v.hard >= 9 && !v.falls) st.cpu9flaw = (st.cpu9flaw | 0) + 1;
    st.streak = win ? (st.streak | 0) + 1 : 0; st.bestStreak = Math.max(st.bestStreak | 0, st.streak);
    if (v.hard >= 9) { st.hardStreak = win ? (st.hardStreak | 0) + 1 : 0; st.bestHard = Math.max(st.bestHard | 0, st.hardStreak); }
    st.dmgTotal = (st.dmgTotal | 0) + v.dmg;
    const notes = track({ fights: 1, wins: win ? 1 : 0, kos: clamp(r.kos, 0, 30), dmg: v.dmg, ultras: v.ultras, specs: v.specs, raids: v.raids, online: v.online, hardWins: win && v.hard >= 7 ? 1 : 0 });
    checkLevel(notes); checkAch(notes); checkChal(notes); Profile.save();
    return notes;
  }
  // Belohnung des Profils erweitern: Aufgaben, Level und Erfolge zählen mit
  const baseReward = Profile.reward;
  Profile.reward = r => { const rk = rank().i, out = baseReward(r); out.notes = afterFight(r); const now = rank(); if (now.i > rk) out.notes.unshift('Neuer Rang: ' + now.name + '!'); return out; };

  function trainCombo(n) {
    const st = P().stats; if (n <= (st.maxCombo | 0)) return [];
    st.maxCombo = n; const out = []; checkAch(out); checkChal(out); Profile.save(); return out;
  }

  const STATS_NEW = ['ultras', 'raids', 'online', 'cpu9', 'flawless', 'maxCombo', 'missions', 'streak', 'bestStreak', 'hardStreak', 'bestHard', 'cpu9flaw', 'dmgTotal', 'allDaily', 'bestAllDaily', 'weeksAll'];
  // ---------- Profil ergänzen (alte Spielstände bekommen die neuen Felder) ----------
  (function init() {
    const p = P();
    if (!p.login || typeof p.login !== 'object') p.login = { last: -1, n: 0, best: 0 };
    if (!p.miss || typeof p.miss !== 'object') p.miss = { d: -1, dp: {}, dc: [], w: -1, wp: {}, wc: [] };
    if (!p.ach || typeof p.ach !== 'object') p.ach = {};
    if (!p.chal || typeof p.chal !== 'object') p.chal = {};
    if (!p.chalSeen || typeof p.chalSeen !== 'object') p.chalSeen = {};
    STATS_NEW.forEach(k => { if (typeof p.stats[k] !== 'number') p.stats[k] = 0; });
    // Bestehende Spieler: Level gilt ab jetzt, Level-Emotes für schon erreichte Level nachliefern
    if (typeof p.lvlGot !== 'number') { p.lvlGot = level(); for (const L in LEVEL_EMOTES) if (+L <= p.lvlGot && !Profile.owns(LEVEL_EMOTES[L])) p.owned.push(LEVEL_EMOTES[L]); }
    if (typeof p.tut !== 'boolean') p.tut = false;
    roll(); Profile.save();
  })();
  // Profil zurücksetzen: neue Felder wieder anlegen
  const baseReset = Profile.reset;
  Profile.reset = (keep) => { baseReset(keep); const p = P(); p.login = { last: -1, n: 0, best: 0 }; p.miss = { d: -1, dp: {}, dc: [], w: -1, wp: {}, wc: [] }; p.ach = {}; p.chal = {}; p.chalSeen = {}; p.lvlGot = 1; p.tut = true; STATS_NEW.forEach(k => { p.stats[k] = 0; }); roll(); Profile.save(); };

  function msToWeek() { const n = new Date(), d = (n.getDay() + 6) % 7, m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 7 - d); return m - n; }

  SF.Progress = { level, levelInfo, levelReward, loginInfo, claimLogin, missions, claimMission, claimable, achList, chalList, rank, rankOf, RANKS, ranked, rkInfo, rkGame, rkSeason, seasonName, seasonId, RK_TIERS, claimChal, checkAll, trainCombo, msToWeek, DAILY };
})(window.SF);
