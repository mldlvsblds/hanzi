// 📕 Mistake notebook: everything answered wrong anywhere in the app, and a session to fix it.
// Recording (logAnswer) lives in app.js. Keys say what was wrong and are turned back into exercises here:
//   w|read·recall·hear·pinyin·write|word id     s|use·hear·read|hanzi of the sentence
//   x|grammar unit|wrong sentence or question   d|dialog|first line   q|drill|subject
const MIS_LABEL = {
  read: 'Hanzi → meaning', recall: 'Meaning → hanzi', hear: 'Listening', pinyin: 'Pinyin', write: 'Writing',
  's.use': 'Build the sentence', 's.hear': 'Listening', 's.read': 'Sentence meaning', fill: 'Fill in the blank', measure: 'Measure word', sandhi: 'Tone change',
  radical: 'Radical', structure: 'Character structure', strokeCount: 'Stroke count', nthStroke: 'Stroke order', sentenceType: 'Sentence type',
  pictureSentence: 'Sentence & picture', reply: 'Dialog reply', pinyinRule: 'Pinyin spelling'
};
const MIS_CATS = [['all', 'All'], ['words', 'Words'], ['write', 'Writing'], ['listen', 'Listening'], ['grammar', 'Sentences'], ['chars', 'Characters & tones']];
const misSplit = key => { const [kind, sub, ...r] = key.split('|'); return { kind, sub, id: r.join('|') }; };
function misCat(key) {
  const { kind, sub } = misSplit(key);
  if (sub === 'hear') return 'listen';
  if (kind === 'w') return sub === 'write' ? 'write' : 'words';
  return kind === 'q' && ['radical', 'structure', 'strokeCount', 'nthStroke', 'sandhi', 'pinyinRule'].includes(sub) ? 'chars' : 'grammar';
}
// → { zh, py, en, label, make() } or null when the word or sentence no longer exists in the app
function misResolve(key, pool) {
  const { kind, sub, id } = misSplit(key);
  if (kind === 'w') {
    const w = state.words.find(x => x.id === id); if (!w) return null;
    const make = { read: () => G.meaning(w, 'read'), recall: () => G.meaning(w, 'recall'), hear: () => G.listen(w), pinyin: () => G.pinyin(w), write: () => G.write(w) }[sub];
    return make && { zh: w.h, py: w.p, en: w.m, label: MIS_LABEL[sub], make };
  }
  if (kind === 's') {
    const s = pool.find(x => x.k === id); if (!s) return null;
    const ways = { use: ['build', 'fill'], hear: ['listen', 'hear'], read: ['meaning'] }[sub]; if (!ways) return null;
    return { zh: s.zh, py: s.py, en: s.en, label: MIS_LABEL['s.' + sub], make: () => { for (const t of [...shuffle(ways), 'meaning']) { const it = t === 'listen' ? MIX_MAKE.listen(s) : MIX_MAKE[t](s, pool); if (it) return it; } return null; } };
  }
  if (kind === 'x') {
    const u = GRAM.find(x => x.id === sub); if (!u) return null;
    const w = (u.wrong || []).find(x => gPlain(x[0]) === id); if (w) return { zh: gPlain(w[1]), en: 'not: ' + gPlain(w[0]), label: u.title, make: () => ({ type: 'fix', u, w }) };
    const q = (u.q || []).find(x => x[0] === id); return q ? { en: q[0], label: u.title, make: () => ({ type: 'quiz', u, q }) } : null;
  }
  if (kind === 'd') { const d = DIALOGS.find(x => x.a[0] === id); return d ? { zh: d.a[0], py: d.a[1], en: d.a[2], label: 'Dialog', make: () => mixDialog(d) } : null; }
  if (kind === 'q' && MIS_LABEL[sub] && G[sub] && misSubject(sub, id)) return { ...misSubject(sub, id), label: MIS_LABEL[sub], make: () => G[sub](id) };
  return null;
}
// what a drill entry looks like in the list; null = no longer part of the drills
function misSubject(sub, id) {
  const has = { fill: () => D.fill.some(x => x[0] === id), measure: () => D.measure.some(x => x[0] === id), sandhi: () => D.sandhi.some(x => x[0] === id),
    pictureSentence: () => D.pictureSentences.some(x => x[0] === id), reply: () => D.dialogues.some(x => x[0] === id), pinyinRule: () => D.pinyinRules.some(x => x[1] === id),
    radical: () => D.radicals[id], structure: () => D.structures[id] || Object.values(D.structures).some(s => s.chars.includes(id)), sentenceType: () => D.sentences[id] }[sub];
  if (has && !has()) return null;
  if (sub === 'radical') return { zh: id, en: D.radicals[id].name };
  if (sub === 'structure' && D.structures[id]) return { en: D.structures[id].name };
  if (sub === 'sentenceType') return { en: id === 'nominal' ? 'Nominal predicate 名词谓语句' : 'Adjective predicate 形容词谓语句' };
  if (sub === 'pinyinRule') { const r = D.pinyinRules.find(x => x[1] === id); return { en: `${r[0]} → ${numToMarks(id)}` }; }
  return { zh: id };
}
// a drill question (mcq, multi, write) inside a practice session
const misDrill = q => ({ type: 'drill', render(el, finish) {
  let res = false;
  drawQ(q, el, '', ok => { res = ok; }, html => finish(res, html.replace(/^<p>(✅ Correct!|❌ Not quite\.|✅|❌)\s*/, '<p>')));
} });
async function misItem(key, info) {
  try { const x = await info.make(); if (!x) return null; const it = x.section ? misDrill(x) : x; it.mk = key; return it; } catch (e) { return null; }
}
const misReady = () => Promise.all([gramReady, cardsReady, dialogsReady]).then(() => { if (!CARDS) CARDS = { ex: {}, chars: {}, comps: {} }; });
const MIS_LEN = 15;
let misFilter = 'all';
function misEntries() {
  const pool = mixPool(true);
  return Object.keys(mistakes).filter(k => mistakes[k].ok < 2).map(key => ({ key, m: mistakes[key], cat: misCat(key), info: misResolve(key, pool) }))
    .filter(x => x.info).sort((a, b) => misDue(b.m) - misDue(a.m) || b.m.n - a.m.n || b.m.t - a.m.t);
}
async function misSession(early) {
  const hash = location.hash;
  view().innerHTML = '<p class="muted pad">Loading…</p>';
  await misReady();
  const list = misEntries().filter(x => (misFilter === 'all' || x.cat === misFilter) && (early || misDue(x.m)));
  const items = (await Promise.all(shuffle(list.slice(0, MIS_LEN)).map(x => misItem(x.key, x.info)))).filter(Boolean);
  if (location.hash !== hash) return;
  if (!items.length) { if (list.length) toast('These need an internet connection once.'); return go('#/mistakes'); }
  gPractice([], 'Review', 0, null, { items: () => items, back: '#/mistakes', backLabel: 'Back to notebook', hist: 'Mistakes', retries: MIS_LEN, again: () => misSession(early) });
}
routes.mistakes = mode => {
  if (!GRAM || !CARDS) { view().innerHTML = '<p class="muted pad">Loading…</p>'; misReady().then(() => location.hash.startsWith('#/mistakes') && render()); return; }
  if (mode === 'go' || mode === 'early') return misSession(mode === 'early');
  const all = misEntries(), fixed = Object.values(mistakes).filter(m => m.ok >= 2 && !m.rm).length;
  if (misFilter !== 'all' && !all.some(x => x.cat === misFilter)) misFilter = 'all';
  const list = misFilter === 'all' ? all : all.filter(x => x.cat === misFilter), due = list.filter(x => misDue(x.m)), later = list.length - due.length;
  const row = x => `<li class="mis ${misDue(x.m) ? '' : 'later'}">
      <div class="mis-t">${x.info.zh ? `<b class="mis-h">${esc(x.info.zh)}</b> ` : ''}${x.info.py ? `<span class="mis-p">${toneHtml(x.info.py)}</span>` : ''}
        ${x.info.en ? `<span class="mis-m">${esc(x.info.en)}</span>` : ''}
        <span class="mis-l">${esc(x.info.label)} · wrong ${x.m.n}×${x.m.ok ? ' · <span class="mis-ok">✓ right once</span>' : ''}</span></div>
      ${x.info.zh && hanChars(x.info.zh).length ? audioBtn(x.info.zh.replace(/＿+/g, '，')) : ''}<button class="icon-btn" data-rm="${esc(x.key)}" aria-label="Remove from notebook">✕</button></li>`;
  view().innerHTML = `<h1>📕 Mistakes</h1>
    <p class="muted">What you get wrong anywhere in the app lands here. Get it right on two different days and it leaves the notebook.</p>
    ${all.length ? `<div class="chips mis-cats">${MIS_CATS.filter(([k]) => k === 'all' || all.some(x => x.cat === k)).map(([k, t]) => `<button class="chip ${k === misFilter ? 'on' : ''}" data-c="${k}">${t} ${k === 'all' ? all.length : all.filter(x => x.cat === k).length}</button>`).join('')}</div>
    ${due.length ? `<a class="btn primary wide big" href="#/mistakes/go">▶ Review ${Math.min(due.length, MIS_LEN)}${due.length > MIS_LEN ? ` of ${due.length}` : ''}</a>`
      : `<div class="mis-done"><b>✅ Done for today.</b> <span class="muted">${later} come${later === 1 ? 's' : ''} back tomorrow.</span> <a class="link" href="#/mistakes/early">Practise anyway</a></div>`}
    <p class="muted small">${due.length} to review today${later ? ` · ${later} right once, back on another day` : ''}${fixed ? ` · ${fixed} fixed` : ''}</p>
    <ul class="mis-list">${list.slice(0, 100).map(row).join('')}</ul>${list.length > 100 ? `<p class="muted small">and ${list.length - 100} more</p>` : ''}`
    : `<div class="mis-done"><b>${fixed ? `🎉 Nothing left. ${fixed} fixed.` : 'Nothing here yet.'}</b> <span class="muted">Practise with <a href="#/mix">Mix</a>, <a href="#/quiz">Drills</a> or <a href="#/cards">Flashcards</a>, and your mistakes are collected here.</span></div>`}`;
  view().onclick = e => {
    if (!location.hash.startsWith('#/mistakes')) return;
    const c = e.target.closest('[data-c]'), r = e.target.closest('[data-rm]');
    if (c && c.closest('.mis-cats')) { misFilter = c.dataset.c; routes.mistakes(); }
    else if (r) { const y = scrollY; mistakes[r.dataset.rm] = { ...mistakes[r.dataset.rm], ok: 2, rm: 1, t: Date.now() }; store.set('mistakes', mistakes); routes.mistakes(); scrollTo(0, y); toast('Removed from the notebook'); }
  };
};
