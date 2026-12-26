'use strict';
/* Grammar mini-lessons: learn the pattern → practice (build / pick / fix / check) → earn stars.
   Content lives in data/grammar.json. Uses helpers from app.js ($, esc, shuffle, speak, store, routes…). */

let GRAM = null;
const gramReady = fetch('data/grammar.json', { cache: 'no-cache' }).then(r => r.json())
  .then(j => (GRAM = j.units)).catch(() => (GRAM = []));

const starsFor = p => p == null ? 0 : p >= 90 ? 3 : p >= 70 ? 2 : p >= 40 ? 1 : 0;
const starsOf = id => starsFor(gStars[id]);
const starHtml = (n, cls = '') => `<span class="stars ${cls}" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
const PUNCT = /^[，。？！、,.?!—]+$/;
const gAlts = s => s.split('|').map(a => a.trim().split(/\s+/));
const gToks = s => gAlts(s)[0];
const gPlain = s => gToks(s).map(t => t.replace(/^\*/, '')).join('');
const gKey = s => (gToks(s).find(t => t.startsWith('*')) || '').slice(1);
const gWords = toks => toks.map(t => t.replace(/^\*/, '')).filter(t => !PUNCT.test(t));
const zhHtml = (s, mark = true) => gToks(s).map(t => t.startsWith('*') && mark ? `<b class="gk">${esc(t.slice(1))}</b>` : esc(t.replace(/^\*/, ''))).join('');
const lessonTitle = k => (state.lessons.find(l => l.key === k) || {}).title || '';

// ---------- pinyin under the hanzi (practice) ----------
const gPyOn = () => store.get('gPinyin', true);
const sylls = p => pySyllables(String(p || '')).filter(x => x[1]).map(x => x[0]);
let PYMAP = null; // best guess for sentences that come without pinyin (wrong/right pairs, quiz options)
function pyMap() {
  if (PYMAP) return PYMAP;
  const words = new Map(), count = {};
  const addChars = (h, p) => { const c = hanChars(h), sy = sylls(p); if (c.length === sy.length) c.forEach((ch, i) => { const m = (count[ch] = count[ch] || {}); const v = sy[i].toLowerCase(); m[v] = (m[v] || 0) + 1; }); };
  for (const w of state.words) if (hanChars(w.h).join('') === w.h) { if (!words.has(w.h)) words.set(w.h, w.p); addChars(w.h, w.p); }
  // grammar examples teach readings too — whole words (有点儿 → yǒudiǎnr) and single characters
  for (const u of GRAM || []) for (const e of u.ex) {
    const c = hanChars(gPlain(e[0])), sy = sylls(e[1]), a = c.length === sy.length ? sy : alignErhua(c, sy);
    if (!a) continue;
    c.forEach((ch, i) => { if (a[i] && a[i] !== 'r') { const m = (count[ch] = count[ch] || {}); const v = a[i].toLowerCase(); m[v] = (m[v] || 0) + 1; } });
    let k = 0;
    for (const t of gWords(gToks(e[0]))) { const n = hanChars(t).length; if (n > 1 && !words.has(t)) words.set(t, a.slice(k, k + n).join('').toLowerCase()); k += n; }
  }
  // words used by the interactive scenes (e.g. 渴, which only shows up in answer options)
  if (typeof MOODS !== 'undefined') for (const m of Object.values(MOODS)) { if (!words.has(m.hz)) words.set(m.hz, m.py); addChars(m.hz, m.py); }
  if (typeof LEVELS !== 'undefined') for (const l of Object.values(LEVELS)) if (!words.has(l.hz)) words.set(l.hz, l.py);
  const chars = {};
  for (const [c, m] of Object.entries(count)) chars[c] = Object.entries(m).sort((a, b) => b[1] - a[1])[0][0];
  return (PYMAP = { words, chars });
}
// one pinyin syllable per character of `text`; uses the given pinyin line when it lines up
// 哪儿 = one syllable "nǎr" over two characters → 哪 nǎ · 儿 r
function alignErhua(c, sy) {
  const out = []; let j = 0;
  for (let i = 0; i < c.length; i++) {
    const prev = out[i - 1];
    if (c[i] === '儿' && prev && /r$/i.test(prev) && !/^[eēéěè]r$/i.test(prev) && sy.length - j < c.length - i) { out[i - 1] = prev.slice(0, -1); out.push('r'); }
    else out.push(sy[j++] || '');
  }
  return j === sy.length ? out : null;
}
const toneNum = p => { const t = pySyllables(p || '').find(x => x[1]); return t ? t[1] : 0; };
function charPy(text, line) {
  const c = hanChars(text), sy = line ? sylls(line) : [];
  if (sy.length && sy.length === c.length) return sy;
  if (sy.length) { const a = alignErhua(c, sy); if (a) return a; }
  const { words, chars } = pyMap(), out = [];
  for (let i = 0; i < c.length;) {
    let hit = 0;
    for (let n = Math.min(4, c.length - i); n > 1 && !hit; n--) {
      const w = c.slice(i, i + n), wp = words.get(w.join(''));
      const a = wp && (sylls(wp).length === n ? sylls(wp) : alignErhua(w, sylls(wp)));
      if (a) { out.push(...a); hit = n; }
    }
    if (!hit) { out.push(chars[c[i]] || ''); hit = 1; }
    i += hit;
  }
  // tone changes for guessed 不 / 一: 2nd tone before a 4th tone, otherwise bù / yì (yī at the end)
  c.forEach((ch, i) => {
    if (ch !== '不' && ch !== '一') return;
    const next = c[i + 1] === '个' ? 4 : toneNum(out[i + 1]); // 个 is a 4th tone underneath: yí ge
    out[i] = ch === '不' ? (next === 4 ? 'bú' : next === 5 ? 'bu' : 'bù') : (!next ? 'yī' : next === 4 ? 'yí' : 'yì');
  });
  return out;
}
// words (array of strings) → [[word, pinyin]], pinyin taken from the per-character list in order
function wordPy(words, perChar) {
  let k = 0;
  return words.map(w => { const n = hanChars(w).length; const p = perChar.slice(k, k + n).join(' '); k += n; return [w, p]; });
}
const pyWord = (w, p, cls = '') => `<span class="pw ${cls}"><span class="pw-h">${esc(w)}</span><span class="pw-p">${p ? toneHtml(p) : '&nbsp;'}</span></span>`;
// a sentence (plain text) with pinyin under each character group
function pySentence(text, line) {
  const per = charPy(text, line);
  let k = 0;
  return [...text].map(ch => isHan(ch) ? pyWord(ch, per[k++] || '') : `<span class="pw pw-punct"><span class="pw-h">${esc(ch)}</span><span class="pw-p">&nbsp;</span></span>`).join('');
}
const pyToggle = () => `<button class="pytoggle ${gPyOn() ? 'on' : ''}" id="pyT" aria-pressed="${gPyOn()}" title="Show pinyin">拼音</button>`;
function bindPyToggle(root) {
  const b = $('#pyT'); if (!b) return;
  root.classList.toggle('nopy', !gPyOn());
  b.onclick = () => { store.set('gPinyin', !gPyOn()); b.classList.toggle('on', gPyOn()); b.setAttribute('aria-pressed', gPyOn()); root.classList.toggle('nopy', !gPyOn()); };
}

routes.grammar = (id, mode) => {
  if (!GRAM) { view().innerHTML = '<p class="muted pad">Loading…</p>'; gramReady.then(() => location.hash.startsWith('#/grammar') && render()); return; }
  if (id === 'mix') { const pool = GRAM.filter(u => state.sel.has(u.lesson)); return gPractice(pool.length ? pool : GRAM, 'Mixed grammar', 10); }
  if (id) {
    const u = GRAM.find(x => x.id === id);
    if (!u) return go('#/grammar');
    return mode === 'practice' ? gPractice([u], u.title, 8, u.id) : gUnit(u);
  }
  const byLesson = {};
  GRAM.forEach(u => (byLesson[u.lesson] = byLesson[u.lesson] || []).push(u));
  const total = GRAM.length * 3, earned = GRAM.reduce((s, u) => s + starsOf(u.id), 0);
  const next = GRAM.find(u => state.sel.has(u.lesson) && starsOf(u.id) < 3);
  view().innerHTML = `
  <h1>Grammar</h1>
  <section class="hero ghero">
    <div><p class="eyebrow">Your stars</p><p class="gscore">${earned}<span class="muted"> / ${total} ★</span></p>
    <div class="bar"><span style="width:${earned / total * 100}%"></span></div></div>
    <div class="row">
      ${next ? `<a class="btn primary" href="#/grammar/${next.id}">▶ Next: ${esc(next.title)}</a>` : ''}
      <a class="btn" href="#/grammar/mix">🎲 Mixed practice</a>
    </div>
  </section>
  ${state.lessons.map(l => l.key).filter(k => byLesson[k]).map(k => `
    <h3 class="lesson-h">${esc(lessonLabel(k))} <span class="muted">${esc(lessonTitle(k))}</span></h3>
    <div class="gpath">${byLesson[k].map(u => `
      <a class="gcard ${state.sel.has(u.lesson) ? '' : 'dim'}" href="#/grammar/${u.id}">
        <span class="gbadge s${starsOf(u.id)}">${esc(u.key)}</span>
        <span class="gtxt"><b>${esc(u.title)}</b><span>${esc(u.hook)}</span></span>
        ${starHtml(starsOf(u.id))}
      </a>`).join('')}</div>`).join('')}
  <details class="note"><summary>📖 Quick reference: pinyin, tones, strokes, radicals</summary>
    ${window.NOTES.map(n => `<h3>${esc(n.title)}</h3><div>${n.html}</div>`).join('')}
  </details>`;
};

function gUnit(u) {
  view().innerHTML = `
  <div class="topline"><a href="#/grammar" class="back" aria-label="Back to grammar">←</a><span class="muted">${esc(lessonLabel(u.lesson))}</span></div>
  <div class="gunit-head">
    <span class="gbadge big s${starsOf(u.id)}">${esc(u.key)}</span>
    <div><h1>${esc(u.title)}</h1><p class="muted">${esc(u.hook)}</p>${starHtml(starsOf(u.id))}</div>
  </div>
  <div class="pattern" aria-label="Pattern">${u.pattern.map(([t, c]) => `<span class="pblock p-${c}">${esc(t)}</span>`).join('<span class="pplus">+</span>')}</div>
  <p class="gidea">${esc(u.idea)}</p>
  ${u.scene && typeof SCENES !== 'undefined' && SCENES[u.scene] ? '<section class="scene" id="scene" aria-label="Try it"><h3>🎮 Try it</h3><div id="sceneBody"></div></section>' : ''}
  <h3>Examples <span class="muted small">· tap to listen</span></h3>
  <ul class="gex">${u.ex.map(e => `
    <li data-say="${esc(gPlain(e[0]))}" tabindex="0">
      <div class="gzh">${zhHtml(e[0])} <span class="say-ico">🔊</span></div>
      <div class="gpy">${toneHtml(e[1])}</div><div class="gen">${esc(e[2])}</div>
    </li>`).join('')}</ul>
  <div class="gtip"><b>⚠️ Watch out</b><p>${esc(u.tip)}</p></div>
  <a class="btn primary wide big" href="#/grammar/${u.id}/practice">Practice ▶</a>`;
  const sc = $('#sceneBody'); if (sc) SCENES[u.scene](sc);
}

function gExercises(units, n) {
  const pool = { build: [], choose: [], fix: [], quiz: [] };
  for (const u of units) {
    u.ex.forEach(e => {
      pool.build.push({ type: 'build', u, e });
      const k = gKey(e[0]), ch = e[3] || u.choices;
      if (k && ch && ch.length > 1) pool.choose.push({ type: 'choose', u, e, key: k, choices: ch.includes(k) ? ch : [k, ...ch] });
    });
    (u.wrong || []).forEach(w => pool.fix.push({ type: 'fix', u, w }));
    (u.q || []).forEach(q => pool.quiz.push({ type: 'quiz', u, q }));
  }
  Object.keys(pool).forEach(t => { pool[t] = shuffle(pool[t]); });
  // start easy (pick / check), end with sentence building
  const plan = ['choose', 'quiz', 'build', 'choose', 'fix', 'build', 'fix', 'build', 'choose', 'quiz', 'build', 'fix'].slice(0, n);
  const out = [];
  for (const t of plan) {
    const src = [t, 'build', 'choose', 'fix', 'quiz'].find(x => pool[x].length);
    if (src) out.push(pool[src].shift());
  }
  return out;
}

// opts (used by mix.js): items() → exercises, back link, onAnswer(it, ok), history prefix, max. retries
function gPractice(units, title, n = 8, unitId, opts = {}) {
  const items = opts.items ? opts.items() : gExercises(units, n);
  const firstTry = items.length;
  let i = 0, right = 0, combo = 0, retries = 0;
  const token = {}; gPractice.token = token;
  const back = opts.back || (unitId ? `#/grammar/${unitId}` : '#/grammar');
  const step = () => {
    if (gPractice.token !== token) return;
    if (i >= items.length) return done();
    cleanupWriters();
    const it = items[i];
    const isRetry = i >= firstTry;
    view().innerHTML = `
      <div class="topline"><a href="${back}" class="back" aria-label="Quit">✕</a>
        <div class="pbar grow"><span style="width:${Math.min(i, firstTry) / firstTry * 100}%"></span></div>
        <span class="combo ${combo >= 2 ? 'show' : ''}">🔥 ${combo}</span>${pyToggle()}</div>
      ${isRetry ? '<p class="eyebrow retry">Let\'s try that one again</p>' : ''}
      <div id="gq" class="gq"></div>
      <div id="gfb" class="gfb" aria-live="polite"></div>`;
    bindPyToggle(view());
    renderEx(it, $('#gq'), (ok, answerHtml, sayText) => {
      if (!isRetry) { if (ok) right++; const mk = mistakeKey(it); if (mk) logAnswer(mk, ok); if (opts.onAnswer) opts.onAnswer(it, ok); }
      combo = ok ? combo + 1 : 0;
      if (!ok && !it.retried && retries < (opts.retries || 4)) { items.push({ ...it, retried: true }); retries++; }
      if (!ok) try { navigator.vibrate && navigator.vibrate(40); } catch (e) { }
      if (sayText) speak(sayText);
      const fb = $('#gfb');
      fb.className = 'gfb show ' + (ok ? 'ok' : 'bad');
      fb.innerHTML = `<div class="gfb-in">
        <p class="gfb-title">${ok ? pick(['✅ 对了! Correct!', '✅ 太好了! Great!', '✅ 很好! Nice!']) : '❌ Not quite'}</p>
        ${answerHtml ? `<div class="gfb-ans">${answerHtml}</div>` : ''}
        <button class="btn ${ok ? 'good' : 'bad'} wide" id="gnext">Continue</button></div>`;
      $('#gnext').onclick = () => { i++; step(); };
      $('#gnext').focus({ preventScroll: true });
    });
  };
  const done = () => {
    const pct = firstTry ? Math.round(right / firstTry * 100) : 0;
    const stars = starsFor(pct);
    let improved = false;
    if (unitId) { if (gStars[unitId] == null || pct > gStars[unitId]) { gStars[unitId] = pct; improved = true; store.set('gStars', gStars); } }
    const hist = store.get('history', []); hist.push({ t: Date.now(), title: (opts.hist || 'Grammar') + ': ' + title, pct }); store.set('history', hist.slice(-50));
    view().innerHTML = `<div class="done gdone">
      ${starHtml(stars, 'big pop')}
      <h1>${pct >= 90 ? '太棒了！Amazing!' : pct >= 70 ? '很好！Well done!' : '加油！Keep going!'}</h1>
      <p>${right} of ${firstTry} right on the first try${improved && unitId ? ' · new best!' : ''}</p>
      <div class="row center"><button class="btn primary" id="gagain">Practice again</button><a class="btn" href="${back}">${opts.backLabel || (unitId ? 'Back to lesson' : 'All grammar')}</a>${opts.hist === 'Mistakes' ? '' : misLink()}</div></div>`;
    $('#gagain').onclick = opts.again || (() => gPractice(units, title, n, unitId, opts));
  };
  if (!items.length) { view().innerHTML = '<p class="muted pad">No exercises here yet.</p>'; return; }
  step();
}

// key of an exercise in the mistake notebook (see mistakes.js)
function mistakeKey(it) {
  if (it.mk) return it.mk;
  if (it.type === 'choose' || it.type === 'build') return `s|${it.listen ? 'hear' : 'use'}|${hanChars(gPlain(it.e[0])).join('')}`;
  if (it.type === 'fix') return `x|${it.u.id}|${gPlain(it.w[0])}`;
  return it.type === 'quiz' ? `x|${it.u.id}|${it.q[0]}` : null;
}
// Renders one exercise into el; calls finish(ok, answerHtml, textToSpeak) once answered.
function renderEx(it, el, finish) {
  const u = it.u || {};
  window.__gEx = it; // lets automated tests see the current exercise
  const tag = `<p class="eyebrow">${esc(u.title)}</p>`;
  let answered = false;
  const once = (...a) => { if (answered) return; answered = true; finish(...a); };
  if (it.render) return it.render(el, once);
  const answerOf = e => `<div class="gzh">${zhHtml(e[0], false)}</div><div class="gpy">${toneHtml(e[1])}</div><div class="gen">${esc(e[2])}</div>`;

  if (it.type === 'choose') {
    const toks = gToks(it.e[0]);
    const per = charPy(gPlain(it.e[0]), it.e[1]);
    let k = 0, keyPy = '';
    const blanked = toks.map(t => {
      const w = t.replace(/^\*/, ''), n = hanChars(w).length, p = per.slice(k, k + n).join(' '); k += n;
      if (t.startsWith('*')) { keyPy = p; return `<span class="pw"><span class="pw-h blank">＿＿</span><span class="pw-p" id="keyPy">&nbsp;</span></span>`; }
      return n ? pyWord(w, p) : `<span class="pw pw-punct"><span class="pw-h">${esc(w)}</span><span class="pw-p">&nbsp;</span></span>`;
    }).join('');
    el.innerHTML = `${tag}<h2 class="gprompt">Pick the missing word</h2>
      <p class="gen big">“${esc(it.e[2])}”</p>
      <div class="gsent pysent">${blanked}</div>
      <div class="opts c${Math.min(it.choices.length, 4) === 4 ? 2 : it.choices.length}">${shuffle(it.choices).map(c => `<button class="opt opt-h" data-c="${esc(c)}">${pyWord(c, c === it.key && keyPy ? keyPy : charPy(c).join(' '))}</button>`).join('')}</div>`;
    $('.opts', el).onclick = ev => {
      const b = ev.target.closest('.opt'); if (!b || answered) return;
      const ok = b.dataset.c === it.key;
      $$('.opt', el).forEach(x => { x.disabled = true; if (x.dataset.c === it.key) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      $('.blank', el).textContent = it.key; $('.blank', el).classList.add('ok');
      if (keyPy) $('#keyPy', el).innerHTML = toneHtml(keyPy);
      once(ok, answerOf(it.e) + (ok ? '' : hintChoose(b.dataset.c, it.key, u.src || u, gWords(toks))), gPlain(it.e[0]));
    };
  } else if (it.type === 'build') {
    const alts = gAlts(it.e[0]).map(gWords);
    const words = alts[0];
    const extra = shuffle((u.choices || []).filter(c => !words.includes(c))).slice(0, it.extra != null ? it.extra : words.length > 2 ? 1 : 0);
    let bank = shuffle([...words, ...extra].map((t, idx) => ({ t, idx })));
    if (bank.map(x => x.t).join('') === words.join('') && bank.length > 1) bank = [...bank.slice(1), bank[0]];
    const ans = [];
    // sentence-start capitals would give away the first word (names keep theirs: 王, 北京…)
    const decap = (w, p) => { const own = pyMap().words.get(w); return own && /^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(own) ? p : p.charAt(0).toLowerCase() + p.slice(1); };
    const tilePy = new Map(wordPy(words, charPy(words.join(''), it.e[1])).map(([w, p]) => [w, decap(w, p)]));
    extra.forEach(x => tilePy.set(x, charPy(x).join(' ')));
    const tile = (x, attr) => `<button class="tile-w ${attr.cls || ''}" ${attr.data} ${attr.dis || ''}>${pyWord(x.t, tilePy.get(x.t) || '')}</button>`;
    el.innerHTML = `${tag}<h2 class="gprompt">${it.listen ? 'Build what you hear' : 'Build the sentence'}</h2>
      ${it.listen ? `${mixPlay(gPlain(it.e[0]))}<p class="center"><button class="link" id="gshow">Can't listen? Show the English</button></p>` : `<p class="gen big">“${esc(it.e[2])}”</p>`}
      <div class="gans" id="gans" aria-label="Your sentence"></div>
      <div class="gbank" id="gbank"></div>
      <button class="btn primary wide" id="gcheck" disabled>Check</button>`;
    if (it.listen) {
      speak(gPlain(it.e[0]));
      $('#gshow', el).onclick = () => { $('#gshow', el).parentNode.outerHTML = `<p class="gen big">“${esc(it.e[2])}”</p>`; };
    }
    const draw = () => {
      $('#gans', el).innerHTML = ans.length ? ans.map((x, k) => tile(x, { data: `data-a="${k}"` })).join('') : '<span class="muted small">Tap the words below in the right order</span>';
      $('#gbank', el).innerHTML = bank.map(x => tile(x, { cls: ans.includes(x) ? 'used' : '', data: `data-b="${x.idx}"`, dis: ans.includes(x) ? 'disabled' : '' })).join('');
      $('#gcheck', el).disabled = !ans.length;
    };
    el.onclick = ev => {
      if (answered) return;
      const a = ev.target.closest('[data-a]'), b = ev.target.closest('[data-b]');
      if (b) { const x = bank.find(y => y.idx === +b.dataset.b); ans.push(x); speak(x.t); draw(); }
      else if (a) { ans.splice(+a.dataset.a, 1); draw(); }
    };
    $('#gcheck', el).onclick = () => {
      const got = ans.map(x => x.t).join('');
      const ok = alts.some(w => w.join('') === got);
      $('#gans', el).classList.add(ok ? 'ok' : 'bad');
      $('#gcheck', el).remove();
      once(ok, answerOf(it.e) + (ok ? '' : hintBuild(ans.map(x => x.t), alts, u.src || u)), gPlain(it.e[0]));
    };
    draw();
  } else if (it.type === 'fix') {
    const [wrong, rightS] = it.w;
    const opts = shuffle([{ s: wrong, ok: false }, { s: rightS, ok: true }]);
    el.innerHTML = `${tag}<h2 class="gprompt">Which sentence is correct?</h2>
      <div class="opts col">${opts.map((o, k) => `<button class="opt gsent-opt pysent" data-k="${k}">${pySentence(gPlain(o.s))}</button>`).join('')}</div>`;
    $('.opts', el).onclick = ev => {
      const b = ev.target.closest('.opt'); if (!b || answered) return;
      const o = opts[+b.dataset.k];
      $$('.opt', el).forEach((x, k) => { x.disabled = true; x.classList.add(opts[k].ok ? 'right' : 'struck'); });
      if (!o.ok) b.classList.add('wrong');
      once(o.ok, `<div class="gzh">✅ ${esc(gPlain(rightS))}</div><div class="gen">❌ ${esc(gPlain(wrong))}</div><p class="small">${esc(u.tip)}</p>`, gPlain(rightS));
    };
  } else if (it.type === 'quiz') {
    const [question, answer, ...wrongs] = it.q;
    const opts = shuffle([answer, ...wrongs]);
    el.innerHTML = `${tag}<h2 class="gprompt">${esc(question)}</h2>
      <div class="opts col">${opts.map(o => `<button class="opt ${/[一-鿿]/.test(o) ? 'pysent' : ''}" data-o="${esc(o)}">${/[一-鿿]/.test(o) && !/[A-Za-z]/.test(o) ? pySentence(o) : esc(o)}</button>`).join('')}</div>`;
    $('.opts', el).onclick = ev => {
      const b = ev.target.closest('.opt'); if (!b || answered) return;
      const ok = b.dataset.o === answer;
      $$('.opt', el).forEach(x => { x.disabled = true; if (x.dataset.o === answer) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      once(ok, ok ? '' : `<div class="gzh">${esc(answer)}</div><p class="small">${esc(u.idea)}</p>`, /[一-鿿]/.test(answer) ? answer : '');
    };
  }
}
