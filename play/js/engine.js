// Stream Fighter – Kampf-Engine: Physik, Zustände, Treffer, Projektile, Items, Raid
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const { Stage, FX, Cam } = SF.World;
  const { MOVES, SPECIALS } = SF.Fighters;
  const A = (n, a) => SF.Audio.play(n, a);
  const D2R = Math.PI / 180;
  const S_SCALE = 3.2; // Skin-Pixel -> Weltpixel (Figur ~102 px hoch)
  const HW = 20, HH = 98; // Hurtbox halbe Breite / Höhe

  const G = SF.G = { fighters: [], projs: [], items: [], raids: [], frame: 0, slow: 0, freeze: 0 };

  function emit(type, data) { if (SF.onEvent) SF.onEvent(type, data); }
  const WATER_Y = 520;     // Wasseroberfläche (oder Lava, Sand, Wolken) unter der Insel
  const RAID_WARN = 70;    // so viele Bilder vor dem Raid steht „ACHTUNG RAID!“ oben

  // ======================= Fighter =======================
  function Fighter(idx, def, skin, opts) {
    this.idx = idx; this.def = def; this.skin = skin; this.st = def.st;
    this.name = opts.name || def.name; this.color = opts.color || def.color; this.cpu = opts.cpu || 0;
    this.stocks = opts.stocks; this.damage = 0; this.hype = 0;
    this.kos = 0; this.falls = 0; this.dealt = 0; this.sd = 0; this.place = 0;
    this.in = blankIn(); this.pin = Object.assign({}, this.in);
    // Abklingzeiten (Bilder): Spezial 1, Spezial 2, Schild, Ultra. Ultra muss sich am Anfang erst aufladen.
    this.cd = { s1: 0, s2: 0, sh: 0, ul: ULTRA_START }; this.cdMax = { s1: 1, s2: 1, sh: 1, ul: ULTRA_START }; this.frozen = 0;
    this.setGear(opts.gear);
    this.spawn(Stage.spawns[idx % 4], 0, true);
  }
  const FP = Fighter.prototype;
  const blankIn = () => ({ x: 0, y: 0, attack: 0, special: 0, special2: 0, shield: 0, ultra: 0, jump: 0 });

  // ---------- Ausrüstung aus dem Inventar: Angriff, 2 Spezialattacken, Schild, Ultra ----------
  const SH0 = { max: 100, regen: 0.14, drain: 0.28, take: 1.5, cd: 60, col: '#9ff0ff' };
  FP.setGear = function (g) { this.gear = g || {}; this._gm = {}; if (this.shieldHP > this.sh().max) this.shieldHP = this.sh().max; };
  FP.sh = function () { return this.gear.shield || SH0; };
  // Spezial 1: ausgerüstet oder die eigene der Figur; Spezial 2: ausgerüstet oder Schneeball
  FP.kit1 = function () { return SPECIALS[this.gear.spec] ? this.gear.spec : this.def.nb; };
  FP.kit2 = function () { return SPECIALS[this.gear.spec2] ? this.gear.spec2 : 'snow'; };
  FP.ultraKind = function () { return ULTRAS[this.gear.ultra] ? this.gear.ultra : 'wave'; };
  FP.setCD = function (k, n) { this.cd[k] = n; this.cdMax[k] = Math.max(1, n); };
  // normale Angriffe mit dem ausgerüsteten Angriff verändern (Schaden, Rückstoß, Tempo, Reichweite)
  function gearMove(f, name) {
    const base = MOVES[name]; if (!base || !f.gear.atk) return base;
    if (f._gm[name]) return f._gm[name];
    const a = f.gear.atk, s = a.spd || 1, rg = a.rng || 1;
    const m = Object.assign({}, base, { dur: Math.max(6, Math.round(base.dur * s)), gearCol: a.col });
    if (base.charge) m.charge = Math.max(2, Math.round(base.charge * s));
    if (base.landLag) m.landLag = Math.round(base.landLag * s);
    if (base.hits) m.hits = base.hits.map(h => {
      const f0 = Math.max(1, Math.round(h.f0 * s));
      return Object.assign({}, h, { f0, f1: Math.max(f0, Math.round(h.f1 * s)), x: h.x * rg, r: h.r * rg, dmg: h.dmg * (a.dmg || 1), bkb: h.bkb * (a.kb || 1), kbg: h.kbg * (a.kb || 1), stun: a.stun || 0, gcol: a.col });
    });
    return (f._gm[name] = m);
  }

  FP.spawn = function (x, y, first) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.dir = x > 0 ? -1 : 1;
    this.ground = first ? Stage.main : null; this.jumps = this.st.jumps; this.state = first ? 'idle' : 'respawn';
    this.t = 0; this.animT = 0; this.move = null; this.mt = 0; this.charge = 0; this.hitSet = null; this.hitstun = 0; this.hitlag = 0;
    this.shieldHP = this.sh().max; this.inv = first ? 0 : 999; this.fastfall = false; this.sideB = false; this.airdodge = false;
    this.ledge = null; this.ledgeCD = 0; this.item = null; this.lastHit = -1; this.lastHitT = 0; this.counter = 0; this.flash = 0; this.dmgShake = 0;
    this.trail = 0; this.dropT = 0; this.respawnT = 0; this.landLag = 0; this.invisible = false; this.held = 0;
    this.wet = false; this.inWater = false; this.bounces = 0; this.sq = 0; this.spinA = 0; this.jb = 0;
    this.raidMarked = false; if (!first) { this.damage = 0; this.x = 0; this.y = 640; this.respawnT = 200; this.flipT = 0; } // fliegt von unten zurück (wie im Menü-Hintergrund)
  };

  FP.pressed = function (k) { return this.in[k] && !this.pin[k]; };
  FP.tapDir = function () {
    const i = this.in, p = this.pin;
    return { up: i.y < -0.5 && p.y >= -0.5, down: i.y > 0.5 && p.y <= 0.5, side: Math.abs(i.x) > 0.5 && Math.abs(p.x) <= 0.5 };
  };
  // Sprung gedrückt? Kurz zu früh gedrückt zählt auch (6 Bilder), damit Menschen so sauber springen wie die Bots
  FP.wantJump = function (tap) {
    if (this.pressed('jump') || (tap.up && !this.in.jump) || this.jb > 0) { this.jb = 0; return true; }
    return false;
  };
  FP.alive = function () { return this.state !== 'dead' && this.state !== 'out'; };
  FP.setState = function (s) {
    if (this.state !== s) {
      if (this.state === 'shield') this.setCD('sh', this.sh().cd); // Schild losgelassen: kurz abkühlen
      this.state = s; this.t = 0;
    }
  };
  FP.grounded = function () { return !!this.ground; };
  FP.actionable = function () { return ['idle', 'walk', 'run', 'crouch', 'air', 'landing0'].includes(this.state); };

  FP.startMove = function (name, mv) {
    this.move = mv || gearMove(this, name); this.moveName = name; this.mt = 0; this.charge = 0; this.hitSet = new Set();
    this.setState('attack'); if (!this.move.noSwing) A('swing');
  };

  // ---------- Hauptupdate ----------
  FP.update = function () {
    if (this.state === 'out') return;
    for (const k in this.cd) if (this.cd[k] > 0) this.cd[k]--;
    if (this.hitlag > 0) { this.hitlag--; return; }
    if (this.frozen > 0) { // Eiszeit: eingefroren, keine Bewegung
      this.frozen--; this.vx = 0; this.vy = 0;
      if (this.frozen <= 0) { this.hitstun = 0; this.setState(this.ground ? 'idle' : 'air'); FX.burst(this.x, this.y - 50, '#bff4ff', 14, 6, 8, 22); }
      return;
    }
    this.t++; this.animT++; if (this.flipT > 0) this.flipT--;
    if (this.sq) { this.sq *= 0.82; if (Math.abs(this.sq) < 0.01) this.sq = 0; }
    if (this.jb > 0) this.jb--;
    if (this.pressed('jump') && ['attack', 'special', 'landing', 'hitstun', 'dodge'].includes(this.state)) this.jb = 6;
    if (this.inv > 0 && this.inv < 999) this.inv--;
    if (this.flash > 0) this.flash--;
    if (this.ledgeCD > 0) this.ledgeCD--;
    if (this.dmgShake > 0) this.dmgShake--;
    if (this.state !== 'shield') { const S = this.sh(); this.shieldHP = Math.min(S.max, this.shieldHP + S.regen); }

    const i = this.in, tap = this.tapDir();
    switch (this.state) {
      case 'dead':
        if (this.t > 70) { if (this.stocks > 0) this.spawn(0, -430, false); else this.setState('out'); }
        return;
      case 'respawn':
        this.respawnT--; this.vx = 0; this.vy = 0;
        if (this.y > -318) { this.y += (-326 - this.y) * 0.09; if (this.y < -316) this.y = -320; }
        if (this.respawnT <= 0 || (this.t > 45 && this.y <= -318 && (Math.abs(i.x) > 0.5 || i.y > 0.5 || this.pressed('jump') || this.pressed('attack') || this.pressed('special')))) {
          this.setState('air'); this.inv = 110; this.jumps = this.st.jumps - 1;
        }
        return;
    }

    // RAID (Hype-Finale)
    if (this.hype >= 100 && !(G.sub && G.sub.t < SUB_SHOW) && this.actionable() && ((this.pressed('special') && (i.shield || this.pressed('attack'))) || this.raidReq)) {
      this.raidReq = false; this.startRaid(); return;
    }
    if (this.autoRaid > 0) { if (!G.sub || G.sub.t >= SUB_SHOW) this.autoRaid--; if (this.raidReq) this.hype = 100; }
    if (this.hype < 100) this.raidReq = false;

    switch (this.state) {
      case 'idle': case 'walk': case 'run': case 'crouch': this.groundControl(tap); break;
      case 'jumpsquat':
        if (this.pressed('attack')) { this.startMove('utilt'); break; }
        if (this.t >= 4) { this.sq = -0.16; const full = i.jump || i.y < -0.5; this.vy = -(full ? this.st.jump : this.st.jump * 0.68); this.ground = null; this.setState('air'); this.vx += i.x * 1.5; A('jump'); FX.dust(this.x, this.y, 4); }
        break;
      case 'air': this.airControl(tap); break;
      case 'attack': case 'special': this.runMove(); break;
      case 'landing': if (this.t >= this.landLag) this.setState('idle'); this.friction(0.8); break;
      case 'shield': this.shieldControl(tap); break;
      case 'dodge': this.runDodge(); break;
      case 'hitstun':
        this.hitstun--; if (this.trail > 0 && (G.frame & 1)) FX.add({ type: 'smoke', x: this.x, y: this.y - 50, col: 'rgba(255,255,255,0.5)', size: 14, life: 26, drag: 0.9 });
        this.vx += i.x * 0.08; // leichte Steuerung
        if (this.hitstun <= 0) { this.setState(this.ground ? 'idle' : 'air'); this.trail = 0; }
        break;
      case 'helpless':
        this.vx += (i.x * this.st.air * 0.7 - this.vx) * 0.05; this.applyGravity(); this.checkLedge();
        break;
      case 'ledge': this.ledgeControl(tap); return;
      case 'climb':
        if (this.t >= 16) { this.x = this.ledge.x - this.ledge.side * 40; this.y = this.ledge.y; this.ground = Stage.main; this.ledge.who = null; this.ledge = null; this.setState('idle'); }
        return;
      case 'shieldbreak': this.friction(0.85); if (this.t > 160) this.setState('idle'); break;
      case 'raid': this.vx *= 0.8; this.vy = Math.min(this.vy, 2); if (this.t > 50) { this.inv = 30; this.setState(this.ground ? 'idle' : 'air'); } break;
      case 'taunt': if (this.t > 50) this.setState('idle'); break;
    }
    this.physics();
  };

  FP.friction = function (f) { this.vx *= f; if (Math.abs(this.vx) < 0.1) this.vx = 0; };

  FP.groundControl = function (tap) {
    const i = this.in;
    if (this.pressed('ultra')) { if (this.doUltra()) return; }
    if (this.pressed('special2')) { if (this.doSpecial2()) return; }
    if (this.pressed('special')) return this.doSpecial();
    if (this.pressed('attack')) {
      if (this.item) return this.throwItem();
      const it = this.nearItem(); if (it) return this.pickItem(it);
      if (this.state === 'run' && Math.abs(this.vx) > this.st.run * 0.6 && Math.abs(i.x) > 0.3) return this.startMove('dash');
      if (i.y < -0.5) return this.startMove('utilt');
      if (i.y > 0.5) return this.startMove('dtilt');
      if (Math.abs(i.x) > 0.3) { this.dir = Math.sign(i.x); return this.startMove('ftilt'); }
      return this.startMove('jab');
    }
    if (this.wantJump(tap)) { this.setState('jumpsquat'); return; }
    if (i.shield) {
      if (Math.abs(i.x) > 0.5 && this.pressed('shield')) return this.startDodge('roll', Math.sign(i.x));
      if (i.y > 0.5 && this.pressed('shield')) return this.startDodge('spot', 0);
      if (this.cd.sh <= 0) { this.setState('shield'); return; }
      if (this.pressed('shield')) emit('cooldown', { f: this, k: 'sh' });
    }
    if (i.y > 0.5) {
      if (tap.down && this.ground !== Stage.main) { this.ground = null; this.dropT = 12; this.y += 2; this.setState('air'); this.jumps = Math.max(this.jumps, this.st.jumps - 1); return; }
      this.setState('crouch'); this.friction(0.75); return;
    }
    if (Math.abs(i.x) > 0.2) {
      this.dir = Math.sign(i.x);
      const target = i.x * this.st.run * (Math.abs(i.x) > 0.75 ? 1 : 0.55);
      // Schwung: schwere Figuren brauchen länger zum Beschleunigen, beim Umdrehen rutscht man kurz
      const turn = this.vx * i.x < 0 && Math.abs(this.vx) > 3;
      this.vx += (target - this.vx) * (turn ? 0.15 : 0.21) / (0.55 + this.st.weight * 0.45);
      if (turn && this.animT % 3 === 0) FX.dust(this.x + Math.sign(this.vx) * 16, this.y, 2);
      this.setState(Math.abs(i.x) > 0.75 ? 'run' : 'walk');
      if (this.state === 'run' && this.animT % 14 === 0) FX.dust(this.x - this.dir * 10, this.y, 1);
    } else { this.friction(0.78); this.setState('idle'); }
  };

  FP.airControl = function (tap) {
    const i = this.in;
    this.vx += (i.x * this.st.air - this.vx) * 0.09;
    if (this.pressed('ultra')) { if (this.doUltra()) return; }
    if (this.pressed('special2')) { if (this.doSpecial2()) return; }
    if (this.pressed('special')) return this.doSpecial();
    if (this.pressed('attack')) {
      if (this.item) return this.throwItem();
      if (i.y < -0.5 && Math.abs(i.x) < 0.6) return this.startMove('uair');
      if (i.y > 0.5 && Math.abs(i.x) < 0.6) return this.startMove('dair');
      if (Math.abs(i.x) > 0.3) return this.startMove(Math.sign(i.x) === this.dir ? 'fair' : 'bair');
      return this.startMove('nair');
    }
    const wj = this.wantJump(tap);
    // Neben der Insel und keine Sprünge mehr: Sprungtaste = Rettungs-Spezial nach oben (das machen die Bots genauso)
    if (wj && this.jumps <= 0 && (this.y > 20 || ((this.x < Stage.main.x0 || this.x > Stage.main.x1) && this.y > -40)) && !(this.item && this.item.type === 'bomb')) { this.rescue = true; return this.upSpecial(this.def.up); }
    if (wj && this.jumps > 0) {
      this.jumps--; this.vy = -this.st.jump * 0.92; this.fastfall = false; this.flipT = 26; this.sq = -0.12; // Salto beim Doppelsprung
      if (Math.abs(i.x) > 0.3) { this.vx = i.x * this.st.air; this.dir = Math.sign(i.x); }
      A('djump'); FX.add({ type: 'ring', x: this.x, y: this.y, col: 'rgba(255,255,255,0.8)', size: 10, grow: 2.5, life: 14 });
      return;
    }
    if (this.pressed('shield') && !this.airdodge) return this.startDodge('air', 0);
    if (tap.down && this.vy > -2) { this.fastfall = true; this.vy = Math.max(this.vy, this.st.fall * 1.45); }
    this.applyGravity(); this.checkLedge();
  };

  FP.applyGravity = function () {
    const max = this.fastfall ? this.st.fall * 1.5 : this.st.fall;
    this.vy = Math.min(max, this.vy + this.st.grav);
  };

  // ---------- Angriffe ausführen ----------
  FP.runMove = function () {
    const m = this.move, i = this.in;
    // Aufladen (Smash-Angriff)
    if (m.charge && this.mt === m.charge && i.attack && this.charge < 50) {
      this.charge++; if (this.charge % 6 === 0) FX.add({ type: 'sq', x: this.x + (Math.random() - 0.5) * 50, y: this.y - Math.random() * 100, vy: -2, col: '#fff27a', size: 6, life: 18 });
      this.flash = this.charge % 8 < 4 ? 2 : 0; this.friction(0.8); return;
    }
    this.mt++;
    if (m.onFrame) m.onFrame(this, this.mt);
    if (m.gearCol && m.hits && this.mt % 2 === 0) for (const h of m.hits) if (this.mt >= h.f0 && this.mt <= h.f1) FX.add({ type: 'sq', x: this.x + h.x * this.dir + (Math.random() - 0.5) * h.r, y: this.y + h.y + (Math.random() - 0.5) * h.r, col: m.gearCol, size: 7, life: 12 });
    if (m.air) { this.vx += (i.x * this.st.air - this.vx) * 0.06; if (!m.noGrav) this.applyGravity(); }
    else if (m.slide) this.friction(0.95);
    else if (!m.noFric) this.friction(0.82);
    if (!m.air && !m.noGrav && !this.ground) this.applyGravity();
    if (m.air && !this.ground) this.checkLedgeLight();
    if (this.mt >= m.dur) {
      this.move = null;
      if (m.helpless && !this.ground) this.setState('helpless');
      else this.setState(this.ground ? 'idle' : 'air');
    }
  };

  // aktive Hitboxen des Kämpfers in Weltkoordinaten
  FP.activeHits = function () {
    if ((this.state !== 'attack' && this.state !== 'special') || !this.move || !this.move.hits) return null;
    const out = [], mult = 1 + (this.charge / 50) * 0.65;
    for (const h of this.move.hits) if (this.mt >= h.f0 && this.mt <= h.f1) out.push({ h, x: this.x + h.x * this.dir, y: this.y + h.y, r: h.r, mult });
    return out.length ? out : null;
  };

  // ---------- Spezialattacken ----------
  FP.doSpecial = function () {
    const i = this.in, d = this.def;
    if (this.item && this.item.type === 'bomb') return this.throwItem();
    if (i.y < -0.5) return this.upSpecial(d.up);
    if (i.y > 0.5) return this.downSpecial(d.down);
    if (Math.abs(i.x) > 0.4) { this.dir = Math.sign(i.x); return this.sideSpecial(); }
    // Spezial 1 (Geschoss) hat eine Abklingzeit; Richtungs-Spezials (hoch, Seite, runter) nicht
    if (this.cd.s1 > 0) { emit('cooldown', { f: this, k: 's1' }); return; }
    const kit = this.kit1(); this.setCD('s1', specCD(kit));
    return this.neutralSpecial(kit);
  };
  // Spezial 2: zweite ausgerüstete Spezial-Attacke (eigene Taste), immer geradeaus
  FP.doSpecial2 = function () {
    if (this.cd.s2 > 0) { emit('cooldown', { f: this, k: 's2' }); return false; }
    if (Math.abs(this.in.x) > 0.3) this.dir = Math.sign(this.in.x);
    const kit = this.kit2(); this.setCD('s2', specCD(kit));
    this.neutralSpecial(kit); return true;
  };

  FP.neutralSpecial = function (kit) {
    const sp = SPECIALS[kit], P = sp.proj, self = this;
    const mine = G.projs.filter(p => p.owner === this && p.type === P.type).length;
    this.startMove('nb', { dur: sp.dur, air: !this.ground, noSwing: 1, landLag: 4, onFrame(f, t) {
      if (t === sp.fire && mine < P.max) {
        G.projs.push(Object.assign({}, P, { owner: self, x: self.x + self.dir * 34, y: self.y - 58, vx: P.vx * self.dir, vy: P.vy, dir: self.dir, t: 0, hit: new Set() }));
        A(P.type === 'bolt' ? 'zap' : 'shoot');
      }
      if (!self.ground) self.vy = Math.min(self.vy, 3);
    }, anim: t => ({ na: SF.K(t, [[0, 0], [0.3, 2.4], [0.45, 1.5], [1, 0.2]]), fa: -0.4, lean: SF.K(t, [[0, 0], [0.3, -0.15], [0.45, 0.2], [1, 0]]) }) });
    this.state = 'special';
  };

  FP.sideSpecial = function () {
    if (this.sideB && !this.ground) { this.startMove('fair'); return; }
    if (!this.ground) this.sideB = true;
    const self = this;
    this.startMove('side', { dur: 34, noFric: 1, noGrav: 1, air: false, hits: [{ f0: 7, f1: 18, x: 26, y: -52, r: 34, dmg: 10, ang: 38, bkb: 6, kbg: 0.85 }], onFrame(f, t) {
      if (t < 6) { f.vx *= 0.7; f.vy *= 0.5; }
      else if (t < 20) { f.vx = f.dir * 17; f.vy = 0; if (t % 2) FX.add({ type: 'sq', x: f.x - f.dir * 20, y: f.y - 30 - Math.random() * 50, col: f.color, size: 10, life: 14 }); }
      else { f.vx *= 0.82; if (!f.ground) self.applyGravity(); }
    }, anim: t => ({ na: 1.6, fa: 1.4, lean: 0.55, nl: -0.5, fl: 0.8, head: 0.3 }) });
    this.state = 'special'; A('dodge');
  };

  FP.upSpecial = function (kind) {
    const self = this; this.sideB = false;
    let mv;
    if (kind === 'rocket') mv = { dur: 44, noGrav: 1, noFric: 1, helpless: 1, landLag: 16, hits: [{ f0: 7, f1: 22, x: 0, y: -50, r: 40, dmg: 7, ang: 80, bkb: 6, kbg: 0.7 }], onFrame(f, t) {
      if (t < 6) { f.vx *= 0.6; f.vy = 0; }
      else if (t < 26) { f.vy = -14.5; f.vx += (f.in.x * 4.5 - f.vx) * 0.25; f.ground = null; FX.add({ type: 'sq', x: f.x + (Math.random() - 0.5) * 16, y: f.y + 4, vy: 4, col: Math.random() < 0.5 ? '#ffb02e' : '#ff4a2e', size: 12, life: 16 }); }
      else { f.vy = Math.min(f.vy + f.st.grav, f.st.fall); }
    }, anim: t => ({ na: 3.0, fa: 2.9, nl: 0.2, fl: -0.2, lean: -0.1 }) };
    else if (kind === 'teleport') mv = { dur: 34, noGrav: 1, noFric: 1, helpless: 1, landLag: 12, hits: [{ f0: 17, f1: 21, x: 0, y: -50, r: 44, dmg: 6, ang: 70, bkb: 6, kbg: 0.6 }], onFrame(f, t) {
      f.vx = 0; f.vy = 0;
      if (t === 2) { A('zap'); FX.burst(f.x, f.y - 50, f.color, 14, 6, 8, 22); f.invisible = true; f.inv = Math.max(f.inv, 18); }
      if (t === 14) {
        let dx = f.in.x, dy = f.rescue ? -1.6 : f.in.y; f.rescue = false; const l = Math.hypot(dx, dy);
        if (l < 0.3) { dx = 0; dy = -1; } else { dx /= l; dy /= l; }
        f.x += dx * 250; f.y += dy * 250; f.ground = null; f.invisible = false; if (dx) f.dir = Math.sign(dx);
        FX.burst(f.x, f.y - 50, f.color, 14, 6, 8, 22); A('zap');
      }
      if (t > 22) f.vy = 2;
    }, anim: t => ({ na: 2.2, fa: -2.2, lean: 0, squash: t < 0.4 ? -0.3 : 0 }) };
    else mv = { dur: 46, noGrav: 1, noFric: 1, helpless: 1, landLag: 14, multi: 5, hits: [{ f0: 4, f1: 30, x: 0, y: -55, r: 46, dmg: 2, ang: 90, bkb: 4, kbg: 0.05, pull: 1 }, { f0: 31, f1: 34, x: 0, y: -70, r: 52, dmg: 5, ang: 80, bkb: 7, kbg: 0.85 }], onFrame(f, t) {
      if (t < 34) { f.vy = -9.5; f.ground = null; f.vx += (f.in.x * 3.5 - f.vx) * 0.2; }
      else f.vy = Math.min(f.vy + f.st.grav, f.st.fall);
      if (t % 5 === 0 && t < 34) { f.hitSet = new Set(); A('swing'); }
    }, anim: t => ({ na: 1.6, fa: -1.6, nl: 0.3, fl: -0.3, spin: t * Math.PI * 9 }) };
    this.startMove('up', mv); this.state = 'special';
  };

  FP.downSpecial = function (kind) {
    const self = this;
    if (kind === 'counter') {
      this.startMove('counter', { dur: 46, noSwing: 1, landLag: 6, air: !this.ground, onFrame(f, t) { f.counter = (t >= 4 && t <= 26) ? 1 : 0; if (!f.ground) f.vy = Math.min(f.vy, 2); if (f.counter && t % 3 === 0) FX.add({ type: 'ring', x: f.x, y: f.y - 50, col: f.color, size: 30, grow: 1.5, life: 10 }); },
        anim: t => ({ na: 1.8, fa: 1.5, lean: -0.15, nl: 0.4, fl: -0.3 }) });
    } else if (kind === 'pound') {
      const onGround = !!this.ground;
      this.startMove('pound', { dur: onGround ? 34 : 90, noGrav: 1, noFric: 1, landLag: 18,
        hits: onGround ? [{ f0: 12, f1: 16, x: 0, y: -14, r: 80, dmg: 10, ang: 65, bkb: 7, kbg: 0.85, heavy: 1 }] : [{ f0: 10, f1: 90, x: 0, y: -10, r: 34, dmg: 12, ang: -65, bkb: 6, kbg: 0.85, heavy: 1 }],
        onFrame(f, t) {
          if (onGround) { if (t === 12) { A('heavy'); Cam.shake += 10; FX.dust(f.x, f.y, 14); FX.add({ type: 'ring', x: f.x, y: f.y, col: '#ffe9a0', size: 20, grow: 6, life: 14 }); } f.friction(0.7); return; }
          if (t < 10) { f.vy = -1; f.vx *= 0.8; }
          else { f.vy = 19; f.vx *= 0.9; if (t % 2) FX.add({ type: 'sq', x: f.x + (Math.random() - 0.5) * 30, y: f.y - 80, vy: -3, col: '#ffffff', size: 8, life: 12 }); }
        }, onLand(f) { // Schockwelle bei der Landung
          A('heavy'); Cam.shake += 12; FX.dust(f.x, f.y, 16); FX.add({ type: 'ring', x: f.x, y: f.y, col: '#ffe9a0', size: 20, grow: 7, life: 16 });
          hitArea(f, f.x, f.y - 20, 95, { dmg: 8, ang: 60, bkb: 7, kbg: 0.75 });
        }, anim: t => ({ nl: 1.2, fl: 1.0, na: 2.6, fa: 2.4, lean: 0.25, squash: -0.05 }) });
    } else { // bomb: Block-Mine legen
      this.startMove('bomb', { dur: 28, noSwing: 1, air: !this.ground, landLag: 6, onFrame(f, t) {
        if (t === 9) {
          G.projs.filter(p => p.owner === f && p.type === 'mine').forEach(p => p.life = 1);
          G.projs.push({ type: 'mine', owner: f, x: f.x + f.dir * 40, y: f.y - 30, vx: f.dir * 3, vy: -4, g: 0.5, life: 240, r: 18, fuse: 240, dmg: 0, hit: new Set(), dir: f.dir, t: 0 });
          A('item');
        }
      }, anim: t => ({ na: SF.K(t, [[0, 0], [0.3, 1.4], [1, 0]]), fa: -0.2, lean: 0.25 }) });
    }
    this.state = 'special';
  };

  // ---------- Schild & Ausweichen ----------
  FP.shieldControl = function (tap) {
    const i = this.in; this.friction(0.7);
    this.shieldHP -= this.sh().drain;
    if (this.shieldHP <= 0) return this.breakShield();
    if (!i.shield) { this.setState('idle'); return; }
    if (this.pressed('jump') || tap.up) { this.setState('jumpsquat'); return; }
    if (tap.side) return this.startDodge('roll', Math.sign(i.x));
    if (tap.down) return this.startDodge('spot', 0);
  };
  FP.breakShield = function () {
    this.setState('shieldbreak'); this.setCD('sh', 330); this.vy = -10; this.ground = null; this.shieldHP = 40; A('shieldBreak');
    FX.burst(this.x, this.y - 50, '#7fe0ff', 26, 9, 10, 30); emit('shieldbreak', { f: this });
  };
  FP.startDodge = function (kind, d) {
    this.dodge = kind; this.dodgeDir = d; this.setState('dodge'); A('dodge');
    if (kind === 'air') {
      this.airdodge = true; let dx = this.in.x, dy = this.in.y; const l = Math.hypot(dx, dy);
      if (l > 0.3) { this.vx = dx / l * 11; this.vy = dy / l * 11; } else { this.vx *= 0.3; this.vy *= 0.3; }
    }
  };
  FP.runDodge = function () {
    const k = this.dodge, t = this.t;
    const dur = k === 'roll' ? 28 : k === 'spot' ? 22 : 34;
    this.dodgeInv = (k === 'roll' && t > 3 && t < 18) || (k === 'spot' && t > 2 && t < 16) || (k === 'air' && t > 2 && t < 24);
    if (k === 'roll') { this.vx = t < 20 ? this.dodgeDir * 8 : this.vx * 0.6; if (t === 12) this.dir = -this.dodgeDir; }
    else if (k === 'spot') this.vx *= 0.6;
    else { this.vx *= 0.88; this.vy *= 0.88; if (t > 18) this.applyGravity(); }
    if (t >= dur) { this.dodgeInv = false; this.setState(this.ground ? 'idle' : 'air'); }
  };

  // ---------- Kante ----------
  FP.checkLedge = function () {
    if (this.ledgeCD > 0 || this.in.y > 0.5 || this.vy < 0) return;
    for (const L of Stage.ledges) {
      if (L.who && L.who !== this) continue;
      const dx = (this.x - L.x) * L.side, dy = this.y - L.y;
      if (dx > -14 && dx < 60 && dy > 40 && dy < 150) {
        this.ledge = L; L.who = this; this.setState('ledge'); this.vx = 0; this.vy = 0; this.x = L.x + L.side * 18; this.y = L.y + 98;
        this.dir = -L.side; this.jumps = this.st.jumps; this.wet = false; this.inWater = false; this.sideB = false; this.airdodge = false; this.fastfall = false; this.inv = Math.max(this.inv, 50); this.move = null;
        A('land'); return true;
      }
    }
  };
  FP.checkLedgeLight = function () { if (this.move && this.move.helpless && this.mt > 8 && this.vy >= 0) this.checkLedge(); };
  FP.ledgeControl = function (tap) {
    const i = this.in, L = this.ledge;
    this.x = L.x + L.side * 18; this.y = L.y + 98; this.vx = 0; this.vy = 0;
    if (this.t < 10) return;
    const toward = -L.side;
    if (this.pressed('jump') || tap.up) { this.leaveLedge(); this.x = L.x - L.side * 8; this.y = L.y - 10; this.vy = -this.st.jump * 1.02; this.setState('air'); A('jump'); return; }
    if (this.pressed('attack')) { this.leaveLedge(); this.x = L.x - L.side * 40; this.y = L.y; this.ground = Stage.main; this.inv = 12; this.startMove('ftilt'); this.charge = 0; return; }
    if ((i.x * toward > 0.5) || this.t > 400) { this.setState('climb'); this.inv = 20; return; }
    if (i.y > 0.5 || i.x * toward < -0.5) { this.leaveLedge(); this.ledgeCD = 40; this.setState('air'); this.jumps = Math.max(1, this.st.jumps - 1); this.vy = 1; return; }
  };
  FP.leaveLedge = function () { if (this.ledge) { this.ledge.who = null; this.ledge = null; } };

  // ---------- Physik & Kollision ----------
  FP.physics = function () {
    const st = this.state;
    if (st === 'ledge' || st === 'climb' || st === 'respawn' || st === 'dead') return;
    const oy = this.y;
    if (!this.ground && st !== 'attack' && st !== 'special' && st !== 'air' && st !== 'helpless' && st !== 'dodge') this.applyGravity();
    if (st === 'hitstun') { this.vx *= 0.975; this.vy = Math.min(this.vy + this.st.grav * 0.85, 15); }
    this.x += this.vx; this.y += this.vy;
    if (this.dropT > 0) this.dropT--;

    if (this.ground) {
      const g = this.ground;
      if (g.dx) this.x += g.dx; // bewegliche Plattform nimmt dich mit
      if (this.x < g.x0 - 2 || this.x > g.x1 + 2) { // von der Kante gelaufen
        if (st === 'attack' && this.move && this.move.slide) { /* weiter rutschen */ }
        this.ground = null; this.jumps = Math.max(0, this.st.jumps - 1);
        if (['idle', 'walk', 'run', 'crouch', 'landing', 'shield'].includes(st)) this.setState('air');
      } else { this.y = g.y; if (this.vy > 0) this.vy = 0; if (this.state === 'air' || this.state === 'helpless') this.setState('idle'); }
    } else {
      // Landung auf Plattformen
      const cand = [Stage.main].concat(this.dropT > 0 || this.in.y > 0.7 ? [] : Stage.plats);
      for (const p of cand) {
        if (this.vy >= 0 && oy <= p.y - (p.dy || 0) + 1 && this.y >= p.y && this.x >= p.x0 - 4 && this.x <= p.x1 + 4) { this.land(p); break; }
      }
      // Seiten/Unterseite der Insel
      const B = Stage.body;
      if (!this.ground && this.y > B.y0 + 2 && this.y - HH < B.y1 && this.x > B.x0 - HW && this.x < B.x1 + HW) {
        if (oy - HH >= B.y1 - 2) { this.y = B.y1 + HH; this.vy = Math.abs(this.vy) * (st === 'hitstun' ? 0.6 : 0); }
        else if (this.x < 0) { this.x = B.x0 - HW; if (st === 'hitstun') this.vx = -Math.abs(this.vx) * 0.6; }
        else { this.x = B.x1 + HW; if (st === 'hitstun') this.vx = Math.abs(this.vx) * 0.6; }
      }
    }
    this.water();
    // Blast-Zone
    const Z = Stage.blast;
    if (this.x < Z.x0 || this.x > Z.x1 || this.y > Z.y1 || this.y < Z.y0) this.ko();
  };

  // Wasser: Platschen, Auftrieb und einmal pro Flug wieder alle Sprünge. Gilt für Spieler und Bots gleich.
  FP.water = function () {
    const sea = Stage.map.T.sea, under = this.y > WATER_Y;
    if (under && !this.inWater) { this.inWater = true; splash(this.x, sea, Math.min(16, Math.abs(this.vy) + 3)); A(sea === 'lava' ? 'boom' : 'land'); }
    else if (!under && this.inWater) { this.inWater = false; if (this.y < WATER_Y - 4) splash(this.x, sea, 6); }
    if (!under) return;
    if (this.state === 'hitstun') { this.vx *= 0.96; this.vy *= 0.97; return; }
    if (!this.wet && (this.state === 'air' || this.state === 'helpless')) {
      this.wet = true; this.jumps = this.st.jumps + 1; this.sideB = false; this.airdodge = false; this.fastfall = false;
      if (this.state === 'helpless') this.setState('air');
      if (this.ai) this.ai.upB = false;
      this.vy *= 0.25; this.swim = 34;
      if (sea === 'lava') { this.damage = Math.min(999, this.damage + 8); this.dmgShake = 10; this.flash = 4; this.vy = -9; FX.text(this.x, this.y - 120, 'HEISS!', '#ffb02e', 18, 45); }
    }
    if (this.swim > 0) { this.swim--; this.vy = Math.min(this.vy, 2.2); this.vx *= 0.97; if (this.swim % 6 === 0) FX.add({ type: 'ring', x: this.x, y: WATER_Y, col: 'rgba(255,255,255,0.6)', size: 8, grow: 2, life: 16 }); }
  };
  const SEA_COL = { water: ['#ffffff', '#9fdcff', '#5aa8ee'], lava: ['#ffe96a', '#ff8a1a', '#ff4a1a'], sand: ['#fff0c0', '#e8c472', '#c8964a'], clouds: ['#ffffff', '#f4ecff', '#e0d4f8'], void: ['#ffffff', '#c07cff', '#7a5aff'] };
  function splash(x, sea, power) {
    const C = SEA_COL[sea] || SEA_COL.water, n = 8 + Math.round(power * 1.6);
    for (let k = 0; k < n; k++) { const s = (Math.random() - 0.5) * 2; FX.add({ type: 'sq', x: x + s * 22, y: WATER_Y, vx: s * (2 + power * 0.35), vy: -(2 + Math.random() * power * 0.85) * (1.2 - Math.abs(s) * 0.6), g: 0.42, drag: 0.99, col: C[(Math.random() * C.length) | 0], size: 5 + Math.random() * 8, life: 30 + Math.random() * 22 }); }
    FX.add({ type: 'ring', x, y: WATER_Y, col: C[1], size: 14, grow: 3.5, life: 20 });
    if (power > 9) Cam.shake += 3;
  }

  FP.land = function (p) {
    const st = this.state, fall = this.vy;
    // Harter Rückstoß: vom Boden abprallen statt sofort liegen bleiben
    if (st === 'hitstun' && fall > 8 && this.hitstun > 14 && (this.bounces | 0) < 2 && !this.in.shield) {
      this.bounces = (this.bounces | 0) + 1; this.y = p.y - 1; this.vy = -fall * 0.48; this.vx *= 0.8; this.hitstun -= 6; this.sq = 0.3;
      FX.dust(this.x, p.y, 12); Cam.shake += Math.min(9, fall * 0.6); A('land'); return;
    }
    this.bounces = 0; this.wet = false; this.inWater = false; this.sq = Math.min(0.34, Math.max(0, fall) * 0.022);
    if (fall > 14) { Cam.shake += 3; FX.dust(this.x, p.y, 8); }
    this.ground = p; this.y = p.y; this.vy = 0; this.jumps = this.st.jumps; this.fastfall = false; this.sideB = false; this.airdodge = false;
    if (st === 'hitstun') {
      if (this.hitstun > 10 && Math.abs(this.vx) + Math.abs(this.vy) > 2) { // Aufprall (Tech per Schild)
        if (this.in.shield) { this.hitstun = 0; this.setState('dodge'); this.dodge = 'spot'; FX.dust(this.x, this.y, 8); A('dodge'); FX.text(this.x, this.y - 120, 'TECH!', '#7fe0ff', 18, 40); return; }
      }
      this.hitstun = Math.min(this.hitstun, 18); this.setState('landing'); this.landLag = 18; FX.dust(this.x, this.y, 10); A('land'); return;
    }
    if (st === 'attack' || st === 'special') {
      const m = this.move;
      if (m && m.onLand) { m.onLand(this); this.move = null; this.landLag = m.landLag || 10; this.setState('landing'); return; }
      if (m && (m.air || m.helpless || m.landLag)) { this.move = null; this.landLag = m.landLag || 8; this.setState('landing'); FX.dust(this.x, this.y, 5); A('land'); return; }
      return;
    }
    if (st === 'helpless' || st === 'shieldbreak') { this.landLag = st === 'helpless' ? 14 : 0; this.setState(st === 'helpless' ? 'landing' : 'shieldbreak'); FX.dust(this.x, this.y, 6); A('land'); return; }
    if (st === 'dodge' && this.dodge === 'air') { this.landLag = 8; this.setState('landing'); return; }
    if (st === 'air') { this.landLag = 3; this.setState('landing'); FX.dust(this.x, this.y, 4); A('land'); }
  };

  FP.ko = function () {
    if (this.state === 'dead' || this.state === 'out') return;
    this.leaveLedge(); this.dropItem();
    const Z = Stage.blast;
    const bx = Math.max(Z.x0, Math.min(Z.x1, this.x)), by = Math.max(Z.y0, Math.min(Z.y1, this.y));
    const ang = Math.atan2(-by + Cam.y, -bx + Cam.x);
    FX.add({ type: 'beam', x: bx, y: by, ang, size: 120, col: this.color, life: 50 });
    FX.burst(bx, by, this.color, 40, 14, 14, 40);
    Cam.shake += 26; Cam.flash = 0.6; Cam.flashCol = this.color; A('ko');
    this.stocks--; this.falls++;
    const killer = (this.lastHit >= 0 && G.frame - this.lastHitT < 360) ? G.fighters[this.lastHit] : null;
    if (killer && killer !== this) { killer.kos++; killer.hype = Math.min(100, killer.hype + 25); } else this.sd++;
    emit('ko', { f: this, killer });
    this.state = 'dead'; this.t = 0; this.vx = this.vy = 0; this.x = 0; this.y = -430; this.lastHit = -1;
  };

  // ======================= Treffer =======================
  function hurt(t) { return { x0: t.x - HW, x1: t.x + HW, y0: t.y - HH, y1: t.y }; }
  function circleRect(cx, cy, r, b) { const nx = Math.max(b.x0, Math.min(cx, b.x1)), ny = Math.max(b.y0, Math.min(cy, b.y1)); return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r; }
  function canBeHit(t) { return t.alive() && t.state !== 'respawn' && t.inv <= 0 && !t.dodgeInv && !t.invisible && t.state !== 'raid'; }

  // h: {dmg, ang, bkb, kbg}, dir: Richtung des Angreifers, src: Fighter oder null
  function applyHit(att, t, h, dir, mult, hx, hy, opts) {
    opts = opts || {};
    if (t.godMode) return; // Admin: unverwundbar im Training
    mult = mult || 1;
    const pw = att ? att.st.power : 1;
    // Konter
    if (t.counter && att && att !== t && !opts.noCounter) {
      t.counter = 0; t.dir = Math.sign(att.x - t.x) || t.dir;
      FX.text(t.x, t.y - 130, 'KONTER!', '#ffe14a', 22, 50); Cam.flash = 0.4; Cam.flashCol = t.color;
      t.move = null; t.setState('attack'); t.startMove('jab'); t.mt = 6; t.inv = 30;
      applyHit(t, att, { dmg: Math.max(8, h.dmg * 1.4), ang: 40, bkb: 8, kbg: 1.15, heavy: 1 }, t.dir, 1, att.x, att.y - 50, { noCounter: 1 });
      return 'counter';
    }
    // Schild
    if (t.state === 'shield') {
      const S = t.sh();
      t.shieldHP -= h.dmg * mult * S.take; t.vx = Math.sign(t.x - hx) * Math.min(8, h.dmg * 0.5);
      t.hitlag = att ? (att.hitlag = 5) : 5; A('shield');
      FX.add({ type: 'ring', x: t.x, y: t.y - 50, col: S.col, size: 44, grow: 1, life: 8 });
      if (S.bounce && att && att !== t) { att.vx = (Math.sign(att.x - t.x) || -t.dir) * 11; if (!att.ground) att.vy = -6; FX.burst(t.x, t.y - 50, S.col, 10, 6, 8, 18); }
      if (t.shieldHP <= 0) t.breakShield();
      return 'shield';
    }
    const dmg = h.dmg * mult * (opts.noPow ? 1 : (0.85 + pw * 0.15)) * (att && att.boostT > 0 ? 1.3 : 1);
    t.damage = Math.min(999, t.damage + dmg); t.dmgShake = 14; t.flash = 6;
    const wmul = 1.45 - t.st.weight * 0.45;
    let kb = (h.bkb + h.kbg * (t.damage / 11.5) * (0.6 + 0.4 * mult) * pw) * wmul;
    if (t.state === 'crouch') kb *= 0.8;
    let a = h.ang * D2R;
    const vx = Math.cos(a) * dir, vy = -Math.sin(a);
    t.vx = vx * kb; t.vy = vy * kb;
    if (t.ground && t.vy > 0 && !h.spike) t.vy = -t.vy * 0.7;
    if (t.ground && t.vy < -1) t.ground = null;
    if (h.pull) { t.vx = (att ? att.vx : 0) * 0.9; t.vy = (att ? att.vy : -4) * 0.95; kb = 4; t.x += ((att ? att.x : hx) - t.x) * 0.25; }
    t.ground = (t.vy >= 0 && t.ground && kb < 5) ? t.ground : null;
    t.hitstun = Math.min(h.stun ? 140 : 110, kb * 2.6 * (h.stun || 1)); t.trail = kb > 11 ? 1 : 0;
    if (h.gcol) { FX.burst(hx, hy, h.gcol, 8, 5, 8, 18); if (h.stun) FX.add({ type: 'ring', x: t.x, y: t.y - 50, col: h.gcol, size: 26, grow: 3, life: 14 }); }
    t.bounces = 0; t.spinA = 0; t.move = null; t.counter = 0; t.leaveLedge(); t.fastfall = false; t.frozen = 0;
    if (t.state === 'shieldbreak') t.state = 'hitstun';
    t.setState('hitstun'); t.state = 'hitstun';
    if (t.item && kb > 8) t.dropItem();
    const lag = Math.min(18, Math.round(4 + dmg * 0.55));
    t.hitlag = lag; if (att && !opts.noAttLag) att.hitlag = lag;
    if (att && att !== t) { t.lastHit = att.idx; t.lastHitT = G.frame; att.dealt += dmg; att.hype = Math.min(100, att.hype + dmg * 0.75); }
    // Ab 110 % Schaden beim Gegner: automatischer Raid (einmal pro Leben des Gegners)
    if (att && att !== t && att.alive() && t.damage >= 110 && !t.raidMarked && !opts.noRaid) {
      t.raidMarked = true; att.hype = 100; att.raidReq = true; att.autoRaid = 90;
      FX.text(att.x, att.y - 150, 'RAID!', '#ff5fb4', 26, 70); A('hype');
    }
    t.hype = Math.min(100, t.hype + dmg * 0.3);
    const power = Math.min(10, kb / 3);
    FX.spark(hx, hy, Math.atan2(vy, vx), att ? att.color : '#fff', power);
    Cam.shake += Math.min(18, kb * 0.6);
    // Drama: Treffer, der wahrscheinlich KO bringt
    const lethal = kb > 24 || (h.spike && kb > 14 && !t.ground);
    if (lethal) {
      t.hitlag += 16; if (att) att.hitlag += 16; Cam.punch = 0.25; Cam.flash = 0.5; Cam.flashCol = '#ffffff'; A('heavy');
      FX.add({ type: 'ring', x: t.x, y: t.y - 50, col: '#fff', size: 30, grow: 12, life: 22 });
      emit('bighit', { att, t });
    } else A('hit', kb / 25);
    emit('hit', { att, t, dmg, kb });
    return 'hit';
  }
  function hitArea(att, x, y, r, h) {
    for (const t of G.fighters) {
      if (t === att || !canBeHit(t)) continue;
      if (circleRect(x, y, r, hurt(t))) applyHit(att, t, h, Math.sign(t.x - x) || 1, 1, t.x, t.y - 50, { noAttLag: 1 });
    }
  }

  function resolveHits() {
    for (const a of G.fighters) {
      if (a.hitlag > 0) continue;
      const hs = a.activeHits(); if (!hs) continue;
      for (const t of G.fighters) {
        if (t === a || !canBeHit(t) || a.hitSet.has(t)) continue;
        for (const hb of hs) {
          if (circleRect(hb.x, hb.y, hb.r, hurt(t))) {
            a.hitSet.add(t);
            const d = hb.h.ang > 90 && hb.h.ang < 270 ? a.dir : a.dir; // Winkel ist bereits relativ zur Blickrichtung
            const res = applyHit(a, t, hb.h, d, hb.mult, (hb.x + t.x) / 2, Math.max(t.y - HH, Math.min(t.y, hb.y)));
            if (res === 'hit' && a.move && a.move.air) a.fastfall = false;
            break;
          }
        }
      }
    }
  }

  // ======================= Projektile =======================
  function updateProjs() {
    for (let k = G.projs.length - 1; k >= 0; k--) {
      const p = G.projs[k]; p.t++; p.life--;
      if (p.type === 'mine') updateMine(p);
      else if (p.type === 'gift') updateGift(p);
      else {
        if (p.boomer) { if (p.t > 26) { const o = p.owner; const dx = o.x - p.x, dy = o.y - 55 - p.y, l = Math.hypot(dx, dy) || 1; p.vx += dx / l * 1.1; p.vy += dy / l * 1.1; const sp = Math.hypot(p.vx, p.vy); if (sp > 14) { p.vx *= 14 / sp; p.vy *= 14 / sp; } if (l < 30) p.life = 0; } }
        if (p.wave) p.vy = Math.sin(p.t * 0.15) * 2.4;
        p.vy += p.g || 0; p.x += p.vx; p.y += p.vy;
        if (p.glitch && p.t % 12 === 0) { p.y += (Math.random() - 0.5) * 30; FX.add({ type: 'sq', x: p.x, y: p.y, col: '#ff2bd6', size: 10, life: 10 }); }
        if (p.type === 'bolt' && p.t % 2 === 0) FX.add({ type: 'sq', x: p.x, y: p.y + (Math.random() - 0.5) * 10, col: '#fff27a', size: 6, life: 10 });
        if (p.type === 'fire' && p.t % 2 === 0) FX.add({ type: 'sq', x: p.x - Math.sign(p.vx) * 14, y: p.y + (Math.random() - 0.5) * 20, vy: -1, col: Math.random() < 0.5 ? '#ff7a1a' : '#ffd23a', size: 9, life: 14 });
        // Boden
        if (p.g && p.y > 0 && p.x > Stage.main.x0 && p.x < Stage.main.x1 && p.y < 40) {
          if (p.boom) explode(p.x, p.y - 10, p.owner, 85, { dmg: p.dmg, ang: p.ang, bkb: p.bkb, kbg: p.kbg }, p.spare);
          else FX.burst(p.x, p.y, p.type === 'snow' ? '#ffffff' : '#c98b3c', 10, 4, 7, 20);
          p.life = 0; A('land');
        }
        // Treffer
        for (const t of G.fighters) {
          if (t === p.owner || !canBeHit(t) || p.hit.has(t)) continue;
          if (circleRect(p.x, p.y, p.r, hurt(t))) {
            // Spiegel-Schild wirft Geschosse zurück
            if (t.state === 'shield' && t.sh().reflect && !p.boom) { p.owner = t; p.vx = -p.vx * 1.1; p.dir = -(p.dir || 1); p.hit = new Set(); FX.add({ type: 'ring', x: t.x, y: t.y - 50, col: '#ffffff', size: 40, grow: 2, life: 12 }); A('shield'); break; }
            if (p.boom) { explode(p.x, p.y, p.owner, 85, { dmg: p.dmg, ang: p.ang, bkb: p.bkb, kbg: p.kbg }, p.spare); p.life = 0; break; }
            p.hit.add(t);
            applyHit(p.owner, t, p, Math.sign(p.vx) || p.dir, 1, p.x, p.y, { noAttLag: 1, noPow: 1 });
            if (!p.boomer) p.life = 0;
            break;
          }
        }
        // Projektil gegen Projektil
        for (const q of G.projs) if (q !== p && q.owner !== p.owner && q.type !== 'mine' && q.life > 0 && p.life > 0 && Math.hypot(q.x - p.x, q.y - p.y) < p.r + q.r) { q.life = 0; p.life = 0; FX.burst(p.x, p.y, '#fff', 12, 6, 6, 16); A('hit', 0.1); }
        // Treffer durch Angriffe (Projektil zerstören)
        for (const f of G.fighters) { if (f === p.owner) continue; const hs = f.activeHits(); if (hs) for (const hb of hs) if (Math.hypot(hb.x - p.x, hb.y - p.y) < hb.r + p.r) { p.life = 0; FX.burst(p.x, p.y, '#fff', 8, 5, 6, 14); } }
      }
      if (p.life <= 0 || Math.abs(p.x) > 1600 || p.y > 900) G.projs.splice(k, 1);
    }
  }
  function explode(x, y, owner, r, h, spare) {
    A('boom'); Cam.shake += 22;
    FX.add({ type: 'flash', x, y, col: '#ffb02e', size: r * 1.8, life: 14 });
    FX.add({ type: 'ring', x, y, col: '#fff2b0', size: r * 0.4, grow: 7, life: 16 });
    FX.burst(x, y, '#ff6a2e', 30, 10, 14, 34); FX.burst(x, y, '#3a3a3a', 16, 5, 18, 50);
    for (const t of G.fighters) {
      if (!canBeHit(t) || (spare && t === owner)) continue;
      if (circleRect(x, y, r, hurt(t))) applyHit(owner === t ? null : owner, t, h, Math.sign(t.x - x) || 1, 1, t.x, t.y - 50, { noAttLag: 1, noPow: 1, noCounter: 1 });
    }
  }
  // Geschenk-Bombe aus der Sub-Bombe: fällt von oben, explodiert am Boden, am Gegner oder versinkt im Wasser
  function updateGift(p) {
    p.vy = Math.min(p.vy + p.g, 15); p.x += p.vx; p.y += p.vy;
    if (p.t % 3 === 0) FX.add({ type: 'sq', x: p.x + (Math.random() - 0.5) * p.r, y: p.y - p.r, vy: -1, col: ['#ff5fb4', '#ffe14a', '#5ff0ff', '#c07cff'][(p.t / 3 | 0) % 4], size: 7, life: 20 });
    let boom = false;
    for (const s of [Stage.main].concat(Stage.plats)) if (p.y >= s.y - 4 && p.y - p.vy <= s.y + 6 && p.x > s.x0 && p.x < s.x1) { p.y = s.y - 8; boom = true; }
    for (const t of G.fighters) if (t !== p.owner && canBeHit(t) && circleRect(p.x, p.y, p.r, hurt(t))) boom = true;
    if (boom) {
      explode(p.x, p.y, p.owner, p.R, { dmg: p.dmg, ang: 68, bkb: p.bkb, kbg: p.kbg }, 1); p.life = 0;
      FX.burst(p.x, p.y, '#ff5fb4', 12, 8, 10, 40); FX.burst(p.x, p.y, '#ffe14a', 12, 8, 10, 40); FX.burst(p.x, p.y, '#5ff0ff', 10, 8, 10, 40);
    } else if (p.y > WATER_Y) { splash(p.x, Stage.map.T.sea, 12); p.life = 0; }
  }
  function updateMine(p) {
    p.vy += p.g; p.x += p.vx; p.y += p.vy;
    const plats = [Stage.main].concat(Stage.plats);
    for (const s of plats) if (p.vy >= 0 && p.y >= s.y && p.y - p.vy <= s.y + 2 && p.x > s.x0 && p.x < s.x1) { p.y = s.y; p.vy = 0; p.vx = 0; }
    p.fuse--;
    let boom = p.fuse <= 0;
    if (p.t > 25) for (const t of G.fighters) if (t !== p.owner && canBeHit(t) && circleRect(p.x, p.y - 10, 26, hurt(t))) boom = true;
    if (boom) { explode(p.x, p.y - 10, p.owner, 90, { dmg: 14, ang: 70, bkb: 7, kbg: 1.0 }); p.life = 0; }
  }

  // ======================= Items =======================
  const ITEM_TYPES = ['bomb', 'drink', 'sub'];
  function spawnItem() {
    const type = ITEM_TYPES[(Math.random() * ITEM_TYPES.length) | 0];
    const M = Stage.main;
    G.items.push({ type, x: M.x0 + 60 + Math.random() * (M.x1 - M.x0 - 120), y: -700, vx: 0, vy: 0, holder: null, thrown: null, t: 0, life: 900 });
  }
  FP.nearItem = function () { return G.items.find(it => !it.holder && !it.thrown && it.type === 'bomb' && Math.abs(it.x - this.x) < 46 && Math.abs(it.y - this.y) < 60); };
  FP.pickItem = function (it) { it.holder = this; this.item = it; A('item'); this.startMove('jab'); this.move = Object.assign({}, MOVES.jab, { hits: [] }); };
  FP.dropItem = function () { if (this.item) { this.item.holder = null; this.item.vy = -4; this.item = null; } };
  FP.throwItem = function () {
    const it = this.item, i = this.in; this.item = null; it.holder = null; it.thrown = this;
    let vx = this.dir * 15, vy = -4;
    if (i.y < -0.5) { vx = this.vx * 0.5; vy = -17; } else if (i.y > 0.5) { vx = this.vx * 0.3; vy = 14; } else if (Math.abs(i.x) > 0.3) { this.dir = Math.sign(i.x); vx = this.dir * 17; vy = -3; }
    it.vx = vx; it.vy = vy; it.x = this.x + this.dir * 20; it.y = this.y - 70;
    this.startMove('jab'); this.move = Object.assign({}, MOVES.jab, { hits: [] }); A('swing');
  };
  function updateItems(settings) {
    if (settings.items && G.frame % 600 === 300 && G.items.length < 3) spawnItem();
    for (let k = G.items.length - 1; k >= 0; k--) {
      const it = G.items[k]; it.t++; it.life--;
      if (it.holder) { const h = it.holder; it.x = h.x + h.dir * 26; it.y = h.y - 50; if (!h.alive()) it.holder = null; continue; }
      it.vy = Math.min(it.vy + 0.45, 9); it.x += it.vx; it.y += it.vy;
      if (!it.thrown) it.vx *= 0.9;
      let landed = false;
      for (const s of [Stage.main].concat(Stage.plats)) if (it.vy >= 0 && it.y >= s.y && it.y - it.vy <= s.y + 2 && it.x > s.x0 && it.x < s.x1) { it.y = s.y; it.vy = 0; landed = true; }
      if (it.thrown) {
        let boom = landed;
        for (const t of G.fighters) if (t !== it.thrown && canBeHit(t) && circleRect(it.x, it.y - 12, 22, hurt(t))) boom = true;
        if (boom) { explode(it.x, it.y - 12, it.thrown, 100, { dmg: 17, ang: 65, bkb: 8, kbg: 1.1 }); it.life = 0; }
      } else if (it.type !== 'bomb') {
        for (const t of G.fighters) if (t.alive() && t.state !== 'respawn' && circleRect(it.x, it.y - 14, 24, hurt(t))) {
          if (it.type === 'drink') { t.damage = Math.max(0, t.damage - 25); A('heal'); FX.text(t.x, t.y - 130, '-25%', '#5ff08a', 20, 50); FX.burst(t.x, t.y - 50, '#5ff08a', 16, 4, 7, 30); emit('drink', { f: t }); }
          else { t.hype = Math.min(100, t.hype + 45); A('hype'); FX.text(t.x, t.y - 130, 'NEUER SUB!', '#c07cff', 18, 60); FX.burst(t.x, t.y - 50, '#c07cff', 22, 6, 8, 34); emit('sub', { f: t }); }
          it.life = 0; break;
        }
      }
      if (it.type === 'bomb' && !it.thrown && it.life < 1) { explode(it.x, it.y - 12, null, 90, { dmg: 14, ang: 65, bkb: 7, kbg: 1.0 }); }
      if (it.life <= 0 || it.y > 900) G.items.splice(k, 1);
    }
  }

  // ======================= RAID =======================
  FP.startRaid = function () {
    this.hype = 0; this.move = null; this.setState('raid'); this.inv = 999; A('raid');
    Cam.flash = 0.7; Cam.flashCol = this.color; Cam.punch = 0.2;
    const d = this.dir;
    const crowd = Array.from({ length: 34 }, (_, i) => ({ dx: -i * 26 - Math.random() * 30, dy: -Math.random() * 380, ph: Math.random() * 6, col: ['#ff5f8a', '#5fd1ff', '#ffe14a', '#8aff5f', '#c07cff', '#ff9d4a', '#ffffff'][i % 7], head: ['#f0b88a', '#c88a5a', '#8a5a3a', '#f3d2b0'][i % 4], sign: i % 5 === 0 ? ['W', 'GG', 'POG', '<3', 'HYPE'][(i / 5) % 5 | 0] : null }));
    G.raids.push({ owner: this, dir: d, x: d > 0 ? Stage.main.x0 - 500 : Stage.main.x1 + 500, t: 0, wait: RAID_WARN, crowd, caught: new Map(), passed: new Set() });
    emit('raid', { f: this });
  };
  function updateRaids() {
    for (let k = G.raids.length - 1; k >= 0; k--) {
      const R = G.raids[k];
      if (R.wait > 0) { R.wait--; if (R.wait % 20 === 10) A('count', 1); Cam.shake = Math.max(Cam.shake, 2.5); if (R.wait === 0) A('raid'); continue; } // Vorwarnung
      R.t++; R.x += R.dir * 13;
      if (R.t > 4) R.owner.inv = Math.max(R.owner.inv, 2);
      for (const t of G.fighters) {
        if (t === R.owner || !t.alive() || t.state === 'respawn') continue;
        const c = R.caught.get(t);
        if (!c && !R.passed.has(t) && Math.abs(t.x - R.x) < 70 && t.y > -520 && t.y < 140 && !t.dodgeInv) {
          if (t.state === 'shield') { // Schild gegen Raid
            R.passed.add(t);
            if (t.t <= 12) { t.inv = Math.max(t.inv, 20); FX.text(t.x, t.y - 140, 'AUSGEWICHEN!', '#5ff0ff', 22, 60); FX.burst(t.x, t.y - 50, '#5ff0ff', 18, 5, 8, 26); A('select'); }
            else { t.shieldHP = Math.max(0, t.shieldHP - 25); t.damage += 6; t.dmgShake = 8; t.vx = R.dir * 6; FX.text(t.x, t.y - 140, 'GEBLOCKT!', '#ffe14a', 20, 55); A('hit', 0.4); }
            continue;
          }
          R.caught.set(t, { n: 0 }); t.inv = 0;
        }
        if (c) {
          c.n++;
          t.x += (R.x + R.dir * 10 - t.x) * 0.5; t.y += ((Math.min(t.y, -40)) - t.y) * 0.2; t.vx = 0; t.vy = 0; t.ground = null; t.leaveLedge();
          t.setState('hitstun'); t.hitstun = 10; t.move = null;
          if (c.n % 7 === 0) { t.damage += 2; t.dmgShake = 8; t.flash = 3; A('hit', 0.15); FX.spark(t.x, t.y - 50, Math.random() * 6, R.owner.color, 2); R.owner.dealt += 2; }
        }
      }
      const end = R.dir > 0 ? R.x > Stage.main.x1 + 120 : R.x < Stage.main.x0 - 120;
      if (end || R.t > 170) {
        for (const [t] of R.caught) { t.inv = 0; t.dodgeInv = false; applyHit(R.owner, t, { dmg: 12, ang: 48, bkb: 14, kbg: 1.25 }, R.dir, 1, t.x, t.y - 50, { noAttLag: 1, noCounter: 1 }); }
        R.owner.inv = 40; G.raids.splice(k, 1);
      }
    }
  }

  // ======================= Abklingzeiten & ULTRA-Angriffe =======================
  const ULTRA_START = 600; // Ultra lädt sich am Anfang 10 Sekunden lang auf
  const SPEC_CD = { snow: 1.4, bubble: 3.2, bolt: 2.6, star: 3, boomer: 3, arrow: 3.4, fire: 4.2, tnt: 6, lob: 3, heart: 3.2, cube: 3, pad: 3.4 };
  function specCD(kit) { return Math.round((SPEC_CD[kit] || 3) * 60); }
  const ULTRAS = {
    wave: { name: 'Hype-Welle', cd: 1500, col: '#ff5fb4' },
    freeze: { name: 'Eiszeit', cd: 1680, col: '#9fe8ff' },
    quake: { name: 'Erdbeben', cd: 1680, col: '#e0a050' },
    tornado: { name: 'Tornado', cd: 1800, col: '#c8f0ff' },
    laser: { name: 'Mega-Laser', cd: 1800, col: '#ff3dd0' },
    meteor: { name: 'Meteoritenregen', cd: 2100, col: '#ff7a1a' }
  };
  const foesOf = f => G.fighters.filter(t => t !== f && canBeHit(t));
  const hover = f => { if (!f.ground) { f.vy *= 0.75; f.vx *= 0.9; } };
  const armsUp = t => ({ na: 2.9, fa: -2.9, lean: -0.1, head: -0.2 });
  const ULTRA_MOVES = {
    wave: () => ({ dur: 40, noGrav: 1, anim: armsUp, onFrame(f, t) {
      hover(f);
      if (t === 12) {
        A('boom'); Cam.shake += 18;
        for (let k = 0; k < 3; k++) FX.add({ type: 'ring', x: f.x, y: f.y - 50, col: k ? '#ffe14a' : '#ff5fb4', size: 20 + k * 20, grow: 9 - k * 2, life: 22 });
        FX.burst(f.x, f.y - 50, '#ff5fb4', 30, 12, 10, 30);
        hitArea(f, f.x, f.y - 50, 200, { dmg: 13, ang: 55, bkb: 8, kbg: 0.95 });
      }
    } }),
    freeze: () => ({ dur: 36, noGrav: 1, anim: armsUp, onFrame(f, t) {
      hover(f);
      if (t === 10) {
        A('zap'); Cam.flash = 0.5; Cam.flashCol = '#bff4ff';
        for (const o of foesOf(f)) {
          if (applyHit(f, o, { dmg: 6, ang: 80, bkb: 1, kbg: 0 }, Math.sign(o.x - f.x) || 1, 1, o.x, o.y - 50, { noAttLag: 1, noCounter: 1 }) === 'hit') {
            o.frozen = 130; o.vx = 0; o.vy = 0; o.hitlag = 0;
            FX.burst(o.x, o.y - 50, '#bff4ff', 18, 6, 9, 26);
          }
        }
      }
    } }),
    quake: () => ({ dur: 44, noGrav: 1, anim: t => ({ nl: 1.1, fl: 1.0, na: 2.6, fa: 2.4, lean: 0.25 }), onFrame(f, t) {
      hover(f);
      if (t === 14) {
        A('heavy'); Cam.shake += 34;
        const M = Stage.main;
        for (let x = M.x0; x <= M.x1; x += 60) FX.dust(x, M.y, 2);
        for (const o of foesOf(f)) if (o.ground || o.y > -90) applyHit(f, o, { dmg: 13, ang: 88, bkb: 9, kbg: 0.9 }, Math.sign(o.x - f.x) || 1, 1, o.x, o.y - 20, { noAttLag: 1, noCounter: 1 });
      }
    } }),
    tornado: () => ({ dur: 90, noGrav: 1, anim: t => ({ na: 1.6, fa: -1.6, nl: 0.3, fl: -0.3, spin: t * Math.PI * 14 }), onFrame(f, t) {
      hover(f); f.inv = Math.max(f.inv, 2);
      if (t % 2 === 0) { const a = t * 0.5; FX.add({ type: 'sq', x: f.x + Math.cos(a) * 80, y: f.y - 20 - (t % 30) * 5, vx: -Math.sin(a) * 4, col: 'rgba(220,245,255,0.8)', size: 10, life: 16 }); }
      if (t % 12 === 0) A('swing');
      for (const o of foesOf(f)) {
        const dx = f.x - o.x, dy = (f.y - 40) - o.y;
        if (Math.hypot(dx, dy) > 280) continue;
        if (t < 84) {
          if (t % 10 === 0) applyHit(f, o, { dmg: 2, ang: 90, bkb: 2, kbg: 0 }, Math.sign(-dx) || 1, 1, o.x, o.y - 50, { noAttLag: 1, noCounter: 1 });
          o.x += dx * 0.07; o.y += dy * 0.05;
        } else if (t === 84) applyHit(f, o, { dmg: 9, ang: 70, bkb: 10, kbg: 1.05 }, Math.sign(-dx) || 1, 1, o.x, o.y - 50, { noAttLag: 1, noCounter: 1 });
      }
    } }),
    laser: () => ({ dur: 70, noGrav: 1, anim: t => ({ na: 1.55, fa: 1.45, lean: -0.1 }), onFrame(f, t) {
      hover(f); f.vx *= 0.5;
      if (t < 15 && t % 2 === 0) FX.add({ type: 'sq', x: f.x + f.dir * 40 + (Math.random() - 0.5) * 120, y: f.y - 55 + (Math.random() - 0.5) * 120, col: '#ff3dd0', size: 8, life: 10 });
      if (t === 15) { A('zap'); Cam.shake += 14; }
      if (t >= 15 && t <= 60 && t % 5 === 0) {
        const fin = t === 60;
        for (const o of foesOf(f)) {
          const along = (o.x - f.x) * f.dir;
          if (along > -10 && along < 1150 && Math.abs((o.y - 50) - (f.y - 55)) < 70)
            applyHit(f, o, fin ? { dmg: 9, ang: 30, bkb: 9, kbg: 1.05 } : { dmg: 2.5, ang: 20, bkb: 2.5, kbg: 0.05 }, f.dir, 1, o.x, f.y - 55, { noAttLag: 1, noCounter: 1 });
        }
      }
    } }),
    meteor: () => ({ dur: 40, noGrav: 1, anim: armsUp, onFrame(f, t) {
      hover(f);
      if (t >= 8 && t <= 32 && t % 3 === 2) {
        const fs = foesOf(f), M = Stage.main;
        const tx = fs.length && Math.random() < 0.6 ? fs[(Math.random() * fs.length) | 0].x + (Math.random() - 0.5) * 120 : M.x0 + Math.random() * (M.x1 - M.x0);
        G.projs.push({ type: 'meteor', owner: f, spare: 1, x: tx - 160, y: -950, vx: 3, vy: 10, g: 0.3, life: 220, r: 24, dmg: 9, ang: 70, bkb: 7, kbg: 0.9, boom: 1, max: 99, hit: new Set(), dir: 1, t: 0 });
        if (t % 6 === 2) A('shoot');
      }
    } })
  };
  FP.doUltra = function () {
    if (this.item) return false;
    const free = (this.freeUlt | 0) > 0;
    if (this.cd.ul > 0 && !free) { emit('cooldown', { f: this, k: 'ul' }); return false; }
    const kind = this.ultraKind(), U = ULTRAS[kind];
    if (free) { this.freeUlt--; this.setCD('ul', this.freeUlt > 0 ? 40 : U.cd); } else this.setCD('ul', U.cd);
    A('raid'); Cam.flash = 0.45; Cam.flashCol = U.col; Cam.shake += 8;
    FX.text(this.x, this.y - 150, U.name.toUpperCase() + '!', U.col, 20, 60);
    FX.add({ type: 'ring', x: this.x, y: this.y - 50, col: U.col, size: 30, grow: 8, life: 20 });
    this.inv = Math.max(this.inv, 20);
    const mv = ULTRA_MOVES[kind](); mv.noSwing = 1; mv.air = false; mv.landLag = 0;
    this.startMove('ultra_' + kind, mv); this.state = 'special';
    emit('ultra', { f: this, kind });
    return true;
  };

  // ======================= Schritt =======================
  // ======================= SUB-BOMBE =======================
  // Nicht in jeder Runde: zufällig ein Zeitpunkt nach 20 Sekunden, dann bekommt ein zufälliger Kämpfer eine Sub-Bombe.
  const BOMBS = [[5, 34], [10, 26], [25, 20], [50, 13], [100, 7]];
  // Je größer die Sub-Bombe, desto mehr und desto stärkere Bomben fallen auf die anderen
  const RAIN = { 5: [3, 7, 62, 4.5, 0.6], 10: [4, 9, 70, 5, 0.7], 25: [6, 11, 80, 6, 0.8], 50: [7, 12, 95, 7, 0.9], 100: [10, 13, 115, 8, 1.0] }; // Anzahl, Schaden, Radius, Rückstoß
  const SUB_SHOW = 140;
  function updateSub() {
    const B = G.sub; if (!B) return;
    B.t++;
    if (B.t === 8 || B.t === 22) Cam.shake += B.n >= 50 ? 16 : 9;
    if (B.t > 95 && B.left > 0 && (B.t - 96) % B.gap === 0) {
      B.left--;
      const foes = G.fighters.filter(o => o !== B.f && o.alive() && o.state !== 'out' && o.state !== 'respawn');
      if (foes.length) {
        const o = foes[B.left % foes.length], C = RAIN[B.n], M = Stage.main;
        const x = Math.max(M.x0 + 20, Math.min(M.x1 - 20, o.x + o.vx * 10 + (Math.random() - 0.5) * 190));
        G.projs.push({ type: 'gift', owner: B.f, x, y: -900, vx: 0, vy: 4, g: 0.2, life: 260, r: 16 + C[2] * 0.12, R: C[2], dmg: C[1], bkb: C[3], kbg: C[4], hit: new Set(), dir: 1, t: 0 });
      }
    }
    if (B.t > SUB_SHOW && B.left <= 0) G.sub = null;
  }
  function planBomb() {
    if (G.noEvents || G.fighters.length < 2 || Math.random() > 0.4) return -1;
    return 1200 + ((Math.random() * 3000) | 0);
  }
  function subBomb() {
    const alive = G.fighters.filter(f => f.alive() && f.state !== 'out');
    if (alive.length < 2) return;
    const f = alive[(Math.random() * alive.length) | 0];
    let r = Math.random() * 100, n = 5; for (const [k, w] of BOMBS) { if (r < w) { n = k; break; } r -= w; }
    const small = ['shield', 'heal', 'ultnow'], all = ['ultnow', 'ult3', 'raid', 'power', 'shield', 'heal'];
    const pool = n <= 10 ? small : all, cnt = n >= 100 ? 3 : n >= 50 ? 2 : 1, got = [];
    if (n >= 100) got.push('ult3', 'raid');
    while (got.length < cnt) { const e = pool[(Math.random() * pool.length) | 0]; if (!got.includes(e)) got.push(e); }
    const names = [];
    for (const e of got) {
      if (e === 'ultnow') { f.cd.ul = 0; names.push('Ultra bereit'); }
      if (e === 'ult3') { f.cd.ul = 0; f.freeUlt = 3; names.push('3x Ultra'); }
      if (e === 'raid') { f.hype = 100; f.raidReq = true; f.autoRaid = 120; names.push('RAID'); }
      if (e === 'power') { f.boostT = 600; names.push('+30 % Schaden'); }
      if (e === 'shield') { f.shieldHP = f.sh().max; f.cd.sh = 0; f.inv = Math.max(f.inv, 90); names.push('Schutzschild'); }
      if (e === 'heal') { f.damage = Math.max(0, f.damage - (n >= 25 ? 40 : 20)); names.push('-' + (n >= 25 ? 40 : 20) + ' % Schaden'); }
    }
    A('hype'); A('boom'); Cam.flash = 0.6; Cam.flashCol = '#c07cff'; Cam.shake += n >= 50 ? 20 : 12;
    G.sub = { f, n, t: 0, left: RAIN[n][0], gap: n >= 50 ? 13 : 20, fx: names };
    FX.text(f.x, f.y - 150, names.join(' + '), '#ffe14a', 18, 110);
    for (let k = 0; k < (n >= 50 ? 4 : 2); k++) FX.burst(f.x + (Math.random() - 0.5) * 120, f.y - 80 - Math.random() * 60, ['#ff5fb4', '#ffe14a', '#5ff0ff', '#c07cff'][k % 4], 26, 7, 10, 40);
    emit('subbomb', { f, n, fx: names });
  }
  function step(settings) {
    if (G.frame <= 0 || G.bombPlan === undefined) { G.bombPlan = planBomb(); G.sub = null; }
    G.frame++;
    if (G.frame === G.bombPlan) subBomb();
    updateSub();
    for (const f of G.fighters) if (f.boostT > 0) { f.boostT--; if (f.boostT % 10 === 0) FX.spark(f.x, f.y - 60, Math.random() * 6, '#ff5a3a', 1); }
    SF.World.updateStage(G.frame);
    for (const f of G.fighters) f.update();
    resolveHits();
    updateProjs(); updateItems(settings); updateRaids();
    for (const f of G.fighters) { f.pin = Object.assign({}, f.in); if (f.state !== 'attack' && f.state !== 'special') f.counter = 0; if (f.state !== 'dodge') f.dodgeInv = false; if (f.inv >= 999 && f.state !== 'respawn' && f.state !== 'raid') f.inv = 60; }
  }

  SF.Engine = { SUB_SHOW, subBomb, WATER_Y, RAID_WARN, Fighter, step, G, S_SCALE, HW, HH, explode, spawnItem, specCD, ULTRAS, ULTRA_START, blankIn };
})(window.SF);
