// Stream Fighter – Spielablauf, Eingabe, Menüs, Chat
(function (SF) {
  'use strict';
  const { World, Engine, Render, Audio, Fighters, Skins, AI, Profile } = SF;
  const { Stage, Cam, FX } = World;
  const G = Engine.G;
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const SLOT_COLORS = ['#ff4a5a', '#3aa0ff', '#ffd21f', '#3ddc6a'];
  const CTRL_NAMES = { kb1: 'Tastatur 1', kb2: 'Tastatur 2', pad0: 'Gamepad 1', pad1: 'Gamepad 2', pad2: 'Gamepad 3', pad3: 'Gamepad 4', touch: 'Touch' };
  const isTouch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const Net = SF.Net, Friends = SF.Friends, Progress = SF.Progress;
  if (Net && Net.supported) CTRL_NAMES.net = 'Online-Freund';
  const video = $('remote'), touchEl = $('touch');

  let W = 1280, H = 720, dpr = 1, time = 0;
  let scene = 'title', paused = false, countdown = 0, endT = 0, timeLeft = 0, timed = false, winner = null;
  let sfxPref = true;
  let training = false;
  let rankedMatch = false; // Ranked-Kampf (1 gegen 1 gegen eine starke CPU) // Trainingsmodus: Dummy wehrt sich nicht, Schadenszahlen und Combo-Zähler
  const train = { n: 0, dmg: 0, lastF: -999, pre: '', best: 0 };
  const settings = { stocks: 3, time: 0, items: 1, chat: 1, map: Profile.p.prefs.map || 'random' };

  // ---------- Vorbereitung ----------
  Fighters.buildSkins(); World.buildIsland(); World.buildBackground();
  const ROSTER = Fighters.ROSTER;
  // ALL = Streamer (falls js/streamers.js vorhanden) + eigene Figuren; dahinter folgt "Eigener Skin"
  let ALL = ROSTER.slice(), CUSTOM_I = ALL.length;
  const custom = { skin: Fighters.CUSTOM.skinObj, name: 'Eigener Skin', kit: 0 };

  let slots = [
    { type: 'human', ctrl: isTouch ? 'touch' : 'kb1', char: 0, lvl: 5 },
    { type: 'cpu', ctrl: 'kb2', char: 2, lvl: 5 },
    { type: 'off', ctrl: 'pad0', char: 4, lvl: 4 },
    { type: 'off', ctrl: 'pad1', char: 6, lvl: 4 }
  ];
  let activeSlot = 0;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    Cam.W = W; Cam.H = H; Cam.dpr = dpr;
  }
  addEventListener('resize', resize); resize();

  // ---------- Eingabe ----------
  const keys = {};
  let rebind = null; // { who, act, i } während auf eine neue Taste gewartet wird
  // Tastenbelegung kommt aus dem Profil (Einstellungen → Tasten)
  const any = arr => (arr || []).some(k => k && keys[k]);
  const touch = { x: 0, y: 0, attack: 0, special: 0, special2: 0, shield: 0, ultra: 0, jump: 0 };
  const tEdge = {}; // kurzes Antippen zählt mindestens ein Bild lang
  function readTouch() { const o = Object.assign({}, touch); for (const k in tEdge) if (tEdge[k]) { o[k] = 1; tEdge[k] = 0; } return o; }

  // Maus (für Spieler mit Tastatur 1): Linksklick = Angriff, Rechtsklick = Spezial, Mausrad-Klick = Schild.
  // Ohne gedrückte Richtungstaste zielt der Klick in Richtung Mauszeiger.
  const mouse = { l: 0, r: 0, m: 0, lEdge: false, rEdge: false, mEdge: false, x: 0, y: 0 };
  const onMouseDown = e => {
    if (e.pointerType !== 'mouse') return;
    Audio.init(); mouse.x = e.clientX; mouse.y = e.clientY;
    if (e.button === 0) { mouse.l = 1; mouse.lEdge = true; }
    if (e.button === 2) { mouse.r = 1; mouse.rEdge = true; }
    if (e.button === 1) { mouse.m = 1; mouse.mEdge = true; e.preventDefault(); }
  };
  [cv, video].forEach(el => {
    el.addEventListener('pointerdown', onMouseDown);
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('auxclick', e => e.preventDefault());
  });
  addEventListener('pointerup', e => { if (e.button === 0) mouse.l = 0; if (e.button === 2) mouse.r = 0; if (e.button === 1) mouse.m = 0; });
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });

  // Richtung aus einem Klickpunkt (Bildschirm) bestimmen, falls keine Richtung gedrückt ist
  function aimAt(o, f, sx, sy) {
    if (!f || o.x || o.y) return;
    const wx = Cam.x + (sx - W / 2) / Cam.zoom, wy = Cam.y + (sy - H / 2) / Cam.zoom;
    const dx = wx - f.x, dy = wy - (f.y - 50);
    if (Math.hypot(dx, dy) > 45) { if (Math.abs(dy) > Math.abs(dx) * 1.1) o.y = Math.sign(dy); else o.x = Math.sign(dx); }
  }

  function readInput(ctrl, f) {
    const o = Engine.blankIn();
    if (ctrl === 'kb1' || ctrl === 'kb2') {
      const m = Profile.p.keys[ctrl];
      o.x = (any(m.r) ? 1 : 0) - (any(m.l) ? 1 : 0); o.y = (any(m.d) ? 1 : 0) - (any(m.u) ? 1 : 0);
      o.jump = any(m.jump) ? 1 : 0; o.attack = any(m.attack) ? 1 : 0; o.special = any(m.special) ? 1 : 0; o.shield = any(m.shield) ? 1 : 0;
      o.special2 = any(m.special2) ? 1 : 0; o.ultra = any(m.ultra) ? 1 : 0;
      if (ctrl === 'kb1') {
        const M = Profile.p.mouse; let aim = false;
        [[mouse.l || mouse.lEdge, mouse.lEdge, M.left], [mouse.r || mouse.rEdge, mouse.rEdge, M.right], [mouse.m || mouse.mEdge, mouse.mEdge, M.middle]].forEach(([on, edge, act]) => {
          if (on && act) o[act] = 1;
          if (edge && (act === 'attack' || act === 'special' || act === 'special2' || act === 'ultra')) aim = true;
        });
        if (aim && M.aim) aimAt(o, f, mouse.x, mouse.y);
        mouse.lEdge = mouse.rEdge = mouse.mEdge = false;
      }
    } else if (ctrl === 'touch') Object.assign(o, readTouch());
    else if (ctrl && ctrl.startsWith('net')) netInput(+ctrl.slice(3), o, f);
    else if (ctrl && ctrl.startsWith('pad')) {
      const p = pads()[+ctrl.slice(3)];
      if (p) {
        const b = i => p.buttons[i] && p.buttons[i].pressed ? 1 : 0;
        let ax = p.axes[0] || 0, ay = p.axes[1] || 0;
        if (Math.abs(ax) < 0.25) ax = 0; if (Math.abs(ay) < 0.25) ay = 0;
        o.x = Math.max(-1, Math.min(1, ax + b(15) - b(14))); o.y = Math.max(-1, Math.min(1, ay + b(13) - b(12)));
        // A Angriff · B Spezial 1 · Y Spezial 2 · X Sprung · LB/RB Schild · LT/RT Ultra
        o.attack = b(0); o.special = b(1); o.jump = b(2); o.special2 = b(3); o.shield = b(4) || b(5); o.ultra = b(6) || b(7);
      }
    }
    return o;
  }
  function pads() { try { return navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : []; } catch (e) { return []; } }

  addEventListener('keydown', e => {
    if (rebind) { e.preventDefault(); onRebindKey(e.code); return; }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    Audio.init(); startMenuMusic();
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    onKey(e.code);
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  addEventListener('pointerdown', () => { Audio.init(); startMenuMusic(); }, { once: false });

  // Emote-Tasten (Emote 1–4) eines Tastatur-Spielers
  function emoteKey(code) {
    for (const w of ['kb1', 'kb2']) { const m = Profile.p.keys[w]; for (let i = 0; i < 4; i++) if ((m['e' + (i + 1)] || []).includes(code)) return { w, i }; }
    return null;
  }
  function onKey(code) {
    if (isOpen('tut') || isOpen('daily') || isOpen('pick') || isOpen('admin') || (SF.Intro && SF.Intro.active)) return;
    if (scene === 'remote') { const e = emoteKey(code); if (e && guest && guest.link.open) guest.link.send({ t: 'emo', i: e.i }); return; }
    if (scene === 'battle' && !paused && countdown <= 0 && !endT) { const e = emoteKey(code); if (e) { const f = G.fighters.find(x => x.ctrl === e.w); if (f) doEmote(f, e.i, Profile.p.eq); return; } }
    if (isOpen('invite') || isOpen('join')) return;
    if (code === 'Escape' && PAGES.some(isOpen)) { if (isOpen('locker')) closeLocker(); else { Audio.play('back'); goTitle(); } return; }
    const invKey = code && Object.values(Profile.p.keys).some(m => (m.inv || []).includes(code));
    if ((scene === 'title' || scene === 'select') && invKey && !isOpen('locker')) { openLocker(); return; }
    if (scene === 'battle' && PAGES.some(isOpen)) return;
    if (scene === 'battle' && invKey && !endT && countdown <= 0) { if (!paused) togglePause(); openLocker(true); return; }
    if (scene === 'title' && isOpen('title') && (code === 'Enter' || code === 'NumpadEnter')) return goSelect();
    if (scene === 'select' && isOpen('select') && !isOpen('custom')) {
      if (code === 'Enter' || code === 'NumpadEnter') return startBattle();
      const N = CUSTOM_I + 1;
      const cycle = (si, d) => { const s = slots[si]; if (s.type === 'off') s.type = 'cpu'; stepChar(s, d, N); Audio.play('menu'); renderSlots(); renderRoster(); };
      if (code === 'KeyA') cycle(0, -1); if (code === 'KeyD') cycle(0, 1);
      if (code === 'ArrowLeft') cycle(1, -1); if (code === 'ArrowRight') cycle(1, 1);
    }
    if (scene === 'battle' && (code === 'Escape' || code === 'KeyP')) togglePause();
    if (scene === 'battle' && paused && code === 'Enter') togglePause();
    if (scene === 'results' && code === 'Enter') startBattle();
  }

  // Touch-Steuerung
  (function setupTouch() {
    const stick = $('stick'), knob = $('knob'); let sid = null, sx = 0, sy = 0;
    stick.addEventListener('pointerdown', e => { sid = e.pointerId; sx = e.clientX; sy = e.clientY; knob.style.display = 'block'; knob.style.left = sx + 'px'; knob.style.top = (sy - stick.getBoundingClientRect().top) + 'px'; stick.setPointerCapture(e.pointerId); });
    stick.addEventListener('pointermove', e => {
      if (e.pointerId !== sid) return;
      const dx = (e.clientX - sx) / 50, dy = (e.clientY - sy) / 50;
      touch.x = Math.max(-1, Math.min(1, dx)); touch.y = Math.max(-1, Math.min(1, dy));
      touch.jump = touch.y < -0.7 ? 1 : 0;
      knob.firstChild.style.transform = 'translate(' + touch.x * 30 + 'px,' + touch.y * 30 + 'px)';
    });
    const end = e => { if (e.pointerId !== sid) return; sid = null; touch.x = touch.y = 0; touch.jump = 0; knob.style.display = 'none'; knob.firstChild.style.transform = ''; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    document.querySelectorAll('#touch .btns button').forEach(b => {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', e => { e.preventDefault(); touch[k] = 1; tEdge[k] = 1; b.classList.add('on'); });
      const up = () => { touch[k] = 0; b.classList.remove('on'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    });
  })();

  // ---------- Chat ----------
  const Chat = (function () {
    const list = $('chatList'), box = $('chat'), vw = $('viewers');
    const PRE = ['Pixel', 'Keks', 'Brezel', 'Turbo', 'Lama', 'Panda', 'Nacht', 'Kakao', 'Mega', 'Schnitzel', 'Wolke', 'Ninja', 'Toast', 'Nudel', 'Kaktus', 'Stulle', 'Glitzer', 'Bratwurst', 'Kröte', 'Rakete'];
    const SUF = ['Lord', 'Kind', 'Fan', '99', '2011', '_HD', 'Meister', 'LP', 'TV', 'xD', 'Gang', 'Hase', 'Boss', '_007', 'Dude', 'Queen'];
    const COLS = ['#ff7a7a', '#7ad0ff', '#ffe14a', '#8aff8a', '#ff9de0', '#c0a0ff', '#ffb36a', '#6affe0'];
    const T = {
      idle: ['Hallo aus Bayern!', 'Erster!', 'W Stream', 'Musik ballert', 'Was ist das für ein Spiel?', 'lol', 'Ich hab Hausaufgaben, aber egal', 'Digga, die Insel ist so schön', 'Team {A}!', 'Team {B}!!', 'Wer gewinnt? Ich sag {A}', '{A} hat heute Diff', 'Ton ist gut', 'Grüße an alle', 'Spannend!!', 'xD', 'Wann Stream morgen?', 'hype', '{B} spielt wie mein Opa', 'Gänsehaut', 'Kann man das auch auf Handy zocken?'],
      hit: ['UFF', 'Das tat weh', '{A} mit dem Treffer!', 'OOOF', '{B} ist bei {d}%', 'autsch', 'Clean!', 'sauber'],
      big: ['WAS EIN HIT', 'Clip das!!', 'Ohne Witz, krass', 'BRUTAL', 'Der war heftig', 'Bildschirm hat gewackelt lol'],
      ko: ['KO!!!', 'GG {B}', '{A} ist einfach zu krass', 'RIP {B}', 'F', 'Ab ins Meer mit dir', 'Tschüss {B}', 'Ehrenmove von {A}', 'W {A}'],
      sd: ['Wie ist {B} da runtergefallen??', 'Selbstzerstörung lol', 'Controller kaputt?', 'Das war die Schwerkraft', 'F in den Chat für {B}'],
      raid: ['RAID!!!', 'RAID RAID RAID', 'Wir kommen!!', 'Grüße vom Raid', 'HYPE HYPE HYPE', '{A}-Raid!!', 'Lauft, Leute!'],
      sub: ['Danke für den Sub!', 'Neuer Sub!!', 'Willkommen im Team', 'Sub-Hype'],
      subbomb: ['SUB-BOMBE!!!', 'GIFTED SUBS LETS GOOO', 'WIE VIELE?!', 'Chat rastet aus', '{A} bekommt alles', 'HYPE TRAIN', 'Danke für die Subs!!', 'OMG OMG OMG'],
      drink: ['Energy-Pause lol', 'Erfrischend', 'Gönn dir'],
      shield: ['Schild kaputt LOL', 'Der schläft', 'Komplett benommen'],
      last: ['LETZTES LEBEN', 'Jetzt wird es spannend', 'Komm schon {B}!'],
      ultra: ['ULTRA!!!', 'WAS WAR DAS', '{A} dreht durch', 'Der Ultra ist krank', 'Bildschirm explodiert lol', 'Clip das!!']
    };
    let viewers = 1200 + Math.floor(Math.random() * 800), next = 60, on = true;
    const nm = () => PRE[(Math.random() * PRE.length) | 0] + SUF[(Math.random() * SUF.length) | 0];
    function fill(s, d) { return s.replace('{A}', d.A || '?').replace('{B}', d.B || '?').replace('{d}', d.d || '0'); }
    function push(text, col, user) {
      if (!on) return;
      col = col || COLS[(Math.random() * COLS.length) | 0]; user = user || nm();
      const li = document.createElement('li'), b = document.createElement('b');
      b.style.color = col; b.textContent = user + ': ';
      li.appendChild(b); li.appendChild(document.createTextNode(text));
      list.appendChild(li); while (list.children.length > 14) list.removeChild(list.firstChild);
      Audio.play('chat');
      broadcast({ t: 'chat', u: user, c: col, m: text, v: viewers });
    }
    function say(kind, d, n) { for (let i = 0; i < (n || 1); i++) setTimeout(() => push(fill(T[kind][(Math.random() * T[kind].length) | 0], d)), i * 140 + Math.random() * 300); }
    return {
      show(v) { on = v; box.hidden = !v; if (v) { list.textContent = ''; push('Willkommen im Stream! Seid nett im Chat.', '#ffe14a', 'StreamBot'); } },
      remote(user, col, text, v) {
        if (!on) return;
        push(text, /^#[0-9a-f]{3,8}$/i.test(col) ? col : '#ffffff', user || 'Chat');
        if (v > 0) vw.textContent = Math.round(v).toLocaleString('de-DE') + ' Zuschauer';
      },
      clear() { list.textContent = ''; },
      tick() {
        if (!on) return;
        if (--next <= 0) {
          const fs = G.fighters.filter(f => f.alive()); const a = fs[(Math.random() * fs.length) | 0], b = fs[(Math.random() * fs.length) | 0];
          say('idle', { A: a && a.name, B: b && b.name }); next = 70 + Math.random() * 150;
        }
        if (G.frame % 30 === 0) { viewers += Math.round((Math.random() - 0.45) * 12); vw.textContent = viewers.toLocaleString('de-DE') + ' Zuschauer'; }
      },
      event(type, d) {
        if (!on || scene !== 'battle') return;
        const A = d.att || d.killer || d.f, B = d.t || d.f;
        const D = { A: A && A.name, B: B && B.name, d: B ? Math.floor(B.damage) : 0 };
        if (type === 'hit' && d.dmg > 9 && Math.random() < 0.35) say('hit', D);
        if (type === 'bighit') { say('big', D, 2); viewers += 40; }
        if (type === 'ko') {
          if (d.killer) { D.A = d.killer.name; say('ko', D, 3); } else say('sd', D, 2);
          viewers += 120; if (d.f.stocks === 1) say('last', D);
        }
        if (type === 'raid') { D.A = d.f.name; say('raid', D, 7); viewers += 500; }
        if (type === 'ultra') { D.A = d.f.name; say('ultra', D, 3); viewers += 200; }
        if (type === 'sub') say('sub', D, 2);
        if (type === 'subbomb') { D.A = d.f.name; say('subbomb', D, d.n >= 50 ? 9 : 5); viewers += d.n * 20; }
        if (type === 'drink') say('drink', D);
        if (type === 'shieldbreak') say('shield', D, 2);
      }
    };
  })();

  SF.onEvent = (type, d) => {
    if (type === 'cooldown') { d.f.cdFlashK = d.k; d.f.cdFlashT = G.frame; if (!d.f.cpu && scene === 'battle') Audio.play('back'); return; }
    if (scene !== 'battle') return;
    if (type === 'ultra') d.f.nUlt = (d.f.nUlt | 0) + 1;
    if (type === 'raid') d.f.nRaid = (d.f.nRaid | 0) + 1;
    if (training && type === 'hit') { trainHit(d); return; }
    Chat.event(type, d);
    if (type === 'ko' && scene === 'battle') {
      const f = d.f; FX.text(Cam.x, Cam.y - 100, d.killer ? 'KO!' : 'SELBST-KO!', f.color, 40, 70);
    }
  };

  // ---------- Szenen ----------
  const PAGES = ['settings', 'shop', 'locker', 'pass', 'ranks', 'friends', 'missions', 'achv'];
  const screens = ['title', 'select', 'custom', 'help', 'pause', 'results', 'invite', 'join', 'daily', 'tut', 'pick', 'admin', 'reveal', 'partyPop', 'gift', 'rkup', 'auth'].concat(PAGES);
  function isOpen(id) { return !$(id).hidden; }
  function show(id, on) { $(id).hidden = !on; syncFbox(); }
  function only(id) { screens.forEach(s => { $(s).hidden = s !== id; }); syncFbox(); }

  let menuMusic = false;
  function startMenuMusic() { if (SF.Intro && SF.Intro.active) return; if (!menuMusic && scene !== 'battle' && scene !== 'remote') { menuMusic = true; Audio.music('menu'); } }

  function goTitle() {
    const wasTitle = scene === 'title' && G.fighters.length;
    scene = 'title'; paused = false; training = false; only('title'); $('pauseBtn').hidden = true; touchEl.hidden = true; document.body.classList.remove('playing'); Chat.show(false);
    if (!wasTitle) startDemo();
    updateWallet(); sendScene(); renderFbox();
  }
  function goSelect() {
    Audio.play('select'); scene = 'select'; paused = false; training = false; only('select'); $('pauseBtn').hidden = true; touchEl.hidden = true; document.body.classList.remove('playing'); Chat.show(false);
    G.fighters = []; G.projs = []; G.items = []; G.raids = [];
    if (!menuMusic) { menuMusic = true; Audio.music('menu'); }
    renderRoster(); renderSlots(); renderMaps(); renderParty(); syncServerFields(); sendScene();
  }
  // Unterseiten (Shop, Spind, Battle Pass, Ranglisten, Einstellungen) liegen über dem Titel-Demo
  function goPage(id) { Audio.init(); Audio.play('select'); only(id); updateWallet(); }
  function updateWallet() {
    const p = Profile.p;
    document.querySelectorAll('.coins').forEach(el => { el.textContent = p.coins.toLocaleString('de-DE'); });
    $('tMe').innerHTML = ''; $('tMe').append(p.name); badges().forEach(t => { const b = document.createElement('span'); b.className = 'adminb' + (t === 'ADMIN' ? '' : ' og'); b.textContent = t; $('tMe').append(' ', b); });
    $('tKeys').textContent = p.skinKeys | 0; $('tKeyW').classList.toggle('glow', pendingPicks() > 0); $('btnAdminOpen').hidden = !p.admin; $('tLvl').textContent = 'Pass ' + Profile.tier();
    $('tPlv').textContent = 'Lv. ' + Progress.level();
    const rk = Progress.rank(), rkd = Progress.ranked();
    if (p.rkSeasonNote) { const n = p.rkSeasonNote; delete p.rkSeasonNote; Profile.save(); setTimeout(() => toast('Neue Saison! Für ' + n.best + ' in der ' + n.old + ' bekommst du ' + n.coins + ' Münzen.'), 800); } $('tRank').textContent = ''; $('tRank').append(rkEmblem(rkd, 'small'), ' ' + rkd.full); $('tRank').style.color = rkd.col;
    $('pfRank').textContent = 'Rang: ' + rk.name + ' (' + rk.rp.toLocaleString('de-DE') + ' Punkte)' + (rk.next ? ' – noch ' + rk.need.toLocaleString('de-DE') + ' bis ' + rk.next + '. Punkte gibt es für Siege gegen starke CPUs (Stufe 7–9) und online.' : ' – höchster Rang!');
    const n = Progress.claimable(), bd = $('missBadge'); bd.textContent = n; bd.hidden = !n;
  }
  // Mehrere Meldungen nacheinander zeigen (Level, Aufgaben, Erfolge)
  function notify(list) { (list || []).forEach((m, i) => setTimeout(() => { toast(m); if (i === 0) Audio.play('hype'); }, i * 2800)); }
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 4500); }
  // Handy: Vollbild und quer (geht nur nach einem Tippen)
  function goFull() {
    if (!isTouch || document.fullscreenElement) return;
    try {
      const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      if (p && p.then) p.then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* nicht unterstützt */ } }, () => {});
    } catch (e) { /* nicht unterstützt */ }
  }

  // ---------- Online: Host lädt Freunde ein ----------
  const links = [null, null, null, null]; // je Spieler-Feld eine Verbindung
  let hostStream = null, invSlot = -1;
  const blankIn = Engine.blankIn;
  const netReady = si => !!(links[si] && links[si].link.open);
  function broadcast(m) { links.forEach(n => { if (n) n.link.send(m); }); }
  function hostScene() { return scene === 'battle' ? (paused ? 'pause' : 'battle') : scene === 'roulette' ? 'roulette' : scene === 'results' ? 'results' : 'menu'; }
  function sendScene(extra) { if (links.some(Boolean)) broadcast(Object.assign({ t: 'scene', s: hostScene(), chat: !!settings.chat }, extra)); }
  function getStream() {
    if (!hostStream && cv.captureStream) {
      const v = cv.captureStream(60), vt = v.getVideoTracks()[0];
      if (vt && 'contentHint' in vt) vt.contentHint = 'motion';
      const a = Audio.stream();
      hostStream = new MediaStream(v.getVideoTracks().concat(a ? a.getAudioTracks() : []));
    }
    return hostStream;
  }
  function rosterPayload() {
    const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const n = custom.skin !== Fighters.CUSTOM.skinObj ? CUSTOM_I + 1 : CUSTOM_I, out = [];
    for (let i = 0; i < n; i++) { x.clearRect(0, 0, 40, 40); Skins.drawHead(x, skinOf(i), 0, 0, 40); out.push({ n: charDef(i).name, img: c.toDataURL('image/png') }); }
    return out;
  }
  function openInvite(si) {
    if (!Net || !Net.supported) { toast('Dein Browser kann keine Direktverbindung zu Freunden aufbauen.'); return; }
    invSlot = si; show('invite', true);
    $('invStatus').textContent = ''; $('invAnswer').value = ''; $('btnInvShare').hidden = !navigator.share;
    if (netReady(si)) { $('invCode').value = ''; $('invStatus').textContent = 'P' + (si + 1) + ' ist schon verbunden.'; return; }
    $('invCode').value = 'Code wird erstellt …';
    const n = newLink(si);
    n.link.invite(getStream()).then(code => { if (links[si] === n) $('invCode').value = code; },
      err => { $('invCode').value = ''; $('invStatus').textContent = err.message || 'Einladung konnte nicht erstellt werden.'; });
  }
  function newLink(si) {
    const old = links[si]; if (old) { old.quiet = true; old.link.close(); }
    const n = { link: new Net.Link(), in: blankIn(), c: [0, 0, 0, 0, 0], pulse: [0, 0, 0, 0, 0], aim: null, wasOpen: false, peer: null, quiet: false };
    links[si] = n;
    n.link.onstate = s => onLinkState(si, n, s);
    n.link.onmsg = m => onGuestMsg(si, n, m);
    return n;
  }
  // Freier Platz für einen Freund: erst verwaiste Online-Plätze, dann leere, dann CPU-Plätze
  function freeSlot() {
    const order = [i => slots[i].type === 'human' && slots[i].ctrl === 'net' && !links[i], i => slots[i].type === 'off', i => slots[i].type === 'cpu'];
    for (const ok of order) for (let i = 1; i < 4; i++) if (ok(i)) return i;
    return -1;
  }

  // ---------- Party mit kurzem Code ----------
  let party = null;
  async function createParty() {
    if (!Net || !Net.supported) { toast('Dein Browser kann keine Direktverbindung zu Freunden aufbauen.'); return; }
    if (party || creatingParty) return;
    const p = Net.makeParty();
    p.onmsg = m => onPartyMsg(p, m);
    p.onclose = () => { if (party === p) { party = null; links.forEach(n => { if (n && n.peer && !n.link.open) n.link.close(); }); renderParty(); toast('Der Party-Code gilt nicht mehr (Internet weg?). Verbundene Freunde bleiben dabei – für neue erstelle eine neue Party.'); } };
    creatingParty = true; $('btnPartyCreate').disabled = true; $('btnPartyCreate').textContent = 'Party wird erstellt …';
    try { await p.create(); party = p; renderParty(); Audio.play('select'); }
    catch (e) { toast((e.message || 'Party konnte nicht erstellt werden.') + ' Notlösung: langer Einladungscode.'); creatingParty = false; inviteByLongCode(); }
    creatingParty = false; $('btnPartyCreate').disabled = false; $('btnPartyCreate').textContent = 'Party erstellen';
  }
  let creatingParty = false;
  function inviteByLongCode() {
    const si = freeSlot(); if (si < 0) { toast('Alle vier Plätze sind belegt.'); return; }
    slots[si].type = 'human'; slots[si].ctrl = 'net'; activeSlot = si;
    renderSlots(); renderRoster(); openInvite(si);
  }
  function onPartyMsg(p, m) {
    if (party !== p) return;
    if (m.t === 'join') {
      const si = freeSlot();
      if (si < 0) { p.send(m.who, { t: 'full' }); return; }
      slots[si].type = 'human'; slots[si].ctrl = 'net';
      const n = newLink(si); n.peer = m.who;
      n.link.invite(getStream()).then(code => p.send(m.who, { t: 'offer', code }), () => p.send(m.who, { t: 'full' }));
      if (scene === 'select' && !isOpen('custom')) { renderSlots(); renderRoster(); }
    } else if (m.t === 'answer' && typeof m.code === 'string') {
      const n = links.find(x => x && x.peer === m.from);
      if (n) n.link.accept(m.code).catch(() => n.link.close());
    } else if (m.t === 'left') {
      const n = links.find(x => x && x.peer === m.who);
      if (n && !n.link.open) n.link.close();
    }
  }
  // Lobby: wer ist dabei, welche Figur, welche Welt
  function lobbyMembers() {
    const out = [];
    slots.forEach((sl, si) => {
      if (sl.type === 'off') return;
      const net = sl.type === 'human' && sl.ctrl === 'net', n = links[si];
      if (net && !(n && n.link.open)) return;
      const name = sl.type === 'cpu' ? 'CPU ' + (si + 1) : net ? ((n.me && n.me.name) || 'Freund') : si === ownerSlot() ? myName() : 'P' + (si + 1);
      out.push({ s: si, n: name, ch: charDef(sl.char).name, host: !net && sl.type === 'human' && si === ownerSlot(), cpu: sl.type === 'cpu' });
    });
    return out;
  }
  function mapLabel() { return settings.map === 'random' ? 'Zufall' : (World.MAPS.find(m => m.id === settings.map) || World.MAPS[0]).name; }
  function renderParty() {
    $('partyOff').hidden = !!party; $('partyOn').hidden = !party;
    $('btnFight').textContent = party ? 'Party starten' : 'Kampf starten';
    $('selTitle').textContent = party ? 'Party-Lobby' : 'Wähle deine Kämpfer';
    if (!party) return;
    renderPartyFriends(); renderPartyEmo();
    $('partyCode').textContent = party.code; $('btnPartyShare').hidden = !navigator.share;
    const n = links.filter(x => x && x.peer && x.link.open).length;
    $('partyCount').textContent = (n ? n + (n === 1 ? ' Freund dabei' : ' Freunde dabei') : 'Warte auf Freunde …') + ' · Welt: ' + mapLabel();
    $('partyCount').classList.toggle('ok', n > 0);
    const box = $('partyMembers'); box.textContent = '';
    lobbyMembers().forEach(m => {
      const s = document.createElement('span'); s.style.setProperty('--c', SLOT_COLORS[m.s]);
      const b = document.createElement('b'); b.textContent = m.n; const sm = document.createElement('small'); sm.textContent = (m.host ? 'Host · ' : '') + m.ch;
      s.append(b, sm); box.appendChild(s);
    });
  }
  function sendLobby() {
    if (!links.some(Boolean)) return;
    broadcast({ t: 'lobby', code: party ? party.code : '', map: mapLabel(), host: myName(), members: lobbyMembers().map(m => ({ s: m.s, n: m.n, ch: m.ch, h: m.host ? 1 : 0 })) });
  }
  // Der Spieler, dem das Profil gehört: erstes menschliches Feld am eigenen Gerät
  function ownerSlot() { return slots.findIndex(s => s.type === 'human' && s.ctrl !== 'net'); }
  function endParty() {
    if (!party) return;
    const p = party; party = null; p.leave();
    links.forEach(n => { if (n && n.peer) n.link.close(); });
    renderParty(); if (scene === 'select') renderSlots();
  }
  const partyText = () => 'Spiel mit mir Stream Fighter! Tipp auf „Party beitreten“ und gib diesen Code ein: ' + (party ? party.code : '');
  $('btnPartyCreate').onclick = () => { Audio.init(); createParty(); };
  $('btnPartyClose').onclick = endParty;
  $('btnPartyCopy').onclick = () => {
    if (!party) return;
    const fb = () => { const r = document.createRange(); r.selectNodeContents($('partyCode')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Code markiert – jetzt kopieren.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(partyText()).then(() => toast('Kopiert! Schick es deinen Freunden.'), fb); else fb();
  };
  $('btnPartyShare').onclick = () => { if (party && navigator.share) navigator.share({ title: 'Stream Fighter', text: partyText() }).catch(() => {}); };
  function syncServerFields() { const v = Net ? Net.server() : ''; $('srvHost').value = v; $('srvGuest').value = v; }
  const saveServer = el => { Net.setServer(el.value); syncServerFields(); toast(Net.server() ? 'Party-Server gespeichert.' : 'Party-Server entfernt.'); };
  $('btnSrvHost').onclick = () => saveServer($('srvHost'));
  $('btnSrvGuest').onclick = () => saveServer($('srvGuest'));
  function onLinkState(si, n, s) {
    if (links[si] !== n) return;
    if (s === 'open') {
      n.wasOpen = true; n.link.tune(cv.height); Audio.play('select');
      n.link.send({ t: 'hello', v: 1, slot: si, roster: rosterPayload(), char: slots[si].char });
      n.link.send({ t: 'scene', s: hostScene(), chat: !!settings.chat });
      if (invSlot === si && isOpen('invite')) { $('invStatus').textContent = 'Verbunden! Dein Freund spielt als P' + (si + 1) + '.'; setTimeout(() => { if (invSlot === si) show('invite', false); }, 1200); }
      toast('Freund verbunden: P' + (si + 1));
    } else if (s === 'closed') {
      links[si] = null;
      if (n.quiet) { /* bewusst ersetzt */ }
      else if (invSlot === si && isOpen('invite')) $('invStatus').textContent = 'Verbindung hat nicht geklappt. Tippe auf „Schließen“ und lade neu ein.';
      else toast(n.wasOpen ? 'Verbindung zu P' + (si + 1) + ' getrennt.' : 'Verbindung zu P' + (si + 1) + ' hat nicht geklappt.');
    }
    if (scene === 'select') renderSlots();
    renderParty(); sendLobby();
  }
  const validCos = (id, kind) => { const it = Profile.item(id); return it && it.kind === kind ? id : ''; };
  function onGuestMsg(si, n, m) {
    if (m.t === 'me') { // Name und Ausrüstung des Freundes
      n.me = { name: Profile.cleanName(m.name) || 'Freund', hat: validCos(m.hat, 'hat'), trail: validCos(m.trail, 'trail'), title: validCos(m.title, 'title'),
        atk: validCos(m.atk, 'atk'), spec: validCos(m.spec, 'spec'), spec2: validCos(m.spec2, 'spec'), shield: validCos(m.shield, 'shield'), ultra: validCos(m.ultra, 'ultra'),
        em1: validCos(m.em1, 'emote'), em2: validCos(m.em2, 'emote'), em3: validCos(m.em3, 'emote'), em4: validCos(m.em4, 'emote'), lvl: Math.max(1, Math.min(999, m.lvl | 0)), adm: m.adm === 1, boss: m.boss === 1 };
      if (scene === 'select' && !isOpen('custom')) renderSlots(); else { renderParty(); sendLobby(); }
      return;
    }
    if (m.t === 'emo') { // Emote des Freundes: im Kampf als Sprechblase, sonst in der Lobby
      const i = Math.max(0, Math.min(3, m.i | 0)), me = n.me || {};
      if (scene === 'battle') { const f = G.fighters.find(x => x.net && x.si === si); if (f && !paused) doEmote(f, i, me); }
      else { const it = Profile.item(me['em' + (i + 1)]); if (it && it.kind === 'emote') lobbyEmote(me.name || 'Freund', it, true); }
      return;
    }
    if (m.t === 'in') {
      const cl = v => Math.max(-1, Math.min(1, +v || 0)), b = m.b | 0;
      n.in = { x: cl(m.x), y: cl(m.y), attack: b & 1, special: (b >> 1) & 1, shield: (b >> 2) & 1, jump: (b >> 3) & 1, special2: (b >> 4) & 1, ultra: (b >> 5) & 1 };
      if (Array.isArray(m.c)) for (let i = 0; i < 5; i++) { const v = m.c[i] | 0; if (v !== n.c[i]) { n.pulse[i] = 1; n.c[i] = v; } }
      if (typeof m.ax === 'number' && typeof m.ay === 'number') n.aim = [Math.max(0, Math.min(1, m.ax)), Math.max(0, Math.min(1, m.ay))];
    } else if (m.t === 'pick') {
      const i = m.i | 0, max = custom.skin !== Fighters.CUSTOM.skinObj ? CUSTOM_I : CUSTOM_I - 1;
      if (!netMay(si, i)) { n.link.send({ t: 'picked', i: slots[si].char }); return; }
      if (i >= 0 && i <= max && scene !== 'battle') {
        slots[si].char = i; n.link.send({ t: 'picked', i });
        if (scene === 'select' && !isOpen('custom')) { Audio.play('menu'); renderRoster(); renderSlots(); }
      }
    }
  }
  // Eingaben des Freundes: kurze Klicks zwischen zwei Bildern gehen nicht verloren (Zähler)
  function netInput(si, o, f) {
    const n = links[si]; if (!n) return;
    Object.assign(o, n.in);
    if (n.pulse[0]) o.attack = 1; if (n.pulse[1]) o.special = 1; if (n.pulse[2]) o.jump = 1; if (n.pulse[3]) o.special2 = 1; if (n.pulse[4]) o.ultra = 1;
    if (n.aim && (n.pulse[0] || n.pulse[1] || n.pulse[3])) aimAt(o, f, n.aim[0] * W, n.aim[1] * H);
    n.pulse = [0, 0, 0, 0, 0]; n.aim = null;
  }
  function copyCode(ta, intro) {
    const v = ta.value; if (!/^SF/.test(v)) return;
    const text = intro + '\n' + v;
    const done = () => toast('Kopiert! Jetzt in WhatsApp, Discord o. Ä. einfügen und senden.');
    const fallback = () => { ta.focus(); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* nicht erlaubt */ } toast(ok ? 'Code kopiert.' : 'Code ist markiert – jetzt mit Strg+C (oder lange tippen) kopieren.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  function shareCode(ta, intro) { if (navigator.share && /^SF/.test(ta.value)) navigator.share({ title: 'Stream Fighter', text: intro + '\n' + ta.value }).catch(() => {}); }
  const INV_TXT = 'Spiel mit mir Stream Fighter! Öffne das Spiel, tippe auf „Einladung annehmen“ und füge diese Nachricht ein:';
  const ANS_TXT = 'Mein Antwort-Code für Stream Fighter (in „Freund einladen“ bei Schritt 2 einfügen):';
  $('btnInvCopy').onclick = () => copyCode($('invCode'), INV_TXT);
  $('btnInvShare').onclick = () => shareCode($('invCode'), INV_TXT);
  $('btnInvConnect').onclick = () => {
    const n = links[invSlot], code = $('invAnswer').value;
    if (!n) { $('invStatus').textContent = 'Diese Einladung gilt nicht mehr. Schließen und neu einladen.'; return; }
    if (!code.trim()) { $('invStatus').textContent = 'Füge zuerst den Antwort-Code deines Freundes ein.'; return; }
    $('invStatus').textContent = 'Verbinde …';
    n.link.accept(code).then(() => setTimeout(() => { if (links[invSlot] === n && !n.link.open) $('invStatus').textContent = 'Verbinde … das kann ein paar Sekunden dauern.'; }, 2500),
      err => { $('invStatus').textContent = err.message; });
  };
  $('btnInvCancel').onclick = () => { show('invite', false); if (scene === 'select') renderSlots(); };
  $('btnPartyM').onclick = () => { Audio.init(); show('partyPop', true); Audio.play('select'); $('btnInviteT').focus(); };
  $('btnPartyPopX').onclick = () => { show('partyPop', false); Audio.play('back'); };
  $('btnInviteT').onclick = () => { show('partyPop', false); Audio.init(); goSelect(); createParty(); };

  // ---------- Online: Freund nimmt Einladung an ----------
  let guest = null, gparty = null;
  function openJoin() {
    if (!Net || !Net.supported) { toast('Dein Browser kann keine Direktverbindung aufbauen.'); return; }
    show('join', true); $('joinStep1').hidden = false; $('joinStep2').hidden = true; $('joinStep3').hidden = true;
    $('joinStatus').textContent = ''; $('btnJoinCancel').textContent = 'Abbrechen'; syncServerFields(); $('partyCodeIn').focus();
  }
  $('btnJoinT').onclick = () => { show('partyPop', false); Audio.init(); openJoin(); };
  function startGuest() {
    if (guest) { const old = guest; guest = null; old.link.close(); }
    const g = guest = { link: new Net.Link(), slot: 0, roster: [], s: 'menu', fight: false, c: [0, 0, 0, 0, 0], prev: [0, 0, 0, 0, 0, 0], last: '', k: 0, pick: -1, wasOpen: false };
    g.link.onstate = s => onGuestState(g, s);
    g.link.onmsg = m => { if (guest === g) onHostMsg(g, m); };
    return g;
  }
  // Party per kurzem Code beitreten
  $('partyCodeIn').addEventListener('input', e => { e.target.value = Net.cleanCode(e.target.value); });
  $('partyCodeIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnPartyJoin').click(); });
  $('btnPartyJoin').onclick = async () => {
    const code = Net.cleanCode($('partyCodeIn').value);
    if (code.length !== 5) { $('joinStatus').textContent = 'Der Party-Code hat 5 Zeichen.'; return; }
    if (gparty) gparty.leave();
    goFull();
    const p = gparty = Net.makeParty();
    p.onmsg = m => {
      if (gparty !== p) return;
      if (m.t === 'full') { $('joinStatus').textContent = 'Die Party ist voll.'; p.leave(); gparty = null; }
      else if (m.t === 'offer' && typeof m.code === 'string') {
        const g = startGuest();
        g.link.join(m.code, stream => { video.srcObject = stream; })
          .then(ans => p.send(m.from, { t: 'answer', code: ans }), err => { $('joinStatus').textContent = err.message; });
      }
    };
    p.onclose = () => { if (gparty === p) { gparty = null; if (!guest || !guest.wasOpen) $('joinStatus').textContent = 'Die Party wurde beendet.'; } };
    $('joinStatus').textContent = 'Suche Party ' + code + ' …'; $('btnPartyJoin').disabled = true;
    try { await p.join(code); $('joinStatus').textContent = 'Party gefunden! Verbinde mit dem Host …'; }
    catch (e) { if (gparty === p) gparty = null; $('joinStatus').textContent = e.message; if (/Keine Verbindung|nicht erreichbar|gehen in dieser/.test(e.message)) $('joinLong').hidden = false; }
    $('btnPartyJoin').disabled = false;
  };
  $('btnJoin').onclick = () => {
    const code = $('joinCode').value;
    if (!code.trim()) { $('joinStatus').textContent = 'Füge zuerst den Einladungscode ein.'; return; }
    goFull();
    const g = startGuest();
    $('joinStatus').textContent = 'Erstelle Antwort-Code …'; $('btnJoin').disabled = true;
    g.link.join(code, stream => { video.srcObject = stream; }).then(ans => {
      $('btnJoin').disabled = false; if (guest !== g) return;
      $('joinStep1').hidden = true; $('joinStep2').hidden = false; $('joinAnswer').value = ans; $('joinStatus').textContent = ''; $('btnJoinShare').hidden = !navigator.share;
    }, err => { $('btnJoin').disabled = false; if (guest === g) { guest = null; g.link.close(); } $('joinStatus').textContent = err.message || 'Das hat nicht geklappt.'; });
  };
  $('btnJoinCopy').onclick = () => copyCode($('joinAnswer'), ANS_TXT);
  $('btnJoinShare').onclick = () => shareCode($('joinAnswer'), ANS_TXT);
  $('btnJoinCancel').onclick = () => { leaveRemote(''); show('join', false); };
  $('btnUnmute').onclick = () => { video.muted = false; video.play().catch(() => {}); $('btnUnmute').hidden = true; };

  function onGuestState(g, s) {
    if (guest !== g) return;
    if (s === 'open') enterRemote(g);
    else if (s === 'closed') {
      if (g.wasOpen) leaveRemote('Die Verbindung zu deinem Freund wurde beendet.');
      else {
        guest = null; g.link.close(); if (gparty) { gparty.leave(); gparty = null; }
        $('joinStep1').hidden = false; $('joinStep2').hidden = true;
        $('joinStatus').textContent = 'Verbindung hat nicht geklappt. Versuch es nochmal (im selben WLAN klappt es am sichersten).';
      }
    }
  }
  function enterRemote(g) {
    g.wasOpen = true; scene = 'remote'; paused = false; Chat.show(false);
    show('title', false); show('join', true); $('joinStep1').hidden = true; $('joinStep2').hidden = true; $('joinStep3').hidden = false;
    $('btnJoinCancel').textContent = 'Trennen'; $('joinStatus').textContent = '';
    Audio.stopMusic(); Audio.mute(true); menuMusic = true;
    video.hidden = false; video.muted = false;
    const p = video.play(); if (p && p.catch) p.catch(() => { video.muted = true; video.play().catch(() => {}); $('btnUnmute').hidden = false; });
  }
  function leaveRemote(msg) {
    const g = guest; guest = null; if (g) g.link.close();
    if (gparty) { gparty.leave(); gparty = null; }
    video.pause(); video.srcObject = null; video.hidden = true; $('btnUnmute').hidden = true; touchEl.hidden = true;
    $('pauseBtn').hidden = true; $('pauseBtn').textContent = 'II';
    Audio.mute(false); menuMusic = false; document.body.classList.remove('playing');
    if (scene === 'remote') goTitle();
    if (msg) toast(msg);
  }
  function onHostMsg(g, m) {
    if (m.t === 'hello') {
      g.slot = Math.max(0, Math.min(3, m.slot | 0)); g.roster = Array.isArray(m.roster) ? m.roster.slice(0, 80) : []; g.pick = m.char | 0;
      renderPicks(g);
      const p = Profile.p; g.link.send(Object.assign({ t: 'me', name: myName(), lvl: Progress.level(), adm: (p.chars || []).includes(ADM) ? 1 : 0, boss: p.admin ? 1 : 0 }, p.eq));
      renderEmoBar('joinEmo', i => g.link.send({ t: 'emo', i }));
    } else if (m.t === 'lobby') renderGuestLobby(m);
    else if (m.t === 'lemo') lobbyEmote(String(m.n || '?').slice(0, 16), { ico: String(m.ico || '').slice(0, 8), name: String(m.txt || '').slice(0, 24) }, false);
    else if (m.t === 'res') { // Belohnung für den Freund (berechnet aus dem Ergebnis beim Host)
      const r = Profile.reward({ place: m.place, kos: m.kos, sd: m.sd, str: m.str, dmg: m.dmg, ultras: m.ultras, specs: m.specs, raids: m.raids, online: 1, hard: m.hard, falls: m.falls, n: m.n });
      Profile.submitScore(Net.server(), r);
      toast('+' + r.coins + ' Münzen · +' + r.xp + ' XP' + (r.rp ? ' · +' + r.rp + ' Ranglistenpunkte' : '') + (r.tierUp ? ' · Battle Pass Stufe ' + r.tierUp + '!' : ''));
      setTimeout(() => notify(r.notes), 3000);
    } else if (m.t === 'scene') {
      g.s = String(m.s); const fight = g.s === 'battle' || g.s === 'pause' || g.s === 'roulette';
      show('join', !fight); touchEl.hidden = !(fight && isTouch);
      $('pauseBtn').hidden = !fight; $('pauseBtn').textContent = 'Verlassen';
      document.body.classList.toggle('playing', fight);
      if (fight && !g.fight) Chat.show(!!m.chat); if (!fight) Chat.show(false);
      g.fight = fight;
      $('joinInfo').textContent = g.s === 'results'
        ? (m.win ? 'Sieger: ' + String(m.win).slice(0, 40) + '. ' : '') + 'Wähle deine Figur für die nächste Runde.'
        : 'Du bist P' + (g.slot + 1) + '. Wähle deine Figur – der Host wählt die Welt und startet die Party.';
    } else if (m.t === 'picked') { g.pick = m.i | 0; renderPicks(g); }
    else if (m.t === 'chat') Chat.remote(String(m.u || '').slice(0, 24), String(m.c || ''), String(m.m || '').slice(0, 200), +m.v || 0);
  }
  function renderGuestLobby(m) {
    const box = $('joinLobby'); box.textContent = '';
    const row = document.createElement('div'); row.className = 'row';
    if (m.code) { const t = document.createElement('span'); t.className = 'note'; t.textContent = 'Party'; const c = document.createElement('b'); c.className = 'pc'; c.textContent = String(m.code).slice(0, 5); row.append(t, c); }
    const w = document.createElement('span'); w.className = 'netst ok'; w.textContent = 'Welt: ' + String(m.map || '?').slice(0, 30); row.append(w);
    const mem = document.createElement('div'); mem.className = 'members';
    (Array.isArray(m.members) ? m.members.slice(0, 4) : []).forEach(x => {
      const s = document.createElement('span'); s.style.setProperty('--c', SLOT_COLORS[(x.s | 0) & 3]);
      const b = document.createElement('b'); b.textContent = String(x.n || '?').slice(0, 16); const sm = document.createElement('small'); sm.textContent = (x.h ? 'Host · ' : '') + String(x.ch || '').slice(0, 24);
      s.append(b, sm); mem.appendChild(s);
    });
    box.append(row, mem);
  }
  function renderPicks(g) {
    const box = $('joinPicks'); box.textContent = '';
    g.roster.forEach((r, i) => {
      const b = document.createElement('button'); if (i === g.pick) b.className = 'sel';
      if (r && typeof r.img === 'string' && r.img.startsWith('data:image/png;base64,')) { const im = new Image(); im.src = r.img; im.alt = ''; b.appendChild(im); }
      const s = document.createElement('span'); s.textContent = String((r && r.n) || '?').slice(0, 24); b.appendChild(s);
      b.onclick = () => { g.pick = i; g.link.send({ t: 'pick', i }); renderPicks(g); };
      box.appendChild(b);
    });
  }
  function videoRect() { const vw = video.videoWidth, vh = video.videoHeight, s = Math.min(W / vw, H / vh); return { x: (W - vw * s) / 2, y: (H - vh * s) / 2, w: vw * s, h: vh * s }; }
  // Eingaben des Freundes einsammeln und an den Host schicken
  function guestTick() {
    const g = guest; if (!g || !g.link.open) return;
    const le = mouse.lEdge, re = mouse.rEdge;
    const k = readInput('kb1'), p = readInput('pad0'), t = readTouch();
    const btn = ['attack', 'special', 'shield', 'jump', 'special2', 'ultra'].map(b => (k[b] || p[b] || t[b]) ? 1 : 0);
    [0, 1, 3, 4, 5].forEach((bi, ci) => { if (btn[bi] && !g.prev[bi]) g.c[ci]++; });
    g.prev = btn;
    const r2 = v => Math.round(v * 100) / 100;
    const msg = { t: 'in', x: r2(k.x || p.x || t.x), y: r2(k.y || p.y || t.y), b: btn[0] | btn[1] << 1 | btn[2] << 2 | btn[3] << 3 | btn[4] << 4 | btn[5] << 5, c: g.c.slice() };
    if ((le || re) && !msg.x && !msg.y && video.videoWidth) { const r = videoRect(); msg.ax = r2((mouse.x - r.x) / r.w); msg.ay = r2((mouse.y - r.y) / r.h); }
    const key = JSON.stringify(msg);
    if (key !== g.last || ++g.k >= 15) { g.link.send(msg); g.last = key; g.k = 0; }
  }

  function charDef(i) {
    if (i < CUSTOM_I) return ALL[i];
    const k = ALL[custom.kit] || ROSTER[0];
    return Object.assign({}, Fighters.CUSTOM, { name: custom.name, nb: k.nb, up: k.up, down: k.down, st: k.st });
  }
  function skinOf(i) { return i < CUSTOM_I ? ALL[i].skinObj : custom.skin; }

  // ---------- Kämpfer freischalten: Start mit einem zufälligen Kämpfer, alle 5 Level 1 Schlüssel ----------
  // Mit einem Schlüssel schaltet man in der Figurenliste einen beliebigen gesperrten Kämpfer frei.
  const PICK_EVERY = 5;
  const charId = i => ALL[i] && ALL[i].id;
  const isUnlocked = i => i >= CUSTOM_I || !!Profile.p.allChars || (ALL[i] && ALL[i].lvl && Progress.level() >= ALL[i].lvl) || (Profile.p.chars || []).includes(charId(i));
  const ADM = 'admin', admI = () => ALL.findIndex(c => c.id === ADM);
  const lvlLocked = i => !isUnlocked(i) && ALL[i] && ALL[i].lvl;
  const lockedIdx = () => ALL.map((c, i) => i).filter(i => !isUnlocked(i) && !lvlLocked(i));
  const nextPickLvl = () => ((Profile.p.charPicks | 0) + 1) * PICK_EVERY;
  // Gesperrte Kämpfer darf nur der eigene Spieler nicht nehmen; CPU-Gegner und Online-Freunde schon
  const netMay = (si, i) => { const me = links[si] && links[si].me; return !ALL[i] || ALL[i].id !== ADM || !!(me && (me.lvl >= ALL[i].lvl || me.adm)); }; // Admin-Kämpfer: Freunde brauchen selbst Level 100
  const mayUse = (sl, i) => sl.type !== 'human' || (sl.ctrl === 'net' ? netMay(slots.indexOf(sl), i) : isUnlocked(i));
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function unlockInit() {
    const p = Profile.p, ids = ALL.map(c => c.id).filter(id => id !== ADM);
    if (!Array.isArray(p.chars)) {
      // Bestehende Spielstände: so viele Kämpfer, wie man mit seinem Level schon bekommen hätte
      const earned = Math.floor(Progress.level() / PICK_EVERY);
      p.chars = shuffle(ids).slice(0, Math.min(ids.length, 1 + earned)); p.charPicks = earned; p.charOffer = null;
    }
    if (!p.chars.some(id => id === ADM || ids.includes(id))) p.chars.push(ids[(Math.random() * ids.length) | 0]);
    p.skinKeys = p.skinKeys | 0;
    Profile.save();
  }
  function stepChar(s, d, N) {
    for (let k = 0; k < N; k++) {
      s.char = (s.char + d + N) % N;
      if (s.char === CUSTOM_I && custom.skin === Fighters.CUSTOM.skinObj) continue;
      if (mayUse(s, s.char)) return;
    }
  }
  // Eigene Felder auf einen freigeschalteten Kämpfer stellen
  function fixSlots() { const first = ALL.findIndex((c, i) => isUnlocked(i)); slots.forEach(s => { if (!mayUse(s, s.char)) s.char = first; }); }
  // Noch nicht abgeholte Schlüssel
  function pendingPicks() { return Math.max(0, Math.floor(Progress.level() / PICK_EVERY) - (Profile.p.charPicks | 0)); }
  let pickLater = 0;
  function checkPick() {
    if (!pendingPicks() || isOpen('pick') || Date.now() < pickLater || (SF.Intro && SF.Intro.active)) return;
    if (!['title', 'select', 'results'].includes(scene) || ['tut', 'daily', 'custom', 'invite', 'join', 'help', 'admin'].some(isOpen) || PAGES.some(isOpen)) return;
    openPick();
  }
  const KEY_SVG = '<svg viewBox="0 0 64 32" class="bigkey" aria-hidden="true"><circle cx="14" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="6"/><rect x="24" y="13" width="36" height="6" fill="currentColor"/><rect x="48" y="19" width="5" height="9" fill="currentColor"/><rect x="56" y="19" width="4" height="7" fill="currentColor"/></svg>';
  // Schlüssel-Belohnung (alle 5 Level) mit Animation und „Einfordern“
  function openPick() {
    const p = Profile.p, n = pendingPicks(), lvl = ((p.charPicks | 0) + n) * PICK_EVERY;
    $('pickH').textContent = n > 1 ? n + ' neue Schlüssel!' : 'Neuer Schlüssel!';
    $('pickNote').textContent = 'Du hast Level ' + lvl + ' erreicht! Mit einem Schlüssel schaltest du in der Figurenauswahl einen gesperrten Skin deiner Wahl frei.';
    const box = $('pickCards'); box.innerHTML = '<div class="keyfx">' + KEY_SVG + '</div>';
    $('btnPickOk').textContent = 'Einfordern'; $('btnPickOk').hidden = false; $('btnPickLater').textContent = 'Später';
    $('btnPickOk').onclick = () => {
      p.charPicks = (p.charPicks | 0) + n; p.skinKeys = (p.skinKeys | 0) + n; Profile.save();
      box.querySelector('.keyfx').classList.add('got'); Audio.play('hype'); updateWallet();
      setTimeout(() => { show('pick', false); toast('+' + n + ' Schlüssel! Du hast jetzt ' + p.skinKeys + '.'); if (scene === 'select') renderRoster(); }, 900);
    };
    show('pick', true); Audio.play('select'); $('btnPickOk').focus();
  }
  // Gesperrten Kämpfer mit einem Schlüssel freischalten
  function openUnlock(i) {
    const p = Profile.p;
    $('pickH').textContent = ALL[i].name + ' freischalten?';
    const box = $('pickCards'); box.textContent = '';
    const c = document.createElement('canvas'); c.width = c.height = 140; drawPortrait(c, skinOf(i), 4); c.className = 'unlockpic'; box.appendChild(c);
    if ((p.skinKeys | 0) > 0) {
      $('pickNote').textContent = 'Das kostet 1 Schlüssel. Du hast ' + p.skinKeys + '.';
      $('btnPickOk').textContent = 'Freischalten (1 Schlüssel)'; $('btnPickOk').hidden = false;
      $('btnPickOk').onclick = () => {
        p.skinKeys--; p.chars.push(charId(i)); Profile.save(); updateWallet();
        c.classList.add('got'); Audio.play('hype');
        const own = ownerSlot(); if (own >= 0) slots[own].char = i;
        setTimeout(() => { show('pick', false); toast(ALL[i].name + ' ist freigeschaltet!'); if (scene === 'select') { renderRoster(); renderSlots(); } }, 800);
      };
    } else {
      $('pickNote').textContent = 'Du hast keinen Schlüssel. Den nächsten bekommst du bei Level ' + nextPickLvl() + '. Als CPU-Gegner kannst du ' + ALL[i].name + ' schon jetzt nehmen.';
      $('btnPickOk').hidden = true;
    }
    $('btnPickLater').textContent = 'Abbrechen';
    show('pick', true); Audio.play('select');
  }
  $('btnPickLater').onclick = () => { show('pick', false); pickLater = Date.now() + 60000; Audio.play('back'); };

  // ---------- Figurenauswahl ----------
  function drawPortrait(c, skin, S, pose, dir) {
    const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = false;
    Skins.drawFigure(x, skin, pose || { rarm: 0.25, larm: -0.25, rleg: 0.08, lleg: -0.08, head: 0.05 }, c.width / 2, c.height - 6, dir || 1, S);
  }
  function renderRoster() {
    const box = $('roster'); box.textContent = '';
    const ord = ALL.map((c, i) => i).concat(CUSTOM_I), ai = admI(); if (ai > 0) ord.unshift(ord.splice(ai, 1)[0]); // Admin ganz vorn
    for (const i of ord) {
      const isCustom = i === CUSTOM_I, def = isCustom ? Fighters.CUSTOM : ALL[i];
      const card = document.createElement('div'); card.className = 'card'; card.tabIndex = 0; const locked = !isCustom && !isUnlocked(i); if (locked) card.classList.add('locked');
      if (slots[activeSlot].char === i && slots[activeSlot].type !== 'off') card.classList.add('sel');
      const c = document.createElement('canvas'); c.width = 120; c.height = 120; drawPortrait(c, skinOf(i), 3.4);
      const b = document.createElement('b'); b.textContent = isCustom ? custom.name : def.name;
      const s = document.createElement('small'); s.textContent = isCustom ? 'Skin laden' : locked ? (def.lvl ? '🔒 ab Level ' + def.lvl : (Profile.p.skinKeys | 0) > 0 ? '🔑 Freischalten' : '🔒 Gesperrt') : def.tag;
      const who = document.createElement('div'); who.className = 'who';
      slots.forEach((sl, si) => { if (sl.type !== 'off' && sl.char === i) { const t = document.createElement('i'); t.style.background = SLOT_COLORS[si]; t.textContent = sl.type === 'cpu' ? 'C' + (si + 1) : 'P' + (si + 1); who.appendChild(t); } });
      card.append(c, b, s, who);
      const pick = () => {
        if (isCustom) { openCustom(); return; }
        const sl = slots[activeSlot]; if (sl.type === 'off') sl.type = 'cpu';
        if (!mayUse(sl, i) && def.lvl) { Audio.play('back'); toast(def.name + ' bekommst du automatisch ab Level ' + def.lvl + '. Als CPU-Gegner geht ' + def.name + ' schon jetzt.'); return; }
        if (!mayUse(sl, i)) { openUnlock(i); return; }
        sl.char = i; Audio.play('select'); renderRoster(); renderSlots();
      };
      card.addEventListener('click', pick); card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      box.appendChild(card);
    }
  }
  function opt(sel, items, val) { sel.textContent = ''; for (const [v, t] of items) { const o = document.createElement('option'); o.value = v; o.textContent = t; if (String(v) === String(val)) o.selected = true; sel.appendChild(o); } }
  function renderSlots() {
    const box = $('slots'); box.textContent = '';
    slots.forEach((sl, si) => {
      const d = document.createElement('div'); d.className = 'slot' + (si === activeSlot ? ' act' : '') + (sl.type === 'off' ? ' off' : ''); d.style.setProperty('--c', SLOT_COLORS[si]);
      const top = document.createElement('div'); top.className = 'top';
      const b = document.createElement('b'); b.textContent = sl.type === 'cpu' ? 'CPU ' + (si + 1) : 'P' + (si + 1);
      const ty = document.createElement('select'); ty.setAttribute('aria-label', 'Typ Spieler ' + (si + 1));
      opt(ty, [['human', 'Spieler'], ['cpu', 'CPU'], ['off', 'Aus']], sl.type);
      ty.addEventListener('change', () => { sl.type = ty.value; activeSlot = si; if (sl.type !== 'human' && links[si]) links[si].link.close(); renderSlots(); renderRoster(); });
      ty.addEventListener('click', e => e.stopPropagation());
      top.append(b, ty);
      const c = document.createElement('canvas'); c.width = 240; c.height = 120;
      if (sl.type !== 'off') drawPortrait(c, skinOf(sl.char), 3.3, null, si % 2 ? -1 : 1);
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = sl.type === 'off' ? '—' : charDef(sl.char).name;
      const bio = document.createElement('div'); bio.className = 'bio'; bio.textContent = sl.type === 'off' ? 'Feld anklicken und Figur wählen' : charDef(sl.char).bio;
      d.append(top, c, nm, bio);
      if (sl.type === 'human') {
        const cs = document.createElement('select'); cs.setAttribute('aria-label', 'Steuerung Spieler ' + (si + 1));
        opt(cs, Object.keys(CTRL_NAMES).map(k => [k, CTRL_NAMES[k]]), sl.ctrl);
        cs.addEventListener('change', () => {
          sl.ctrl = cs.value;
          if (sl.ctrl === 'net') openInvite(si); else if (links[si]) links[si].link.close();
          renderSlots();
        });
        cs.addEventListener('click', e => e.stopPropagation());
        d.append(cs);
        if (sl.ctrl === 'net') {
          const ok = netReady(si), st = document.createElement('div');
          st.className = 'netst' + (ok ? ' ok' : ''); st.textContent = ok ? 'Online verbunden' : links[si] ? 'Wartet auf Antwort-Code' : 'Noch nicht eingeladen';
          const ib = document.createElement('button'); ib.className = 'inv'; ib.textContent = ok ? 'Trennen' : links[si] ? 'Einladung zeigen' : 'Einladen';
          ib.addEventListener('click', e => {
            e.stopPropagation();
            if (ok) links[si].link.close();
            else if (links[si]) { invSlot = si; show('invite', true); }
            else openInvite(si);
          });
          d.append(st, ib);
        }
      } else if (sl.type === 'cpu') {
        const ls = document.createElement('select'); ls.setAttribute('aria-label', 'CPU-Stufe ' + (si + 1));
        opt(ls, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [n, 'Stufe ' + n]), sl.lvl);
        ls.addEventListener('change', () => { sl.lvl = +ls.value; }); ls.addEventListener('click', e => e.stopPropagation());
        d.append(ls);
      }
      d.addEventListener('click', () => { activeSlot = si; renderSlots(); renderRoster(); });
      box.appendChild(d);
    });
    renderParty(); sendLobby();
  }

  // ---------- Welt-Auswahl ----------
  const thumbs = {};
  function thumb(id, w, h) {
    const k = id + w;
    if (!thumbs[k]) {
      if (id === 'random') {
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
        const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ff5fb4'); g.addColorStop(0.5, '#7a3aff'); g.addColorStop(1, '#3aa0ff');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.font = Math.round(h * 0.55) + 'px "Press Start 2P","SF Pixel",monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillStyle = '#1a0b2e'; x.fillText('?', w / 2 + 3, h / 2 + 5); x.fillStyle = '#ffe14a'; x.fillText('?', w / 2, h / 2 + 2);
        thumbs[k] = c;
      } else thumbs[k] = World.mapThumb(id, w, h);
    }
    return thumbs[k];
  }
  function renderMaps() {
    const box = $('maps'); box.textContent = '';
    [{ id: 'random', name: 'Zufall' }].concat(World.MAPS).forEach(m => {
      const b = document.createElement('button'); if (settings.map === m.id) b.className = 'sel';
      const c = document.createElement('canvas'); c.width = 160; c.height = 90; c.getContext('2d').drawImage(thumb(m.id, 160, 90), 0, 0);
      const s = document.createElement('span'); s.textContent = m.name;
      b.append(c, s); b.setAttribute('aria-pressed', settings.map === m.id ? 'true' : 'false');
      b.onclick = () => { settings.map = m.id; Profile.p.prefs.map = m.id; Profile.save(); Audio.play('menu'); renderMaps(); renderParty(); sendLobby(); };
      box.appendChild(b);
    });
    $('mapNow').textContent = settings.map === 'random' ? 'Zufall – jede Runde eine andere Welt' : mapLabel();
  }

  // Eigener Skin
  // ---------- Meine Skins (gespeicherte eigene Skins, wie eine Skin-Bibliothek) ----------
  const MAX_SKINS = 12;
  let pendingSkin = null; const skCache = new WeakMap();
  const mySkins = () => (Array.isArray(Profile.p.mySkins) ? Profile.p.mySkins : (Profile.p.mySkins = []));
  function skinData(sk) { try { return sk.img.toDataURL('image/png'); } catch (e) { return ''; } }
  function skinFromData(d) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(Skins.makeSkin(im)); im.onerror = rej; im.src = d; }); }
  function renderMySkins() {
    const box = $('mySkins'), list = mySkins(); box.textContent = '';
    $('mySkinsN').textContent = list.length + ' / ' + MAX_SKINS;
    if (!list.length) { const e = document.createElement('p'); e.className = 'empty'; e.textContent = 'Noch keine gespeicherten Skins. Lade einen Skin und drück „Speichern“.'; box.appendChild(e); return; }
    list.forEach((m, k) => {
      const d = document.createElement('div'); d.className = 'ms' + (custom.saved === k ? ' on' : '');
      const c = document.createElement('canvas'); c.width = c.height = 80; c.title = 'Auswählen';
      skinFromData(m.d).then(sk => { skCache.set(m, sk); drawPortrait(c, sk, 2.4); });
      const b = document.createElement('b'); b.textContent = m.n;
      const row = document.createElement('div');
      const bUse = document.createElement('button'); bUse.textContent = 'Nehmen';
      const bRen = document.createElement('button'); bRen.textContent = 'Name';
      const bDel = document.createElement('button'); bDel.textContent = '✕'; bDel.title = 'Löschen';
      const use = () => { const sk = skCache.get(m); if (!sk) return; custom.skin = sk; custom.name = m.n; custom.saved = k; $('customName').value = m.n; if (m.kit != null) $('customKit').value = m.kit; $('skinStatus').textContent = m.n + ' ausgewählt.'; Audio.play('select'); renderMySkins(); };
      c.onclick = use; bUse.onclick = use;
      bRen.onclick = () => { const n = prompt('Neuer Name für den Skin:', m.n); if (n && n.trim()) { m.n = n.trim().slice(0, 16); Profile.save(); renderMySkins(); } };
      bDel.onclick = () => { if (bDel.dataset.arm !== '1') { bDel.dataset.arm = '1'; bDel.textContent = 'Sicher?'; return; } list.splice(k, 1); if (custom.saved === k) custom.saved = null; Profile.save(); renderMySkins(); };
      row.append(bUse, bRen, bDel); d.append(c, b, row); box.appendChild(d);
    });
  }
  $('btnSkinSave').onclick = () => {
    if (!pendingSkin) return; const list = mySkins();
    if (list.length >= MAX_SKINS) { $('skinStatus').textContent = 'Deine Bibliothek ist voll (' + MAX_SKINS + '). Lösch erst einen Skin.'; return; }
    const d = skinData(pendingSkin.sk); if (!d) { $('skinStatus').textContent = 'Diesen Skin kann ich leider nicht speichern.'; return; }
    list.push({ n: (($('customName').value.trim() !== 'Eigener Skin' && $('customName').value.trim()) || pendingSkin.label || 'Skin').slice(0, 16), d, kit: +$('customKit').value });
    custom.saved = list.length - 1; Profile.save(); pendingSkin = null; $('skinSaveRow').hidden = true; $('skinStatus').textContent = 'Gespeichert in „Meine Skins“.'; Audio.play('hype'); renderMySkins();
  };
  $('btnSkinNoSave').onclick = () => { pendingSkin = null; $('skinSaveRow').hidden = true; $('skinStatus').textContent = 'Nicht gespeichert. Du kannst ihn trotzdem für diesen Kampf nehmen.'; };
  function openCustom() {
    show('custom', true); $('skinStatus').textContent = ''; $('skinSaveRow').hidden = true; renderMySkins();
    opt($('customKit'), ALL.map((r, i) => [i, r.name]).filter(o => ALL[o[0]].id !== ADM), custom.kit);
    $('customName').value = custom.name;
  }
  function applyCustom(skin, label) {
    custom.skin = skin; custom.saved = null; pendingSkin = { sk: skin, label }; $('skinSaveRow').hidden = false; renderMySkins();
    $('skinStatus').textContent = 'Skin geladen' + (label ? ': ' + label : '') + (skin.slim ? ' (schmale Arme)' : '') + '.';
    if (custom.name === 'Eigener Skin' && label) { custom.name = label.slice(0, 16); $('customName').value = custom.name; }
    $('skinStatus').textContent += ' Willst du ihn in „Meine Skins“ speichern?';
    Audio.play('select');
  }
  $('skinFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    $('skinStatus').textContent = 'Lade …';
    Skins.skinFromFile(f).then(s => applyCustom(s, f.name.replace(/\.png$/i, '')), err => { $('skinStatus').textContent = err.message || 'Datei konnte nicht gelesen werden.'; });
  });
  $('btnLoadName').addEventListener('click', () => {
    const n = $('skinName').value.trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { $('skinStatus').textContent = 'Namen haben 3–16 Zeichen (Buchstaben, Zahlen, _).'; return; }
    $('skinStatus').textContent = 'Lade Skin von „' + n + '“ …';
    Skins.skinFromName(n).then(s => applyCustom(s, n), () => { $('skinStatus').textContent = 'Laden per Name geht hier nicht (keine Verbindung erlaubt oder Name unbekannt). Lade den Skin stattdessen als PNG hoch.'; });
  });
  $('btnCustomOk').addEventListener('click', () => {
    custom.name = ($('customName').value.trim() || 'Eigener Skin').slice(0, 16); custom.kit = +$('customKit').value;
    const sl = slots[activeSlot]; if (sl.type === 'off') sl.type = 'cpu'; sl.char = CUSTOM_I;
    show('custom', false); renderRoster(); renderSlots();
  });

  // ---------- Kampf ----------
  function makeFighters(list, stocks) {
    G.fighters = []; G.projs = []; G.items = []; G.raids = []; G.frame = 0; FX.list.length = 0;
    Stage.ledges.forEach(l => l.who = null);
    list.forEach((sl, i) => {
      const def = charDef(sl.char);
      const f = new Engine.Fighter(i, def, skinOf(sl.char), { cpu: sl.type === 'cpu' ? sl.lvl : 0, stocks, color: SLOT_COLORS[sl.si] });
      f.ctrl = sl.ctrl === 'net' ? 'net' + sl.si : sl.ctrl; f.label = sl.type === 'cpu' ? 'CPU' : 'P' + (sl.si + 1);
      f.x = Stage.spawns[i % 4]; f.dir = f.x > 0 ? -1 : 1;
      // Ausrüstung: eigener Spieler aus dem Spind, Online-Freunde mit ihrer eigenen
      const cos = sl.owner ? Profile.p.eq : sl.ctrl === 'net' && links[sl.si] && links[sl.si].me ? links[sl.si].me : null;
      if (cos) { f.hat = cos.hat ? Profile.hatFn(cos.hat) : null; f.trail = cos.trail || ''; }
      if (sl.owner) f.setGear(Profile.gear(Profile.p.eq));
      else if (sl.ctrl === 'net' && links[sl.si] && links[sl.si].me) f.setGear(Profile.gear(links[sl.si].me)); // Kräfte des Freundes
      if (def.gear) { // Kämpfer mit festen Kräften; die ganz starken nur für den echten Admin
        const boss = sl.owner ? Profile.p.admin : sl.ctrl === 'net' && links[sl.si] && links[sl.si].me && links[sl.si].me.boss;
        f.setGear(Profile.gear(boss && def.gearAdmin || def.gear)); if (boss && def.stAdmin) f.st = def.stAdmin;
      }
      if (sl.owner && training && Profile.p.admin && Profile.p.adminGod) f.godMode = true;
      f.pname = sl.owner ? myName() : sl.ctrl === 'net' && links[sl.si] && links[sl.si].me ? links[sl.si].me.name : '';
      f.net = sl.ctrl === 'net'; f.owner = !!sl.owner; f.si = sl.si;
      f.plvl = sl.owner ? Progress.level() : f.net && links[sl.si] && links[sl.si].me ? links[sl.si].me.lvl : 0;
      if (sl.dummy) { f.dummy = true; f.label = 'DUMMY'; }
      G.fighters.push(f);
    });
  }

  // ---------- Zufalls-Welt (Glücksrad wie bei Party-Spielen) ----------
  let roulette = null;
  function pickMap() {
    if (settings.map !== 'random') return settings.map;
    const ids = World.MAPS.map(m => m.id), last = Stage.map && Stage.map.id;
    const pool = ids.filter(id => id !== last); return pool[(Math.random() * pool.length) | 0];
  }
  function startRoulette(target, done) {
    const ids = World.MAPS.map(m => m.id), seq = [];
    let i = (Math.random() * ids.length) | 0;
    for (let k = 0; k < 16; k++) { seq.push(ids[i % ids.length]); i++; }
    seq.push(target);
    ids.forEach(id => thumb(id, 480, 270));
    let t = 0; const at = []; for (let k = 0; k < seq.length; k++) { at.push(t); t += 4 + Math.floor(k * k * 0.11); }
    roulette = { seq, at, t: 0, k: 0, end: t + 70, done };
    scene = 'roulette'; only(null); $('pauseBtn').hidden = true; Audio.play('select'); sendScene();
  }
  function tickRoulette() {
    const R = roulette; R.t++;
    while (R.k < R.seq.length - 1 && R.t >= R.at[R.k + 1]) { R.k++; Audio.play(R.k === R.seq.length - 1 ? 'hype' : 'menu'); }
    if (R.t >= R.end) { roulette = null; R.done(); }
  }
  function drawRoulette() {
    const R = roulette, id = R.seq[R.k], m = World.MAPS.find(x => x.id === id), last = R.k === R.seq.length - 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d0f45'); g.addColorStop(1, '#3a1260');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) { ctx.fillStyle = 'rgba(255,255,255,' + (0.03 + (i % 2) * 0.03) + ')'; ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(time * 0.01 + i * Math.PI / 7); ctx.fillRect(0, -20, Math.max(W, H), 40); ctx.restore(); }
    const tw = Math.min(W * 0.7, (H * 0.55) * 16 / 9), th = tw * 9 / 16, x = (W - tw) / 2, y = H * 0.22;
    ctx.fillStyle = last && (time >> 3) % 2 ? '#ffe14a' : '#ffffff'; ctx.fillRect(x - 8, y - 8, tw + 16, th + 16);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(thumb(id, 480, 270), x, y, tw, th);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fs = Math.max(14, Math.min(28, W / 34));
    ctx.font = fs + 'px "Press Start 2P","SF Pixel",monospace'; ctx.lineWidth = 6; ctx.strokeStyle = '#1a0b2e';
    ctx.strokeText('ZUFALLS-WELT', W / 2, y - fs * 1.6); ctx.fillStyle = '#ff5fb4'; ctx.fillText('ZUFALLS-WELT', W / 2, y - fs * 1.6);
    const nm = m ? m.name.toUpperCase() : '';
    ctx.font = (fs * 1.1) + 'px "Press Start 2P","SF Pixel",monospace'; ctx.strokeText(nm, W / 2, y + th + fs * 1.8); ctx.fillStyle = last ? '#ffe14a' : '#ffffff'; ctx.fillText(nm, W / 2, y + th + fs * 1.8);
  }

  let lastSlots = null;
  function startBattle() {
    if (scene === 'roulette') return;
    settings.stocks = +$('optStocks').value; settings.time = +$('optTime').value; settings.items = +$('optItems').value; settings.chat = +$('optChat').value; settings.events = +$('optEvents').value;
    fixSlots(); const own = ownerSlot();
    const list = slots.map((s, si) => Object.assign({ si, owner: si === own }, s)).filter(s => s.type !== 'off');
    if (list.length < 2) { alertBox('Mindestens zwei Kämpfer nötig: stell ein weiteres Feld auf Spieler oder CPU.'); return; }
    const off = list.find(s => s.type === 'human' && s.ctrl === 'net' && !netReady(s.si));
    if (off) { toast('P' + (off.si + 1) + ' ist noch nicht online verbunden. Lade deinen Freund ein oder stell das Feld auf CPU.'); if (scene !== 'select') goSelect(); return; }
    show('invite', false);
    const mapId = pickMap();
    if (settings.map === 'random') { Audio.stopMusic(); startRoulette(mapId, () => launchBattle(list, mapId)); }
    else launchBattle(list, mapId);
  }
  // Ranked: du gegen eine CPU, die mit deinem Rang stärker wird
  function startRanked() {
    if (scene === 'roulette') return;
    Audio.init(); fixSlots();
    const rk = Progress.ranked(), lvl = [5, 6, 7, 7, 8, 8, 9, 9][rk.t];
    const own = ownerSlot(), me = own >= 0 ? slots[own] : { char: ALL.findIndex((c, i) => isUnlocked(i)), ctrl: isTouch ? 'touch' : 'kb1' };
    let foe = (Math.random() * ALL.length) | 0; while (foe === me.char || ALL[foe].id === ADM) foe = (foe + 1) % ALL.length;
    const list = [
      { si: 0, owner: true, type: 'human', ctrl: me.ctrl === 'net' ? 'kb1' : me.ctrl, char: me.char, lvl: 0 },
      { si: 1, owner: false, type: 'cpu', ctrl: '', char: foe, lvl }
    ];
    list.ranked = true;
    const mapId = World.MAPS[(Math.random() * World.MAPS.length) | 0].id;
    toast('Ranked: ' + rk.full + ' gegen CPU Stufe ' + lvl + ' · 3 Leben');
    launchBattle(list, mapId);
  }
  // Training: du gegen einen Dummy, der nur rumsteht – mit Schadenszahlen und Combo-Zähler
  function startTraining() {
    if (scene === 'roulette') return;
    Audio.init();
    const own = ownerSlot(), me = own >= 0 ? slots[own] : { char: 0, ctrl: isTouch ? 'touch' : 'kb1' };
    let dc = (me.char + 3) % ALL.length; if (dc === me.char) dc = (dc + 1) % ALL.length;
    const list = [
      { si: 0, owner: true, type: 'human', ctrl: me.ctrl === 'net' ? 'kb1' : me.ctrl, char: me.char, lvl: 0 },
      { si: 1, owner: false, type: 'human', ctrl: 'dummy', char: dc, lvl: 0, dummy: true }
    ];
    train.n = 0; train.dmg = 0; train.lastF = -999; train.best = 0;
    const map = settings.map === 'random' ? (Stage.map ? Stage.map.id : World.MAPS[0].id) : settings.map;
    launchBattle(list, map, true);
  }
  function launchBattle(list, mapId, isTraining) {
    World.setMap(mapId);
    lastSlots = list; training = !!isTraining; rankedMatch = !!(list.ranked);
    timed = !training && !rankedMatch && settings.time > 0; timeLeft = settings.time * 60;
    makeFighters(list, rankedMatch ? 3 : timed || training ? 99 : settings.stocks);
    G.noEvents = training || rankedMatch || settings.events === 0; G.bombPlan = undefined; // Sub-Bomben: nie in Ranked/Training
    if (training) G.fighters.forEach(f => { f.cd.ul = 0; });
    $('btnTrainReset').hidden = !training;
    scene = 'battle'; paused = false; countdown = training ? 0 : 200; endT = 0; winner = null;
    const useTouch = list.some(s => s.type === 'human' && s.ctrl === 'touch');
    only(null); $('pauseBtn').hidden = false; touchEl.hidden = !useTouch;
    if (useTouch) { document.body.classList.add('playing'); goFull(); }
    Audio.setSfx(sfxPref); Audio.music('battle'); menuMusic = false;
    Chat.show(!training && !!settings.chat);
    Cam.x = 0; Cam.y = -150;
    sendScene();
  }
  function alertBox(msg) { const st = document.createElement('p'); st.className = 'status'; st.textContent = msg; const sel = $('select'); const old = sel.querySelector('.status'); if (old) old.remove(); sel.appendChild(st); setTimeout(() => st.remove(), 4000); }

  function togglePause() {
    if (scene !== 'battle' || endT) return;
    paused = !paused; show('pause', paused); Audio.play(paused ? 'back' : 'select'); sendScene();
    if (paused) $('btnResume').focus();
  }

  function placements() {
    const fs = G.fighters.slice();
    fs.sort((a, b) => {
      if (!timed) { if ((a.state === 'out') !== (b.state === 'out')) return a.state === 'out' ? 1 : -1; if (a.stocks !== b.stocks) return b.stocks - a.stocks; }
      const sa = a.kos - a.falls, sb = b.kos - b.falls; if (sa !== sb) return sb - sa;
      return a.damage - b.damage;
    });
    return fs;
  }
  function endBattle() {
    endT = 1; const order = placements(); winner = order[0];
    Audio.play('ko'); Cam.flash = 0.5;
  }
  function showResults() {
    scene = 'results'; $('pauseBtn').hidden = true; touchEl.hidden = true; document.body.classList.remove('playing'); Audio.stopMusic(); Audio.play('hype');
    const order = placements(); const w = order[0];
    sendScene({ win: w.name + ' (' + (w.cpu ? 'CPU' : w.label) + ')' });
    $('winName').textContent = w.name + (w.cpu ? ' (CPU)' : ' (' + w.label + ')');
    $('winName').style.color = w.color;
    const tb = $('resBody'); tb.textContent = '';
    order.forEach((f, i) => {
      const tr = document.createElement('tr');
      [i + 1 + '.', f.name + ' · ' + (f.pname ? f.pname + ' (' + f.label + ')' : f.label), f.kos, f.falls, Math.round(f.dealt) + '%'].forEach(v => { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      tr.firstChild.style.color = f.color; tb.appendChild(tr);
    });
    drawPortrait($('winCv'), w.skin, 3.3, { rarm: 2.9, larm: -2.9, rleg: 0.2, lleg: -0.2, head: -0.15, hat: w.hat || null }, 1);
    giveRewards(order);
    only('results'); $('btnRematch').focus();
  }
  // Münzen, XP und Ranglistenpunkte: für dich (Profil) und für Online-Freunde (rechnen auf ihrem Gerät)
  function strengthFor(me) {
    const foes = G.fighters.filter(o => o !== me); if (!foes.length) return 0;
    return foes.reduce((a, o) => a + (o.cpu ? o.cpu / 9 : o.net || me.net ? 1 : 0.5), 0) / foes.length;
  }
  function giveRewards(order) {
    const box = $('resReward'); box.hidden = true; box.textContent = '';
    order.forEach((f, i) => {
      const foes = G.fighters.filter(o => o !== f);
      const res = { place: i + 1, kos: f.kos, sd: f.sd, str: Math.round(strengthFor(f) * 100) / 100,
        dmg: Math.round(f.dealt || 0), ultras: f.nUlt | 0, specs: f.nSpec | 0, raids: f.nRaid | 0, falls: f.falls | 0, n: G.fighters.length,
        hard: foes.reduce((a, o) => Math.max(a, o.cpu | 0), 0), online: G.fighters.some(o => o.net) ? 1 : 0 };
      if (f.net && links[f.si]) links[f.si].link.send(Object.assign({ t: 'res' }, res));
      if (!f.owner) return;
      const r = Profile.reward(res);
      if (!Profile.p.adminEver) Profile.submitScore(Net && Net.server(), r); // Admin-Profile nicht in die Online-Rangliste
      const add = (txt, cls) => { const s = document.createElement('span'); s.textContent = txt; if (cls) s.className = cls; box.appendChild(s); };
      const c = document.createElement('span'); const ic = document.createElement('i'); ic.className = 'coin'; c.append(ic, ' +' + r.coins + ' Münzen'); box.appendChild(c);
      add('+' + r.xp + ' XP');
      add(r.rp ? '+' + r.rp + ' Ranglistenpunkte' : 'Keine Ranglistenpunkte (zu leichte Gegner?)');
      if (rankedMatch) {
        const q = Progress.rkGame(i === 0, f.kos, f.sd);
        add('Ranked: ' + (q.d >= 0 ? '+' : '') + q.d + ' Punkte · ' + q.after.full + (q.after.d >= 0 ? ' (' + q.after.into + '/100)' : ''), q.d >= 0 ? 'up' : '');
        if (q.up || q.down) setTimeout(() => showRankChange(q), 900);
        if (Friends && Friends.clubUpdate) Friends.clubUpdate();
      }
      if (r.tierUp) add('Battle Pass Stufe ' + r.tierUp + '!', 'up');
      if (r.items.length) add('Neu: ' + r.items.join(', '), 'up');
      (r.notes || []).forEach(t => add(t, 'up'));
      box.hidden = false; updateWallet();
    });
  }

  // Demo-Kampf im Titelbildschirm (jedes Mal eine zufällige Welt)
  function startDemo() {
    World.setMap(World.MAPS[(Math.random() * World.MAPS.length) | 0].id);
    const pick = []; while (pick.length < 3) { const r = (Math.random() * ALL.length) | 0; if (!pick.includes(r)) pick.push(r); }
    makeFighters(pick.map((c, i) => ({ type: 'cpu', lvl: 7, char: c, si: i, ctrl: '' })), 2);
    Audio.setSfx(false);
  }

  // ---------- Buttons ----------
  $('btnPlay').onclick = () => { Audio.init(); goSelect(); };
  $('btnBack').onclick = () => { Audio.play('back'); goTitle(); };
  $('btnFight').onclick = startBattle;
  const openHelp = () => { show('help', true); $('btnHelpOk').focus(); };
  $('btnHelp').onclick = openHelp; $('btnHelp2').onclick = openHelp; $('btnHelp3').onclick = openHelp;
  $('btnHelpOk').onclick = () => show('help', false);
  $('btnTutAgain').onclick = () => openTut();
  $('btnResume').onclick = togglePause;
  $('btnRestart').onclick = () => { show('pause', false); if (training) startTraining(); else startBattle(); };
  $('btnQuit').onclick = () => { show('pause', false); Audio.music('menu'); menuMusic = true; goSelect(); };
  $('btnRematch').onclick = () => { if (rankedMatch) startRanked(); else startBattle(); };
  $('btnToSelect').onclick = () => { Audio.music('menu'); menuMusic = true; goSelect(); };
  $('pauseBtn').onclick = () => { if (scene === 'remote') leaveRemote('Du hast das Spiel verlassen.'); else togglePause(); };
  $('btnMusic').onclick = () => { Audio.init(); Audio.setMusic(!Audio.musicOn); Profile.p.prefs.music = Audio.musicOn; Profile.save(); syncSound(); if (Audio.musicOn) { Audio.music('menu'); menuMusic = true; } };
  $('btnSfx').onclick = () => { sfxPref = !sfxPref; Profile.p.prefs.sfx = sfxPref; Profile.save(); syncSound(); };
  function syncSound() {
    $('btnMusic').textContent = 'Musik: ' + (Audio.musicOn ? 'an' : 'aus'); $('btnSfx').textContent = 'Sound: ' + (sfxPref ? 'an' : 'aus');
    const pr = Profile.p.prefs; $('volAll').value = Math.round(pr.vol * 100); $('volMus').value = Math.round(pr.volMus * 100); $('volSfx').value = Math.round(pr.volSfx * 100);
  }
  function applyPrefs() {
    const pr = Profile.p.prefs;
    Audio.volume(pr.vol, pr.volMus, pr.volSfx); Audio.setMusic(pr.music !== false); sfxPref = pr.sfx !== false; Cam.shakeOn = pr.shake !== false;
  }
  applyPrefs();

  // ---------- Einstellungen ----------
  function tabs(boxId, attr, onPick) {
    $(boxId).querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      $(boxId).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); Audio.play('menu'); onPick(b.dataset[attr]);
    }));
  }
  tabs('setTabs', 'tab', id => { ['sProfile', 'sKeys', 'sSound', 'sGfx'].forEach(p => show(p, p === id)); rebind = null; renderKeys(); });
  function openSettings() {
    goPage('settings');
    const p = Profile.p;
    $('pfName').value = p.name;
    opt($('pfCountry'), Profile.COUNTRIES.map(c => [c[0], c[1]]), p.country);
    $('pfStats').textContent = '';
    [['Kämpfe', p.stats.fights], ['Siege', p.stats.wins], ['KOs', p.stats.kos], ['Ranglistenpunkte', p.stats.rp], ['Battle-Pass-Stufe', Profile.tier()]].forEach(([k, v]) => {
      const s = document.createElement('span'); const b = document.createElement('b'); b.textContent = v; s.append(k + ': ', b); $('pfStats').appendChild(s);
    });
    const acts = [['', '—'], ['attack', 'Angriff'], ['special', 'Spezial 1'], ['special2', 'Spezial 2'], ['shield', 'Schild'], ['ultra', 'Ultra'], ['jump', 'Springen']];
    opt($('msLeft'), acts, p.mouse.left); opt($('msRight'), acts, p.mouse.right); opt($('msMid'), acts, p.mouse.middle);
    $('msAim').checked = !!p.mouse.aim; $('gfxShake').checked = p.prefs.shake !== false; $('gfxIntro').checked = !p.prefs.introSkip;
    syncSound(); renderKeys(); $('pfStatus').textContent = ''; renderAcc();
  }
  $('pfName').addEventListener('change', () => {
    const n = Profile.cleanName($('pfName').value);
    if (n.length < 3) { $('pfStatus').textContent = 'Der Name braucht mindestens 3 Zeichen.'; $('pfName').value = Profile.p.name; return; }
    Profile.p.name = n; $('pfName').value = n; Profile.save(); updateWallet(); $('pfStatus').textContent = 'Gespeichert.';
    if (Friends) Friends.rename();
  });
  $('pfCountry').addEventListener('change', () => { Profile.p.country = $('pfCountry').value; Profile.save(); $('pfStatus').textContent = 'Gespeichert.'; });
  let resetArm = 0;
  // Account zurücksetzen (mit LÖSCHEN bestätigen)
  $('btnPfReset').onclick = () => { const p = Profile.p; $('resetBox').hidden = false; $('resetIn').value = ''; $('resetKeepL').hidden = !(p.admin || (p.titles || []).length); $('resetIn').focus(); };
  $('btnResetNo').onclick = () => { $('resetBox').hidden = true; };
  $('resetIn').addEventListener('keydown', e => e.stopPropagation());
  $('btnResetGo').onclick = () => {
    if ($('resetIn').value.trim().toUpperCase() !== 'LÖSCHEN') { $('pfStatus').textContent = 'Bitte genau LÖSCHEN eintippen.'; Audio.play('back'); return; }
    resetArm = 0; Profile.reset(!$('resetKeepL').hidden && $('resetKeep').checked); unlockInit(); fixSlots(); applyPrefs(); updateWallet();
    $('resetBox').hidden = true; show('settings', false); toast('Neuer Account! Viel Spaß.'); openTut();
  };
  // Spielstand sichern / laden (Code oder Datei)
  $('btnSaveOut').onclick = async () => { $('saveBox').hidden = false; $('saveTxt').value = await Profile.exportCode(); $('saveTxt').select(); $('pfStatus').textContent = 'Das ist dein Spielstand-Code. Kopier ihn oder speicher ihn als Datei.'; };
  $('btnSaveIn').onclick = () => { $('saveBox').hidden = false; $('saveTxt').value = ''; $('saveTxt').focus(); $('pfStatus').textContent = 'Füge deinen Spielstand-Code ein und drück „Laden“.'; };
  $('saveTxt').addEventListener('keydown', e => e.stopPropagation());
  $('btnSaveCopy').onclick = async () => { try { await navigator.clipboard.writeText($('saveTxt').value); $('pfStatus').textContent = 'Kopiert!'; } catch (e) { $('saveTxt').select(); document.execCommand('copy'); $('pfStatus').textContent = 'Kopiert!'; } };
  $('btnSaveFile').onclick = async () => {
    const t = $('saveTxt').value || await Profile.exportCode(), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); a.download = 'Stream-Fighter-Spielstand.txt'; document.body.appendChild(a); a.click(); a.remove();
    $('pfStatus').textContent = 'Datei gespeichert (im Download-Ordner).';
  };
  $('saveFile').onchange = async () => { const f = $('saveFile').files[0]; if (f) { $('saveTxt').value = (await f.text()).trim(); $('btnSaveLoad').click(); } $('saveFile').value = ''; };
  $('btnSaveLoad').onclick = async () => {
    const err = await Profile.importCode($('saveTxt').value);
    if (err) { $('pfStatus').textContent = err; Audio.play('back'); return; }
    unlockInit(); fixSlots(); applyPrefs(); updateWallet(); openSettings(); $('pfStatus').textContent = 'Spielstand geladen! Willkommen zurück, ' + Profile.p.name + '.'; Audio.play('hype');
  };
  ['msLeft', 'msRight', 'msMid'].forEach((id, i) => $(id).addEventListener('change', () => { Profile.p.mouse[['left', 'right', 'middle'][i]] = $(id).value; Profile.save(); }));
  $('msAim').addEventListener('change', () => { Profile.p.mouse.aim = $('msAim').checked; Profile.save(); });
  $('gfxIntro').addEventListener('change', () => { Profile.p.prefs.introSkip = !$('gfxIntro').checked; Profile.save(); });
  $('gfxShake').addEventListener('change', () => { Profile.p.prefs.shake = $('gfxShake').checked; Profile.save(); applyPrefs(); });
  [['volAll', 'vol'], ['volMus', 'volMus'], ['volSfx', 'volSfx']].forEach(([id, k]) => $(id).addEventListener('input', () => { Audio.init(); Profile.p.prefs[k] = +$(id).value / 100; applyPrefs(); }));
  [['volAll'], ['volMus'], ['volSfx']].forEach(([id]) => $(id).addEventListener('change', () => { Profile.save(); Audio.play('menu'); }));
  $('kbWho').addEventListener('change', () => { rebind = null; renderKeys(); });
  $('btnKeysReset').onclick = () => { const w = $('kbWho').value; Profile.p.keys[w] = JSON.parse(JSON.stringify(Profile.DEFAULT_KEYS[w])); Profile.save(); rebind = null; renderKeys(); Audio.play('back'); };
  function renderKeys() {
    const w = $('kbWho').value, km = Profile.p.keys[w], body = $('keyBody'); body.textContent = '';
    Profile.ACTIONS.forEach(([act, label]) => {
      const tr = document.createElement('tr'); const th = document.createElement('td'); th.textContent = label; tr.appendChild(th);
      for (let i = 0; i < 2; i++) {
        const td = document.createElement('td'), b = document.createElement('button');
        const waiting = rebind && rebind.who === w && rebind.act === act && rebind.i === i;
        b.textContent = waiting ? 'Taste drücken …' : Profile.keyName((km[act] || [])[i]); if (waiting) b.className = 'wait';
        b.onclick = () => { rebind = { who: w, act, i }; renderKeys(); };
        td.appendChild(b); tr.appendChild(td);
      }
      body.appendChild(tr);
    });
  }
  function onRebindKey(code) {
    const R = rebind; rebind = null;
    if (code !== 'Escape') {
      const km = Profile.p.keys[R.who], arr = (km[R.act] || []).slice(0, 2);
      if (code === 'Delete' || code === 'Backspace') arr[R.i] = '';
      else {
        // Taste bei anderen Aktionen desselben Spielers entfernen (springen + oben darf doppelt sein)
        for (const [a] of Profile.ACTIONS) if (a !== R.act && !((a === 'u' && R.act === 'jump') || (a === 'jump' && R.act === 'u'))) km[a] = (km[a] || []).map(k => k === code ? '' : k);
        arr[R.i] = code;
      }
      km[R.act] = arr; Profile.save(); Audio.play('select');
    } else Audio.play('back');
    renderKeys();
  }
  $('btnSettings').onclick = openSettings;
  $('btnSetBack').onclick = () => { rebind = null; Audio.play('back'); goTitle(); };

  // ---------- Vorschaubilder für Gegenstände ----------
  const previewSkin = () => skinOf(slots[0] && slots[0].type !== 'off' ? slots[0].char : 0);
  function itemCanvas(it, size) {
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const S = size / 34;
    if (it.kind === 'hat') {
      // Kopf und Schultern groß, Hut oben mit Platz
      Skins.drawFigure(x, previewSkin(), { rarm: 0.2, larm: -0.2, head: 0.05, hat: Profile.hatFn(it.id) }, size / 2, size * 1.9, 1, S * 1.45);
    } else if (it.kind === 'trail') {
      // Spur entlang eines Sprungbogens, Figur am Ende
      const fx = { list: [], add(p) { this.list.push(Object.assign({ vx: 0, vy: 0, g: 0, life: 30, size: 6, drag: 0.96, rot: 0, vr: 0 }, p, { max: p.life || 30 })); } };
      const k = size / 140, f = { x: 0, y: 0, vx: 5, vy: 0, dir: 1, ground: null, state: 'air', alive: () => true };
      x.save(); x.scale(k, k);
      for (let fr = 0; fr < 40; fr++) { f.x = 10 + fr * 2.4; f.y = 150 - Math.sin(fr / 40 * Math.PI * 0.9) * 60; Profile.trailFX(it.id, f, fx, fr * 2); Profile.trailFX(it.id, f, fx, fr * 2); World.FX.update.call(fx); }
      World.FX.draw.call(fx, x); x.restore();
      Skins.drawFigure(x, previewSkin(), { rarm: 2.2, larm: -0.6, rleg: 0.6, lleg: -0.5 }, size * 0.8, size * 0.94, 1, S * 0.7);
    }
    return c;
  }
  function itemCard(it, size, extra) {
    const d = document.createElement('div'); d.className = 'item'; d.style.setProperty('--rc', Profile.RARITY[it.r][1]);
    if (it.kind === 'title') { const t = document.createElement('div'); t.className = 'ttl'; t.textContent = it.name; d.appendChild(t); }
    else if (it.kind === 'emote') { const t = document.createElement('div'); t.className = 'ttl emo'; t.textContent = it.ico; d.appendChild(t); }
    else if (Profile.POWER_KINDS.includes(it.kind)) { const t = document.createElement('div'); t.className = 'ttl'; t.textContent = '★'.repeat(it.pow) + '☆'.repeat(5 - it.pow) + ' ' + (it.pow <= 2 ? 'Schwach' : it.pow >= 4 ? 'Stark' : 'Normal') + ' – ' + it.desc; d.appendChild(t); }
    else d.appendChild(itemCanvas(it, size));
    const b = document.createElement('b'); b.textContent = it.name;
    const s = document.createElement('small'); s.textContent = Profile.RARITY[it.r][0] + ' · ' + Profile.KIND_NAME[it.kind];
    d.append(b, s);
    const cdt = Profile.POWER_KINDS.includes(it.kind) ? (it.kind === 'atk' ? 'Keine Pause' : Profile.cdText(it)) : '';
    if (cdt) { const c = document.createElement('span'); c.className = 'cd'; c.textContent = cdt; d.appendChild(c); }
    if (extra) extra(d);
    return d;
  }

  // ---------- Shop ----------
  function openShop() { goPage('shop'); renderShop(); }
  let powKind = 'atk';
  tabs('powTabs', 'kind', k => { powKind = k; renderShop(); });
  // Kauf-Knopf: erst tippen = fragen, nochmal tippen = kaufen
  function buyBtn(it) {
    const b = document.createElement('button'), owned = Profile.owns(it.id), pr = Profile.price(it);
    if (owned) { // schon im Besitz: nochmal kaufen und einem Freund schenken
      const w = document.createElement('div'), t = document.createElement('span'); w.className = 'ownbox'; t.className = 'owntag'; t.textContent = '✓ Im Besitz';
      b.textContent = '🎁 Verschenken'; b.className = 'owned'; b.onclick = () => openGiftItem(it); w.append(t, b); return w;
    }
    const ic = document.createElement('i'); ic.className = 'coin'; b.append(ic, ' ' + pr.toLocaleString('de-DE'));
    b.onclick = () => {
      if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = 'Kaufen? (' + pr + ')'; setTimeout(() => { if (b.isConnected && !Profile.owns(it.id)) { b.dataset.arm = ''; renderShop(); } }, 3000); return; }
      const err = Profile.buy(it.id);
      if (err) { toast(err + (err.startsWith('Nicht genug') ? ' Münzen bekommst du durch Kämpfe und Aufgaben.' : '')); Audio.play('back'); }
      else showReveal(it, 'Gekauft!');
      updateWallet(); renderShop();
    };
    return b;
  }
  // Kauf-Animation: Kiste geht auf, Licht in der Seltenheitsfarbe, Gegenstand dreht sich herein
  function showReveal(it, head, sub) {
    const col = Profile.RARITY[it.r][1], box = $('revealStage'); box.textContent = ''; box.style.setProperty('--rc', col);
    $('revealH').textContent = head || 'Gekauft!';
    $('revealSub').textContent = sub || (Profile.RARITY[it.r][0] + ' · ' + Profile.KIND_NAME[it.kind] + (Profile.POWER_KINDS.includes(it.kind) ? ' – ausrüsten im Inventar' : ''));
    const rays = document.createElement('div'); rays.className = 'rays';
    const chest = document.createElement('div'); chest.className = 'chest'; chest.innerHTML = '<i class="lid"></i><i class="body"></i>';
    const card = itemCard(it, 150); card.classList.add('revcard');
    box.append(rays, chest, card); $('reveal').classList.remove('open'); show('reveal', true);
    Audio.play('select'); setTimeout(() => { $('reveal').classList.add('open'); Audio.play('hype'); }, 650);
    $('btnRevealOk').focus();
  }
  $('btnRevealOk').onclick = () => { show('reveal', false); Audio.play('select'); };
  // Ranked-Abzeichen (eigenes Design: Sechseck in der Rangfarbe mit Division)
  function rkEmblem(r, cls) { const e = document.createElement('span'); e.className = 'rkemb ' + (cls || ''); e.style.setProperty('--c', r.col); e.textContent = r.d >= 0 ? ['I', 'II', 'III'][r.d] : '★'; e.title = r.full; return e; }
  // ---------- Club ----------
  function renderClub() {
    const box = $('clubBox'); if (!box || $('ranks').hidden) return; box.textContent = '';
    const p = Profile.p, h = document.createElement('h3'); h.style.margin = '0'; box.appendChild(h);
    const msg = document.createElement('p'); msg.className = 'status';
    if (!Friends || !Friends.supported) { h.textContent = 'Club'; msg.textContent = 'Clubs gehen in diesem Browser nicht.'; box.appendChild(msg); return; }
    if (!p.club) {
      h.textContent = 'Club gründen';
      const row = document.createElement('div'); row.className = 'row left';
      const nm = document.createElement('input'); nm.placeholder = 'Clubname'; nm.maxLength = 20;
      const tg = document.createElement('input'); tg.placeholder = 'Kürzel (2–4)'; tg.maxLength = 4; tg.style.width = '110px'; tg.style.textTransform = 'uppercase';
      [nm, tg].forEach(i => i.addEventListener('keydown', e => e.stopPropagation()));
      const b = document.createElement('button'); b.className = 'primary'; b.textContent = 'Gründen';
      b.onclick = async () => { const err = await Friends.clubCreate(nm.value, tg.value); if (err) { msg.textContent = err; return; } Audio.play('hype'); updateWallet(); renderClub(); toast('Club gegründet! Lade jetzt deine Freunde ein.'); };
      row.append(nm, tg, b);
      const n = document.createElement('p'); n.className = 'note left'; n.textContent = 'Mit einem Club spielt ihr zusammen: bis zu ' + Friends.CLUB_MAX + ' Freunde, das Kürzel steht neben eurem Namen, und die Rangpunkte aller Mitglieder werden zusammengezählt. Einladungen von Freunden kommen oben bei „Freunde“ an.';
      box.append(row, msg, n); return;
    }
    const c = p.club, own = c.own === p.id, ms = Friends.clubMembers();
    const sum = ms.reduce((a, m) => a + m.rp, 0);
    h.innerHTML = ''; const t = document.createElement('span'); t.className = 'ctag'; t.textContent = '[' + c.t + '] '; h.append(t, c.n + ' · ' + ms.length + '/' + Friends.CLUB_MAX + ' Mitglieder · ' + sum.toLocaleString('de-DE') + ' Punkte');
    const tb = document.createElement('table');
    if (!ms.length) { const n = document.createElement('p'); n.className = 'note left'; n.textContent = 'Verbinde … (die Mitglieder erscheinen, sobald sie einmal online waren).'; box.appendChild(n); }
    ms.forEach((m, k) => {
      const tr = document.createElement('tr'), r = Progress.rkInfo(m.rp);
      const a = document.createElement('td'); a.textContent = (k + 1) + '.';
      const b = document.createElement('td'); b.append(rkEmblem(r), ' ' + m.n + (m.id === c.own ? ' 👑' : '') + (m.id === p.id ? ' (du)' : ''));
      const d = document.createElement('td'); d.textContent = r.full + ' · ' + m.rp + ' P.';
      const e = document.createElement('td');
      if (own && m.id !== p.id) { const kb = document.createElement('button'); kb.textContent = 'Entfernen'; kb.onclick = () => { if (kb.dataset.arm !== '1') { kb.dataset.arm = '1'; kb.textContent = 'Sicher?'; return; } Friends.clubKick(m.id); renderClub(); }; e.appendChild(kb); }
      tr.append(a, b, d, e); tb.appendChild(tr);
    });
    box.appendChild(tb);
    const inv = document.createElement('div'); inv.className = 'row left';
    const fr = Friends.list().filter(f => !ms.some(m => m.id === f.id));
    if (fr.length && ms.length < Friends.CLUB_MAX) { const l = document.createElement('span'); l.textContent = 'Einladen:'; inv.appendChild(l); fr.slice(0, 8).forEach(f => { const b = document.createElement('button'); b.textContent = f.n + (f.on ? ' ●' : ''); b.onclick = async () => { if (await Friends.clubInvite(f.id)) { b.disabled = true; b.textContent = f.n + ' eingeladen'; } }; inv.appendChild(b); }); }
    const lv = document.createElement('button'); lv.textContent = own ? 'Club verlassen (du bist Gründer)' : 'Club verlassen';
    lv.onclick = async () => { if (lv.dataset.arm !== '1') { lv.dataset.arm = '1'; lv.textContent = 'Wirklich verlassen?'; return; } await Friends.clubLeave(); updateWallet(); renderClub(); };
    inv.appendChild(lv); box.append(inv, msg);
  }
  function renderRkPanel() {
    const r = Progress.ranked(), p = Profile.p, box = $('rkPanel'); box.textContent = ''; box.style.setProperty('--c', r.col);
    const info = document.createElement('div'); info.style.flex = '1';
    const h = document.createElement('b'); h.textContent = 'Ranked · ' + r.full; h.style.color = r.col; h.style.fontSize = '18px';
    const se = document.createElement('div'); se.className = 'note left'; se.textContent = Progress.seasonName(Progress.seasonId()) + ' · ' + (p.rk.games | 0) + ' Spiele, ' + (p.rk.wins | 0) + ' Siege · Bester Rang: ' + Progress.rkInfo(p.rk.best).full;
    const bar = document.createElement('div'); bar.className = 'bar'; const fill = document.createElement('i'); fill.style.width = Math.round(r.pct * 100) + '%'; bar.appendChild(fill);
    const nx = document.createElement('small'); nx.textContent = r.nextName ? r.into + ' / 100 – noch ' + r.need + ' Punkte bis ' + r.nextName : 'Höchster Rang erreicht! ' + r.into + ' Punkte über Legende.';
    const tip = document.createElement('small'); tip.className = 'note left'; tip.style.display = 'block'; tip.textContent = 'Sieg: +24 bis +40 Punkte · Niederlage: Abzug (in hohen Rängen mehr). Am Monatsende gibt es Münzen für deinen besten Rang, dann startet eine neue Saison.';
    info.append(h, se, bar, nx, tip);
    const go = document.createElement('button'); go.className = 'primary'; go.textContent = 'Ranked spielen'; go.onclick = () => startRanked();
    box.append(rkEmblem(r, 'big'), info, go);
  }
  function showRankChange(q) {
    const r = q.after; $('rkH').textContent = q.up ? 'Aufstieg!' : 'Abstieg';
    const st = $('rkStage'); st.textContent = ''; st.className = 'rkstage ' + (q.up ? 'up' : 'down');
    st.append(rkEmblem(q.before, 'big old'), rkEmblem(r, 'big new'));
    $('rkTxt').textContent = q.up ? 'Du bist jetzt ' + r.full + '!' : 'Du bist auf ' + r.full + ' gefallen. Hol dir den Rang zurück!';
    show('rkup', true); Audio.play(q.up ? 'hype' : 'back'); $('btnRkOk').focus();
  }
  $('btnRkOk').onclick = () => show('rkup', false);
  $('btnRanked').onclick = () => startRanked();
  // Angezeigter Name (mit ADMIN-Abzeichen)
  function badges() { const p = Profile.p; return (p.admin ? ['ADMIN'] : []).concat(Array.isArray(p.titles) ? p.titles : [], p.club && p.club.t ? [p.club.t] : []); }
  function myName() { return Profile.p.name + badges().map(t => ' [' + t + ']').join(''); }
  // Geheim-Codes (ganz unten im Shop)
  async function useCode() {
    const st = $('codeSt'), b = $('btnCode'); b.disabled = true; st.className = 'status'; st.textContent = 'Prüfe …';
    try {
      const r = await SF.Codes.redeem($('codeIn').value);
      if (r.ok && r.admin) { st.className = 'status ok'; st.textContent = 'ADMIN-MODUS AN!'; Audio.play('hype'); $('codeIn').value = ''; updateWallet(); openAdmin(); }
      else if (r.ok && r.title) { st.className = 'status ok'; st.textContent = 'Code eingelöst! Du hast jetzt den Titel ' + r.title + '. Er steht für immer neben deinem Namen.'; Audio.play('hype'); $('codeIn').value = ''; updateWallet(); toast('Neuer Titel: ' + r.title + '!'); }
      else if (r.ok) { st.className = 'status ok'; st.textContent = 'Code eingelöst! +' + r.coins.toLocaleString('de-DE') + ' Münzen'; Audio.play('hype'); $('codeIn').value = ''; updateWallet(); toast('+' + r.coins + ' Münzen durch Code!'); notify(Progress.checkAll()); }
      else { st.className = 'status bad'; st.textContent = r.msg; Audio.play('back'); }
    } catch (e) { st.className = 'status bad'; st.textContent = 'Das hat nicht geklappt. Versuch es nochmal.'; }
    b.disabled = false;
  }
  $('btnCode').onclick = useCode;

  // ---------- Admin-Menü (nur mit Admin-Code) ----------
  function openAdmin() {
    if (!Profile.p.admin) return;
    const p = Profile.p, li = Progress.levelInfo(p.xp);
    $('admLvl').value = li.lvl; $('admUlt').checked = !!p.adminUltra; $('admGod').checked = !!p.adminGod;
    $('admCoin').value = p.coins; $('admKey').value = p.skinKeys | 0; $('admRp').value = p.stats.rp | 0;
    { const L = []; Progress.RK_TIERS.forEach((t, ti) => { if (ti < Progress.RK_TIERS.length - 1) ['I', 'II', 'III'].forEach((d, di) => L.push([(ti * 3 + di) * 100, t[0] + ' ' + d])); else L.push([ti * 300, t[0]]); }); opt($('admRank'), L, Progress.ranked().key * 100); }
    $('admSt').textContent = 'Münzen: ' + p.coins.toLocaleString('de-DE') + ' · Level ' + li.lvl + ' · Rang ' + Progress.ranked().full;
    show('admin', true);
  }
  function admDone(msg) { Profile.save(); updateWallet(); $('admSt').textContent = msg; Audio.play('select'); if (!$('shop').hidden) renderShop(); }
  const admNum = id => Math.max(0, Math.min(1e9, Math.round(+String($(id).value).replace(/[^0-9]/g, '')) || 0));
  $('admCm10').onclick = () => { Profile.p.coins = Math.max(0, Profile.p.coins - 10000); admDone('-10.000 Münzen'); };
  $('admCm100').onclick = () => { Profile.p.coins = Math.max(0, Profile.p.coins - 100000); admDone('-100.000 Münzen'); };
  $('admCoinSet').onclick = () => { Profile.p.coins = admNum('admCoin'); admDone('Münzen sind jetzt ' + Profile.p.coins.toLocaleString('de-DE')); };
  $('admKeySet').onclick = () => { Profile.p.skinKeys = Math.min(999, admNum('admKey')); admDone('Schlüssel sind jetzt ' + Profile.p.skinKeys); };
  $('admRpSet').onclick = () => { Profile.p.stats.rp = admNum('admRp'); admDone('Rangpunkte sind jetzt ' + Profile.p.stats.rp.toLocaleString('de-DE')); };
  $('admLock').onclick = () => { const p = Profile.p; p.allChars = false; p.chars = p.chars.slice(0, 1); fixSlots(); admDone('Kämpfer wieder gesperrt (bis auf deinen ersten)'); };
  $('admItemsOff').onclick = () => { const p = Profile.p; p.owned = p.owned.filter(id => { const it = Profile.item(id); return it && it.src === 'free'; }); Object.keys(p.eq).forEach(k => { if (p.eq[k] && !p.owned.includes(p.eq[k])) p.eq[k] = ''; }); admDone('Gekaufte Sachen wieder weggenommen'); };
  $('admGod').onchange = () => { Profile.p.adminGod = $('admGod').checked; admDone($('admGod').checked ? 'Im Training bist du jetzt unverwundbar' : 'Training wieder normal'); };
  $('admC10').onclick = () => { Profile.p.coins += 10000; admDone('+10.000 Münzen'); };
  $('admC100').onclick = () => { Profile.p.coins += 100000; admDone('+100.000 Münzen'); };
  $('admChars').onclick = () => { Profile.p.allChars = true; admDone('Alle Kämpfer freigeschaltet'); };
  $('admItems').onclick = () => { const p = Profile.p; Profile.ITEMS.forEach(i => { if (!p.owned.includes(i.id)) p.owned.push(i.id); }); if (!p.premium) { p.premium = true; Profile.claimPass(); } admDone('Alle Kräfte, Emotes, Hüte, Spuren und der Premium-Pass freigeschaltet'); };
  $('admLvlSet').onclick = () => {
    const p = Profile.p, L = Math.max(1, Math.min(200, +$('admLvl').value | 0)); let xp = 0; for (let k = 1; k < L; k++) xp += Progress.levelInfo(0).need + 100 * (k - 1);
    p.xp = xp; p.lvlGot = L; Profile.claimPass(); admDone('Level ist jetzt ' + L);
  };
  $('admRankSet').onclick = () => { Progress.ranked(); Profile.p.rk.rp = +$('admRank').value; Profile.p.rk.best = Math.max(Profile.p.rk.best | 0, Profile.p.rk.rp); admDone('Ranked-Rang ist jetzt ' + Progress.ranked().full); };
  $('admMiss').onclick = () => { const p = Profile.p, m = Progress.missions(); m.daily.forEach(k => { p.miss.dp[k.stat] = Math.max(p.miss.dp[k.stat] | 0, k.goal); }); m.weekly.forEach(k => { p.miss.wp[k.stat] = Math.max(p.miss.wp[k.stat] | 0, k.goal); }); admDone('Alle Aufgaben fertig – jetzt unter „Aufgaben“ abholen'); };
  $('admUlt').onchange = () => { Profile.p.adminUltra = $('admUlt').checked; admDone($('admUlt').checked ? 'Ultra ist im Kampf immer sofort bereit' : 'Ultra wieder normal'); };
  
  $('admClose').onclick = () => { show('admin', false); Audio.play('back'); };
  $('btnAdminOpen').onclick = openAdmin;
  $('codeIn').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') useCode(); });
  function renderShop() {
    const t = Profile.shopToday();
    const fill = (box, list, size) => { $(box).textContent = ''; list.forEach(it => $(box).appendChild(itemCard(it, size, d => d.appendChild(buyBtn(it))))); };
    fill('shopFeat', t.featured, 180); fill('shopDaily', t.daily, 140);
    fill('shopPow', Profile.ITEMS.filter(i => i.kind === powKind && i.src === 'shop').sort((a, b) => a.pow - b.pow || Profile.price(a) - Profile.price(b)), 140);
    fill('shopEmo', Profile.ITEMS.filter(i => i.kind === 'emote' && i.src === 'shop').sort((a, b) => Profile.price(a) - Profile.price(b)), 140);
    shopDay = t.day; shopClock();
  }
  // Countdown bis 0 Uhr läuft jede Sekunde; um Mitternacht wechselt das Angebot von selbst (auch wenn der Shop offen ist)
  const hms = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), z = n => String(n).padStart(2, '0'), d = Math.floor(s / 86400); return (d ? d + (d === 1 ? ' Tag ' : ' Tagen ') : '') + z(Math.floor(s / 3600) % 24) + ':' + z(Math.floor(s / 60) % 60) + ':' + z(s % 60); };
  function missClock() { // Aufgaben: täglich 0 Uhr, wöchentlich Montag 0 Uhr
    $('missDayT').textContent = 'Neue Aufgaben in ' + hms(Profile.msToMidnight()); $('missWeekT').textContent = 'Neue Aufgaben in ' + hms(Progress.msToWeek());
  }
  let shopDay = Profile.dayNum();
  function shopClock() {
    $('shopTimer').textContent = 'vom ' + new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + ' · neu in ' + hms(Profile.msToMidnight());
  }
  setInterval(() => {
    const neu = Profile.dayNum() !== shopDay;
    if (isOpen('shop')) { if (neu) { renderShop(); toast('Es ist 0 Uhr: Im Shop gibt es neue Angebote!'); Audio.play('hype'); } else shopClock(); }
    else if (isOpen('missions')) { if (neu) { shopDay = Profile.dayNum(); renderMissions(); toast('Es ist 0 Uhr: Du hast neue Aufgaben!'); Audio.play('hype'); } else missClock(); }
    else if (neu) { shopDay = Profile.dayNum(); if (scene === 'title' || scene === 'select') toast('Neuer Tag: neue Angebote im Shop und neue Aufgaben!'); updateWallet(); }
  }, 1000);
  $('btnShop').onclick = openShop;
  $('btnShopBack').onclick = () => { Audio.play('back'); goTitle(); };

  // ---------- Inventar (Spind) mit Kampf-Ausrüstung ----------
  let lockKind = 'atk', lockFromBattle = false;
  tabs('lockTabs', 'kind', k => { lockKind = k; renderLocker(); });
  function openLocker(fromBattle) { lockFromBattle = !!fromBattle && scene === 'battle'; goPage('locker'); renderLocker(); }
  function closeLocker() {
    Audio.play('back');
    if (lockFromBattle && scene === 'battle') { lockFromBattle = false; applyOwnerGear(); only('pause'); $('btnResume').focus(); return; }
    lockFromBattle = false; goTitle();
  }
  // Neue Ausrüstung sofort im laufenden Kampf übernehmen
  function applyOwnerGear() {
    const p = Profile.p;
    G.fighters.forEach(f => { if (f.owner) { f.setGear(Profile.gear(p.admin && f.def.gearAdmin || f.def.gear || p.eq)); f.hat = p.eq.hat ? Profile.hatFn(p.eq.hat) : null; f.trail = p.eq.trail || ''; } });
  }
  const secs = n => 'Abklingzeit ' + (Math.round(n / 6) / 10).toString().replace('.', ',') + ' s';
  const DEFAULT_GEAR = { atk: ['Standard-Angriff', 'Keine Pause'], spec: ['Eigene der Figur', 'Abklingzeit ca. 3 s'], spec2: ['Schneeball', secs(Engine.specCD('snow'))], shield: ['Standard-Schild', secs(60)], ultra: ['Hype-Welle', secs(Engine.ULTRAS.wave.cd)] };
  function syncLockTabs() { $('lockTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.kind === lockKind)); }
  function renderLoadout() {
    const p = Profile.p, box = $('loadout'); box.textContent = '';
    Profile.SLOTS.forEach(([slot, , label]) => {
      const it = Profile.item(p.eq[slot]), b = document.createElement('button'); if (lockKind === slot) b.className = 'on';
      const sm = document.createElement('small'); sm.textContent = label;
      const nm = document.createElement('b'); nm.textContent = it ? it.name : DEFAULT_GEAR[slot][0];
      const cd = document.createElement('i'); cd.textContent = it ? (slot === 'atk' ? 'Keine Pause · ' + '★'.repeat(it.pow) : Profile.cdText(it)) : DEFAULT_GEAR[slot][1];
      b.append(sm, nm, cd);
      b.onclick = () => { lockKind = slot; syncLockTabs(); Audio.play('menu'); renderLocker(); };
      box.appendChild(b);
    });
  }
  function renderLocker() {
    syncLockTabs(); renderLoadout();
    const p = Profile.p, box = $('lockItems'); box.textContent = '';
    const kind = Profile.slotKind(lockKind), power = Profile.POWER_KINDS.includes(kind);
    const c = $('lockCv'), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = false;
    Skins.drawFigure(x, previewSkin(), { rarm: 0.25, larm: -0.25, head: 0.05, hat: p.eq.hat ? Profile.hatFn(p.eq.hat) : null }, 100, 220, 1, 5);
    $('lockName').textContent = myName(); $('lockTitle').textContent = (Profile.item(p.eq.title) || {}).name || '';
    $('emoSlots').hidden = lockKind !== 'emote';
    if (lockKind === 'emote') { renderEmoLocker(box); return; }
    if (lockKind !== 'title') {
      const none = document.createElement('div'); none.className = 'item' + (!p.eq[lockKind] ? ' eq' : ''); none.style.setProperty('--rc', '#6a5a9a');
      const t = document.createElement('div'); t.className = 'ttl'; t.textContent = power ? 'Standard: ' + DEFAULT_GEAR[lockKind][0] : 'Nichts'; const b = document.createElement('button'); b.textContent = !p.eq[lockKind] ? 'Ausgerüstet' : 'Ausrüsten';
      b.onclick = () => { Profile.equip(lockKind, ''); Audio.play('menu'); renderLocker(); }; none.append(t, b); box.appendChild(none);
    }
    const mine = Profile.ITEMS.filter(it => it.kind === kind && Profile.owns(it.id));
    const other = lockKind === 'spec' ? 'spec2' : lockKind === 'spec2' ? 'spec' : '';
    mine.forEach(it => box.appendChild(itemCard(it, 140, d => {
      const on = p.eq[lockKind] === it.id; if (on) d.classList.add('eq');
      const b = document.createElement('button'); b.textContent = on ? 'Ausgerüstet' : other && p.eq[other] === it.id ? 'Tauschen (liegt auf ' + (other === 'spec' ? 'Spezial 1' : 'Spezial 2') + ')' : 'Ausrüsten';
      b.onclick = () => { Profile.equip(lockKind, it.id); Audio.play('select'); renderLocker(); };
      d.appendChild(b);
    })));
    if (!mine.length && lockKind !== 'title') { const n = document.createElement('p'); n.className = 'note'; n.textContent = 'Noch nichts hier – schau in den Shop oder spiel den Battle Pass.'; box.appendChild(n); }
  }
  // Emotes: 4 Plätze, Platz anklicken und dann ein Emote wählen
  let emoSel = 'em1';
  function renderEmoLocker(box) {
    const p = Profile.p, bar = $('emoSlots'); bar.textContent = '';
    Profile.EMO_SLOTS.forEach((sl, i) => {
      const it = Profile.item(p.eq[sl]), b = document.createElement('button'); if (sl === emoSel) b.className = 'on';
      const sm = document.createElement('small'); sm.textContent = 'Emote ' + (i + 1) + ' · Taste ' + Profile.keyName((p.keys.kb1['e' + (i + 1)] || [])[0]);
      const nm = document.createElement('b'); nm.textContent = it ? it.ico + ' ' + it.name : 'leer';
      b.append(sm, nm); b.onclick = () => { emoSel = sl; Audio.play('menu'); renderLocker(); }; bar.appendChild(b);
    });
    Profile.ITEMS.filter(it => it.kind === 'emote' && Profile.owns(it.id)).forEach(it => box.appendChild(itemCard(it, 140, d => {
      const on = p.eq[emoSel] === it.id, where = Profile.EMO_SLOTS.find(s => p.eq[s] === it.id); if (on) d.classList.add('eq');
      const b = document.createElement('button'); b.textContent = on ? 'Liegt hier' : where ? 'Hierher tauschen' : 'Auf Emote ' + emoSel.slice(2) + ' legen';
      b.onclick = () => { if (where && where !== emoSel) p.eq[where] = p.eq[emoSel] || ''; Profile.equip(emoSel, it.id); Audio.play('select'); renderLocker(); };
      d.appendChild(b);
    })));
    const n = document.createElement('p'); n.className = 'note'; n.textContent = 'Mehr Emotes gibt es im Shop und als Level-Belohnung (Level 5, 10, 15 und 20).'; box.appendChild(n);
  }
  $('btnLocker').onclick = openLocker;
  $('btnLockBack').onclick = closeLocker;
  $('btnPauseInv').onclick = () => openLocker(true);

  // ---------- Battle Pass ----------
  function openPass() { goPage('pass'); renderPass(); }
  function rewardBox(r, prem, got, lock) {
    const d = document.createElement('div'); d.className = 'rw' + (prem ? ' prem' : '') + (got ? ' got' : '') + (lock ? ' lock' : '');
    if (!r) { d.textContent = '—'; return d; }
    if (r.c) { const ic = document.createElement('i'); ic.className = 'coin'; const c = document.createElement('span'); c.className = 'c'; c.textContent = r.c; d.append(ic, c, document.createTextNode('Münzen')); }
    else {
      const it = Profile.item(r.i);
      if (it.kind === 'title') { const t = document.createElement('b'); t.style.color = Profile.RARITY[it.r][1]; t.textContent = '„' + it.name + '“'; d.appendChild(t); }
      else d.appendChild(itemCanvas(it, 72));
      const n = document.createElement('span'); n.textContent = it.name; d.appendChild(n);
    }
    if (prem) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = 'PREMIUM'; d.appendChild(t); }
    return d;
  }
  function renderPass() {
    const p = Profile.p, t = Profile.tier(), into = p.xp - t * Profile.PASS_XP, maxed = t >= Profile.PASS_TIERS;
    $('passSeason').textContent = Profile.SEASON + (p.premium ? ' · Premium' : ' · Gratis-Pass');
    $('passTier').textContent = 'Stufe ' + t;
    $('passFill').style.width = (maxed ? 100 : Math.round(into / Profile.PASS_XP * 100)) + '%';
    $('passXp').textContent = maxed ? 'Alles freigeschaltet!' : into + ' / ' + Profile.PASS_XP + ' XP';
    const bp = $('btnPremium'); bp.hidden = p.premium; bp.textContent = 'Premium freischalten (' + Profile.PASS_PRICE.toLocaleString('de-DE') + ' Münzen)';
    $('passStatus').textContent = p.premium ? 'Premium aktiv – du bekommst beide Reihen.' : '';
    const box = $('passTiers'); box.textContent = '';
    Profile.PASS.forEach(T => {
      const got = t >= T.t, col = document.createElement('div'); col.className = 'tier' + (got ? ' got' : '');
      const b = document.createElement('b'); b.textContent = T.t; col.appendChild(b);
      col.appendChild(rewardBox(T.free, false, got && T.free, false));
      col.appendChild(rewardBox(T.prem, true, got && p.premium, !p.premium));
      box.appendChild(col);
    });
    const cur = box.children[Math.max(0, t - 1)]; if (cur && cur.scrollIntoView) setTimeout(() => { box.scrollLeft = Math.max(0, cur.offsetLeft - box.clientWidth / 2); }, 0);
  }
  let premArm = 0;
  $('btnPremium').onclick = () => {
    if (Date.now() - premArm > 4000) { premArm = Date.now(); $('passStatus').textContent = 'Premium für ' + Profile.PASS_PRICE + ' Münzen freischalten? Zum Bestätigen nochmal klicken.'; return; }
    premArm = 0; const r = Profile.buyPremium();
    if (typeof r === 'string' && r) { $('passStatus').textContent = r + ' Du hast ' + Profile.p.coins + ' – spiel noch ein paar Runden.'; Audio.play('back'); return; }
    Audio.play('hype'); updateWallet(); renderPass();
    if (Array.isArray(r) && r.length) toast('Freigeschaltet: ' + r.join(', '));
  };
  // Seitenleiste im Shop / Battle Pass und Tabs Ranglisten / Erfolge
  document.querySelectorAll('.sidenav button, .bigtabs button').forEach(b => b.addEventListener('click', () => {
    const go = b.dataset.go, cur = PAGES.find(isOpen);
    if (go !== cur) ({ shop: openShop, pass: openPass, ranks: openRanks, achv: openAch })[go]();
    if (b.dataset.to) setTimeout(() => $(b.dataset.to).scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    else document.getElementById(go).scrollTop = 0;
  }));
  $('btnPassBack').onclick = () => { Audio.play('back'); goTitle(); };

  // ---------- Ranglisten ----------
  // Jeder angemeldete Spieler steht hier (Tabelle in der Cloud). Bots und Gäste kommen nicht hinein.
  let rankScope = 'world';
  tabs('rankTabs', 'scope', s => { rankScope = s; loadRanks(); });
  const LANDS = { de: 'Deutschland', en: 'English', fr: 'Français', es: 'Español', it: 'Italiano', pl: 'Polski', tr: 'Türkçe', nl: 'Nederlands', pt: 'Português', ru: 'Русский', uk: 'Українська', ar: 'العربية', ja: '日本語' };
  const landName = () => { const l = Acc ? Acc.lang() : 'de'; if (LANDS[l]) return LANDS[l]; try { return new Intl.DisplayNames([l], { type: 'language' }).of(l); } catch (e) { return l.toUpperCase(); } };
  function openRanks() { goPage('ranks'); $('rankLand').textContent = landName(); loadRanks(); }
  let rankLoad = 0;
  async function loadRanks() {
    renderRkPanel(); renderClub();
    const body = $('rankBody'), info = $('rankInfo'), me = $('rankMe'), p = Profile.p, n = ++rankLoad; body.textContent = ''; me.textContent = '';
    const mine = document.createElement('span'), b = document.createElement('b'); b.textContent = p.stats.rp; mine.append('Deine Ranglistenpunkte: ', b); me.appendChild(mine);
    if (!Acc) { info.textContent = 'Die Rangliste ist hier nicht verfügbar.'; return; }
    const wo = rankScope === 'eu' ? 'in Europa' : rankScope === 'land' ? '(' + landName() + ')' : 'weltweit';
    info.textContent = 'Lade …';
    try {
      const r = await Acc.topList(rankScope); if (n !== rankLoad || $('ranks').hidden) return;
      info.textContent = (r.list.length ? 'Die besten ' + (r.list.length < 100 ? '' : '100 ') + 'Spieler ' + wo + '. ' : 'Noch niemand in dieser Rangliste. ') + 'Nur angemeldete Spieler stehen hier, keine Bots. Punkte gibt es für Siege und KOs – gegen stärkere Gegner mehr.' + (Acc.user ? '' : ' Du spielst als Gast: Melde dich in den Einstellungen an, dann stehst du auch hier.');
      r.list.forEach((e, i) => {
        const tr = document.createElement('tr'); if (r.id && e.user_id === r.id) tr.className = 'me';
        const name = document.createElement('td'), rk = Progress.rankOf(Number(e.rank_points) || 0), s = document.createElement('span'); name.textContent = String(e.display_name);
        s.className = 'rankb'; s.style.color = rk.col; s.textContent = rk.name; name.appendChild(s);
        [(i + 1) + '.', null, e.level, Number(e.rank_points).toLocaleString('de-DE'), e.wins].forEach(v => { if (v === null) { tr.appendChild(name); return; } const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
        body.appendChild(tr);
      });
      if (r.me) { const s = document.createElement('span'), bb = document.createElement('b'); bb.textContent = r.me + '.'; s.append('Dein Platz ' + wo + ': ', bb); me.appendChild(s); }
    } catch (e) { if (n === rankLoad) info.textContent = 'Rangliste gerade nicht erreichbar. ' + ((e && e.message) || ''); }
  }
  $('btnRanks').onclick = openRanks;
  $('btnRankReload').onclick = loadRanks;
  $('btnRankBack').onclick = () => { Audio.play('back'); goTitle(); };

  // ---------- Freunde ----------
  function syncFbox() {
    const el = $('fbox'); if (!el) return;
    el.hidden = !(Friends && Friends.supported && (isOpen('title') || isOpen('select')) && !['join', 'invite', 'custom', 'help', 'daily', 'tut', 'pick'].some(isOpen));
  }
  function mkBtn(row, txt, fn, cls) { const b = document.createElement('button'); b.textContent = txt; if (cls) b.className = cls; b.onclick = fn; row.appendChild(b); return b; }
  // Oben links: Freunde-Knopf, Anfragen (annehmen/ablehnen) und Party-Einladungen
  function renderFbox() {
    if (!Friends) return;
    const p = Profile.p, on = Friends.list().filter(f => f.on).length, c = $('fbCount');
    c.textContent = Friends.started ? '· ' + on + ' online' : '';
    if (p.reqIn.length) { const s = document.createElement('span'); s.className = 'rq'; s.textContent = p.reqIn.length; c.appendChild(s); }
    const box = $('fbNotes'); box.textContent = '';
    const card = (text, fill) => { const d = document.createElement('div'); d.className = 'fnote'; const t = document.createElement('span'); t.textContent = text; const row = document.createElement('div'); row.className = 'row'; fill(row); d.append(t, row); box.appendChild(d); };
    p.reqIn.slice(0, 3).forEach(r => card(r.n + ' möchte dein Freund sein.', row => {
      mkBtn(row, 'Annehmen', () => { Friends.accept(r.id, r.n); Audio.play('select'); toast('Du bist jetzt mit ' + r.n + ' befreundet.'); }, 'primary');
      mkBtn(row, 'Ablehnen', () => { Friends.decline(r.id); Audio.play('back'); });
    }));
    Friends.notes.filter(x => x.type !== 'req' && x.type !== 'gift').slice(-3).forEach(x => {
      if (x.type === 'club') card(x.n + ' lädt dich in den Club [' + x.ct + '] ' + x.cn + ' ein!', row => { mkBtn(row, 'Beitreten', async () => { const err = await Friends.clubJoin(x); toast(err || 'Du bist jetzt im Club ' + x.cn + '!'); updateWallet(); }, 'primary'); mkBtn(row, 'Nein', () => Friends.dismiss(x)); });
      else if (x.type === 'inv') card(x.n + ' lädt dich in die Party ein!', row => { mkBtn(row, 'Beitreten', () => { Friends.dismiss(x); joinByCode(x.code); }, 'primary'); mkBtn(row, 'Nein', () => Friends.dismiss(x)); });
      else card(x.text, row => mkBtn(row, 'OK', () => Friends.dismiss(x)));
    });
    const prim = box.querySelectorAll('button.primary'); prim.forEach(b => { b.style.fontSize = '12px'; b.style.padding = '8px 12px'; });
  }
  function joinByCode(code) {
    if (scene === 'battle' || scene === 'remote') return;
    if (party) endParty();
    Audio.init(); openJoin(); $('partyCodeIn').value = Net.cleanCode(code); $('btnPartyJoin').click();
  }
  async function inviteFriend(f) {
    if (!party) { if (scene !== 'select') goSelect(); await createParty(); }
    if (!party) return;
    if (await Friends.invite(f.id, party.code)) { toast('Einladung an ' + f.n + ' geschickt.'); Audio.play('select'); }
  }
  function renderPartyFriends() {
    const box = $('partyFriends'); if (!box) return; box.textContent = '';
    if (!Friends || !Friends.supported) return;
    if (!Friends.started) { mkBtn(box, 'Freunde online anzeigen', () => Friends.start()); return; }
    const on = Friends.list().filter(f => f.on);
    const lab = document.createElement('span'); lab.className = 'note'; lab.textContent = on.length ? 'Freunde online:' : (Profile.p.friends.length ? 'Gerade ist kein Freund online.' : 'Noch keine Freunde – füge welche unter „Freunde“ hinzu.'); box.appendChild(lab);
    on.forEach(f => mkBtn(box, 'Einladen: ' + f.n, () => inviteFriend(f)));
  }
  function openFriends() {
    goPage('friends'); $('frMsg').textContent = '';
    if (Friends && Friends.supported) Friends.start();
    renderFriends(); setTimeout(() => $('frName').focus(), 50);
  }
  function frRow(box, name, sub, dot, acts) {
    const d = document.createElement('div'); d.className = 'fr';
    if (dot !== null) { const o = document.createElement('i'); o.className = 'odot' + (dot ? ' on' : ''); d.appendChild(o); }
    const b = document.createElement('b'); b.textContent = name; const s = document.createElement('small'); s.textContent = sub;
    d.append(b, s); acts.forEach(([t, fn, cls]) => mkBtn(d, t, fn, cls)); box.appendChild(d);
  }
  // Geschenk-Dialog
  const giftQ = [];
  let giftTo = null;
  function openGift(f) {
    giftTo = f; $('giftH').textContent = 'Geschenk für ' + f.n; $('giftMsg').textContent = 'Du bezahlst mit deinen Münzen. Höchstens ' + Friends.GIFT_DAY + ' Geschenke am Tag.';
    const box = $('giftItems'); box.textContent = '';
    Profile.ITEMS.filter(it => it.src === 'shop').forEach(it => {
      const card = itemCard(it, 110), b = document.createElement('button'), pr = Profile.price(it);
      const ic = document.createElement('i'); ic.className = 'coin'; b.append(ic, ' ' + pr.toLocaleString('de-DE'));
      b.onclick = async () => {
        if (b.dataset.arm !== '1') { box.querySelectorAll('button').forEach(x => { if (x !== b && x.dataset.arm === '1') { x.dataset.arm = ''; x.textContent = ''; const i2 = document.createElement('i'); i2.className = 'coin'; x.append(i2, ' ' + x.dataset.pr); } }); b.dataset.arm = '1'; b.dataset.pr = pr.toLocaleString('de-DE'); b.textContent = 'Schenken? (' + pr + ')'; return; }
        b.disabled = true; const err = await Friends.gift(giftTo.id, it.id); b.disabled = false;
        if (err) { $('giftMsg').textContent = err; Audio.play('back'); return; }
        updateWallet(); show('gift', false); toast(it.name + ' ist unterwegs zu ' + giftTo.n + '! Kommt an, sobald ' + giftTo.n + ' online ist.'); Audio.play('hype');
      };
      card.appendChild(b); box.appendChild(card);
    });
    show('gift', true); Audio.play('select');
  }
  // Aus dem Shop: Gegenstand steht fest, Freund auswählen
  function openGiftItem(it) {
    const pr = Profile.price(it), box = $('giftItems'), fr = Friends && Friends.supported ? Friends.list() : [];
    $('giftH').textContent = it.name + ' verschenken'; box.textContent = '';
    $('giftMsg').textContent = !fr.length ? 'Du hast noch keine Freunde im Spiel. Füge erst einen Freund hinzu, dann kannst du ihm das schenken.'
      : 'Wem willst du das schenken? Es kostet ' + pr.toLocaleString('de-DE') + ' Münzen, dein eigenes behältst du. Höchstens ' + Friends.GIFT_DAY + ' Geschenke am Tag.';
    const card = itemCard(it, 110), rows = document.createElement('div'); rows.className = 'giftfr'; box.append(card, rows);
    if (!fr.length) { const b = document.createElement('button'); b.textContent = 'Freund hinzufügen'; b.onclick = () => { show('gift', false); $('btnFriends').click(); }; rows.appendChild(b); }
    const label = (b, f) => { b.dataset.arm = ''; b.textContent = '🎁 ' + f.n + (f.on ? ' · online' : ''); };
    const all = fr.map(f => {
      const b = document.createElement('button'); label(b, f);
      b.onclick = async () => {
        if (b.dataset.arm !== '1') { all.forEach(x => label(x[0], x[1])); b.dataset.arm = '1'; b.textContent = 'An ' + f.n + ' schenken? (' + pr.toLocaleString('de-DE') + ')'; Audio.play('select'); return; }
        all.forEach(x => { x[0].disabled = true; }); const err = await Friends.gift(f.id, it.id); all.forEach(x => { x[0].disabled = false; label(x[0], x[1]); });
        if (err) { $('giftMsg').textContent = err; Audio.play('back'); return; }
        updateWallet(); show('gift', false); toast(it.name + ' ist unterwegs zu ' + f.n + '! Kommt an, sobald ' + f.n + ' online ist.'); Audio.play('hype');
      };
      rows.appendChild(b); return [b, f];
    });
    show('gift', true); Audio.play('select');
  }
  $('btnGiftX').onclick = () => { show('gift', false); Audio.play('back'); };
  function renderFriends() {
    if (!Friends || $('friends').hidden) return;
    const p = Profile.p; $('frMe').textContent = myName();
    const st = $('frStatus'); st.textContent = !Friends.supported ? 'Geht in diesem Browser nicht' : Friends.connected ? 'Verbunden' : 'Verbinde …'; st.classList.toggle('ok', Friends.connected);
    const rq = $('frReq'); rq.textContent = '';
    p.reqIn.forEach(r => frRow(rq, r.n, 'möchte dein Freund sein', null, [['Annehmen', () => { Friends.accept(r.id, r.n); Audio.play('select'); }, 'primary'], ['Ablehnen', () => { Friends.decline(r.id); Audio.play('back'); }]]));
    p.reqOut.forEach(r => frRow(rq, r.n, 'Anfrage gesendet – wartet auf Antwort', null, [['Zurückziehen', () => Friends.cancel(r.id)]]));
    if (!p.reqIn.length && !p.reqOut.length) { const n = document.createElement('p'); n.className = 'note left'; n.textContent = 'Keine offenen Anfragen.'; rq.appendChild(n); }
    rq.querySelectorAll('button.primary').forEach(b => { b.style.fontSize = '12px'; b.style.padding = '8px 12px'; });
    const fl = $('frList'), all = Friends.list(); fl.textContent = '';
    all.forEach(f => frRow(fl, f.n, f.on ? 'online' : 'offline', f.on, [
      ...(f.on ? [['In Party einladen', () => inviteFriend(f)]] : []),
      ['🎁 Schenken', () => openGift(f)],
      ['Entfernen', e => { const b = e.target; if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = 'Wirklich?'; setTimeout(() => { if (b.isConnected) { b.dataset.arm = ''; b.textContent = 'Entfernen'; } }, 3000); return; } Friends.remove(f.id); }]
    ]));
    if (!all.length) { const n = document.createElement('p'); n.className = 'note left'; n.textContent = 'Noch keine Freunde. Gib oben den Spielernamen eines Freundes ein.'; fl.appendChild(n); }
    $('frCount').textContent = all.length ? '(' + all.filter(f => f.on).length + ' von ' + all.length + ' online)' : '';
  }
  if (Friends) {
    Friends.onchange(() => { renderFbox(); renderFriends(); renderClub(); if (scene === 'select' && party) renderPartyFriends(); });
    Friends.onnote = x => {
      if (x.type === 'gift') { const it = Profile.item(x.item); updateWallet(); if (it) { if (scene === 'battle' || scene === 'remote') giftQ.push(x); else showReveal(it, 'Geschenk!', 'von ' + x.n + (x.extra ? ' · ' + x.extra : '')); } return; }
      if (scene !== 'battle' && scene !== 'remote') Audio.play(x.type === 'inv' ? 'hype' : 'menu');
    };
    setInterval(() => { if (giftQ.length && scene !== 'battle' && scene !== 'remote' && !isOpen('reveal')) { const x = giftQ.shift(), it = Profile.item(x.item); showReveal(it, 'Geschenk!', 'von ' + x.n + (x.extra ? ' · ' + x.extra : '')); } }, 1500);
    const addFr = async () => {
      const b = $('btnFrAdd'); if (b.disabled) return; b.disabled = true; $('frMsg').textContent = 'Suche …';
      try { $('frMsg').textContent = await Friends.add($('frName').value); $('frName').value = ''; } finally { b.disabled = false; }
      renderFriends();
    };
    $('btnFrAdd').onclick = addFr;
    $('frName').addEventListener('keydown', e => { if (e.key === 'Enter') addFr(); });
    if (Profile.p.friendsOn && Friends.supported) Friends.start();
  }
  $('btnFriends').onclick = openFriends; $('btnFriendsM').onclick = openFriends;
  $('btnFrBack').onclick = () => { Audio.play('back'); goTitle(); };

  // ---------- Emotes ----------
  const emoItem = (eq, i) => { const it = Profile.item((eq || {})['em' + (i + 1)]); return it && it.kind === 'emote' ? it : null; };
  function doEmote(f, i, eq) {
    const it = emoItem(eq, i); if (!it || !f || !f.alive()) return;
    if (f.emote && G.frame - f.emote.t < 45 && G.frame >= f.emote.t) return; // nicht spammen
    f.emote = { ico: it.ico, txt: it.name, t: G.frame }; Audio.play('chat');
  }
  // Leiste mit den 4 eigenen Emotes (Party-Lobby, Touch)
  function renderEmoBar(id, fn) {
    const box = $(id); if (!box) return; box.textContent = '';
    for (let i = 0; i < 4; i++) {
      const it = emoItem(Profile.p.eq, i); if (!it) continue;
      const b = document.createElement('button'); b.title = it.name; b.setAttribute('aria-label', 'Emote ' + it.name);
      const ic = document.createElement('span'); ic.className = 'ei'; ic.textContent = it.ico; b.append(ic, it.name);
      b.onclick = e => { e.stopPropagation(); fn(i, it); }; box.appendChild(b);
    }
  }
  // Emote in der Lobby: kurz im Feed anzeigen, der Host schickt es an alle Freunde weiter
  function lobbyEmote(name, it, relay) {
    const feed = $(scene === 'remote' ? 'joinEmoFeed' : 'partyEmoFeed'); if (!feed) return;
    const d = document.createElement('div'); d.className = 'emoline';
    const b = document.createElement('b'); b.textContent = name + ': '; const ic = document.createElement('span'); ic.className = 'ei'; ic.textContent = it.ico;
    d.append(b, ic, ' ' + it.name); feed.appendChild(d); while (feed.children.length > 4) feed.removeChild(feed.firstChild);
    setTimeout(() => d.remove(), 7000); Audio.play('chat');
    if (relay) broadcast({ t: 'lemo', n: name, ico: it.ico, txt: it.name });
  }
  function renderPartyEmo() { renderEmoBar('partyEmo', (i, it) => lobbyEmote(myName(), it, true)); }
  // Touch: Emote-Knopf öffnet die Auswahl
  $('tEmo').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const pk = $('tEmoPick'); pk.hidden = !pk.hidden; if (!pk.hidden) renderEmoBar('tEmoPick', i => { pk.hidden = true; if (scene === 'remote') { if (guest && guest.link.open) guest.link.send({ t: 'emo', i }); } else { const f = G.fighters.find(x => x.ctrl === 'touch'); if (f && !paused) doEmote(f, i, Profile.p.eq); } }); });

  // ---------- Training ----------
  function trainHit(d) {
    if (!d.t || !d.t.dummy) return;
    const dmg = +d.dmg || 0;
    if (train.n && (train.pre === 'hitstun' || G.frame - train.lastF <= 2)) { train.n++; train.dmg += dmg; } else { train.n = 1; train.dmg = dmg; }
    train.lastF = G.frame; train.best = Math.max(train.best, train.n);
    FX.text(d.t.x + (Math.random() - 0.5) * 30, d.t.y - 140, (Math.round(dmg * 10) / 10).toString().replace('.', ',') + '%', '#ffe14a', 18, 45);
    if (train.n >= 2) notify(Progress.trainCombo(train.n));
  }
  function drawTraining() {
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const fs = Math.max(11, Math.min(16, W / 70));
    ctx.font = fs + 'px "Press Start 2P","SF Pixel",monospace'; ctx.lineWidth = 5; ctx.strokeStyle = '#1a0b2e';
    ctx.strokeText('TRAINING', W / 2, 34); ctx.fillStyle = '#5df08a'; ctx.fillText('TRAINING', W / 2, 34);
    ctx.font = '600 13px "Chakra Petch","SF Body",sans-serif'; ctx.fillStyle = '#fff6e8';
    ctx.strokeText('Der Dummy wehrt sich nicht · Bester Combo: ' + train.best + ' · Pause: Esc', W / 2, 56); ctx.fillText('Der Dummy wehrt sich nicht · Bester Combo: ' + train.best + ' · Pause: Esc', W / 2, 56);
    if (train.n >= 1 && G.frame - train.lastF < 60) {
      const big = Math.min(46, 24 + train.n * 2);
      ctx.textAlign = 'left'; ctx.font = big + 'px "Press Start 2P","SF Pixel",monospace';
      const x = 24, y = H * 0.34, t = train.n + (train.n === 1 ? ' HIT' : ' HITS');
      ctx.lineWidth = 7; ctx.strokeText(t, x, y); ctx.fillStyle = train.n >= 10 ? '#ffe14a' : train.n >= 5 ? '#ff5fb4' : '#ffffff'; ctx.fillText(t, x, y);
      ctx.font = '16px "Press Start 2P","SF Pixel",monospace'; const t2 = (Math.round(train.dmg * 10) / 10).toString().replace('.', ',') + '% Schaden';
      ctx.lineWidth = 5; ctx.strokeText(t2, x, y + 30); ctx.fillStyle = '#ffe6a0'; ctx.fillText(t2, x, y + 30);
    }
    ctx.restore();
  }
  $('btnTrain').onclick = startTraining;
  $('btnTrainReset').onclick = () => { G.fighters.forEach(f => { if (f.dummy) f.damage = 0; if (f.owner) { f.cd.ul = 0; f.cd.s1 = f.cd.s2 = f.cd.sh = 0; } }); toast('Dummy hat wieder 0 % – Ultra ist aufgeladen.'); Audio.play('select'); };

  // ---------- Tagesbonus ----------
  function renderCal(box) {
    const L = Progress.loginInfo(); box.textContent = '';
    L.days.forEach((r, i) => {
      const d = document.createElement('div'); d.className = 'calday' + (i < L.done ? ' got' : '') + (i === L.next ? ' now' : '') + (r.pow ? ' big' : '');
      const t = document.createElement('small'); t.textContent = 'Tag ' + (i + 1);
      const c = document.createElement('b'); const ic = document.createElement('i'); ic.className = 'coin'; c.append(ic, ' ' + r.c);
      d.append(t, c); if (r.pow) { const p = document.createElement('span'); p.textContent = '+ eine Kraft'; d.appendChild(p); }
      if (i < L.done) { const ok = document.createElement('span'); ok.className = 'ok'; ok.textContent = 'Abgeholt'; d.appendChild(ok); }
      box.appendChild(d);
    });
    return L;
  }
  function claimDaily(statusId) {
    const r = Progress.claimLogin(); if (!r) return;
    Audio.play('hype'); $(statusId).textContent = 'Tag ' + r.day + ': ' + r.got.join(' + ') + '!';
    updateWallet(); notify(r.notes);
  }
  function openDaily() {
    const L = renderCal($('dlgCal')); if (!L.can) return false;
    $('dlgStatus').textContent = L.streak ? 'Du bist ' + L.streak + (L.streak === 1 ? ' Tag' : ' Tage') + ' am Stück dabei. Weiter so!' : 'Komm jeden Tag wieder – am 7. Tag gibt es eine Kraft!';
    $('btnDlgClaim').hidden = false; $('btnDlgOk').hidden = true;
    show('daily', true); $('btnDlgClaim').focus(); return true;
  }
  $('btnDlgClaim').onclick = () => { claimDaily('dlgStatus'); renderCal($('dlgCal')); $('btnDlgClaim').hidden = true; $('btnDlgOk').hidden = false; $('btnDlgOk').focus(); };
  $('btnDlgOk').onclick = () => { show('daily', false); Audio.play('select'); };

  // ---------- Aufgaben ----------
  function bar(have, goal) { const o = document.createElement('div'); o.className = 'mbar'; const i = document.createElement('i'); i.style.width = Math.round(have / goal * 100) + '%'; o.appendChild(i); return o; }
  function renderMissList(id, list, claim) {
    const box = $(id); box.textContent = '';
    list.forEach(k => {
      const d = document.createElement('div'); d.className = 'mis' + (k.claimed ? ' done' : k.done ? ' ready' : '');
      const t = document.createElement('b'); t.textContent = k.text;
      const s = document.createElement('small'); s.textContent = k.have.toLocaleString('de-DE') + ' / ' + k.goal.toLocaleString('de-DE');
      const b = document.createElement('button');
      if (k.claimed) { b.textContent = 'Erledigt'; b.disabled = true; }
      else { const ic = document.createElement('i'); ic.className = 'coin'; b.append(ic, ' ' + k.c + (k.done ? ' abholen' : '')); b.disabled = !k.done; if (k.done) b.className = 'primary'; }
      b.onclick = () => { const r = (claim || Progress.claimMission)(k.id); if (!r) return; Audio.play('hype'); toast('+' + r.c + ' Münzen!'); notify(r.notes); renderMissions(); updateWallet(); };
      const txt = document.createElement('div'); txt.className = 'mt'; txt.append(t, bar(k.have, k.goal), s);
      d.append(txt, b); box.appendChild(d);
    });
  }
  const hm = ms => { const h = Math.floor(ms / 3600000); return h >= 24 ? Math.floor(h / 24) + ' T. ' + (h % 24) + ' Std.' : h + ' Std. ' + Math.floor(ms / 60000) % 60 + ' Min.'; };
  function renderMissions() {
    const L = renderCal($('missCal'));
    $('btnMissDaily').hidden = !L.can; $('missDailySt').textContent = L.can ? '' : 'Heute schon abgeholt – morgen gibt es mehr.';
    const li = Progress.levelInfo(Profile.p.xp);
    $('mLvl').textContent = 'Level ' + li.lvl; $('mLvlFill').style.width = Math.round(li.into / li.need * 100) + '%';
    const nx = Progress.levelReward(li.lvl + 1), em = nx.i ? Profile.item(nx.i) : null;
    $('mLvlXp').textContent = li.into + ' / ' + li.need + ' XP · Nächstes Level: ' + nx.c + ' Münzen' + (em ? ' + Emote „' + em.name + '“' : '');
    const m = Progress.missions(); renderMissList('missDaily', m.daily); renderMissList('missWeek', m.weekly); renderMissList('missChal', Progress.chalList(), Progress.claimChal);
    missClock();
  }
  function openMissions() { goPage('missions'); $('missDailySt').textContent = ''; renderMissions(); }
  $('btnMissDaily').onclick = () => { claimDaily('missDailySt'); const st = $('missDailySt').textContent; renderMissions(); $('missDailySt').textContent = st; };
  $('btnMiss').onclick = openMissions;
  $('btnMissBack').onclick = () => { Audio.play('back'); goTitle(); };

  // ---------- Erfolge ----------
  function openAch() {
    goPage('achv'); notify(Progress.checkAll()); updateWallet();
    const list = Progress.achList(), box = $('achList'); box.textContent = '';
    $('achCount').textContent = list.filter(a => a.got).length + ' von ' + list.length;
    list.sort((a, b) => (b.got - a.got) || (b.have / b.goal - a.have / a.goal)).forEach(a => {
      const d = document.createElement('div'); d.className = 'ach' + (a.got ? ' got' : '');
      const md = document.createElement('div'); md.className = 'medal'; md.textContent = a.got ? '★' : '?';
      const t = document.createElement('div'); t.className = 'mt';
      const n = document.createElement('b'); n.textContent = a.name; const s = document.createElement('small'); s.textContent = a.desc;
      const r = document.createElement('small'); r.className = 'rw2'; r.textContent = (a.got ? 'Geschafft · ' : a.have.toLocaleString('de-DE') + ' / ' + a.goal.toLocaleString('de-DE') + ' · ') + a.c + ' Münzen';
      t.append(n, s, bar(a.have, a.goal), r); d.append(md, t); box.appendChild(d);
    });
  }

  $('btnAchBack').onclick = () => { Audio.play('back'); goTitle(); };

  // ---------- Tutorial (beim ersten Start, später über „Steuerung“) ----------
  const TUT = [
    ['Willkommen bei Stream Fighter!', 'Hau deine Gegner von der schwebenden Insel. Je mehr Schaden (%) jemand hat, desto weiter fliegt er. Wer zuletzt noch Leben hat, gewinnt.'],
    ['Steuerung', 'Laufen: A und D · Springen: W oder Leertaste · Angriff: J · Spezial 1: K · Spezial 2: U · Schild: L · Ultra: O · Emotes: 1 bis 4. Am Handy nimmst du die Knöpfe rechts, mit dem Gamepad A, B, Y, X, LB und LT.'],
    ['Die Cooldown-Räder', 'Unten über deiner Karte siehst du 5 Räder. Der normale Angriff geht immer. Spezial-Attacken, Schild und Ultra brauchen nach dem Benutzen eine Pause – das Rad füllt sich wieder auf. Blinkt das rosa Rad, ist dein Ultra bereit!'],
    ['Shop und Münzen', 'Münzen bekommst du nur durchs Spielen: für Kämpfe, Aufgaben, große Herausforderungen, Erfolge und den Tagesbonus. Im Shop kaufst du damit neue Kräfte, Emotes, Hüte und Spuren.'],
    ['Inventar', 'Im Inventar (Taste I) stellst du deine 5 Kräfte und deine 4 Emotes ein. Das geht sogar mitten im Kampf.'],
    ['Aufgaben, Level und Training', 'Unter „Aufgaben“ warten jeden Tag neue Ziele. Mit jedem Kampf steigst du im Level auf. Im „Training“ übst du Combos gegen einen Dummy, der sich nicht wehrt. Viel Spaß!']
  ];
  let tutI = 0;
  function renderTut() {
    const [h, t] = TUT[tutI]; $('tutH').textContent = h; $('tutT').textContent = t;
    $('tutN').textContent = (tutI + 1) + ' / ' + TUT.length; $('btnTutPrev').disabled = tutI === 0;
    $('btnTutNext').textContent = tutI === TUT.length - 1 ? 'Los geht’s!' : 'Weiter';
  }
  function openTut() { tutI = 0; renderTut(); show('help', false); show('tut', true); $('btnTutNext').focus(); }
  function closeTut() { show('tut', false); if (!Profile.p.tut) { Profile.p.tut = true; Profile.save(); } if (scene === 'title' && !askLogin()) openDaily(); }
  $('btnTutNext').onclick = () => { Audio.play('menu'); if (tutI < TUT.length - 1) { tutI++; renderTut(); } else closeTut(); };
  $('btnTutPrev').onclick = () => { Audio.play('menu'); if (tutI > 0) { tutI--; renderTut(); } };
  $('btnTutSkip').onclick = () => { Audio.play('back'); closeTut(); };
  $('btnTut').onclick = openTut;

  // ---------- Gamepad in Menüs ----------
  const padPrev = {};
  function pollMenuPads() {
    pads().forEach((p, i) => {
      const pr = padPrev[i] || {}; const now = { a: p.buttons[0] && p.buttons[0].pressed, st: p.buttons[9] && p.buttons[9].pressed, bk: p.buttons[8] && p.buttons[8].pressed, l: (p.axes[0] < -0.6) || (p.buttons[14] && p.buttons[14].pressed), r: (p.axes[0] > 0.6) || (p.buttons[15] && p.buttons[15].pressed) };
      const edge = k => now[k] && !pr[k];
      if (scene === 'title' && (edge('a') || edge('st')) && isOpen('title')) { Audio.init(); goSelect(); }
      else if (scene === 'select' && !isOpen('custom')) {
        if (edge('st')) startBattle();
        const si = slots.findIndex(s => s.ctrl === 'pad' + i && s.type === 'human');
        if (si >= 0 && (edge('l') || edge('r'))) { const s = slots[si]; stepChar(s, edge('l') ? -1 : 1, ALL.length); Audio.play('menu'); renderSlots(); renderRoster(); }
      } else if (scene === 'battle' && edge('st')) togglePause();
      else if (scene === 'battle' && !paused && now.bk && !pr.bk) { // Select/Back-Taste: Emotes der Reihe nach
        const f = G.fighters.find(x => x.ctrl === 'pad' + i); if (f) { f.emoNext = ((f.emoNext | 0) + 1) % 4; doEmote(f, (f.emoNext + 3) % 4, Profile.p.eq); }
      }
      else if (scene === 'results' && (edge('a') || edge('st'))) startBattle();
      padPrev[i] = now;
    });
  }

  // Tasten-Beschriftung für die Abklingzeit-Räder (je nach Steuerung des Spielers)
  const PAD_KEYS = { at: 'A', s1: 'B', s2: 'Y', sh: 'LB', ul: 'LT' }, TOUCH_KEYS = { at: 'A', s1: 'B', s2: 'B2', sh: 'SCH', ul: 'ULT' };
  function wheelKeys(f) {
    const c = f.ctrl || '';
    if (c === 'kb1' || c === 'kb2') { const m = Profile.p.keys[c], k = a => Profile.keyName((m[a] || []).find(Boolean)); return { at: k('attack'), s1: k('special'), s2: k('special2'), sh: k('shield'), ul: k('ultra') }; }
    if (c.startsWith('pad')) return PAD_KEYS;
    if (c === 'touch') return TOUCH_KEYS;
    return null;
  }

  // ---------- Hauptschleife ----------
  let acc = 0, last = performance.now(), slowCtr = 0;
  function tick() {
    time++;
    if (scene === 'remote') { guestTick(); return; }
    if (scene === 'roulette') { tickRoulette(); return; }
    pollMenuPads();
    const inBattle = scene === 'battle' || scene === 'results';
    if (scene === 'battle' && !paused) {
      if (countdown > 0) {
        countdown--;
        if (countdown === 180 || countdown === 120 || countdown === 60) Audio.play('count', 1);
        if (countdown === 0) Audio.play('count', 0);
        for (const f of G.fighters) f.animT++;
      } else if (endT) {
        endT++; slowCtr++;
        if (slowCtr % 3 === 0) Engine.step(settings);
        if (endT > 150) showResults();
      } else {
        for (const f of G.fighters) f.in = f.cpu ? (AI.think(f, G), f.in) : readInput(f.ctrl, f);
        const dummy = training && G.fighters.find(f => f.dummy); if (dummy) train.pre = dummy.state;
        Engine.step(training ? Object.assign({}, settings, { items: 0 }) : settings);
        for (const f of G.fighters) {
          if (f.trail) Profile.trailFX(f.trail, f, FX, G.frame);
          if (f.owner && Profile.p.admin && Profile.p.adminUltra) f.cd.ul = 0; // Admin: Ultra sofort wieder bereit
          // Spezial-Attacken zählen (für Aufgaben): Abklingzeit springt hoch = benutzt
          if (f.cd.s1 > (f.pS1 | 0)) f.nSpec = (f.nSpec | 0) + 1; if (f.cd.s2 > (f.pS2 | 0)) f.nSpec = (f.nSpec | 0) + 1;
          f.pS1 = f.cd.s1; f.pS2 = f.cd.s2;
        }
        if (!training) {
          if (timed) { timeLeft--; if (timeLeft <= 0) endBattle(); }
          const alive = G.fighters.filter(f => f.state !== 'out');
          if (!timed && alive.length <= 1) endBattle();
        } else if (G.frame - train.lastF > 60 && train.n) { if (train.n > 1) { FX.text(Cam.x, Cam.y - 160, train.n + ' HITS!', '#ff5fb4', 26, 70); Audio.play('select'); } train.n = 0; train.dmg = 0; }
      }
      Chat.tick();
    } else if (scene === 'title' || scene === 'select') {
      if (scene === 'title') {
        for (const f of G.fighters) AI.think(f, G);
        Engine.step({ items: 1 });
        if (G.fighters.filter(f => f.state !== 'out').length <= 1 && G.frame % 60 === 0) startDemo();
      }
    }
    if (!paused) FX.update();
    const targets = G.fighters.filter(f => f.alive() && f.state !== 'respawn' || (f.state === 'respawn'));
    Cam.update(scene === 'select' ? [] : targets.filter(f => f.alive()));
    if (inBattle && scene === 'results') { /* Stage läuft im Hintergrund weiter */ }
  }

  function draw() {
    if (scene === 'remote') return; // der Freund sieht das Bild des Hosts (Video)
    if (scene === 'roulette' && roulette) { drawRoulette(); return; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    World.drawBackground(ctx, W, H, Cam, time);
    Cam.apply(ctx);
    World.drawStage(ctx, time);
    for (const it of G.items) Render.drawItem(ctx, it, time);
    const order = G.fighters.slice().sort((a, b) => (a.cpu ? 0 : 1) - (b.cpu ? 0 : 1));
    for (const f of order) Render.drawFighter(ctx, f, time);
    for (const p of G.projs) Render.drawProj(ctx, p, time);
    for (const R of G.raids) if (!(R.wait > 0)) Render.drawRaid(ctx, R, time);
    World.drawSeaFront(ctx, time);
    FX.draw(ctx);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (Cam.flash > 0.02) { ctx.globalAlpha = Math.min(0.6, Cam.flash); ctx.fillStyle = Cam.flashCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (scene === 'battle') {
      // Anzeige unten: auf kleinen Bildschirmen kleiner, mit Touch zwischen Stick und Tasten
      const tOn = !touchEl.hidden, L = tOn ? Math.min(140, W * 0.17) : 0, R = tOn ? (H <= 520 ? 200 : 236) : 0;
      const hs = Math.max(0.5, Math.min(1, (W - L - R) / (Math.max(1, G.fighters.length) * 242 + 30), H / 640));
      Render.drawHUD(ctx, W, H, G.fighters, time, timeLeft, timed, { L, R, s: hs, keys: wheelKeys });
      if (countdown > 0) {
        const n = Math.ceil(countdown / 60) - 1;
        if (countdown <= 180) Render.bigText(ctx, W, H, n > 0 ? String(n) : 'LOS!', 1 - ((countdown - 1) % 60) / 60, n > 0 ? '#ffffff' : '#ffe14a');
      } else if (countdown === 0 && G.frame < 40) Render.bigText(ctx, W, H, 'LOS!', 0.5 + G.frame / 40, '#ffe14a');
      if (!endT) Render.drawSubBanner(ctx, W, H, G.sub, time);
      if (!endT) Render.drawRaidBanner(ctx, W, H, G.raids, time);
      if (endT) Render.bigText(ctx, W, H, 'GAME!', Math.min(1, endT / 30), '#ff5fb4');
      if (training) drawTraining();
    }
  }

  function loop(now) {
    acc += Math.min(100, now - last); last = now;
    let n = 0;
    while (acc >= 1000 / 60 && n < 4) { tick(); acc -= 1000 / 60; n++; }
    if (n === 4) acc = 0;
    draw();
    requestAnimationFrame(loop);
  }

  // Zustand bei einer neuen Version behalten (nur Einstellungen)
  const hot = window.claude && window.claude.hot;
  // Streamer-Figuren (js/streamers.js). Die Vorschau auf der Website zeigt nur die erfundenen Figuren.
  function loadStreamers(done) {
    if (/^#demo/.test(location.hash)) { done(); return; }
    const s = document.createElement('script'); s.src = 'js/streamers.js';
    s.onload = () => {
      if (SF.STREAMERS) {
        ALL = SF.STREAMERS.concat(ROSTER); CUSTOM_I = ALL.length; $('skinNameRow').hidden = false;
        $('titleNote').textContent = 'Inoffizielles Fan-Spiel: nicht mit den gezeigten Streamern, Mojang oder Microsoft verbunden und nicht von ihnen unterstützt. Eigene Skins lädst du in der Figurenauswahl über „Eigener Skin“.';
        SF.loadStreamerSkins(() => { if (scene === 'select' && !isOpen('custom')) { renderRoster(); renderSlots(); } });
      }
      if (/\.github\.io$/.test(location.hostname)) { done(); return; }
      const q = document.createElement('script'); q.src = 'js/privat.js'; q.onload = q.onerror = () => done(); document.body.appendChild(q); // gibt es nur in der privaten App
    };
    s.onerror = () => done();
    document.body.appendChild(s);
  }
  // ---------- Konto: Anmelden / Registrieren (E-Mail, Cloud-Spielstand) ----------
  const Acc = SF.Account;
  function askLogin() { // einmal fragen (optional, man kann als Gast spielen)
    if (!Acc || !Acc.configured || Acc.user || Profile.p.authAsked) return false;
    Profile.p.authAsked = true; Profile.save(); openAuth('first'); return true;
  }
  function openAuth(mode) {
    $('authForm').hidden = mode === 'newpw'; $('authNew').hidden = mode !== 'newpw';
    $('authH').textContent = mode === 'newpw' ? 'Neues Passwort' : 'Anmelden oder Registrieren';
    $('authMsg').textContent = mode === 'newpw' ? 'Gib dein neues Passwort ein (mindestens 6 Zeichen).'
      : 'Mit deiner E-Mail wird dein Spielstand in der Cloud gespeichert. Wechselst du das Gerät, meldest du dich an und hast alles wieder. Du kannst auch einfach als Gast spielen.';
    $('btnAuthX').textContent = mode === 'newpw' ? 'Schließen' : (Acc.user ? 'Schließen' : 'Als Gast spielen');
    $('authStatus').textContent = ''; show('auth', true); (mode === 'newpw' ? $('authPw2') : $('authEmail')).focus();
  }
  function authBusy(on) { for (const id of ['btnAuthIn', 'btnAuthUp', 'btnAuthForgot', 'btnAuthSetPw']) $(id).disabled = on; }
  async function authRun(fn) {
    const em = $('authEmail').value.trim(), pw = $('authPw').value;
    authBusy(true); $('authStatus').textContent = 'Einen Moment …';
    try { await fn(em, pw); } catch (e) { $('authStatus').textContent = e.message || 'Es hat nicht geklappt.'; Audio.play('back'); }
    authBusy(false);
  }
  function loginDone(r) {
    if (r && r.reload) { $('authStatus').textContent = 'Angemeldet! Dein Spielstand wird geladen …'; setTimeout(() => location.reload(), 700); return; }
    $('authPw').value = ''; show('auth', false); Audio.play('hype'); renderAcc(); updateWallet();
    toast(r && r.uploaded ? 'Angemeldet! Dein Spielstand ist jetzt in der Cloud gespeichert.' : 'Angemeldet!');
  }
  const okEmail = em => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em);
  $('btnAuthIn').onclick = () => authRun(async (em, pw) => {
    if (!okEmail(em) || !pw) { $('authStatus').textContent = 'Bitte E-Mail und Passwort eingeben.'; return; }
    loginDone(await Acc.signIn(em, pw));
  });
  $('btnAuthUp').onclick = () => authRun(async (em, pw) => {
    if (!okEmail(em)) { $('authStatus').textContent = 'Bitte gib eine gültige E-Mail ein.'; return; }
    if (pw.length < 6) { $('authStatus').textContent = 'Das Passwort braucht mindestens 6 Zeichen.'; return; }
    const r = await Acc.signUp(em, pw); if (r.reload !== undefined) loginDone(r); else { $('authStatus').textContent = r.msg; $('authPw').value = ''; }
  });
  $('btnAuthForgot').onclick = () => authRun(async em => {
    if (!okEmail(em)) { $('authStatus').textContent = 'Gib oben deine E-Mail ein, dann klick nochmal.'; return; }
    $('authStatus').textContent = await Acc.forgot(em);
  });
  $('btnAuthSetPw').onclick = async () => {
    const pw = $('authPw2').value; if (pw.length < 6) { $('authStatus').textContent = 'Mindestens 6 Zeichen.'; return; }
    authBusy(true); try { $('authStatus').textContent = await Acc.setPassword(pw); $('authPw2').value = ''; setTimeout(() => show('auth', false), 1200); } catch (e) { $('authStatus').textContent = e.message; } authBusy(false);
  };
  $('btnAuthX').onclick = () => { show('auth', false); Audio.play('back'); if (scene === 'title' && $('daily').hidden) openDaily(); };
  for (const id of ['authEmail', 'authPw']) $(id).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('btnAuthIn').click(); } e.stopPropagation(); });
  $('authPw2').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnAuthSetPw').click(); e.stopPropagation(); });
  function renderAcc() {
    const box = $('accBox'); if (!box || !Acc) return; box.textContent = '';
    const p1 = document.createElement('p'); p1.className = 'note left'; box.appendChild(p1);
    const row = document.createElement('div'); row.className = 'row left'; box.appendChild(row);
    if (Acc.user) {
      p1.append('Angemeldet als ', Object.assign(document.createElement('b'), { textContent: Acc.user.email || 'Konto' }), '. Dein Spielstand wird automatisch in der Cloud gespeichert.');
      if (Acc.status) p1.append(' (' + Acc.status + ')');
      mkBtn(row, 'Jetzt speichern', async () => { await Acc.flush(); renderAcc(); });
      mkBtn(row, 'Abmelden', async () => { await Acc.signOut(); renderAcc(); toast('Abgemeldet. Dein Spielstand bleibt auf diesem Gerät.'); });
    } else {
      p1.textContent = 'Konto: Du spielst als Gast. Dein Spielstand ist nur auf diesem Gerät. Melde dich mit deiner E-Mail an, damit er auch beim Gerätewechsel erhalten bleibt.';
      const b = mkBtn(row, 'Anmelden / Registrieren', () => openAuth('login')); b.classList.add('primary');
    }
  }
  if (Acc) {
    Acc.onChange(() => { if (!$('settings').hidden) renderAcc(); });
    Acc.init().then(r => {
      renderAcc();
      if (!r) return;
      if (r.reload) { toast('Neuerer Spielstand aus der Cloud wird geladen …'); setTimeout(() => location.reload(), 600); return; }
      if (r.error) { toast('Anmelden: ' + r.error); return; }
      if (r.type === 'recovery') { openAuth('newpw'); return; }
      Acc.afterLogin(r.type === 'signup').then(loginDone, e => toast(e.message));
    });
  }

  function boot(data) {
    loadStreamers(() => {
      if (data && Array.isArray(data.slots)) slots = data.slots.map((s, i) => Object.assign({}, slots[i], s, { char: Math.min(ALL.length - 1, s.char | 0) }));
      unlockInit(); fixSlots();
      goTitle();
      requestAnimationFrame(loop);
      setInterval(() => { if (!/^#demo/.test(location.hash)) checkPick(); }, 1500);
      // Vorschau für die Website (index.html#demo): nur Computer-Kämpfe im Hintergrund, keine Menüs, nichts wird gespeichert
      if (/^#demo/.test(location.hash)) { document.body.classList.add('demo'); only(null); return; }
      // Erster Start: Tutorial, sonst Tagesbonus; dazu neue Level/Erfolge melden
      const afterIntro = () => { startMenuMusic(); setTimeout(() => { if (!Profile.p.tut) openTut(); else if (!askLogin()) openDaily(); notify(Progress.checkAll()); updateWallet(); }, 500); };
      if (SF.Intro) SF.Intro.onDone(afterIntro); else afterIntro();
    });
  }
  if (hot && hot.snapshot) hot.snapshot(() => ({ slots: slots.map(s => ({ type: s.type, ctrl: s.ctrl, char: s.char, lvl: s.lvl })) }));
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})(window.SF);
