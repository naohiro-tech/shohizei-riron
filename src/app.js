import {
  blanksFor,
  stripMarks,
  diffChars,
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
} from './core.js';
import { load, save } from './storage.js';
import { SAMPLES } from './samples.js';

// 中身がサンプルのまま残っている理論か
const isUntouchedSample = (it) => SAMPLES.some((s) => s.id === it.id && s.text === it.text);

let data = load();
const view = document.getElementById('view');

// ---------- 小さな道具 ----------

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const findItem = (id) => data.items.find((it) => it.id === id);

function persist() {
  if (!save(data)) toast('この端末では保存できませんでした。バックアップを書き出してください。');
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
    if (f && typeof f === 'object') return { theme: String(f.theme ?? 'all'), rank: String(f.rank ?? 'all') };
  } catch {
    // 読めなければ絞り込みなし
  }
  return { theme: 'all', rank: 'all' };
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
        ${themes.map((t) => chip('theme', t, t === '0' ? 'サンプル' : `テーマ${t}`)).join('')}
      </div>
      <div class="filter-row" role="group" aria-label="ランク">
        <span class="filter-label">ランク</span>
        ${chip('rank', 'all', 'すべて')}${chip('rank', 'A', 'A')}${chip('rank', 'B', 'B')}${chip('rank', 'C', 'C')}
      </div>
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
  const groups = groupByProblem(fresh);
  const hiddenNote = (shown, total) =>
    isFiltered() && shown < total ? `<p class="hint">絞り込みで ${total - shown} 件を隠しています。</p>` : '';

  view.innerHTML = `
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
                <summary><span class="no">${esc(g.key)}</span><span class="group-title">${esc(g.title)}</span><span class="count">${g.items.length}件</span></summary>
                <ul class="list">${g.items.map((it) => row(it, g.title)).join('')}</ul>
              </details>`,
            )
            .join('')}</div>`
        : `<p class="empty">${all.fresh.length ? 'この条件に合う未学習の理論はありません。' : 'すべての理論を一度は学習済みです。'}</p>`
    }
    ${hiddenNote(fresh.length, all.fresh.length)}
  `;
  bar.bind();
  view.querySelectorAll('details.group').forEach((d) =>
    d.addEventListener('toggle', () => (d.open ? openGroups.add(d.dataset.key) : openGroups.delete(d.dataset.key))),
  );
}

// ---------- 画面: 一覧 ----------

function renderList() {
  const today = localToday();
  const items = applyFilter(data.items, filter);
  const groups = groupByProblem(items);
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
          <tr class="group-row"><th colspan="5" scope="rowgroup"><span class="no">${esc(g.key)}</span> ${esc(g.title)}</th></tr>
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

function bindGrades(it, mode, score = null) {
  view.querySelectorAll('.grade').forEach((btn) =>
    btn.addEventListener('click', () => {
      const grade = Number(btn.dataset.grade);
      const today = localToday();
      data.states[it.id] = schedule(data.states[it.id], grade, today, mode, score);
      persist();
      const due = data.states[it.id].due;
      toast(due === today ? 'もう一度、今日のうちに復習します' : `次の復習は ${fmtDue(due, today)} です`);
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
        ? `<button class="hole" data-i="${n++}" aria-label="穴 ${n}。タップで答えを表示">${esc(s.text)}</button>`
        : esc(s.text),
    )
    .join('');
  view.innerHTML = `
    <div class="study-head">
      <span class="no">${esc(it.no)}</span>
      <h2>${esc(it.title)}</h2>
      <a class="link" href="#write-${encodeURIComponent(it.id)}">全文書きに切り替え</a>
    </div>
    <p class="hint">穴をタップすると答えが見えます。頭の中で答えてからタップしてください。</p>
    <div class="theory">${body}</div>
    <div class="study-tools">
      <button class="btn" id="reveal">すべて表示</button>
      <span class="progress" id="progress">0 / ${n}</span>
    </div>
    <h3>どのくらい覚えていましたか？</h3>
    ${gradeButtons()}
  `;
  const update = () => {
    const shown = view.querySelectorAll('.hole.shown').length;
    document.getElementById('progress').textContent = `${shown} / ${n}`;
  };
  view.querySelectorAll('.hole').forEach((h) =>
    h.addEventListener('click', () => {
      h.classList.toggle('shown');
      update();
    }),
  );
  document.getElementById('reveal').addEventListener('click', () => {
    view.querySelectorAll('.hole').forEach((h) => h.classList.add('shown'));
    update();
  });
  bindGrades(it, 'blank');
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
    <p class="hint">本文を見ずに書いてください。空白や改行、全角と半角の違いは採点で無視します。</p>
    <label for="answer" class="sr-only">解答</label>
    <textarea id="answer" rows="10" placeholder="ここに理論を書く"></textarea>
    <div class="study-tools"><button class="btn btn-primary" id="check">答え合わせ</button></div>
    <div id="result"></div>
  `;
  const answer = document.getElementById('answer');
  answer.focus();
  document.getElementById('check').addEventListener('click', () => {
    const { ops, score } = diffChars(it.text, answer.value);
    const suggested = gradeFromScore(score);
    document.getElementById('result').innerHTML = `
      <div class="score"><b>${score}</b><span>% 一致</span></div>
      <p class="legend"><span class="d-missing">抜け・誤り</span><span class="d-extra">余分</span></p>
      <div class="theory diff">${ops.map((o) => `<span class="d-${o.type}">${esc(o.text)}</span>`).join('')}</div>
      <details><summary>本文を見る</summary><div class="theory">${esc(stripMarks(it.text))}</div></details>
      <h3>評価（目安は ${GRADES[suggested].mark}）</h3>
      ${gradeButtons(suggested)}
    `;
    bindGrades(it, 'write', score);
    document.getElementById('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

// ---------- 画面: データ ----------

function renderData() {
  const total = Object.values(data.states).reduce((n, s) => n + (s.history?.length ?? 0), 0);
  view.innerHTML = `
    <h2>データ</h2>
    <p>理論と学習記録は、この端末のブラウザの中だけに保存されています。機種変更やブラウザのデータ削除に備えて、ときどきバックアップを書き出してください。</p>
    <p class="hint">登録済みの理論: ${data.items.length} 件 / 学習記録: ${total} 回</p>
    <div class="form-actions">
      <button class="btn btn-primary" id="export">バックアップを書き出す</button>
      <label class="btn" for="import">バックアップを読み込む</label>
      <input type="file" id="import" accept="application/json,.json" hidden>
    </div>
    <p class="hint">読み込むと、今のデータは読み込んだ内容に置き換わります。</p>
    ${
      data.items.some(isUntouchedSample)
        ? `<h3>サンプル</h3>
           <p class="hint">最初から入っている条文のサンプル（番号 0-1・0-2）を、学習記録ごと削除します。</p>
           <button class="btn btn-danger" id="del-samples">サンプルを削除</button>`
        : ''
    }
  `;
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
      persist();
      toast(`${data.items.length} 件の理論を読み込みました`);
      go('#list');
    } catch (err) {
      toast(err instanceof SyntaxError ? 'JSON ファイルとして読み取れませんでした。' : err.message);
    }
  });
}

// ---------- 画面の切り替え ----------

function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'today';
  const [name, ...rest] = h.split('-');
  const id = rest.join('-');
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === name));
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
    case 'data':
      return renderData();
    default:
      return renderToday();
  }
}

window.addEventListener('hashchange', route);
route();
