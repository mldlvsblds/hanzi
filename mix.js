// 🔀 Mix: short lessons that shuffle whole-sentence exercises from the selected lessons.
// Sentences come from the flashcard examples (data/cards.json), grammar.json and data/dialogs.json.
let DIALOGS = [];
const dialogsReady = fetch('data/dialogs.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { DIALOGS = j.dialogs; }).catch(() => { });

// ---------- sentences ----------
// "我家有四口人。" + "Wǒ jiā yǒu sì kǒu rén." → "我 家 有 四 口 人 。" (the spaces in the pinyin mark the words)
function mixTokens(zh, py) {
  if (/[^\p{Script=Han}，。？！、]/u.test(zh)) return null; // dialogs with dashes, letters…
  const cs = [...zh], out = []; let i = 0;
  const punct = () => { while (i < cs.length && !isHan(cs[i])) out.push(cs[i++]); };
  for (const word of py.split(/\s+/)) {
    let n = sylls(word).length; if (!n) continue;
    punct();
    const plain = word.replace(/[^\p{L}]/gu, '');
    let han = 0; while (i + han < cs.length && isHan(cs[i + han])) han++;
    if (/r$/i.test(plain) && cs[i + n] === '儿') n++; // 哪儿 = nǎr, 这儿 = zhèr
    if (n > han) return null;
    out.push(cs.slice(i, i + n).join('')); i += n;
  }
  punct();
  return i === cs.length ? out : null;
}
const MIX_TIME = /^(今天|明天|昨天|现在|今年|明年|去年|上午|下午|中午|晚上|早上|星期.|.{1,3}[点号月分半])$/;
const MIX_PRON = /^(我|你|您|他|她|我们|你们|他们|她们)$/;
// time words may stand before or right after the subject: 我明天去 = 明天我去
function mixAlt(toks) {
  const run = from => { let k = from; while (k < toks.length && MIX_TIME.test(toks[k])) k++; return k; };
  if (MIX_PRON.test(toks[0])) { const e = run(1); if (e > 1 && e < toks.length) return [...toks.slice(1, e), toks[0], ...toks.slice(e)]; }
  const e = run(0);
  if (e > 0 && MIX_PRON.test(toks[e] || '') && e + 1 < toks.length) return [toks[e], ...toks.slice(0, e), ...toks.slice(e + 1)];
  return null;
}
function mixPool(everything) {
  const byWord = new Map(state.words.map(w => [w.h, w])), seen = new Set(), all = [];
  const add = s => { const k = hanChars(s.zh).join(''); if (!seen.has(k)) { seen.add(k); all.push({ ...s, k }); } };
  for (const u of GRAM || []) for (const e of u.ex) {
    const key = gKey(e[0]), ch = e[3] || u.choices;
    add({ zh: gPlain(e[0]), toks: gToks(e[0]).map(t => t.replace(/^\*/, '')), src: e[0].replace(/\*/g, ''), py: e[1], en: e[2], lesson: u.lesson, unit: u, key, choices: key && ch && ch.length > 1 ? uniq([key, ...ch]) : null });
  }
  for (const [word, e] of Object.entries((typeof CARDS !== 'undefined' && CARDS && CARDS.ex) || {})) {
    const w = byWord.get(word), toks = w && mixTokens(e[0], e[1]); if (!toks) continue;
    const alt = mixAlt(toks);
    add({ zh: e[0], toks, src: toks.join(' ') + (alt ? '|' + alt.join(' ') : ''), py: e[1], en: e[2], lesson: w.lesson, key: toks.includes(word) ? word : null });
  }
  if (everything) return all;
  const mine = all.filter(s => state.sel.has(s.lesson));
  return mine.length >= 12 ? mine : all;
}

// ---------- wrong answers that are really wrong ----------
const GLOSS_STOP = new Set(['to', 'the', 'a', 'an', 'of', 'be', 'is', 'in', 'on', 'at', 'for', 'it', 'and', 'or', 'some', 'very', 'word', 'measure', 'name', 'particle']);
const gloss = m => new Set(String(m || '').toLowerCase().split(/[^a-z]+/).filter(x => x && !GLOSS_STOP.has(x)));
const isName = w => /\(a .*name\)|surname/i.test(w.m);
function mixDistractors(key, toks, n) {
  const byWord = new Map(state.words.map(w => [w.h, w])), kw = byWord.get(key), kg = gloss(kw && kw.m);
  const verb = m => /^to /.test(m || ''), plainPy = p => String(p).toLowerCase().replace(/[^\p{L}]/gu, '');
  const sounds = new Set(toks.map(t => byWord.get(t)).filter(Boolean).map(w => plainPy(w.p)));
  const pool = shuffle(active()).filter(w => !isName(w) && hanChars(w.h).join('') === w.h && !toks.includes(w.h) && !toks.join('').includes(w.h)
    && !sounds.has(plainPy(w.p)) && ![...gloss(w.m)].some(x => kg.has(x)));
  const score = w => (Math.abs(w.h.length - key.length) ? 0 : 2) + (kw && verb(w.m) === verb(kw.m) ? 2 : 0);
  const out = [], sy = new Set();
  for (const w of pool.sort((a, b) => score(b) - score(a))) { if (sy.has(plainPy(w.p))) continue; sy.add(plainPy(w.p)); out.push(w.h); if (out.length === n) break; }
  return out;
}

// ---------- exercises (renderEx in grammar.js draws 'build' and 'choose'; the others draw themselves) ----------
const mixAnswer = s => `<div class="gzh">${esc(s.zh)}</div><div class="gpy">${toneHtml(s.py)}</div><div class="gen">${esc(s.en)}</div>`;
const MIX_MAKE = {
  fill(s) {
    const byWord = new Map(state.words.map(w => [w.h, w]));
    const cand = s.toks.filter(t => byWord.has(t) && !isName(byWord.get(t)) && s.toks.filter(x => x === t).length === 1);
    const key = s.key && s.toks.includes(s.key) ? s.key : cand.length ? pick(cand) : null;
    if (!key || s.toks.filter(t => !PUNCT.test(t)).length < 2) return null;
    const choices = s.choices && key === s.key ? s.choices : [key, ...mixDistractors(key, s.toks, 3)];
    if (choices.length < 3) return null;
    let done = false;
    const toks = s.toks.map(t => t === key && !done ? (done = true, '*' + t) : t).join(' ');
    return { type: 'choose', u: { title: 'Fill the gap', src: s.unit }, e: [toks, s.py, s.en], key, choices };
  },
  build(s, listen) {
    const n = gWords(s.toks).length; if (n < 3 || n > 10) return null;
    const extra = mixDistractors(s.key || s.toks[0], s.toks, n > 5 ? 2 : 3);
    return { type: 'build', listen, extra: extra.length, u: { title: listen ? 'Listen and build' : 'Build the sentence', choices: extra, src: s.unit }, e: [s.src, s.py, s.en] };
  },
  listen(s) { return MIX_MAKE.build(s, true); },
  meaning(s, pool, hear) {
    const near = shuffle(pool.filter(x => x.en !== s.en && x.k !== s.k)).sort((a, b) => Math.abs(a.en.length - s.en.length) - Math.abs(b.en.length - s.en.length)).slice(0, 8);
    const opts = shuffle([s.en, ...uniq(near.map(x => x.en)).slice(0, 8).sort(() => Math.random() - .5).slice(0, 2)]);
    if (opts.length < 3) return null;
    return { type: 'meaning', mk: `s|${hear ? 'hear' : 'read'}|${s.k}`, render(el, finish) {
      el.innerHTML = `<p class="eyebrow">${hear ? 'Listening' : 'Reading'}</p><h2 class="gprompt">What does it mean?</h2>
        ${hear ? `${mixPlay(s.zh)}<p class="center"><button class="link" id="mxShow">Can't listen? Show the text</button></p><div class="gsent pysent hidden" id="mxText">${pySentence(s.zh, s.py)}</div>`
        : `<div class="gsent pysent" data-say="${esc(s.zh)}">${pySentence(s.zh, s.py)} <span class="say-ico">🔊</span></div>`}
        <div class="opts col">${opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
      if (hear) { speak(s.zh); $('#mxShow', el).onclick = () => { $('#mxText', el).classList.remove('hidden'); $('#mxShow', el).remove(); }; }
      mixPick(el, opts.indexOf(s.en), ok => finish(ok, mixAnswer(s) + (ok ? '' : hintWords(s.toks)), s.zh));
    } };
  },
  hear(s, pool) { return MIX_MAKE.meaning(s, pool, true); }
};
const mixPlay = zh => `<div class="mx-play"><button class="mx-spk" data-say="${esc(zh)}" aria-label="Play the sentence">🔊</button></div>`;
function mixPick(el, right, done) {
  $('.opts', el).onclick = ev => {
    const b = ev.target.closest('.opt'); if (!b || b.disabled) return;
    const ok = +b.dataset.i === right;
    $$('.opt', el).forEach((x, i) => { x.disabled = true; if (i === right) x.classList.add('right'); });
    if (!ok) b.classList.add('wrong');
    done(ok);
  };
}
function mixDialog(d) {
  const opts = shuffle([d.b, ...d.wrong]), line = (who, cls, html) => `<div class="mx-line ${cls}"><span class="mx-who">${who}</span><div class="mx-bub">${html}</div></div>`;
  return { type: 'dialog', mk: 'd|dialog|' + d.a[0], render(el, finish) {
    el.innerHTML = `<p class="eyebrow">Dialog</p><h2 class="gprompt">Which sentence fits?</h2>
      ${line('A', '', `<div class="pysent" data-say="${esc(d.a[0])}">${pySentence(d.a[0], d.a[1])}</div>`)}
      ${line('B', 'b', '<div id="mxB" class="pysent"><span class="muted">＿＿＿＿</span></div>')}
      <div class="opts col">${opts.map((o, i) => `<button class="opt gsent-opt pysent" data-i="${i}">${pySentence(o[0], o[1])}</button>`).join('')}</div>`;
    speak(d.a[0]);
    mixPick(el, opts.indexOf(d.b), ok => {
      $('#mxB', el).innerHTML = pySentence(d.b[0], d.b[1]);
      finish(ok, `<div class="gen">A: ${esc(d.a[2])}</div><div class="gen">B: ${esc(d.b[2])}</div>${ok ? '' : hintDialog(d.a[0])}`, d.b[0]);
    });
  } };
}
function mixPairs() {
  const words = [], used = new Set(), py = new Set();
  for (const w of shuffle(active())) {
    const g = [...gloss(w.m)]; if (isName(w) || !g.length || g.some(x => used.has(x)) || py.has(w.p) || words.some(x => x.h === w.h)) continue;
    g.forEach(x => used.add(x)); py.add(w.p); words.push(w); if (words.length === 5) break;
  }
  if (words.length < 5) return null;
  return { type: 'pairs', render(el, finish) {
    const L = shuffle(words), Rr = shuffle(words); let sel = null, left = 5, miss = 0;
    el.innerHTML = `<p class="eyebrow">Words</p><h2 class="gprompt">Match the pairs</h2><div class="mx-pairs">${L.map((w, i) =>
      `<button class="opt" data-s="h" data-w="${words.indexOf(w)}">${pyWord(w.h, w.p)}</button><button class="opt mx-en" data-s="e" data-w="${words.indexOf(Rr[i])}">${esc(w && Rr[i].m)}</button>`).join('')}</div>`;
    $('.mx-pairs', el).onclick = ev => {
      const b = ev.target.closest('.opt'); if (!b || b.disabled) return;
      if (b.dataset.s === 'h') speak(words[+b.dataset.w].h);
      if (!sel || sel.dataset.s === b.dataset.s) { if (sel) sel.classList.remove('sel'); sel = sel === b ? null : b; if (sel) sel.classList.add('sel'); return; }
      const a = sel; sel = null; a.classList.remove('sel');
      if (a.dataset.w === b.dataset.w) { [a, b].forEach(x => { x.disabled = true; x.classList.add('right'); }); if (!--left) finish(miss < 2, miss ? `<p class="small">${miss} wrong ${miss === 1 ? 'try' : 'tries'}</p>` : ''); }
      else { miss++; logAnswer('w|read|' + words[+(a.dataset.s === 'h' ? a : b).dataset.w].id, false); [a, b].forEach(x => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake', 'wrong'); setTimeout(() => x.classList.remove('shake', 'wrong'), 400); }); }
    };
  } };
}

// ---------- one lesson ----------
const MIX_LEN = { short: 8, normal: 12, long: 20 };
const MIX_PLAN = ['build', 'fill', 'listen', 'dialog', 'meaning', 'build', 'fill', 'pairs', 'hear', 'build', 'dialog', 'fill', 'listen', 'build', 'meaning', 'fill', 'dialog', 'build', 'hear', 'fill'];
function mixItems(n) {
  const pool = mixPool(), cnt = store.get('mixSeen', {});
  const fresh = shuffle(pool).sort((a, b) => (cnt[a.k] || 0) - (cnt[b.k] || 0)); // least-practised sentences first
  const mine = DIALOGS.filter(d => state.sel.has(d.l)), dlg = shuffle(mine.length >= 2 ? mine : DIALOGS);
  let plan = MIX_PLAN.slice(0, n);
  for (let k = 0; k < 60; k++) { plan = shuffle(plan); if (plan[0] !== 'listen' && plan.every((t, i) => !i || t !== plan[i - 1])) break; }
  const used = new Set(), out = [];
  const sentence = make => { for (const s of fresh) { if (used.has(s.k)) continue; const it = make(s, pool); if (it) { used.add(s.k); it.k = s.k; return it; } } return null; };
  for (const t of plan) {
    const it = t === 'pairs' ? mixPairs() : t === 'dialog' ? (dlg.length ? mixDialog(dlg.pop()) : null) : sentence((s, p) => t === 'listen' ? MIX_MAKE.listen(s) : t === 'build' ? MIX_MAKE.build(s) : MIX_MAKE[t](s, p));
    const x = it || sentence(s => MIX_MAKE.build(s)); if (x) out.push(x);
  }
  return out;
}
routes.mix = id => {
  if (!GRAM || !CARDS) { view().innerHTML = '<p class="muted pad">Loading…</p>'; Promise.all([gramReady, cardsReady, dialogsReady]).then(() => location.hash.startsWith('#/mix') && (CARDS || (CARDS = { ex: {}, chars: {}, comps: {} }), render())); return; }
  const len = store.get('mixLen', 'normal');
  if (id === 'go') return gPractice([], 'Mixed sentences', 0, null, {
    items: () => mixItems(MIX_LEN[store.get('mixLen', 'normal')] || 12), back: '#/mix', backLabel: 'Back', hist: 'Mix', retries: 8,
    onAnswer: it => { if (it.k) { const c = store.get('mixSeen', {}); c[it.k] = (c[it.k] || 0) + 1; store.set('mixSeen', c); } }
  });
  const pool = mixPool(), cnt = store.get('mixSeen', {}), seen = pool.filter(s => cnt[s.k]).length;
  const label = k => `${{ short: 'Short', normal: 'Normal', long: 'Long' }[k]} · ${MIX_LEN[k]}`;
  view().innerHTML = `<div class="mx-intro"><h1>🔀 Mixed sentences</h1>
    <p class="muted">Fill gaps, build sentences, listen, complete dialogs and match words, all shuffled. What you get wrong comes back at the end.</p>
    <div class="seg" id="mixLen">${Object.keys(MIX_LEN).map(k => `<button data-v="${k}" class="${k === len ? 'on' : ''}">${label(k)}</button>`).join('')}</div>
    <a class="btn primary wide big" href="#/mix/go">▶ Start</a>
    <div class="bar"><span style="width:${pool.length ? seen / pool.length * 100 : 0}%"></span></div>
    <p class="muted small">${seen} of ${pool.length} sentences practised · from the lessons you selected on Home</p></div>`;
  $('#mixLen').onclick = e => { const b = e.target.closest('button'); if (!b) return; store.set('mixLen', b.dataset.v); $$('#mixLen button').forEach(x => x.classList.toggle('on', x === b)); };
};
