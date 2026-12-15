// Interactive scenes shown on some grammar units: a clock (几点), a weather window (天气) and a face (feelings).
// Each scene has "Explore" (play with it, see + hear the sentence) and a small quiz mode.
const SCENES = {};

// ---------- shared helpers ----------
const NUM_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const NUM_PY = ['líng', 'yī', 'èr', 'sān', 'sì', 'wǔ', 'liù', 'qī', 'bā', 'jiǔ', 'shí'];
const pyCat = (a, b) => !a ? b : !b ? a : a + (/^[aeoāáǎàēéěèōóǒò]/i.test(b) ? "'" : '') + b;
function zhNum(n) { // 0–99 → [hanzi, pinyin]
  if (n <= 10) return [NUM_ZH[n], NUM_PY[n]];
  if (n < 20) return ['十' + NUM_ZH[n - 10], pyCat('shí', NUM_PY[n - 10])];
  const t = Math.floor(n / 10), o = n % 10;
  return [NUM_ZH[t] + '十' + (o ? NUM_ZH[o] : ''), pyCat(pyCat(NUM_PY[t], 'shí'), o ? NUM_PY[o] : '')];
}
// parts: [[hanzi, pinyin], …] → { hz, py } with a capital letter and matching punctuation
function sceneSent(parts, end = '。') {
  const hz = parts.map(p => p[0]).join('') + end;
  let py = parts.map(p => p[1]).filter(Boolean).join(' ').replace(/ ([,，])/g, ',').replace(/，/g, ',');
  py = py.charAt(0).toUpperCase() + py.slice(1) + ({ '。': '.', '？': '?', '！': '!' }[end] || '');
  return { hz, py };
}
const COMMA = ['，', ','];
function sayCard(s, en, cls = '') {
  return `<div class="sc-say ${cls}" data-say="${esc(s.hz)}" tabindex="0" role="button" aria-label="Listen">
    <span class="sc-spk">🔊</span>
    <div><div class="sc-zh">${esc(s.hz)}</div><div class="sc-py">${toneHtml(s.py)}</div>${en ? `<div class="sc-en">${esc(en)}</div>` : ''}</div>
  </div>`;
}
function bindSay(el) {
  el.addEventListener('click', e => { const c = e.target.closest('[data-say]'); if (c && el.contains(c)) speak(c.dataset.say); });
}
const sceneTabs = (id, tabs) => `<div class="seg sc-tabs" id="${id}">${tabs.map(([v, l], i) => `<button data-v="${v}" class="${i ? '' : 'on'}">${l}</button>`).join('')}</div>`;
function bindTabs(el, id, fn) {
  const t = el.querySelector('#' + id);
  t.onclick = e => { const b = e.target.closest('button'); if (!b) return; t.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.v); };
}
// three answer buttons; calls done(correct) after the pick
function choiceHtml(opts) {
  return `<div class="sc-opts">${opts.map((o, i) => `<button class="sc-opt" data-i="${i}"><span class="sc-zh">${esc(o.hz)}</span><span class="sc-py">${toneHtml(o.py)}</span></button>`).join('')}</div>`;
}
function bindChoices(box, opts, right, done) {
  box.querySelector('.sc-opts').onclick = e => {
    const b = e.target.closest('.sc-opt'); if (!b || box.dataset.answered) return;
    box.dataset.answered = 1;
    const ok = +b.dataset.i === right;
    box.querySelectorAll('.sc-opt').forEach((x, i) => { x.classList.toggle('good', i === right); if (x === b && !ok) x.classList.add('bad'); });
    speak(opts[right].hz);
    done(ok);
  };
}
const streakHtml = n => `<span class="sc-streak">${n ? `🔥 ${n} in a row` : ''}</span>`;
const uniqOpts = (right, wrongs) => {
  const seen = new Set([right.hz]), out = [];
  for (const w of wrongs) if (!seen.has(w.hz)) { seen.add(w.hz); out.push(w); }
  return out.slice(0, 2);
};
function mixOpts(right, wrongs) {
  const opts = shuffle([right, ...uniqOpts(right, wrongs)]);
  return { opts, right: opts.indexOf(right) };
}

// ---------- 🕒 clock ----------
const mod = (a, n) => ((a % n) + n) % n;
function dayPart(h) {
  if (h >= 1 && h < 5) return ['凌晨', 'língchén', 'early morning'];
  if (h >= 5 && h < 9) return ['早上', 'zǎoshang', 'morning'];
  if (h >= 9 && h < 12) return ['上午', 'shàngwǔ', 'morning'];
  if (h === 12) return ['中午', 'zhōngwǔ', 'noon'];
  if (h >= 13 && h < 18) return ['下午', 'xiàwǔ', 'afternoon'];
  return ['晚上', 'wǎnshang', 'evening'];
}
function timeSay(t, withNow = true) {
  const tt = mod(t, 1440), h = Math.floor(tt / 60), m = tt % 60, h12 = h % 12 || 12, dp = dayPart(h);
  const hr = h12 === 2 ? ['两', 'liǎng'] : zhNum(h12);
  const parts = [];
  if (withNow) parts.push(['现在', 'xiànzài']);
  parts.push([dp[0], dp[1]], [hr[0] + '点', hr[1] + ' diǎn']);
  if (m === 30) parts.push(['半', 'bàn']);
  else if (m > 0 && m < 10) parts.push(['零' + NUM_ZH[m] + '分', 'líng ' + NUM_PY[m] + ' fēn']);
  else if (m) { const z = zhNum(m); parts.push([z[0] + '分', z[1] + ' fēn']); }
  const s = sceneSent(parts, withNow ? '。' : '');
  s.en = `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'} (${dp[2]})`;
  s.h12 = h12; s.m = m;
  return s;
}
SCENES.clock = el => {
  let t = 15 * 60 + 30, mode = 'explore', goal = 0, streak = 0, locked = false;
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = i * Math.PI / 30, r1 = i % 5 ? 86 : 80;
    return `<line x1="${100 + Math.sin(a) * r1}" y1="${100 - Math.cos(a) * r1}" x2="${100 + Math.sin(a) * 91}" y2="${100 - Math.cos(a) * 91}" class="${i % 5 ? 'tk' : 'tk big'}"/>`;
  }).join('');
  const nums = Array.from({ length: 12 }, (_, i) => { const a = (i + 1) * Math.PI / 6; return `<text x="${100 + Math.sin(a) * 68}" y="${100 - Math.cos(a) * 68}">${i + 1}</text>`; }).join('');
  el.innerHTML = `
    ${sceneTabs('ckMode', [['explore', 'Explore'], ['set', 'Set the clock'], ['read', 'Read the clock']])}
    <div class="ck-box">
      <div class="ck-sky" id="ckSky"><span class="ck-orb" id="ckOrb"></span></div>
      <svg class="ck" id="ck" viewBox="0 0 200 200" aria-label="Clock: drag the long hand">
        <circle cx="100" cy="100" r="95" class="ck-face"/>${ticks}<g class="ck-num">${nums}</g>
        <line x1="100" y1="100" x2="100" y2="54" class="ck-h" id="ckH"/>
        <line x1="100" y1="112" x2="100" y2="24" class="ck-m" id="ckM"/>
        <circle cx="100" cy="100" r="5" class="ck-dot"/>
      </svg>
      <p class="muted small ck-hint" id="ckHint">Drag the long hand ↻</p>
    </div>
    <div class="ck-step" id="ckStep"><button class="btn" data-d="-60">−1 h</button><button class="btn" data-d="-5">−5 min</button><button class="btn" data-d="5">+5 min</button><button class="btn" data-d="60">+1 h</button></div>
    <div id="ckOut" class="sc-out"></div>`;
  const svg = el.querySelector('#ck'), H = el.querySelector('#ckH'), M = el.querySelector('#ckM'), out = el.querySelector('#ckOut');
  const sky = el.querySelector('#ckSky'), orb = el.querySelector('#ckOrb');
  function hands() {
    H.style.transform = `rotate(${t * 0.5}deg)`; M.style.transform = `rotate(${t * 6}deg)`;
    const h = mod(t, 1440) / 60, day = h >= 6 && h < 18.5;
    sky.className = 'ck-sky ' + (h >= 6 && h < 8 ? 'dawn' : h >= 17.5 && h < 19.5 ? 'dusk' : day ? 'day' : 'night');
    orb.textContent = day ? '☀️' : '🌙';
    const f = day ? (h - 6) / 12.5 : mod(h - 18.5, 24) / 11.5; // 0 → 1 across the sky
    orb.style.left = (6 + f * 82) + '%'; orb.style.bottom = (18 + Math.sin(f * Math.PI) * 48) + '%';
  }
  function readout() {
    if (mode !== 'explore') return;
    const s = timeSay(t);
    out.innerHTML = sayCard(s, 'It\'s ' + s.en) +
      (s.m === 30 ? `<p class="sc-note">Also possible: ${esc(s.hz.replace('半', '三十分'))}</p>` : '') +
      (s.h12 === 2 ? '<p class="sc-note">2 o\'clock is <b>两点</b>, not 二点.</p>' : '') +
      (s.m > 0 && s.m < 10 ? '<p class="sc-note">Minutes 1–9 get a 零 (zero) in front.</p>' : '');
  }
  const update = () => { hands(); readout(); };
  function newGoal() {
    goal = (1 + Math.floor(Math.random() * 23)) * 60 + 5 * Math.floor(Math.random() * 12);
    if (Math.random() < 0.3) goal = goal - mod(goal, 60) + 30;
    const s = timeSay(goal, false);
    out.innerHTML = `<p class="sc-ask">Set the clock to:</p>${sayCard(s, '')}
      <div class="row center"><button class="btn primary" id="ckCheck">Check</button>${streakHtml(streak)}</div><div id="ckRes" class="sc-res"></div>`;
    speak(s.hz);
    el.querySelector('#ckCheck').onclick = () => {
      const ok = mod(t, 720) === mod(goal, 720), res = el.querySelector('#ckRes'), mine = timeSay(t, false);
      if (ok) { streak++; res.innerHTML = '✅ 对了！ Right!'; res.className = 'sc-res good'; setTimeout(() => mode === 'set' && newGoal(), 1100); }
      else { streak = 0; res.innerHTML = `❌ Your clock says ${esc(mine.hz.replace(/^(早上|上午|中午|下午|晚上)/, ''))} — try again.`; res.className = 'sc-res bad'; svg.classList.remove('shake'); void svg.offsetWidth; svg.classList.add('shake'); }
    };
  }
  function newRead() {
    t = (1 + Math.floor(Math.random() * 23)) * 60 + 5 * Math.floor(Math.random() * 12);
    svg.classList.add('drag'); hands(); void svg.getBoundingClientRect(); svg.classList.remove('drag'); // jump, don't spin
    const right = timeSay(t, false), tt = mod(t, 1440), h = Math.floor(tt / 60), m = tt % 60;
    const wrongs = [timeSay(((m / 5 | 0) % 12 || 12) * 60 + (h % 12) * 5 + (h >= 12 ? 720 : 0), false), timeSay(t + 60, false), timeSay(t - 60, false), timeSay(t + 30, false)];
    const { opts, right: ri } = mixOpts(right, shuffle(wrongs));
    out.innerHTML = `<p class="sc-ask">What time is it?</p>${choiceHtml(opts)}<div class="row center">${streakHtml(streak)}</div>`;
    bindChoices(out, opts, ri, ok => { streak = ok ? streak + 1 : 0; setTimeout(() => mode === 'read' && (delete out.dataset.answered, newRead()), ok ? 1100 : 2200); });
    delete out.dataset.answered;
  }
  // dragging the minute hand (snaps to 5 minutes)
  let drag = false;
  const angleAt = e => { const r = svg.getBoundingClientRect(); const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return mod(Math.atan2(x, -y) * 180 / Math.PI, 360); };
  svg.onpointerdown = e => { if (locked) return; drag = true; svg.classList.add('drag'); try { svg.setPointerCapture(e.pointerId); } catch (_) { } move(e); };
  const move = e => {
    if (!drag) return;
    const m = Math.round(angleAt(e) / 30) * 5 % 60;
    let d = m - mod(t, 60); if (d > 30) d -= 60; if (d < -30) d += 60;
    if (d) { t += d; update(); }
  };
  svg.onpointermove = move;
  svg.onpointerup = svg.onpointercancel = () => { drag = false; svg.classList.remove('drag'); };
  el.querySelector('#ckStep').onclick = e => { const b = e.target.closest('button'); if (!b || locked) return; t += +b.dataset.d; update(); };
  bindTabs(el, 'ckMode', v => {
    mode = v; streak = 0; locked = v === 'read';
    el.querySelector('#ckStep').classList.toggle('hidden', locked);
    el.querySelector('#ckHint').classList.toggle('hidden', locked);
    if (v === 'explore') update(); else if (v === 'set') newGoal(); else newRead();
  });
  bindSay(out);
  update();
};

// ---------- 🌦 weather ----------
const WX = {
  sun: { icon: '☀️', label: '晴', hz: '是晴天', py: 'shì qíngtiān', en: 'sunny' },
  cloud: { icon: '☁️', label: '阴', hz: '是阴天', py: 'shì yīntiān', en: 'cloudy' },
  rain: { icon: '🌧️', label: '下雨', hz: '下雨', py: 'xià yǔ', en: 'raining' },
  snow: { icon: '❄️', label: '下雪', hz: '下雪', py: 'xià xuě', en: 'snowing' }
};
function tempSay(c) {
  if (c < 0) { const z = zhNum(-c); return ['零下' + z[0] + '度', 'língxià ' + z[1] + ' dù', `−${-c}°`]; }
  const z = zhNum(c); return [z[0] + '度', z[1] + ' dù', `${c}°`];
}
function feelTemp(c) {
  if (c <= 0) return ['太冷了', 'tài lěng le', 'freezing!', '！'];
  if (c <= 14) return ['很冷', 'hěn lěng', 'cold', '。'];
  if (c <= 25) return ['不冷也不热', 'bù lěng yě bú rè', 'neither cold nor hot', '。'];
  if (c <= 32) return ['很热', 'hěn rè', 'hot', '。'];
  return ['太热了', 'tài rè le', 'so hot!', '！'];
}
function weatherSay(day, cond, c) {
  const d = day === 'tomorrow' ? ['明天', 'míngtiān'] : ['今天', 'jīntiān'];
  const w = WX[cond], future = day === 'tomorrow' && (cond === 'rain' || cond === 'snow');
  const tp = tempSay(c), f = feelTemp(c);
  const s = sceneSent([d, [(future ? '会' : '') + w.hz, (future ? 'huì ' : '') + w.py], COMMA, [tp[0], tp[1]], COMMA, [f[0], f[1]]], f[3]);
  s.en = `${day === 'tomorrow' ? 'Tomorrow it will be' : 'Today it\'s'} ${w.en}, ${tp[2]} — ${f[2]}`;
  return s;
}
SCENES.weather = el => {
  let cond = 'sun', temp = 24, day = 'today', mode = 'explore', streak = 0;
  const drops = n => Array.from({ length: n }, () => `<i style="left:${Math.random() * 100}%;animation-delay:${-Math.random() * 2}s;animation-duration:${0.6 + Math.random() * 0.5}s"></i>`).join('');
  const flakes = n => Array.from({ length: n }, () => `<i style="left:${Math.random() * 100}%;animation-delay:${-Math.random() * 6}s;animation-duration:${4 + Math.random() * 4}s;--s:${0.6 + Math.random() * 0.8}"></i>`).join('');
  el.innerHTML = `
    ${sceneTabs('wxMode', [['explore', 'Explore'], ['fit', 'Which sentence fits?']])}
    <div class="wx" id="wx">
      <div class="wx-sun"></div>
      <div class="wx-cloud c1"></div><div class="wx-cloud c2"></div><div class="wx-cloud c3"></div>
      <div class="wx-rain">${drops(46)}</div><div class="wx-snow">${flakes(40)}</div>
      <div class="wx-ground"></div>
      <div class="wx-thermo"><span id="wxMerc"></span></div><div class="wx-temp" id="wxT"></div>
    </div>
    <div id="wxCtl">
      <div class="seg wx-cond" id="wxCond">${Object.entries(WX).map(([k, w]) => `<button data-v="${k}" class="${k === cond ? 'on' : ''}">${w.icon} ${w.label}</button>`).join('')}</div>
      <label class="wx-slider"><span>🥶</span><input type="range" min="-10" max="40" step="1" id="wxR" aria-label="Temperature"><span>🥵</span></label>
      <div class="seg wx-day" id="wxDay"><button data-v="today" class="on">今天 today</button><button data-v="tomorrow">明天 tomorrow</button></div>
    </div>
    <div id="wxOut" class="sc-out"></div>`;
  const wx = el.querySelector('#wx'), R = el.querySelector('#wxR'), out = el.querySelector('#wxOut');
  function paint() {
    wx.dataset.c = cond;
    wx.style.setProperty('--warm', Math.max(0, Math.min(1, (temp + 10) / 50)).toFixed(2));
    el.querySelector('#wxMerc').style.height = Math.max(6, Math.min(100, (temp + 10) * 2)) + '%';
    el.querySelector('#wxT').textContent = tempSay(temp)[2];
    R.value = temp;
    el.querySelectorAll('#wxCond button').forEach(b => b.classList.toggle('on', b.dataset.v === cond));
    el.querySelectorAll('#wxDay button').forEach(b => b.classList.toggle('on', b.dataset.v === day));
  }
  function readout() {
    if (mode !== 'explore') return;
    const s = weatherSay(day, cond, temp), q = sceneSent([day === 'tomorrow' ? ['明天', 'míngtiān'] : ['今天', 'jīntiān'], ['天气', 'tiānqì'], ['怎么样', 'zěnmeyàng']], '？');
    out.innerHTML = `<div class="sc-dlg"><span class="sc-who">A</span>${sayCard(q, day === 'tomorrow' ? 'What will the weather be like tomorrow?' : 'How\'s the weather today?')}</div>
      <div class="sc-dlg"><span class="sc-who b">B</span>${sayCard(s, s.en)}</div>`;
  }
  const update = () => { paint(); readout(); };
  el.querySelector('#wxCond').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; cond = b.dataset.v;
    if (cond === 'snow' && temp > 2) temp = -3;          // snow needs the cold…
    if (cond === 'rain' && temp < 1) temp = 8;           // …and rain doesn't fall at −5°
    update();
  };
  R.oninput = () => { temp = +R.value; if (cond === 'snow' && temp > 3) cond = 'rain'; if (cond === 'rain' && temp < 0) cond = 'snow'; update(); };
  bindTabs(el, 'wxDay', v => { day = v; update(); });
  function newFit() {
    cond = pick(Object.keys(WX)); temp = cond === 'snow' ? -10 + Math.floor(Math.random() * 12) : cond === 'rain' ? 5 + Math.floor(Math.random() * 25) : -5 + Math.floor(Math.random() * 45);
    day = 'today'; paint();
    const right = weatherSay('today', cond, temp);
    const otherC = pick(Object.keys(WX).filter(k => k !== cond && !(k === 'snow' && temp > 3) && !(k === 'rain' && temp < 0)));
    const otherT = temp > 15 ? temp - 25 : temp + 25;
    const { opts, right: ri } = mixOpts(right, [weatherSay('today', otherC, temp), weatherSay('today', cond, otherT), weatherSay('today', otherC, otherT)]);
    out.innerHTML = `<p class="sc-ask">Look at the window. Which sentence fits?</p>${choiceHtml(opts)}<div class="row center">${streakHtml(streak)}</div>`;
    delete out.dataset.answered;
    bindChoices(out, opts, ri, ok => { streak = ok ? streak + 1 : 0; setTimeout(() => mode === 'fit' && newFit(), ok ? 1200 : 2400); });
  }
  bindTabs(el, 'wxMode', v => {
    mode = v; streak = 0; el.querySelector('#wxCtl').classList.toggle('hidden', v === 'fit');
    if (v === 'fit') newFit(); else update();
  });
  bindSay(out);
  update();
};

// ---------- 🙂 feelings ----------
const MOODS = {
  happy: { hz: '高兴', py: 'gāoxìng', en: 'happy', good: true, eyes: 'smile', mouth: 'M66 128 Q100 165 134 128', fx: '✨' },
  tired: { hz: '累', py: 'lèi', en: 'tired', isNew: true, eyes: 'sleepy', mouth: 'M84 142 Q100 136 116 142', fx: 'z' },
  busy: { hz: '忙', py: 'máng', en: 'busy', eyes: 'open', mouth: 'M80 140 L120 140', fx: '📚' },
  hungry: { hz: '饿', py: 'è', en: 'hungry', isNew: true, eyes: 'open', mouth: 'M84 134 Q100 158 116 134 Q100 128 84 134', fx: '🍜', le: true },
  thirsty: { hz: '渴', py: 'kě', en: 'thirsty', isNew: true, eyes: 'open', mouth: 'M84 134 Q100 158 116 134 Q100 128 84 134', fx: '🥤', le: true },
  cold: { hz: '冷', py: 'lěng', en: 'cold', eyes: 'squint', mouth: 'M72 140 L82 134 L92 140 L102 134 L112 140 L122 134 L128 138', fx: '❄️' },
  hot: { hz: '热', py: 'rè', en: 'hot', eyes: 'sleepy', mouth: 'M82 134 Q100 156 118 134 Z', fx: '💦' },
  sick: { hz: '生病了', py: 'shēngbìng le', en: 'sick', eyes: 'squint', mouth: 'M76 146 Q100 126 124 146', fx: '🌡️', fixed: true }
};
const LEVELS = {
  bit: { hz: '有点儿', py: 'yǒudiǎnr', en: 'a bit', isNew: true },
  hen: { hz: '很', py: 'hěn', en: '' }, // 很 is often just the link: 我很累 = I'm tired
  feichang: { hz: '非常', py: 'fēicháng', en: 'really' },
  tai: { hz: '太', py: 'tài', en: 'so', after: ['了', 'le'] }
};
const WHO = { wo: ['我', 'wǒ', 'I', 'am'], ta: ['他', 'tā', 'He', 'is'], ta2: ['她', 'tā', 'She', 'is'] };
function feelSay(who, mood, lvl) {
  const w = WHO[who], md = MOODS[mood], lv = LEVELS[lvl];
  let parts, end = '。', en;
  if (md.fixed) { parts = [[w[0], w[1]], [md.hz, md.py]]; en = `${w[2]} ${w[3]} sick.`; }
  else {
    parts = [[w[0], w[1]], [lv.hz, lv.py], [md.hz, md.py]];
    if (lv.after) { parts.push(lv.after); end = '！'; }
    en = `${w[2]} ${w[3]} ${lv.en ? lv.en + ' ' : ''}${md.en}${end === '！' ? '!' : '.'}`;
  }
  const s = sceneSent(parts, end); s.en = en.replace(/^I am/, 'I\'m'); return s;
}
function faceSvg(mood) {
  const md = MOODS[mood];
  const eyes = {
    open: '<circle cx="74" cy="88" r="9"/><circle cx="126" cy="88" r="9"/>',
    smile: '<path d="M62 92 Q74 78 86 92" class="ln"/><path d="M114 92 Q126 78 138 92" class="ln"/>',
    sleepy: '<path d="M62 88 Q74 96 86 88" class="ln"/><path d="M114 88 Q126 96 138 88" class="ln"/>',
    squint: '<path d="M64 84 L84 92 L64 98" class="ln"/><path d="M136 84 L116 92 L136 98" class="ln"/>'
  }[md.eyes];
  return `<svg viewBox="0 0 200 200" class="fc-svg"><circle cx="100" cy="100" r="80" class="fc-head"/>
    <g class="fc-eyes">${eyes}</g><circle cx="58" cy="118" r="10" class="fc-cheek"/><circle cx="142" cy="118" r="10" class="fc-cheek"/>
    <path d="${md.mouth}" class="fc-mouth ${/Z$| Q100 128/.test(md.mouth) ? 'open' : ''}"/></svg>`;
}
SCENES.feel = el => {
  let mood = 'tired', lvl = 'hen', who = 'wo', mode = 'explore', streak = 0;
  el.innerHTML = `
    ${sceneTabs('fcMode', [['explore', 'Explore'], ['fit', 'How do they feel?']])}
    <div class="fc" id="fc"><div class="fc-face" id="fcFace"></div><div class="fc-fx" id="fcFx"></div></div>
    <div id="fcCtl">
      <div class="fc-moods" id="fcMood">${Object.entries(MOODS).map(([k, m]) => `<button data-v="${k}" class="chip ${k === mood ? 'on' : ''}"><b>${m.hz}</b> <span>${toneHtml(m.py)}</span>${m.isNew ? '<i class="new">new</i>' : ''}</button>`).join('')}</div>
      <div class="seg fc-lvl" id="fcLvl">${Object.entries(LEVELS).map(([k, l]) => `<button data-v="${k}" class="${k === lvl ? 'on' : ''}">${l.hz}${l.after ? '…了' : ''}</button>`).join('')}</div>
      <div class="seg fc-who" id="fcWho"><button data-v="wo" class="on">我</button><button data-v="ta">他</button><button data-v="ta2">她</button></div>
    </div>
    <div id="fcOut" class="sc-out"></div>`;
  const fc = el.querySelector('#fc'), out = el.querySelector('#fcOut');
  function paint() {
    const md = MOODS[mood];
    fc.dataset.m = mood; fc.dataset.l = md.fixed ? 'hen' : lvl;
    el.querySelector('#fcFace').innerHTML = faceSvg(mood);
    el.querySelector('#fcFx').innerHTML = md.fx === 'z' ? '<i>z</i><i>z</i><i>Z</i>' : `<i>${md.fx}</i><i>${md.fx}</i>`;
    el.querySelectorAll('#fcMood button').forEach(b => b.classList.toggle('on', b.dataset.v === mood));
    el.querySelectorAll('#fcLvl button').forEach(b => b.classList.toggle('on', b.dataset.v === lvl));
    el.querySelector('#fcLvl').classList.toggle('off', !!md.fixed);
    el.querySelectorAll('#fcWho button').forEach(b => b.classList.toggle('on', b.dataset.v === who));
  }
  function readout() {
    if (mode !== 'explore') return;
    const md = MOODS[mood], w = WHO[who];
    const q = sceneSent([who === 'wo' ? ['你', 'nǐ'] : [w[0], w[1]], ...(mood === 'sick' ? [['身体', 'shēntǐ']] : []), ['怎么样', 'zěnmeyàng']], '？');
    const pr = who === 'wo' ? ['are you', 'your'] : who === 'ta' ? ['is he', 'his'] : ['is she', 'her'];
    const qEn = mood === 'sick' ? `How's ${pr[1]} health?` : `How ${pr[0]}?`;
    const s = feelSay(who, mood, lvl);
    let note = '';
    if (md.fixed) note = '生病了 = got sick. It already has 了, so no 很 here.';
    else if (lvl === 'bit' && md.good) note = '⚠️ 有点儿 is for things you don\'t like. Better: 我很高兴 / 我非常高兴.';
    else if (lvl === 'bit') note = '有点儿 = a bit — used for unpleasant feelings.';
    else if (lvl === 'tai') note = '太 and 了 go around the feeling like a sandwich.';
    else if (lvl === 'hen') note = '很 is mostly a link word here: 我很累 is just "I\'m tired". Stress 很 to mean "very".';
    else if (md.le) note = `People also just say ${w[0]}${md.hz}了 — 了 shows it has become so.`;
    out.innerHTML = `<div class="sc-dlg"><span class="sc-who">A</span>${sayCard(q, qEn)}</div>
      <div class="sc-dlg"><span class="sc-who b">B</span>${sayCard(s, s.en, lvl === 'bit' && md.good && !md.fixed ? 'odd' : '')}</div>
      ${note ? `<p class="sc-note">${esc(note)}</p>` : ''}`;
  }
  const update = () => { paint(); readout(); };
  el.querySelector('#fcMood').onclick = e => { const b = e.target.closest('button'); if (!b) return; mood = b.dataset.v; update(); speak(MOODS[mood].hz); };
  el.querySelector('#fcLvl').onclick = e => { const b = e.target.closest('button'); if (!b || MOODS[mood].fixed) return; lvl = b.dataset.v; update(); };
  bindTabs(el, 'fcWho', v => { who = v; update(); });
  function newFit() {
    mood = pick(Object.keys(MOODS)); lvl = MOODS[mood].good ? pick(['hen', 'feichang', 'tai']) : pick(Object.keys(LEVELS)); who = pick(['ta', 'ta2']);
    paint();
    const right = feelSay(who, mood, lvl);
    const others = shuffle(Object.keys(MOODS).filter(k => k !== mood && !(mood === 'hungry' && k === 'thirsty') && !(mood === 'thirsty' && k === 'hungry')));
    const { opts, right: ri } = mixOpts(right, others.map(k => feelSay(who, k, MOODS[k].good && lvl === 'bit' ? 'hen' : lvl)));
    out.innerHTML = `<p class="sc-ask">How does ${who === 'ta' ? 'he' : 'she'} feel?</p>${choiceHtml(opts)}<div class="row center">${streakHtml(streak)}</div>`;
    delete out.dataset.answered;
    bindChoices(out, opts, ri, ok => { streak = ok ? streak + 1 : 0; setTimeout(() => mode === 'fit' && newFit(), ok ? 1200 : 2400); });
  }
  bindTabs(el, 'fcMode', v => {
    mode = v; streak = 0; el.querySelector('#fcCtl').classList.toggle('hidden', v === 'fit');
    if (v === 'fit') newFit(); else update();
  });
  bindSay(out);
  update();
};

// ---------- 👥 about how many: 几 · 十几 · 二十多 ----------
const CROWD_KINDS = {
  people: { mw: ['个', 'gè'], noun: ['人', 'rén'], subj: ['这儿有', 'zhèr yǒu'], en: n => `${n} ${n === 1 ? 'person' : 'people'}`, enAbout: s => `${s} people`, max: 59 }
};
// n → { exact:[hz,py], about:[hz,py] | null, aboutEn }
function crowdNum(n) {
  const ex = n === 2 ? ['两', 'liǎng'] : zhNum(n);
  if (n < 10) return { exact: ex, about: null };
  if (n % 10 === 0) return { exact: ex, about: null };
  if (n < 20) return { exact: ex, about: ['十几', 'shí jǐ'], aboutEn: '11–19, ten-something' };
  const t = Math.floor(n / 10) * 10, z = zhNum(t);
  return { exact: ex, about: [z[0] + '多', z[1] + ' duō'], aboutEn: `${t}-something` };
}
function crowdSay(kind, num) { // num = [hz, py] of the number part
  const k = CROWD_KINDS[kind];
  const one = num[0] === '一'; // 一 before a 4th tone (个 岁 块) → yí
  const parts = [k.subj, [num[0] + k.mw[0] + (k.noun ? k.noun[0] : ''), (one ? 'yí' : num[1]) + ' ' + k.mw[1] + (k.noun ? ' ' + k.noun[1] : '')]];
  return sceneSent(parts);
}
function crowdAsk(kind, n) {
  return n < 10 ? [sceneSent([['这儿有', 'zhèr yǒu'], ['几个人', 'jǐ gè rén']], '？'), 'How many people are here? (几 = you expect a small number)']
    : [sceneSent([['这儿有', 'zhèr yǒu'], ['多少人', 'duōshao rén']], '？'), 'How many people are here? (多少 = any number)'];
}
SCENES.crowd = el => {
  const kind = 'people'; let n = 23, mode = 'explore', streak = 0;
  const FOLK = ['🧑', '👩', '👨', '👧', '👦', '🧓', '👵', '👴', '👱', '🧔', '👩‍🦰', '🧑‍🎓'];
  const spots = Array.from({ length: 60 }, (_, i) => ({ x: 4 + ((i * 37) % 60) / 60 * 88 + Math.random() * 3, y: 6 + Math.floor(i / 6) / 10 * 80 + Math.random() * 6, f: FOLK[(i * 7 + (Math.random() * 3 | 0)) % FOLK.length] }));
  const order = shuffle(spots.map((_, i) => i)); // who appears first: spread over the whole square
  spots.forEach((sp, i) => { sp.o = order[i]; });
  el.innerHTML = `
    ${sceneTabs('crMode', [['explore', 'Explore'], ['quiz', 'About how many?']])}
    <div class="cr" id="cr"></div>
    <label class="wx-slider" id="crCtl"><b>1</b><input type="range" min="1" max="59" step="1" id="crR" aria-label="How many"><b>59</b></label>
    <div id="crOut" class="sc-out"></div>`;
  const cr = el.querySelector('#cr'), R = el.querySelector('#crR'), out = el.querySelector('#crOut');
  function paint(showNum = true) {
    {
      if (!cr.querySelector('.cr-p')) cr.innerHTML = spots.map((s, i) => `<span class="cr-p" style="left:${s.x}%;top:${s.y}%;z-index:${Math.round(s.y)};animation-delay:${-(i % 7) * 0.3}s">${s.f}</span>`).join('') + '<span class="cr-n" id="crN"></span>';
      cr.querySelectorAll('.cr-p').forEach((p, i) => p.classList.toggle('on', spots[i].o < n));
    }
    el.querySelector('#crN').textContent = showNum ? n + ' people' : '?';
    R.value = n;
  }
  function readout() {
    if (mode !== 'explore') return;
    const c = crowdNum(n), k = CROWD_KINDS[kind], [q, qEn] = crowdAsk(kind, n);
    const exact = crowdSay(kind, c.exact);
    let html = `<div class="sc-dlg"><span class="sc-who">A</span>${sayCard(q, qEn)}</div>`;
    if (c.about) {
      const about = crowdSay(kind, c.about);
      html += `<div class="sc-dlg"><span class="sc-who b">B</span>${sayCard(about, `About: ${k.enAbout(c.aboutEn)}`)}</div>
        <p class="sc-note">Exactly: ${esc(exact.hz)} · ${esc(c.about[0])} ${n < 20 ? '= 11–19 (ten-something)' : `= ${Math.floor(n / 10) * 10}–${Math.floor(n / 10) * 10 + 9}, a bit more than ${Math.floor(n / 10) * 10}`}. 多 / 几 go <b>before</b> ${esc(k.mw[0])}.</p>`;
    } else {
      html += `<div class="sc-dlg"><span class="sc-who b">B</span>${sayCard(exact, k.en(n))}</div>
        <p class="sc-note">${n < 10 ? 'Under 10 you just say the number. ' : 'A round number — no 多 needed. '}${n === 2 ? '2 + measure word is <b>两</b>, not 二. ' : ''}Try 11–19 or 21–29 to see 十几 / 二十多.</p>`;
    }
    out.innerHTML = html;
  }
  const update = (showNum = true) => { paint(showNum); readout(); };
  function newQuiz() {
    do { n = 11 + Math.floor(Math.random() * 48); } while (n % 10 === 0);
    paint(false); // estimate from the picture, no counting
    const t = Math.floor(n / 10) * 10, mk = m => crowdSay(kind, crowdNum(m).about || crowdNum(m).exact);
    const right = mk(n);
    const z = n < 20 ? ['十', 'shí', '几', 'jǐ'] : [zhNum(t)[0], zhNum(t)[1], '多', 'duō'];
    const wrongOrder = sceneSent([['这儿有', 'zhèr yǒu'], [z[0] + '个' + z[2] + '人', z[1] + ' gè ' + z[3] + ' rén']]); // the classic mistake: 几/多 after 个
    const wrongs = [n < 20 ? mk(t + 13) : mk(t - 7), mk(t + 14 > 59 ? t - 14 : t + 14), wrongOrder];
    const { opts, right: ri } = mixOpts(right, shuffle(wrongs));
    out.innerHTML = `<p class="sc-ask">No counting — roughly how many people?</p>${choiceHtml(opts)}<div class="row center">${streakHtml(streak)}</div>`;
    delete out.dataset.answered;
    bindChoices(out, opts, ri, ok => {
      streak = ok ? streak + 1 : 0;
      el.querySelector('#crN').textContent = n + ' people';
      setTimeout(() => mode === 'quiz' && newQuiz(), ok ? 1400 : 2600);
    });
  }
  R.oninput = () => { n = +R.value; update(); };
  bindTabs(el, 'crMode', v => {
    mode = v; streak = 0; el.querySelector('#crCtl').classList.toggle('hidden', v === 'quiz');
    if (v === 'quiz') newQuiz(); else update();
  });
  bindSay(out);
  update();
};
