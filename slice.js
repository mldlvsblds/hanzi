'use strict';
/* 切字 Slice — a clue appears, characters fly up, swipe the one that matches.
   Uses the words from the selected lessons (1–2 character words). */

// Extras that fly up now and then. Slicing one never costs a heart.
const POWERUPS = {
  heart: { icon: '🥙', label: '+1 heart' },
  double: { icon: '🧧', label: 'Double points!' },
  slow: { icon: '❄️', label: 'Slow motion' },
};
const MAX_LIVES = 5;
const SLICE_MODES = [['mix', 'Mix'], ['meaning', 'Meaning'], ['pinyin', 'Pinyin'], ['listen', 'Listen']];

function slicePool() {
  const ok = w => { const c = hanChars(w.h); return c.length >= 1 && c.length <= 2 && c.join('') === w.h && !/\(a name\)|surname/i.test(w.m); };
  const uniqH = list => list.filter((w, i, a) => a.findIndex(x => x.h === w.h) === i);
  let pool = uniqH(active().filter(ok));
  if (pool.length < 8) pool = uniqH(state.words.filter(ok));
  return pool;
}


// ---------- scoreboard ----------
// Mine: top 10 on this device. Friends: one best score per signed-in player in Firestore slice/{uid}.
const sliceTop = () => store.get('sliceTop', []);
function saveLocalScore(score, mode) {
  if (!score) return -1;
  const t = Date.now();
  const list = [...sliceTop(), { score, mode, t }].sort((a, b) => b.score - a.score).slice(0, 10);
  store.set('sliceTop', list);
  return list.findIndex(x => x.t === t);
}
const sliceSignedIn = () => typeof cloud !== 'undefined' && cloud.ready && !!cloud.user;
const cleanName = v => String(v || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
async function submitOnline(score) {
  const name = cleanName(store.get('sliceName', ''));
  if (!sliceSignedIn()) return 'signedout';
  if (!name) return 'needname';
  const ref = cloud.db.collection('slice').doc(cloud.user.uid);
  try {
    const cur = await ref.get();
    const prev = cur.exists ? cur.data().score || 0 : 0;
    if (score <= prev && cur.exists && cur.data().name === name) return 'kept:' + prev;
    await ref.set({ name, score: Math.max(score, prev), t: firebase.firestore.FieldValue.serverTimestamp() });
    return score > prev ? 'new' : 'kept:' + prev;
  } catch (e) { return 'error'; }
}
async function fetchBoard() {
  const q = await cloud.db.collection('slice').orderBy('score', 'desc').limit(25).get();
  return q.docs.map(d => ({ uid: d.id, ...d.data() }));
}
function boardRows(list, mine) {
  const medal = i => ['🥇', '🥈', '🥉'][i] || (i + 1);
  return `<ol class="board">${list.map((r, i) => `<li class="${mine(r) ? 'me' : ''}"><span class="rk">${medal(i)}</span><span class="nm">${esc(r.name)}</span><b>${r.score}</b></li>`).join('')}</ol>`;
}
function nameForm(id, label) {
  return `<form class="sl-name" id="${id}"><label for="${id}In">${label}</label><div class="row"><input id="${id}In" maxlength="20" autocomplete="nickname" placeholder="e.g. Xiǎo Lóng" value="${esc(store.get('sliceName', ''))}"><button class="btn primary">Save</button></div><p class="muted small">Friends who are signed in see this name next to your best score. Don't use your full name if you'd rather not.</p></form>`;
}
function bindNameForm(id, after) {
  const f = $('#' + id); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const n = cleanName($('#' + id + 'In').value);
    if (!n) { toast('Pick a nickname first'); return; }
    store.set('sliceName', n);
    const best = Math.max(0, ...sliceTop().map(x => x.score));
    const res = best ? await submitOnline(best) : 'ok';
    if (res === 'error') toast('Could not reach the scoreboard — try again later'); else toast('Saved');
    after && after();
  };
}
async function renderBoard(el, tab) {
  if (!el) return;
  if (tab === 'mine') {
    const l = sliceTop();
    el.innerHTML = l.length ? boardRows(l.map(x => ({ name: new Date(x.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' · ' + (SLICE_MODES.find(m => m[0] === x.mode) || ['', ''])[1], score: x.score })), () => false)
      : '<p class="muted">No games yet — your top 10 will show up here.</p>';
    return;
  }
  if (!sliceSignedIn()) {
    el.innerHTML = `<p class="muted">${typeof cloud !== 'undefined' && cloud.ready ? '<a href="#/login">Sign in</a> to compete with friends.' : 'The friends scoreboard needs an internet connection.'}</p>`;
    return;
  }
  if (!cleanName(store.get('sliceName', ''))) {
    el.innerHTML = nameForm('nmBoard', 'Pick a nickname to join the scoreboard');
    bindNameForm('nmBoard', () => renderBoard(el, 'friends'));
    return;
  }
  el.innerHTML = '<p class="muted">Loading scoreboard…</p>';
  try {
    const list = await fetchBoard();
    const me = cloud.user.uid;
    el.innerHTML = (list.length ? boardRows(list, r => r.uid === me) : '<p class="muted">Nobody on the board yet — be the first!</p>')
      + `<p class="muted small sl-me">You play as <b>${esc(store.get('sliceName', ''))}</b> · <button class="linkbtn" id="nmChange">change</button></p>`;
    $('#nmChange').onclick = () => { el.innerHTML = nameForm('nmBoard', 'Your nickname'); bindNameForm('nmBoard', () => renderBoard(el, 'friends')); };
  } catch (e) {
    el.innerHTML = '<p class="muted">Could not load the scoreboard right now.</p>';
  }
}

routes.slice = () => {
  const best = store.get('sliceBest', 0), mode = store.get('sliceMode', 'mix');
  view().innerHTML = `
  <div class="slice-intro">
    <div class="slice-hero" aria-hidden="true"><span>切</span><span>字</span></div>
    <h1>Slice the hanzi</h1>
    <p class="muted">A clue appears at the top. Characters fly up — <b>swipe through the one that matches</b>.
    Slice a wrong one or let the right one fall, and you lose a heart.</p>
    <p class="muted small sl-extras">Extras: 🥙 shawarma +1 heart · 🧧 double points · ❄️ slow motion</p>
    <p class="muted small">Clue type</p>
    <div class="seg" id="slMode">${SLICE_MODES.map(([k, t]) => `<button data-v="${k}" class="${mode === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <button class="btn primary slice-go" id="slGo">Play</button>
    ${best ? `<p class="muted">Your best: <b>${best}</b></p>` : ''}
    <p class="muted small">${slicePool().length} words from your selected lessons</p>
    <section class="sl-boardbox">
      <h2>🏆 Scoreboard</h2>
      <div class="seg" id="slTab"><button data-v="friends" class="on">Friends</button><button data-v="mine">My top 10</button></div>
      <div id="slBoard"></div>
    </section>
  </div>`;
  let tab = 'friends';
  renderBoard($('#slBoard'), tab);
  $('#slTab').onclick = e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.v; $$('#slTab button').forEach(x => x.classList.toggle('on', x === b)); renderBoard($('#slBoard'), tab); };
  $('#slMode').onclick = e => { const b = e.target.closest('button'); if (!b) return; store.set('sliceMode', b.dataset.v); $$('#slMode button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#slGo').onclick = () => startSlice(store.get('sliceMode', 'mix'));
};

function startSlice(mode) {
  const pool = slicePool();
  view().innerHTML = `
  <div class="slice" id="slice">
    <canvas id="slCv" aria-label="Slice game: swipe the matching character"></canvas>
    <div class="sl-hud"><a href="#/slice" class="sl-x" aria-label="Quit">✕</a><span id="slHearts"></span><span class="sl-fx" id="slFx"></span><span class="sl-score" id="slScore">0</span></div>
    <div class="sl-prompt" id="slPrompt" aria-live="polite"></div>
    <div class="sl-over hidden" id="slOver"></div>
  </div>`;
  document.body.classList.add('gaming');
  const wrap = $('#slice'), cv = $('#slCv'), ctx = cv.getContext('2d');
  const col = { ink: cssVar('--ink'), surface: cssVar('--surface'), line: cssVar('--line'), accent: cssVar('--accent'), good: cssVar('--good'), bad: cssVar('--bad'), muted: cssVar('--muted') };
  const kai = cssVar('--kai') || 'serif', uiFont = cssVar('--font') || 'sans-serif';
  let W = 0, H = 0, R = 40, DPR = 1;
  // Each tile (with its shadow and calligraphy) is drawn once into a small image and reused every frame.
  // Shadows and big text are slow in iPhone Safari, so redrawing them 120×/s made the game lag.
  const sprites = new Map();
  // Game sound: recordings are decoded ahead of time and played through Web Audio.
  // Swapping an <audio> element's file on every slice made iOS stutter.
  const sfx = (() => {
    let ac = null; const bufs = new Map(), loading = new Map(), queue = [];
    const has = h => typeof audioIndex !== 'undefined' && audioIndex && audioIndex.has(fnv(h));
    const load = h => {
      if (!ac || bufs.has(h) || loading.has(h) || !has(h)) return loading.get(h);
      const pr = fetch('audio/' + fnv(h) + '.m4a').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
        .then(buf => { bufs.set(h, buf); }).catch(() => { }).finally(() => loading.delete(h));
      loading.set(h, pr); return pr;
    };
    const pump = () => { const h = queue.shift(); if (h === undefined || !ac) return; Promise.resolve(load(h)).then(() => setTimeout(pump, 30)); };
    return {
      unlock() { // must run inside a touch
        if (!ac) { try { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
          ac = new (window.AudioContext || window.webkitAudioContext)(); queue.push(...pool.map(w => w.h)); pump(); } catch (e) { ac = null; } }
        if (ac && ac.state === 'suspended') ac.resume().catch(() => { });
      },
      prep(h) { if (ac) { load(h); const i = queue.indexOf(h); if (i > 0) { queue.splice(i, 1); queue.unshift(h); } } },
      play(h) {
        const buf = ac && bufs.get(h);
        if (!buf) return speak(h);
        try { stopSpeech(); const src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.start(); } catch (e) { speak(h); }
      },
      close() { queue.length = 0; if (ac) { ac.close().catch(() => { }); ac = null; } }
    };
  })();
  const fit = () => {
    const top = $('header.top').getBoundingClientRect().bottom, navTop = $('.nav').getBoundingClientRect().top;
    W = wrap.clientWidth; H = Math.max(300, navTop - top);
    wrap.style.top = top + 'px'; wrap.style.height = H + 'px';
    const dpr = DPR = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.max(32, Math.min(54, Math.min(W, H) * 0.09));
    sprites.clear();
  };
  fit();
  addEventListener('resize', fit);

  // ---- game state ----
  let items = [], pieces = [], sparks = [], floats = [], trail = [];
  let score = 0, lives = 3, combo = 0, right = 0, waveIn = 0.9, sinceTarget = 0, shake = 0, over = false, last = null;
  let slowT = 0, doubleT = 0, wavesSincePow = 0;
  let target = null, kind = 'meaning';
  const toReview = new Map();
  const norm = p => stripTone(String(p)).toLowerCase().replace(/[^a-zü]/g, '');
  const matches = w => w.h === target.h || ((kind === 'pinyin' || kind === 'listen') && w.p.toLowerCase().replace(/\s/g, '') === target.p.toLowerCase().replace(/\s/g, '')) || (kind === 'meaning' && w.m === target.m);
  const hearts = () => { $('#slHearts').innerHTML = Array.from({ length: Math.max(3, lives) }, (_, i) => `<span class="${i < lives ? '' : 'lost'}">♥</span>`).join(''); };
  const fx = () => { const el = $('#slFx'); if (el) el.innerHTML = (doubleT > 0 ? `<span>🧧 ×2 ${Math.ceil(doubleT)}</span>` : '') + (slowT > 0 ? `<span>❄️ ${Math.ceil(slowT)}</span>` : ''); };
  hearts();

  function newTarget() {
    mark('target');
    const prev = target;
    const flying = new Set(items.filter(i => i.alive && i.w).map(i => i.w.h)); // never pick a word that is already falling
    const fresh = pool.filter(w => w !== prev && !flying.has(w.h));
    target = pick(fresh.length ? fresh : pool);
    kind = mode === 'mix' ? pick(['meaning', 'meaning', 'pinyin', 'listen']) : mode;
    const p = $('#slPrompt');
    p.innerHTML = kind === 'meaning' ? `<span class="sl-lab">Slice</span><b>${esc(target.m)}</b>`
      : kind === 'pinyin' ? `<span class="sl-lab">Slice</span><b class="sl-py">${toneHtml(target.p)}</b>`
        : `<span class="sl-lab">Slice what you hear</span><button class="sl-say" id="slSay" aria-label="Play again">🔊</button>`;
    p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
    sfx.prep(target.h);
    if (kind === 'listen') { sfx.play(target.h); $('#slSay').onclick = () => sfx.play(target.h); }
    sinceTarget = 99; // the next wave always carries the target
  }

  function similar(n) { // look-alike / sound-alike distractors first
    const tc = hanChars(target.h), comps = c => { const d = typeof CARDS !== 'undefined' && CARDS && CARDS.chars[c]; return d ? [d.r, d.s, d.p].filter(Boolean) : []; };
    const tComp = new Set(tc.flatMap(comps));
    return pool.filter(w => !matches(w))
      .map(w => {
        const c = hanChars(w.h); let s = Math.random() * 2;
        if (c.length === tc.length) s += 1;
        if (c.some(x => tc.includes(x))) s += 1.5;
        if (c.flatMap(comps).some(x => tComp.has(x))) s += 2;
        if (norm(w.p) === norm(target.p)) s += 1.5;
        return [s, w];
      }).sort((a, b) => b[0] - a[0]).slice(0, n * 2).map(x => x[1]).sort(() => Math.random() - .5).slice(0, n);
  }

  const level = () => Math.min(10, Math.floor(right / 4));
  const grav = () => H * (1.05 + level() * 0.05);
  function launch(w, delay, slot, slots, pow) {
    const g = grav(), x = W * (0.12 + 0.76 * (slot + 0.2 + Math.random() * 0.6) / slots);
    const apex = H * (0.2 + Math.random() * 0.25);
    const vy = -Math.sqrt(2 * g * (H + R - apex)), tFlight = -2 * vy / g;
    const vx = (W / 2 - x) * (0.2 + Math.random() * 0.5) / tFlight;
    items.push({ w, pow, x, y: H + R * 1.2, vx, vy, rot: (Math.random() - .5) * .25, vr: (Math.random() - .5) * .5, wide: !!w && hanChars(w.h).length > 1, delay, alive: true });
  }
  function wave() {
    mark('wave');
    const n = Math.min(4, 2 + (level() >= 3 ? 1 : 0) + (Math.random() < 0.25 ? 1 : 0));
    const targetUp = items.some(it => it.alive && it.w && it.w.h === target.h);
    const words = similar(n);
    if (!targetUp && (sinceTarget >= 1 || Math.random() < 0.6)) { words[Math.random() * words.length | 0] = target; sinceTarget = 0; } else sinceTarget++;
    // now and then an extra joins the wave (shawarma more likely when hearts are low)
    let pow = null;
    wavesSincePow++;
    if (right >= 2 && wavesSincePow >= 3 && Math.random() < 0.22) {
      const opts = [...(lives < MAX_LIVES ? ['heart', 'heart'] : []), ...(lives <= 1 ? ['heart', 'heart'] : []), 'double', 'slow'];
      pow = pick(opts); wavesSincePow = 0;
    }
    const n2 = words.length + (pow ? 1 : 0);
    const slots = shuffle(Array.from({ length: n2 }, (_, i) => i));
    words.forEach((w, i) => launch(w, i * 0.22, slots[i], n2));
    if (pow) launch(null, words.length * 0.22, slots[words.length], n2, pow);
    waveIn = Math.max(0.85, 1.9 - level() * 0.1);
  }

  function slice(it, ang) {
    mark('slice');
    it.alive = false;
    if (it.pow) return powerUp(it, ang);
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    halves(it, ang, nx, ny);
    const ok = matches(it.w);
    for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 220; sparks.push({ x: it.x, y: it.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c: ok ? col.good : col.bad }); }
    if (ok) {
      combo++; right++;
      const pts = 10 * (1 + Math.floor(combo / 3)) * (doubleT > 0 ? 2 : 1);
      score += pts; $('#slScore').textContent = score;
      floats.push({ x: it.x, y: it.y - R, text: `+${pts}${combo >= 3 ? `  ×${1 + Math.floor(combo / 3)}` : ''}`, c: col.good, life: 1 });
      floats.push({ x: it.x, y: it.y + R * 1.1, text: `${it.w.h} ${it.w.p}`, c: col.ink, life: 1, small: true });
      sfx.play(it.w.h);
      newTarget();
    } else {
      combo = 0; lives--; hearts(); shake = 0.35;
      try { navigator.vibrate && navigator.vibrate(90); } catch (e) { }
      floats.push({ x: it.x, y: it.y - R, text: `${it.w.h} = ${it.w.m}`, c: col.bad, life: 1.4, small: true });
      toReview.set(target.h, target); toReview.set(it.w.h, it.w);
      if (lives <= 0) end();
    }
  }
  // The two halves of a sliced tile are drawn once, when it is cut.
  function halves(it, ang, nx, ny) {
    const sp = sprite(it), S = Math.ceil(Math.hypot(sp.w, sp.h)), a = ang - it.rot;
    [1, -1].forEach(side => {
      const c = document.createElement('canvas'); c.width = c.height = Math.ceil(S * DPR);
      const g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, S / 2 * DPR, S / 2 * DPR);
      g.rotate(a); g.beginPath(); g.rect(-S, side > 0 ? 0 : -S, S * 2, S); g.clip(); g.rotate(-a);
      g.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
      pieces.push({ img: c, S, x: it.x, y: it.y, rot: it.rot, vr: it.vr, vx: it.vx + nx * 140 * side, vy: Math.min(it.vy, 0) * 0.3 + ny * 140 * side, life: 1 });
    });
  }
  function powerUp(it, ang) {
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    halves(it, ang, nx, ny);
    for (let i = 0; i < 22; i++) { const a = Math.random() * Math.PI * 2, sp = 100 + Math.random() * 260; sparks.push({ x: it.x, y: it.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2, c: '#f5b301' }); }
    if (it.pow === 'heart') { lives = Math.min(MAX_LIVES, lives + 1); hearts(); $('#slHearts').classList.remove('gain'); void $('#slHearts').offsetWidth; $('#slHearts').classList.add('gain'); }
    if (it.pow === 'double') doubleT = 8;
    if (it.pow === 'slow') slowT = 5;
    floats.push({ x: it.x, y: it.y - R, text: `${POWERUPS[it.pow].icon} ${POWERUPS[it.pow].label}`, c: '#d99a00', life: 1.4 });
    try { navigator.vibrate && navigator.vibrate([20, 40, 20]); } catch (e) { }
    fx();
  }
  function missed(it) {
    combo = 0; lives--; hearts(); shake = 0.25;
    floats.push({ x: Math.min(W - 80, Math.max(80, it.x)), y: H - 40, text: `Missed ${it.w.h} ${it.w.p}`, c: col.bad, life: 1.6, small: true });
    toReview.set(it.w.h, it.w);
    if (lives <= 0) end(); else newTarget();
  }

  // ---- input ----
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
  let down = false;
  cv.onpointerdown = e => { sfx.unlock(); if (over) return; down = true; last = pos(e); trail = [last]; try { cv.setPointerCapture(e.pointerId); } catch (_) { } };
  cv.onpointermove = e => {
    if (!down || over) return;
    const p = pos(e), dx = p.x - last.x, dy = p.y - last.y;
    if (dx * dx + dy * dy < 9) return;
    trail.push(p);
    for (const it of items) {
      if (!it.alive || it.delay > 0) continue;
      const hr = it.wide ? R * 1.3 : R * 1.05;
      // distance from item centre to the swipe segment
      const l2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((it.x - last.x) * dx + (it.y - last.y) * dy) / l2));
      const cx = last.x + t * dx - it.x, cy = last.y + t * dy - it.y;
      if (cx * cx + cy * cy < hr * hr) { slice(it, Math.atan2(dy, dx)); if (over) break; }
    }
    last = p;
  };
  cv.onpointerup = cv.onpointercancel = () => { down = false; };

  // ---- drawing ----
  function sprite(it) {
    const key = it.pow || it.w.h;
    let sp = sprites.get(key);
    if (sp) return sp;
    const w = it.wide ? R * 2.7 : R * 2, h = it.wide ? R * 1.75 : R * 2, pad = 16;
    const c = document.createElement('canvas');
    c.width = Math.ceil((w + pad * 2) * DPR); c.height = Math.ceil((h + pad * 2) * DPR);
    const g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, (w / 2 + pad) * DPR, (h / 2 + pad) * DPR);
    paintTile(g, it, w, h);
    sp = { c, w: w + pad * 2, h: h + pad * 2 };
    sprites.set(key, sp);
    return sp;
  }
  function tile(it, alpha = 1) {
    const sp = sprite(it);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
    ctx.globalAlpha = 1;
  }
  function paintTile(ctx, it, w, h) {
    ctx.fillStyle = col.surface; ctx.strokeStyle = col.line; ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.beginPath();
    if (it.wide) ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); else ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fill(); ctx.shadowColor = 'transparent';
    if (it.pow) { ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 4; }
    ctx.stroke();
    if (it.pow) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${Math.round(R * 1.1)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.fillText(POWERUPS[it.pow].icon, 0, R * 0.06); return;
    }
    ctx.fillStyle = col.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(it.wide ? R * 0.95 : R * 1.15)}px ${kai}`;
    ctx.fillText(it.w.h, 0, R * 0.04);
  }
  function textImg(text, color, size) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = `700 ${size}px ${uiFont}`;
    g.font = font; const w = Math.ceil(g.measureText(text).width) + 8, h = Math.ceil(size * 1.5);
    c.width = Math.ceil(w * DPR); c.height = Math.ceil(h * DPR);
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.font = font; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(text, w / 2, h * 0.7);
    return { c, w, h };
  }
  function draw() {
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (slowT > 0) { ctx.fillStyle = 'rgba(120, 180, 255, 0.10)'; ctx.fillRect(0, 0, W, H); }
    if (shake > 0) ctx.translate((Math.random() - .5) * 14 * shake, (Math.random() - .5) * 14 * shake);
    for (const it of items) if (it.alive && it.delay <= 0) { ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot); tile(it); ctx.restore(); }
    for (const p of pieces) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, p.life); ctx.drawImage(p.img, -p.S / 2, -p.S / 2, p.S, p.S); ctx.globalAlpha = 1; ctx.restore();
    }
    for (const s of sparks) { ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = s.c; ctx.fillRect(s.x - 3, s.y - 3, 6, 6); }
    ctx.globalAlpha = 1;
    const now = performance.now();
    trail = trail.filter(p => now - p.t < 140);
    if (trail.length > 1) {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col.accent;
      for (let i = 1; i < trail.length; i++) {
        ctx.globalAlpha = i / trail.length; ctx.lineWidth = 2 + 7 * i / trail.length;
        ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const f of floats) {
      if (!f.img) f.img = textImg(f.text, f.c, f.small ? 17 : 24);
      const im = f.img, x = Math.min(W - im.w / 2 - 6, Math.max(im.w / 2 + 6, f.x));
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.drawImage(im.c, x - im.w / 2, f.y - im.h * 0.7, im.w, im.h);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // ---- loop ----
  let prevT = performance.now(), raf = 0, drawMs = 0, fpsN = 0, fpsT = performance.now(), worst = 0, worstEv = '', lastEv = '';
  const mark = ev => { lastEv = ev; };
  const showFps = /[?&]fps\b/.test(location.search); // open the app with ?fps to see the frame rate
  const fpsEl = document.createElement('div'); fpsEl.className = 'sl-fps'; if (showFps) wrap.appendChild(fpsEl);
  function step(now) {
    if (!cv.isConnected) return stop();
    const gap = now - prevT; if (gap > worst && now - fpsT > 50) { worst = gap; worstEv = lastEv; } lastEv = '';
    const rdt = Math.min(0.05, gap / 1000); prevT = now;
    const dt = slowT > 0 ? rdt * 0.45 : rdt; // ❄️ slows the world, not the effects' timers
    if (!over) {
      const hadFx = slowT > 0 || doubleT > 0, sec = Math.ceil(slowT) + Math.ceil(doubleT);
      slowT = Math.max(0, slowT - rdt); doubleT = Math.max(0, doubleT - rdt);
      if (hadFx && Math.ceil(slowT) + Math.ceil(doubleT) !== sec) fx();
      waveIn -= dt; if (waveIn <= 0) wave();
      const g = grav();
      for (const it of items) {
        if (!it.alive) continue;
        if (it.delay > 0) { it.delay -= dt; continue; }
        it.x += it.vx * dt; it.y += it.vy * dt; it.vy += g * dt; it.rot += it.vr * dt;
        if (it.vy > 0 && it.y > H + R * 1.5) { it.alive = false; if (it.w && it.w.h === target.h) missed(it); }
      }
      items = items.filter(it => it.alive);
    }
    for (const p of pieces) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += H * 1.6 * dt; p.rot += p.vr * 3 * dt; p.life -= dt * 1.1; }
    pieces = pieces.filter(p => p.life > 0 && p.y < H + R * 3);
    for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; s.life -= dt * 2; }
    sparks = sparks.filter(s => s.life > 0);
    for (const f of floats) { f.y -= 40 * dt; f.life -= dt; }
    floats = floats.filter(f => f.life > 0);
    shake = Math.max(0, shake - dt);
    const t0 = performance.now(); draw(); drawMs = drawMs * 0.95 + (performance.now() - t0) * 0.05;
    if (showFps) { fpsN++; if (now - fpsT > 1000) { fpsEl.textContent = `${Math.round(fpsN * 1000 / (now - fpsT))} fps · worst ${Math.round(worst)} ms${worstEv ? ' (' + worstEv + ')' : ''} · draw ${drawMs.toFixed(1)} ms`; fpsN = 0; fpsT = now; worst = 0; worstEv = ''; } }
    raf = requestAnimationFrame(step);
  }
  function stop() { sfx.close(); cancelAnimationFrame(raf); removeEventListener('resize', fit); document.body.classList.remove('gaming'); }

  function end() {
    over = true; down = false;
    const best = store.get('sliceBest', 0), isBest = score > best;
    if (isBest) store.set('sliceBest', score);
    const localRank = saveLocalScore(score, mode);
    const online = score ? submitOnline(score) : Promise.resolve(null);
    const list = [...toReview.values()];
    setTimeout(() => {
      const o = $('#slOver'); if (!o) return;
      o.innerHTML = `<div class="sl-card">
        <h2>${isBest && score ? '🎉 New best!' : 'Game over'}</h2>
        <div class="sl-big">${score}</div>
        <p class="muted">${right} sliced right · best ${Math.max(best, score)}${localRank >= 0 ? ` · #${localRank + 1} in your top 10` : ''}</p>
        <div id="slOnline" class="sl-online"></div>
        ${list.length ? `<h3>Worth another look</h3><div class="sl-review">${list.slice(0, 8).map(w => `<button class="sl-rv" data-say="${esc(w.h)}"><b>${esc(w.h)}</b><span>${toneHtml(w.p)}</span><span class="muted">${esc(w.m)}</span></button>`).join('')}</div>` : ''}
        <div class="row center"><button class="btn primary" id="slAgain">Play again</button>${list.length ? '<button class="btn" id="slReview">Review as cards</button>' : ''}<a class="btn" href="#/home">Home</a></div>
      </div>`;
      o.classList.remove('hidden');
      online.then(res => {
        const el = $('#slOnline'); if (!el || !res) return;
        if (res === 'new') el.innerHTML = '🏆 New best on the friends scoreboard! <a href="#/slice">See ranking</a>';
        else if (res.startsWith('kept:')) el.innerHTML = `Your best on the friends scoreboard is still <b>${res.slice(5)}</b>.`;
        else if (res === 'needname') { el.innerHTML = nameForm('nmOver', 'Pick a nickname to put this score on the friends scoreboard'); bindNameForm('nmOver', () => { el.innerHTML = '🏆 You\'re on the friends scoreboard! <a href="#/slice">See ranking</a>'; }); }
        else if (res === 'signedout') el.innerHTML = '<a href="#/login">Sign in</a> to compete with friends.';
        else if (res === 'error') el.innerHTML = 'Couldn\'t reach the friends scoreboard — your score is saved on this device.';
      });
      $('#slAgain').onclick = () => { stop(); startSlice(mode); };
      const rv = $('#slReview');
      if (rv) rv.onclick = () => { stop(); addEventListener('hashchange', () => cardSession(list), { once: true }); go('#/cards'); };
    }, 700);
  }

  newTarget();
  raf = requestAnimationFrame(step);
  window.__slice = { get state() { return { score, lives, combo, right, target: target && target.h, kind, items: items.filter(i => i.delay <= 0).map(i => ({ h: i.w ? i.w.h : null, pow: i.pow || null, x: i.x, y: i.y })), over, slowT, doubleT, drawMs }; }, spawnPow(type) { launch(null, 0, 1, 3, type); } }; // test hook
}
