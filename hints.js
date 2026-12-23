// 💡 Grammar hints after a mistake (grammar practice and Mix).
// Each rule: words | why this word is needed | where it goes | grammar unit with the full explanation
const HINT_RULES = [
  [['吗'], '吗 turns a statement into a yes/no question.', '吗 always goes at the very end of the question.', 'ma'],
  [['呢'], '呢 asks "and …?" or "where is …?", or shows that something is going on (在…呢).', '呢 goes at the very end.', 'ne'],
  [['吧'], '吧 makes a suggestion ("let\'s…") or a guess ("…, right?").', '吧 goes at the very end.', 'ba'],
  [['的'], '的 links an owner or description to a thing, like \'s: 我的书.', '的 goes between the owner or description and the thing: 老师的书.', 'de'],
  [['了'], '了 shows that something happened or has changed.', '了 goes after the verb or at the end of the sentence.', 'le2'],
  [['不'], '不 means "not" for now, the future, habits and adjectives. With 有 use 没.', '不 goes right before the word it makes negative: 不去, 不冷.', 'bumei'],
  [['没', '没有'], '没 is "not" for 有 and for things that did not happen: 没有, 没去.', '没 goes right before the verb: 没去, 没有.', 'bumei'],
  [['是'], '是 links two nouns: A 是 B. Adjectives take 很 instead.', '是 stands between the two things it links: 他是老师.', 'shi'],
  [['很', '非常'], 'An adjective needs a word like 很 in front, not 是: 我很好.', '很 and 非常 go right before the adjective: 很冷.', 'hen'],
  [['太'], '太 + adjective + 了 means "too…" or "so…!".', '太 goes before the adjective and 了 after it: 太热了.', 'tai'],
  [['最'], '最 means "the most": 最好 = best, 最喜欢 = like most.', '最 goes right before the adjective or verb: 最喜欢.', 'zui'],
  [['在'], '在 says where something is or happens, or that it is going on right now.', '在 + place comes before the action: 在医院工作 (not 工作在医院).', 'zai'],
  [['和'], '和 joins people or things ("and"). It does not join sentences.', '和 goes between the two people or things: 你和我.', 'he'],
  [['都'], '都 means "all" or "both".', '都 goes after the people or things and before the verb: 我们都是学生.', 'dou'],
  [['也', '一起', '真', '再'], 'This small word describes the verb or adjective after it.', 'It goes after the subject and before the verb: 我也去.', null],
  [['会', '能', '想', '要', '可以'], 'Helper verbs: 会 = know how to / will, 能 = be able to / may, 想 = would like to, 要 = want to / going to.', 'The helper verb goes before the main verb: 我想喝茶.', 'modal'],
  [['怎么'], '怎么 + verb asks "how do you…?": 怎么写？', '怎么 goes right before the verb: 怎么写？', 'zenme'],
  [['怎么样'], '怎么样 asks "how is it?".', '怎么样 goes at the end, after the thing you ask about: 天气怎么样？', 'zenme'],
  [['什么', '谁', '哪', '哪儿', '哪国'], 'Question words: 什么 = what, 谁 = who, 哪 = which, 哪儿 = where.', 'A question word stays where the answer would be: 你叫什么？ → 我叫李月.', 'qwords'],
  [['几'], '几 asks for a small number (about 1–10) and needs a measure word: 几个人？ It also asks for time and date: 几点, 几号.', '几 stands where the number would be: 几个人？', 'count'],
  [['多少'], '多少 asks "how many / how much", for any number and for prices: 多少钱？', '多少 stands where the number would be: 多少钱？', 'count'],
  [['两'], 'Before a measure word, 2 is 两, not 二: 两个人, 两点.', 'Number, then measure word, then noun: 两个人.', 'count'],
  [['个', '口', '本', '块', '岁', '些', '件', '位'], 'Chinese needs a measure word between a number (or 这/那) and the noun: 个 is general, 口 is for family members, 本 for books, 块 for money, 岁 for age.', 'Number, then measure word, then noun: 三本书.', 'count'],
  [['多'], '二十多 = a bit more than twenty.', '多 goes after the round number and before the measure word: 二十多个人.', 'approx'],
  [['点', '分', '半'], '点 = o\'clock, 分 = minutes, 半 = half past.', 'Hour first, then minutes: 三点十分, 七点半.', 'clock'],
  [['号', '月', '年', '星期'], 'Dates: 年 = year, 月 = month, 号 = day, 星期 = weekday.', 'Dates go from big to small: 九月一号, 星期三.', 'dates'],
  [['给'], '给 + person = "to / for" someone: 给妈妈打电话.', '给 + person goes before the verb: 我给你打电话.', null],
  [['请'], '请 = please; it starts a polite request.', '请 goes before the request: 请坐.', 'qing'],
  [['去'], '去 = to go. The place follows directly, with no "to".', '去 + place, then what you do there: 我去商店买杯子.', 'go_do']
];
const HINT_BY = new Map(HINT_RULES.flatMap(r => r[0].map(w => [w, { why: r[1], order: r[2], unit: r[3] }])));
// [picked, right]: words that are often mixed up
const HINT_PAIRS = {
  '是>很': ['Don\'t use 是 before an adjective. Say 我很好, not 我是好.', 'hen'], '很>是': ['Two nouns are linked with 是: 他是老师. 很 is only for adjectives.', 'shi'],
  '二>两': ['Before a measure word, 2 is 两: 两个人, 两点.', 'count'], '两>二': ['When counting and inside bigger numbers, 2 is 二: 十二, 二十.', 'count'],
  '几>多少': ['For prices and larger numbers use 多少: 多少钱？', 'count'], '多少>几': ['For a small number, a time or a date use 几: 几岁, 几点.', 'count'],
  '不>没': ['有 and things that did not happen take 没: 没有, 没去.', 'bumei'], '没>不': ['For now, the future, habits and adjectives use 不: 不去, 不冷.', 'bumei'],
  '吗>呢': ['吗 only asks yes/no. For "and you?" or "where is…?" use 呢.', 'ne'], '呢>吗': ['This is a yes/no question, so it ends in 吗.', 'ma'],
  '会>能': ['能 = be able or allowed to right now. 会 = a skill you learned.', 'modal'], '能>会': ['A learned skill, like a language, takes 会. 会 can also mean "will".', 'modal'],
  '怎么>怎么样': ['怎么 needs a verb after it. "How is it?" is 怎么样.', 'zenme'], '怎么样>怎么': ['Before a verb, "how" is 怎么: 怎么写？', 'zenme'],
  '是>有': ['"There is" and "have" are 有, not 是.', 'you'], '有>是': ['有 = have / there is. To say what something is, use 是.', 'shi'],
  '是>在': ['To say where something is, use 在, not 是: 他在家.', 'zai'], '在>是': ['在 is for places. To say what something is, use 是.', 'shi']
};
const hintWord = w => state.words.find(x => x.h === w);
const hintName = w => { const v = hintWord(w); return `<b class="gzh-in">${esc(w)}</b>${v ? ` (${esc(v.p)}, “${esc(v.m)}”)` : ''}`; };
const isTimeTok = t => MIX_TIME.test(t) && !/^[点号月年分半]$/.test(t);
const isVerb = t => { const w = hintWord(t); return !!w && /^to /.test(w.m); };
// sent: the words of the correct sentence; 在 and 的 mean different things depending on what is around them
const hintRule = (t, sent = []) => {
  const i = sent.indexOf(t);
  if (t === '在' && isVerb(sent[i + 1])) return { why: '在 + verb = doing it right now, like "-ing": 在看书 (is reading).', order: '在 goes right before the verb: 在看书.', unit: 'zaine' };
  const j = sent.lastIndexOf('的');
  if (t === '的' && j === sent.length - 1 && j > 0 && sent.includes('是') && isVerb(sent[j - 1])) return { why: '是…的 tells when, where or how something happened: 我是坐飞机来的.', order: 'In 是…的, 的 goes at the very end.', unit: 'shide' };
  return hintRuleOf(t);
};
const hintRuleOf = t => HINT_BY.get(t) || (isTimeTok(t) ? { why: 'This word says when it happens.', order: 'Time goes before the verb: at the start or right after the subject. 我明天去, not 我去明天.', unit: 'timepos' } : null);

function hintHtml(lines, unitId, unit) {
  lines = lines.filter(Boolean); if (!lines.length) return '';
  const g = (unitId && GRAM.find(x => x.id === unitId)) || (unit && unit.idea ? unit : null);
  return `<div class="ghint"><p class="ghint-t">💡 Why?</p>${lines.map(l => `<p>${l}</p>`).join('')}
    ${g ? `<details><summary>📖 ${esc(g.title)}</summary><p>${esc(g.idea)}</p><p>⚠️ ${esc(g.tip)}</p></details>` : ''}</div>`;
}
// wrong word in the gap
function hintChoose(picked, right, unit, sent) {
  const pr = HINT_PAIRS[picked + '>' + right], rule = hintRule(right, sent);
  const lines = pr ? [esc(pr[0])] : [`You picked ${hintName(picked)}. Here you need ${hintName(right)}.`, rule && esc(rule.why)];
  return hintHtml(lines, pr ? pr[1] : rule && rule.unit, unit);
}
const listMinus = (a, b) => { const r = [...b]; return a.filter(x => { const i = r.indexOf(x); if (i < 0) return true; r.splice(i, 1); return false; }); };
// got: tapped words, alts: accepted orders
function hintBuild(got, alts, unit) {
  const fit = a => a.filter((w, i) => w === got[i]).length, right = [...alts].sort((a, b) => fit(b) - fit(a))[0];
  const ruleOf = w => hintRule(w, right);
  const missing = listMinus(right, got), extra = listMinus(got, right);
  if (missing.length || extra.length) {
    const pr = missing.length === 1 && extra.length === 1 && HINT_PAIRS[extra[0] + '>' + missing[0]];
    if (pr) return hintHtml([esc(pr[0])], pr[1], unit);
    const main = missing.find(ruleOf), rule = main && ruleOf(main);
    return hintHtml([missing.length && `Missing: ${missing.map(hintName).join(', ')}.`, extra.length && `Not needed: ${extra.map(hintName).join(', ')}.`, rule && esc(rule.why)], rule && rule.unit, unit);
  }
  // Same words, wrong order: which word or group (在 医院), moved as a block, would fix it? Smallest block with a rule wins.
  const movers = [];
  for (let len = 1; len <= 4; len++) for (let i = 0; i + len <= right.length; i++) {
    const run = right.slice(i, i + len), rest = [...right.slice(0, i), ...right.slice(i + len)].join(' ');
    for (let j = 0; j + len <= got.length; j++) if (got.slice(j, j + len).join(' ') === run.join(' ') && [...got.slice(0, j), ...got.slice(j + len)].join(' ') === rest) movers.push(run);
  }
  const k = right.findIndex((w, i) => w !== got[i]), changed = right.filter((w, i) => w !== got[i]);
  const single = movers.some(m => m.length === 1);
  if (single && !ruleOf(right[k]) && isVerb(right[k]) && got[k] === right[k + 1] && got[k + 1] === right[k] && !ruleOf(right[k + 1]))
    return hintHtml(['The words are right, but the order is not.', `The verb <b class="gzh-in">${esc(right[k])}</b> comes before its object <b class="gzh-in">${esc(right[k + 1])}</b>, as in English.`], null, unit);
  const block = movers.find(m => m.some(ruleOf));
  let culprit = block ? block.find(ruleOf) : movers.length ? null : changed.find(ruleOf), rule = culprit && ruleOf(culprit);
  // a whole time phrase (三 点) in the wrong place
  const clock = movers.find(m => m.length > 1 && /^[点分半号]$/.test(m[m.length - 1]));
  const insideTime = changed.every(w => /^[一二两三四五六七八九十几零点分半号月年]+$/.test(w)); // 十分三点: only the parts of the time are swapped
  if (clock && !single && !insideTime) { culprit = clock.join(''); rule = hintRuleOf('明天'); }
  return hintHtml(['The words are right, but the order is not.', rule ? `<b class="gzh-in">${esc(culprit)}</b>: ${esc(rule.order)}`
    : `${k ? `Correct up to <b class="gzh-in">${esc(right.slice(0, k).join(''))}</b>, then` : 'Start with'} <b class="gzh-in">${esc(right[k])}</b>. The usual order is who, when, where, verb, what.`], rule ? rule.unit : null, unit);
}
const HINT_ASK = [
  [/能坐/, 'A asks for permission. 请坐 (please sit) is the polite yes.', 'qing'], [/谢谢/, 'The usual reply to 谢谢 is 不客气.'], [/对不起/, 'The usual reply to 对不起 is 没关系.'],
  [/几点/, '几点 asks for the time, so the answer needs 点.', 'clock'], [/什么时候/, '什么时候 = when. The answer needs a time.', 'timepos'],
  [/几号/, '几号 asks for the date, so the answer needs 号.', 'dates'], [/星期几/, '星期几 asks for the weekday, so the answer needs 星期.', 'dates'],
  [/几岁/, '几岁 asks for the age, so the answer needs 岁.', 'count'], [/几口人/, '几口人 asks how many people are in the family, so the answer needs 口人.', 'count'],
  [/多少钱/, '多少钱 asks for the price, so the answer needs 块.', 'count'], [/什么名字/, 'This asks for a name. Answer with 我叫….', 'qwords'],
  [/哪国人/, '哪国人 asks for the nationality: 我是…人.', 'qwords'], [/谁/, '谁 = who. The answer says who the person is.', 'qwords'],
  [/怎么样/, '怎么样 = how is it? Answer about the same thing A asked about.', 'zenme'], [/怎么/, '怎么 = how. The answer says in what way.', 'shide'],
  [/在做什么/, '在…呢 = right now. The answer also uses 在…呢.', 'zaine'], [/去哪儿了/, '了 = it already happened. Answer with the place, for the same person, and 了.', 'le2'],
  [/哪儿/, '哪儿 = where. The answer needs a place.', 'zai'], [/什么/, '什么 = what. The answer keeps the same verb and puts the thing where 什么 was.', 'qwords'],
  [/吗/, '吗 asks yes or no. The answer repeats the verb or adjective, or uses 不.', 'ma']
];
function hintDialog(question) { const r = HINT_ASK.find(x => x[0].test(question)); return r ? hintHtml([esc(r[1])], r[2]) : ''; }
// wrong translation: the words one by one
function hintWords(toks) {
  const ws = uniq(toks).filter(t => hintWord(t));
  return ws.length ? `<div class="ghint"><p class="ghint-t">💡 Word by word</p><p>${ws.map(t => `<b class="gzh-in">${esc(t)}</b> ${esc(hintWord(t).m)}`).join(' · ')}</p></div>` : '';
}
