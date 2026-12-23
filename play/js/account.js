// Stream Fighter – Konto mit E-Mail (Supabase) und Cloud-Spielstand
// Ohne Anmeldung (Gast) wird nur auf diesem Gerät gespeichert. Angemeldet wird der Spielstand
// zusätzlich in der Cloud gespeichert und auf jedem Gerät nach dem Anmelden zurückgeholt.
// Hier steht nur der öffentliche Schlüssel (publishable key). Er darf im Spiel stehen.
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const URL0 = 'https://mholbaklcvbsuzaaoacz.supabase.co';
  const KEY = 'sb_publishable_V98ehIO17mhvJOj4YFOwcw_MLV5Vhza';
  const SITE = 'https://6trb5fsbgv-a11y.github.io/streamer-fighter/play/';
  const PROFILE_KEY = 'sf-profile', AUTH_KEY = 'sf-auth', SYNC_KEY = 'sf-sync';

  const mem = {};
  const raw = {
    get(k) { try { const v = localStorage.getItem(k); return v == null ? mem[k] : v; } catch (e) { return mem[k]; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* nur im Speicher */ } },
    del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) { /* egal */ } }
  };

  let session = null; try { session = JSON.parse(raw.get(AUTH_KEY) || 'null'); } catch (e) { session = null; }
  let pushTimer = 0, lastPushed = '', blockSave = false; // blockSave: Cloud-Stand geladen, Spiel lädt gleich neu
  const listeners = [];
  const A = SF.Account = {
    mode: 'local', configured: true, user: null, cloud: null, status: '',
    storage: {
      get: k => raw.get(k),
      set(k, v) { if (k === PROFILE_KEY && blockSave) return; raw.set(k, v); if (k === PROFILE_KEY && session) schedulePush(); }
    },
    onChange(fn) { listeners.push(fn); },
    _emit() { listeners.forEach(f => { try { f(A.user); } catch (e) { /* weiter */ } }); },
    privacyUrl: 'https://6trb5fsbgv-a11y.github.io/streamer-fighter/datenschutz.html'
  };

  function setSession(s) {
    session = s && s.access_token ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || (Math.floor(Date.now() / 1000) + (s.expires_in || 3600)), user: s.user ? { id: s.user.id, email: s.user.email } : (session && session.user) } : null;
    if (session) raw.set(AUTH_KEY, JSON.stringify(session)); else raw.del(AUTH_KEY);
    A.user = session ? session.user : null; A.mode = session ? 'cloud' : 'local'; A._emit();
  }
  A.user = session ? session.user : null; A.mode = session ? 'cloud' : 'local';

  function msgOf(j, fallback) {
    const m = (j && (j.msg || j.error_description || j.message || j.error)) || fallback || 'Es hat nicht geklappt.';
    if (/Invalid login credentials/i.test(m)) return 'E-Mail oder Passwort falsch.';
    if (/Email not confirmed/i.test(m)) return 'Bitte bestätige zuerst deine E-Mail (schau in dein Postfach, auch im Spam).';
    if (/already registered|already exists/i.test(m)) return 'Diese E-Mail ist schon registriert. Melde dich an.';
    if (/Password should be at least|weak/i.test(m)) return 'Das Passwort ist zu kurz oder zu einfach (mindestens 6 Zeichen).';
    if (/rate limit|too many/i.test(m)) return 'Zu viele Versuche. Bitte warte ein paar Minuten.';
    if (/invalid.*email|valid email/i.test(m)) return 'Das ist keine gültige E-Mail-Adresse.';
    return m;
  }
  async function call(path, opts) {
    opts = opts || {};
    const h = Object.assign({ apikey: KEY, 'Content-Type': 'application/json' }, opts.headers || {});
    if (opts.auth && session) h.Authorization = 'Bearer ' + session.access_token;
    let r; try { r = await fetch(URL0 + path, { method: opts.method || 'GET', headers: h, body: opts.body ? JSON.stringify(opts.body) : undefined, keepalive: !!opts.keepalive }); }
    catch (e) { throw new Error('Keine Verbindung zum Server. Bist du online?'); }
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
    if (!r.ok) { const err = new Error(msgOf(j, 'Fehler ' + r.status)); err.status = r.status; throw err; }
    return j;
  }
  async function fresh() {
    if (!session) return false;
    if (session.expires_at - 60 > Date.now() / 1000) return true;
    try { setSession(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token } })); return true; }
    catch (e) { if (e.status === 400 || e.status === 401) setSession(null); return false; }
  }

  // ---------- Anmelden / Registrieren ----------
  A.signUp = async function (email, password) {
    const j = await call('/auth/v1/signup?redirect_to=' + encodeURIComponent(SITE), { method: 'POST', body: { email: String(email).trim(), password } });
    if (j && j.access_token) { setSession(j); const r = await A.afterLogin(true); r.msg = 'Konto erstellt und angemeldet!'; return r; }
    return { msg: 'Fast fertig! Wir haben dir eine E-Mail geschickt. Klick auf den Link darin, geh dann zurück ins Spiel und melde dich hier an. Falls nach dem Klick „Website nicht erreichbar“ kommt: Das macht nichts, deine E-Mail ist trotzdem bestätigt.' };
  };
  A.signIn = async function (email, password) {
    setSession(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: String(email).trim(), password } }));
    return A.afterLogin(false);
  };
  A.forgot = async function (email) {
    await call('/auth/v1/recover?redirect_to=' + encodeURIComponent(SITE), { method: 'POST', body: { email: String(email).trim() } });
    return 'Wir haben dir eine E-Mail zum Zurücksetzen geschickt.';
  };
  A.setPassword = async function (password) {
    await fresh(); await call('/auth/v1/user', { method: 'PUT', auth: true, body: { password } });
    return 'Neues Passwort gespeichert.';
  };
  A.signOut = async function () {
    await flush();
    try { if (session) await call('/auth/v1/logout', { method: 'POST', auth: true }); } catch (e) { /* trotzdem abmelden */ }
    setSession(null); A.cloud = null; A.status = ''; raw.del(SYNC_KEY);
  };

  // ---------- Cloud-Spielstand ----------
  async function pull() {
    if (!(await fresh())) return null;
    const rows = await call('/rest/v1/profiles?select=save,is_admin,titles,display_name,updated_at&id=eq.' + session.user.id, { auth: true });
    return (rows && rows[0]) || null;
  }
  async function push(keepalive) {
    pushTimer = 0;
    if (!(await fresh())) return;
    postScore();
    const s = raw.get(PROFILE_KEY); if (!s || s === lastPushed) return;
    let save; try { save = JSON.parse(s); } catch (e) { return; }
    const stamp = new Date().toISOString();
    try {
      await call('/rest/v1/profiles?on_conflict=id', { method: 'POST', auth: true, keepalive, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: { id: session.user.id, display_name: String(save.name || '').slice(0, 24), save, updated_at: stamp } });
      raw.set(SYNC_KEY, stamp); lastPushed = s; A.status = 'In der Cloud gespeichert'; A._emit();
    } catch (e) { A.status = 'Cloud-Speichern hat nicht geklappt: ' + e.message; A._emit(); }
  }
  // ---------- Weltweite Rangliste: jeder angemeldete Spieler hat genau eine Zeile (Name, Level, Punkte, Siege) ----------
  let lastScore = '';
  // Sprache des Geräts (das Spiel selbst gibt es nur auf Deutsch) und Kontinent (aus dem Land im Profil, sonst aus der Zeitzone)
  A.lang = () => { const m = /^[a-z]{2,3}/i.exec((navigator.languages && navigator.languages[0]) || navigator.language || 'de'); return m ? m[0].toLowerCase() : 'de'; };
  A.continent = function () {
    const c = SF.Profile.p.country, k = SF.Profile.COUNTRIES.find(x => x[0] === c), M = { US: 'NA', CA: 'NA', MX: 'NA', BR: 'SA', AU: 'OC', JP: 'AS' };
    if (k && k[2]) return 'EU'; if (M[c]) return M[c];
    let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* unbekannt */ }
    if (/^America\/(Argentina|Sao_Paulo|Bogota|Lima|Santiago|Caracas|La_Paz|Montevideo|Asuncion|Guayaquil|Bahia|Fortaleza|Recife|Manaus|Belem)/.test(z)) return 'SA';
    return ({ America: 'NA', Asia: 'AS', Africa: 'AF', Australia: 'OC', Pacific: 'OC' })[z.split('/')[0]] || 'EU';
  };
  async function postScore() {
    try {
      const p = SF.Profile && SF.Profile.p; if (!p || !p.name || !session || blockSave) return;
      const lim = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v || 0)));
      const row = { user_id: session.user.id, display_name: String(p.name).trim().slice(0, 24) || 'Spieler', level: lim(SF.Progress.level(), 1, 1000), rank_points: lim(p.stats.rp, 0, 1e6), wins: lim(p.stats.wins, 0, 1e7), lang: A.lang(), continent: A.continent() };
      const k = JSON.stringify(row); if (k === lastScore) return;
      lastScore = k;
      try { // erst die eigene Zeile ändern; gibt es noch keine, eine anlegen
        const val = Object.assign({}, row, { updated_at: new Date().toISOString() }), upd = Object.assign({}, val); delete upd.user_id;
        const hit = await call('/rest/v1/leaderboard?select=user_id&user_id=eq.' + row.user_id, { method: 'PATCH', auth: true, headers: { Prefer: 'return=representation' }, body: upd });
        if (!hit || !hit.length) await call('/rest/v1/leaderboard', { method: 'POST', auth: true, headers: { Prefer: 'return=minimal' }, body: val });
      }
      catch (e) { lastScore = ''; }
    } catch (e) { /* Rangliste ist nicht wichtig genug, um das Speichern zu stören */ }
  }
  // Die besten 100 (weltweit, in Europa oder in der eigenen Sprache). Lesen darf jeder, auch Gäste.
  A.topList = async function (scope) {
    const flt = scope === 'eu' ? '&continent=eq.EU' : scope === 'land' ? '&lang=eq.' + A.lang() : '';
    if (session && await fresh()) await postScore();
    const rows = (await call('/rest/v1/leaderboard?select=user_id,display_name,level,rank_points,wins&order=rank_points.desc,level.desc,wins.desc&limit=100' + flt)) || [];
    const id = session && session.user.id, i = rows.findIndex(r => r.user_id === id);
    let me = i >= 0 ? i + 1 : 0;
    if (id && !me && (scope !== 'eu' || A.continent() === 'EU')) { // nicht unter den ersten 100: zählen, wie viele mehr Punkte haben
      const p = SF.Profile.p, more = await call('/rest/v1/leaderboard?select=user_id&limit=1000&rank_points=gt.' + Math.max(0, p.stats.rp | 0) + flt);
      me = more && more.length < 1000 ? more.length + 1 : 0;
    }
    return { list: rows, me, id };
  };
  function schedulePush() { if (pushTimer) clearTimeout(pushTimer); pushTimer = setTimeout(push, 2500); }
  async function flush() { if (pushTimer) { clearTimeout(pushTimer); pushTimer = 0; } await push(); }
  A.flush = flush;
  window.addEventListener('beforeunload', () => { if (pushTimer && !blockSave) { clearTimeout(pushTimer); push(true); } });

  // Rechte aus der Cloud (Admin, Titel) aufs Profil übertragen. Die Cloud kann nur geben, nicht wegnehmen.
  function applyCloudFlags(p, row) {
    if (!row) return false; let ch = false;
    if (row.is_admin && !p.admin) { p.admin = true; p.adminEver = true; ch = true; }
    if (Array.isArray(row.titles)) { if (!Array.isArray(p.titles)) p.titles = []; for (const t of row.titles) if (t && !p.titles.includes(t)) { p.titles.push(t); ch = true; } }
    return ch;
  }

  function restore(row) {
    const p = row.save; applyCloudFlags(p, row);
    try { const loc = JSON.parse(raw.get(PROFILE_KEY) || 'null'); if (loc && loc.keys) p.keys = loc.keys; } catch (e) { /* Tasten vom Gerät behalten */ }
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = 0; }
    raw.set(PROFILE_KEY, JSON.stringify(p)); blockSave = true; if (row.updated_at) raw.set(SYNC_KEY, new Date(row.updated_at).toISOString()); lastPushed = '';
  }
  const hasSave = row => row && row.save && typeof row.save === 'object' && typeof row.save.coins === 'number';
  // Nach dem Anmelden: Cloud-Stand holen oder (beim ersten Mal) den Gast-Stand hochladen.
  A.afterLogin = async function (isNew) {
    const row = await pull(); A.cloud = row;
    if (hasSave(row)) { restore(row); return { reload: true, restored: true }; }
    // Keine (oder leere) Cloud-Sicherung: den Stand von diesem Gerät hochladen, Admin/Titel aus der Cloud übernehmen
    const p = SF.Profile && SF.Profile.p; if (p && applyCloudFlags(p, row)) SF.Profile.save();
    lastPushed = ''; await push();
    return { reload: false, uploaded: true, isNew: !!isNew };
  };

  // Beim Start: über einen E-Mail-Link gekommen? Dann Sitzung übernehmen. Sonst Rechte aus der Cloud prüfen.
  A.init = async function () {
    const h = location.hash || '';
    if (/access_token=/.test(h)) {
      const q = new URLSearchParams(h.slice(1));
      history.replaceState(null, '', location.pathname + location.search);
      setSession({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: +q.get('expires_in') || 3600 });
      try { const u = await call('/auth/v1/user', { auth: true }); session.user = { id: u.id, email: u.email }; setSession(session); }
      catch (e) { setSession(null); return { error: e.message }; }
      return { type: q.get('type') || 'login' };
    }
    if (/error_description=/.test(h)) { const q = new URLSearchParams(h.slice(1)); history.replaceState(null, '', location.pathname + location.search); return { error: q.get('error_description') }; }
    if (!session) return null;
    try {
      const row = await pull(); A.cloud = row;
      // Auf einem anderen Gerät weitergespielt? Dann den neueren Cloud-Stand holen.
      if (hasSave(row) && row.updated_at && new Date(row.updated_at).toISOString() !== raw.get(SYNC_KEY) && new Date(row.updated_at) > new Date(raw.get(SYNC_KEY) || 0)) { restore(row); return { reload: true }; }
      if (row) { const p = SF.Profile && SF.Profile.p; if (p && applyCloudFlags(p, row)) SF.Profile.save(); }
      if (!hasSave(row)) { lastPushed = ''; schedulePush(); } else postScore();
    } catch (e) { /* offline: lokal weiterspielen */ }
    return null;
  };
})(window.SF);
