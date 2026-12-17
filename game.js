/* Krillion BCC — game logic */
{
'use strict';
const PACK = window.PACK, E = window.Engine, S = window.Sprites;
const CFG = Object.assign({supabaseUrl: '', supabaseKey: '', liveTiers: false, oneRoundPerDay: true, countdown: 3}, window.KRILLION_CONFIG || {});
const PACK_ID = PACK.format + '-' + PACK.version;
const CAT = Object.fromEntries(PACK.categories.map(c => [c.id, c]));
const ORDER = PACK.categories.slice().sort((a, b) => b.points - a.points).map(c => c.id);
const EMOJI = {plankton: '⬜', 'too-clever': '🟧', schooler: '🟦', rare: '🟥', 'deep-cut': '🟪', krillion: '🟨', miss: '⬛'};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k, d) { try { const v = localStorage.getItem('kbcc:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kbcc:' + k, JSON.stringify(v)); } catch {} }
};
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
let DEVICE = store.get('device', null);
if (!DEVICE) { DEVICE = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); store.set('device', DEVICE); }
PACK.rounds.forEach(r => r.questions.forEach(q => { q._idx = E.buildIndex(q); }));
const roundById = id => PACK.rounds.find(r => r.id === id);

// ================= Supabase (optional) =================
const SB = (CFG.supabaseUrl && CFG.supabaseKey) ? {
  async rpc(name, body) {
    const headers = {apikey: CFG.supabaseKey, 'Content-Type': 'application/json'};
    if (CFG.supabaseKey.startsWith('eyJ')) headers.Authorization = 'Bearer ' + CFG.supabaseKey;
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const r = await fetch(CFG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/' + name, {method: 'POST', headers, body: JSON.stringify(body || {}), signal: ctl.signal});
      const txt = await r.text();
      if (!r.ok) throw new Error(r.status + ' ' + txt.slice(0, 200));
      return txt ? JSON.parse(txt) : null;
    } finally { clearTimeout(t); }
  }
} : null;
async function loadStats() {
  if (!SB || !CFG.liveTiers) return null;
  try {
    const rows = await SB.rpc('answer_counts', {p_pack: PACK_ID});
    const s = {};
    for (const r of rows || []) { const q = s[r.question_id] || (s[r.question_id] = {total: 0, counts: {}}); q.counts[r.answer_key] = +r.n; q.total += +r.n; }
    return s;
  } catch (e) { console.warn(e); return null; }
}

// ================= sound =================
let soundOn = store.get('sound', true), actx = null;
function beep(freq, dur = 0.09, type = 'square', vol = 0.05, when = 0) {
  if (!soundOn) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime + when, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch {}
}
const sfx = {
  blub() { beep(520, .08, 'sine', .06); beep(780, .07, 'sine', .04, .06); },
  tick(i) { beep(300 + i * 90, .06, 'square', .03); },
  bad() { beep(140, .16, 'sawtooth', .04); },
  sug() { beep(880, .05, 'triangle', .04); },
  land(p) { [0, 4, 7].forEach((s, i) => beep(262 * Math.pow(2, (s + (p > 50 ? 5 : 0)) / 12), .18, 'triangle', .05, i * .07)); },
  gold() { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => beep(392 * Math.pow(2, s / 12), .22, 'square', .045, i * .08)); },
  count() { beep(660, .05, 'square', .03); }
};
$('#snd').onclick = () => { soundOn = !soundOn; store.set('sound', soundOn); $('#snd').textContent = soundOn ? '♪' : '×'; };
$('#snd').textContent = soundOn ? '♪' : '×';

// ================= world =================
const PPM = 1.35, MAXD = 7000;
let SKY = 0, cam = 0;
const world = $('#world');
const yAt = d => SKY + d * PPM;
const TAGY = () => innerHeight * 0.42;
function seaColor(d) {
  const stops = [[0, [52, 104, 150]], [120, [36, 80, 122]], [350, [24, 58, 96]], [900, [14, 36, 66]], [2000, [9, 24, 48]], [4000, [6, 14, 32]], [7000, [3, 7, 15]]];
  for (let i = 1; i < stops.length; i++) if (d <= stops[i][0]) { const [d0, c0] = stops[i - 1], [d1, c1] = stops[i], f = (d - d0) / (d1 - d0); return 'rgb(' + c0.map((v, j) => Math.round(v + (c1[j] - v) * f)).join(',') + ')'; }
  return 'rgb(3,7,15)';
}
const CAPTIONS = [
  [90, 'l', '── tu zaczyna gasnąć światło'], [200, 'r', 'koniec strefy światła słonecznego ──'],
  [332, 'r', 'rekordowe nurkowanie z butlą – 332 m ──'], [520, 'l', '── pingwiny cesarskie nurkują aż tutaj'],
  [700, 'r', 'ciśnienie ok. 70 razy większe niż na powierzchni ──'], [1000, 'l', '── STREFA PÓŁNOCNA', 1],
  [1350, 'r', 'tu zaczyna się królestwo żabnicowatych ──'], [1900, 'l', '── kaszaloty polują tu na kałamarnice'],
  [2600, 'r', 'woda ma ok. 2°C i jest zupełnie czarna ──'], [3800, 'l', '── ok. 3800 m: tu spoczywa Titanic'],
  [4000, 'r', 'STREFA ABYSSALNA ──', 1], [5000, 'l', '── równina abysalna ciągnie się po horyzont'],
  [6000, 'r', 'STREFA HADALNA – od imienia Hadesu ──', 1], [6600, 'l', '── tu nie przetrwa większość okrętów podwodnych'],
  [7000, 'r', 'dno rowu. idealne nurkowanie kończy się tutaj ──', 1],
];
function zoneName(d) { return d >= 6000 ? 'STREFA HADALNA' : d >= 4000 ? 'STREFA ABYSSALNA' : d >= 1000 ? 'STREFA PÓŁNOCNA' : d >= 200 ? 'STREFA ZMIERZCHU' : 'STREFA ŚWIATŁA'; }
function buildWorld() {
  SKY = Math.round(Math.max(380, innerHeight * 0.58));
  const H = yAt(MAXD + 420);
  world.style.height = H + 'px';
  const stops = []; for (let d = 0; d <= MAXD; d += 250) stops.push(seaColor(d) + ' ' + Math.round(d * PPM) + 'px');
  let h = `<div id="sky" style="height:${SKY}px"><div class="sun" style="top:${Math.round(SKY * .16)}px"></div>`;
  for (let i = 0; i < 6; i++) h += `<div class="cloud" style="top:${Math.round(SKY * (.12 + i * .11))}px;width:${60 + (i * 37) % 70}px;animation-duration:${70 + i * 17}s;animation-delay:-${i * 23}s"></div>`;
  h += `</div><div id="sea" style="top:${SKY}px;height:${H - SKY}px;background:linear-gradient(180deg,${stops.join(',')},#02040a ${Math.round(MAXD * PPM + 300)}px)"></div>`;
  h += `<div class="wave" style="top:${SKY - 4}px"></div><div class="boat" style="top:${SKY - 38}px">${S.boat(4)}</div>`;
  h += `<div class="ruler" style="top:${SKY}px;height:${MAXD * PPM}px">`;
  for (let d = 0; d <= MAXD; d += 100) h += `<div class="tick" style="top:${d * PPM}px;width:${d % 1000 ? 10 : 18}px">${d % 500 === 0 || d < 1000 ? `<b>${d ? '−' + d + 'm' : '0m'}</b>` : ''}</div>`;
  h += '</div>';
  for (const [d, side, txt, zone] of CAPTIONS) h += `<div class="cap ${side}${zone ? ' zone' : ''}" style="top:${yAt(d) - 10}px">${esc(txt)}</div>`;
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 46; i++) {
    const d = 30 + rnd() * 6600, dir = rnd() > .5 ? 1 : -1, sz = 2 + Math.floor(rnd() * 3);
    const shade = Math.max(8, Math.round(28 - d / 300));
    h += `<div class="fish" style="top:${yAt(d)}px;--dir:${dir};animation-duration:${18 + rnd() * 30}s;animation-delay:-${rnd() * 40}s;${dir < 0 ? 'animation-direction:reverse;' : ''}">${S.fish(sz, {a: `rgb(${shade},${shade + 12},${shade + 28})`, b: `rgb(${shade},${shade + 12},${shade + 28})`, k: `rgb(${shade},${shade + 12},${shade + 28})`})}</div>`;
  }
  for (let i = 0; i < 26; i++) {
    const d = 320 + rnd() * 6650, left = rnd() > .5, ht = 70 + Math.floor(rnd() * 140), col = `rgb(${10 + Math.round(rnd() * 8)},${26 + Math.round(rnd() * 14)},${40 + Math.round(rnd() * 16)})`;
    let r = ''; const w = 9; for (let y = 0; y < ht / 6; y++) { const x = Math.round(3 + Math.sin(y / 2.2) * 2); r += `<rect x="${x}" y="${y}" width="3" height="1" fill="${col}"/>`; if (y % 4 === 1) r += `<rect x="${x + (y % 8 === 1 ? 3 : -2)}" y="${y}" width="2" height="1" fill="${col}"/>`; }
    h += `<div class="kelp" style="top:${yAt(d) - ht}px;${left ? 'left:' + Math.round(rnd() * 6) + '%' : 'right:' + (52 + Math.round(rnd() * 30)) + 'px'};animation-delay:-${rnd() * 5}s"><svg viewBox="0 0 ${w} ${Math.ceil(ht / 6)}" width="${w * 6}" height="${ht}" shape-rendering="crispEdges">${r}</svg></div>`;
  }
  h += `<div class="seabed" style="top:${yAt(MAXD + 30)}px;height:420px"></div>`;
  world.innerHTML = h;
}
const linesMove = $('#linesMove');
function setCam(y) { cam = y; world.style.transform = linesMove.style.transform = `translate3d(0,${-y}px,0)`; }
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function camTo(y, ms) {
  const from = cam;
  return new Promise(res => {
    const t0 = performance.now();
    const step = now => { const t = Math.min(1, (now - t0) / ms); setCam(from + (y - from) * ease(t)); t < 1 ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step);
  });
}
addEventListener('resize', () => { const d = run ? run.depth : 0; buildWorld(); setCam(run ? yAt(d) - TAGY() : 0); });

// ================= state =================
let run = null, timerRAF = 0, pending = null, busy = false;
const results = () => store.get('results', {});
const isTest = () => !!store.get('adminTest', false);
function playedToday() { const r = results(); return Object.values(r).some(x => x.date === today()); }
function roundState(rid) {
  if (isTest()) return {open: true, test: true};
  const r = results()[rid];
  if (r) return {done: true, r};
  if (CFG.oneRoundPerDay && playedToday()) return {locked: true};
  return {open: true};
}

// ================= home =================
let selRound = null;
function tierLegend() { return `<div class="tiers">${PACK.categories.map(c => `<div style="--tc:${c.color}">${S.ICON[c.id](2)}${esc(c.name)}<span>${c.points}</span></div>`).join('')}</div>`; }
function home() {
  $('#hud').hidden = true; $('#log').hidden = true; $('#reveal').hidden = true; $('#card').hidden = true;
  $('#dock').classList.add('down'); $('#tagWrap').hidden = true; $('#dim').style.opacity = 0;
  $('#krill').hidden = true;
  const st = PACK.rounds.map(r => [r, roundState(r.id)]);
  if (!selRound || !roundState(selRound).open) selRound = (st.find(([, s]) => s.open) || [])[0]?.id || null;
  $('#home').hidden = false;
  $('#home').innerHTML = `
  <div class="hero"><h1>KRILLION<span class="bcc">BCC</span></h1>
    <div class="tagline">CODZIENNE NURKOWANIE</div>
    <div class="sub">7 pytań · 25 sekund · rzadsze odpowiedzi toną głębiej</div></div>
  <div class="panel"><h3>TWOJE IMIĘ</h3><input class="field" id="name" maxlength="40" placeholder="np. Krystian" value="${esc(store.get('name', ''))}" autocomplete="nickname"></div>
  <div class="panel"><h3>WYBIERZ RUNDĘ</h3><div class="rounds">${st.map(([r, s]) => `<button class="rb ${s.done ? 'done' : ''} ${selRound === r.id ? 'sel' : ''}" data-r="${r.id}" ${s.open ? '' : 'disabled'}>${esc(r.title.toUpperCase())}<small>${s.done ? '✓ ' + (s.r.score * 10).toLocaleString('pl-PL') + ' m' : s.locked ? 'jutro' : 'dostępna'}</small></button>`).join('')}</div>
    ${isTest() ? '<p style="font-size:17px;color:var(--gold)">TRYB TESTOWY ADMINA: wszystkie rundy otwarte, wyniki nie trafiają do statystyk. <button class="sbtn" id="endTest" style="font-size:16px;padding:2px 8px">WYŁĄCZ</button></p>' : CFG.oneRoundPerDay ? '<p style="font-size:17px;color:var(--muted)">Każdą rundę można zagrać raz, jedną dziennie.</p>' : ''}</div>
  <div class="err" id="err"></div>
  <button class="begin" id="begin" ${selRound ? '' : 'disabled'}>${selRound ? '▼ ZACZNIJ ZANURZANIE ▼' : st.every(([, s]) => s.done) ? 'WSZYSTKIE RUNDY ZAGRANE ✓' : 'KOLEJNA RUNDA JUTRO'}</button>
  <div class="links"><button id="lHow">JAK GRAĆ</button><button id="lLog">DZIENNIK</button>${SB ? '<button id="lRank">RANKING</button>' : ''}</div>
  <div class="foot">Gra fanowska, nieoficjalna · pytania z BMM, BCC Media, Hidden Treasures, Samvirk i bcc.no</div>`;
  document.querySelectorAll('.rb').forEach(b => b.onclick = () => { selRound = b.dataset.r; home(); });
  if ($('#endTest')) $('#endTest').onclick = () => { store.set('adminTest', false); home(); };
  $('#begin').onclick = begin;
  $('#name').onkeydown = e => { if (e.key === 'Enter') begin(); };
  $('#lHow').onclick = howTo;
  $('#lLog').onclick = () => { const r = results(); const ids = Object.keys(r); if (!ids.length) return toast('Jeszcze nie nurkowałeś.'); showLog(r[ids[ids.length - 1]], true); };
  if (SB) $('#lRank').onclick = rankings;
}
function howTo() {
  modal(`<h3>JAK GRAĆ</h3><p>Każda runda to 7 pytań. Na każde masz 25 sekund i jedną odpowiedź.</p>
  <p>Każda poprawna odpowiedź się liczy, ale <b style="color:var(--gold)">im mniej osób ją poda, tym więcej punktów</b> i tym głębiej tonie Twoja odpowiedź.</p>
  <p>Gra poprawia literówki i rozumie nazwy po norwesku. Gdy podświetli się podpowiedź, naciśnij NURKUJ jeszcze raz, żeby ją zatwierdzić, albo pisz dalej.</p>
  ${tierLegend()}<p style="color:var(--muted);font-size:18px">Maksymalnie 700 punktów, czyli 7000 m.</p>`);
}
async function rankings() {
  modal(`<h3>RANKING</h3><div class="row" style="justify-content:flex-start;margin-bottom:8px" id="rkTabs"><button class="sbtn p" data-t="all">OGÓLNY</button>${PACK.rounds.map(r => `<button class="sbtn" data-t="${r.id}">${esc(r.title.toUpperCase())}</button>`).join('')}</div><div id="rk">Ładowanie…</div>`);
  const show = async tab => {
    document.querySelectorAll('#rkTabs button').forEach(b => b.classList.toggle('p', b.dataset.t === tab));
    $('#rk').textContent = 'Ładowanie…';
    try {
      if (tab === 'all') {
        const rows = await SB.rpc('leaderboard_all', {p_pack: PACK_ID}) || [];
        $('#rk').innerHTML = rows.length ? `<p style="font-size:17px;color:var(--muted)">Suma wszystkich rund. Kliknij osobę, żeby zobaczyć jej odpowiedzi.</p><table class="lb">${rows.map((x, i) => `<tr data-k="${esc(x.player_key)}" data-n="${esc(x.player)}" style="cursor:pointer"><td>${i + 1}.</td><td>${esc(x.player)}<br><small style="color:var(--muted)">${PACK.rounds.map(r => x.rounds && x.rounds[r.id] != null ? esc(r.title.replace('Runda ', 'R')) + ': ' + x.rounds[r.id] : '').filter(Boolean).join(' · ')}</small></td><td>${(x.total * 10).toLocaleString('pl-PL')} m<br><small style="color:var(--muted)">${x.total} pkt</small></td></tr>`).join('')}</table>` : '<p>Nikt jeszcze nie zagrał.</p>';
        document.querySelectorAll('#rk tr[data-k]').forEach(tr => tr.onclick = () => playerDetail(tr.dataset.k, tr.dataset.n));
      } else {
        const rows = await SB.rpc('leaderboard', {p_pack: PACK_ID, p_round: tab}) || [];
        $('#rk').innerHTML = rows.length ? `<table class="lb">${rows.map((x, i) => `<tr><td>${i + 1}.</td><td>${esc(x.player)}</td><td>${(x.score * 10).toLocaleString('pl-PL')} m</td></tr>`).join('')}</table>` : '<p>Nikt jeszcze nie zagrał.</p>';
      }
    } catch { $('#rk').textContent = 'Nie udało się wczytać rankingu.'; }
  };
  document.querySelectorAll('#rkTabs button').forEach(b => b.onclick = () => show(b.dataset.t));
  show('all');
}
async function playerDetail(key, name) {
  modal(`<h3>${esc(name.toUpperCase())}</h3><div id="pd">Ładowanie…</div>`);
  try {
    const rows = await SB.rpc('player_answers', {p_pack: PACK_ID, p_key: key}) || [];
    const by = {}; rows.forEach(r => { by[r.question_id] = r; });
    const played = new Set(rows.map(r => r.round));
    $('#pd').innerHTML = PACK.rounds.filter(R => played.has(R.id)).map(R => {
      let sum = 0;
      const lines = R.questions.map((q, i) => {
        const r = by[q.id], a = r && q.answers.find(x => x.key === r.answer_key), tier = r && (r.tier || (a && a.c)), c = tier ? CAT[tier] : null;
        const pts = r ? (r.points ?? (c ? c.points : 0)) : 0; sum += pts;
        return `<div class="rej" style="border-left:4px solid ${c ? c.color : '#3d4f6e'};padding-left:8px"><span>${esc(q.prompt)}<br><b style="color:${c ? c.color : 'var(--muted)'}">${esc(a ? a.t : r ? r.answer_key : '— brak odpowiedzi')}</b></span><span style="color:${c ? c.color : 'var(--muted)'};flex:none">${pts} pkt<br><small>${esc(c ? c.name : 'pudło')}</small></span></div>`;
      }).join('');
      return `<h3 style="margin-top:12px">${esc(R.title.toUpperCase())} · ${sum} PKT · ${(sum * 10).toLocaleString('pl-PL')} M</h3>${lines}`;
    }).join('') || '<p>Brak odpowiedzi.</p>';
  } catch { $('#pd').textContent = 'Nie udało się wczytać odpowiedzi.'; }
}
function modal(html) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="panel">${html}<button class="sbtn" style="margin-top:12px" data-x>ZAMKNIJ</button></div>`;
  m.onclick = e => { if (e.target === m || e.target.dataset.x !== undefined) m.remove(); };
  document.body.appendChild(m);
}
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2400); }

// ================= round =================
async function begin() {
  const name = ($('#name').value || '').trim();
  if (!name) { $('#err').textContent = 'Wpisz swoje imię, żeby trafić do rankingu.'; $('#name').focus(); return; }
  if (!selRound || !roundState(selRound).open) return;
  store.set('name', name);
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  const R = roundById(selRound);
  run = {round: R, i: 0, depth: 0, score: 0, results: [], stats: await loadStats(), player: name};
  $('#home').hidden = true;
  $('#hud').hidden = false; updHud();
  await camTo(yAt(0) - TAGY(), 1500);
  question();
}
function updHud() {
  $('#hDepth b').textContent = Math.round(run.depth).toLocaleString('pl-PL') + 'm';
  $('#hScore b').textContent = run.score;
  $('#hRound').textContent = `PYTANIE ${Math.min(run.i + 1, 7)} Z ${run.round.questions.length}`;
  $('#dots').innerHTML = run.round.questions.map((q, i) => { const r = run.results[i]; return r ? `<i data-t style="--c:${r.tier ? CAT[r.tier].color : 'var(--t-miss)'}"></i>` : `<i class="${i === run.i ? 'now' : ''}"></i>`; }).join('');
}
async function question() {
  const q = run.round.questions[run.i];
  run.cur = {rejected: [], seen: new Set()};
  pending = null; busy = false;
  updHud();
  $('#krill').hidden = false; $('#krill').innerHTML = S.krill(3); $('#krill').style.top = '54vh';
  const card = $('#card'); card.hidden = false; card.className = 'card glow';
  card.innerHTML = `<div class="rnd">PYTANIE ${run.i + 1} Z ${run.round.questions.length} · ${esc(run.round.title.toUpperCase())}</div><div class="prompt">${esc(q.prompt)}</div><div class="hint">▼ ${esc(q.hint || 'rzadsze odpowiedzi toną głębiej')} ▼</div>`;
  void card.offsetWidth; card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
  const dock = $('#dock'); dock.classList.remove('down');
  const g = $('#guess'); g.value = ''; g.classList.remove('sug'); g.disabled = true; $('#diveBtn').disabled = true;
  msg('');
  setDial(1, q);
  const c = $('#count'); c.hidden = false;
  for (let n = CFG.countdown; n > 0; n--) { c.textContent = `zanurzanie · zegar startuje za ${n}`; sfx.count(); await sleep(800); }
  c.hidden = true;
  g.disabled = false; $('#diveBtn').disabled = false; g.focus();
  startTimer();
}
function setDial(f) {
  $('#ring').setAttribute('stroke-dashoffset', String(157.1 * (1 - f)));
  $('#ring').setAttribute('stroke', f < .24 ? '#ff5252' : '#4de3ff');
  $('#secs').textContent = Math.ceil(f * PACK.seconds);
  $('#dial').classList.toggle('low', f < .24 && f > 0);
  $('#barFill').style.transform = `scaleX(${f})`;
}
function startTimer() {
  run.deadline = performance.now() + PACK.seconds * 1000;
  const step = now => {
    const left = Math.max(0, run.deadline - now);
    setDial(left / (PACK.seconds * 1000));
    if (left <= 0) { timeUp(); return; }
    timerRAF = requestAnimationFrame(step);
  };
  timerRAF = requestAnimationFrame(step);
}
function stopTimer() { cancelAnimationFrame(timerRAF); timerRAF = 0; }
function msg(html) { $('#dmsg').innerHTML = html; }
$('#guess').addEventListener('input', () => { if (pending && $('#guess').value !== pending.t) { pending = null; $('#guess').classList.remove('sug'); msg(''); } });
$('#dock').addEventListener('submit', e => { e.preventDefault(); submit(); });
$('#skipBtn').onclick = () => { if (timerRAF && !busy) finishQ(null, '', false, 'Pominięto'); };
function submit() {
  if (!timerRAF || busy) return;
  const g = $('#guess'), raw = g.value.trim();
  if (!raw) { msg('<span class="bad">wpisz odpowiedź albo pomiń pytanie</span>'); return; }
  if (pending && raw === pending.t) { finishQ(pending, pending.raw, true); return; }
  const q = run.round.questions[run.i];
  const m = E.match(q, q._idx, raw);
  if (m.kind === 'exact') { finishQ(m.answer, raw, false); return; }
  if (m.kind === 'suggest') {
    pending = m.answer; pending.raw = raw;
    g.value = m.answer.t; g.classList.add('sug'); sfx.sug();
    msg(`<span class="sug">„${esc(raw)}” → <b>„${esc(m.answer.t)}”</b></span><small>naciśnij NURKUJ jeszcze raz, żeby zatwierdzić · albo popraw</small>`);
    return;
  }
  const k = E.norm(raw);
  if (k && !run.cur.seen.has(k)) { run.cur.seen.add(k); run.cur.rejected.push(raw); }
  msg(`<span class="bad">„${esc(raw)}”: brak echa. spróbuj jeszcze raz</span>`); sfx.bad();
  const d = $('#dock .drow'); d.classList.remove('jolt'); void d.offsetWidth; d.classList.add('jolt');
  g.select();
}
function timeUp() { stopTimer(); if (!busy) finishQ(null, $('#guess').value.trim(), false, 'Czas minął'); }

async function finishQ(answer, raw, corrected, why) {
  busy = true; stopTimer();
  const q = run.round.questions[run.i];
  let tier = null, share = null;
  if (answer) { const lt = CFG.liveTiers ? E.liveTier(answer, run.stats && run.stats[q.id]) : {tier: answer.c, share: null}; tier = lt.tier; share = lt.share; }
  const pts = tier ? CAT[tier].points : 0;
  run.results.push({qid: q.id, prompt: q.prompt, raw, answer: answer ? answer.t : null, key: answer ? answer.key : null, tier, points: pts, corrected, rejected: run.cur.rejected});
  $('#guess').disabled = true; $('#diveBtn').disabled = true; $('#guess').classList.remove('sug');
  $('#dock').classList.add('down'); $('#card').classList.add('gone');
  sfx.blub();
  if (answer) await sink(answer, tier, pts);
  else await sleep(500);
  run.score += pts;
  const sb = $('#hScore b'); sb.textContent = run.score; sb.classList.remove('slam'); void sb.offsetWidth; if (pts) sb.classList.add('slam');
  showReveal(tier, answer, pts, why, share, q);
}

async function sink(answer, tier, pts) {
  const lines = $('#lines'); lines.innerHTML = '';
  const start = run.depth, end = start + pts * 10;
  const tls = PACK.categories.map(c => {
    const el = document.createElement('div');
    el.className = 'tl' + (c.id === tier ? ' target' : '');
    el.style.top = yAt(start + c.points * 10) + 'px'; el.style.setProperty('--tc', c.color);
    el.innerHTML = `<div class="tag">${S.ICON[c.id](2)}${esc(c.name.toUpperCase())} · ${c.points}</div>`;
    lines.appendChild(el); return {el, d: start + c.points * 10, done: false};
  });
  const color = CAT[tier].color;
  const wrap = $('#tagWrap'); wrap.hidden = false; wrap.style.setProperty('--tc', color); wrap.classList.toggle('gold', tier === 'krillion');
  const tag = $('#tag'); tag.textContent = '„' + answer.t + '”';
  const krill = $('#krill'); krill.style.top = 'calc(42vh - 30px)';
  const dimTo = {plankton: 0, 'too-clever': .1, schooler: .15, rare: .35, 'deep-cut': .6, krillion: .72}[tier];
  $('#dim').style.opacity = dimTo;
  const dur = 900 + pts * 34;
  await sleep(250);
  await new Promise(res => {
    const t0 = performance.now(); let lastB = 0, passed = 0;
    const step = now => {
      const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 2.4) * (1 - t * .2);
      const d = start + (end - start) * Math.min(1, e);
      run.depth = d; setCam(yAt(d) - TAGY());
      $('#hDepth b').textContent = Math.round(d).toLocaleString('pl-PL') + 'm';
      const sw = Math.sin(t * Math.PI * 5) * (1 - t);
      tag.style.transform = `translate(calc(-50% + ${sw * 14}px),-50%) rotate(${sw * 7}deg)`;
      for (const l of tls) if (!l.done && d >= l.d - .5) { l.done = true; l.el.classList.add('passed'); sfx.tick(passed++); }
      if (now - lastB > 90 && t < .95) { lastB = now; bubble(); }
      t < 1 ? requestAnimationFrame(step) : res();
    };
    requestAnimationFrame(step);
  });
  run.depth = end;
  tag.style.transform = 'translate(-50%,-50%)';
  if (tier === 'krillion') { goldBurst(); sfx.gold(); } else sfx.land(pts);
  await sleep(tier === 'krillion' ? 1300 : 550);
}
function bubble() {
  const b = document.createElement('i'); b.className = 'bub';
  b.style.left = (innerWidth / 2 + (Math.random() - .5) * 160) + 'px'; b.style.top = (TAGY() + 10) + 'px';
  b.style.setProperty('--dx', ((Math.random() - .5) * 40) + 'px');
  document.body.appendChild(b); setTimeout(() => b.remove(), 1700);
}
function goldBurst() {
  $('#flash').classList.remove('on'); void $('#flash').offsetWidth; $('#flash').classList.add('on');
  const st = $('#stage'); st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake');
  $('#banner').classList.remove('on'); void $('#banner').offsetWidth; $('#banner').classList.add('on');
  for (let i = 0; i < 36; i++) {
    const s = document.createElement('div'); s.className = 'spark'; s.innerHTML = S.star(2 + (i % 2));
    const a = Math.random() * Math.PI * 2, r = 80 + Math.random() * 220;
    s.style.left = innerWidth / 2 + 'px'; s.style.top = TAGY() + 'px';
    s.style.setProperty('--dx', Math.cos(a) * r + 'px'); s.style.setProperty('--dy', Math.sin(a) * r + 'px');
    document.body.appendChild(s); setTimeout(() => s.remove(), 1500);
  }
}
function showReveal(tier, answer, pts, why, share, q) {
  const id = tier || 'miss', c = tier ? CAT[tier] : {name: 'Pusta sieć', color: '#5d739c', line: why === 'Pominięto' ? 'Pominięto. Następnym razem zanurkuj!' : 'Czas minął. Nic nie złowione.'};
  const last = run.i + 1 >= run.round.questions.length;
  $('#tagWrap').hidden = true; document.querySelectorAll('#lines .tl').forEach(l => l.style.opacity = .45);
  const R = $('#reveal'); R.hidden = false; R.style.setProperty('--tc', c.color);
  R.innerHTML = `<div class="in"><div class="ico">${S.ICON[id](5)}</div><h2>${esc(c.name.toUpperCase())}</h2>
    ${answer ? `<div class="ans">„${esc(answer.t)}”</div>` : `<div class="ans">${esc(why || '')}</div>`}
    <div class="pts"><em>+${pts} PKT</em> · zejście ${pts * 10} m</div>
    <div class="fl">${esc(c.line)}</div>
    ${share !== null && share !== undefined ? `<div class="share">Tę odpowiedź podało ${Math.round(share * 100)}% graczy</div>` : ''}
    <button class="btn ${last ? 'pink' : ''}" id="nextBtn">${last ? 'ZOBACZ DZIENNIK ▲' : 'NURKUJ DALEJ ▼'}</button></div>`;
  const nb = $('#nextBtn'); nb.focus();
  nb.onclick = async () => {
    R.hidden = true; $('#tagWrap').hidden = true; $('#dim').style.opacity = 0;
    document.querySelectorAll('#lines .tl').forEach(l => l.style.opacity = 0);
    setTimeout(() => { if (!busy) $('#lines').innerHTML = ''; }, 500);
    run.i++;
    if (!last) question(); else finishRound();
  };
  document.onkeydown = e => { if (e.key === 'Enter' && !R.hidden && document.activeElement !== nb) nb.click(); };
}

// ================= end of round =================
async function finishRound() {
  busy = false; $('#hud').hidden = true; $('#card').hidden = true;
  const rec = {round: run.round.id, title: run.round.title, score: run.score, date: today(), player: run.player,
    results: run.results.map(r => ({qid: r.qid, prompt: r.prompt, answer: r.answer, raw: r.raw, tier: r.tier, points: r.points, rejected: r.rejected})), status: 'local'};
  if (isTest()) { rec.status = 'test'; showLog(rec, false); return; }
  const all = results(); all[run.round.id] = rec; store.set('results', all);
  if (SB) {
    try {
      const answers = [];
      run.results.forEach(r => {
        r.rejected.forEach(x => answers.push({question_id: r.qid, answer_key: null, raw: x.slice(0, 200), accepted: false, corrected: false}));
        if (r.answer) answers.push({question_id: r.qid, answer_key: r.key, raw: (r.raw || r.answer).slice(0, 200), accepted: true, corrected: !!r.corrected, tier: r.tier, points: r.points});
      });
      rec.status = await SB.rpc('submit_round', {p_pack: PACK_ID, p_round: run.round.id, p_device: DEVICE, p_player: run.player.slice(0, 40), p_score: run.score, p_answers: answers, p_daily: !!CFG.oneRoundPerDay});
    } catch (e) { console.warn(e); rec.status = 'error'; }
    all[run.round.id] = rec; store.set('results', all);
  }
  showLog(rec, false);
}
function showLog(rec, fromHome) {
  const R = roundById(rec.round);
  const L = $('#log'); L.hidden = false;
  const depth = rec.score * 10;
  const share = `KRILLION BCC · ${rec.title} 🌊 ${depth.toLocaleString('pl-PL')} m (${rec.score}/700)\n${rec.results.map(r => EMOJI[r.tier || 'miss']).join('')}`;
  const rejected = rec.results.flatMap(r => (r.rejected || []).map(x => ({qid: r.qid, prompt: r.prompt, raw: x})));
  const reported = store.get('reported', {});
  L.innerHTML = `<div class="head"><div style="letter-spacing:.3em;color:var(--muted)">DZIENNIK NURKOWANIA · ${esc(rec.title.toUpperCase())}</div>
    <div class="big">${depth.toLocaleString('pl-PL')}<span> m</span></div>
    <div style="color:#c7d6ee">${rec.score} / 700 pkt · ${zoneName(depth)}</div>
    <div class="sq">${rec.results.map(r => `<i style="--c:${r.tier ? CAT[r.tier].color : '#3d4f6e'}"></i>`).join('')}</div>
    <div class="row"><button class="sbtn p" id="copyBtn">SKOPIUJ WYNIK</button><button class="sbtn" id="upBtn">▲ NA POWIERZCHNIĘ</button></div>
    ${rec.status === 'ok' ? '<p style="color:#6af0bb;font-size:18px">Wynik zapisany. Dzięki za nurkowanie!</p>' : rec.status === 'error' ? '<p style="color:var(--orange);font-size:18px">Nie udało się zapisać wyniku (brak połączenia?).</p>' : rec.status === 'test' ? '<p style="color:var(--gold);font-size:18px">Tryb testowy: ten wynik nie został zapisany.</p>' : rec.status === 'duplicate' || rec.status === 'daily' ? '<p style="color:var(--muted);font-size:18px">Ten wynik nie trafi do statystyk (runda już zagrana na tym urządzeniu).</p>' : ''}
  </div>
  <div class="panel"><h3>JAK CI POSZŁO NA TLE INNYCH</h3><div id="dist"><svg viewBox="0 0 600 220" width="100%" style="display:block"></svg></div><p id="distTxt" style="text-align:center;font-size:22px;margin:6px 0 0"></p><p id="distNote" style="text-align:center;font-size:16px;color:var(--muted);margin:2px 0 0"></p></div>
  ${rejected.length ? `<div class="panel"><h3>ODPOWIEDZI, KTÓRE NIE PRZESZŁY</h3><p style="font-size:18px;color:var(--muted)">Jeśli Twoim zdaniem któraś powinna się liczyć, zgłoś ją. Przejrzymy zgłoszenia.</p>
    ${rejected.map((x, i) => { const key = rec.round + '|' + x.qid + '|' + E.norm(x.raw); return `<div class="rej"><span><b>„${esc(x.raw)}”</b><br><small style="color:var(--muted)">${esc(x.prompt)}</small></span><button data-rep="${i}" ${reported[key] || !SB ? 'disabled' : ''}>${reported[key] ? 'ZGŁOSZONO ✓' : SB ? 'TA ODPOWIEDŹ POWINNA SIĘ LICZYĆ' : 'zgłoszenia online'}</button></div>`; }).join('')}</div>` : ''}
  <p style="text-align:center;color:var(--muted);font-size:18px">▼ kliknij pytanie, żeby zobaczyć wszystkie odpowiedzi ▼</p>
  ${rec.results.map((r, i) => { const c = r.tier ? CAT[r.tier] : {color: '#5d739c', name: 'Pusta sieć'}; return `<details class="q" style="--c:${c.color}" data-i="${i}"><summary><span class="qn">${i + 1}</span><span class="qt">${esc(r.prompt)}<small>${esc(r.answer || r.raw || '—')}</small></span><span class="qp">${r.points}<small>${esc(c.name)}</small></span></summary><div class="qb"><input class="field" placeholder="szukaj w odpowiedziach…" style="height:40px;font-size:20px"><div class="scroll"></div></div></details>`; }).join('')}
  ${SB ? `<div class="panel" style="margin-top:12px"><h3>RANKING · ${esc(rec.title.toUpperCase())}</h3><div id="lb">Ładowanie…</div></div>` : ''}`;
  $('#copyBtn').onclick = async () => { try { await navigator.clipboard.writeText(share); toast('Skopiowano wynik'); } catch { modal(`<h3>SKOPIUJ WYNIK</h3><textarea class="field" style="height:110px;font-size:18px">${esc(share)}</textarea>`); } };
  $('#upBtn').onclick = async () => { L.hidden = true; $('#tagWrap').hidden = true; $('#lines').innerHTML = ''; run = null; await camTo(0, fromHome ? 600 : 2600); home(); };
  L.querySelectorAll('[data-rep]').forEach(b => b.onclick = async () => {
    const x = rejected[+b.dataset.rep]; b.disabled = true; b.textContent = '…';
    try {
      await SB.rpc('report_answer', {p_pack: PACK_ID, p_round: rec.round, p_question: x.qid, p_raw: x.raw.slice(0, 200), p_player: (rec.player || '').slice(0, 40), p_device: DEVICE});
      const rep = store.get('reported', {}); rep[rec.round + '|' + x.qid + '|' + E.norm(x.raw)] = 1; store.set('reported', rep);
      b.textContent = 'ZGŁOSZONO ✓';
    } catch { b.disabled = false; b.textContent = 'SPRÓBUJ PONOWNIE'; }
  });
  L.querySelectorAll('details.q').forEach(d => {
    const r = rec.results[+d.dataset.i], q = R.questions.find(x => x.id === r.qid);
    const box = d.querySelector('.scroll'), inp = d.querySelector('input');
    const draw = () => {
      const f = E.norm(inp.value), groups = {};
      for (const a of q.answers) {
        if (f && ![a.t, ...(a.a || [])].some(s => E.norm(s).includes(f))) continue;
        (groups[a.c] || (groups[a.c] = [])).push(a);
      }
      box.innerHTML = ORDER.filter(t => groups[t]).map(t => { const list = groups[t].sort((a, b) => a.t.localeCompare(b.t, 'pl')), shown = list.slice(0, 200);
        return `<div class="grp" style="--c:${CAT[t].color}"><h4><span>${esc(CAT[t].name.toUpperCase())} (${list.length})</span><span>${CAT[t].points}</span></h4><div class="chips">${shown.map(a => `<span class="chip ${a.t === r.answer ? 'me' : ''}">${esc(a.t)}</span>`).join('')}${list.length > shown.length ? `<span class="chip">… i ${list.length - shown.length} więcej, szukaj</span>` : ''}</div></div>`; }).join('') || '<p>Brak pasujących odpowiedzi.</p>';
    };
    d.addEventListener('toggle', () => { if (d.open && !box.dataset.done) { box.dataset.done = 1; draw(); } });
    inp.oninput = draw;
  });
  drawDist(rec);
  if (SB) SB.rpc('leaderboard', {p_pack: PACK_ID, p_round: rec.round}).then(rows => {
    $('#lb').innerHTML = rows && rows.length ? `<table class="lb">${rows.map((x, i) => `<tr><td>${i + 1}.</td><td>${esc(x.player)}</td><td>${(x.score * 10).toLocaleString('pl-PL')} m</td></tr>`).join('')}</table>` : 'Jeszcze nikt.';
  }).catch(() => { $('#lb').textContent = 'Nie udało się wczytać rankingu.'; });
}

// ================= score distribution =================
const PRIOR_MEAN = 290, PRIOR_SD = 95, MIN_REAL = 15;
const erf = x => { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + .3275911 * x); return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x)); };
const ncdf = (x, m, s) => .5 * (1 + erf((x - m) / (s * Math.SQRT2)));
const npdf = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
async function drawDist(rec) {
  let scores = [];
  if (SB) { try { scores = (await SB.rpc('round_scores', {p_pack: PACK_ID, p_round: rec.round}) || []).map(Number); } catch {} }
  const real = scores.length >= MIN_REAL;
  let m = PRIOR_MEAN, s = PRIOR_SD;
  if (scores.length >= 5) { // blend the guess with real data as it comes in
    const n = scores.length, w = Math.min(1, n / 40), mean = scores.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(scores.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1)) || PRIOR_SD;
    m = PRIOR_MEAN * (1 - w) + mean * w; s = Math.max(40, PRIOR_SD * (1 - w) + sd * w);
  }
  const me = rec.score;
  const pct = real ? (scores.filter(x => x < me).length + .5 * Math.max(0, scores.filter(x => x === me).length - 1)) / Math.max(1, scores.length - 1) : ncdf(me, m, s);
  const P = Math.max(1, Math.min(99, Math.round(pct * 100)));
  const W = 600, H = 220, pad = 24, X = v => pad + (v / 700) * (W - 2 * pad), base = H - 34;
  const bins = 28, bw = 700 / bins, peak = npdf(m, m, s);
  let bars = '';
  const counts = new Array(bins).fill(0); scores.forEach(v => counts[Math.min(bins - 1, Math.floor(v / bw))]++);
  const cmax = Math.max(1, ...counts);
  for (let i = 0; i < bins; i++) {
    const c = i * bw + bw / 2;
    const hgt = real ? (counts[i] / cmax) : npdf(c, m, s) / peak;
    const mine = me >= i * bw && me < (i + 1) * bw || (i === bins - 1 && me >= 700);
    bars += `<rect x="${X(i * bw) + 1}" y="${base - hgt * 150}" width="${X(bw) - pad - 2}" height="${Math.max(1, hgt * 150)}" fill="${mine ? '#ff5d8f' : c < me ? '#2c6f8e' : '#1c3352'}"/>`;
  }
  let curve = '';
  for (let v = 0; v <= 700; v += 10) curve += (v ? 'L' : 'M') + X(v).toFixed(1) + ',' + (base - (npdf(v, m, s) / peak) * 150 * (real ? .95 : 1)).toFixed(1);
  const mx = X(Math.min(700, me));
  $('#dist svg').innerHTML = `${bars}<path d="${curve}" fill="none" stroke="#4de3ff" stroke-width="2" opacity=".8"/>
    <line x1="${pad}" x2="${W - pad}" y1="${base}" y2="${base}" stroke="#3d4f6e" stroke-width="2"/>
    ${[0, 1000, 2000, 3000, 4000, 5000, 6000, 7000].map(d => `<text x="${X(d / 10)}" y="${H - 12}" fill="#7d93b8" font-size="15" text-anchor="middle" font-family="VT323,monospace">${d ? d / 1000 + 'k' : '0'}</text>`).join('')}
    <line x1="${mx}" x2="${mx}" y1="18" y2="${base}" stroke="#ffd166" stroke-width="2" stroke-dasharray="4 3"/>
    <text x="${Math.min(W - 40, Math.max(40, mx))}" y="14" fill="#ffd166" font-size="18" text-anchor="middle" font-family="VT323,monospace">TY · ${(me * 10).toLocaleString('pl-PL')} m</text>`;
  $('#distTxt').innerHTML = `Jesteś lepszy niż <b style="color:var(--gold)">${real ? '' : '~'}${P}%</b> graczy`;
  $('#distNote').textContent = real ? `Na podstawie ${scores.length} wyników z tej rundy.` : `Szacunek (średnio ok. ${Math.round(m * 10).toLocaleString('pl-PL')} m). Prawdziwe statystyki pojawią się, gdy zagra więcej osób${scores.length ? ` (na razie ${scores.length})` : ''}.`;
}

// ================= admin (?admin) =================
async function admin() {
  $('#home').hidden = false;
  $('#home').innerHTML = `<div class="panel" style="margin-top:20px"><h3>PANEL AUTORA</h3>${SB ? `<input class="field" id="ak" placeholder="hasło admina" value="${esc(store.get('adminKey', ''))}"><button class="sbtn p" id="ago" style="margin-top:8px">POKAŻ STATYSTYKI</button><div id="adm" style="margin-top:12px"></div>` : '<p>Uzupełnij config.js, żeby zobaczyć statystyki.</p>'}</div>`;
  if (!SB) return;
  $('#ago').onclick = async () => {
    const key = $('#ak').value.trim(); store.set('adminKey', key);
    $('#adm').textContent = 'Ładowanie…';
    try {
      const [st, counts] = await Promise.all([SB.rpc('admin_stats', {p_key: key, p_pack: PACK_ID}), SB.rpc('answer_counts', {p_pack: PACK_ID})]);
      if (!st) { $('#adm').textContent = 'Złe hasło.'; return; }
      $('#adm').insertAdjacentHTML('beforebegin', '<button class="sbtn p" id="testMode" style="margin:8px 0">▶ TRYB TESTOWY: ZAGRAJ WSZYSTKIE RUNDY</button>');
      const cnt = {}; for (const r of counts || []) { const q = cnt[r.question_id] || (cnt[r.question_id] = {total: 0, counts: {}}); q.counts[r.answer_key] = +r.n; q.total += +r.n; }
      const by = (arr, q) => (arr || []).filter(x => x.question_id === q);
      $('#adm').innerHTML = `<p>Zagrane rundy: ${(st.plays || []).map(p => `${esc(p.round)}: ${p.n}`).join(' · ') || '0'}</p><button class="sbtn" id="csv">POBIERZ WSZYSTKIE ODPOWIEDZI (CSV)</button>` +
        PACK.rounds.map(R => `<h3 style="margin-top:14px">${esc(R.title.toUpperCase())}</h3>` + R.questions.map(q => {
          const s = cnt[q.id] || {total: 0, counts: {}};
          const top = q.answers.map(a => ({a, n: s.counts[a.key] || 0, lt: E.liveTier(a, s).tier})).filter(x => x.n).sort((x, y) => y.n - x.n);
          return `<details class="q" style="--c:#4de3ff"><summary><span class="qn">•</span><span class="qt">${esc(q.prompt)}<small>${s.total} odpowiedzi · ${by(st.rejected, q.id).length} odrzuconych · ${by(st.reports, q.id).length} zgłoszeń</small></span><span></span></summary><div class="qb">
            <table class="lb">${top.map(x => `<tr><td>${esc(x.a.t)}</td><td style="color:var(--muted)">${esc(CAT[x.a.c].name)} → <span style="color:${CAT[x.lt].color}">${esc(CAT[x.lt].name)}</span></td><td>${x.n}×</td></tr>`).join('') || '<tr><td>brak</td></tr>'}</table>
            <h4 style="font-weight:400;color:var(--orange)">ZGŁOSZONE</h4><div class="chips">${by(st.reports, q.id).map(x => `<span class="chip">${esc(x.raw)} ×${x.n}</span>`).join('') || '—'}</div>
            <h4 style="font-weight:400;color:var(--muted)">ODRZUCONE</h4><div class="chips">${by(st.rejected, q.id).map(x => `<span class="chip">${esc(x.raw)} ×${x.n}</span>`).join('') || '—'}</div></div></details>`;
        }).join('')).join('');
      $('#testMode').onclick = () => { store.set('adminTest', true); history.replaceState(null, '', location.pathname); home(); };
      $('#csv').onclick = async () => {
        const rows = await SB.rpc('admin_export', {p_key: key, p_pack: PACK_ID});
        const head = ['created_at', 'round', 'question_id', 'player', 'raw', 'answer_key', 'accepted', 'corrected'];
        const csv = [head.join(',')].concat((rows || []).map(r => head.map(h => '"' + String(r[h] ?? '').replace(/"/g, '""') + '"').join(','))).join('\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'})); a.download = 'krillion-bcc-odpowiedzi.csv'; a.click();
      };
    } catch (e) { $('#adm').textContent = 'Błąd: ' + e.message; }
  };
}

// ================= boot =================
const QS = new URLSearchParams(location.search);
if (QS.has('reset')) { store.set('results', {}); store.set('reported', {}); history.replaceState(null, '', location.pathname); }
buildWorld(); setCam(0);
$('#krill').innerHTML = S.krill(3);
if (QS.has('admin')) admin(); else home();
}
