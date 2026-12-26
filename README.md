# 汉字 Practice

A small study app for HSK标准教程 1 and 2: all of HSK 1, plus HSK 2 (lessons switch on as the class reaches them). It runs in any browser on iPhone, iPad, Android, or a computer, and you can add it to your home screen.

## What's inside
- **Flashcards** use spaced repetition: hanzi → meaning, meaning → hanzi, or listen → hanzi.
- **Write** practice checks each stroke as you draw it with a finger or Apple Pencil. There are two modes: Trace (with an outline) and From memory.
- **Mistakes** collects what you got wrong in flashcards, writing, grammar, Mix and drills. Get an item right on two different days and it leaves the notebook.
- **Drills** match the parts of the midterm: picture/word, write from pinyin, radicals, character structure, fill in the blank, tone changes (不/一/3rd+3rd), stroke count and stroke order, measure words, sentence types, sentence/picture, dialogues, listening, and pinyin spelling rules. A **Mock exam** combines all of them and gives a score.
- **Grammar:** 28 bite-sized grammar points (HSK 1 + HSK 2 L1). Each one has the pattern as colored blocks, tap-to-hear examples and a "watch out" tip, then a practice round: build the sentence from word tiles, pick the missing word, spot the wrong sentence, quick checks. Missed items come back at the end, and you earn up to 3 stars per point.
- **Words** lists all vocabulary with pronunciation and an animated stroke order.

## Adding vocabulary
- **New HSK 2 lesson reached?** In `data/words.txt`, delete `| upcoming` from that lesson's `#` line. Everyone gets it switched on automatically.
- **For everyone:** edit `data/words.txt` on GitHub (open the file and click the ✏️ pencil). Each line is `hanzi | pinyin | meaning`, and a new lesson starts with `# 10 | lesson title`. You can type pinyin with numbers (`dian4 nao3`). Everyone gets the new words the next time they open the app online.
- **Just for you:** go to Words → ＋ Add in the app. These words are saved on your device. You can send them to friends with **Share my words**.
- To add exam-style practice sentences, edit `data/drills.js`. Grammar points live in `data/grammar.json` (format explained at the top of the file).
- Flashcard backs show how each character is built (meaning + sound parts) and an example sentence. Example sentences live in `data/examples.txt`; after adding words or examples, run `python3 -I tools/make_cards.py <path to dictionary.txt>` (download `dictionary.txt` from [Make Me a Hanzi](https://github.com/skishore/makemeahanzi), LGPL-3.0) to rebuild `data/cards.json`, then `make_audio.py` to record the new sentences.

## Accounts & sync
- Logging in is optional. Use Google or email + password, or tap "Continue without account".
- When you're signed in, your flashcard progress, writing stats, own words and quiz history sync between your devices through Firebase (project `hanzi-practice-b01bd`, data stored in Taiwan).
- Each person can only read and write their own data (`firestore.rules`). Without an account, everything stays on the device.
- Firebase is a Google service, so logging in and syncing need a VPN in mainland China. The rest of the app works without it.

## Notes
- Stroke data comes from [Hanzi Writer](https://hanziwriter.org) (MIT). It loads online once and is cached for offline use.
- Pronunciation uses recorded audio in `audio/` (Apple's "Lili (Premium)" voice, slightly slowed down), so it sounds the same on every device and works offline. After adding words to `words.txt`, run `python3 -I tools/make_audio.py` on a Mac to record them. Words without a recording fall back to the device's own voice.
