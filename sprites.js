/* Krillion BCC — pixel sprites drawn as SVG rects. Each map row is a string; '.' is transparent.
   Sprites have a dark outline (o), a main colour (a), a shade (b) and a highlight (h). Optional
   animation frames (legs, tentacles, fins) are drawn as two layers that the CSS swaps. */
(function (root) {
  'use strict';
  function rects(map, pal, dy = 0) {
    let out = '';
    map.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        if (ch === '.' || !pal[ch]) { x++; continue; }
        let run = 1; while (row[x + run] === ch) run++;
        out += `<rect x="${x}" y="${y + dy}" width="${run}" height="1" fill="${pal[ch]}"/>`;
        x += run;
      }
    });
    return out;
  }
  function sprite(map, pal, px = 4, cls = '', frames = null) {
    const all = frames ? map.concat(frames[0]) : map;
    const h = all.length, w = Math.max(...all.map(r => r.length));
    let body = rects(map, pal);
    if (frames) body += `<g class="fa">${rects(frames[0], pal, map.length)}</g><g class="fb">${rects(frames[1], pal, map.length)}</g>`;
    return `<svg class="px ${cls}" viewBox="0 0 ${w} ${h}" width="${w * px}" height="${h * px}" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;
  }

  const KRILL = [
    '..........................c...c.',
    '.........................c...c..',
    '........................c...c...',
    '...........ooooooooooooooc.c....',
    '........oooohhhhhhhhhhhhhoo.....',
    '......oohhhaaaaaaaaaaaaaaahoo...',
    '...ooohaaaaaaaaaaaaaaaaaaawwko..',
    '.oohaaaabaaaabaaaabaaaaaaawkkao.',
    'ohhoaaaabaaaabaaaabaaaaaaaaaaao.',
    'oaaoobaabbaaabbaaabbaaaaaaaaoo..',
    '.ooo.obbbbbbbbbbbbbbbbbbbbbbo...',
    '......ooooooooooooooooooooooo...',
  ];
  const KRILL_LEGS = [
    ['.......l...l...l...l...l...l....', '......l...l...l...l...l...l.....'],
    ['......l...l...l...l...l...l.....', '.......l...l...l...l...l...l....'],
  ];
  const BUBBLES = [
    '.....oooo.......',
    '...oohhbboo.....',
    '..ohhwbbbbbo....',
    '..ohwbbbbbbo....',
    '.ohbbbbbbbbbo...',
    '.ohbbbbbbbbao...',
    '..obbbbbbbao....',
    '..ooabbbaaoo....',
    '....oooooo.ooo..',
    '..........ohwbo.',
    '..ooo.....obbao.',
    '.ohwbo.....ooo..',
    '.obbao..........',
    '..ooo...........',
  ];
  const PUFFER = [
    '.....s...s...s.....',
    '...s.ooooooooo.s...',
    '....oohhhhhhhoo....',
    '..sohhaaaaaaaaho.s.',
    '..ohaawwkaaaaaaao..',
    '.sohaawkkaaaaaaaooo',
    '..ohaaaaaaaaaaaaoao',
    '.sobaarrbaaaaaabooo',
    '..obbaaaaaaaaabbo..',
    '..s.obbbbbbbbbbo.s.',
    '.....ooooooooooo...',
    '....s...s...s......',
  ];
  const FISH = [
    '...oooo....oo',
    '..ohhhhoo.oao',
    '.ohaaaaaaooao',
    'owkaaaaaaaaao',
    'oaaabbbbbbooao',
    '.obbbbbboo.oo',
    '..oooooo.....',
  ];
  const SQUID = [
    '......oo......',
    '.....ohho.....',
    '....ohaaho....',
    '...ohaaaaho...',
    '..ohaaaaaaao..',
    '..oaaaaaaaao..',
    '.ohaaaaaaaaao.',
    '.oawwkaawwkao.',
    '.oaakkaaakkao.',
    '..obbbbbbbbo..',
    '..oooooooooo..',
  ];
  const SQUID_ARMS = [
    ['..a..a..a..a..', '.a..a....a..a.', '.a...a..a...a.', 'a....a..a....a', '.....a..a.....'],
    ['..a..a..a..a..', '..a.a....a.a..', '.a..a....a..a.', '.a..a....a..a.', 'a....a..a....a'],
  ];
  const ANGLER = [
    '.........yyy..........',
    '........yhyyy.........',
    '.........yyy..........',
    '..........c...........',
    '...........c..........',
    '.....ooooooooo........',
    '...oohhhhhhhhhoo.....o',
    '..ohaaaaaaaaaaaaoo..oo',
    '.ohaawwkaaaaaaaaaaoooo',
    'ohaaawkkaaaaaaaaaaaaao',
    'owawawaaaaaaaaaaaaaaao',
    'o.w.w.wobbbbbbbbbbaaoo',
    '.o.....obbbbbbbbbboo.o',
    '........oooooooooo....',
  ];
  const BOAT = [
    '.........k..............',
    '.........kpp............',
    '.........kppp...........',
    '.........k..............',
    '.......kkkkkk...........',
    '.......kwkkwk...........',
    'kk.....kkkkkk.....kk....',
    'kkkkkkkkkkkkkkkkkkkkkkk.',
    '.kkkkkkkkkkkkkkkkkkkkk..',
    '..kkkkkkkkkkkkkkkkkkk...',
  ];
  const STAR = ['...y...', '..yhy..', '.yyhyy.', 'yhhwhhy', '.yyhyy.', '..yhy..', '...y...'];
  const JELLY = [
    '...oooooo...',
    '.oohhhhhhoo.',
    'ohhaaaaaaaho',
    'oaaaaaaaaaao',
    'obbbbbbbbbbo',
    '.oooooooooo.',
  ];
  const JELLY_TENT = [
    ['.a..a..a..a.', '..a..a..a..a', '.a..a..a..a.', '..a.....a...'],
    ['..a..a..a..a', '.a..a..a..a.', '..a..a..a..a', '...a.....a..'],
  ];

  const PAL = {
    krill: {o: '#5c1230', a: '#ff5d7a', b: '#c8314f', h: '#ffb3c4', w: '#ffffff', k: '#0b0f1e', c: '#ff9db3', l: '#ff7d97'},
    gold: {o: '#6b4300', a: '#ffd166', b: '#e0a526', h: '#fff2c4', w: '#ffffff', k: '#3a2a00', c: '#ffe08a', l: '#ffc94a'},
    plankton: {o: '#5a7196', h: '#ffffff', w: '#ffffff', b: '#a9bfdc', a: '#7f9cc0'},
    puffer: {s: '#ffcf8f', o: '#6a3405', a: '#ff9f43', b: '#d0701c', h: '#ffd29e', w: '#ffffff', k: '#1b0f05', r: '#e35d2b'},
    fish: {o: '#0a3a4a', a: '#4de3ff', b: '#2a9fbf', h: '#b8f6ff', w: '#ffffff', k: '#04202a'},
    squid: {o: '#4a0a0a', a: '#ff5252', b: '#c02a2a', h: '#ffa0a0', w: '#ffffff', k: '#1a0505'},
    angler: {o: '#1c0f40', a: '#9d7bff', b: '#6b4ad0', h: '#cbb8ff', w: '#f4efff', k: '#120a2a', y: '#ffe9a0', c: '#bfa7ff'},
    jelly: {o: '#3b5c8a', a: '#9ad8ff', b: '#5fa8e0', h: '#e3f6ff'},
    boat: {k: '#0e1a2e', p: '#ff5d8f', w: '#ffd166'},
    star: {y: '#ffd166', h: '#fff2c4', w: '#ffffff'},
  };
  const SHADOW = c => new Proxy({}, {get: (t, k) => (k === '.' ? undefined : c)});

  function school(px) {
    const f = sprite(FISH, PAL.fish, px);
    return `<span class="school">${f}${f}${f}</span>`;
  }
  const ICON = {
    plankton: px => sprite(BUBBLES, PAL.plankton, px),
    'too-clever': px => sprite(PUFFER, PAL.puffer, px, 'bob'),
    schooler: px => school(Math.max(2, px - 1)),
    rare: px => sprite(SQUID, PAL.squid, px, 'anim', SQUID_ARMS),
    'deep-cut': px => sprite(ANGLER, PAL.angler, px, 'lure'),
    krillion: px => sprite(KRILL, PAL.gold, px, 'goldkrill anim', KRILL_LEGS),
    miss: px => sprite(BUBBLES, {o: '#26344d', a: '#3d4f6e', b: '#2f405c', h: '#5d739c', w: '#5d739c'}, px),
  };
  root.Sprites = {
    sprite, PAL, ICON,
    krill: (px = 4) => sprite(KRILL, PAL.krill, px, 'krill anim', KRILL_LEGS),
    fish: (px = 3, col = '#0a1626') => sprite(FISH, SHADOW(col), px),
    jelly: (px = 3) => sprite(JELLY, PAL.jelly, px, 'anim', JELLY_TENT),
    boat: (px = 4) => sprite(BOAT, PAL.boat, px),
    star: (px = 3) => sprite(STAR, PAL.star, px),
  };
})(typeof window !== 'undefined' ? window : globalThis);
