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
  <h3>Examples <span class="muted small">· tap to listen</span></h3>
  <ul class="gex">${u.ex.map(e => `
    <li data-say="${esc(gPlain(e[0]))}" tabindex="0">
      <div class="gzh">${zhHtml(e[0])} <span class="say-ico">🔊</span></div>
      <div class="gpy">${esc(e[1])}</div><div class="gen">${esc(e[2])}</div>
    </li>`).join('')}</ul>
  <div class="gtip"><b>⚠️ Watch out</b><p>${esc(u.tip)}</p></div>
  <a class="btn primary wide big" href="#/grammar/${u.id}/practice">Practice ▶</a>`;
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

function gPractice(units, title, n = 8, unitId) {
  const items = gExercises(units, n);
  const firstTry = items.length;
  let i = 0, right = 0, combo = 0, retries = 0;
  const token = {}; gPractice.token = token;
  const back = unitId ? `#/grammar/${unitId}` : '#/grammar';
  const step = () => {
    if (gPractice.token !== token) return;
    if (i >= items.length) return done();
    const it = items[i];
    const isRetry = i >= firstTry;
    view().innerHTML = `
      <div class="topline"><a href="${back}" class="back" aria-label="Quit">✕</a>
        <div class="pbar grow"><span style="width:${Math.min(i, firstTry) / firstTry * 100}%"></span></div>
        <span class="combo ${combo >= 2 ? 'show' : ''}">🔥 ${combo}</span></div>
      ${isRetry ? '<p class="eyebrow retry">Let\'s try that one again</p>' : ''}
      <div id="gq" class="gq"></div>
      <div id="gfb" class="gfb" aria-live="polite"></div>`;
    renderEx(it, $('#gq'), (ok, answerHtml, sayText) => {
      if (!isRetry) { if (ok) right++; }
      combo = ok ? combo + 1 : 0;
      if (!ok && !it.retried && retries < 4) { items.push({ ...it, retried: true }); retries++; }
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
    const hist = store.get('history', []); hist.push({ t: Date.now(), title: 'Grammar: ' + title, pct }); store.set('history', hist.slice(-50));
    view().innerHTML = `<div class="done gdone">
      ${starHtml(stars, 'big pop')}
      <h1>${pct >= 90 ? '太棒了！Amazing!' : pct >= 70 ? '很好！Well done!' : '加油！Keep going!'}</h1>
      <p>${right} of ${firstTry} right on the first try${improved && unitId ? ' · new best!' : ''}</p>
      <div class="row center"><button class="btn primary" id="gagain">Practice again</button><a class="btn" href="${back}">${unitId ? 'Back to lesson' : 'All grammar'}</a></div></div>`;
    $('#gagain').onclick = () => gPractice(units, title, n, unitId);
  };
  if (!items.length) { view().innerHTML = '<p class="muted pad">No exercises here yet.</p>'; return; }
  step();
}

// Renders one exercise into el; calls finish(ok, answerHtml, textToSpeak) once answered.
function renderEx(it, el, finish) {
  const u = it.u;
  window.__gEx = it; // lets automated tests see the current exercise
  const tag = `<p class="eyebrow">${esc(u.title)}</p>`;
  let answered = false;
  const once = (...a) => { if (answered) return; answered = true; finish(...a); };
  const answerOf = e => `<div class="gzh">${zhHtml(e[0], false)}</div><div class="gpy">${esc(e[1])}</div><div class="gen">${esc(e[2])}</div>`;

  if (it.type === 'choose') {
    const toks = gToks(it.e[0]);
    const blanked = toks.map(t => t.startsWith('*') ? '<span class="blank">＿＿</span>' : esc(t)).join('');
    el.innerHTML = `${tag}<h2 class="gprompt">Pick the missing word</h2>
      <p class="gen big">“${esc(it.e[2])}”</p>
      <div class="gsent">${blanked}</div>
      <div class="opts c${Math.min(it.choices.length, 4) === 4 ? 2 : it.choices.length}">${shuffle(it.choices).map(c => `<button class="opt opt-h" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
    $('.opts', el).onclick = ev => {
      const b = ev.target.closest('.opt'); if (!b || answered) return;
      const ok = b.dataset.c === it.key;
      $$('.opt', el).forEach(x => { x.disabled = true; if (x.dataset.c === it.key) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      $('.blank', el).textContent = it.key; $('.blank', el).classList.add('ok');
      once(ok, answerOf(it.e), gPlain(it.e[0]));
    };
  } else if (it.type === 'build') {
    const alts = gAlts(it.e[0]).map(gWords);
    const words = alts[0];
    const extra = shuffle((u.choices || []).filter(c => !words.includes(c))).slice(0, words.length > 2 ? 1 : 0);
    let bank = shuffle([...words, ...extra].map((t, idx) => ({ t, idx })));
    if (bank.map(x => x.t).join('') === words.join('') && bank.length > 1) bank = [...bank.slice(1), bank[0]];
    const ans = [];
    el.innerHTML = `${tag}<h2 class="gprompt">Build the sentence</h2>
      <p class="gen big">“${esc(it.e[2])}”</p>
      <div class="gans" id="gans" aria-label="Your sentence"></div>
      <div class="gbank" id="gbank"></div>
      <button class="btn primary wide" id="gcheck" disabled>Check</button>`;
    const draw = () => {
      $('#gans', el).innerHTML = ans.length ? ans.map((x, k) => `<button class="tile-w" data-a="${k}">${esc(x.t)}</button>`).join('') : '<span class="muted small">Tap the words below in the right order</span>';
      $('#gbank', el).innerHTML = bank.map(x => `<button class="tile-w ${ans.includes(x) ? 'used' : ''}" data-b="${x.idx}" ${ans.includes(x) ? 'disabled' : ''}>${esc(x.t)}</button>`).join('');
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
      once(ok, answerOf(it.e), gPlain(it.e[0]));
    };
    draw();
  } else if (it.type === 'fix') {
    const [wrong, rightS] = it.w;
    const opts = shuffle([{ s: wrong, ok: false }, { s: rightS, ok: true }]);
    el.innerHTML = `${tag}<h2 class="gprompt">Which sentence is correct?</h2>
      <div class="opts col">${opts.map((o, k) => `<button class="opt gsent-opt" data-k="${k}">${esc(gPlain(o.s))}</button>`).join('')}</div>`;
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
      <div class="opts col">${opts.map(o => `<button class="opt" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    $('.opts', el).onclick = ev => {
      const b = ev.target.closest('.opt'); if (!b || answered) return;
      const ok = b.dataset.o === answer;
      $$('.opt', el).forEach(x => { x.disabled = true; if (x.dataset.o === answer) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      once(ok, ok ? '' : `<div class="gzh">${esc(answer)}</div><p class="small">${esc(u.idea)}</p>`, /[一-鿿]/.test(answer) ? answer : '');
    };
  }
}
