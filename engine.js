/* Krillion BCC — answer matching, autocorrect and tiers. No DOM here, so it can be tested in Node. */
(function (root) {
  'use strict';

  // Ignore case, Polish/Nordic letters, punctuation and extra spaces.
  function norm(s) {
    s = String(s || '')
      .replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/ø/g, 'o').replace(/Ø/g, 'O')
      .replace(/æ/g, 'ae').replace(/Æ/g, 'AE').replace(/ß/g, 'ss');
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    s = s.replace(/[’'`´]/g, '').replace(/[^0-9a-z]+/g, ' ');
    return s.replace(/\s+/g, ' ').trim();
  }
  const STOP = new Set('i w z na do o od a the of to og av en et in u ze we bcc'.split(' '));
  const toks = k => k.split(' ').filter(w => w && !STOP.has(w));

  // Optimal string alignment distance with early exit above `max`.
  function dist(a, b, max) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    let p2 = null, p = new Array(lb + 1), c = new Array(lb + 1);
    for (let j = 0; j <= lb; j++) p[j] = j;
    for (let i = 1; i <= la; i++) {
      c[0] = i; let m = i;
      for (let j = 1; j <= lb; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c[j] = v; if (v < m) m = v;
      }
      if (m > max) return max + 1;
      const t = p2 || new Array(lb + 1); p2 = p; p = c; c = t;
    }
    return p[lb];
  }
  const allowed = len => len <= 3 ? 0 : len <= 5 ? 1 : len <= 9 ? 2 : 3;

  function buildIndex(q) {
    const keys = [];               // {k, tk, i, main}
    const exactMain = new Map();   // main key -> answer index
    const exactAny = new Map();    // any key -> Set(answer index)
    q.answers.forEach((a, i) => {
      a.key = norm(a.t);
      exactMain.set(a.key, i);
      for (const s of [a.t, ...(a.a || [])]) {
        const k = norm(s); if (!k) continue;
        if (!exactAny.has(k)) exactAny.set(k, new Set());
        exactAny.get(k).add(i);
        keys.push({k, tk: toks(k), i, main: k === a.key});
      }
    });
    return {keys, exactMain, exactAny};
  }

  // How well input n (tokens tn) matches key entry e. 0..1
  function score(n, tn, e) {
    const k = e.k;
    if (n === k) return 1;
    let s = 0;
    const L = Math.max(n.length, k.length);
    const m = Math.max(1, Math.floor(L * 0.34));
    if (Math.abs(n.length - k.length) <= m) {
      const d = dist(n, k, m);
      if (d <= m) s = Math.max(s, 1 - d / L);
    }
    if (n.length >= 4 && k.startsWith(n)) s = Math.max(s, 0.62 + 0.36 * (n.length / k.length));
    if (tn.length && e.tk.length) {
      let hit = 0; const used = new Set();
      for (const w of tn) {
        let best = 0, bj = -1;
        e.tk.forEach((x, j) => {
          if (used.has(j)) return;
          let v = 0;
          if (x === w) v = 1;
          else if (w.length >= 4 && x.startsWith(w)) v = 0.85;
          else { const a = allowed(Math.min(w.length, x.length)); if (a && dist(w, x, a) <= a) v = 0.8; }
          if (v > best) { best = v; bj = j; }
        });
        if (bj >= 0) { used.add(bj); hit += best; }
      }
      const covIn = hit / tn.length, covAns = used.size / e.tk.length;
      if (covIn >= 0.99) s = Math.max(s, 0.58 + 0.38 * covAns);
      else if (covIn >= 0.66) s = Math.max(s, 0.42 + 0.36 * covAns);
    }
    return s;
  }
  const BONUS = {plankton: 0.1, 'too-clever': 0.08, schooler: 0.06, rare: 0.03, 'deep-cut': 0, krillion: 0};

  // Returns {kind:'exact', answer} | {kind:'suggest', answer} | {kind:'none'}
  function match(q, idx, raw) {
    const n = norm(raw);
    if (!n) return {kind: 'none'};
    if (idx.exactMain.has(n)) return {kind: 'exact', answer: q.answers[idx.exactMain.get(n)]};
    if (q.strict) return {kind: 'none'};
    const tn = toks(n);
    const best = new Map();
    for (const e of idx.keys) {
      const s = score(n, tn, e);
      if (s > (best.get(e.i) || 0)) best.set(e.i, s);
    }
    let top = null, topV = -1, topS = 0;
    for (const [i, s] of best) {
      if (s < 0.6) continue;
      const v = s + BONUS[q.answers[i].c];
      if (v > topV) { topV = v; top = i; topS = s; }
    }
    if (top === null) return {kind: 'none'};
    return {kind: 'suggest', answer: q.answers[top], score: topS};
  }

  // Live tiers: seed tier acts as a prior; Too Clever and One in a Krillion stay fixed.
  const PRIOR = {plankton: 0.2, schooler: 0.08, rare: 0.03, 'deep-cut': 0.006};
  const K = 15;
  function liveTier(answer, stats) {
    const seed = answer.c;
    if (seed === 'too-clever' || seed === 'krillion' || !stats || !stats.total) return {tier: seed, share: null};
    const count = (stats.counts && stats.counts[answer.key]) || 0;
    const p = (count + K * PRIOR[seed]) / (stats.total + K);
    return {tier: p >= 0.12 ? 'plankton' : p >= 0.045 ? 'schooler' : p >= 0.012 ? 'rare' : 'deep-cut', share: count / stats.total, count};
  }

  root.Engine = {norm, dist, buildIndex, match, liveTier};
  if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
