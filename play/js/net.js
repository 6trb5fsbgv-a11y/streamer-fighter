// Stream Fighter – Freunde einladen (direkte Verbindung per WebRTC, ohne eigenen Server)
// Ablauf: Host erstellt Einladungscode -> Freund fügt ihn ein und bekommt einen Antwort-Code -> Host fügt den Antwort-Code ein.
// Der Host rechnet das Spiel und schickt Bild + Ton; der Freund schickt nur seine Eingaben zurück.
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const OK = typeof RTCPeerConnection === 'function';

  // ---------- Codes: JSON -> komprimiert -> Base64 ----------
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
  async function pipe(bytes, Stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Stream('deflate-raw'))).arrayBuffer()); }
  async function pack(obj) {
    let bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (window.CompressionStream) { try { return 'SFz.' + b64(await pipe(bytes, CompressionStream)); } catch (e) { /* unkomprimiert */ } }
    return 'SF.' + b64(bytes);
  }
  async function unpack(text) {
    const m = /(SFz?)\.([A-Za-z0-9_-]{20,})/.exec(String(text || '').replace(/\s+/g, ''));
    if (!m) throw new Error('Das ist kein gültiger Code. Kopiere ihn bitte komplett.');
    let bytes;
    try { bytes = unb64(m[2]); } catch (e) { throw new Error('Der Code ist beschädigt. Kopiere ihn bitte komplett.'); }
    if (m[1] === 'SFz') {
      if (!window.DecompressionStream) throw new Error('Dieser Browser ist zu alt für Einladungen. Bitte aktualisieren.');
      try { bytes = await pipe(bytes, DecompressionStream); } catch (e) { throw new Error('Der Code ist unvollständig. Kopiere ihn bitte komplett.'); }
    }
    try { return JSON.parse(new TextDecoder().decode(bytes)); } catch (e) { throw new Error('Der Code ist beschädigt.'); }
  }

  function gathered(pc, ms) {
    return new Promise(res => {
      if (pc.iceGatheringState === 'complete') return res();
      const t = setTimeout(res, ms);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
    });
  }
  function preferVP8(tr) {
    try {
      if (!tr || !tr.setCodecPreferences || !RTCRtpReceiver.getCapabilities) return;
      const cs = RTCRtpReceiver.getCapabilities('video').codecs;
      const pick = cs.filter(c => /vp8|rtx/i.test(c.mimeType));
      if (pick.some(c => /vp8/i.test(c.mimeType))) tr.setCodecPreferences(pick);
    } catch (e) { /* Standard-Codecs */ }
  }

  // ---------- Verbindung (eine pro Freund) ----------
  class Link {
    constructor() { this.pc = null; this.dc = null; this.state = 'new'; this.onmsg = null; this.onstate = null; }
    _setup(pc) {
      this.pc = pc;
      pc.addEventListener('connectionstatechange', () => {
        const s = pc.connectionState;
        if (s === 'connected') this._st('connected');
        else if (s === 'failed' || s === 'closed') this._st('closed');
        else if (s === 'disconnected') { clearTimeout(this._dt); this._dt = setTimeout(() => { if (pc.connectionState === 'disconnected') this._st('closed'); }, 5000); }
      });
    }
    _dc(dc) {
      this.dc = dc;
      dc.onopen = () => this._st('open');
      dc.onclose = () => this._st('closed');
      dc.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } if (m && typeof m === 'object' && this.onmsg) this.onmsg(m); };
    }
    _st(s) { if (this.state === 'closed' || this.state === s) return; if (s === 'connected' && this.state === 'open') return; this.state = s; if (this.onstate) this.onstate(s); }
    get open() { return !!this.dc && this.dc.readyState === 'open'; }
    send(m) { if (this.open) { try { this.dc.send(JSON.stringify(m)); } catch (e) { /* Verbindung weg */ } } }
    close() { try { if (this.dc) this.dc.close(); if (this.pc) this.pc.close(); } catch (e) { /* egal */ } this._st('closed'); }

    // Host: Einladung mit Bild/Ton erstellen
    async invite(stream) {
      if (!OK) throw new Error('Dieser Browser kann keine Direktverbindung (WebRTC).');
      const pc = new RTCPeerConnection({ iceServers: ICE }); this._setup(pc);
      this._dc(pc.createDataChannel('sf', { ordered: true }));
      if (stream) stream.getTracks().forEach(t => { const s = pc.addTrack(t, stream); if (t.kind === 'video') preferVP8(pc.getTransceivers().find(x => x.sender === s)); });
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc, 3500);
      this.state = 'invited';
      return pack({ k: 'o', v: 1, sdp: pc.localDescription.sdp });
    }
    async accept(code) {
      const o = await unpack(code);
      if (o.k !== 'a') throw new Error(o.k === 'o' ? 'Das ist dein eigener Einladungscode. Füge hier den Antwort-Code deines Freundes ein.' : 'Das ist kein Antwort-Code.');
      if (this.pc.signalingState !== 'have-local-offer') throw new Error('Diese Einladung wurde schon benutzt. Erstelle eine neue.');
      await this.pc.setRemoteDescription({ type: 'answer', sdp: String(o.sdp) });
      this.state = 'connecting';
    }
    // Freund: Einladung annehmen, liefert den Antwort-Code
    async join(code, ontrack) {
      if (!OK) throw new Error('Dieser Browser kann keine Direktverbindung (WebRTC).');
      const o = await unpack(code);
      if (o.k !== 'o') throw new Error(o.k === 'a' ? 'Das ist ein Antwort-Code. Den braucht dein Freund, nicht du.' : 'Das ist kein Einladungscode.');
      const pc = new RTCPeerConnection({ iceServers: ICE }); this._setup(pc);
      pc.ondatachannel = e => this._dc(e.channel);
      pc.ontrack = e => ontrack && ontrack(e.streams[0] || new MediaStream([e.track]));
      await pc.setRemoteDescription({ type: 'offer', sdp: String(o.sdp) });
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc, 3500);
      this.state = 'connecting';
      return pack({ k: 'a', v: 1, sdp: pc.localDescription.sdp });
    }
    // Host: Bildqualität begrenzen (Freunde mit langsamer Leitung)
    tune(h) {
      if (!this.pc) return;
      this.pc.getSenders().forEach(s => {
        if (!s.track || s.track.kind !== 'video' || !s.getParameters) return;
        try { const p = s.getParameters(); if (!p.encodings || !p.encodings.length) p.encodings = [{}]; p.encodings[0].maxBitrate = 2500000; p.encodings[0].maxFramerate = 60; p.encodings[0].scaleResolutionDownBy = Math.max(1, h / 720); s.setParameters(p).catch(() => {}); } catch (e) { /* Standard */ }
      });
    }
  }

  // ---------- Party mit kurzem Code (braucht den Party-Server, siehe server/party-server.js) ----------
  // Hier die Adresse deines Party-Servers eintragen, z. B. 'https://streamer-fighter-party.onrender.com'.
  // Dann müssen deine Freunde nichts einstellen. Im Spiel kann man sie auch unter „Party-Server“ ändern.
  const PARTY_SERVER = '';
  const KEY = 'sf-party-server';
  function server() { let s = ''; try { s = localStorage.getItem(KEY) || ''; } catch (e) { /* kein Speicher */ } return (s || PARTY_SERVER).trim().replace(/\/+$/, ''); }
  function setServer(v) { try { v = String(v || '').trim(); if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* kein Speicher */ } }
  const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const wait = ms => new Promise(r => setTimeout(r, ms));

  class Party {
    constructor(base) { this.base = base; this.code = ''; this.id = ''; this.token = ''; this.alive = false; this.onmsg = null; this.onclose = null; }
    async _post(path, body) {
      let r;
      try { r = await fetch(this.base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); } catch (e) { throw new Error('Party-Server nicht erreichbar.'); }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Party-Server-Fehler (' + r.status + ').');
      return j;
    }
    async create() { const j = await this._post('/api/party'); this.code = j.code; this.id = j.id; this.token = j.token; this._loop(); return j.code; }
    async join(code) { const j = await this._post('/api/party/' + encodeURIComponent(code) + '/join'); this.code = j.code; this.id = j.id; this.token = j.token; this._loop(); }
    send(to, data) { if (!this.alive) return Promise.resolve(); return this._post('/api/party/' + this.code + '/send', { id: this.id, token: this.token, to, data }).catch(() => {}); }
    leave() { if (!this.alive) return; this.alive = false; this._post('/api/party/' + this.code + '/leave', { id: this.id, token: this.token }).catch(() => {}); }
    async _loop() {
      this.alive = true; let fails = 0;
      while (this.alive) {
        try {
          const r = await fetch(this.base + '/api/party/' + this.code + '/poll?id=' + encodeURIComponent(this.id) + '&token=' + this.token);
          if (!this.alive) break;
          if (r.status === 404 || r.status === 403) { this.alive = false; if (this.onclose) this.onclose(); break; }
          const j = await r.json(); fails = 0;
          for (const m of (j.msgs || [])) {
            if (m && m.t === 'closed') { this.alive = false; if (this.onclose) this.onclose(); break; }
            if (m && typeof m === 'object' && this.onmsg) this.onmsg(m);
          }
        } catch (e) { if (++fails > 20) { this.alive = false; if (this.onclose) this.onclose(); break; } await wait(1500); }
      }
    }
  }

  // ---------- Party ohne eigenen Server: über einen öffentlichen Vermittler (MQTT) ----------
  // Host und Freunde tauschen darüber nur die Verbindungsdaten aus (verschlüsselt mit dem Party-Code),
  // danach läuft das Spiel direkt zwischen euch. Kein Konto, keine Einrichtung nötig.
  const RELAYS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const te = new TextEncoder(), td = new TextDecoder();
  const S = s => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function packet(h, body) { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n); const o = new Uint8Array(1 + len.length + body.length); o[0] = h; o.set(len, 1); o.set(body, 1 + len.length); return o; }
  const rid = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); };
  function newCode() { const a = new Uint8Array(5); crypto.getRandomValues(a); return Array.from(a, b => ABC[b % 32]).join(''); }

  // Minimaler MQTT-3.1.1-Client über WebSocket (nur QoS 0)
  class Mqtt {
    constructor(url) { this.url = url; this.ws = null; this.buf = new Uint8Array(0); this.pid = 1; this.subs = {}; this.onpub = null; this.onclose = null; this.ping = 0; }
    connect(id, will) {
      return new Promise((ok, no) => {
        let done = false; const fin = (f, v) => { if (!done) { done = true; clearTimeout(t); f(v); } };
        const t = setTimeout(() => { fin(no, new Error('timeout')); try { this.ws.close(); } catch (e) { /* egal */ } }, 7000);
        let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { fin(no, e); return; }
        ws.binaryType = 'arraybuffer';
        ws.onopen = () => {
          let flags = 2, tail = S(id);
          if (will) { flags |= 4 | (will.retain ? 32 : 0); tail = tail.concat(S(will.topic), [will.msg.length >> 8, will.msg.length & 255], Array.from(will.msg)); }
          ws.send(packet(0x10, [...S('MQTT'), 4, flags, 0, 60].concat(tail)));
        };
        ws.onmessage = e => { const a = new Uint8Array(e.data), b = new Uint8Array(this.buf.length + a.length); b.set(this.buf); b.set(a, this.buf.length); this.buf = b; this._read(ok2 => fin(ok, ok2), err => fin(no, err)); };
        ws.onerror = () => fin(no, new Error('Verbindung fehlgeschlagen'));
        ws.onclose = () => { clearInterval(this.ping); fin(no, new Error('getrennt')); if (this.onclose) this.onclose(); };
      });
    }
    _read(onConn, onFail) {
      for (;;) {
        const b = this.buf; if (b.length < 2) return;
        let i = 1, mul = 1, len = 0, d;
        do { if (i >= b.length) return; d = b[i++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
        if (b.length < i + len) return;
        const type = b[0] >> 4, body = b.subarray(i, i + len); this.buf = b.slice(i + len);
        if (type === 2) { if (body[1] === 0) { this.ping = setInterval(() => this._send(packet(0xC0, [])), 25000); onConn(this); } else onFail(new Error('abgelehnt')); }
        else if (type === 9) { const id = (body[0] << 8) | body[1]; const f = this.subs[id]; delete this.subs[id]; if (f) f(); }
        else if (type === 3) {
          const tl = (body[0] << 8) | body[1], topic = td.decode(body.subarray(2, 2 + tl)), qos = (b[0] >> 1) & 3;
          const payload = body.slice(2 + tl + (qos ? 2 : 0));
          if (this.onpub) this.onpub(topic, payload);
        }
      }
    }
    _send(p) { try { if (this.ws && this.ws.readyState === 1) this.ws.send(p); } catch (e) { /* getrennt */ } }
    sub(topic) { const id = this.pid++ & 0xffff || 1; return new Promise(ok => { this.subs[id] = ok; this._send(packet(0x82, [id >> 8, id & 255, ...S(topic), 0])); setTimeout(ok, 3000); }); }
    // retain: der Vermittler hebt die letzte Nachricht auf (leere Nachricht + retain löscht sie)
    pub(topic, bytes, retain) { const t = S(topic), o = new Uint8Array(t.length + bytes.length); o.set(t); o.set(bytes, t.length); this._send(packet(retain ? 0x31 : 0x30, o)); }
    get open() { return !!this.ws && this.ws.readyState === 1; }
    close() { clearInterval(this.ping); this.onclose = null; this._send(packet(0xE0, [])); try { this.ws.close(); } catch (e) { /* egal */ } }
  }

  // Schlüssel und Kanal aus dem Party-Code ableiten (der Code selbst steht nirgends im Klartext)
  async function codeKeys(code) {
    const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s)));
    const topic = 'streamerfighter/v1/' + Array.from((await h('sf-topic|' + code)).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
    const key = await crypto.subtle.importKey('raw', (await h('sf-key|' + code)).slice(0, 16), 'AES-GCM', false, ['encrypt', 'decrypt']);
    return { topic, key };
  }
  async function seal(key, obj) { const iv = crypto.getRandomValues(new Uint8Array(12)); const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)))); const o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
  async function open(key, bytes) { try { const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)); const m = JSON.parse(td.decode(p)); return m && typeof m === 'object' ? m : null; } catch (e) { return null; } }
  const relayOK = typeof WebSocket !== 'undefined' && !!(window.crypto && crypto.subtle && crypto.getRandomValues);

  // Gleiche Schnittstelle wie Party (create, join, send, leave, onmsg, onclose)
  // Der Host ist bei allen Vermittlern gleichzeitig: hakt einer, finden ihn die Freunde über den anderen.
  class RelayParty {
    constructor() { this.code = ''; this.alive = false; this.host = false; this.me = ''; this.guests = new Set(); this.onmsg = null; this.onclose = null; this.mqs = []; this.k = null; this.busy = 0; this.seen = new Set(); }
    // Alles läuft über beide Vermittler: doppelte Nachrichten nur einmal annehmen
    _twice(m) { if (!m.i) return false; if (this.seen.has(m.i)) return true; this.seen.add(m.i); return false; }
    async create() {
      if (!relayOK) throw new Error('Partys gehen in dieser Version nicht.');
      for (let tries = 0; tries < 4; tries++) {
        const code = newCode(), k = await codeKeys(code), st = { taken: false, off: false };
        let left = RELAYS.length;
        const ok = await new Promise(done => RELAYS.forEach(url => this._hostOpen(url, k, st).then(mq => {
          if (mq && !st.off) {
            if (!this.alive) { this.code = code; this.k = k; this.host = true; this.me = 'h'; this.alive = true; }
            this._hostUse(mq, url); done(true);
          } else if (mq) mq.close();
          if (--left === 0) done(false);
        })));
        if (ok) return code;
        st.off = true;
        if (!st.taken) break;
      }
      throw new Error('Keine Verbindung zum Party-Dienst. Prüf deine Internetverbindung.');
    }
    // Bei einem Vermittler anmelden; null = geht nicht oder Code dort schon vergeben
    async _hostOpen(url, k, st) {
      const mq = new Mqtt(url);
      try { await mq.connect('sfh' + rid(6), { topic: k.topic + '/all', msg: await seal(k.key, { k: 'closed', w: 1 }) }); } catch (e) { return null; }
      if (st) { // Gibt es den Code gerade schon? Dann antwortet der andere Host.
        const nonce = rid(6); let taken = false;
        mq.onpub = async (t, b) => { const m = await open(k.key, b); if (m && m.k === 'taken') taken = true; };
        await mq.sub(k.topic + '/p/' + nonce);
        mq.pub(k.topic + '/h', await seal(k.key, { k: 'probe', f: nonce }));
        await wait(1200);
        if (taken) { st.taken = true; mq.close(); return null; }
      }
      return mq.open ? mq : null;
    }
    _hostUse(mq, url) {
      if (!this.alive) { mq.close(); return; }
      this.mqs.push(mq);
      mq.onpub = (t, b) => this._hostMsg(mq, b);
      mq.onclose = () => { this.mqs = this.mqs.filter(x => x !== mq); this._hostBack(url); };
      mq.sub(this.k.topic + '/h');
    }
    // Verbindung zu einem Vermittler weg: neu anmelden, der Party-Code bleibt gültig
    async _hostBack(url) {
      this.busy++;
      for (let i = 0; i < 6 && this.alive; i++) {
        await wait(1500 + i * 1500); if (!this.alive) break;
        const mq = await this._hostOpen(url, this.k, null);
        if (mq) { this.busy--; this._hostUse(mq, url); return; }
      }
      this.busy--;
      if (!this.mqs.length && !this.busy) this._lost();
    }
    async _hostMsg(mq, bytes) {
      const m = await open(this.k.key, bytes); if (!m || !this.alive) return;
      const f = String(m.f || '').slice(0, 32);
      if (m.k === 'probe') mq.pub(this.k.topic + '/p/' + f, await seal(this.k.key, { k: 'taken' }));
      else if (m.k === 'ping' && /^g[0-9a-f]{12}$/.test(f)) {
        // Spiele vor 1.9.1 melden sich bei jedem Vermittler unter anderem Namen: nur einmal annehmen
        if (m.v !== 2 && mq !== this.mqs[0]) return;
        mq.pub(this.k.topic + '/g/' + f, await seal(this.k.key, { k: 'pong' }));
        if (!this.guests.has(f)) { this.guests.add(f); if (this.onmsg) this.onmsg({ from: 'srv', t: 'join', who: f }); }
      } else if (m.k === 'data' && this.guests.has(f) && m.d && typeof m.d === 'object') { if (!this._twice(m) && this.onmsg) this.onmsg(Object.assign({}, m.d, { from: f })); }
      else if (m.k === 'leave' && this.guests.has(f)) { this.guests.delete(f); if (this.onmsg) this.onmsg({ from: 'srv', t: 'left', who: f }); }
    }
    async join(code) {
      if (!relayOK) throw new Error('Partys gehen in dieser Version nicht.');
      code = cleanCode(code); const k = await codeKeys(code), me = 'g' + rid(6);
      // Alle Vermittler gleichzeitig fragen – wer zuerst vom Host Antwort bekommt, gewinnt
      let reached = 0, won = false, gave = false, left = RELAYS.length, done;
      const result = new Promise(r => { done = r; });
      const fail = () => { if (--left === 0 && !won) done(false); };
      RELAYS.forEach(async url => {
        const mq = new Mqtt(url);
        try { await mq.connect('sf' + me, { topic: k.topic + '/h', msg: await seal(k.key, { k: 'leave', f: me }) }); } catch (e) { fail(); return; }
        if (gave || (won && !this.alive)) { mq.close(); return; }
        reached++; this.mqs.push(mq);
        mq.onclose = () => { this.mqs = this.mqs.filter(x => x !== mq); if (won && !this.mqs.length) this._lost(); };
        mq.onpub = async (t, b) => {
          const m = await open(k.key, b); if (!m) return;
          if (!won && !gave && (m.k === 'pong' || m.k === 'data')) { won = true; Object.assign(this, { code, k, me, alive: true }); done(true); }
          if (m.k === 'pong' || !this.alive) return;
          if (m.k === 'closed') { if (m.w && this.mqs.length > 1) return; this.alive = false; this.mqs.forEach(x => x.close()); if (this.onclose) this.onclose(); }
          else if (m.k === 'data' && m.d && typeof m.d === 'object' && !this._twice(m) && this.onmsg) this.onmsg(Object.assign({}, m.d, { from: 'h' }));
        };
        await mq.sub(k.topic + '/g/' + me); await mq.sub(k.topic + '/all');
        const ping = await seal(k.key, { k: 'ping', f: me, v: 2 });
        for (let i = 0; i < 20 && !won; i++) { if (i % 2 === 0) mq.pub(k.topic + '/h', ping); await wait(500); }
        fail();
      });
      if (await result) return;
      gave = true; this.mqs.forEach(mq => mq.close());
      throw new Error(reached ? 'Diese Party gibt es nicht (mehr). Prüf den Code – der Host muss die Party offen haben.' : 'Keine Verbindung zum Party-Dienst. Prüf deine Internetverbindung.');
    }
    async send(to, data) {
      if (!this.alive) return;
      const env = await seal(this.k.key, { k: 'data', f: this.me, d: data, i: rid(6) });
      this.mqs.forEach(mq => mq.pub(this.k.topic + (this.host ? '/g/' + to : '/h'), env));
    }
    async leave() {
      if (!this.alive) return; this.alive = false;
      const all = this.mqs;
      try { const m = await seal(this.k.key, this.host ? { k: 'closed' } : { k: 'leave', f: this.me }); all.forEach(mq => mq.pub(this.k.topic + (this.host ? '/all' : '/h'), m)); } catch (e) { /* egal */ }
      setTimeout(() => all.forEach(mq => mq.close()), 300);
    }
    _lost() { if (!this.alive) return; this.alive = false; if (this.onclose) this.onclose(); }
  }
  // Eigener Party-Server eingetragen? Dann den, sonst den öffentlichen Vermittler.
  const makeParty = () => { const b = server(); return b ? new Party(b) : new RelayParty(); };

  SF.Net = { Link, Party, RelayParty, makeParty, partyOK: relayOK, supported: OK, pack, unpack, server, setServer, cleanCode, Mqtt, RELAYS, rid };
})(window.SF);
