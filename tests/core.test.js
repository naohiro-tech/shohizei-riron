import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBlanks,
  blankMistakes,
  stripMarks,
  autoBlanks,
  blanksFor,
  diffChars,
  gradeFromScore,
  addDays,
  schedule,
  newState,
  todayQueue,
  compareNo,
  validateBackup,
  parseBulk,
  mergeItems,
  themeOf,
  problemOf,
  problemTitle,
  themesIn,
  applyFilter,
  groupByProblem,
  judgeRecall,
  splitItemTitle,
} from '../src/core.js';

test('番号からテーマと問題を取り出す', () => {
  assert.equal(themeOf('2-10-3'), '2');
  assert.equal(problemOf('2-10-3'), '2-10');
  assert.equal(problemOf('0-1'), '0-1');
  assert.equal(themeOf(''), '');
  assert.equal(problemTitle('課税の対象〔1〕国内取引'), '課税の対象');
});

test('テーマとランクで絞り込む', () => {
  const items = [
    { no: '1-1-1', rank: 'A' },
    { no: '2-1-1', rank: 'A' },
    { no: '2-1-2', rank: 'B' },
    { no: '10-1-1', rank: 'B' },
  ];
  assert.deepEqual(themesIn(items), ['1', '2', '10']);
  assert.equal(applyFilter(items, { theme: '2' }).length, 2);
  assert.equal(applyFilter(items, { rank: 'B' }).length, 2);
  assert.deepEqual(applyFilter(items, { theme: '2', rank: 'B' }).map((i) => i.no), ['2-1-2']);
  assert.equal(applyFilter(items, {}).length, 4);
});

test('問題ごとにまとめる（番号順、2-10 は 2-9 の後）', () => {
  const items = [
    { no: '2-10-1', title: '高額特定資産〔1〕x' },
    { no: '2-9-2', title: '特定新規設立法人〔2〕y' },
    { no: '2-9-1', title: '特定新規設立法人〔1〕z' },
  ];
  const g = groupByProblem(items);
  assert.deepEqual(g.map((x) => [x.key, x.title, x.items.length]), [
    ['2-9', '特定新規設立法人', 2],
    ['2-10', '高額特定資産', 1],
  ]);
  assert.equal(g[0].items[0].no, '2-9-1');
});

test('まとめて登録: 見出しごとに理論に分かれる', () => {
  const { items, errors } = parseBulk(`# 7-15 仕入税額控除 [A]
【事業者】が国内において行う課税仕入れ…
二行目も本文。

# 7-3 調整対象固定資産
本文B

＃ ２－１ 全角の見出し（C）
本文C`);
  assert.deepEqual(errors, []);
  assert.deepEqual(items, [
    { no: '7-15', title: '仕入税額控除', rank: 'A', text: '【事業者】が国内において行う課税仕入れ…\n二行目も本文。' },
    { no: '7-3', title: '調整対象固定資産', rank: 'B', text: '本文B' },
    { no: '2-1', title: '全角の見出し', rank: 'C', text: '本文C' },
  ]);
});

test('まとめて登録: 番号のない見出しと本文のない見出し', () => {
  const { items, errors } = parseBulk('前置き\n# 番号なしの理論\n本文\n# 1-2 空\n');
  assert.equal(items.length, 1);
  assert.deepEqual(items[0], { no: '', title: '番号なしの理論', rank: 'B', text: '本文' });
  assert.equal(errors.length, 2);
  assert.match(errors[0], /1行目/);
  assert.match(errors[1], /1-2 空/);
});

test('まとめて登録: 同じ番号は上書きかスキップを選べる', () => {
  let n = 0;
  const id = () => `new${++n}`;
  const existing = [{ id: 'a', no: '7-15', title: '旧', rank: 'B', text: '旧本文' }];
  const incoming = [
    { no: '7-15', title: '新', rank: 'A', text: '新本文' },
    { no: '7-3', title: '追加', rank: 'B', text: '本文' },
  ];
  const over = mergeItems(existing, incoming, 'overwrite', id);
  assert.equal(over.updated, 1);
  assert.equal(over.added, 1);
  assert.equal(over.items[0].id, 'a', '学習記録とつながる id は変わらない');
  assert.equal(over.items[0].text, '新本文');
  assert.equal(existing[0].text, '旧本文', '元の一覧は書き換えない');

  const skip = mergeItems(existing, incoming, 'skip', id);
  assert.equal(skip.skipped, 1);
  assert.equal(skip.items[0].text, '旧本文');
});

test('【】の部分が穴になる', () => {
  const seg = parseBlanks('国内において【事業者】が行った【資産の譲渡等】には消費税を課する。');
  assert.deepEqual(seg, [
    { text: '国内において', blank: false },
    { text: '事業者', blank: true },
    { text: 'が行った', blank: false },
    { text: '資産の譲渡等', blank: true },
    { text: 'には消費税を課する。', blank: false },
  ]);
});

test('印を外すと元の文になる', () => {
  assert.equal(stripMarks('【事業者】は【納税義務】がある。'), '事業者は納税義務がある。');
});

test('自動穴埋めでも、穴をつなげると元の文に戻る', () => {
  const text = '事業者は、国内において行った課税資産の譲渡等につき、この法律により、消費税を納める義務がある。';
  for (const seed of [1, 2, 3, 42]) {
    const seg = autoBlanks(text, 0.3, seed);
    assert.equal(seg.map((s) => s.text).join(''), text);
    assert.ok(seg.some((s) => s.blank), '少なくとも1つは穴がある');
  }
});

test('印があれば印を優先する', () => {
  const seg = blanksFor('【A】とB');
  assert.equal(seg.filter((s) => s.blank).length, 1);
});

test('全文書き: 完全一致は100点', () => {
  const r = diffChars('事業者は消費税を納める。', '事業者は消費税を納める。');
  assert.equal(r.score, 100);
  // 句読点は比べないので、比較用の文字列には入らない
  assert.deepEqual(r.ops, [{ type: 'same', text: '事業者は消費税を納める' }]);
});

test('全文書き: 空白・改行・全角半角の違いは無視する', () => {
  const r = diffChars('第５条　事業者は', '第5条\n事業者は');
  assert.equal(r.score, 100);
});

test('全文書き: 抜けた語句と余分な語句がわかる', () => {
  const r = diffChars('国内において事業者が行った', '国内で事業者が行った');
  const missing = r.ops.filter((o) => o.type === 'missing').map((o) => o.text).join('');
  const extra = r.ops.filter((o) => o.type === 'extra').map((o) => o.text).join('');
  assert.equal(missing.length, 4); // 「において」→「で」：4文字不足
  assert.equal(extra, 'で');
  assert.ok(r.score < 100 && r.score > 50);
});

test('全文書き: 条文の「行つた」と入力の「行った」は同じ扱い', () => {
  assert.equal(diffChars('事業者が行つた資産の譲渡等', '事業者が行った資産の譲渡等').score, 100);
});

test('全文書き: 白紙は0点', () => {
  assert.equal(diffChars('事業者は', '').score, 0);
});

test('一致率から評価の目安', () => {
  assert.equal(gradeFromScore(100), 3);
  assert.equal(gradeFromScore(90), 2);
  assert.equal(gradeFromScore(60), 1);
  assert.equal(gradeFromScore(10), 0);
});

test('日付の足し算（月末・年またぎ・うるう年）', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-11-28', 0), '2026-11-28');
});

test('復習スケジュール: ○を続けると間隔が伸びる', () => {
  let s = newState();
  const today = '2026-11-28';
  s = schedule(s, 2, today);
  assert.equal(s.due, '2026-11-29');
  s = schedule(s, 2, '2026-11-29');
  assert.equal(s.due, '2026-12-02');
  s = schedule(s, 2, '2026-12-02');
  assert.ok(s.interval > 3);
  assert.equal(s.history.length, 3);
});

test('復習スケジュール: ×で今日に戻り、間隔がリセットされる', () => {
  let s = newState();
  s = schedule(s, 3, '2026-11-28');
  s = schedule(s, 3, '2026-11-30');
  s = schedule(s, 0, '2026-12-05');
  assert.equal(s.due, '2026-12-05');
  assert.equal(s.reps, 0);
  assert.ok(s.ease < 2.4);
});

test('復習スケジュール: 元の状態を書き換えない', () => {
  const s0 = newState();
  schedule(s0, 2, '2026-11-28');
  assert.equal(s0.history.length, 0);
});

test('今日やる理論の一覧', () => {
  const items = [
    { id: 'a', no: '7-15', title: 'A' },
    { id: 'b', no: '7-3', title: 'B' },
    { id: 'c', no: '1-1', title: 'C' },
  ];
  const states = {
    a: { due: '2026-11-27' },
    b: { due: '2026-12-01' },
  };
  const q = todayQueue(items, states, '2026-11-28');
  assert.deepEqual(q.due.map((i) => i.id), ['a']);
  assert.deepEqual(q.fresh.map((i) => i.id), ['c']);
});

test('理論番号は数字として並べる（7-3 は 7-15 より前）', () => {
  const list = [{ no: '7-15' }, { no: '7-3' }, { no: '10-1' }, { no: '2-1' }].sort(compareNo);
  assert.deepEqual(list.map((x) => x.no), ['2-1', '7-3', '7-15', '10-1']);
});

test('バックアップの読み込みチェック', () => {
  const ok = validateBackup({ items: [{ id: 'x', no: '1-1', title: 't', rank: 'A', text: '本文' }], states: {} });
  assert.equal(ok.items.length, 1);
  assert.throws(() => validateBackup({}), /items/);
  assert.throws(() => validateBackup({ items: [{ title: 'x' }] }), /本文/);
});

import {
  themeLabel,
  validateGuide,
  recentCount,
  totalCount,
  problemStatus,
  numberFacts,
  unitOf,
  makeNumberQuiz,
  numberDistractors,
  judgeNumberAnswer,
  normalizeNumberText,
} from '../src/core.js';

test('テーマ名', () => {
  assert.equal(themeLabel('7'), '7 税額控除等');
  assert.equal(themeLabel('0'), 'サンプル');
  assert.equal(themeLabel('12'), 'テーマ12');
});

test('付録データの読み込み: 関連は両方向に表示される', () => {
  const g = validateGuide({
    kind: 'shohizei-guide',
    latestExam: 75,
    problems: {
      '1-3': { title: '非課税', past: 10, recent: [66, 67, 71], related: [{ to: '1-4', why: '非課税と免税の違い' }] },
      '1-4': { title: '輸出免税等', past: 10, recent: [] },
    },
    quizzes: [{ id: 'q1', type: 'choice', questions: [] }, { bad: true }],
  });
  assert.deepEqual(g.problems['1-4'].related, [{ to: '1-3', why: '非課税と免税の違い' }]);
  assert.equal(g.quizzes.length, 1);
  assert.equal(recentCount(g.problems['1-3'], 75), 3);
  assert.equal(recentCount(g.problems['1-3'], 75, 5), 1);
  assert.equal(totalCount(g.problems['1-3']), 13);
  assert.throws(() => validateGuide({ kind: 'x' }), /付録データ/);
});

test('問題ごとの学習状況', () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  assert.equal(problemStatus(items, {}), 'none');
  assert.equal(problemStatus(items, { a: { lastGrade: 3 } }), 'doing');
  assert.equal(problemStatus(items, { a: { lastGrade: 3 }, b: { lastGrade: 2 } }), 'good');
  assert.equal(problemStatus(items, { a: { lastGrade: 3 }, b: { lastGrade: 1 } }), 'weak');
});

test('数字クイズ: 数字の穴だけを取り出し、参照（(2)など）は除く', () => {
  const items = [
    { id: 'a', no: '1', title: 't', text: '【2月】を経過した日から【7年間】保存する。\n【事業者】は届け出る。' },
    { id: 'b', no: '2', title: 't', text: '【1月以内】に提出する。期間は【3年】。【(2)】の場合と【上記(1)】と【①】は除く。' },
    { id: 'c', no: '3', title: 't', text: '【6月以内】とする。【被相続人の基準期間における課税売上高>1千万円】' },
  ];
  const facts = numberFacts(items);
  assert.deepEqual(facts.map((f) => f.answer), ['2月', '7年間', '1月以内', '3年', '6月以内']);
  assert.equal(facts[0].prompt, '［　？　］を経過した日から7年間保存する。');
  const short = numberFacts([{ id: 'x', no: '9', title: 't', text: '(イ) 3月ごとの期間に短縮する場合\n……【1月1日】以後【3月ごと】に区分した各期間' }]);
  assert.equal(short[1].prompt, '(イ) 3月ごとの期間に短縮する場合\n……1月1日以後［　？　］に区分した各期間');
  assert.equal(facts[0].context, '［　？　］を経過した日から7年間保存する。\n事業者は届け出る。');
  assert.equal(unitOf('1千万円以下'), '千万円以下');
  assert.equal(unitOf('６月以内'), '月以内');
  const quiz = makeNumberQuiz(facts, 3, 42);
  assert.equal(quiz.length, 3);
  for (const q of quiz) {
    assert.equal(q.choices[q.answerIndex], q.answer);
    assert.equal(new Set(q.choices).size, q.choices.length);
  }
});

test('数字クイズ: 間違いの選択肢は同じ形で紛らわしいもの', () => {
  const d = numberDistractors('1千万円以下', [], () => 0.3);
  assert.equal(d.length, 3);
  assert.ok(d.includes('1千万円未満'), '以下⇔未満の入れ替え');
  for (const x of d) assert.match(x, /千万円/);
  const m = numberDistractors('2月以内', [], () => 0.3);
  assert.ok(m.every((x) => /^\d+月/.test(x)));
  assert.ok(!m.includes('2月以内'));
});

test('記述の答え合わせ: 表記ゆれは正解、以上・以下の違いは不正解', () => {
  assert.equal(judgeNumberAnswer('１千万円以下', '1千万円以下'), 'right');
  assert.equal(judgeNumberAnswer('1000万円以下', '1千万円以下'), 'right');
  assert.equal(judgeNumberAnswer('一千万円以下', '1千万円以下'), 'right');
  assert.equal(judgeNumberAnswer('10,000,000円以下', '1千万円以下'), 'right');
  assert.equal(judgeNumberAnswer('5億円', '5億円'), 'right');
  assert.equal(judgeNumberAnswer('7年', '7年間'), 'close');
  assert.equal(judgeNumberAnswer('1千万円以上', '1千万円以下'), 'wrong');
  assert.equal(judgeNumberAnswer('1千万円未満', '1千万円以下'), 'wrong');
  assert.equal(judgeNumberAnswer('3年', '2年'), 'wrong');
  assert.equal(judgeNumberAnswer('', '2年'), 'wrong');
  assert.equal(normalizeNumberText('2月 以内'), '2月以内');
  assert.equal(judgeNumberAnswer('1千万円超', '＞1千万円'), 'close');
  assert.equal(judgeNumberAnswer('1千万円以上', '＞1千万円'), 'wrong');
});

test('バックアップに付録データも残る', () => {
  const ok = validateBackup({ items: [], states: {}, guide: { kind: 'shohizei-guide', problems: {} } });
  assert.equal(ok.guide.kind, 'shohizei-guide');
  assert.equal(validateBackup({ items: [] }).guide, null);
});

import { outlineOf, initialsHint } from '../src/core.js';

test('骨組み: 見出しだけを階層つきで取り出す', () => {
  const text = [
    '(1) 課税の対象（法4①）',
    '【国内において事業者】が行った【資産の譲渡等】には、【消費税】を【課する】。',
    '① 資産の譲渡等（法2①八）',
    '【事業として】行われるものをいう。',
    '(イ) 【国外事業者】が行う特定仕入れ',
    '(2) 国内取引の判定（法4③④）',
    'イ 届出書の提出',
    '（注1）【非居住者】であって…',
  ].join('\n');
  assert.deepEqual(outlineOf(text), [
    { level: 1, mark: '(1)', text: '課税の対象' },
    { level: 2, mark: '①', text: '資産の譲渡等' },
    { level: 1, mark: '(2)', text: '国内取引の判定' },
    { level: 4, mark: 'イ', text: '届出書の提出' },
  ]);
  assert.deepEqual(outlineOf('【事業者】は納める。'), []);
});

test('頭文字ヒント', () => {
  assert.equal(initialsHint('【事業者】は【消費税】を納める。'), '事〇〇は消〇〇を納める。');
});

test('付録データの趣旨', () => {
  const g = validateGuide({ kind: 'shohizei-guide', problems: { '1-1': { purpose: '広く公平に' } } });
  assert.equal(g.problems['1-1'].purpose, '広く公平に');
});

import { streakDays, expOf, levelOf } from '../src/core.js';
import { CHARACTERS, SKINS } from '../src/characters.js';

test('連続学習日数', () => {
  const st = { a: { history: [{ date: '2026-11-27' }, { date: '2026-11-28' }] }, b: { history: [{ date: '2026-11-25' }] } };
  assert.equal(streakDays(st, '2026-11-28'), 2);
  assert.equal(streakDays(st, '2026-11-29'), 2, '今日まだでも昨日まで続いていれば数える');
  assert.equal(streakDays(st, '2026-11-30'), 0);
  assert.equal(streakDays({}, '2026-11-30'), 0);
});

test('経験値とレベル', () => {
  const st = { a: { history: [1, 2, 3] }, b: { history: [1] } };
  assert.equal(expOf(st, 6), 100);
  assert.deepEqual(levelOf(0), { level: 1, toNext: 100 });
  assert.deepEqual(levelOf(250), { level: 3, toNext: 50 });
});

test('キャラクター：全員が4つの表情とセリフを持つ', () => {
  const c = { due: 2, first: '1-3', next: '1-1', streak: 3, level: 2, toNext: 40, answer: '7年間', correct: 3, total: 5, tip: 't' };
  for (const [id, ch] of Object.entries(CHARACTERS)) {
    for (const e of ['normal', 'happy', 'sad', 'party']) assert.match(ch.draw(e), /^<svg[\s\S]*<\/svg>$/, `${id} ${e}`);
    for (const k of ['due', 'fresh', 'done', 'right', 'wrong', 'end', 'tip']) assert.ok(ch.say[k](c).length > 0, `${id} ${k}`);
    for (const k of ['plan', 'progress']) assert.ok(ch.say[k]({ ...c, plan: '1-1', done: 1, left: 2 }).length > 0, `${id} ${k}`);
    for (const tm of ['morning', 'day', 'evening', 'night']) {
      assert.ok(ch.say.greet[tm].length > 0, `${id} greet ${tm}`);
      assert.ok(ch.say.finished[tm](c).length > 0, `${id} finished ${tm}`);
    }
  }
  assert.equal(SKINS.length, 5);
});

import { timeOfDay, makeDailyPlan, planProgress, rangeLabel } from '../src/core.js';

test('時間帯', () => {
  assert.equal(timeOfDay(6), 'morning');
  assert.equal(timeOfDay(12), 'day');
  assert.equal(timeOfDay(18), 'evening');
  assert.equal(timeOfDay(23), 'night');
  assert.equal(timeOfDay(2), 'night');
});

test('今日の範囲と進み具合', () => {
  const plan = makeDailyPlan('2026-11-29', [{ id: 'a' }], [{ id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }], 3);
  assert.deepEqual(plan, { date: '2026-11-29', dueIds: ['a'], newIds: ['b', 'c', 'd'] });
  const states = { a: { history: [{ date: '2026-11-29' }] }, b: { history: [{ date: '2026-11-28' }] } };
  const pr = planProgress(plan, states, '2026-11-29');
  assert.equal(pr.total, 4);
  assert.equal(pr.done, 1);
  assert.equal(pr.left, 3);
  assert.equal(planProgress(null, {}, '2026-11-29').total, 0);
});

test('範囲の言い方', () => {
  const items = [
    { no: '1-1-2', title: '課税の対象〔2〕輸入取引' },
    { no: '1-1-1', title: '課税の対象〔1〕国内取引' },
    { no: '1-1-3', title: '課税の対象〔3〕用語の意義' },
    { no: '1-2-1', title: '国内取引の判定〔1〕資産の譲渡・貸付け' },
  ];
  assert.equal(rangeLabel(items), '1-1 課税の対象〔1〕〜〔3〕、1-2 国内取引の判定〔1〕');
  assert.equal(rangeLabel([{ no: '9-9', title: 'メモ' }]), '9-9');
});

import { validateSchedule, seedFromSchedule, learnedThisWeek, daysBetween } from '../src/core.js';

test('学習スケジュールの読み込み', () => {
  const s = validateSchedule({
    kind: 'shohizei-schedule',
    days: { '2026-11-30': { learn: ['1-3-2', '1-4-1'], practice: '理論問題集:1-3' }, bad: {} },
    progress: { '1-2': { nos: ['1-2-1'], learned: '2026-11-22', last: '2026-11-25', count: 1, next: '2026-11-28' } },
  });
  assert.deepEqual(Object.keys(s.days), ['2026-11-30']);
  assert.equal(s.days['2026-11-30'].weekly, false);
  assert.throws(() => validateSchedule({ kind: 'x' }), /学習スケジュール/);
  assert.equal(daysBetween('2026-11-25', '2026-12-01'), 6);
});

test('学習記録シートの復習予定を引き継ぐ（アプリの記録は上書きしない）', () => {
  const items = [{ id: 'a', no: '1-2-1' }, { id: 'b', no: '1-2-2' }];
  const progress = { '1-2': { nos: ['1-2-1', '1-2-2'], learned: '2026-11-22', last: '2026-11-25', count: 1, next: '2026-11-28' } };
  const keep = { b: { due: '2026-12-10', history: [{ date: '2026-11-29', grade: 3 }] } };
  const r = seedFromSchedule(items, keep, progress);
  assert.equal(r.seeded, 1);
  assert.equal(r.states.a.due, '2026-11-28');
  assert.equal(r.states.a.interval, 3);
  assert.deepEqual(r.states.a.history.map((h) => h.date), ['2026-11-22', '2026-11-25']);
  assert.equal(r.states.b.due, '2026-12-10');
});

test('今週覚えた理論', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const st = {
    a: { history: [{ date: '2026-11-23' }, { date: '2026-11-28' }] },
    b: { history: [{ date: '2026-11-22' }] },
    c: { history: [{ date: '2026-11-29' }] },
  };
  assert.deepEqual(learnedThisWeek(items, st, '2026-11-29').map((i) => i.id), ['a']);
});

import { countJa } from '../src/core.js';
test('数の言い方', () => {
  assert.equal(countJa(3), '3つ');
  assert.equal(countJa(12), '12個');
});

import { extractMistakes, classifyMistake, addMistakes, dueMistakes, applyMistakeResult, mistakeStats, judgeMistake } from '../src/core.js';

test('ミスの取り出し：キーワード全体を答えにし、前後の文を残す', () => {
  const text = '【事業者】（【免税事業者】を【除く】。）は、課税期間の末日の翌日から【2月以内】に申告書を提出し【なければならない】。';
  const actual = '事業者（免税事業者を含む。）は、課税期間の末日の翌日から1月以内に申告書を提出しなければならない。';
  const ms = extractMistakes(text, actual);
  const answers = ms.map((m) => m.answer);
  assert.ok(answers.includes('除く'), answers.join('/'));
  assert.ok(answers.includes('2月以内'), answers.join('/'));
  const scope = ms.find((m) => m.answer === '除く');
  assert.equal(scope.wrote, '含む');
  assert.equal(scope.types[0], 'scope');
  const num = ms.find((m) => m.answer === '2月以内');
  assert.equal(num.types[0], 'number');
  assert.ok(num.before.endsWith('翌日から'));
  assert.equal(extractMistakes(text, text.replace(/[【】]/g, '')).length, 0);
});

test('ミスの種類', () => {
  assert.equal(classifyMistake({ answer: 'みなす', wrote: '', before: 'ものと', after: '。' })[0], 'ending');
  assert.equal(classifyMistake({ answer: 'できない', wrote: 'してはならない', before: 'ことが', after: '。' })[0], 'ending');
  assert.equal(classifyMistake({ answer: '又は', wrote: '及び', before: '', after: '' })[0], 'conjunction');
  assert.equal(classifyMistake({ answer: '輸出取引等', wrote: '', before: '事業者（', after: '）' })[0], 'paren');
  assert.equal(classifyMistake({ answer: '', wrote: 'すべての', before: '', after: '' })[0], 'extra');
  assert.equal(classifyMistake({ answer: '課税資産の譲渡等', wrote: '資産の譲渡等', before: '', after: '' })[0], 'swap');
});

test('ミスノートと連続再学習', () => {
  const item = { id: 'a', no: '1-1-1' };
  const found = [{ answer: '除く', wrote: '含む', before: 'x', after: 'y', types: ['scope'] }, { answer: '', wrote: 'の', before: '', after: '', types: ['extra'] }];
  let notes = addMistakes([], item, found, '2026-11-29');
  assert.equal(notes.length, 2);
  assert.equal(dueMistakes(notes, '2026-11-29').length, 0, '当日は出さない');
  assert.equal(dueMistakes(notes, '2026-11-30').length, 1, '余分な語句はカードにしない');
  notes = addMistakes(notes, item, [found[0]], '2026-11-29');
  assert.equal(notes.find((n) => n.answer === '除く').count, 2);
  let c = notes.find((n) => n.answer === '除く');
  c = applyMistakeResult(c, true, '2026-11-30');
  assert.equal(c.next, '2026-12-03');
  c = applyMistakeResult(c, false, '2026-12-03');
  assert.equal(c.stage, 0);
  assert.equal(c.next, '2026-12-04');
  c = applyMistakeResult(applyMistakeResult(applyMistakeResult(c, true, '2026-12-04'), true, '2026-12-07'), true, '2026-12-14');
  assert.equal(c.done, true);
  const st = mistakeStats(notes);
  assert.equal(st.total, 3);
  assert.equal(st.byType[0].id, 'scope');
  assert.equal(st.byProblem[0].key, '1-1');
  assert.ok(judgeMistake('２月 以内', '2月以内'));
  assert.ok(!judgeMistake('', '2月以内'));
});

import { diffForDisplay } from '../src/core.js';

test('答え合わせの表示は本文の改行と記号のまま', () => {
  const expected = '次の【場所】により行う。\n(1) 原則（法4③一）\n① 【船舶】の所在地';
  const actual = '次の場所により行う。(1)原則(法4)1船舶の住所地';
  const segs = diffForDisplay(expected, actual);
  const body = segs.filter((s) => s.type !== 'extra').map((s) => s.text).join('');
  assert.equal(body, '次の場所により行う。\n(1) 原則（法4③一）\n① 船舶の所在地');
  assert.ok(segs.some((s) => s.type === 'plain' && s.text.includes('\n')));
  assert.ok(segs.filter((s) => s.type === 'missing').map((s) => s.text).join('').includes('在'));
  assert.ok(segs.filter((s) => s.type === 'extra').map((s) => s.text).join('').includes('住'));
  assert.ok(diffForDisplay('A\nB', 'AB').every((s) => s.type !== 'missing'));
});

import { addAnswer, trimAnswers } from '../src/core.js';

test('答案の履歴：理論ごとに新しい5件まで', () => {
  let list = [];
  for (let i = 1; i <= 7; i++) list = addAnswer(list, { itemId: 'a', date: `d${i}`, score: i, text: 't' });
  list = addAnswer(list, { itemId: 'b', date: 'x', score: 1, text: 't' });
  assert.equal(list.filter((a) => a.itemId === 'a').length, 5);
  assert.deepEqual(list.filter((a) => a.itemId === 'a').map((a) => a.date), ['d3', 'd4', 'd5', 'd6', 'd7']);
  const t = trimAnswers(list, 2);
  assert.deepEqual(t.filter((a) => a.itemId === 'a').map((a) => a.date), ['d6', 'd7']);
  assert.equal(t.filter((a) => a.itemId === 'b').length, 1);
});

import { normalizeForCompare, mistakeContext, isTrivialMistake } from '../src/core.js';

test('比較: 句読点の違いは無視する', () => {
  const r = diffChars('事業者は、国内において行つた。', '事業者は国内において行つた');
  assert.equal(r.score, 100);
});

test('比較: 条文の引用は点数に入れない（何条かが違っても、書かなくても100%）', () => {
  assert.equal(normalizeForCompare('とする（法4③一）。'), 'とする');
  assert.equal(normalizeForCompare('（法60④、令75③）'), '');
  assert.equal(normalizeForCompare('（令49①、規15の4、平成28年法附則53の2）'), '');
  assert.equal(diffChars('…とする（法4③一）。', '…とする（法5）').score, 100);
  assert.equal(diffChars('…とする（法4③一）。', '…とする').score, 100);
  // 引用でないかっこ書きはそのまま比べる
  assert.equal(normalizeForCompare('（一の事業）'), '(一の事業)');
  assert.equal(normalizeForCompare('（令和5年10月1日）'), '(令和5年10月1日)');
});

import { checkRefs } from '../src/core.js';

test('条文の引用: 書けたかを「法・令・規と何条か」までで確かめる', () => {
  const r = checkRefs('原則（法4③一）。一定の場所（令6①）。', '原則(法4)。一定の場所（令7）');
  assert.deepEqual(r, [{ ref: '（法4③一）', ok: true }, { ref: '（令6①）', ok: false }]);
  assert.deepEqual(checkRefs('A（法35の2③）', 'A（法35の2）'), [{ ref: '（法35の2③）', ok: true }]);
  assert.deepEqual(checkRefs('本文だけ', '本文だけ'), []);
});

test('比較: 条文の引用はミスノートに入らない', () => {
  const found = extractMistakes('国内取引とする（法4③一）。', '国内取引とする（法5）');
  assert.deepEqual(found, []);
});

test('答え合わせの表示: 条文の項・号と句読点はそのまま（印なし）で表示する', () => {
  const out = diffForDisplay('とする（法4③一）。', 'とする（法4）');
  assert.equal(out.map((o) => o.text).join(''), 'とする（法4③一）。');
  assert.ok(out.every((o) => o.type !== 'missing'));
});

test('ミス直し: 答えを含む文をまるごと返す', () => {
  const text = '一　前文。\n二　特定仕入れ（事業として他の者から受けた特定資産の譲渡等をいう。）を行つた事業者が、その特定仕入れを行つた場合。\n三　次の文。';
  const note = { answer: 'を行つた事業者がその特定仕入れ', before: '特定資産の譲渡等をいう)', after: 'を行つた場合', };
  const c = mistakeContext(text, note);
  assert.equal(c.full, true);
  assert.equal(c.pre, '二　特定仕入れ（事業として他の者から受けた特定資産の譲渡等をいう。）');
  assert.equal(c.post, 'を行つた場合。');
  assert.equal([...stripMarks(text)].slice(c.start, c.end).join(''), 'を行つた事業者が、その特定仕入れ');
});

test('ミス直し: 本文が見つからないときは記録した前後を返す', () => {
  const c = mistakeContext('まったく別の本文', { answer: '特定仕入れ', before: 'あ', after: 'い' });
  assert.deepEqual(c, { pre: 'あ', post: 'い', full: false });
});

test('ミスノート: 句読点や項・号だけのミスは外す', () => {
  assert.equal(isTrivialMistake({ answer: '、' }), true);
  assert.equal(isTrivialMistake({ answer: '3一', before: '国内取引とする(法4' }), true);
  assert.equal(isTrivialMistake({ answer: '課税資産の譲渡等', before: 'は、' }), false);
});

import { headingPath } from '../src/core.js';

test('ミス直し: 箇条書きの中の行には、上の見出しを付ける', () => {
  const text = '次の場所により行う。\n(1) 原則\n【資産】の所在場所\n(2) 一定の場所\n① 船舶\n(イ) 登録のある船舶\n【登録機関の所在地】（2以上の国で登録している場合には、いずれかの機関の所在地）\n④ 特許権など\n【登録機関の所在地】（2以上の国で登録している場合には、【譲渡・貸付者の住所地】）';
  const c1 = mistakeContext(text, { answer: 'いずれかの機関の所在地', before: '録している場合には', after: ')' });
  assert.deepEqual(c1.path, ['(2) 一定の場所', '① 船舶', '(イ) 登録のある船舶']);
  const c2 = mistakeContext(text, { answer: '譲渡・貸付者の住所地', before: '録している場合には', after: ')' });
  assert.deepEqual(c2.path, ['(2) 一定の場所', '④ 特許権など']);
  // 箇条書きでない本文は見出しなし
  assert.deepEqual(headingPath('事業者は、消費税を納める義務がある。', 3), []);
});

test('ミス直し: 答えが文の頭（接続詞など）なら、1つ前の文も表示する', () => {
  const text = '(3) 電気通信利用役務の提供\n【役務の提供】を【受ける者】の【住所等】\nただし、その【住所等】が【ない】ときは、国外で行われたものとする。';
  const c = mistakeContext(text, { answer: 'ただし', before: '', after: 'その住所等がない' });
  assert.equal(c.pre, '役務の提供を受ける者の住所等\n');
  assert.equal(c.post, '、その住所等がないときは、国外で行われたものとする。');
  assert.deepEqual(c.path, ['(3) 電気通信利用役務の提供']);
});

test('比較: 「、」と「・」の違いは無視する', () => {
  assert.equal(judgeMistake('公共施設等・漁港の所在地', '公共施設等、漁港の所在地'), true);
  assert.equal(judgeMistake('公共施設等・漁場の所在地', '公共施設等、漁港の所在地'), false);
});

test('ミスノート: 記号だけのミス（「。(」など）は外し、新しくも記録しない', () => {
  assert.equal(isTrivialMistake({ answer: '。(' }), true);
  assert.equal(isTrivialMistake({ answer: '(1)' }), false);
  const notes = addMistakes([], { id: 'a', no: '1-1' }, [{ answer: '。(', wrote: '(', before: '', after: '', types: ['word'] }], '2026-12-01');
  assert.equal(notes.length, 0);
});

test('比較: 行の頭の箇条書きの番号（①、(1)、(イ)）は比べない', () => {
  assert.equal(diffChars('① 船舶\n(イ) 登録のある船舶\n(1) 原則', '船舶\n登録のある船舶\n原則').score, 100);
  // 行の途中の番号はそのまま比べる
  assert.equal(normalizeForCompare('(1)と(2)の場合'), '(1)と(2)の場合');
});

test('ミス直し: 古い記録で答えの端に入った番号（⑬→13）は外して本文から探す', () => {
  const text = '⑫ 【金銭債権】\n【債権者】の譲渡に係る【事務所等の所在地】\n⑬ 【ゴルフ場利用株式等】\nゴルフ場の所在地';
  const c = mistakeContext(text, { answer: '金銭債権債権者の譲渡に係る事務所等の所在地13', before: '', after: 'ゴルフ場利用株式等' });
  assert.equal(c.full, true);
  assert.equal(c.answer, '金銭債権\n債権者の譲渡に係る事務所等の所在地');
  assert.equal(judgeMistake('金銭債権 債権者の譲渡に係る事務所等の所在地', c.answer), true);
});

import { revalidateMistakes } from '../src/core.js';

test('ミスノートの点検: 古いルールのミスを直す・外す', () => {
  const items = [{ id: 'a', text: '⑫ 【金銭債権】\n【債権者】の譲渡に係る【事務所等の所在地】\n⑬ 【ゴルフ場利用株式等】\n⑭ 上記以外の資産で所在場所が明らかでないもの\n⑤ 公共施設等運営権、漁港水面施設運営権\n【公共施設等、漁港の所在地】' }];
  const base = { itemId: 'a', no: '1-2-1', card: true, done: false, types: ['swap'] };
  const out = revalidateMistakes([
    { ...base, id: 1, answer: '金銭債権債権者の譲渡に係る事務所等の所在地13', wrote: '', before: '', after: 'ゴルフ場利用株式等' }, // 番号が入った → 直す
    { ...base, id: 2, answer: '4上', wrote: '3上', before: '', after: '記以外の資産で' }, // 番号だけの違い → 外す
    { ...base, id: 3, answer: '、漁', wrote: '・漁', before: '公共施設等', after: '港の所在地' }, // 読点と中黒 → 外す
    { ...base, id: 4, answer: '公共施設等、漁港の所在地', wrote: '公共施設等・漁場の所在地', before: '', after: '' }, // 本当のミス → 残す
  ], items);
  assert.deepEqual(out.map((n) => n.id), [1, 4]);
  assert.equal(out[0].answer, '金銭債権\n債権者の譲渡に係る事務所等の所在地');
  assert.deepEqual(revalidateMistakes(out, items), out, '2回目は変わらない');
});

test('思い出す練習: 答え合わせは句読点・中黒を無視し、おしいも分ける', () => {
  assert.equal(judgeRecall('資産の譲渡・貸付け', '資産の譲渡、貸付け'), 'ok');
  assert.equal(judgeRecall('資産の譲渡・貸付け', '資産の譲渡貸付'), 'near');
  assert.equal(judgeRecall('役務の提供', '資産'), 'ng');
  assert.equal(judgeRecall('役務の提供', ''), 'ng');
  assert.deepEqual(splitItemTitle('〔2〕役務の提供'), { label: '〔2〕', title: '役務の提供' });
  assert.deepEqual(splitItemTitle('課税の対象'), { label: '', title: '課税の対象' });
  assert.deepEqual(splitItemTitle('課税資産の譲渡等及び特定課税仕入れについての確定申告及び納付・還付〔2〕提出期限の特例'), { label: '〔2〕', title: '提出期限の特例' });
});

test('付録データ: 各〔 〕の要点を残し、空のものは外す', () => {
  const g = validateGuide({ kind: 'shohizei-guide', problems: { '1-1': { title: 'x', points: { '1-1-1': { sum: '課税の対象', rows: [['誰が', '事業者'], ['空', '']] }, '1-1-2': {} } } } });
  assert.deepEqual(g.problems['1-1'].points, { '1-1-1': { sum: '課税の対象', rows: [['誰が', '事業者']] } });
});

test('全文書き: 行の頭の番号（①・(1)・1）は書き方が違ってもミスにしない', () => {
  const ans = '(1) 適格請求書の意義\n① 適格請求書発行事業者の氏名又は名称及び登録番号\n② 行った年月日';
  for (const input of [
    '(1)適格請求書の意義\n1適格請求書発行事業者の氏名又は名称及び登録番号\n2行った年月日',
    '（1）適格請求書の意義\n①適格請求書発行事業者の氏名又は名称及び登録番号\n2. 行った年月日',
    '適格請求書の意義\n適格請求書発行事業者の氏名又は名称及び登録番号\n行った年月日',
  ]) assert.equal(normalizeForCompare(input), normalizeForCompare(ans));
  // 数字が中身のときは比べる
  assert.notEqual(normalizeForCompare('2月以内'), normalizeForCompare('月以内'));
  assert.notEqual(normalizeForCompare('1億円以下'), normalizeForCompare('億円以下'));
  assert.notEqual(normalizeForCompare('(1)と(2)の場合'), normalizeForCompare('と(2)の場合'));
});

test('数字クイズ: 「・・・・」「……」の点線はあってもなくても同じ答えにする', () => {
  assert.equal(judgeNumberAnswer('2月以内', '・・・・・・・2月以内'), 'right');
  assert.equal(judgeNumberAnswer('・・・・・・・2月以内', '2月以内'), 'right');
  assert.equal(judgeNumberAnswer('1千万円', '……1千万円'), 'right');
  assert.equal(judgeNumberAnswer('6.3%', '6.3%'), 'right');
  const f = numberFacts([{ id: 'x', no: '1', title: 't', text: '期限は【・・・・・・2月以内】とする' }]);
  assert.equal(f[0].answer, '2月以内');
});

test('全文書き: 本文の「……」は「・・・・」「....」と書いても、書かなくてもミスにしない', () => {
  const model = '① 【個人事業者】……その年の【前々年】をいう。';
  for (const w of ['①個人事業者・・・・その年の前々年をいう。', '①個人事業者....その年の前々年をいう。', '①個人事業者その年の前々年をいう。']) {
    assert.equal(diffChars(model, w).score, 100, w);
    assert.equal(judgeMistake(w, model), true, w);
  }
});

test('穴埋め: 間違えた印の穴を、ミスノートの形（答え・前後）にする', () => {
  const segs = parseBlanks('【基準期間】における【課税売上高】が【1千万円以下】である者');
  const m = blankMistakes(segs, [2]);
  assert.equal(m.length, 1);
  assert.equal(m[0].answer, normalizeForCompare('1千万円以下'));
  assert.ok(m[0].before.endsWith('が'));
  assert.ok(m[0].after.startsWith('である'));
  assert.equal(blankMistakes(segs, []).length, 0);
});

test('ミス直し: 段落をまたぐ答えは、／で区切っても区切らなくても正解', () => {
  assert.equal(judgeMistake('もの／外国の機関', 'もの\n外国の機関'), true);
  assert.equal(judgeMistake('もの 外国の機関', 'もの\n外国の機関'), true);
  assert.equal(judgeMistake('もの', 'もの\n外国の機関'), false);
});

import { canonText, isEquivalentMistake, deferredMistakes, FIX_PER_DAY } from '../src/core.js';

test('意味が同じ書き方のゆれは正解・ミスにしない', () => {
  // ミス直し：前後の文ごと比べる
  assert.ok(judgeMistake('は', 'には', '課税事業者となる場合', 'その'));
  assert.ok(judgeMistake('売上に係る対価の返還等', '売上げに係る対価の返還等'));
  assert.ok(judgeMistake('対し', '対して', '他の事業者に', '適格返還請求書'));
  // 意味が変わるものは不正解のまま
  assert.ok(!judgeMistake('若しくは', '又は'));
  assert.ok(!judgeMistake('以上', '超'));
  assert.ok(!judgeMistake('行う', '行った', '国内において', '課税資産の'));
  // 全文書き：ゆれだけのミスはミスノートに入れない
  const ms = extractMistakes('【売上げ】に係る対価の返還等をした場合には、その金額を控除する。', '売上に係る対価の返還等をした場合は、その金額を控除する。');
  assert.equal(ms.length, 0);
  const real = extractMistakes('国内において行った課税資産の譲渡等', '国内において行う課税資産の譲渡等');
  assert.equal(real.length, 1);
  assert.equal(canonText('場合には及び'), '場合は及び');
  assert.ok(isEquivalentMistake({ before: '事業者は', answer: '売上げに', wrote: '売上に', after: '係る' }));
  assert.ok(!isEquivalentMistake({ before: 'その', answer: '届出書', wrote: '', after: 'を提出' }));
});

test('ミス直しは1日20問まで。今日解いた分も数え、残りは次の日に回す', () => {
  const notes = Array.from({ length: 30 }, (_, i) => ({ id: 'm' + i, card: true, done: false, next: '2026-12-10', count: i === 29 ? 5 : 1 }));
  const d = dueMistakes(notes, '2026-12-10');
  assert.equal(d.length, FIX_PER_DAY);
  assert.equal(d[0].id, 'm29', '何度もまちがえた語句が先');
  assert.equal(deferredMistakes(notes, '2026-12-10'), 10);
  const after = notes.map((n, i) => (i < 5 ? { ...applyMistakeResult(n, true, '2026-12-10') } : n));
  assert.equal(dueMistakes(after, '2026-12-10').length, 15, '今日解いた5問を数える');
  assert.equal(dueMistakes(notes, '2026-12-10', 30).length, 30);
});

test('出だしクイズ：見出し行を飛ばし、かっこの中の「。」で切らずに最初の1文と「、」までを取る', async () => {
  const { openingOf, judgeOpeningInput, pickOpenings, applyOpeningResult } = await import('../src/core.js');
  const op = openingOf('(1) 課税の対象（法4①）\n【国内において事業者】が行った【資産の譲渡等】（【特定資産の譲渡等】を【除く】。）には、【消費税】を【課する】。\n① 次');
  assert.deepEqual(op.lead, ['(1) 課税の対象（法4①）']);
  assert.equal(op.sentence.replace(/[【】]/g, ''), '国内において事業者が行った資産の譲渡等（特定資産の譲渡等を除く。）には、消費税を課する。');
  assert.equal(op.head.replace(/[【】]/g, ''), '国内において事業者が行った資産の譲渡等（特定資産の譲渡等を除く。）には、');
  const op2 = openingOf('【適格請求書発行事業者】は、国内において行った場合には、交付しなければならない。');
  assert.equal(judgeOpeningInput(op2, '適格請求書発行事業者は、').v, 'ok');
  assert.equal(judgeOpeningInput(op2, '課税事業者は').v, 'ng');
  assert.equal(judgeOpeningInput(op2, '').v, 'ng');

  const items = [{ id: 'a', no: '1-1-1', text: '甲は、乙する。' }, { id: 'b', no: '1-1-2', text: '丙は、丁する。' }, { id: 'c', no: '1-1-3', text: '戊は、己する。' }];
  const states = { a: { history: [{ date: '2026-12-01' }] }, b: { history: [{ date: '2026-12-01' }] } };
  const openings = {};
  assert.deepEqual(pickOpenings(items, states, openings, '2026-12-12').map((i) => i.id), ['a', 'b']);
  applyOpeningResult(openings, 'a', true, '2026-12-12');
  applyOpeningResult(openings, 'b', false, '2026-12-12');
  assert.deepEqual(pickOpenings(items, states, openings, '2026-12-12').map((i) => i.id), ['b']);
  assert.deepEqual(pickOpenings(items, states, openings, '2026-12-13').map((i) => i.id), ['b', 'a']);
  assert.deepEqual(openings.b, { ok: 0, ng: 1, last: '2026-12-12', result: 'ng' });
});
