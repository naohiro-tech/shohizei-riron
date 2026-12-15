import {
  blanksFor,
  stripMarks,
  diffChars,
  checkRefs,
  normalizeForCompare,
  diffForDisplay,
  addAnswer,
  trimAnswers,
  gradeFromScore,
  GRADES,
  schedule,
  todayQueue,
  compareNo,
  localToday,
  validateBackup,
  parseBulk,
  mergeItems,
  themesIn,
  applyFilter,
  groupByProblem,
  themeLabel,
  validateGuide,
  recentCount,
  totalCount,
  problemStatus,
  problemOf,
  problemTitle,
  numberFacts,
  makeNumberQuiz,
  judgeNumberAnswer,
  timeOfDay,
  makeDailyPlan,
  planProgress,
  rangeLabel,
  countJa,
  MISTAKE_TYPES,
  extractMistakes,
  addMistakes,
  blankMistakes,
  dueMistakes,
  deferredMistakes,
  FIX_PER_DAY,
  isEquivalentMistake,
  judgeMistake,
  mistakeContext,
  isTrivialMistake,
  revalidateMistakes,
  applyMistakeResult,
  mistakeStats,
  validateSchedule,
  seedFromSchedule,
  learnedThisWeek,
  seededRandom,
  outlineOf,
  initialsHint,
  judgeRecall,
  splitItemTitle,
  streakDays,
  expOf,
  levelOf,
  openingOf,
  judgeOpeningInput,
  pickOpenings,
  applyOpeningResult,
  OPENING_PER_ROUND,
} from './core.js';
import { CHARACTERS, SKINS } from './characters.js';
import { load, save } from './storage.js';
import { SAMPLES } from './samples.js';

// 中身がサンプルのまま残っている理論か
const isUntouchedSample = (it) => SAMPLES.some((s) => s.id === it.id && s.text === it.text);

let data = load();
if (!data.quizScores) data.quizScores = {};
if (!data.stats) data.stats = { quizCorrect: 0 };
if (!Array.isArray(data.mistakes)) data.mistakes = [];
// ミスノートを今の判定のルールで点検し直す（古いルールで記録した、おかしなミスを直す・外す）
{
  const before = JSON.stringify(data.mistakes);
  data.mistakes = revalidateMistakes(data.mistakes.filter((n) => !isTrivialMistake(n) && !isEquivalentMistake(n)), data.items);
  if (JSON.stringify(data.mistakes) !== before) save(data);
}
if (!Array.isArray(data.answers)) data.answers = [];
if (!data.openings || typeof data.openings !== 'object') data.openings = {};
const view = document.getElementById('view');

// ---------- 小さな道具 ----------

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const findItem = (id) => data.items.find((it) => it.id === id);

function persist() {
  if (save(data)) return;
  // 容量が足りないときは、古い答案から減らしてもう一度保存する
  for (const keep of [3, 1, 0]) {
    if (!data.answers?.length) break;
    data.answers = trimAnswers(data.answers, keep);
    if (save(data)) {
      toast(keep ? `保存の容量が足りないため、答案の履歴を理論ごとに${keep}件までに減らしました` : '保存の容量が足りないため、答案の履歴を消しました');
      return;
    }
  }
  toast('この端末では保存できませんでした。バックアップを書き出してください。');
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (el.hidden = true), 2600);
}

function fmtDue(due, today) {
  if (!due) return '未学習';
  if (due < today) return '期限切れ';
  if (due === today) return '今日';
  const [, m, d] = due.split('-').map(Number);
  return `${m}/${d}`;
}

function lastMark(id) {
  const st = data.states[id];
  if (!st || st.lastGrade == null) return '—';
  return GRADES[st.lastGrade].mark;
}

function go(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

// ---------- 絞り込み（範囲・ランク） ----------

const FILTER_KEY = 'shohizei-riron-filter';
let filter = (() => {
  try {
    const f = JSON.parse(localStorage.getItem(FILTER_KEY));
    if (f && typeof f === 'object') {
      return { theme: String(f.theme ?? 'all'), rank: String(f.rank ?? 'all'), sort: String(f.sort ?? 'no') };
    }
  } catch {
    // 読めなければ絞り込みなし
  }
  return { theme: 'all', rank: 'all', sort: 'no' };
})();

function saveFilter() {
  try {
    localStorage.setItem(FILTER_KEY, JSON.stringify(filter));
  } catch {
    // 保存できなくても画面はそのまま使える
  }
}

/** 範囲とランクの選択欄。変えたら rerender を呼ぶ */
function filterBar(rerender) {
  const themes = themesIn(data.items);
  if (filter.theme !== 'all' && !themes.includes(filter.theme)) filter.theme = 'all';
  const chip = (group, value, label) =>
    `<button type="button" class="chip" data-group="${group}" data-value="${esc(value)}" aria-pressed="${filter[group] === value}">${esc(label)}</button>`;
  const html = `
    <div class="filters">
      <div class="filter-row" role="group" aria-label="範囲">
        <span class="filter-label">範囲</span>
        ${chip('theme', 'all', 'すべて')}
        ${themes.map((t) => chip('theme', t, themeLabel(t))).join('')}
      </div>
      <div class="filter-row" role="group" aria-label="ランク">
        <span class="filter-label">ランク</span>
        ${chip('rank', 'all', 'すべて')}${chip('rank', 'A', 'A')}${chip('rank', 'B', 'B')}${chip('rank', 'C', 'C')}
      </div>
      ${
        data.guide
          ? `<div class="filter-row" role="group" aria-label="並び順">
        <span class="filter-label">並び順</span>
        ${chip('sort', 'no', '番号順')}${chip('sort', 'freq', 'よく出る順')}
      </div>`
          : ''
      }
    </div>`;
  const bind = () =>
    view.querySelectorAll('.chip').forEach((b) =>
      b.addEventListener('click', () => {
        filter[b.dataset.group] = b.dataset.value;
        saveFilter();
        rerender();
      }),
    );
  return { html, bind };
}

/** まとまりの中では、問題名を省いた「〔1〕…」の部分だけを見せる */
function shortTitle(it, groupTitle) {
  const t = String(it.title ?? '');
  return groupTitle && t.startsWith(groupTitle) && t.length > groupTitle.length ? t.slice(groupTitle.length) : t;
}



// ---------- 見た目（着せ替え）とキャラクターの設定（この端末だけ） ----------

const PREF_KEY = 'shohizei-riron-prefs';
const prefs = (() => {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY));
    if (p && typeof p === 'object') {
      const n = Number(p.newPerDay);
      return {
        skin: String(p.skin ?? 'shittori'),
        chara: String(p.chara ?? 'senpai'),
        quizMode: p.quizMode === 'choice' ? 'choice' : 'write',
        newPerDay: Number.isInteger(n) && n >= 0 && n <= 20 ? n : 3,
      };
    }
  } catch {
    // 読めなければ初期設定
  }
  return { skin: 'shittori', chara: 'senpai', quizMode: 'write', newPerDay: 3 };
})();

function savePrefs() {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {
    // 保存できなくても今回は反映される
  }
}

function applySkin() {
  if (prefs.skin === 'shittori' || !SKINS.some((x) => x.id === prefs.skin)) delete document.documentElement.dataset.skin;
  else document.documentElement.dataset.skin = prefs.skin;
}
applySkin();

const chara = () => CHARACTERS[prefs.chara] ?? null;

/** キャラクターがひとこと話す。キャラクターなしの設定なら何も出さない */
function mascot(expr, kind, ctx = {}) {
  const ch = chara();
  if (!ch) return '';
  const text = ch.say[kind](ctx);
  return `<div class="mascot m-${expr}" data-chara="${esc(prefs.chara)}">
    <div class="m-face">${ch.draw(expr)}</div>
    <div class="m-bubble"><b class="m-name">${esc(ch.name)}</b>${esc(text)}</div>
  </div>`;
}

/** セリフを直接渡して話させる */
function mascotSay(expr, text) {
  const ch = chara();
  if (!ch) return '';
  return `<div class="mascot m-${expr}" data-chara="${esc(prefs.chara)}">
    <div class="m-face">${ch.draw(expr)}</div>
    <div class="m-bubble"><b class="m-name">${esc(ch.name)}</b>${esc(text)}</div>
  </div>`;
}

// ---------- 今日の範囲 ----------

/** 新しく覚える候補（絞り込みと並び順に合わせた未学習の理論） */
function orderedFresh(today) {
  const { fresh } = todayQueue(data.items, data.states, today);
  // 最初から入っている条文サンプルは今日の範囲に入れない
  const own = fresh.filter((it) => !isUntouchedSample(it));
  return sortGroups(groupByProblem(applyFilter(own, filter))).flatMap((g) => g.items);
}

// 今日の範囲に入れる復習の数（期限が古いものから）。残りは翌日以降に回る
const REVIEW_PER_DAY = 5;
const PLAN_VERSION = 2;

/** 復習の数を絞る（今日もう学習したものは残す） */
function capDue(due, today) {
  const doneToday = (it) => data.states[it.id]?.history?.some((h) => h.date === today);
  const done = due.filter(doneToday);
  const rest = due.filter((it) => !doneToday(it)).slice(0, Math.max(0, REVIEW_PER_DAY - done.length));
  return [...done, ...rest];
}

/** 今日の範囲を用意する（日付が変わったら作り直す） */
function ensurePlan(today) {
  if (!data.plan || data.plan.date !== today || data.plan.v !== PLAN_VERSION) {
    const due = capDue(todayQueue(data.items, data.states, today).due, today);
    const sched = data.schedule?.days?.[today];
    if (sched) {
      // 学習スケジュールのとおり：覚える理論はその日の予定、日曜は今週覚えた理論の全文書き
      const byNo = new Map(data.items.map((it) => [it.no, it]));
      const learn = sched.learn.map((no) => byNo.get(no)).filter(Boolean);
      const weekly = sched.weekly ? learnedThisWeek(data.items, data.states, today) : [];
      const weeklyIds = weekly.map((it) => it.id);
      // 前の日の予定で、まだ覚えていない理論（遅れ）も入れる
      const late = Object.entries(data.schedule.days)
        .filter(([d]) => d < today)
        .flatMap(([, v]) => v.learn)
        .map((no) => byNo.get(no))
        .filter((it) => it && !data.states[it.id]?.history?.length);
      const lateIds = late.map((it) => it.id);
      data.plan = {
        date: today,
        v: PLAN_VERSION,
        fromSchedule: true,
        weeklyIds,
        lateIds,
        dueIds: [...weeklyIds, ...due.map((it) => it.id).filter((id) => !weeklyIds.includes(id))],
        newIds: [...new Set([...lateIds, ...learn.map((it) => it.id)])].filter((id) => !weeklyIds.includes(id)),
      };
    } else {
      data.plan = { ...makeDailyPlan(today, due, orderedFresh(today), prefs.newPerDay), v: PLAN_VERSION };
    }
    persist();
  }
  return data.plan;
}

/** 新しく覚える分だけ選び直す（今日もう学習したものは残す） */
function refillPlan(today) {
  const plan = ensurePlan(today);
  if (plan.fromSchedule) return;
  const keep = plan.newIds.filter((id) => data.states[id]?.history?.some((h) => h.date === today));
  const add = orderedFresh(today).filter((it) => !keep.includes(it.id)).slice(0, Math.max(0, prefs.newPerDay - keep.length));
  plan.newIds = [...keep, ...add.map((it) => it.id)];
  persist();
}

function levelInfo() {
  return levelOf(expOf(data.states, data.stats?.quizCorrect ?? 0));
}

// ---------- 付録データ（出題分析・関連）を使う道具 ----------

const latestExam = () => data.guide?.latestExam || 0;
const metaOf = (key) => data.guide?.problems?.[key];
const itemsOfProblem = (key) => data.items.filter((it) => problemOf(it.no) === key).sort(compareNo);

function problemName(key) {
  const m = metaOf(key);
  if (m?.title) return m.title;
  const first = itemsOfProblem(key)[0];
  return first ? problemTitle(first.title) : '';
}

/** 直近10回の出題回数のバッジ */
function freqBadge(key) {
  const m = metaOf(key);
  if (!m) return '';
  const n = recentCount(m, latestExam());
  if (n === 0 && totalCount(m) === 0) return m.isNew ? '<span class="freq new">新しい規定</span>' : '<span class="freq">出題なし</span>';
  return `<span class="freq ${n >= 5 ? 'hot' : n >= 2 ? 'warm' : ''}" title="直近10回の出題回数（通算 ${totalCount(m)} 回）">直近${n}回</span>`;
}

const STATUS_LABEL = { none: '未学習', doing: '学習中', weak: '要復習', good: '定着' };

function statusOf(key) {
  return problemStatus(itemsOfProblem(key), data.states);
}

/** 並び順が「よく出る順」なら、問題のまとまりを出題回数の多い順にする */
function sortGroups(groups) {
  if (filter.sort !== 'freq' || !data.guide) return groups;
  const score = (key) => recentCount(metaOf(key), latestExam()) * 100 + totalCount(metaOf(key));
  return [...groups].sort((a, b) => score(b.key) - score(a.key));
}

/** 関連する問題の一覧（横断学習用） */
function relatedHtml(key, { compact = false } = {}) {
  const m = metaOf(key);
  if (!m || m.related.length === 0) return '';
  return `
    <section class="related">
      <h3>関連する理論${compact ? '' : '（横断して覚える）'}</h3>
      <ul>
        ${m.related
          .map(
            (r) => `<li>
          <a class="pchip st-${statusOf(r.to)}" href="#prob-${encodeURIComponent(r.to)}"><span class="no">${esc(r.to)}</span>${esc(problemName(r.to))}</a>
          ${r.why ? `<span class="why">${esc(r.why)}</span>` : ''}
        </li>`,
          )
          .join('')}
      </ul>
    </section>`;
}

const isFiltered = () => filter.theme !== 'all' || filter.rank !== 'all';

// 開いている問題のまとまり（画面を描き直しても開いたままにする）
const openGroups = new Set();

// ---------- 画面: 今日 ----------

function renderToday() {
  const today = localToday();
  const all = todayQueue(data.items, data.states, today);
  const due = applyFilter(all.due, filter);
  const fresh = applyFilter(all.fresh, filter);
  const row = (it, groupTitle = '') => `
    <li class="card-row">
      <div class="row-main">
        <span class="no">${esc(it.no)}</span>
        <span class="title">${esc(shortTitle(it, groupTitle))}</span>
        <span class="rank rank-${esc(it.rank)}">${esc(it.rank)}</span>
      </div>
      <div class="row-actions">
        <a class="btn" href="#blank-${encodeURIComponent(it.id)}">穴埋め</a>
        <a class="btn btn-primary" href="#write-${encodeURIComponent(it.id)}">全文書き</a>
      </div>
    </li>`;

  const studiedToday = Object.values(data.states).filter((s) => s.history?.some((h) => h.date === today)).length;
  const bar = filterBar(renderToday);
  const groups = sortGroups(groupByProblem(fresh));
  const hiddenNote = (shown, total) =>
    isFiltered() && shown < total ? `<p class="hint">絞り込みで ${total - shown} 件を隠しています。</p>` : '';

  const lv = levelInfo();
  const streak = streakDays(data.states, today);
  const nextGroup = sortGroups(groupByProblem(all.fresh))[0];
  const nextLabel = nextGroup ? `${nextGroup.key} ${nextGroup.title}` : '苦手な理論の見直し';
  const plan = ensurePlan(today);
  const pr = planProgress(plan, data.states, today);
  const planDue = plan.dueIds.map(findItem).filter(Boolean);
  const planNew = plan.newIds.map(findItem).filter(Boolean);
  const weeklySet = new Set(plan.weeklyIds ?? []);
  const nWeekly = planDue.filter((it) => weeklySet.has(it.id)).length;
  const nReview = planDue.length - nWeekly;
  const sched = plan.fromSchedule ? data.schedule?.days?.[today] : null;
  const lateSet = new Set(plan.lateIds ?? []);
  const planLate = planNew.filter((it) => lateSet.has(it.id));
  const planFresh = planNew.filter((it) => !lateSet.has(it.id));
  const nFix = dueMistakes(data.mistakes, today).length;
  const planText = [
    nFix ? `ミス直し${countJa(nFix)}` : '',
    nWeekly ? `今週覚えた理論の全文書き${countJa(nWeekly)}` : '',
    nReview ? `復習${countJa(nReview)}` : '',
    planLate.length ? `遅れている${rangeLabel(planLate)}` : '',
    planFresh.length ? `新しく${rangeLabel(planFresh)}` : '',
  ]
    .filter(Boolean)
    .join('と、');
  const ch = chara();
  const tod = timeOfDay(new Date().getHours());
  const ctx = { plan: planText, done: pr.done, left: pr.left, streak: Math.max(streak, 1), level: lv.level, toNext: lv.toNext, next: nextLabel };
  let greet = '';
  if (ch) {
    const hello = ch.say.greet[tod];
    if (pr.total === 0) greet = mascotSay(studiedToday ? 'party' : 'happy', `${hello} ${studiedToday ? ch.say.finished[tod](ctx) : ch.say.fresh(ctx)}`);
    else if (pr.left === 0) greet = mascotSay('party', `${hello} ${ch.say.finished[tod](ctx)}`);
    else if (pr.done > 0) greet = mascotSay('happy', `${hello} ${ch.say.progress(ctx)}`);
    else greet = mascotSay('normal', `${hello} ${ch.say.plan(ctx)}`);
  }
  const planRow = (it, label) => {
    const done = pr.doneIds.has(it.id);
    // 復習は穴埋めが基本。全文書きは新しく覚える理論と日曜のまとめで
    const review = label === '復習';
    return `<li class="plan-row ${done ? 'done' : ''}">
      <span class="check" aria-label="${done ? '済み' : 'まだ'}">${done ? '✓' : ''}</span>
      <div class="row-main"><span class="tag">${label}</span><span class="no">${esc(it.no)}</span><span class="title">${esc(it.title)}</span></div>
      <div class="row-actions">
        <a class="btn ${review ? 'btn-primary' : ''}" href="#blank-${encodeURIComponent(it.id)}">穴埋め</a>
        <a class="btn ${review ? '' : 'btn-primary'}" href="#write-${encodeURIComponent(it.id)}">全文書き</a>
      </div>
    </li>`;
  };
  const planCard = pr.total
    ? `<section class="plan-card">
      <div class="plan-head">
        <h2>今日の範囲</h2>
        <span class="plan-count">${pr.done} / ${pr.total}</span>
      </div>
      <div class="plan-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${pr.total}" aria-valuenow="${pr.done}"><span style="width:${Math.round((pr.done / pr.total) * 100)}%"></span></div>
      <ul class="plan-list">
        ${planDue.map((it) => planRow(it, weeklySet.has(it.id) ? '全文書き' : '復習')).join('')}
        ${planNew.map((it) => planRow(it, lateSet.has(it.id) ? '遅れ' : '覚える')).join('')}
      </ul>
      ${
        sched && (sched.lecture || sched.practice || sched.test)
          ? `<dl class="plan-notes">
          ${sched.lecture ? `<dt>講義</dt><dd>${esc(sched.lecture)}</dd>` : ''}
          ${sched.practice ? `<dt>理論の演習</dt><dd>${esc(sched.practice)}</dd>` : ''}
          ${sched.test ? `<dt>テスト</dt><dd>${esc(sched.test)}</dd>` : ''}
        </dl>`
          : ''
      }
      <p class="hint">復習は穴埋めで十分です（1つ5分ほど）。全文書きは、新しく覚える理論と日曜のまとめのときに。復習は1日${REVIEW_PER_DAY}つまでにして、残りは明日以降に回します。</p>
      <div class="plan-actions">
        ${
          plan.fromSchedule
            ? '<span class="hint">学習記録シートの日別スケジュールのとおりです。</span>'
            : `<button class="btn" id="plan-refill" type="button">新しく覚える理論を選び直す</button>
        <span class="hint">1日に新しく覚える数：${prefs.newPerDay}つ（データ画面で変更）。絞り込みと並び順に合わせて選びます。</span>`
        }
      </div>
    </section>`
    : '';
  const fixDue = dueMistakes(data.mistakes, today);
  const fixCard = fixDue.length
    ? `<a class="fix-card" href="#fix">
        <b>ミス直し ${countJa(fixDue.length)}</b>
        <span>前に全文書きで書けなかった語句だけを解き直します（約${Math.max(1, Math.ceil(fixDue.length / 4))}分）</span>
      </a>`
    : '';
  view.innerHTML = `
    ${greet}
    ${fixCard}
    ${planCard}
    <section class="summary">
      <div><b class="big">${all.due.length}</b><span>今日の復習</span></div>
      <div><b class="big">${all.fresh.length}</b><span>未学習</span></div>
      <div><b class="big">${studiedToday}</b><span>今日やった理論</span></div>
    </section>
    ${bar.html}
    <h2>今日の復習</h2>
    ${due.length ? `<ul class="list">${due.map(row).join('')}</ul>` : `<p class="empty">今日の復習はありません。</p>`}
    ${hiddenNote(due.length, all.due.length)}
    <h2>まだ学習していない理論</h2>
    ${
      groups.length
        ? `<div class="groups">${groups
            .map(
              (g) => `<details class="group" data-key="${esc(g.key)}" ${openGroups.has(g.key) ? 'open' : ''}>
                <summary><span class="no">${esc(g.key)}</span><span class="group-title">${esc(g.title)}</span>${freqBadge(g.key)}<span class="count">${g.items.length}件</span></summary>
                <a class="link prob-link" href="#prob-${encodeURIComponent(g.key)}">問題ページ（関連・覚え方）›</a>
                <ul class="list">${g.items.map((it) => row(it, g.title)).join('')}</ul>
              </details>`,
            )
            .join('')}</div>`
        : `<p class="empty">${all.fresh.length ? 'この条件に合う未学習の理論はありません。' : 'すべての理論を一度は学習済みです。'}</p>`
    }
    ${hiddenNote(fresh.length, all.fresh.length)}
  `;
  bar.bind();
  document.getElementById('plan-refill')?.addEventListener('click', () => {
    refillPlan(today);
    toast('新しく覚える理論を選び直しました');
    renderToday();
  });
  view.querySelectorAll('details.group').forEach((d) =>
    d.addEventListener('toggle', () => (d.open ? openGroups.add(d.dataset.key) : openGroups.delete(d.dataset.key))),
  );
}

// ---------- 画面: 一覧 ----------

function renderList() {
  const today = localToday();
  const items = applyFilter(data.items, filter);
  const groups = sortGroups(groupByProblem(items));
  const bar = filterBar(renderList);
  view.innerHTML = `
    <div class="head-row">
      <h2>理論一覧（${items.length}${isFiltered() ? ` / ${data.items.length}` : ''}）</h2>
      <div class="form-actions">
        <a class="btn" href="#bulk">まとめて登録</a>
        <a class="btn btn-primary" href="#new">理論を追加</a>
      </div>
    </div>
    ${data.items.length ? bar.html : ''}
    ${
      items.length
        ? `<div class="table-wrap"><table>
      <thead><tr><th>番号</th><th>タイトル</th><th>ランク</th><th>前回</th><th>次回</th></tr></thead>
      ${groups
        .map(
          (g) => `<tbody>
          <tr class="group-row"><th colspan="5" scope="rowgroup"><a href="#prob-${encodeURIComponent(g.key)}"><span class="no">${esc(g.key)}</span> ${esc(g.title)}</a> ${freqBadge(g.key)}</th></tr>
          ${g.items
            .map(
              (it) => `<tr>
              <td class="no">${esc(it.no)}</td>
              <td><a href="#blank-${encodeURIComponent(it.id)}">${esc(shortTitle(it, g.title))}</a>
                <a class="link edit-link" href="#edit-${encodeURIComponent(it.id)}">編集</a></td>
              <td><span class="rank rank-${esc(it.rank)}">${esc(it.rank)}</span></td>
              <td class="mark">${lastMark(it.id)}</td>
              <td class="due">${fmtDue(data.states[it.id]?.due, today)}</td>
            </tr>`,
            )
            .join('')}
        </tbody>`,
        )
        .join('')}
      </table></div>`
        : data.items.length
          ? `<p class="empty">この条件に合う理論はありません。</p>`
          : `<p class="empty">まだ理論がありません。「理論を追加」から登録してください。</p>`
    }
  `;
  bar.bind();
}

// ---------- 画面: 追加・編集 ----------

function renderEdit(id) {
  const it = id ? findItem(id) : null;
  if (id && !it) return go('#list');
  view.innerHTML = `
    <h2>${it ? '理論を編集' : '理論を追加'}</h2>
    <form id="edit-form" class="form">
      <div class="form-row">
        <label for="f-no">理論番号<input id="f-no" name="no" value="${esc(it?.no)}" placeholder="例: 7-15" required></label>
        <label for="f-rank">ランク
          <select id="f-rank" name="rank">
            ${['A', 'B', 'C'].map((r) => `<option ${it?.rank === r ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
        </label>
      </div>
      <label for="f-title">タイトル<input id="f-title" name="title" value="${esc(it?.title)}" placeholder="例: 仕入税額控除" required></label>
      <label for="f-text">本文
        <textarea id="f-text" name="text" rows="10" required placeholder="キーワードは【 】で囲むと穴埋めの穴になります。">${esc(it?.text)}</textarea>
      </label>
      <p class="hint">キーワードを【 】で囲むと、穴埋めモードでその部分が隠れます。囲まない場合は、読点で区切った語句から自動で穴を作ります。</p>
      <div class="form-actions">
        <button class="btn btn-primary" type="submit">保存</button>
        <a class="btn" href="${it ? '#list' : '#today'}">キャンセル</a>
        ${it ? '<button class="btn btn-danger" type="button" id="del">削除</button>' : ''}
      </div>
      <p class="hint" id="del-confirm" hidden>もう一度「削除」を押すと、この理論と学習記録を削除します。</p>
    </form>
  `;
  const form = document.getElementById('edit-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const entry = {
      no: f.get('no').trim(),
      title: f.get('title').trim(),
      rank: f.get('rank'),
      text: f.get('text').trim(),
    };
    if (it) Object.assign(it, entry);
    else data.items.push({ id: `t-${Date.now().toString(36)}`, ...entry });
    persist();
    toast('保存しました');
    go('#list');
  });
  const del = document.getElementById('del');
  if (del) {
    let armed = false;
    del.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        document.getElementById('del-confirm').hidden = false;
        return;
      }
      data.items = data.items.filter((x) => x.id !== it.id);
      delete data.states[it.id];
      persist();
      toast('削除しました');
      go('#list');
    });
  }
}

// ---------- 画面: まとめて登録 ----------

const TRANSCRIBE_PROMPT = `添付した画像は、私が持っている消費税法の理論テキストです。自分の勉強用に、次の形式で文字起こししてください。

# 理論番号 タイトル [ランク]
本文

- 理論ごとに「#」の見出し行を付ける（例: # 7-15 仕入税額控除 [A]）
- ランクがテキストに書かれていなければ [ランク] は省略する
- 本文は一字一句そのまま書き写し、要約や言い換えはしない
- 太字や重要語句は【 】で囲む
- 読み取れない文字は〓にする`;

function renderBulk() {
  view.innerHTML = `
    <h2>まとめて登録</h2>
    <p>理論を次の形式で貼り付けると、一度に登録できます。見出し行は「#」で始め、番号・タイトル・ランクの順に書きます（ランクは省略すると B）。</p>
    <pre class="example"># 7-15 仕入税額控除 [A]
【事業者】が、国内において行う課税仕入れ……

# 7-3 調整対象固定資産 [B]
……</pre>
    <details class="howto">
      <summary>テキストの写真から作る方法</summary>
      <ol>
        <li>理論テキストのページをスマホで撮影する</li>
        <li>Claude のチャットに写真を添付し、下の依頼文を貼り付けて送る</li>
        <li>返ってきた文を、下の入力欄に貼り付ける</li>
      </ol>
      <p class="hint">読み取りの誤りがあることがあるので、登録前に本文とテキストを見比べてください。</p>
      <pre class="example" id="prompt-text">${esc(TRANSCRIBE_PROMPT)}</pre>
      <button class="btn" id="copy-prompt" type="button">依頼文をコピー</button>
    </details>

    <label for="bulk-text">貼り付ける理論
      <textarea id="bulk-text" rows="14" placeholder="# 7-15 仕入税額控除 [A]&#10;本文……"></textarea>
    </label>
    <fieldset class="choice">
      <legend>同じ番号の理論がすでにあるとき</legend>
      <label><input type="radio" name="mode" value="overwrite" checked> 新しい本文で置き換える（学習記録は残す）</label>
      <label><input type="radio" name="mode" value="skip"> 追加しない</label>
    </fieldset>
    <div id="bulk-preview" class="hint" aria-live="polite">貼り付けると、ここに読み取った件数が出ます。</div>
    <div class="form-actions">
      <button class="btn btn-primary" id="bulk-save" disabled>登録する</button>
      <a class="btn" href="#list">キャンセル</a>
    </div>
  `;

  const ta = document.getElementById('bulk-text');
  const preview = document.getElementById('bulk-preview');
  const saveBtn = document.getElementById('bulk-save');
  let parsed = { items: [], errors: [] };

  const refresh = () => {
    parsed = parseBulk(ta.value);
    const nos = new Set(data.items.map((it) => it.no).filter(Boolean));
    const dup = parsed.items.filter((it) => it.no && nos.has(it.no)).length;
    if (!ta.value.trim()) {
      preview.innerHTML = '貼り付けると、ここに読み取った件数が出ます。';
    } else {
      preview.innerHTML = `
        <p><b>${parsed.items.length} 件</b>の理論を読み取りました${dup ? `（うち ${dup} 件は登録済みの番号）` : ''}。</p>
        ${parsed.items.length ? `<ul class="mini">${parsed.items.map((it) => `<li><span class="no">${esc(it.no || '番号なし')}</span> ${esc(it.title)} <span class="rank rank-${it.rank}">${it.rank}</span> <span class="hint">${[...stripMarks(it.text)].length}字</span></li>`).join('')}</ul>` : ''}
        ${parsed.errors.length ? `<ul class="errors">${parsed.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}`;
    }
    saveBtn.disabled = parsed.items.length === 0;
  };
  ta.addEventListener('input', refresh);

  saveBtn.addEventListener('click', () => {
    const mode = document.querySelector('input[name="mode"]:checked').value;
    const r = mergeItems(data.items, parsed.items, mode);
    data.items = r.items;
    persist();
    const parts = [`${r.added} 件追加`];
    if (r.updated) parts.push(`${r.updated} 件置き換え`);
    if (r.skipped) parts.push(`${r.skipped} 件スキップ`);
    toast(parts.join('・') + 'しました');
    go('#list');
  });

  document.getElementById('copy-prompt').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(TRANSCRIBE_PROMPT);
      toast('依頼文をコピーしました');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('prompt-text'));
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      toast('選択した依頼文をコピーしてください');
    }
  });
}

// ---------- 評価ボタン ----------

function gradeButtons(suggested = null) {
  return `<div class="grades" role="group" aria-label="自己評価">
    ${GRADES.map(
      (g) => `<button class="grade ${suggested === g.value ? 'suggested' : ''}" data-grade="${g.value}">
        <b>${g.mark}</b><span>${g.label}</span></button>`,
    ).join('')}
  </div>`;
}

function bindGrades(it, mode, score = null, beforeSave = null) {
  view.querySelectorAll('.grade').forEach((btn) =>
    btn.addEventListener('click', () => {
      const grade = Number(btn.dataset.grade);
      const today = localToday();
      const extra = beforeSave ? beforeSave(today) : null;
      data.states[it.id] = schedule(data.states[it.id], grade, today, mode, extra?.score ?? score);
      persist();
      const due = data.states[it.id].due;
      const msg = due === today ? 'もう一度、今日のうちに復習します' : `次の復習は ${fmtDue(due, today)} です`;
      toast(extra?.note ? `${extra.note}。${msg}` : msg);
      go('#today');
    }),
  );
}

// ---------- 画面: 穴埋め ----------

function renderBlank(id) {
  const it = findItem(id);
  if (!it) return go('#today');
  const seed = (data.states[id]?.history?.length ?? 0) + 1;
  const segs = blanksFor(it.text, seed);
  let n = 0;
  const body = segs
    .map((s) =>
      s.blank
        ? `<button class="hole" data-i="${n++}" aria-label="穴 ${n}。1回押すと答え、もう1回で「間違えた」、さらにもう1回で取り消し">${esc(s.text)}</button>`
        : esc(s.text),
    )
    .join('');
  view.innerHTML = `
    <div class="study-head">
      <span class="no">${esc(it.no)}</span>
      <h2>${esc(it.title)}</h2>
      <a class="link" href="#write-${encodeURIComponent(it.id)}">全文書きに切り替え</a>
    </div>
    <p class="crumb"><a class="link" href="#prob-${encodeURIComponent(problemOf(it.no))}">問題 ${esc(problemOf(it.no))} のページ（関連・覚え方）›</a> ${freqBadge(problemOf(it.no))}</p>
    <p class="hint">頭の中で答えてから穴を押すと、答えが見えます。押すたびに「<b>答えを見る → 間違えた（赤） → 取り消し → 隠す</b>」をくり返します。赤で止めた穴が「間違えた」になり、評価を押したときにミスノートに入ります（ミス直しで解き直せます）。押し間違えたら、赤からもう1回押せば取り消せます。「全部隠す」で隠しても赤の印は残ります。</p>
    ${recallBox({
      title: '思い出すヒント',
      lead: '詰まったら、ヒントを1つずつ開いてください。見て確認するのも練習のうちです。',
      open: false,
      steps: itemHintSteps(it),
    })}
    <p class="hint"><a class="link" href="#recall-${encodeURIComponent(problemOf(it.no))}">問題 ${esc(problemOf(it.no))} の見出しテスト（思い出す練習）›</a></p>
    <div class="theory">${body}</div>
    <div class="study-tools">
      <button class="btn" id="reveal">すべて表示</button>
      <button class="btn" id="hide-all">すべて隠す</button>
      <button class="btn" id="clear-wrong">間違えた印を消す</button>
      <span class="progress" id="progress">0 / ${n}</span>
      <span class="progress miss" id="miss-count"></span>
    </div>
    <h3>どのくらい覚えていましたか？</h3>
    ${gradeButtons()}
    ${relatedHtml(problemOf(it.no), { compact: true })}
  `;
  const wrongIdx = () => [...view.querySelectorAll('.hole.wrong')].map((h) => Number(h.dataset.i));
  const update = () => {
    const shown = view.querySelectorAll('.hole.shown').length;
    document.getElementById('progress').textContent = `${shown} / ${n}`;
    const w = wrongIdx().length;
    document.getElementById('miss-count').textContent = w ? `間違えた ${w}` : '';
    // 間違えた穴の割合から、おすすめの評価に印を付ける
    const sug = n ? gradeFromScore(Math.round(((n - w) / n) * 100)) : null;
    view.querySelectorAll('.grade').forEach((b) => b.classList.toggle('suggested', w > 0 && Number(b.dataset.grade) === sug));
  };
  view.querySelectorAll('.hole').forEach((h) =>
    h.addEventListener('click', () => {
      // 押すたびに「答えを見る → 間違えた（赤） → 取り消し（答えのまま） → 隠す」をくり返す
      // 赤のところで止めた穴だけ「間違えた」。赤からもう1回押すと取り消せる（押し間違え用）
      const step = (Number(h.dataset.step || 0) + 1) % 4;
      h.dataset.step = String(step);
      h.classList.toggle('shown', step !== 0);
      h.classList.toggle('red', step === 2);
      if (step === 2) h.classList.add('wrong');
      if (step === 3) h.classList.remove('wrong');
      h.setAttribute('aria-pressed', h.classList.contains('wrong') ? 'true' : 'false');
      update();
    }),
  );
  document.getElementById('reveal').addEventListener('click', () => {
    view.querySelectorAll('.hole').forEach((h) => { h.classList.add('shown'); h.classList.remove('red'); h.dataset.step = '1'; });
    update();
  });
  document.getElementById('hide-all').addEventListener('click', () => {
    view.querySelectorAll('.hole').forEach((h) => { h.classList.remove('shown', 'red'); h.dataset.step = '0'; });
    update();
  });
  document.getElementById('clear-wrong').addEventListener('click', () => {
    view.querySelectorAll('.hole.wrong').forEach((h) => { h.classList.remove('wrong', 'red'); h.setAttribute('aria-pressed', 'false'); if (h.dataset.step === '2') h.dataset.step = '1'; });
    update();
  });
  bindRecall();
  bindGrades(it, 'blank', null, (today) => {
    const found = blankMistakes(segs, wrongIdx());
    if (!found.length) return null;
    data.mistakes = addMistakes(data.mistakes, it, found, today);
    return { score: Math.round(((n - found.length) / n) * 100), note: `間違えた${found.length}か所をミスノートに入れました` };
  });
}

// ---------- 画面: 全文書き ----------

function renderWrite(id) {
  const it = findItem(id);
  if (!it) return go('#today');
  view.innerHTML = `
    <div class="study-head">
      <span class="no">${esc(it.no)}</span>
      <h2>${esc(it.title)}</h2>
      <a class="link" href="#blank-${encodeURIComponent(it.id)}">穴埋めに切り替え</a>
    </div>
    <p class="crumb"><a class="link" href="#prob-${encodeURIComponent(problemOf(it.no))}">問題 ${esc(problemOf(it.no))} のページ（関連・覚え方）›</a> ${freqBadge(problemOf(it.no))}</p>
    <a class="recall-cta" href="#recall-${encodeURIComponent(problemOf(it.no))}">
      <b>先に「思い出す練習」をする ›</b>
      <span>見出しを思い出して、要点（誰が・どんなとき・どうなる）を確認してから書きます。</span>
    </a>
    ${recallBox({
      title: '書く前に思い出す（ヒント）',
      lead: '書いていて詰まったら、ヒントを1つずつ開いてください。見て確認するのも練習のうちです。',
      steps: [
        { label: '趣旨', html: purposeHtml(problemOf(it.no)) },
        { label: '要点（誰が・どんなとき・どうなる）', html: pointsHtml(it, problemOf(it.no)) },
        { label: '骨組み（見出し）', html: outlineHtml(it, problemOf(it.no)) },
        { label: 'キーワードの頭文字', html: `<div class="theory small">${esc(initialsHint(it.text))}</div>` },
      ],
    })}
    <p class="hint">本文を見ずに書いてください。空白や改行、全角と半角の違いは採点で無視します。</p>
    <label for="answer" class="sr-only">解答</label>
    <textarea id="answer" rows="${Math.min(14, Math.max(8, Math.ceil([...stripMarks(it.text)].length / 30)))}" placeholder="ここに理論を書く"></textarea>
    <p class="write-count" id="write-count" aria-live="polite"></p>
    <div class="study-tools"><button class="btn btn-primary" id="check">答え合わせ</button></div>
    <div id="result"></div>
    <div id="history">${answerHistoryHtml(it)}</div>
    ${relatedHtml(problemOf(it.no), { compact: true })}
  `;
  bindRecall();
  const answer = document.getElementById('answer');
  // 書いた分だけ枠が広がる。下書きは端末に保存し、答え合わせまで残す
  const target = [...normalizeForCompare(it.text)].length;
  const draftKey = `shohizei-riron-draft-${it.id}`;
  const counter = document.getElementById('write-count');
  const grow = (full = false) => {
    // 書いている途中は枠を広げるだけにする（縮めて測り直すと、ページが一瞬短くなってスクロールが上に戻るため）
    const se = document.scrollingElement || document.documentElement;
    const pageY = se.scrollTop;
    if (full) answer.style.height = 'auto';
    const h = answer.scrollHeight + 4;
    if (full || answer.scrollHeight > answer.clientHeight) answer.style.height = `${h}px`;
    if (se.scrollTop !== pageY) se.scrollTop = pageY;
    counter.textContent = `${[...normalizeForCompare(answer.value)].length} / ${target}字`;
  };
  try {
    answer.value = localStorage.getItem(draftKey) ?? '';
  } catch {
    // 下書きが読めなくても書ける
  }
  grow(true);
  answer.addEventListener('input', () => {
    grow();
    try {
      localStorage.setItem(draftKey, answer.value);
    } catch {
      // 保存できなくても書ける
    }
  });
  document.getElementById('check').addEventListener('click', () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // 消せなくても問題ない
    }
    const { ops, score } = diffChars(it.text, answer.value);
    const suggested = gradeFromScore(score);
    if (answer.value.trim()) {
      data.answers = addAnswer(data.answers, { itemId: it.id, date: localToday(), at: Date.now(), score, text: answer.value });
      persist();
    }
    // 一致率30%以上のときだけミスとして記録する（それ未満はまだ覚えていない段階なので、ミスノートには入れない）
    const found = score >= 30 && score < 100 ? extractMistakes(it.text, answer.value) : [];
    if (found.length) {
      data.mistakes = addMistakes(data.mistakes, it, found, localToday());
      persist();
    }
    const typeLabel = (id) => MISTAKE_TYPES.find((t) => t.id === id)?.label ?? '';
    const mistakeList = found.length
      ? `<section class="mistake-box">
          <h3>今回のミス（${found.length}か所）</h3>
          <ul class="mistake-list">${found
            .map(
              (m) => `<li><span class="mtype t-${m.types[0]}">${esc(typeLabel(m.types[0]))}</span>
              <span class="mctx">…${esc(m.before)}<b class="ok">${esc(m.answer || '（なし）')}</b>${esc(m.after)}…</span>
              ${m.wrote ? `<span class="mwrote">あなた：${esc(m.wrote)}</span>` : ''}</li>`,
            )
            .join('')}</ul>
          <p class="hint">ミスノートに記録しました。明日の「ミス直し」に出ます（余分な語句と40文字を超える抜けは、クセ分析にだけ使います）。</p>
        </section>`
      : score < 30
        ? '<p class="hint">一致率が30%未満なので、ミスノートには記録していません。まずは穴埋めで骨組みを覚えましょう。</p>'
        : '';
    document.getElementById('result').innerHTML = `
      <div class="score"><b>${score}</b><span>% 一致</span></div>
      ${refCheckHtml(it.text, answer.value)}
      <p class="legend"><span class="d-missing">抜け・誤り</span><span class="d-extra">余分</span></p>
      <div class="theory diff">${diffForDisplay(it.text, answer.value)
        .map((o) => (o.type === 'plain' ? esc(o.text) : `<span class="d-${o.type}">${esc(o.text)}</span>`))
        .join('')}</div>
      ${mistakeList}
      <details><summary>本文を見る</summary><div class="theory">${esc(stripMarks(it.text))}</div></details>
      <h3>評価（目安は ${GRADES[suggested].mark}）</h3>
      ${gradeButtons(suggested)}
    `;
    bindGrades(it, 'write', score);
    document.getElementById('history').innerHTML = answerHistoryHtml(it);
    document.getElementById('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}


// ---------- 画面: 思い出す練習（見出し → キーワード → 全文書き） ----------

const RECALL_MARK = { ok: '○', near: '△', ng: '×' };

function renderRecall(key) {
  const items = itemsOfProblem(key);
  if (!items.length) return go('#map');
  const name = problemName(key);
  const heads = items.map((it) => ({ it, ...splitItemTitle(shortTitle(it, name)) }));
  // 見出しの練習は、〔1〕〔2〕…と分かれている問題だけ
  const headQs = heads.length > 1 && heads.every((h) => h.label && h.title) ? heads : [];
  const result = { head: [] };
  const crumb = `<p class="crumb"><a class="link" href="#prob-${encodeURIComponent(key)}">問題 ${esc(key)}</a> › 思い出す練習</p>
    <div class="study-head"><span class="no">${esc(key)}</span><h2>${esc(name)}</h2></div>`;
  const steps = (cur) => `<ol class="recall-steps">${['見出し', '要点', '全文書き']
    .map((l, i) => `<li class="${i === cur ? 'cur' : i < cur ? 'done' : ''}">${i + 1}. ${l}</li>`)
    .join('')}</ol>`;
  const verdictHtml = (v, answer) =>
    `<span class="rv rv-${v}">${RECALL_MARK[v]}</span>${v === 'ok' ? '' : `<span class="rv-ans">${v === 'near' ? 'おしい　' : ''}正解：${esc(answer)}</span>`}`;

  // 入力欄で Enter を押したら次の欄へ。最後の欄なら答え合わせ
  function bindInputs(form, onCheck) {
    const inputs = [...form.querySelectorAll('input')];
    inputs.forEach((inp, i) =>
      inp.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        if (inputs[i + 1]) inputs[i + 1].focus();
        else onCheck();
      }),
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      onCheck();
    });
  }

  function stageHead() {
    if (!headQs.length) return stageKw();
    view.innerHTML = `${crumb}${steps(0)}
      <p class="hint">何も見ずに、〔1〕〔2〕…の見出しを入力してください。わからない欄は空のままで大丈夫です（答え合わせで正解が出ます）。</p>
      <form id="rform" class="recall-form" autocomplete="off">
        ${headQs
          .map(
            (h, i) => `<div class="rq"><label for="rh${i}" class="rq-label">${esc(h.label)}</label>
            <input id="rh${i}" type="text" placeholder="見出し">
            <div class="rq-res" id="rh${i}-res"></div></div>`,
          )
          .join('')}
        <div class="form-actions"><button class="btn btn-primary" type="submit" id="rcheck">答え合わせ</button></div>
      </form>
      <div id="rnext"></div>`;
    const form = document.getElementById('rform');
    bindInputs(form, check);
    document.getElementById('rh0').focus({ preventScroll: true });
    let checked = false;
    function check() {
      if (checked) return;
      checked = true;
      headQs.forEach((h, i) => {
        const inp = document.getElementById(`rh${i}`);
        const v = judgeRecall(h.title, inp.value);
        result.head.push({ label: h.label, answer: h.title, v });
        inp.readOnly = true;
        document.getElementById(`rh${i}-res`).innerHTML = verdictHtml(v, h.title);
      });
      document.getElementById('rcheck').hidden = true;
      const ok = result.head.filter((r) => r.v === 'ok').length;
      document.getElementById('rnext').innerHTML = `
        <p class="verdict ${ok === headQs.length ? 'ok' : 'ng'}">見出し ${ok} / ${headQs.length}</p>
        <p class="hint">×の見出しは、正解を見て声に出して1回読んでから進みましょう。</p>
        <button class="btn btn-primary" id="rgo">次へ：要点 ›</button>`;
      document.getElementById('rgo').addEventListener('click', stageKw);
    }
  }

  function stageKw() {
    window.scrollTo(0, 0);
    view.innerHTML = `${crumb}${steps(1)}
      <p class="hint">各〔 〕が「何を決めている規定か」を読みます。見出しごとに、先に自分で「誰が・どんなとき・どうなる」を思い浮かべてから、要点を開いてください。</p>
      <div class="pt-list">${heads
        .map(
          (h, i) => `<details class="pt-item" ${i === 0 ? 'open' : ''}>
            <summary><span class="no">${esc(h.it.no)}</span> ${esc(h.label ? `${h.label}${h.title}` : h.title)}</summary>
            ${pointsHtml(h.it, key)}
          </details>`,
        )
        .join('')}</div>
      <div class="form-actions" style="margin-top:12px"><button class="btn" id="rall">全部開く</button><button class="btn btn-primary" id="rgo">次へ：全文書き ›</button></div>`;
    document.getElementById('rall').addEventListener('click', () => view.querySelectorAll('.pt-item').forEach((d) => (d.open = true)));
    document.getElementById('rgo').addEventListener('click', stageDone);
  }

  function stageDone() {
    window.scrollTo(0, 0);
    const miss = result.head.filter((r) => r.v !== 'ok');
    const sum = (arr) => `${arr.filter((r) => r.v === 'ok').length} / ${arr.length}`;
    view.innerHTML = `${crumb}${steps(2)}
      <section class="recall-sum">
        ${result.head.length ? `<p>見出し <b>${sum(result.head)}</b></p>` : ''}
        ${
          miss.length
            ? `<h3>書く前にもう一度見ておく見出し</h3><ul class="recall-miss">${miss
                .map((r) => `<li><span class="no">${esc(r.label)}</span> ${esc(r.answer)}</li>`)
                .join('')}</ul>`
            : result.head.length ? '<p class="hint">見出しは全部思い出せました。この流れのまま全文書きに進みましょう。</p>' : ''
        }
      </section>
      <p class="hint">見出しと要点を思い出した直後に書くと、つながりで本文も出てきやすくなります。</p>
      <ul class="recall-go">${heads
        .map(
          (h) => `<li><span class="rg-title"><span class="no">${esc(h.it.no)}</span> ${esc(h.label ? `${h.label}${h.title}` : h.title)}</span>
          <span class="form-actions"><a class="btn btn-primary btn-small" href="#write-${encodeURIComponent(h.it.id)}">全文書き</a><a class="btn btn-small" href="#blank-${encodeURIComponent(h.it.id)}">穴埋め</a></span></li>`,
        )
        .join('')}</ul>
      <p><button class="btn" id="ragain">もう一度 思い出す練習をする</button></p>`;
    document.getElementById('ragain').addEventListener('click', () => renderRecall(key));
  }

  stageHead();
}

// ---------- 書く前に思い出す（ヒントを1段ずつ開く） ----------

function outlineHtml(it, key) {
  const o = outlineOf(it.text);
  const name = shortTitle(it, problemName(key));
  const head = `<div class="ol-title"><span class="no">${esc(it.no)}</span> ${esc(name)}</div>`;
  if (o.length) {
    return head + `<ul class="outline">${o.map((x) => `<li class="lv${x.level}">${esc(x.mark)} ${esc(x.text)}</li>`).join('')}</ul>`;
  }
  const start = [...stripMarks(it.text)].slice(0, 12).join('');
  return head + `<p class="hint">見出しのない理論です。書き出し：「${esc(start)}…」</p>`;
}

/**
 * ヒントを1段ずつ開く箱。
 * steps: [{ label, html }]。前の段を開くと次のボタンが出る。
 */
function recallBox({ title, lead, steps, open = true }) {
  const usable = steps.filter((st) => st.html);
  if (!usable.length) return '';
  return `
    <details class="recall" ${open ? 'open' : ''}>
      <summary>${esc(title)}</summary>
      <p class="hint">${esc(lead)}</p>
      ${usable
        .map(
          (st, i) => `<div class="recall-step" data-step="${i}" ${i === 0 ? '' : 'hidden'}>
          <button class="btn recall-btn" type="button">ヒント${i + 1}：${esc(st.label)}を見る</button>
          <div class="recall-body" hidden>${st.html}</div>
        </div>`,
        )
        .join('')}
    </details>`;
}

/** 1つの理論の「思い出すヒント」（穴埋め・全文書きの画面で使う） */
function itemHintSteps(it) {
  const key = problemOf(it.no);
  const head = stripMarks(openingOf(it.text).head);
  const tips = metaOf(key)?.tips ?? [];
  return [
    { label: '書き出し', html: head ? `<p class="op-ans theory small"><b class="op-head">${esc(head)}</b>…</p>` : '' },
    { label: '趣旨', html: purposeHtml(key) },
    // 要点がまだない理論は、要点の段に骨組みが出て次の段と同じになるので出さない
    { label: '要点（誰が・どんなとき・どうなる）', html: pointOf(it) ? pointsHtml(it, key) : '' },
    { label: '骨組み（見出し）', html: outlineHtml(it, key) },
    { label: '覚え方のポイント', html: tips.length ? `<ul>${tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '' },
  ];
}

function bindRecall() {
  view.querySelectorAll('.recall').forEach((box) => {
    box.querySelectorAll('.recall-step').forEach((step) =>
      step.querySelector('.recall-btn').addEventListener('click', (e) => {
        e.target.hidden = true;
        step.querySelector('.recall-body').hidden = false;
        const next = step.nextElementSibling;
        if (next?.classList.contains('recall-step')) next.hidden = false;
      }),
    );
  });
}

/** 各〔 〕の要点（何の規定か・誰が・どんなとき・どうなる）。なければ骨組み */
const pointOf = (it) => data.points?.[it.no] ?? metaOf(problemOf(it.no))?.points?.[it.no] ?? null;

function pointsHtml(it, key) {
  const pt = pointOf(it);
  if (!pt) {
    const o = outlineOf(it.text);
    return o.length
      ? `<p class="hint">要点はまだありません。骨組み：</p><ul class="outline">${o.map((x) => `<li class="lv${x.level}">${esc(x.mark)} ${esc(x.text)}</li>`).join('')}</ul>`
      : '<p class="hint">要点はまだありません。</p>';
  }
  return `<div class="pt-card">
    ${pt.sum ? `<p class="pt-sum">${esc(pt.sum)}</p>` : ''}
    ${pt.rows.length ? `<dl class="pt-rows">${pt.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
  </div>`;
}

function purposeHtml(key) {
  const p = metaOf(key)?.purpose;
  return p ? `<p>${esc(p)}</p>` : '';
}

// ---------- 画面: 問題ページ（関連・覚え方・出題状況） ----------

function examStrip(key) {
  const m = metaOf(key);
  const last = latestExam();
  if (!m || !last) return '';
  const years = Array.from({ length: 10 }, (_, i) => last - 9 + i);
  return `
    <div class="exam-strip" aria-label="直近10回の出題">
      ${years.map((y) => `<span class="${m.recent.includes(y) ? 'hit' : ''}" title="第${y}回${m.recent.includes(y) ? '：出題' : ''}">${y}</span>`).join('')}
    </div>
    <p class="hint">直近10回で ${recentCount(m, last)} 回、第${last}回までの通算 ${totalCount(m)} 回出題${m.isNew ? '（新しい規定）' : ''}</p>`;
}

function renderProblem(key) {
  const items = itemsOfProblem(key);
  const m = metaOf(key);
  if (!items.length && !m) return go('#map');
  const today = localToday();
  const theme = key.split('-')[0];
  view.innerHTML = `
    <p class="crumb"><a class="link" href="#map">体系表</a> › ${esc(themeLabel(theme))}</p>
    <div class="study-head">
      <span class="no">${esc(key)}</span>
      <h2>${esc(problemName(key))}</h2>
      <span class="status st-${statusOf(key)}">${STATUS_LABEL[statusOf(key)]}</span>
    </div>
    ${examStrip(key)}
    ${m?.purpose ? `<section class="purpose-box"><h3>この規定の趣旨</h3><p>${esc(m.purpose)}</p></section>` : ''}
    ${m?.tips?.length ? mascot('normal', 'tip', { tip: m.tips[0] }) : ''}
    ${
      items.some((it) => pointOf(it))
        ? `<section class="pt-box"><h3>各〔 〕の要点</h3>${items
            .map((it) => `<div class="pt-head"><span class="no">${esc(it.no)}</span> ${esc(shortTitle(it, problemName(key)))}</div>${pointsHtml(it, key)}`)
            .join('')}</section>`
        : ''
    }
    ${
      items.length
        ? `<a class="recall-cta" href="#recall-${encodeURIComponent(key)}">
            <b>思い出す練習をはじめる ›</b>
            <span>① 見出しを入力 → ② 要点を確認 → ③ 全文書き の順に進みます。</span>
          </a>` +
          recallBox({
            title: `${key} の骨組みを見て確認する（ヒント）`,
            lead: '入力せずに見て確認したいときは、ヒントを1つずつ開きます。',
            open: false,
            steps: [
              { label: '骨組み（見出し）', html: items.map((it) => outlineHtml(it, key)).join('') },
              { label: 'キーワードの頭文字', html: items.map((it) => `<div class="ol-title"><span class="no">${esc(it.no)}</span> ${esc(shortTitle(it, problemName(key)))}</div><div class="theory small">${esc(initialsHint(it.text))}</div>`).join('') },
            ],
          })
        : ''
    }
    ${
      m?.tips?.length
        ? `<section class="tips-box"><h3>覚え方のポイント</h3><ul>${m.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>`
        : ''
    }
    <h3>この問題の理論（${items.length}件）</h3>
    ${
      items.length
        ? `<ul class="list">${items
            .map(
              (it) => `<li class="card-row">
          <div class="row-main"><span class="no">${esc(it.no)}</span><span class="title">${esc(it.title.replace(problemName(key), '') || it.title)}</span>
            <span class="mark">${lastMark(it.id)}</span><span class="due">${fmtDue(data.states[it.id]?.due, today)}</span></div>
          <div class="row-actions">
            <a class="btn" href="#blank-${encodeURIComponent(it.id)}">穴埋め</a>
            <a class="btn btn-primary" href="#write-${encodeURIComponent(it.id)}">全文書き</a>
          </div></li>`,
            )
            .join('')}</ul>
          <div class="form-actions spaced"><a class="btn" href="#quiznum-${encodeURIComponent(key)}">この問題の数字クイズ</a></div>`
        : '<p class="empty">この問題の理論はまだ登録されていません。「まとめて登録」から追加できます。</p>'
    }
    ${relatedHtml(key)}
  `;
  bindRecall();
}

// ---------- 画面: 体系表 ----------

function renderMap() {
  if (!data.guide || data.guide.tree.length === 0) {
    view.innerHTML = `
      <h2>体系表</h2>
      <p class="empty">体系表を表示するには、付録データを読み込んでください。</p>
      <p><a class="btn btn-primary" href="#data">データ画面へ</a></p>
      <p><a class="link" href="#tips">理論の覚え方のコツを読む ›</a></p>`;
    return;
  }
  const allKeys = Object.keys(data.guide.problems);
  const counts = { none: 0, doing: 0, weak: 0, good: 0 };
  allKeys.forEach((k) => counts[statusOf(k)]++);
  const chipFor = (key) =>
    `<a class="pchip st-${statusOf(key)}" href="#prob-${encodeURIComponent(key)}"><span class="no">${esc(key)}</span>${esc(problemName(key))}${freqBadge(key)}</a>`;
  const node = (n) => `
    <li>
      <div class="node-label">${esc(n.label ?? '')}</div>
      ${n.problems?.length ? `<div class="node-probs">${n.problems.map(chipFor).join('')}</div>` : ''}
      ${n.children?.length ? `<ul>${n.children.map(node).join('')}</ul>` : ''}
    </li>`;
  view.innerHTML = `
    <div class="head-row"><h2>体系表</h2><a class="link" href="#tips">覚え方のコツ ›</a></div>
    <p class="hint">問題を押すと、その問題の理論・関連する理論・覚え方のポイントが見られます。色は学習状況です。</p>
    <div class="legend-row">
      ${Object.entries(STATUS_LABEL).map(([k, v]) => `<span class="pchip st-${k} static">${v} ${counts[k]}</span>`).join('')}
    </div>
    <ul class="tree">${data.guide.tree.map(node).join('')}</ul>
  `;
}

// ---------- 画面: 覚え方のコツ ----------

const ADVICE = [
  {
    h: '1. 理論は「型」で覚える',
    p: [
      '消費税法の理論は、同じ形の文がくり返し出てきます。型を1つ覚えれば、ほかの理論は違うところだけ覚えればすみます。',
      '届出の型：選択届出書の提出 → 効力（翌課税期間から。事業開始等の課税期間は当期から）→ 不適用届出書 → 2年の制限 → 災害等の特例承認申請。課税事業者の選択（2-2）、課税期間の特例（4-1）、簡易課税（7-11）が同じ型です。',
      '書類保存の型：「〜の末日の翌日から2月を経過した日から7年間、納税地又は事務所等の所在地に保存しなければならない」。輸出免税、仕入税額控除、貸倒れ、インボイスなどで共通です。',
      '承継の型：「相続による事業承継があった場合において、被相続人により行われた〜について…相続人が行った〜とみなして…適用する。なお、合併・分割…も同様」。7-5、7-6、7-13〜7-15 で共通です。',
      '適用除外の型：納税義務の特例は、後ろの特例ほど「前の特例により課税事業者となる場合」が1つずつ増えていきます（2-3 → 2-10）。並び順ごと覚えます。',
    ],
  },
  {
    h: '2. 「主語・要件・効果」に分けて読む',
    p: [
      '1つの理論を「誰が（主語）」「どんなとき（要件）」「どうなる（効果）」に分けて、要件と効果を先に覚えます。全文書きで点を落とすのは、主語のかっこ書き（免税事業者を除く、など）と効果の語尾（〜とみなす、〜できる、〜しなければならない）が多いです。',
      '語尾は意味が違います。「みなす」「することができる」「しなければならない」「適用しない」を取り違えないように、穴埋めで語尾の穴を重点的に確認してください。',
    ],
  },
  {
    h: '3. 穴埋め → 全文書き → 間隔をあけて復習',
    p: [
      '最初は穴埋めでキーワードと骨組みを入れ、○が付いたら全文書きに進みます。思い出す練習（何も見ないで書く）がいちばん記憶に残ります。',
      'アプリの復習日は、覚えた度合いに応じて間隔が伸びます。毎日「今日の復習」を空にするのを目標にすると、試験までに自然に回数が積み上がります。',
      '長い理論（1,000字を超えるもの）は、(1)(2)…の段落ごとに区切って書き、最後に通して書きます。',
    ],
  },
  {
    h: '4. 数字は横断して覚える',
    p: [
      '1千万円（免税点・高額特定資産・新設法人）、5千万円（簡易課税）、5億円（95%ルール・特定新規設立法人）、100万円（調整対象固定資産）など、同じ数字が別の理論に出てきます。クイズの「数字の横断チェック」で並べて確認してください。',
      '期間（2月以内・4月以内・7年間・2年・3年・15日前）も混ざりやすいところです。数字クイズは登録した理論から自動で作られるので、苦手な範囲に絞ってくり返せます。',
    ],
  },
  {
    h: '5. 似ている理論は比べて覚える',
    p: [
      '非課税と輸出免税、売上げの返還等と仕入れの返還等、新設法人と特定新規設立法人、合併と分割のように、似た理論は違いだけを書き出すと早く覚えられます。問題ページの「関連する理論」から行き来できます。',
    ],
  },
  {
    h: '6. 出題頻度で配分を決める',
    p: [
      '体系表とよく出る順の並び替えで、直近10回によく出ている問題（課税の対象、国内取引の判定、仕入税額控除、定義、非課税、輸出免税等など）を先に仕上げます。',
      'ただし本試験はランクB・出題のない規定からも出ます。A・頻出を仕上げたら、Bは穴埋めでキーワードだけでも押さえておくと、白紙を避けられます。',
    ],
  },
  {
    h: '7. 本番を意識した練習',
    p: [
      '本試験の理論は「問われていることに、条文の言葉で、項目立てして」答えます。全文書きのときも、(1)(2)などの見出しを付けて書く練習をしておくと、答案の形がすぐに作れます。',
      '時間を計って書く日も作ってください。1理論を何分で書けるかを知っておくと、本番の時間配分が決めやすくなります。',
    ],
  },
];

function renderTips() {
  view.innerHTML = `
    <p class="crumb"><a class="link" href="#map">体系表</a></p>
    <h2>理論の覚え方のコツ</h2>
    ${ADVICE.map((a) => `<section class="advice"><h3>${esc(a.h)}</h3>${a.p.map((t) => `<p>${esc(t)}</p>`).join('')}</section>`).join('')}
  `;
}

// ---------- 画面: クイズ ----------

function scoreLine(id) {
  const s = data.quizScores[id];
  return s ? `<span class="hint">前回 ${s.correct}/${s.total}（${s.date.slice(5).replace('-', '/')}）</span>` : '';
}

function renderQuizList() {
  const facts = numberFacts(applyFilter(data.items, filter));
  const quizzes = data.guide?.quizzes ?? [];
  view.innerHTML = `
    <h2>クイズ</h2>
    <div class="quiz-cards">
      <a class="quiz-card" href="#fix">
        <b>ミス直し（今日 ${countJa(dueMistakes(data.mistakes, localToday()).length)}）</b>
        <span>全文書きで書けなかった語句だけを解き直します。次の日・3日後・7日後に出て、3回続けて1回目で正解すると卒業です。</span>
      </a>
      <a class="quiz-card" href="#opening">
        <b>出だしクイズ（${OPENING_PER_ROUND}問）</b>
        <span>タイトルを見て、理論の書き出し（最初の「、」まで）を思い出します。書いても、声に出すだけでも大丈夫です。覚えた理論から、前回×のもの・まだ出していないものを先に出します。</span>
        ${scoreLine('opening')}
      </a>
      <a class="quiz-card" href="#mistakes">
        <b>クセ分析</b>
        <span>記録したミスを「語尾」「数字・期間」「かっこ書き」などに分けて、間違えやすいところと覚え方を表示します。</span>
      </a>
      <a class="quiz-card" href="#quiznum">
        <b>数字クイズ</b>
        <span>登録した理論の【 】の中の数字（期間・金額・割合）を、記述か4択で答えます。今日・一覧画面の絞り込み（${esc(filter.theme === 'all' ? 'すべて' : themeLabel(filter.theme))}・ランク${esc(filter.rank === 'all' ? 'すべて' : filter.rank)}）に合わせて ${facts.length} 問の中から10問出ます。</span>
        ${scoreLine('number')}
      </a>
      ${quizzes
        .map(
          (q) => `<a class="quiz-card" href="#quizg-${encodeURIComponent(q.id)}">
        <b>${esc(q.title)}</b>
        <span>${esc(q.description ?? '')}</span>
        ${scoreLine(q.id)}
      </a>`,
        )
        .join('')}
    </div>
    ${quizzes.length ? '' : '<p class="hint">付録データを読み込むと、判定順序・比較・数字の横断チェックなどのクイズが増えます。</p>'}
  `;
}

function saveScore(id, correct, total) {
  data.quizScores[id] = { correct, total, date: localToday() };
  persist();
}

/**
 * 4択クイズを1問ずつ出す。
 * questions: [{ prompt, choices, answerIndex, explain?, links?: [{href,label}] }]
 */
function contextHtml(q) {
  return q.context
    ? `<details class="q-context"><summary>理論全体を見る（答えは隠してあります）</summary><div class="theory small">${esc(q.context)}</div></details>`
    : '';
}

function runChoiceQuiz({ id, title, questions, back, header = '' }) {
  let i = 0;
  let correct = 0;
  const wrong = [];
  const show = () => {
    if (i >= questions.length) return finish();
    const q = questions[i];
    view.innerHTML = `
      <p class="crumb"><a class="link" href="${back}">クイズ一覧</a> › ${esc(title)}</p>
      ${header}
      <div class="quiz-progress">${i + 1} / ${questions.length}　正解 ${correct}</div>
      <div class="quiz-q">${esc(q.prompt)}</div>
      ${contextHtml(q)}
      <div class="quiz-choices">${q.choices.map((c, k) => `<button class="qchoice" data-k="${k}">${esc(c)}</button>`).join('')}</div>
      <div id="feedback"></div>`;
    bindModeChips();
    view.querySelectorAll('.qchoice').forEach((b) =>
      b.addEventListener('click', () => {
        const k = Number(b.dataset.k);
        const ok = k === q.answerIndex;
        if (ok) {
          correct++;
          data.stats.quizCorrect = (data.stats.quizCorrect ?? 0) + 1;
          persist();
        }
        else wrong.push(q);
        view.querySelectorAll('.qchoice').forEach((x) => {
          x.disabled = true;
          if (Number(x.dataset.k) === q.answerIndex) x.classList.add('right');
          else if (x === b) x.classList.add('wrong');
        });
        document.getElementById('feedback').innerHTML = `
          <p class="verdict ${ok ? 'ok' : 'ng'}">${ok ? '正解' : `不正解　正解は「${esc(q.choices[q.answerIndex])}」`}</p>
          ${mascot(ok ? 'happy' : 'sad', ok ? 'right' : 'wrong', { answer: q.choices[q.answerIndex] })}
          ${q.explain ? `<p class="explain">${esc(q.explain)}</p>` : ''}
          ${q.links?.length ? `<p>${q.links.map((l) => `<a class="link" href="${l.href}">${esc(l.label)} ›</a>`).join('　')}</p>` : ''}
          <button class="btn btn-primary" id="next">${i + 1 < questions.length ? '次へ' : '結果を見る'}</button>`;
        document.getElementById('next').addEventListener('click', () => {
          i++;
          show();
        });
        document.getElementById('next').focus();
      }),
    );
  };
  const finish = () => {
    saveScore(id, correct, questions.length);
    view.innerHTML = `
      <p class="crumb"><a class="link" href="${back}">クイズ一覧</a> › ${esc(title)}</p>
      <div class="score"><b>${correct}</b><span>/ ${questions.length} 問正解</span></div>
      ${mascot(correct === questions.length ? 'party' : correct / questions.length >= 0.7 ? 'happy' : 'sad', 'end', { correct, total: questions.length })}
      ${
        wrong.length
          ? `<h3>まちがえた問題</h3><ul class="wrong-list">${wrong
              .map(
                (q) => `<li><p>${esc(q.prompt)}</p><p class="hint">正解：${esc(q.choices[q.answerIndex])}</p>
                ${q.links?.length ? q.links.map((l) => `<a class="link" href="${l.href}">${esc(l.label)} ›</a>`).join('　') : ''}</li>`,
              )
              .join('')}</ul>`
          : '<p>全問正解です。</p>'
      }
      <div class="form-actions spaced"><button class="btn btn-primary" id="again">もう一度</button><a class="btn" href="${back}">クイズ一覧へ</a></div>`;
    document.getElementById('again').addEventListener('click', () => route());
  };
  show();
}

function modeChips() {
  const chip = (v, label) => `<button type="button" class="chip mode-chip" data-mode="${v}" aria-pressed="${prefs.quizMode === v}">${label}</button>`;
  return `<div class="filter-row mode-row" role="group" aria-label="答え方"><span class="filter-label">答え方</span>${chip('write', '記述で答える')}${chip('choice', '4択で答える')}</div>`;
}

function bindModeChips() {
  view.querySelectorAll('.mode-chip').forEach((b) =>
    b.addEventListener('click', () => {
      if (prefs.quizMode === b.dataset.mode) return;
      prefs.quizMode = b.dataset.mode;
      savePrefs();
      route();
    }),
  );
}

function renderNumberQuiz(problemKey) {
  const scope = problemKey ? itemsOfProblem(problemKey) : applyFilter(data.items, filter);
  const quiz = makeNumberQuiz(numberFacts(scope), 10);
  if (quiz.length === 0) {
    view.innerHTML = `<p class="crumb"><a class="link" href="#quiz">クイズ一覧</a></p>
      <p class="empty">この範囲には、数字を【 】で囲んだ理論がまだありません。</p>`;
    return;
  }
  const opts = {
    id: problemKey ? `number-${problemKey}` : 'number',
    title: problemKey ? `数字クイズ（${problemKey}）` : '数字クイズ',
    back: problemKey ? `#prob-${encodeURIComponent(problemKey)}` : '#quiz',
    header: modeChips(),
    questions: quiz.map((q) => ({
      prompt: `${q.no} ${q.title}\n${q.prompt}`,
      context: q.context,
      answer: q.answer,
      choices: q.choices,
      answerIndex: q.answerIndex,
      links: [
        { href: `#blank-${encodeURIComponent(q.itemId)}`, label: 'この理論を穴埋めで確認' },
        { href: `#prob-${encodeURIComponent(problemOf(q.no))}`, label: `問題 ${problemOf(q.no)}` },
      ],
    })),
  };
  if (prefs.quizMode === 'choice') runChoiceQuiz(opts);
  else runWriteQuiz(opts);
}

/** 記述で答えるクイズ（数字クイズ用） */
function runWriteQuiz({ id, title, questions, back, header }) {
  let i = 0;
  let correct = 0;
  const wrong = [];
  const show = () => {
    if (i >= questions.length) return finish();
    const q = questions[i];
    view.innerHTML = `
      <p class="crumb"><a class="link" href="${back}">クイズ一覧</a> › ${esc(title)}</p>
      ${header}
      <div class="quiz-progress">${i + 1} / ${questions.length}　正解 ${correct}</div>
      <div class="quiz-q">${esc(q.prompt)}</div>
      ${contextHtml(q)}
      <form id="wform" class="write-answer" autocomplete="off">
        <label for="wans" class="sr-only">答え</label>
        <input id="wans" type="text" inputmode="text" placeholder="［　？　］に入る言葉（例：2月以内）" required>
        <div class="form-actions"><button class="btn btn-primary" type="submit">答え合わせ</button><button class="btn" type="button" id="giveup">わからない</button></div>
      </form>
      <p class="hint">「1千万円」「1000万円」「一千万円」、全角・半角の違いは同じ答えとして扱います。「以上・以下・超・未満」の違いは不正解になります。</p>
      <div id="feedback"></div>`;
    bindModeChips();
    const input = document.getElementById('wans');
    input.focus();
    const answer = (given) => {
      const verdict = given === null ? 'wrong' : judgeNumberAnswer(given, q.answer);
      const ok = verdict !== 'wrong';
      if (ok) {
        correct++;
        data.stats.quizCorrect = (data.stats.quizCorrect ?? 0) + 1;
        persist();
      } else wrong.push(q);
      input.disabled = true;
      document.querySelectorAll('#wform button').forEach((b) => (b.disabled = true));
      document.getElementById('feedback').innerHTML = `
        <p class="verdict ${ok ? 'ok' : 'ng'}">${
          verdict === 'right' ? '正解' : verdict === 'close' ? `正解（本文の表記は「${esc(q.answer)}」）` : `不正解　正解は「${esc(q.answer)}」`
        }</p>
        ${given && verdict === 'wrong' ? `<p class="hint">あなたの答え：${esc(given)}</p>` : ''}
        ${mascot(ok ? 'happy' : 'sad', ok ? 'right' : 'wrong', { answer: q.answer })}
        ${q.links?.length ? `<p>${q.links.map((l) => `<a class="link" href="${l.href}">${esc(l.label)} ›</a>`).join('　')}</p>` : ''}
        <button class="btn btn-primary" id="next">${i + 1 < questions.length ? '次へ' : '結果を見る'}</button>`;
      document.getElementById('next').addEventListener('click', () => {
        i++;
        show();
      });
      document.getElementById('next').focus();
    };
    document.getElementById('wform').addEventListener('submit', (e) => {
      e.preventDefault();
      answer(input.value);
    });
    document.getElementById('giveup').addEventListener('click', () => answer(null));
  };
  const finish = () => {
    saveScore(id, correct, questions.length);
    view.innerHTML = `
      <p class="crumb"><a class="link" href="${back}">クイズ一覧</a> › ${esc(title)}</p>
      <div class="score"><b>${correct}</b><span>/ ${questions.length} 問正解</span></div>
      ${mascot(correct === questions.length ? 'party' : correct / questions.length >= 0.7 ? 'happy' : 'sad', 'end', { correct, total: questions.length })}
      ${
        wrong.length
          ? `<h3>まちがえた問題</h3><ul class="wrong-list">${wrong
              .map(
                (q) => `<li><p>${esc(q.prompt)}</p><p class="hint">正解：${esc(q.answer)}</p>
                ${q.links.map((l) => `<a class="link" href="${l.href}">${esc(l.label)} ›</a>`).join('　')}</li>`,
              )
              .join('')}</ul>`
          : '<p>全問正解です。</p>'
      }
      <div class="form-actions spaced"><button class="btn btn-primary" id="again">もう一度</button><a class="btn" href="${back}">クイズ一覧へ</a></div>`;
    document.getElementById('again').addEventListener('click', () => route());
  };
  show();
}

function refLinks(refs) {
  return (refs ?? []).map((r) => ({ href: `#prob-${encodeURIComponent(r)}`, label: `${r} ${problemName(r)}` }));
}

function renderGuideQuiz(id) {
  const q = data.guide?.quizzes.find((x) => x.id === id);
  if (!q) return go('#quiz');
  const rand = seededRandom(Date.now());
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  if (q.type === 'choice') {
    const questions = shuffle(q.questions ?? []).map((x) => {
      const order = shuffle(x.choices.map((_, k) => k));
      return {
        prompt: x.q,
        choices: order.map((k) => x.choices[k]),
        answerIndex: order.indexOf(x.answer ?? 0),
        explain: x.explain,
        links: refLinks(x.refs),
      };
    });
    return runChoiceQuiz({ id, title: q.title, questions, back: '#quiz' });
  }
  if (q.type === 'order') return runOrderQuiz(q, shuffle);
  go('#quiz');
}

/** 正しい順番に並べるクイズ（例: 納税義務の判定順序） */
function runOrderQuiz(q, shuffle) {
  const correctOrder = q.items;
  const pool = shuffle(correctOrder.map((_, k) => k));
  const picked = [];
  const draw = () => {
    view.innerHTML = `
      <p class="crumb"><a class="link" href="#quiz">クイズ一覧</a> › ${esc(q.title)}</p>
      <p class="quiz-q">${esc(q.prompt ?? '正しい順番になるように、上から順に押してください。')}</p>
      <ol class="order-picked">${picked.map((k) => `<li>${esc(correctOrder[k])}</li>`).join('')}</ol>
      <div class="quiz-choices">${pool
        .filter((k) => !picked.includes(k))
        .map((k) => `<button class="qchoice" data-k="${k}">${esc(correctOrder[k])}</button>`)
        .join('')}</div>
      <div class="form-actions spaced">
        <button class="btn" id="undo" ${picked.length ? '' : 'disabled'}>1つ戻す</button>
        <button class="btn" id="reset" ${picked.length ? '' : 'disabled'}>やり直す</button>
      </div>`;
    view.querySelectorAll('.qchoice').forEach((b) =>
      b.addEventListener('click', () => {
        picked.push(Number(b.dataset.k));
        if (picked.length === correctOrder.length) check();
        else draw();
      }),
    );
    document.getElementById('undo').addEventListener('click', () => {
      picked.pop();
      draw();
    });
    document.getElementById('reset').addEventListener('click', () => {
      picked.length = 0;
      draw();
    });
  };
  const check = () => {
    const right = picked.filter((k, pos) => k === pos).length;
    saveScore(q.id, right, correctOrder.length);
    view.innerHTML = `
      <p class="crumb"><a class="link" href="#quiz">クイズ一覧</a> › ${esc(q.title)}</p>
      <div class="score"><b>${right}</b><span>/ ${correctOrder.length} 個の位置が正解</span></div>
      ${mascot(right === correctOrder.length ? 'party' : right / correctOrder.length >= 0.7 ? 'happy' : 'sad', 'end', { correct: right, total: correctOrder.length })}
      <ol class="order-result">${picked
        .map((k, pos) => `<li class="${k === pos ? 'right' : 'wrong'}">${esc(correctOrder[k])}${k === pos ? '' : `<span class="hint">　正しくは：${esc(correctOrder[pos])}</span>`}</li>`)
        .join('')}</ol>
      ${q.explain ? `<p class="explain">${esc(q.explain)}</p>` : ''}
      ${q.refs?.length ? `<p>${refLinks(q.refs).map((l) => `<a class="link" href="${l.href}">${esc(l.label)} ›</a>`).join('　')}</p>` : ''}
      <div class="form-actions spaced"><button class="btn btn-primary" id="again">もう一度</button><a class="btn" href="#quiz">クイズ一覧へ</a></div>`;
    document.getElementById('again').addEventListener('click', () => route());
  };
  draw();
}


// ---------- 画面: ミス直し（連続再学習） ----------

function typeOf(id) {
  return MISTAKE_TYPES.find((t) => t.id === id) ?? MISTAKE_TYPES[MISTAKE_TYPES.length - 2];
}

/** 理論の全文を、ミスの部分だけ［？］にして表示する */
function fullWithHole(text, ctx) {
  const body = [...stripMarks(text)];
  if (!ctx.full) return esc(body.join(''));
  // 答えが段落（改行）をまたぐときは、段落ごとに穴を分けて、本文の改行をそのまま残す
  const parts = body.slice(ctx.start, ctx.end).join('').split('\n');
  const holes = parts.map((_, i) => `<span class="fix-hole">［　？${parts.length > 1 ? i + 1 : ''}　］</span>`).join('\n');
  return `${esc(body.slice(0, ctx.start).join(''))}${holes}${esc(body.slice(ctx.end).join(''))}`;
}

// 「もう少しやる」を押した回数（ページを開き直すと0に戻る）
let fixExtra = 0;
function renderFix() {
  const today = localToday();
  const due = dueMistakes(data.mistakes, today, FIX_PER_DAY + fixExtra);
  if (!due.length) {
    const rest = deferredMistakes(data.mistakes, today, FIX_PER_DAY + fixExtra);
    view.innerHTML = `<p class="crumb"><a class="link" href="#today">今日</a> › ミス直し</p>
      <p class="empty">今日のミス直しはありません。</p>
      ${rest ? `<p class="hint">今日の分（${FIX_PER_DAY}問）は終わりました。残りの${rest}問は明日以降に少しずつ出ます。</p><p><button class="btn" id="fmore">余裕があるので、もう${Math.min(10, rest)}問やる</button></p>` : ''}
      ${mascotSay('happy', 'ミス直しは全部すんでいます。全文書きでミスがあると、次の日にここに出てきます。')}
      <p><a class="btn" href="#mistakes">クセ分析を見る</a></p>`;
    document.getElementById('fmore')?.addEventListener('click', () => { fixExtra += 10; renderFix(); });
    return;
  }
  // 〔 〕（中問）ごとにまとめて、穴埋めのように本文の中で答える（〔 〕の順番は混ぜる＝交互練習）
  const rand = seededRandom(Date.now());
  const groups = new Map();
  for (const n of due) {
    if (!groups.has(n.itemId)) groups.set(n.itemId, []);
    groups.get(n.itemId).push(n.id);
  }
  const queue = [...groups.entries()].map(([key, ids]) => ({ key, ids })).sort(() => rand() - 0.5);
  const firstTry = {};
  let grad = 0;
  const total = due.length;
  const strip = (x) => normalizeForCompare(String(x).replace(/[/／]/g, ''));
  const show = () => {
    if (!queue.length) return finish();
    const g = queue[0];
    const it = findItem(g.key);
    const notes = g.ids.map((id) => data.mistakes.find((x) => x.id === id)).filter(Boolean);
    // 本文の中の穴の位置（重なる穴は次の回に回す）
    const later = [];
    const holes = [];
    for (const n of notes) {
      const ctx = mistakeContext(it?.text, n);
      if (ctx.full && holes.some((h) => h.ctx.full && h.ctx.start < ctx.end && ctx.start < h.ctx.end)) { later.push(n.id); continue; }
      holes.push({ n, ctx });
    }
    holes.sort((a, b) => (a.ctx.full ? a.ctx.start : 1e9) - (b.ctx.full ? b.ctx.start : 1e9));
    holes.forEach((h, i) => (h.k = i + 1));
    const input = (h) => {
      const ans = h.ctx.full ? h.ctx.answer : h.n.answer;
      const len = Math.min(16, Math.max(3, [...ans.replace(/\s+/g, '')].length + 1));
      return `<span class="fix-slot" id="fs-${h.k}"><input id="fa-${h.k}" class="fix-in" type="text" style="width:${len + 1}em" aria-label="穴 ${h.k}"${ans.includes('\n') ? ' placeholder="／で区切る"' : ''}></span>`;
    };
    const full = holes.filter((h) => h.ctx.full);
    const loose = holes.filter((h) => !h.ctx.full);
    let html = '';
    if (it) {
      const chars = [...stripMarks(it.text)];
      let pos = 0;
      for (const h of full) {
        html += esc(chars.slice(pos, h.ctx.start).join(''));
        html += input(h);
        pos = h.ctx.end;
      }
      html += esc(chars.slice(pos).join(''));
    }
    const extra = loose.map((h) => `<p class="hint">…${esc(h.ctx.pre)}${input(h)}${esc(h.ctx.post)}…</p>`).join('');
    const doneN = Object.keys(firstTry).length;
    view.innerHTML = `
      <p class="crumb"><a class="link" href="#today">今日</a> › ミス直し</p>
      <div class="quiz-progress fix-progress"><span>${doneN} / ${total} 語句 完了　（〔 〕ごと・まちがえた語句は最後にもう一度）</span><a class="btn btn-small" href="#today" title="解いた分は保存されています。残りは次に開いたときに出ます">ここでやめる</a></div>
      <form id="fform" class="fix-group" autocomplete="off">
        <h3 class="fix-title">${esc(it?.no ?? '')} ${esc(it?.title ?? '')}　<small>${holes.length}か所</small></h3>
        <div class="fix-text">${html}</div>${extra}
        <p class="hint">空いているところに言葉を入れて、最後にまとめて答え合わせ。わからないところは空のままでOKです。</p>
        <div class="form-actions"><button class="btn btn-primary" type="submit">まとめて答え合わせ</button></div>
      </form>
      <div id="feedback"></div>`;
    // 最初の穴が見えるように
    const first = document.getElementById('fa-1');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: 'center' });
    document.getElementById('fform').addEventListener('submit', (e) => {
      e.preventDefault();
      const wrong = [];
      const res = holes.map((h) => {
        const given = document.getElementById(`fa-${h.k}`).value;
        const correct = h.ctx.full ? h.ctx.answer : h.n.answer;
        const ok = given.trim() !== '' && judgeMistake(given, correct, h.n.before, h.n.after);
        const id = h.n.id;
        if (!(id in firstTry)) {
          firstTry[id] = ok;
          data.mistakes = data.mistakes.map((x) => {
            if (x.id !== id) return x;
            const r = applyMistakeResult(x, ok, today);
            if (r.done) grad++;
            return r;
          });
        }
        if (!ok) wrong.push(id);
        const loose = ok && strip(given) !== strip(correct);
        const slot = document.getElementById(`fs-${h.k}`);
        slot.outerHTML = `<span class="fix-ans ${ok ? 'ok' : 'ng'}">${esc(correct)}</span>${!ok && given.trim() ? `<s class="fix-wrote">${esc(given)}</s>` : ''}`;
        return { ok, loose };
      });
      persist();
      queue.shift();
      if (wrong.length || later.length) queue.push({ key: g.key, ids: [...wrong, ...later] });
      document.querySelector('#fform .form-actions').remove();
      const okN = res.filter((r) => r.ok).length;
      const t = typeOf(notes[0]?.types?.[0]);
      document.getElementById('feedback').innerHTML = `
        <p class="verdict ${okN === res.length ? 'ok' : 'ng'}">${okN} / ${res.length} か所 正解</p>
        ${res.some((r) => r.loose) ? '<p class="hint">書き方のゆれ（送り仮名・「場合には／場合は」など）は正解にしています。</p>' : ''}
        ${mascotSay(okN === res.length ? 'happy' : 'sad', okN === res.length ? 'この〔 〕は全部正解！' : `赤いところは、最後にもう一度出るよ。${t?.tip ?? ''}`)}
        <p><a class="link" href="#blank-${encodeURIComponent(g.key)}">この〔 〕を穴埋めで確認 ›</a></p>
        <button class="btn btn-primary" id="fnext">${queue.length ? '次へ' : '結果を見る'}</button>`;
      document.getElementById('fnext').addEventListener('click', () => { show(); });
      document.getElementById('fnext').focus({ preventScroll: true });
    });
  };
  const finish = () => {
    // 次に出す日は、各語句の1回目の答え合わせのときに保存ずみ
    const firstOk = Object.values(firstTry).filter(Boolean).length;
    view.innerHTML = `
      <p class="crumb"><a class="link" href="#today">今日</a> › ミス直し</p>
      <div class="score"><b>${firstOk}</b><span>/ ${total} 語句を1回目で正解</span></div>
      ${mascotSay(firstOk === total ? 'party' : 'happy', `ミス直し完了！${grad ? `${countJa(grad)}が卒業したよ。` : ''}1回目でまちがえた語句は明日、正解した語句は3日後・7日後にもう一度出ます。3回続けて1回目で正解すると卒業です。`)}
      <div class="form-actions spaced"><a class="btn btn-primary" href="#today">今日の画面へ</a><a class="btn" href="#mistakes">クセ分析を見る</a></div>`;
  };
  show();
}

// ---------- 画面: クセ分析 ----------

function renderMistakes() {
  const st = mistakeStats(data.mistakes);
  const today = localToday();
  if (!st.total) {
    view.innerHTML = `<h2>クセ分析</h2>
      <p class="empty">まだミスの記録がありません。全文書きで答え合わせをすると、書けなかった語句が自動で記録されます。</p>
      ${mascotSay('normal', '全文書きをすると、どこで間違えやすいかをここで分析できるよ。')}`;
    return;
  }
  const top = st.byType[0];
  const max = Math.max(...st.byType.map((t) => t.count));
  const recent = [...data.mistakes].sort((a, b) => (a.last < b.last ? 1 : -1)).slice(0, 20);
  view.innerHTML = `
    <h2>クセ分析</h2>
    <section class="summary">
      <div><b class="big">${st.total}</b><span>記録したミス</span></div>
      <div><b class="big">${dueMistakes(data.mistakes, today).length}</b><span>今日のミス直し</span></div>
      <div><b class="big">${st.graduated}</b><span>卒業した語句</span></div>
    </section>
    ${mascotSay('normal', `いちばん多いのは「${top.label}」のミスだね（${Math.round((top.count / st.total) * 100)}%）。${top.tip}`)}
    <h3>ミスの種類</h3>
    <ul class="bars">${st.byType
      .map(
        (t) => `<li><span class="bar-label">${esc(t.label)}</span>
        <span class="bar"><span class="t-${t.id}" style="width:${Math.round((t.count / max) * 100)}%"></span></span>
        <span class="bar-num">${t.count}</span></li>`,
      )
      .join('')}</ul>
    <details class="howto"><summary>種類ごとの覚え方</summary>
      <dl class="tips-list">${st.byType.map((t) => `<dt>${esc(t.label)}</dt><dd>${esc(t.tip)}</dd>`).join('')}</dl>
    </details>
    <h3>ミスが多い問題</h3>
    <ul class="list">${st.byProblem
      .slice(0, 5)
      .map((p) => `<li><a class="pchip st-${statusOf(p.key)}" href="#prob-${encodeURIComponent(p.key)}"><span class="no">${esc(p.key)}</span>${esc(problemName(p.key))}<span class="count">${p.count}件</span></a></li>`)
      .join('')}</ul>
    <h3>最近のミス</h3>
    <ul class="mistake-list">${recent
      .map(
        (m) => `<li><span class="mtype t-${m.types[0]}">${esc(typeOf(m.types[0]).label)}</span>
        <span class="no">${esc(m.no)}</span>
        <span class="mctx">…${esc(m.before)}<b class="ok">${esc(m.answer || '（なし）')}</b>${esc(m.after)}…</span>
        ${m.wrote ? `<span class="mwrote">あなた：${esc(m.wrote)}</span>` : ''}
        <span class="hint">${m.done ? (m.card ? '卒業' : '分析のみ') : `次のミス直し：${fmtDue(m.next, today)}`}${m.count > 1 ? `・${m.count}回` : ''}</span></li>`,
      )
      .join('')}</ul>
  `;
}


// ---------- 答案の履歴 ----------

/** 条文の引用の確認（点数・ミスノートには入れない）。本文に引用がなければ何も出さない */
function refCheckHtml(text, written) {
  const refs = checkRefs(text, written);
  if (!refs.length) return '';
  const ok = refs.filter((r) => r.ok).length;
  return `<div class="refcheck"><span class="rc-h">条文の引用 ${ok}/${refs.length}<small>（点数・ミスノートには入れません）</small></span>${refs
    .map((r) => `<span class="rc ${r.ok ? 'ok' : 'ng'}">${r.ok ? '○' : '×'} ${esc(r.ref)}</span>`)
    .join('')}</div>`;
}

/** 理論ごとの答案の履歴（新しい順）。押すと、その答案の答え合わせを開く */
function answerHistoryHtml(it) {
  // 一致率は、今の判定のルールで計算し直して表示する（番号の書き方などのルールを直したときに、過去の答案もそろうように）
  const list = data.answers
    .filter((a) => a.itemId === it.id)
    .reverse()
    .map((a) => ({ ...a, score: diffChars(it.text, a.text).score }));
  if (!list.length) return '';
  const fmt = (a) => {
    const [, m, d] = a.date.split('-').map(Number);
    const t = a.at ? new Date(a.at) : null;
    return `${m}/${d}${t ? ` ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}` : ''}`;
  };
  const scores = [...list].reverse().map((a) => a.score);
  return `
    <section class="history">
      <h3>答案の履歴（直近${list.length}回）</h3>
      <p class="trend">${scores.map((v, i) => `<span class="${i === scores.length - 1 ? 'now' : ''}">${v}%</span>`).join('<span class="arrow">→</span>')}</p>
      ${list
        .map(
          (a) => `<details class="answer-past">
          <summary><span class="when">${fmt(a)}</span><span class="pct">${a.score}%</span><span class="len">${[...a.text.replace(/\s/g, '')].length}字</span></summary>
          ${refCheckHtml(it.text, a.text)}
          <p class="legend"><span class="d-missing">抜け・誤り</span><span class="d-extra">余分</span></p>
          <div class="theory diff small">${diffForDisplay(it.text, a.text)
            .map((o) => (o.type === 'plain' ? esc(o.text) : `<span class="d-${o.type}">${esc(o.text)}</span>`))
            .join('')}</div>
        </details>`,
        )
        .join('')}
      <p class="hint">理論ごとに新しい${5}回分を、この端末に保存しています。</p>
    </section>`;
}

// ---------- 画面: データ ----------

function renderData() {
  const total = Object.values(data.states).reduce((n, s) => n + (s.history?.length ?? 0), 0);
  const lv = levelInfo();
  view.innerHTML = `
    <h2>見た目とキャラクター</h2>
    <p class="hint">この端末だけの設定です。理論や学習記録には影響しません。</p>
    <h3>見た目</h3>
    <div class="skin-picks" role="group" aria-label="見た目">
      ${SKINS.map((k) => `<button type="button" class="skin-pick" data-skin="${k.id}" aria-pressed="${prefs.skin === k.id}"><span class="dot" style="background:${k.color}"></span>${esc(k.name)}</button>`).join('')}
    </div>
    <h3>キャラクター</h3>
    <div class="chara-picks" role="group" aria-label="キャラクター">
      ${Object.entries(CHARACTERS)
        .map(
          ([id, c]) => `<button type="button" class="chara-pick" data-chara="${id}" aria-pressed="${prefs.chara === id}">
        ${c.draw('normal')}<b>${esc(c.name)}</b><span>${esc(c.about)}</span></button>`,
        )
        .join('')}
      <button type="button" class="chara-pick none" data-chara="none" aria-pressed="${prefs.chara === 'none'}"><b>表示しない</b><span>キャラクターを出さずに使う</span></button>
    </div>
    <h3>1日に新しく覚える理論の数</h3>
    <div class="form-row-inline">
      <label for="new-per-day" class="sr-only">1日に新しく覚える理論の数</label>
      <select id="new-per-day">${[0, 1, 2, 3, 4, 5, 6, 8, 10].map((n) => `<option value="${n}" ${prefs.newPerDay === n ? 'selected' : ''}>${n}つ</option>`).join('')}</select>
      <span class="hint">今日の範囲に入れる新しい理論の数です。変えると、今日の範囲もすぐに選び直します。</span>
    </div>
    <p class="hint">学習 ${Object.values(data.states).reduce((n, x) => n + (x.history?.length ?? 0), 0)} 回・クイズ正解 ${data.stats.quizCorrect ?? 0} 問で、いまのレベルは Lv.${lv.level}（次まで ${lv.toNext} EXP）です。</p>
    <h2>データ</h2>
    <p>理論と学習記録は、この端末のブラウザの中だけに保存されています。機種変更やブラウザのデータ削除に備えて、ときどきバックアップを書き出してください。</p>
    <p class="hint">登録済みの理論: ${data.items.length} 件 / 学習記録: ${total} 回 / 答案の履歴: ${data.answers.length} 件（約${Math.ceil(JSON.stringify(data.answers).length / 1024)}KB）</p>
    <div class="form-actions">
      <button class="btn btn-primary" id="export">バックアップを書き出す</button>
      <label class="btn" for="import">バックアップを読み込む</label>
      <input type="file" id="import" accept="application/json,.json" hidden>
    </div>
    <p class="hint">読み込むと、今のデータは読み込んだ内容に置き換わります。</p>
    <h3>付録データ（出題分析・体系表・関連・クイズ）</h3>
    ${
      data.guide
        ? `<p class="hint">読み込み済み：${Object.keys(data.guide.problems).length} 問題、クイズ ${data.guide.quizzes.length} 種類（第${data.guide.latestExam}回までの出題分析）</p>`
        : '<p class="hint">まだ読み込んでいません。付録データのファイル（JSON）を読み込むか、中身を下に貼り付けてください。</p>'
    }
    ${
      data.schedule
        ? `<p class="hint">学習スケジュール：読み込み済み（${Object.keys(data.schedule.days).length}日分、${esc(data.schedule.updated)} 時点）。今日の範囲はこのスケジュールのとおりになります。</p>`
        : '<p class="hint">学習スケジュール（shohizei-schedule）のファイルも同じボタンで読み込めます。</p>'
    }
    <div class="form-actions">
      <label class="btn" for="guide-file">付録データ・学習スケジュールを読み込む</label>
      <input type="file" id="guide-file" accept="application/json,.json,.txt" hidden>
      ${data.guide ? '<button class="btn btn-danger" id="guide-del">付録データを外す</button>' : ''}
    </div>
    <details class="howto"><summary>中身を貼り付けて読み込む</summary>
      <label for="guide-text" class="sr-only">付録データ</label>
      <textarea id="guide-text" rows="5" placeholder='{"kind":"shohizei-guide", …}'></textarea>
      <div class="form-actions spaced"><button class="btn btn-primary" id="guide-paste">貼り付けた内容を読み込む</button></div>
    </details>
    ${
      data.items.some(isUntouchedSample)
        ? `<h3>サンプル</h3>
           <p class="hint">最初から入っている条文のサンプル（番号 0-1・0-2）を、学習記録ごと削除します。</p>
           <button class="btn btn-danger" id="del-samples">サンプルを削除</button>`
        : ''
    }
  `;
  document.getElementById('new-per-day').addEventListener('change', (e) => {
    prefs.newPerDay = Number(e.target.value);
    savePrefs();
    refillPlan(localToday());
    toast(`1日に新しく覚える数を${prefs.newPerDay}つにしました`);
  });
  view.querySelectorAll('.skin-pick').forEach((b) =>
    b.addEventListener('click', () => {
      prefs.skin = b.dataset.skin;
      savePrefs();
      applySkin();
      renderData();
    }),
  );
  view.querySelectorAll('.chara-pick').forEach((b) =>
    b.addEventListener('click', () => {
      prefs.chara = b.dataset.chara;
      savePrefs();
      renderData();
      const c = chara();
      toast(c ? `${c.name}がいっしょに勉強します` : 'キャラクターを表示しません');
    }),
  );
  const loadGuide = (text) => {
    try {
      const json = JSON.parse(text);
      if (json?.kind === 'shohizei-schedule') {
        data.schedule = validateSchedule(json);
        const r = seedFromSchedule(data.items, data.states, data.schedule.progress);
        data.states = r.states;
        data.plan = null;
        persist();
        toast(`学習スケジュールを読み込みました（${Object.keys(data.schedule.days).length}日分、復習の記録 ${r.seeded} 件を引き継ぎ）`);
        go('#today');
        return;
      }
      data.guide = validateGuide(json);
      persist();
      toast(`付録データを読み込みました（${Object.keys(data.guide.problems).length} 問題）`);
      go('#map');
    } catch (err) {
      toast(err instanceof SyntaxError ? 'JSON として読み取れませんでした。' : err.message);
    }
  };
  document.getElementById('guide-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) loadGuide(await file.text());
  });
  document.getElementById('guide-paste').addEventListener('click', () => loadGuide(document.getElementById('guide-text').value));
  let guideArmed = false;
  document.getElementById('guide-del')?.addEventListener('click', (e) => {
    if (!guideArmed) {
      guideArmed = true;
      e.target.textContent = 'もう一度押すと外します';
      return;
    }
    data.guide = null;
    persist();
    toast('付録データを外しました');
    renderData();
  });
  document.getElementById('del-samples')?.addEventListener('click', () => {
    const removed = new Set(data.items.filter(isUntouchedSample).map((it) => it.id));
    data.items = data.items.filter((it) => !removed.has(it.id));
    for (const id of removed) delete data.states[id];
    persist();
    toast('サンプルを削除しました');
    renderData();
  });
  document.getElementById('export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `shohizei-riron-${localToday()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  document.getElementById('import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      data = validateBackup(JSON.parse(await file.text()));
      if (!data.quizScores) data.quizScores = {};
      if (!data.stats) data.stats = { quizCorrect: 0 };
      persist();
      toast(`${data.items.length} 件の理論を読み込みました`);
      go('#list');
    } catch (err) {
      toast(err instanceof SyntaxError ? 'JSON ファイルとして読み取れませんでした。' : err.message);
    }
  });
}

// ---------- 画面の切り替え ----------

// ---------- 画面: 出だしクイズ ----------

function renderOpening() {
  const today = localToday();
  const crumb = `<p class="crumb"><a class="link" href="#quiz">クイズ一覧</a> › 出だしクイズ</p>`;
  const queue = pickOpenings(applyFilter(data.items, filter), data.states, data.openings, today);
  if (!queue.length) {
    view.innerHTML = `${crumb}<h2>出だしクイズ</h2>
      <p>今出せる理論がありません。理論を一度学習する（穴埋め・全文書きなど）と、ここに出るようになります。今日○にした理論は、今日はもう出ません。</p>
      ${filter.theme !== 'all' || filter.rank !== 'all' ? '<p class="hint">一覧画面の絞り込みがかかっています。「すべて」に戻すと増えるかもしれません。</p>' : ''}
      <a class="btn" href="#quiz">クイズ一覧へ</a>`;
    return;
  }
  const total = queue.length;
  const retried = new Set();
  let done = 0;
  let firstOk = 0;
  const wrong = [];

  const show = () => {
    const it = queue[0];
    if (!it) return finish();
    const op = openingOf(it.text);
    const head = stripMarks(op.head);
    const rest = stripMarks(op.sentence).slice(head.length);
    window.scrollTo(0, 0);
    view.innerHTML = `${crumb}
      <div class="quiz-progress">${Math.min(done + 1, total)} / ${total}${retried.has(it.id) ? '　（もう一度）' : ''}</div>
      <div class="op-q">
        <span class="no">${esc(it.no)}</span>
        <b class="op-title">${esc(it.title)}</b>
        ${op.lead.length ? `<p class="op-lead">${op.lead.map(esc).join('<br>')}<br>↓ この次の書き出しは？</p>` : '<p class="op-lead">書き出しは？</p>'}
      </div>
      <form id="oform" autocomplete="off">
        <textarea id="oin" class="op-in" rows="2" placeholder="書き出しを書く（声に出すだけでもOK。空のまま「答えを見る」でも大丈夫）"></textarea>
        <div class="form-actions">
          <button type="button" class="btn" id="ohint">ヒント</button>
          <button type="submit" class="btn btn-primary" id="oshow">答えを見る</button>
        </div>
        <p class="hint" id="ohinttext" hidden>最初の文字：<b>${esc([...head].slice(0, 3).join(''))}</b>${'〇'.repeat(Math.max(0, Math.min(12, [...head].length - 3)))}</p>
      </form>
      <div id="ores"></div>`;
    const inp = document.getElementById('oin');
    document.getElementById('ohint').addEventListener('click', () => (document.getElementById('ohinttext').hidden = false));
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        reveal();
      }
    });
    document.getElementById('oform').addEventListener('submit', (e) => {
      e.preventDefault();
      reveal();
    });
    let revealed = false;
    function reveal() {
      if (revealed) return;
      revealed = true;
      inp.readOnly = true;
      document.getElementById('oshow').hidden = true;
      document.getElementById('ohint').hidden = true;
      const typed = inp.value.trim();
      const j = typed ? judgeOpeningInput(op, typed) : null;
      document.getElementById('ores').innerHTML = `
        <div class="theory op-ans"><b class="op-head">${esc(head)}</b><span class="op-rest">${esc(rest)}</span></div>
        ${
          j
            ? `<p><span class="rv rv-${j.v}">${RECALL_MARK[j.v]}</span>${j.v === 'ok' ? '書いたところまで合っています' : j.v === 'near' ? 'おしい' : 'ちがうところがあります'}</p>
              ${j.v === 'ok' ? '' : `<p class="legend"><span class="d-missing">抜け・誤り</span><span class="d-extra">余分</span></p>
              <div class="theory diff small">${diffForDisplay(j.shown, typed).map((o) => (o.type === 'plain' ? esc(o.text) : `<span class="d-${o.type}">${esc(o.text)}</span>`)).join('')}</div>`}`
            : '<p class="hint">自分で思い出した書き出しと比べて、言えたかどうかを選んでください。</p>'
        }
        <p class="hint">太字の部分（最初の「、」まで）が言えたら○です。×なら、太字を声に出して1回読んでから進みましょう。</p>
        <div class="form-actions">
          <button class="btn ${!j || j.v === 'ok' ? 'btn-primary' : ''}" id="ook">○ 言えた</button>
          <button class="btn ${j && j.v !== 'ok' ? 'btn-primary' : ''}" id="ong">× 言えなかった</button>
        </div>
        <p><a class="link" href="#blank-${encodeURIComponent(it.id)}">この理論の穴埋めへ ›</a></p>`;
      const answer = (ok) => {
        const first = !retried.has(it.id);
        applyOpeningResult(data.openings, it.id, ok, today);
        persist();
        queue.shift();
        if (first) {
          done++;
          if (ok) firstOk++;
          else wrong.push(it);
        }
        // ×のものは、このラウンドの最後にもう一度だけ出す
        if (!ok && first) {
          retried.add(it.id);
          queue.push(it);
        }
        show();
      };
      document.getElementById('ook').addEventListener('click', () => answer(true));
      document.getElementById('ong').addEventListener('click', () => answer(false));
      document.getElementById(!j || j.v === 'ok' ? 'ook' : 'ong').focus({ preventScroll: true });
    }
  };

  const finish = () => {
    saveScore('opening', firstOk, total);
    window.scrollTo(0, 0);
    view.innerHTML = `${crumb}
      <div class="score"><b>${firstOk}</b><span>/ ${total} 問　1回目で言えた</span></div>
      ${mascot(firstOk === total ? 'party' : firstOk / total >= 0.7 ? 'happy' : 'sad', 'end', { correct: firstOk, total })}
      ${
        wrong.length
          ? `<h3>言えなかった書き出し</h3><ul class="wrong-list">${wrong
              .map((it) => `<li><p><span class="no">${esc(it.no)}</span> ${esc(it.title)}</p><p class="hint">${esc(stripMarks(openingOf(it.text).head))}</p></li>`)
              .join('')}</ul><p class="hint">×のものは、次にこのクイズを開いたときに先に出ます。</p>`
          : '<p>全部言えました。</p>'
      }
      <div class="form-actions spaced"><button class="btn btn-primary" id="again">次の${OPENING_PER_ROUND}問</button><a class="btn" href="#quiz">クイズ一覧へ</a></div>`;
    document.getElementById('again').addEventListener('click', () => route());
  };
  show();
}

function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'today';
  const [name, ...rest] = h.split('-');
  const id = rest.join('-');
  const navName = { prob: 'map', tips: 'map', quiznum: 'quiz', quizg: 'quiz', blank: 'today', write: 'today', recall: 'today', fix: 'today', mistakes: 'quiz', opening: 'quiz' }[name] ?? name;
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === navName));
  window.scrollTo(0, 0);
  switch (name) {
    case 'list':
      return renderList();
    case 'new':
      return renderEdit(null);
    case 'bulk':
      return renderBulk();
    case 'edit':
      return renderEdit(id);
    case 'blank':
      return renderBlank(id);
    case 'write':
      return renderWrite(id);
    case 'recall':
      return renderRecall(id);
    case 'data':
      return renderData();
    case 'map':
      return renderMap();
    case 'prob':
      return renderProblem(id);
    case 'tips':
      return renderTips();
    case 'quiz':
      return renderQuizList();
    case 'quiznum':
      return renderNumberQuiz(id || null);
    case 'quizg':
      return renderGuideQuiz(id);
    case 'fix':
      return renderFix();
    case 'mistakes':
      return renderMistakes();
    case 'opening':
      return renderOpening();
    default:
      return renderToday();
  }
}

window.addEventListener('hashchange', route);
route();
