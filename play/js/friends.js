// Streamer Fighter – Freunde: per Spielername hinzufügen, Anfragen annehmen/ablehnen, sehen wer online ist, in die Party einladen.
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
    changed();
  }

  function onPub(topic, payload) {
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
    else if (m.k === 'inv') {
      const code = String(m.code || '').toUpperCase();
      if (isFriend(id) && age < INVITE_MS && /^[A-Z0-9]{5}$/.test(code) && !S.notes.some(x => x.type === 'inv' && x.id === id && x.code === code)) note({ type: 'inv', id, n, code });
      clearSlot(id);
    }
    changed();
  }
  function note(x) {
    if (x.type === 'req') S.notes = S.notes.filter(o => !(o.type === 'req' && o.id === x.id));
    if (x.type === 'inv') S.notes = S.notes.filter(o => !(o.type === 'inv' && o.id === x.id));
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
    supported: OK, start, add, accept, decline, cancel, remove, invite, dismiss, list, online,
    get connected() { return S.conns.length > 0; }, get started() { return S.started; }, get notes() { return S.notes; },
    rename() { if (S.conns.length) publishMe(); },
    onchange(f) { listeners.push(f); }, onnote: null
  };
})(window.SF);
