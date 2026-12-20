// Streamer Fighter – Konto (vorbereitet für später)
// Im Moment wird der Spielstand nur auf diesem Gerät gespeichert (localStorage).
// Später kann hier ein Login per E-Mail angeschlossen werden (zum Beispiel Supabase oder Firebase):
// dann liefern get/set den Spielstand aus dem Konto, und signIn/signOut melden an und ab.
// Das Profil (profile.js) liest und schreibt nur über SF.Account.storage.
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const mem = {};
  const local = {
    get(k) { try { const v = localStorage.getItem(k); return v == null ? mem[k] : v; } catch (e) { return mem[k]; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* nur im Speicher */ } }
  };
  const listeners = [];
  SF.Account = {
    // 'local' = nur auf diesem Gerät. Später z. B. 'cloud', wenn ein Login-Dienst eingerichtet ist.
    mode: 'local',
    configured: false,
    user: null,
    storage: local,
    signIn(/* email */) { return Promise.reject(new Error('Anmelden per E-Mail kommt bald. Dein Spielstand ist auf diesem Gerät gespeichert.')); },
    signOut() { return Promise.resolve(); },
    onChange(fn) { listeners.push(fn); },
    _emit() { listeners.forEach(f => { try { f(SF.Account.user); } catch (e) { /* weiter */ } }); }
  };
})(window.SF);
