#!/usr/bin/env python3
"""Build data/cards.json: what the back of a flashcard shows.

  • per character: radical, meaning/sound components, a short memory hint
  • per word: one example sentence (data/examples.txt first, else grammar.json)

Character data comes from Make Me a Hanzi's dictionary.txt (LGPL-3.0,
https://github.com/skishore/makemeahanzi). Download it once and pass the path:

    python3 tools/make_cards.py /path/to/dictionary.txt

Re-run after adding words or example sentences.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HAN = re.compile(r'[㐀-鿿]')


# Radical forms whose dictionary entries are missing or odd: [meaning, pinyin]
RADICALS = {
    '丷': ['two drops', ''], '宀': ['roof', 'mián'], '亠': ['lid', 'tóu'], '冖': ['cover', 'mì'],
    '艹': ['grass', 'cǎo'], '扌': ['hand', 'shǒu'], '忄': ['heart', 'xīn'], '饣': ['food', 'shí'],
    '纟': ['silk', 'sī'], '钅': ['metal', 'jīn'], '辶': ['walk', 'chuò'], '阝': ['mound / town', 'fù'],
    '疒': ['sickness', 'nè'], '礻': ['spirit', 'shì'], '衤': ['clothing', 'yī'], '⺮': ['bamboo', 'zhú'],
    '罒': ['net', 'wǎng'], '攵': ['tap, action', 'pū'], '彳': ['step', 'chì'], '犭': ['dog', 'quǎn'],
    '氵': ['water', 'shuǐ'], '亻': ['person', 'rén'], '讠': ['speech', 'yán'], '冫': ['ice', 'bīng'],
    '刂': ['knife', 'dāo'], '灬': ['fire', 'huǒ'], '⺌': ['small', 'xiǎo'], '⺍': ['small', 'xiǎo'],
    '𠂉': ['person', ''], '⺈': ['knife', ''], '龵': ['hand', ''], '爫': ['claw', 'zhǎo'],
    '子': ['child', 'zǐ'], '⺶': ['sheep', 'yáng'], '⺹': ['old', 'lǎo'], '⺧': ['ox', 'niú'], '⺼': ['meat / body', 'ròu'],
}
TONE = re.compile(r'[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]')


def short_def(d, n=2):
    if not d:
        return ''
    parts = [p.strip() for p in re.split(r'[;,]', d) if p.strip()]
    out = ', '.join(parts[:n])
    return out[:40]


def main(dict_path):
    dic = {}
    for line in open(dict_path, encoding='utf-8'):
        e = json.loads(line)
        dic[e['character']] = e

    words = []
    for line in open(ROOT / 'data/words.txt', encoding='utf-8'):
        s = line.strip()
        if not s or s.startswith('#') or s.startswith('//') or '|' not in s:
            continue
        words.append(s.split('|')[0].strip())

    chars = {}
    comps = {}
    for w in words:
        for c in HAN.findall(w):
            if c in chars or c not in dic:
                continue
            e = dic[c]
            et = e.get('etymology') or {}
            item = {'r': e.get('radical', ''), 't': et.get('type', '')}
            if et.get('semantic'): item['s'] = et['semantic']
            if et.get('phonetic'): item['p'] = et['phonetic']
            if et.get('hint'): item['h'] = et['hint'].replace('\xa0', ' ')
            chars[c] = item
            for k in ('s', 'p', 'r'):
                x = item.get(k)
                if not x or x in comps:
                    continue
                if x in RADICALS:
                    comps[x] = {'d': RADICALS[x][0], 'py': RADICALS[x][1]}
                elif x in dic:
                    py = (dic[x].get('pinyin') or [''])[0]
                    comps[x] = {'d': short_def(dic[x].get('definition')),
                                'py': py if TONE.search(py) or py in ('de', 'le', 'ma', 'ne') else ''}

    # example sentences
    ex = {}
    for line in open(ROOT / 'data/examples.txt', encoding='utf-8'):
        s = line.strip()
        if not s or s.startswith('//') or '|' not in s:
            continue
        w, zh, py, en = [x.strip() for x in s.split('|')[:4]]
        ex[w] = [zh, py, en]
    gram = json.load(open(ROOT / 'data/grammar.json', encoding='utf-8'))['units']
    cands = []
    for u in gram:
        for e in u['ex']:
            toks = e[0].split('|')[0].replace('*', '').split()
            cands.append((toks, ''.join(toks), e[1].split('|')[0].strip(), e[2]))
    for w in words:
        if w in ex:
            continue
        hits = [c for c in cands if w in c[0]] or ([c for c in cands if any(w in t for t in c[0])] if len(w) == 1 else [])
        if hits:
            t = min(hits, key=lambda c: len(c[1]))
            ex[w] = [t[1], t[2], t[3]]

    out = {'_source': 'Character data: Make Me a Hanzi (LGPL-3.0). Examples: data/examples.txt + grammar.json.',
           'chars': chars, 'comps': comps, 'ex': ex}
    (ROOT / 'data/cards.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    missing_c = sorted({c for w in words for c in HAN.findall(w)} - set(chars))
    missing_e = [w for w in dict.fromkeys(words) if w not in ex]
    print(f'{len(chars)} chars, {len(comps)} components, {len(ex)} examples')
    print('chars without data:', ''.join(missing_c) or '-')
    print('words without example:', ' '.join(missing_e) or '-')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1])
