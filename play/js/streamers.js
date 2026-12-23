// Stream Fighter – Deutsche Streamer mit ihren Minecraft-Skins. Inoffizielles Fan-Spiel, nicht mit den Streamern verbunden.
// Die Skins liegen im Ordner streamers/ (geladen vom offiziellen Minecraft-Texturserver).
// Seit 1.9.6 auch in der öffentlichen Version (Entscheidung von Mo, 23.12.2026). Will ein Streamer nicht dabei sein: Zeile in LIST und sein Bild löschen.
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const L = (weight, run, air, jump, grav, fall, jumps, power) => ({ weight, run, air, jump, grav, fall, jumps, power });
  const LIST = [
    { id: 'paluten', name: 'Paluten', mc: 'Paluten', color: '#ff8a2a', st: L(1.05, 7.6, 5.0, 14.8, 0.62, 12.5, 2, 1.06), nb: 'lob', up: 'rocket', down: 'pound', fb: { skin: '#e8a060', hair: '#ff8a2a', shirt: '#7a2a20', pants: '#222222' } },
    { id: 'glp', name: 'GermanLetsPlay', mc: 'GermanLetsPlay', color: '#3a8aff', st: L(0.98, 7.9, 5.3, 15.2, 0.6, 12, 2, 1.0), nb: 'bubble', up: 'teleport', down: 'counter', fb: { skin: '#f0f0f0', shirt: '#1a2a6a', stripe: '#3a8aff', pants: '#151515', mask: '#f4f4f4', maskEyes: '#111111' } },
    { id: 'zombey', name: 'Zombey', mc: 'Zombey', color: '#4cd05a', st: L(1.0, 7.4, 5.0, 14.6, 0.64, 13, 2, 1.04), nb: 'cube', up: 'spin', down: 'bomb', fb: { skin: '#5aa04a', shirt: '#2a8aa0', pants: '#3a3aa0' } },
    { id: 'maudado', name: 'Maudado', mc: 'maudado', color: '#ff9ad0', st: L(0.86, 8.0, 5.8, 15.2, 0.56, 10.8, 2, 0.96), nb: 'heart', up: 'spin', down: 'counter', fb: { skin: '#f3c4a2', hair: '#ffd27a', hairLong: 1, shirt: '#ffffff', pants: '#5a8ad0' } },
    { id: 'hugo', name: 'LetsHugo', mc: 'LetsHugoTV', color: '#ffd21f', st: L(0.9, 8.8, 5.6, 15.6, 0.64, 12.8, 2, 0.95), nb: 'bolt', up: 'teleport', down: 'counter', fb: { skin: '#f0c090', hair: '#ffd21f', shirt: '#2a2a2a', pants: '#2a2a2a', headset: '#111111' } },
    { id: 'gomme', name: 'GommeHD', mc: 'GommeHD', color: '#36c2ff', st: L(1.08, 7.2, 4.8, 14.4, 0.62, 12.5, 2, 1.08), nb: 'star', up: 'rocket', down: 'pound', fb: { skin: '#e8b090', hair: '#4a2a1a', shirt: '#36c2ff', pants: '#222222' } },
    { id: 'dner', name: 'Dner', mc: 'Dner', color: '#c8d2e2', st: L(1.02, 7.5, 5.1, 14.8, 0.62, 12.5, 2, 1.03), nb: 'boomer', up: 'rocket', down: 'counter', fb: { skin: '#c89070', hair: '#3a2214', shirt: '#4a5a7a', pants: '#a8b8d0' } },
    { id: 'papaplatte', name: 'Papaplatte', mc: 'Papaplatte', color: '#ff4a2a', st: L(0.97, 8.2, 5.2, 15, 0.66, 13.5, 2, 1.07), nb: 'pad', up: 'spin', down: 'pound', fb: { skin: '#d03020', shirt: '#ff4a2a', pants: '#ffb02e', mask: '#c02a1a', maskEyes: '#111111' } },
    { id: 'basti', name: 'BastiGHG', mc: 'BastiGHG', color: '#9aa6ff', st: L(0.95, 8.0, 5.4, 15.4, 0.6, 12, 3, 0.98), nb: 'star', up: 'teleport', down: 'bomb', fb: { skin: '#d8d8e8', hair: '#1a2a4a', shirt: '#111111', pants: '#111111' } },
    { id: 'trymacs', name: 'Trymacs', mc: 'trymacs', color: '#ff7a1a', st: L(1.2, 6.6, 4.4, 13.8, 0.62, 12.5, 2, 1.14), nb: 'lob', up: 'rocket', down: 'pound', fb: { skin: '#ff7a1a', shirt: '#2a6ad0', pants: '#ff7a1a' } },
    // Neu (Dez. 2026): Skins werden über den Minecraft-Namen geladen
    { id: 'rewinside', name: 'Rewi', mc: 'rewinside', color: '#3aa0ff', st: L(0.92, 7.2, 5.1, 14.9, 0.62, 12.5, 2, 0.98), nb: 'lob', up: 'rocket', down: 'pound', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#3aa0ff', pants: '#2a2a3a' } },
    { id: 'stegi', name: 'Stegi', mc: 'ByStegi', color: '#ffd21f', st: L(0.98, 7.5, 5.1, 14.9, 0.62, 12.5, 2, 1.02), nb: 'bubble', up: 'teleport', down: 'counter', fb: { skin: '#f0c8a0', hair: '#e8c060', shirt: '#ffd21f', pants: '#2a3a6a' } },
    { id: 'bergmann', name: 'HerrBergmann', mc: 'HerrBergmann', color: '#4cd05a', st: L(1.04, 7.8, 5.1, 14.9, 0.62, 12.5, 2, 1.06), nb: 'cube', up: 'spin', down: 'bomb', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#4cd05a', pants: '#2a2a3a' } },
    { id: 'spark', name: 'SparkofPhoenix', mc: 'SparkofPhoenix', color: '#ff6a1f', st: L(1.10, 8.1, 5.1, 14.9, 0.62, 12.5, 2, 0.98), nb: 'star', up: 'rocket', down: 'pound', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#ff6a1f', pants: '#2a2a3a' } },
    { id: 'benx', name: 'Benx', mc: 'Benx', color: '#c07cff', st: L(0.92, 8.4, 5.1, 14.9, 0.62, 12.5, 2, 1.02), nb: 'heart', up: 'spin', down: 'counter', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#c07cff', pants: '#2a2a3a' } },
    { id: 'earliboy', name: 'Earliboy', mc: 'Earliboy', color: '#ff5fb4', st: L(0.98, 7.2, 5.1, 14.9, 0.62, 12.5, 2, 1.06), nb: 'bolt', up: 'teleport', down: 'bomb', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#ff5fb4', pants: '#2a2a3a' } },
    { id: 'taddl', name: 'Taddl', mc: 'Taddl', color: '#1fe0c8', st: L(1.04, 7.5, 5.1, 14.9, 0.62, 12.5, 2, 0.98), nb: 'boomer', up: 'rocket', down: 'counter', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#1fe0c8', pants: '#2a2a3a' } },
    { id: 'ardy', name: 'Ardy', mc: 'Ardymon', color: '#ff3b3b', st: L(1.10, 7.8, 5.1, 14.9, 0.62, 12.5, 2, 1.02), nb: 'pad', up: 'spin', down: 'pound', fb: { skin: '#e8b890', hair: '#2a1a10', shirt: '#ff3b3b', pants: '#1a1a2a' } },
    { id: 'unge', name: 'Unge', mc: 'ungespielt', file: 'ungespielt', draw: 'unge', color: '#9aa6ff', st: L(0.92, 8.1, 5.1, 14.9, 0.62, 12.5, 2, 1.06), nb: 'star', up: 'teleport', down: 'bomb', fb: { skin: '#f0c8a0', hair: '#c89a50', shirt: '#9aa6ff', pants: '#2a2a3a' } },
    { id: 'sturmwaffel', name: 'Sturmwaffel', mc: 'Sturmwaffel', color: '#ffb02e', st: L(0.98, 8.4, 5.1, 14.9, 0.62, 12.5, 2, 0.98), nb: 'lob', up: 'rocket', down: 'counter', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#ffb02e', pants: '#2a2a3a' } },
    // Neu (Dez. 2026, Teil 2)
    { id: 'clym', name: 'Clym', mc: 'Clym', color: '#5ff0ff', st: L(0.92, 7.3, 5.1, 14.9, 0.62, 12.5, 2, 0.98), nb: 'lob', up: 'rocket', down: 'pound', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#5ff0ff', pants: '#2a2a3a' } },
    { id: 'castcrafter', name: 'CastCrafter', mc: 'CastCrafter', color: '#ff7a1a', st: L(0.97, 7.6, 5.1, 14.9, 0.62, 12.5, 2, 1.02), nb: 'bubble', up: 'teleport', down: 'counter', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#ff7a1a', pants: '#2a2a3a' } },
    { id: 'chaosflo', name: 'Chaosflo44', mc: 'Chaosflo44', file: 'Chaosflo44', draw: 'melone', color: '#ff3b8a', st: L(1.02, 7.9, 5.1, 14.9, 0.62, 12.5, 2, 1.06), nb: 'cube', up: 'spin', down: 'bomb', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#ff3b8a', pants: '#2a2a3a' } },
    { id: 'baumblau', name: 'BaumBlau', mc: 'BaumBlau', color: '#3a7aff', st: L(1.07, 8.2, 5.1, 14.9, 0.62, 12.5, 2, 0.98), nb: 'star', up: 'rocket', down: 'pound', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#3a7aff', pants: '#2a2a3a' } },
    { id: 'abgegrieft', name: 'Abgegrieft', mc: 'Abgegrieft', color: '#8aff5a', st: L(0.92, 8.5, 5.1, 14.9, 0.62, 12.5, 2, 1.02), nb: 'heart', up: 'teleport', down: 'counter', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#8aff5a', pants: '#2a2a3a' } },
    { id: 'gamerstime', name: 'Gamerstime', mc: 'Gamerstime', color: '#ffd84a', st: L(0.97, 7.3, 5.1, 14.9, 0.62, 12.5, 2, 1.06), nb: 'bolt', up: 'spin', down: 'bomb', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#ffd84a', pants: '#2a2a3a' } },
    { id: 'wichtiger', name: 'Wichtiger', mc: 'Wichtiger', color: '#c07cff', st: L(1.02, 7.6, 5.1, 14.9, 0.62, 12.5, 2, 0.98), nb: 'boomer', up: 'rocket', down: 'pound', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#c07cff', pants: '#2a2a3a' } },
    { id: 'lpmitkev', name: 'LPmitKev', mc: 'LPmitKev', color: '#ff5a3a', st: L(1.07, 7.9, 5.1, 14.9, 0.62, 12.5, 2, 1.02), nb: 'pad', up: 'teleport', down: 'counter', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#ff5a3a', pants: '#2a2a3a' } },
    { id: 'icrimax', name: 'iCrimax', mc: 'iiCrimax', color: '#1fe0c8', st: L(0.92, 8.2, 5.1, 14.9, 0.62, 12.5, 2, 1.06), nb: 'star', up: 'spin', down: 'bomb', fb: { skin: '#e2b08e', hair: '#3a2a1a', shirt: '#1fe0c8', pants: '#2a2a3a' } },
    { id: 'reved', name: 'Reved', mc: 'Reved', color: '#ff9ad0', st: L(0.97, 8.5, 5.1, 14.9, 0.62, 12.5, 2, 0.98), nb: 'lob', up: 'rocket', down: 'pound', fb: { skin: '#f3d0b0', hair: '#1a1014', hairLong: 1, shirt: '#ff9ad0', pants: '#2a2a3a' } },
  ];
  const SLIM = { maudado: true, trymacs: true };

  // Nachgemalte Skins (Vorbild: eigene YouTube-Vorschaubilder). Liegt streamers/<file>.png da, wird die genommen.
  function drawn(kind) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const B = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
    const tex = (X, Y, w, h, fn) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) B(X + i, Y + j, 1, 1, fn(i, j)); };
    const LIMB = [[40, 16], [32, 48], [0, 16], [16, 48]]; // rechter Arm, linker Arm, rechtes Bein, linkes Bein
    if (kind === 'unge') { // grüner Kapuzen-Anzug, braune Haare, rotes Tuch
      const G = (i, j) => (i % 4 === 3 || j % 4 === 3) ? '#5f9461' : rnd() < 0.2 ? '#73a874' : '#6ba06c';
      tex(8, 0, 16, 8, G); tex(0, 8, 32, 8, G); tex(20, 16, 16, 4, G); tex(16, 20, 24, 12, G);
      LIMB.forEach(([X, Y]) => { tex(X + 4, Y, 8, 4, G); tex(X, Y + 4, 16, 12, G); });
      B(9, 10, 6, 5, '#f0c8a4'); B(9, 10, 6, 1, '#7a5426'); B(9, 11, 1, 1, '#7a5426'); B(12, 10, 2, 1, '#8f6632');
      B(10, 12, 1, 1, '#2a2622'); B(13, 12, 1, 1, '#2a2622'); B(9, 14, 6, 1, '#b01e1e'); B(9, 13, 1, 1, '#ffffff'); B(14, 13, 1, 1, '#ffffff'); B(8, 15, 8, 1, '#8f1818');
      B(24, 20, 1, 8, '#b9bdb9'); B(23, 20, 1, 2, '#86b487');
      LIMB.slice(0, 2).forEach(([X, Y]) => { B(X, Y + 15, 16, 1, '#f0c8a4'); B(X + 8, Y, 4, 4, '#f0c8a4'); });
      LIMB.slice(2).forEach(([X, Y]) => { B(X + 4, Y + 15, 1, 1, '#ffffff'); B(X + 6, Y + 15, 1, 1, '#ffffff'); });
    } else { // Melonen-Kopf mit Brille, grünes T-Shirt, hellgrüne Hose
      const SK = ['#c9b83a', '#b3a12c', '#d6c64a', '#9c8c22'], M = (i, j) => SK[(i * 3 + (rnd() < 0.15 ? 1 : 0)) % 4];
      const T = (i, j) => rnd() < 0.25 ? '#00a808' : '#00c40a', P = (i, j) => rnd() < 0.12 ? '#66d868' : '#70e672';
      tex(8, 0, 16, 8, M); tex(0, 8, 32, 8, M);
      B(9, 10, 2, 2, '#0a7a1e'); B(13, 10, 2, 2, '#0a7a1e'); B(10, 10, 1, 1, '#05400e'); B(13, 10, 1, 1, '#05400e'); B(8, 10, 1, 1, '#0a5a16'); B(15, 10, 1, 1, '#0a5a16'); B(11, 10, 2, 1, '#0a5a16');
      B(9, 13, 6, 1, '#0a8a20'); B(10, 14, 4, 1, '#0a8a20');
      tex(20, 16, 8, 4, T); tex(28, 16, 8, 4, P); tex(16, 20, 24, 12, T); B(23, 20, 2, 1, '#c9b83a'); B(22, 20, 1, 1, '#008806'); B(25, 20, 1, 1, '#008806'); B(23, 21, 2, 1, '#008806');
      LIMB.slice(0, 2).forEach(([X, Y]) => { tex(X + 4, Y, 4, 4, T); tex(X + 8, Y, 4, 4, M); tex(X, Y + 4, 16, 4, T); tex(X, Y + 8, 16, 8, M); });
      LIMB.slice(2).forEach(([X, Y]) => { tex(X + 4, Y, 4, 4, P); tex(X, Y + 4, 16, 10, P); B(X, Y + 14, 16, 2, '#6a6a6a'); B(X + 8, Y, 4, 4, '#5a5a5a'); B(X + 5, Y + 9, 2, 1, '#3fa045'); });
    }
    return c;
  }

  LIST.forEach((s, i) => {
    if (!s.tag) s.tag = ['paluten', 'glp', 'zombey', 'maudado'].includes(s.id) ? 'Freedom Squad' : 'Streamer';
    s.real = true;
    s.bio = s.mc ? 'Kämpft mit dem Minecraft-Skin von ' + s.mc + '.' : s.draw ? 'Skin nach dem Vorbild von ' + s.name + ' gemalt.' : 'Selbst gemalter Skin, bis der richtige Minecraft-Name feststeht.';
    // Platzhalter, bis der echte Skin geladen ist
    s.skinObj = s.draw ? SF.Skins.makeSkin(drawn(s.draw), { slim: false }) : SF.Skins.makeSkin(SF.Skins.paintHuman(s.fb, 500 + i * 131), { slim: !!s.fb.hairLong });
  });

  // Skins aus dem Ordner streamers/ laden; fehlt ein Bild, bleibt der gemalte Platzhalter
  SF.loadStreamerSkins = function (onEach) {
    LIST.forEach(s => {
      if (!s.mc && !s.file) return; // kein sicherer Minecraft-Name bekannt: selbst gemalter Skin bleibt
      const im = new Image();
      im.onload = () => { if (im.naturalWidth === 64) { s.skinObj = SF.Skins.makeSkin(im, { slim: !!SLIM[s.mc] || SF.Skins.isSlim(im) }); s.loaded = true; if (onEach) onEach(s); } };
      im.src = 'streamers/' + (s.file || s.mc) + '.png';
    });
  };

  SF.STREAMERS = LIST;
})(window.SF);
