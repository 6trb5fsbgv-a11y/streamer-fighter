// Stream Fighter – Freunde: per Spielername hinzufügen, Anfragen annehmen/ablehnen, sehen wer online ist, in die Party einladen.
// Läuft ohne eigenen Server über dieselben öffentlichen Vermittler (MQTT) wie die Party-Codes.
// Der Vermittler hebt pro Thema die letzte Nachricht auf ("retained"): so kommen Anfragen auch an, wenn der andere gerade offline ist.
//   n/<hash(name)>          -> wer heißt so ({ id, n })
//   o/<hash(id)>            -> online? ({ on, n, t }); beim Verbindungsabbruch schreibt der Vermittler { on: 0 }
//   i/<hash(empfänger)>/<hash(absender)> -> letzte Nachricht des Absenders an den Empfänger (Anfrage, Annahme, Einladung …)
// Sichtbar für andere ist nur der Spielername, die zufällige Profil-Nummer und ob man online ist.
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const Net = SF.Net, Profile = SF.Profile;
  const te = new TextEncoder(), td = new TextDecoder();
  const BASE = 'streamerfighter/v1/f/';
  const ONLINE_MS = 3 * 60000, BEAT_MS = 60000, INVITE_MS = 3 * 60000, OLD_MS = 30 * 864e5;
  const OK = !!(Net && Net.Mqtt && window.crypto && crypto.subtle && typeof WebSocket !== 'undefined');

  const hash = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s))).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
  const T = {
    name: async n => BASE + 'n/' + await hash('n|' + String(n).trim().toLowerCase()),
    on: async id => BASE + 'o/' + await hash('o|' + id),
    box: async id => BASE + 'i/' + await hash('i|' + id),
    from: id => hash('s|' + id)
  };
  const enc = o => o ? te.encode(JSON.stringify(o)) : new Uint8Array(0);
  const dec = b => { try { const m = JSON.parse(td.decode(b)); return m && typeof m === 'object' ? m : null; } catch (e) { return null; } };
  const validId = id => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id);

  const S = { conns: [], started: false, box: '', on: '', onTopics: {}, pres: {}, look: {}, notes: [] };
  const listeners = [];
  let changeT = 0;
  function changed() { clearTimeout(changeT); changeT = setTimeout(() => listeners.forEach(f => { try { f(); } catch (e) { /* egal */ } }), 30); }
  const P = () => Profile.p;
  const save = () => Profile.save();
  const isFriend = id => P().friends.some(f => f.id === id);
  const inList = (arr, id) => arr.some(r => r.id === id);

  function pubAll(topic, obj, retain) { const b = enc(obj); S.conns.forEach(mq => mq.pub(topic, b, retain)); }
  async function publishMe() {
    const p = P(); if (Profile.cleanName(p.name).length < 3) return;
    pubAll(await T.name(p.name), { id: p.id, n: p.name }, true);
    pubAll(S.on, { on: 1, n: p.name, t: Date.now() }, true);
  }
  async function send(id, k, extra) {
    const p = P();
    pubAll((await T.box(id)) + '/' + (await T.from(p.id)), Object.assign({ k, from: p.id, n: p.name, t: Date.now() }, extra || {}), true);
  }
  async function clearSlot(fromId) { pubAll(S.box + '/' + (await T.from(fromId)), null, true); }
  async function watch(id) { const t = await T.on(id); S.onTopics[t] = id; for (const mq of S.conns) mq.sub(t); }

  async function start() {
    if (S.started || !OK) return;
    S.started = true;
    const p = P(); if (!p.friendsOn) { p.friendsOn = true; save(); }
    S.box = await T.box(p.id); S.on = await T.on(p.id);
    if (p.club) clubOpen();
    setInterval(() => clubPublishMe(), 5 * 60000);
    for (const f of p.friends) S.onTopics[await T.on(f.id)] = f.id;
    Net.RELAYS.forEach(url => connect(url));
    setInterval(() => { if (S.conns.length) publishMe(); changed(); }, BEAT_MS);
  }
  async function connect(url) {
    const p = P(), mq = new Net.Mqtt(url);
    try { await mq.connect('sff' + Net.rid(6), { topic: S.on, msg: enc({ on: 0, n: p.name, t: Date.now() }), retain: true }); }
    catch (e) { setTimeout(() => connect(url), 20000); return; }
    S.conns.push(mq);
    mq.onclose = () => { S.conns = S.conns.filter(c => c !== mq); changed(); setTimeout(() => connect(url), 5000); };
    mq.onpub = (topic, payload) => onPub(topic, payload);
    await mq.sub(S.box + '/+');
    for (const t in S.onTopics) mq.sub(t);
    await publishMe();
    if (S.conns.length === 1) resendGifts();
    if (club.base) { mq.sub(club.base + 'info'); mq.sub(club.base + 'm/+'); clubPublishMe(); }
    changed();
  }

  function onPub(topic, payload) {
    if (club.base && topic.startsWith(club.base)) { clubPub(topic, payload.length ? dec(payload) : null); return; }
    if (S.look[topic]) { S.look[topic](payload.length ? dec(payload) : null); return; }
    if (S.onTopics[topic]) {
      const id = S.onTopics[topic], m = payload.length ? dec(payload) : null;
      S.pres[id] = m && m.on ? (+m.t || 0) : 0;
      const f = P().friends.find(x => x.id === id), n = m && Profile.cleanName(m.n);
      if (f && n && n.length >= 3 && f.n !== n) { f.n = n; save(); }
      changed(); return;
    }
    if (topic.startsWith(S.box + '/') && payload.length) {
      const m = dec(payload);
      if (m && validId(m.from) && m.from !== P().id) inbox(m);
    }
  }

  function inbox(m) {
    const p = P(), id = m.from, n = Profile.cleanName(m.n) || 'Spieler', age = Date.now() - (+m.t || 0);
    if (age > OLD_MS) { clearSlot(id); return; }
    // Hat der andere meine Anfrage angenommen (oder lädt mich schon ein)? Dann sind wir Freunde.
    if ((m.k === 'acc' || m.k === 'inv') && inList(p.reqOut, id)) {
      p.reqOut = p.reqOut.filter(r => r.id !== id); addFriend(id, n);
      note({ type: 'info', id, n, text: n + ' hat deine Freundschaftsanfrage angenommen!' });
    }
    if (m.k === 'req') {
      if (isFriend(id)) { send(id, 'acc'); clearSlot(id); }
      else if (inList(p.reqOut, id)) accept(id, n); // beide haben sich gegenseitig angefragt
      else if (!inList(p.reqIn, id)) { p.reqIn.push({ id, n, t: +m.t || Date.now() }); save(); note({ type: 'req', id, n }); }
    } else if (m.k === 'acc') clearSlot(id);
    else if (m.k === 'dec') { p.reqOut = p.reqOut.filter(r => r.id !== id); save(); clearSlot(id); }
    else if (m.k === 'rm') { p.friends = p.friends.filter(f => f.id !== id); save(); clearSlot(id); }
    else if (m.k === 'gift') giftIn(m, id, n);
    else if (m.k === 'club') { if (isFriend(id) && validId(String(m.cid || '')) && !(p.club && p.club.id === m.cid)) note({ type: 'club', id, n, cid: m.cid, cn: String(m.cn || '').slice(0, 20), ct: String(m.ct || '').slice(0, 4), own: m.own }); clearSlot(id); }
    else if (m.k === 'gack') { p.giftsOut = (p.giftsOut || []).filter(g => g.g !== m.g); save(); clearSlot(id); }
    else if (m.k === 'inv') {
      const code = String(m.code || '').toUpperCase();
      if (isFriend(id) && age < INVITE_MS && /^[A-Z0-9]{5}$/.test(code) && !S.notes.some(x => x.type === 'inv' && x.id === id && x.code === code)) note({ type: 'inv', id, n, code });
      clearSlot(id);
    }
    changed();
  }
  // ---------- Geschenke ----------
  // Der Absender zahlt, das Geschenk liegt beim Vermittler, bis der Freund online kommt; der Freund bestätigt mit "gack".
  const GIFT_DAY = 5;
  function giftIn(m, id, n) {
    const p = P(), g = String(m.g || ''), it = Profile.item(String(m.item || ''));
    if (!isFriend(id) || !/^[0-9a-f]{12}$/.test(g) || !it || it.src !== 'shop') return;
    p.giftsIn = p.giftsIn || {};
    if (!p.giftsIn[g]) {
      p.giftsIn[g] = Date.now();
      let extra = '';
      if (Profile.owns(it.id)) { const c = Profile.price(it); p.coins += c; extra = 'Du hattest es schon – dafür bekommst du ' + c + ' Münzen.'; }
      else p.owned.push(it.id);
      save(); note({ type: 'gift', id, n, item: it.id, extra });
    }
    send(id, 'gack', { g });
  }
  function giftsToday() { const d = new Date().toDateString(), p = P(); if (!p.giftDay || p.giftDay.d !== d) p.giftDay = { d, n: 0 }; return p.giftDay; }
  async function gift(id, itemId) {
    const p = P(), it = Profile.item(itemId), fr = p.friends.find(f => f.id === id);
    if (!fr || !it || it.src !== 'shop') return 'Das geht nicht.';
    const day = giftsToday(); if (day.n >= GIFT_DAY) return 'Du kannst heute keine Geschenke mehr machen (höchstens ' + GIFT_DAY + ' am Tag).';
    const pr = Profile.price(it); if (p.coins < pr) return 'Nicht genug Münzen (' + pr + ' nötig).';
    if (!S.started) await start();
    if (!S.conns.length) return 'Keine Verbindung zum Freunde-Dienst.';
    const g = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
    p.coins -= pr; day.n++; p.giftsOut = (p.giftsOut || []).concat({ id, item: it.id, g, t: Date.now() }); save();
    await send(id, 'gift', { item: it.id, g }); changed();
    return '';
  }
  // Noch nicht bestätigte Geschenke nochmal schicken (z. B. nach einem Neustart)
  async function resendGifts() { for (const x of (P().giftsOut || [])) if (Date.now() - x.t < OLD_MS) await send(x.id, 'gift', { item: x.item, g: x.g }); }
  // ---------- Clubs (ohne eigenen Server: Daten liegen beim Vermittler, jedes Mitglied schickt seine eigenen Punkte) ----------
  //   c/<hash(club)>/info   -> { n, t, own, kick: [ids] }   (nur der Gründer schreibt)
  //   c/<hash(club)>/m/<x>  -> { id, n, rp }                (jedes Mitglied seinen eigenen Eintrag)
  const CLUB_MAX = 10;
  const club = { base: '', info: null, members: {} };
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
  async function clubOpen() {
    const c = P().club; club.info = null; club.members = {};
    if (!c) { club.base = ''; return; }
    club.base = BASE + 'c/' + await hash('c|' + c.id) + '/';
    for (const mq of S.conns) { mq.sub(club.base + 'info'); mq.sub(club.base + 'm/+'); }
    if (c.own === P().id) clubPublishInfo();
    clubPublishMe(); changed();
  }
  function clubPub(topic, m) {
    const c = P().club; if (!c) return;
    if (topic === club.base + 'info') {
      if (!m || m.own !== c.own) return;
      club.info = m; c.n = String(m.n || c.n).slice(0, 20); c.t = String(m.t || c.t).slice(0, 4);
      if ((m.kick || []).includes(P().id)) { const n = c.n; P().club = null; save(); clubOpen(); note({ type: 'info', text: 'Du wurdest aus dem Club ' + n + ' entfernt.' }); }
      changed(); return;
    }
    const key = topic.slice((club.base + 'm/').length);
    if (m && validId(String(m.id || ''))) club.members[key] = { id: m.id, n: Profile.cleanName(m.n) || 'Spieler', rp: Math.max(0, +m.rp || 0), t: +m.t || 0 }; else delete club.members[key];
    changed();
  }
  async function clubPublishMe() { const p = P(); if (!p.club || !club.base) return; pubAll(club.base + 'm/' + await hash('m|' + p.id), { id: p.id, n: p.name, rp: (p.rk && p.rk.rp) | 0, t: Date.now() }, true); }
  function clubPublishInfo() { const c = P().club; if (!c || c.own !== P().id) return; pubAll(club.base + 'info', { n: c.n, t: c.t, own: c.own, kick: c.kick || [] }, true); }
  async function clubCreate(name, tag) {
    const p = P(), n = Profile.cleanName(name).slice(0, 20), t = String(tag || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (n.length < 3) return 'Der Clubname braucht mindestens 3 Zeichen.';
    if (t.length < 2) return 'Das Kürzel braucht 2 bis 4 Buchstaben oder Zahlen.';
    if (!S.started) await start();
    p.club = { id: rid(), n, t, own: p.id, kick: [] }; save(); await clubOpen(); return '';
  }
  async function clubInvite(id) { const c = P().club; if (!c || !isFriend(id)) return false; await send(id, 'club', { cid: c.id, cn: c.n, ct: c.t, own: c.own }); return true; }
  async function clubJoin(x) {
    if (P().club) return 'Verlass erst deinen jetzigen Club.';
    P().club = { id: x.cid, n: x.cn, t: x.ct, own: x.own }; save(); await clubOpen();
    await new Promise(r => setTimeout(r, 2500));
    const ms = clubMembers(); if (ms.length > CLUB_MAX) { await clubLeave(); return 'Der Club ist leider schon voll (' + CLUB_MAX + ' Mitglieder).'; }
    S.notes = S.notes.filter(o => o !== x); changed(); return '';
  }
  async function clubLeave() { const p = P(); if (!p.club) return; if (club.base) pubAll(club.base + 'm/' + await hash('m|' + p.id), null, true); p.club = null; save(); await clubOpen(); }
  async function clubKick(id) { const c = P().club; if (!c || c.own !== P().id || id === c.own) return; c.kick = (c.kick || []).concat(id); save(); clubPublishInfo(); pubAll(club.base + 'm/' + await hash('m|' + id), null, true); changed(); }
  function clubMembers() { const kick = (club.info && club.info.kick) || (P().club && P().club.kick) || []; return Object.values(club.members).filter(m => !kick.includes(m.id)).sort((a, b) => b.rp - a.rp); }
  function note(x) {
    if (x.type === 'req') S.notes = S.notes.filter(o => !(o.type === 'req' && o.id === x.id));
    if (x.type === 'inv') S.notes = S.notes.filter(o => !(o.type === 'inv' && o.id === x.id));
    if (x.type === 'club') S.notes = S.notes.filter(o => !(o.type === 'club' && o.cid === x.cid)); // kommt über beide Vermittler
    x.t = Date.now(); S.notes.push(x); if (S.notes.length > 6) S.notes.shift();
    if (SF.Friends.onnote) SF.Friends.onnote(x);
    changed();
  }
  function addFriend(id, n) {
    const p = P();
    if (!isFriend(id)) p.friends.push({ id, n });
    p.reqIn = p.reqIn.filter(r => r.id !== id); p.reqOut = p.reqOut.filter(r => r.id !== id);
    save(); watch(id); changed();
  }

  // Nach Spielername suchen: der Vermittler liefert den gespeicherten Eintrag sofort
  function lookup(name) {
    return new Promise(async ok => {
      const topic = await T.name(name); let done = false;
      const fin = v => { if (done) return; done = true; delete S.look[topic]; ok(v); };
      S.look[topic] = m => { if (m && validId(m.id)) fin(m); };
      for (const mq of S.conns) mq.sub(topic);
      setTimeout(() => fin(null), 3500);
    });
  }

  // ---------- Für die Oberfläche ----------
  async function add(name) {
    const p = P(), nm = Profile.cleanName(name);
    if (nm.length < 3) return 'Gib den Spielernamen deines Freundes ein (mindestens 3 Zeichen).';
    if (nm.toLowerCase() === p.name.toLowerCase()) return 'Das ist dein eigener Name.';
    if (!S.started) await start();
    if (!S.conns.length) { await new Promise(r => setTimeout(r, 2500)); if (!S.conns.length) return 'Keine Verbindung zum Freunde-Dienst. Prüf dein Internet.'; }
    const m = await lookup(nm);
    if (!m) return 'Niemand mit dem Namen „' + nm + '“ gefunden. Dein Freund muss das Spiel offen haben und einmal „Freunde“ geöffnet haben.';
    if (m.id === p.id) return 'Das ist dein eigener Name.';
    const n = Profile.cleanName(m.n) || nm;
    if (isFriend(m.id)) return n + ' ist schon dein Freund.';
    if (inList(p.reqIn, m.id)) { await accept(m.id, n); return 'Ihr seid jetzt Freunde!'; }
    if (!inList(p.reqOut, m.id)) { p.reqOut.push({ id: m.id, n, t: Date.now() }); save(); }
    await send(m.id, 'req'); changed();
    return 'Anfrage an ' + n + ' gesendet.';
  }
  async function accept(id, n) {
    const r = P().reqIn.find(x => x.id === id);
    addFriend(id, n || (r && r.n) || 'Freund');
    S.notes = S.notes.filter(x => !(x.type === 'req' && x.id === id));
    await send(id, 'acc'); await clearSlot(id); changed();
  }
  async function decline(id) {
    const p = P(); p.reqIn = p.reqIn.filter(r => r.id !== id); save();
    S.notes = S.notes.filter(x => !(x.type === 'req' && x.id === id));
    await send(id, 'dec'); await clearSlot(id); changed();
  }
  async function cancel(id) { const p = P(); p.reqOut = p.reqOut.filter(r => r.id !== id); save(); await send(id, 'dec'); changed(); }
  async function remove(id) { const p = P(); p.friends = p.friends.filter(f => f.id !== id); save(); await send(id, 'rm'); changed(); }
  async function invite(id, code) { if (!isFriend(id) || !code) return false; await send(id, 'inv', { code }); return true; }
  function dismiss(x) { S.notes = S.notes.filter(o => o !== x); changed(); }
  const online = id => { const t = S.pres[id]; return !!t && Date.now() - t < ONLINE_MS; };
  function list() { return P().friends.map(f => ({ id: f.id, n: f.n, on: online(f.id) })).sort((a, b) => (b.on - a.on) || a.n.localeCompare(b.n)); }

  SF.Friends = {
    supported: OK, start, gift, GIFT_DAY, CLUB_MAX, clubCreate, clubInvite, clubJoin, clubLeave, clubKick, clubMembers, clubUpdate: () => clubPublishMe(), add, accept, decline, cancel, remove, invite, dismiss, list, online,
    get connected() { return S.conns.length > 0; }, get started() { return S.started; }, get notes() { return S.notes; },
    rename() { if (S.conns.length) publishMe(); },
    onchange(f) { listeners.push(f); }, onnote: null
  };
})(window.SF);
