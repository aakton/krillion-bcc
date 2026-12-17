/* Krillion BCC — pixel sprites drawn as SVG rects. Each map row is a string; '.' is transparent. */
(function (root) {
  'use strict';
  function sprite(map, pal, px = 4, cls = '') {
    const h = map.length, w = Math.max(...map.map(r => r.length));
    let rects = '';
    map.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        if (ch === '.' || !pal[ch]) { x++; continue; }
        let run = 1; while (row[x + run] === ch) run++;
        rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${pal[ch]}"/>`;
        x += run;
      }
    });
    return `<svg class="px ${cls}" viewBox="0 0 ${w} ${h}" width="${w * px}" height="${h * px}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  }

  const KRILL = [
    '..............c...c.',
    '.............c...c..',
    '............c...c...',
    '.....aaaaaaaa..c....',
    '..aaabbbbbbbbaa.....',
    'a.abbcbbcbbcbbbwka..',
    'aabbbbbbbbbbbbbbaa..',
    'a..aabbbbbbbbbaa....',
    '....c.c..c..c.c.....',
    '...c.c..c..c.c......',
  ];
  const BUBBLES = [
    '....aaaa......',
    '..aabbbbaa....',
    '.abbwwbbbba...',
    '.abwbbbbbba...',
    'abbbbbbbbbba..',
    'abbbbbbbbbba..',
    '.abbbbbbbba...',
    '.aabbbbbbaa...',
    '...aaaaaa.aaa.',
    '.........abwba',
    '..aaa....abbba',
    '.abwba....aaa.',
    '.abbba........',
    '..aaa.........',
  ];
  const PUFFER = [
    '....o..o..o....',
    '..o.aaaaaaa.o..',
    '...aabbbbbbaa..',
    '.oabbbbbbbbbbao',
    '.abbwkbbbbbbbba',
    'oabbkkbbbbbbbaaa',
    '.abbbbbbbbbbbaaa',
    '.aabbybbbbbbba.a',
    'o.abbbbbbbbbba..',
    '...aabbbbbbaa...',
    '..o.aaaaaaa.o...',
    '....o..o..o.....',
  ];
  const FISH = [
    '..aaaa...a',
    '.abbbbaaaa',
    'akbbbbbbaa',
    '.abbbbaaaa',
    '..aaaa...a',
  ];
  const SQUID = [
    '.....aa.....',
    '....abba....',
    '...abbbba...',
    '..abbbbbba..',
    '..abbbbbba..',
    '.abbbbbbbba.',
    '.abwkbbwkba.',
    '.abbbbbbbba.',
    '..abbbbbba..',
    '..a.b.ab.a..',
    '.a.b..a.b.a.',
    '.a.b.a..b.a.',
    'a..b.a...b.a',
    '...b..a..b..',
    '..b...a...b.',
  ];
  const ANGLER = [
    '.......yy..........',
    '......yyyy.........',
    '.......yy..........',
    '........c..........',
    '.........c.........',
    '....aaaaaaaa.......',
    '..aabbbbbbbbaa.....',
    '.abbbbbbbbbbbbaa..a',
    'abbwkbbbbbbbbbbbaaa',
    'abbkkbbbbbbbbbbbbaa',
    'awbwbwbbbbbbbbbbaaa',
    '.w.w.wabbbbbbbbaa.a',
    '.......aaaaaaaa....',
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
  const STAR = ['..y..', '.yyy.', 'yyyyy', '.yyy.', '..y..'];

  const PAL = {
    krill: {a: '#ff6b8b', b: '#e8395f', c: '#ff8fa8', w: '#ffffff', k: '#0b0f1e'},
    gold: {a: '#ffe9a8', b: '#ffd166', c: '#ffe08a', w: '#ffffff', k: '#3a2a00'},
    plankton: {a: '#d7e3f2', b: '#7f9cc0', w: '#ffffff'},
    puffer: {o: '#ffb35c', a: '#c96a10', b: '#ff9f43', w: '#ffffff', k: '#1b0f05', y: '#ffe0a8'},
    fish: {a: '#2a9fbf', b: '#4de3ff', k: '#04202a'},
    squid: {a: '#a51c1c', b: '#ff5252', w: '#ffffff', k: '#1a0505'},
    angler: {a: '#4b3290', b: '#9d7bff', w: '#efe9ff', k: '#120a2a', y: '#ffd166', c: '#bfa7ff'},
    boat: {k: '#0e1a2e', p: '#ff5d8f', w: '#ffd166'},
    star: {y: '#ffd166'},
    shadow: {a: '#0a1626', b: '#0a1626', k: '#0a1626', c: '#0a1626', w: '#0a1626'},
  };

  function school(px) {
    const f = sprite(FISH, PAL.fish, px);
    return `<span class="school">${f}${f}${f}</span>`;
  }
  const ICON = {
    plankton: px => sprite(BUBBLES, PAL.plankton, px),
    'too-clever': px => sprite(PUFFER, PAL.puffer, px),
    schooler: px => school(Math.max(2, px - 1)),
    rare: px => sprite(SQUID, PAL.squid, px),
    'deep-cut': px => sprite(ANGLER, PAL.angler, px),
    krillion: px => sprite(KRILL, PAL.gold, px, 'goldkrill'),
    miss: px => sprite(BUBBLES, {a: '#3d4f6e', b: '#26344d', w: '#5d739c'}, px),
  };
  root.Sprites = {
    sprite, PAL, ICON,
    krill: (px = 4) => sprite(KRILL, PAL.krill, px, 'krill'),
    fish: (px = 3, pal = PAL.shadow) => sprite(FISH, pal, px),
    boat: (px = 4) => sprite(BOAT, PAL.boat, px),
    star: (px = 3) => sprite(STAR, PAL.star, px),
  };
})(typeof window !== 'undefined' ? window : globalThis);
