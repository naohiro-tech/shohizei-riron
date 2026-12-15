// 画面に依存しない計算ロジック（テスト対象）

// ---------- 穴埋め ----------

/**
 * 【】で囲まれた部分を穴にする。
 * 返り値: [{ text, blank }] の配列
 */
export function parseBlanks(text) {
  const segments = [];
  const re = /【([^【】]+)】/g;
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) segments.push({ text: text.slice(last, m.index), blank: false });
    segments.push({ text: m[1], blank: true });
    last = re.lastIndex;
  }
  if (last < text.length) segments.push({ text: text.slice(last), blank: false });
  return segments;
}

/** 【】の印があるか */
export function hasMarks(text) {
  return /【[^【】]+】/.test(text);
}

/** 【】の印を取り除いた本文 */
export function stripMarks(text) {
  return text.replace(/【([^【】]+)】/g, '$1');
}

/** 同じ seed なら同じ結果になる乱数 */
export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * 【】の印がない本文から、読点・句点で区切った語句の一部を自動で穴にする。
 * ratio: 穴にする割合の目安（0〜1）
 */
export function autoBlanks(text, ratio = 0.3, seed = 1) {
  const plain = stripMarks(text);
  const phrases = plain.split(/(?<=[、。\n])/).filter((p) => p.length > 0);
  const rand = seededRandom(seed);
  const segments = [];
  for (const p of phrases) {
    // 区切り記号は穴に含めない
    const m = p.match(/^(.*?)([、。\n]*)$/s);
    const body = m[1];
    const tail = m[2];
    if (body.trim().length >= 4 && rand() < ratio) {
      segments.push({ text: body, blank: true });
    } else if (body) {
      segments.push({ text: body, blank: false });
    }
    if (tail) segments.push({ text: tail, blank: false });
  }
  // 1つも穴がないときは、いちばん長い語句を穴にする
  if (!segments.some((s) => s.blank)) {
    let best = -1;
    segments.forEach((s, i) => {
      if (s.text.trim().length >= 2 && (best < 0 || s.text.length > segments[best].text.length)) best = i;
    });
    if (best >= 0) segments[best].blank = true;
  }
  return mergePlain(segments);
}

function mergePlain(segments) {
  const out = [];
  for (const s of segments) {
    const prev = out[out.length - 1];
    if (prev && !prev.blank && !s.blank) prev.text += s.text;
    else out.push({ ...s });
  }
  return out;
}

/** 穴埋め用の区切りを返す（印があれば印を優先） */
export function blanksFor(text, seed = 1) {
  return hasMarks(text) ? parseBlanks(text) : autoBlanks(text, 0.3, seed);
}

// ---------- 全文書きの答え合わせ ----------

// 法令は「行つた」のように促音・拗音を大きい字で書くため、小さい字は大きい字にそろえて比べる
const SMALL_KANA = { ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お', っ: 'つ', ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', ゎ: 'わ',
  ァ: 'ア', ィ: 'イ', ゥ: 'ウ', ェ: 'エ', ォ: 'オ', ッ: 'ツ', ャ: 'ヤ', ュ: 'ユ', ョ: 'ヨ', ヮ: 'ワ' };

// 条文の引用（例：（法4③一）（令46①二）（法35の2③））は点数・ミスに入れない（比べる文字から外す）。
// 書けたかどうかは checkRefs で別に表示する（「法・令・規と何条か」まで。項・号は見ない）
const REF_INNER = /^[\s、,，・法令規則措別表附第平成年の0-9０-９①-⑳一二三四五六七八九十]+$/;
const REF_DROP = /[①-⑳一二三四五六七八九十]/;

/** かっこの中身が条文の引用か（「令和5年」のような日付は引用ではない） */
function isRefInner(inner) {
  return REF_INNER.test(inner) && /^\s*(法|令(?!和)|規|措|平成)/.test(inner) && /[0-9０-９]/.test(inner);
}

/** 条文の引用の位置 [開きかっこ, 閉じかっこ] の一覧 */
function refSpans(chars) {
  const spans = [];
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] !== '（' && chars[i] !== '(') continue;
    let j = i + 1;
    while (j < chars.length && !'（）()'.includes(chars[j])) j++;
    if (j >= chars.length || (chars[j] !== '）' && chars[j] !== ')')) continue;
    if (isRefInner(chars.slice(i + 1, j).join(''))) spans.push([i, j]);
    i = j;
  }
  return spans;
}

/** 条文の引用を比べる形にする（項・号と空白を外し、全角半角をそろえる）。例：（法4③一）→ 法4 */
function refKey(inner) {
  const c = [...inner];
  return c
    .filter((ch, k) => !REF_DROP.test(ch) && !(ch === 'の' && /[一二三四五六七八九十]/.test(c[k + 1] ?? '')))
    .join('')
    .normalize('NFKC')
    .replace(/[\s、,，・]/g, '');
}

/** 条文の引用（かっこ全体）は比べる文字から外す */
function refDropMask(chars) {
  const drop = new Array(chars.length).fill(false);
  for (const [i, j] of refSpans(chars)) for (let k = i; k <= j; k++) drop[k] = true;
  return drop;
}

/**
 * 全文書きで、本文の条文の引用を書けたか（点数やミスノートには入れない、確認用）。
 * 返り値: [{ ref: '（法4③一）', ok: true }]
 */
export function checkRefs(expected, actual) {
  const pick = (t) => {
    const c = [...stripMarks(String(t ?? ''))];
    return refSpans(c).map(([i, j]) => ({ ref: c.slice(i, j + 1).join(''), key: refKey(c.slice(i + 1, j).join('')) }));
  };
  const wrote = pick(actual).map((r) => r.key);
  return pick(expected).map((r) => {
    const at = wrote.indexOf(r.key);
    if (at >= 0) wrote.splice(at, 1);
    return { ref: r.ref, ok: at >= 0 };
  });
}

/** 1文字を比較用にする（空白と句読点・中黒は消し、全角半角と小さい仮名をそろえる） */
function normChar(c) {
  return c
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/[、。，．,.・･…‥⋯]/g, '')
    .replace(/〔/g, '[')
    .replace(/〕/g, ']')
    .replace(/[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ]/g, (k) => SMALL_KANA[k]);
}

/**
 * 本文（【 】を外したもの）の1文字ごとに、比較用の文字（0文字以上）を返す。
 * 句読点・空白・条文の引用は 0 文字になる。
 */
export function normPieces(text) {
  const chars = [...stripMarks(text)];
  const drop = refDropMask(chars);
  markerDropMask(chars, drop);
  return chars.map((c, k) => (drop[k] ? '' : normChar(c)));
}

/** 行の頭の箇条書きの番号（①、(1)、(イ) など）は比べない。番号を書いたかどうかはミスにしない */
function markerDropMask(chars, drop) {
  for (let i = 0; i < chars.length; i++) {
    if (i > 0 && chars[i - 1] !== '\n') continue;
    let k = i;
    while (k < chars.length && (chars[k] === ' ' || chars[k] === '　')) k++;
    // 番号のすぐあとが「と・の・又は・及び」などなら、文の一部とみなして比べる（「(1)と(2)の場合」など）
    const free = (x) => x >= chars.length || !/[とのにを又及並若]/.test(chars[x]);
    if (/[①-⑳]/.test(chars[k] ?? '') && free(k + 1)) { drop[k] = true; continue; }
    if (chars[k] === '(' || chars[k] === '（') {
      let j = k + 1;
      while (j < chars.length && j - k <= 3 && /[0-9０-９イロハニホヘトチリヌ]/.test(chars[j])) j++;
      if (j > k + 1 && (chars[j] === ')' || chars[j] === '）') && free(j + 1)) for (let x = k; x <= j; x++) drop[x] = true;
      continue;
    }
    // 「1適格請求書…」「2. 年月日」のように、①の代わりに数字だけで番号を書いたもの
    // （「2月以内」「3年」のような数字は比べる）
    let j = k;
    while (j < chars.length && j - k < 2 && /[0-9０-９]/.test(chars[j])) j++;
    if (j > k && j < chars.length && !/[0-9０-９年月日週時分秒歳万億兆千百円％%割倍回人名社個件枚通条項号期以未超カヶか]/.test(chars[j]) && free(j)) {
      if (/[.．、)）]/.test(chars[j])) j++;
      for (let x = k; x < j; x++) drop[x] = true;
    }
  }
}

/** 比較用に正規化する（空白・改行・句読点・条文の引用を除き、全角半角と小さい仮名をそろえる） */
export function normalizeForCompare(text) {
  return normPieces(text).join('');
}

/**
 * 意味が同じ書き方のゆれ（採点に影響しないもの）をそろえる。normalizeForCompare のあとに使う。
 * 「場合には／場合は」「に対して／に対し」、送り仮名（売上げ／売上）、かな書き（又は／または）など。
 * 「又は／若しくは」「及び／並びに」「以上／超」「者／もの」「等」の違いや、数字・時制は意味が変わるのでそろえない。
 */
const EQUIV = [
  [/場合には/g, '場合は'], [/ときには/g, 'ときは'], [/においては/g, 'において'], [/に対して/g, 'に対し'], [/については/g, 'について'],
  [/および/g, '及び'], [/または/g, '又は'], [/もしくは/g, '若しくは'], [/ならびに/g, '並びに'], [/但し/g, 'ただし'],
  [/売上げ/g, '売上'], [/仕入れ/g, '仕入'], [/貸付け/g, '貸付'], [/貸し付け?/g, '貸付'], [/引渡し/g, '引渡'], [/引き渡し?/g, '引渡'],
  [/取り引き/g, '取引'], [/届け出/g, '届出'], [/申し込み?/g, '申込'], [/申込み/g, '申込'], [/引き取/g, '引取'], [/取り扱/g, '取扱'],
  [/差し出/g, '差出'], [/差し引/g, '差引'], [/行な/g, '行'], [/繰り越/g, '繰越'], [/切り捨/g, '切捨'], [/払い戻/g, '払戻'],
  [/申し出/g, '申出'], [/書き換/g, '書換'], [/割り当/g, '割当'], [/受け取/g, '受取'], [/借り入/g, '借入'], [/取り消/g, '取消'],
  [/組み合わせ/g, '組合せ'], [/組合わせ/g, '組合せ'], [/譲り受/g, '譲受'], [/取り決/g, '取決'], [/立て替/g, '立替'], [/積み立/g, '積立'],
  [/見積もり?/g, '見積'], [/見積り/g, '見積'], [/売り上/g, '売上'], [/払い込/g, '払込'], [/振り込/g, '振込'], [/繰り延/g, '繰延'],
];
export function canonText(text) {
  let t = String(text ?? '');
  for (const [re, to] of EQUIV) t = t.replace(re, to);
  return t;
}

/** ミスが「意味が同じ書き方のゆれ」だけか（前後の文ごと比べる）。比較用に正規化した before/answer/wrote/after を使う */
export function isEquivalentMistake(m) {
  const before = String(m.before ?? '');
  const after = String(m.after ?? '');
  const answer = String(m.answer ?? '');
  const wrote = String(m.wrote ?? '');
  if (!answer && !wrote) return false;
  // 何も書けなかった語句はゆれではない（「場合には」の「に」だけ抜けた、のようなものは除く）
  return canonText(before + answer + after) === canonText(before + wrote + after);
}

/**
 * ミス直しで見せる前後の文。本文の中から答えの位置を探し、その文（。か改行まで）をまるごと返す。
 * 見つからないときは記録した前後15文字を返す。返り値: { pre, post, full, start, end }
 *   full=本文の中で見つかった、start/end=【 】を外した本文での答えの位置、answer=本文のままの答え
 */
export function mistakeContext(text, note) {
  const fallback = { pre: note.before ?? '', post: note.after ?? '', full: false };
  if (!text) return fallback;
  const orig = [...stripMarks(text)];
  const pieces = normPieces(text);
  // 比較用の文字の位置 → 本文の位置
  const map = [];
  pieces.forEach((p, k) => {
    for (let x = 0; x < [...p].length; x++) map.push(k);
  });
  const E = pieces.join('');
  const clean = (s) => normalizeForCompare(String(s ?? ''));
  let ans = clean(note.answer);
  if (!ans) return fallback;
  const bef = clean(note.before);
  const aft = clean(note.after);
  const find = (x) => {
    for (const [b, a] of [[bef, aft], [bef.slice(-6), aft.slice(0, 6)], [bef.slice(-6), ''], ['', aft.slice(0, 6)]]) {
      const i = E.indexOf(b + x + a);
      if (i >= 0) return i + b.length;
    }
    const i = E.indexOf(x);
    return i < 0 || E.indexOf(x, i + 1) >= 0 ? -1 : i;
  };
  let at = find(ans);
  if (at < 0) {
    // 古い記録では、行の頭の番号（⑫⑬など）が数字になって答えの端に入っていることがある
    const trimmed = ans.replace(/^\d{1,2}/, '').replace(/\d{1,2}$/, '');
    if (trimmed && trimmed !== ans) {
      at = find(trimmed);
      if (at >= 0) ans = trimmed;
    }
  }
  if (at < 0) return fallback;
  const os = map[at];
  const oe = map[at + ans.length - 1] + 1;
  // かっこの中の「。」では区切らない
  const OPEN = '（(';
  const CLOSE = '）)';
  // 文の頭まで戻る。答えが文の頭にある（前が短い）ときは、1つ前の文も含める（「ただし」「なお」などの接続詞は前の文がないと意味がわからない）
  const backSentence = (from) => {
    let p = from;
    let depth = 0;
    while (p > 0 && orig[p - 1] !== '\n' && from - p < 160) {
      const c = orig[p - 1];
      if (CLOSE.includes(c)) depth++;
      else if (OPEN.includes(c)) depth--;
      else if (c === '。' && depth <= 0) break;
      p--;
    }
    return p;
  };
  let s = backSentence(os);
  if (os - s < 12 && s > 0) {
    const prev = backSentence(s - 1);
    // 前の行が箇条書きの見出しなら、見出しは別に示すので含めない
    if (headLevel(orig.slice(prev, s - 1).join('')) === 99) s = prev;
  }
  let e = oe;
  let depth = 0;
  while (e < orig.length && orig[e] !== '\n' && e - oe < 160) {
    const c = orig[e++];
    if (OPEN.includes(c)) depth++;
    else if (CLOSE.includes(c)) depth--;
    else if (c === '。' && depth <= 0) break;
  }
  return { pre: orig.slice(s, os).join('').trimStart(), post: orig.slice(oe, e).join('').trimEnd(), full: true, start: os, end: oe, path: headingPath(orig, os), answer: orig.slice(os, oe).join('') };
}

// 箇条書きの見出しの階層：(1) → ① → (イ)
const HEAD_LEVELS = [/^[(（][0-9０-９]+[)）]/, /^[①-⑳]/, /^[(（][イロハニホヘトチリヌ][)）]/];
function headLevel(line) {
  const t = line.trim();
  const i = HEAD_LEVELS.findIndex((re) => re.test(t));
  return i < 0 ? 99 : i;
}

/**
 * 本文の位置 pos の行が、どの見出しの下にあるか（例：['(2) 一定の場所（令6①）', '① 船舶', '(イ) 登録のある船舶']）。
 * 箇条書きの中の短い行だけでは何の話かわからないときに、上の見出しを示すのに使う。
 */
export function headingPath(orig, pos) {
  const chars = Array.isArray(orig) ? orig : [...stripMarks(String(orig))];
  let ls = pos;
  while (ls > 0 && chars[ls - 1] !== '\n') ls--;
  let le = pos;
  while (le < chars.length && chars[le] !== '\n') le++;
  let cur = headLevel(chars.slice(ls, le).join(''));
  const before = chars.slice(0, Math.max(0, ls - 1)).join('').split('\n');
  const out = [];
  for (let i = before.length - 1; i >= 0 && cur > 0; i--) {
    const lv = headLevel(before[i]);
    if (lv < cur) {
      out.unshift(before[i].trim());
      cur = lv;
    }
  }
  return out;
}

// 答えの両端につく記号（句読点・かっこ・中黒）と、条文の引用の書き出し（「（令」など）
const EDGE_SYM = /[\s、。，．,.・･…‥⋯()（）「」『』［］\[\]【】〔〕]/;
function trimEdges(str) {
  let a = [...str];
  let changed = true;
  while (changed && a.length) {
    changed = false;
    if (EDGE_SYM.test(a[0])) { a.shift(); changed = true; continue; }
    if (EDGE_SYM.test(a[a.length - 1])) { a.pop(); changed = true; continue; }
    // 末尾が「（令」「（法」のような条文の引用の書き出しなら外す
    const tail = a.slice(-2).join('');
    if (/^[（(][法令規則]$/.test(tail)) { a = a.slice(0, -2); changed = true; }
  }
  return a.join('');
}

/**
 * ミスノートを今の判定のルールで点検し直す（古いルールで記録したミスを直す）。
 *   - 本文の中で答えが見つからないもの、記号だけのものは外す
 *   - 答えを本文のままの形（両端の記号を除く）に直す
 *   - 今のルール（句読点・中黒・項号・箇条書きの番号を比べない）ではミスにならないものは外す
 * 返り値: 点検後のミスノート
 */
export function revalidateMistakes(notes, items) {
  const byId = new Map(items.map((it) => [it.id, it]));
  const out = [];
  for (const n of notes) {
    if (!n.answer) { if (!isTrivialMistake(n)) out.push(n); continue; } // 余分な語句（分析用）
    const it = byId.get(n.itemId);
    if (!it) continue;
    const c = mistakeContext(it.text, n);
    if (!c.full) continue;
    const answer = trimEdges(c.answer);
    if (!/[\p{L}\p{N}]/u.test(answer)) continue;
    const wrote = String(n.wrote ?? '').replace(/^\d{1,2}/, '').replace(/\d{1,2}$/, '');
    const bare = (x) => normalizeForCompare(x).replace(/[()[\]{}「」『』【】]/g, '');
    if (wrote && bare(wrote) === bare(answer)) continue;
    if (answer === n.answer) { out.push(n); continue; }
    // 答えを直し、前後の手がかりも今の形にする
    const E = normalizeForCompare(it.text);
    const key = normalizeForCompare(answer);
    const pre = normalizeForCompare([...stripMarks(it.text)].slice(0, c.start).join(''));
    const at = E.indexOf(key, Math.max(0, pre.length - 5));
    out.push({
      ...n,
      answer,
      before: at >= 0 ? E.slice(Math.max(0, at - 15), at) : n.before,
      after: at >= 0 ? E.slice(at + key.length, at + key.length + 15) : n.after,
    });
  }
  return out;
}

/** ミスノートのうち、句読点や条文の項・号だけのミス（比べなくなったもの）か */
export function isTrivialMistake(note) {
  const a = String(note.answer ?? '');
  // 文字（かな・漢字・英数字）が1つもない＝句読点やかっこなどの記号だけのミス
  // （余分な語句のミスは答えが空なので、書いた語句のほうで判定する）
  if (!a) return !/[\p{L}\p{N}]/u.test(String(note.wrote ?? ''));
  if (!/[\p{L}\p{N}]/u.test(a)) return true;
  // 古い記録では項・号が数字になっている（例：（法4③一）→ 法43一）
  return /^[0-9一二三四五六七八九十の、。]+[)）]?$/.test(a) && /[（(][^）)]*[法令規則][0-9の]*$/.test(String(note.before ?? ''));
}

/**
 * 正解と解答を1文字ずつ比べる（最長共通部分列）。
 * 返り値: { ops: [{ type: 'same'|'missing'|'extra', text }], score: 0〜100 }
 *   missing = 正解にあるのに書けなかった文字
 *   extra   = 正解にない余分な文字
 */
export function diffChars(expected, actual) {
  const a = [...normalizeForCompare(expected)];
  const b = [...normalizeForCompare(actual)];
  const n = a.length;
  const m = b.length;
  if (n === 0) return { ops: m ? [{ type: 'extra', text: b.join('') }] : [], score: m ? 0 : 100 };

  // dp[i][j] = a[i..] と b[j..] の最長共通部分列の長さ
  const width = m + 1;
  const dp = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * width + j] =
        a[i] === b[j]
          ? dp[(i + 1) * width + j + 1] + 1
          : Math.max(dp[(i + 1) * width + j], dp[i * width + j + 1]);
    }
  }

  const ops = [];
  const push = (type, ch) => {
    const last = ops[ops.length - 1];
    if (last && last.type === type) last.text += ch;
    else ops.push({ type, text: ch });
  };
  let i = 0;
  let j = 0;
  let same = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push('same', a[i]);
      same++;
      i++;
      j++;
    } else if (dp[(i + 1) * width + j] >= dp[i * width + j + 1]) {
      push('missing', a[i++]);
    } else {
      push('extra', b[j++]);
    }
  }
  while (i < n) push('missing', a[i++]);
  while (j < m) push('extra', b[j++]);

  // 点数は、意味が同じ書き方のゆれ（場合には／場合は など）をそろえてから数える
  const ca = [...canonText(a.join(''))];
  const cb = [...canonText(b.join(''))];
  const cs = ca.length === n && cb.length === m ? same : lcsLength(ca, cb);
  // 余分な文字も減点する
  const extra = cb.length - cs;
  const score = Math.max(0, Math.round(((cs - extra * 0.5) / ca.length) * 100));
  return { ops, score: Math.min(100, score) };
}

function lcsLength(a, b) {
  let prev = new Uint32Array(b.length + 1);
  let cur = new Uint32Array(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    [prev, cur] = [cur, prev];
  }
  return prev[b.length];
}

/** 一致率から評価の目安を出す（0:× 1:△ 2:○ 3:◎） */
export function gradeFromScore(score) {
  if (score >= 95) return 3;
  if (score >= 80) return 2;
  if (score >= 50) return 1;
  return 0;
}

// ---------- 復習スケジュール ----------

export const GRADES = [
  { value: 0, mark: '×', label: '書けない' },
  { value: 1, mark: '△', label: 'うろ覚え' },
  { value: 2, mark: '○', label: 'だいたい書ける' },
  { value: 3, mark: '◎', label: '完璧' },
];

/** 'YYYY-MM-DD' に日数を足す */
export function addDays(dateStr, days) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** 端末の日付を 'YYYY-MM-DD' で返す */
export function localToday(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function newState() {
  return { reps: 0, interval: 0, ease: 2.3, due: null, lastGrade: null, history: [] };
}

/**
 * 評価から次の復習日を決める。
 *   ×: 今日もう一度（間隔リセット）
 *   △: 明日
 *   ○: 1日 → 3日 → 前回の間隔 × 覚えやすさ
 *   ◎: 2日 → 5日 → 前回の間隔 × 覚えやすさ × 1.3
 */
export function schedule(state, grade, today, mode = 'blank', score = null) {
  const s = { ...newState(), ...state, history: [...(state?.history ?? [])] };
  let interval;
  if (grade === 0) {
    interval = 0;
    s.reps = 0;
    s.ease = Math.max(1.3, s.ease - 0.2);
  } else if (grade === 1) {
    interval = 1;
    s.reps = 0;
    s.ease = Math.max(1.3, s.ease - 0.15);
  } else if (grade === 2) {
    interval = s.reps === 0 ? 1 : s.reps === 1 ? 3 : Math.max(s.interval + 1, Math.round(s.interval * s.ease));
    s.reps += 1;
  } else {
    interval = s.reps === 0 ? 2 : s.reps === 1 ? 5 : Math.max(s.interval + 1, Math.round(s.interval * s.ease * 1.3));
    s.reps += 1;
    s.ease = Math.min(3.0, s.ease + 0.1);
  }
  s.interval = interval;
  s.due = addDays(today, interval);
  s.lastGrade = grade;
  s.history.push({ date: today, grade, mode, ...(score === null ? {} : { score }) });
  return s;
}

/** 今日やる理論（期限が今日以前のもの）と、まだ一度も学習していない理論 */
export function todayQueue(items, states, today) {
  const due = [];
  const fresh = [];
  for (const item of items) {
    const st = states[item.id];
    if (!st || !st.due) fresh.push(item);
    else if (st.due <= today) due.push(item);
  }
  due.sort((x, y) => (states[x.id].due < states[y.id].due ? -1 : states[x.id].due > states[y.id].due ? 1 : 0));
  fresh.sort(compareNo);
  return { due, fresh };
}

/** 理論番号（例: 7-15）を数値として並べる */
export function compareNo(x, y) {
  const px = String(x.no).split(/[-‐－ー]/).map((v) => parseInt(v, 10));
  const py = String(y.no).split(/[-‐－ー]/).map((v) => parseInt(v, 10));
  for (let i = 0; i < Math.max(px.length, py.length); i++) {
    const a = Number.isNaN(px[i]) || px[i] === undefined ? -1 : px[i];
    const b = Number.isNaN(py[i]) || py[i] === undefined ? -1 : py[i];
    if (a !== b) return a - b;
  }
  return String(x.title).localeCompare(String(y.title), 'ja');
}

// ---------- 絞り込みと問題ごとのまとまり ----------

/** 理論番号の先頭（例: 2-10-3 → '2'）。テーマとして使う */
export function themeOf(no) {
  const head = String(no ?? '').split('-')[0];
  return /^\d+$/.test(head) ? head : '';
}

/** 理論番号の先頭2つ（例: 2-10-3 → '2-10'）。問題としてまとめるのに使う */
export function problemOf(no) {
  const parts = String(no ?? '').split('-').filter(Boolean);
  if (parts.length === 0) return '';
  return parts.length >= 2 ? `${parts[0]}-${parts[1]}` : parts[0];
}

/** タイトルの「〔」より前（例: 課税の対象〔1〕国内取引 → 課税の対象） */
export function problemTitle(title) {
  return String(title ?? '').split('〔')[0].trim();
}

/** 登録されているテーマの一覧（数字の順） */
export function themesIn(items) {
  return [...new Set(items.map((it) => themeOf(it.no)).filter(Boolean))].sort((a, b) => a - b);
}

/** テーマとランクで絞り込む。'all' は絞り込まない */
export function applyFilter(items, filter = {}) {
  const theme = filter.theme ?? 'all';
  const rank = filter.rank ?? 'all';
  return items.filter(
    (it) => (theme === 'all' || themeOf(it.no) === theme) && (rank === 'all' || it.rank === rank),
  );
}

/** 番号順に並べて、問題（2-10 など）ごとにまとめる */
export function groupByProblem(items) {
  const groups = [];
  const byKey = new Map();
  for (const it of [...items].sort(compareNo)) {
    const key = problemOf(it.no) || 'その他';
    let g = byKey.get(key);
    if (!g) {
      g = { key, title: problemTitle(it.title), items: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    g.items.push(it);
  }
  return groups;
}

// ---------- まとめて登録 ----------

/**
 * 次の形式のテキストを理論の一覧にする。
 *
 *   # 7-15 仕入税額控除 [A]
 *   本文……
 *
 *   # 7-3 〇〇〇
 *   本文……
 *
 * 見出し行は「#」で始め、番号・タイトル・ランク（[A] [B] [C]、省略すると B）の順に書く。
 * 返り値: { items: [{ no, title, rank, text }], errors: [文字列] }
 */
export function parseBulk(input) {
  const lines = String(input).replace(/\r\n?/g, '\n').split('\n');
  const items = [];
  const errors = [];
  let cur = null;

  const finish = () => {
    if (!cur) return;
    const text = cur.body.join('\n').trim();
    if (text) items.push({ no: cur.no, title: cur.title, rank: cur.rank, text });
    else errors.push(`「${cur.no ? cur.no + ' ' : ''}${cur.title}」に本文がありません。`);
  };

  lines.forEach((line, i) => {
    const h = line.match(/^\s*[#＃]+\s*(.*)$/);
    if (h) {
      finish();
      cur = { ...parseHeading(h[1]), body: [] };
      return;
    }
    if (!cur) {
      if (line.trim()) errors.push(`${i + 1}行目: 最初の「#」の見出しより前に本文があります。`);
      return;
    }
    cur.body.push(line);
  });
  finish();
  return { items, errors };
}

function parseHeading(raw) {
  let s = raw.normalize('NFKC').trim();
  let rank = 'B';
  const r = s.match(/[\[(（【]\s*([ABCabc])\s*[\])）】]\s*$/);
  if (r) {
    rank = r[1].toUpperCase();
    s = s.slice(0, r.index).trim();
  }
  const n = s.match(/^((?:第\s*)?\d+(?:\s*[-‐－ー―の]\s*\d+)*)\s*(.*)$/);
  if (n) {
    const no = n[1].replace(/^第\s*/, '').replace(/\s*[‐－ー―の]\s*/g, '-').replace(/\s+/g, '');
    return { no, title: n[2].trim() || `理論 ${no}`, rank };
  }
  return { no: '', title: s || '（無題）', rank };
}

/**
 * まとめて登録した理論を今の一覧に合わせる。
 * 同じ番号の理論があれば、mode が 'overwrite' なら本文などを置き換え（学習記録は残す）、'skip' なら追加しない。
 * 返り値: { items: 新しい一覧, added, updated, skipped }
 */
export function mergeItems(existing, incoming, mode = 'overwrite', makeId = defaultId) {
  const items = existing.map((it) => ({ ...it }));
  const byNo = new Map(items.filter((it) => it.no).map((it) => [it.no, it]));
  let added = 0;
  let updated = 0;
  let skipped = 0;
  for (const inc of incoming) {
    const hit = inc.no ? byNo.get(inc.no) : null;
    if (hit) {
      if (mode === 'overwrite') {
        Object.assign(hit, { title: inc.title, rank: inc.rank, text: inc.text });
        updated++;
      } else {
        skipped++;
      }
    } else {
      const it = { id: makeId(), ...inc };
      items.push(it);
      if (it.no) byNo.set(it.no, it);
      added++;
    }
  }
  return { items, added, updated, skipped };
}

let idCounter = 0;
function defaultId() {
  idCounter += 1;
  return `t-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

// ---------- バックアップ ----------

/** 読み込んだ JSON が正しい形か確かめ、使える形にして返す */
export function validateBackup(data) {
  if (!data || typeof data !== 'object') throw new Error('ファイルの中身が読み取れません。');
  if (!Array.isArray(data.items)) throw new Error('理論の一覧（items）が見つかりません。');
  const items = data.items.map((it, i) => {
    if (!it || typeof it.text !== 'string' || !it.text.trim()) {
      throw new Error(`${i + 1}件目の理論に本文がありません。`);
    }
    return {
      id: String(it.id ?? `imp-${i}-${Date.now()}`),
      no: String(it.no ?? ''),
      title: String(it.title ?? '（無題）'),
      rank: ['A', 'B', 'C'].includes(it.rank) ? it.rank : 'B',
      text: it.text,
    };
  });
  const states = data.states && typeof data.states === 'object' ? data.states : {};
  let guide = null;
  if (data.guide) {
    try {
      guide = validateGuide(data.guide);
    } catch {
      guide = null;
    }
  }
  const quizScores = data.quizScores && typeof data.quizScores === 'object' ? data.quizScores : {};
  const stats = data.stats && typeof data.stats === 'object' ? { quizCorrect: Number(data.stats.quizCorrect) || 0 } : { quizCorrect: 0 };
  const plan = data.plan && typeof data.plan === 'object' && Array.isArray(data.plan.newIds) ? data.plan : null;
  let schedule = null;
  if (data.schedule) {
    try {
      schedule = validateSchedule(data.schedule);
    } catch {
      schedule = null;
    }
  }
  const mistakes = Array.isArray(data.mistakes) ? data.mistakes.filter((m) => m && m.itemId && Array.isArray(m.types)) : [];
  const answers = Array.isArray(data.answers) ? data.answers.filter((a) => a && a.itemId && typeof a.text === 'string') : [];
  const openings = data.openings && typeof data.openings === 'object' && !Array.isArray(data.openings) ? data.openings : {};
  return { version: 1, items, states, guide, quizScores, stats, plan, schedule, mistakes, answers, openings };
}

// ---------- テーマ名 ----------

/** 理論番号の先頭の数字に対応するテーマ名（消費税法の体系に沿った一般的な分け方） */
export const THEME_NAMES = {
  1: '課税の対象',
  2: '納税義務者',
  3: '資産の譲渡等の時期',
  4: '課税期間',
  5: '納税地',
  6: '課税標準・税率',
  7: '税額控除等',
  8: '申告等',
  9: '雑則・その他',
};

/** 絞り込みボタンなどに出すテーマの名前 */
export function themeLabel(theme) {
  if (theme === '0') return 'サンプル';
  return THEME_NAMES[theme] ? `${theme} ${THEME_NAMES[theme]}` : `テーマ${theme}`;
}

// ---------- 付録データ（出題分析・体系表・関連・クイズ） ----------

/** 読み込んだ付録データを確かめ、使える形にして返す */
/** 各〔 〕の要点（理論番号 → { sum: ひとことで, rows: [[見出し, 内容], …] }） */
function cleanPoints(points) {
  const out = {};
  if (!points || typeof points !== 'object') return out;
  for (const [no, pt] of Object.entries(points)) {
    if (!pt || typeof pt !== 'object') continue;
    const rows = Array.isArray(pt.rows)
      ? pt.rows.filter((r) => Array.isArray(r) && r.length >= 2 && r[1]).map((r) => [String(r[0]), String(r[1])])
      : [];
    if (pt.sum || rows.length) out[no] = { sum: String(pt.sum ?? ''), rows };
  }
  return out;
}

export function validateGuide(g) {
  if (!g || typeof g !== 'object' || g.kind !== 'shohizei-guide') {
    throw new Error('付録データのファイルではありません。');
  }
  const problems = g.problems && typeof g.problems === 'object' ? g.problems : {};
  const clean = {};
  for (const [key, p] of Object.entries(problems)) {
    if (!p || typeof p !== 'object') continue;
    clean[key] = {
      title: String(p.title ?? ''),
      past: Number(p.past) || 0,
      recent: Array.isArray(p.recent) ? p.recent.map(Number).filter(Number.isFinite) : [],
      isNew: Boolean(p.isNew),
      purpose: String(p.purpose ?? ''),
      tips: Array.isArray(p.tips) ? p.tips.map(String) : [],
      related: Array.isArray(p.related)
        ? p.related.filter((r) => r && r.to).map((r) => ({ to: String(r.to), why: String(r.why ?? '') }))
        : [],
      points: cleanPoints(p.points),
    };
  }
  // 関連は片方に書けば両方に表示する
  for (const [key, p] of Object.entries(clean)) {
    for (const r of p.related) {
      const other = clean[r.to];
      if (other && !other.related.some((x) => x.to === key)) other.related.push({ to: key, why: r.why });
    }
  }
  return {
    kind: 'shohizei-guide',
    version: Number(g.version) || 1,
    latestExam: Number(g.latestExam) || 0,
    problems: clean,
    tree: Array.isArray(g.tree) ? g.tree : [],
    quizzes: Array.isArray(g.quizzes) ? g.quizzes.filter((q) => q && q.id && q.type) : [],
  };
}

/** 直近 n 回（最新回を含む）で出題された回数 */
export function recentCount(meta, latestExam, n = 10) {
  if (!meta) return 0;
  return meta.recent.filter((y) => y > latestExam - n && y <= latestExam).length;
}

/** 通算の出題回数 */
export function totalCount(meta) {
  return meta ? meta.past + meta.recent.length : 0;
}

/**
 * 問題ごとの学習状況。
 *   none: 未学習 / weak: ×△が残っている / doing: 学習中 / good: すべて○◎
 */
export function problemStatus(items, states) {
  if (items.length === 0) return 'none';
  const graded = items.map((it) => states[it.id]?.lastGrade).filter((g) => g !== undefined && g !== null);
  if (graded.length === 0) return 'none';
  if (graded.some((g) => g <= 1)) return 'weak';
  if (graded.length === items.length) return 'good';
  return 'doing';
}

// ---------- 数字クイズ（登録した理論から自動で作る） ----------

const HAS_DIGIT = /[0-9０-９]/;

/** 「(2)」「〔1〕」「①」「(イ)」「上記(1)」のような参照は、数字の問題にならないので除く */
const REFERENCE = /^(上記)?\s*([(（]\s*[0-9０-９イロハニホヘ]+\s*[)）]|〔[0-9０-９]+〕|[①-⑳])/;

/**
 * 数字を含む穴（例: 【2月】【1千万円以下】）を取り出す。
 * prompt: その行（答えの穴を［　？　］にしたもの）
 * context: 理論全体（答えの穴だけ隠し、ほかの【 】は外したもの）
 */
export function numberFacts(items) {
  const facts = [];
  for (const it of items) {
    const lines = String(it.text).split('\n');
    lines.forEach((line, li) => {
      const segs = parseBlanks(line);
      segs.forEach((s, i) => {
        const len = [...s.text].length;
        // 式まるごとの長い穴と、参照だけの穴は除く
        if (!s.blank || !HAS_DIGIT.test(s.text) || len > 14 || REFERENCE.test(s.text.trim())) return;
        const line = segs.map((x, j) => (j === i ? '［　？　］' : x.text)).join('');
        const context = lines.map((l, j) => (j === li ? line : stripMarks(l))).join('\n');
        // 短い行や「……」で始まる行は、それだけでは答えられないので前の行も見せる
        const short = [...stripMarks(line)].length < 30 || /^[…・]/.test(line.trim());
        const prompt = short && li > 0 ? `${stripMarks(lines[li - 1])}\n${line}` : line;
        const answer = s.text.replace(/^[\s・･…‥⋯.．]+|[\s・･…‥⋯.．]+$/g, '').replace(/[・･…‥⋯]{2,}/g, '') || s.text;
        facts.push({ itemId: it.id, no: it.no, title: it.title, answer, prompt, context });
      });
    });
  }
  return facts;
}

const KANJI_DIGIT = { 〇: '0', 一: '1', 二: '2', 三: '3', 四: '4', 五: '5', 六: '6', 七: '7', 八: '8', 九: '9' };

/**
 * 記述の答えを比べやすい形にする。
 *   全角半角・空白・カンマをそろえ、漢数字を数字に、「1千万」「1000万」を同じ数にする
 */
export function normalizeNumberText(text) {
  // 「・・・・」「……」のような点線（リーダー）は答えに含めない
  let s = String(text).normalize('NFKC').replace(/[\s,、・･…‥⋯·]/g, '').replace(/^\.+|\.+$/g, '').replace(/\.{2,}/g, '').replace(/[〇一二三四五六七八九]/g, (c) => KANJI_DIGIT[c]);
  // 記号は言葉にそろえる（>1千万円 と 1千万円超 を同じ意味として比べる）
  s = s.replace(/≧/g, '以上').replace(/≦/g, '以下').replace(/>/g, '超').replace(/</g, '未満');
  s = s.replace(/十/g, (m, i) => (/\d/.test(s[i - 1] ?? '') ? '' : '1')); // 「十」は 10 として扱う簡易処理
  return s.replace(/(\d+(?:\.\d+)?)(千|百)?(万|億)?(?=\D|$)/g, (m, n, small, big) => {
    if (!small && !big) return m;
    const v = Number(n) * (small === '千' ? 1000 : small === '百' ? 100 : 1) * (big === '億' ? 1e8 : big === '万' ? 1e4 : 1);
    return String(v);
  });
}

const QUALIFIERS = ['以上', '以下', '超', '未満', '以内', '以後', '以前', '前', '後', '経過'];
const qualifiersOf = (s) => QUALIFIERS.filter((q) => s.includes(q)).sort().join('|');
const numbersOf = (s) => (s.match(/\d+(?:\.\d+)?/g) ?? []).join('|');

/**
 * 記述の答え合わせ。
 *   right: 表記ゆれを除いて一致
 *   close: 数字と「以上・以下・超・未満・以内」などは合っていて、言い回しだけが違う（例: 7年 と 7年間）
 *   wrong: それ以外
 */
export function judgeNumberAnswer(input, answer) {
  const a = normalizeNumberText(input);
  const b = normalizeNumberText(answer);
  if (!a) return 'wrong';
  if (a === b) return 'right';
  if (numbersOf(a) && numbersOf(a) === numbersOf(b) && qualifiersOf(a) === qualifiersOf(b)) return 'close';
  return 'wrong';
}

const SWAPS = [['以上', '超'], ['以下', '未満'], ['以内', '以上'], ['以前', '以後']];
const COMMON_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 10, 15, 24, 30, 50, 100];

/** 4択の間違いの選択肢：数字を少しずらしたものと、「以上⇔超」「以下⇔未満」を入れ替えたもの */
export function numberDistractors(answer, pool = [], rand = Math.random) {
  const ans = String(answer).normalize('NFKC');
  const out = new Set();
  for (const [a, b] of SWAPS) {
    if (ans.includes(a)) out.add(ans.replace(a, b));
    else if (ans.includes(b)) out.add(ans.replace(b, a));
    if (out.size) break;
  }
  const m = ans.match(/\d+(?:\.\d+)?/);
  if (m) {
    const n = Number(m[0]);
    const cands = [n - 1, n + 1, n * 2, n / 2, ...COMMON_NUMBERS]
      .filter((v) => v > 0 && v !== n && Number.isInteger(v) === Number.isInteger(n))
      .sort(() => rand() - 0.5);
    // 近い数を優先する
    cands.sort((x, y) => Math.abs(Math.log(x / n)) - Math.abs(Math.log(y / n)) + (rand() - 0.5) * 0.6);
    for (const v of cands) {
      if (out.size >= 3) break;
      out.add(ans.slice(0, m.index) + String(v) + ans.slice(m.index + m[0].length));
    }
  }
  for (const p of pool) {
    if (out.size >= 3) break;
    const q = String(p).normalize('NFKC');
    if (q !== ans && unitOf(q) === unitOf(ans)) out.add(q);
  }
  out.delete(ans);
  return [...out].slice(0, 3);
}

/** 数字のあとの単位（例: 「2月以内」→「月以内」）。選択肢を似たものにそろえるのに使う */
export function unitOf(text) {
  const s = String(text).normalize('NFKC');
  const m = s.match(/[0-9][^0-9]*$/);
  return m ? m[0].slice(1) : s;
}

/**
 * 数字クイズを作る。
 * 返り値: [{ ...fact, choices: [4つ], answerIndex }]（記述で使うときは choices を使わない）
 */
export function makeNumberQuiz(facts, count = 10, seed = Date.now()) {
  const rand = seededRandom(seed);
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const norm = (s) => String(s).normalize('NFKC');
  const pool = shuffle([...new Set(facts.map((f) => norm(f.answer)))]);
  const seen = new Set();
  const questions = [];
  for (const f of shuffle(facts)) {
    if (questions.length >= count) break;
    if (seen.has(f.prompt)) continue;
    const ans = norm(f.answer);
    const wrong = numberDistractors(ans, pool, rand);
    if (wrong.length < 1) continue;
    seen.add(f.prompt);
    const choices = shuffle([ans, ...wrong]);
    questions.push({ ...f, answer: ans, choices, answerIndex: choices.indexOf(ans) });
  }
  return questions;
}

// ---------- 書く前に思い出す（骨組み・頭文字） ----------

const HEADING = /^\s*(\(\d+\)|（\d+）|[①-⑳]|\([イロハニホヘトチリヌル]\)|[イロハニホヘ](?=\s))\s*(.*)$/;
const LAW_REF = /（(法|令|規|措|国通|平成|令和|所法|法人)[^（）]*）\s*$/;

/** 見出しの階層（(1)=1、①=2、(イ)=3、イ=4） */
function headingLevel(mark) {
  if (/^[(（]\d/.test(mark)) return 1;
  if (/^[①-⑳]/.test(mark)) return 2;
  if (/^\(/.test(mark)) return 3;
  return 4;
}

/**
 * 理論の本文から骨組み（見出しの並び）を取り出す。
 * 【 】を含まない短い行で、(1) ① (イ) イ で始まるものを見出しとみなす。
 * 返り値: [{ level, mark, text }]
 */
export function outlineOf(text) {
  const out = [];
  for (const line of String(text).split('\n')) {
    if (line.includes('【')) continue;
    const m = line.match(HEADING);
    if (!m) continue;
    const body = m[2].replace(LAW_REF, '').trim();
    if (!body || [...body].length > 30) continue;
    out.push({ level: headingLevel(m[1]), mark: m[1], text: body });
  }
  return out;
}

/** キーワードの頭文字だけを見せる文（例: 【資産の譲渡等】→ 資〇〇〇〇〇） */
export function initialsHint(text, seed = 1) {
  return blanksFor(text, seed)
    .map((s) => {
      if (!s.blank) return s.text;
      const chars = [...s.text];
      return chars[0] + '〇'.repeat(Math.max(0, chars.length - 1));
    })
    .join('');
}

// ---------- 思い出す練習（見出し → キーワード） ----------

/**
 * 思い出す練習の答え合わせ。
 * ok: 同じ（句読点・空白・全角半角の違いは無視）、near: おしい（一致率70%以上）、ng: ちがう
 */
export function judgeRecall(answer, input) {
  const a = normalizeForCompare(answer);
  const b = normalizeForCompare(input);
  if (!b) return 'ng';
  if (a === b) return 'ok';
  const { score } = diffChars(answer, input);
  return score >= 70 ? 'near' : 'ng';
}

/** 「〔1〕資産の譲渡・貸付け」→ { label: '〔1〕', title: '資産の譲渡・貸付け' } */
export function splitItemTitle(short) {
  // 〔N〕が先頭でなくても（グループ名が理論のタイトルと違うときなど）、〔N〕のあとを見出しにする
  const m = String(short ?? '').match(/(〔[0-9０-９]+〕)\s*(.*)$/);
  return m && m[2].trim() ? { label: m[1], title: m[2].trim() } : { label: '', title: String(short ?? '').trim() };
}

// ---------- 連続学習日数・経験値 ----------

/** 学習した日が今日（今日まだなら昨日）から何日続いているか */
export function streakDays(states, today) {
  const days = new Set();
  for (const s of Object.values(states)) for (const h of s.history ?? []) days.add(h.date);
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** 経験値：学習1回 10、クイズ正解1問 10。100 ごとにレベルが上がる */
export function expOf(states, quizCorrect = 0) {
  let n = 0;
  for (const s of Object.values(states)) n += s.history?.length ?? 0;
  return (n + quizCorrect) * 10;
}

export function levelOf(exp) {
  return { level: Math.floor(exp / 100) + 1, toNext: 100 - (exp % 100) };
}

// ---------- 今日の範囲（学習プラン）と時間帯 ----------

/** 時間帯：morning（5〜10時）/ day（10〜17時）/ evening（17〜21時）/ night（21〜5時） */
export function timeOfDay(hour) {
  if (hour >= 5 && hour < 10) return 'morning';
  if (hour >= 10 && hour < 17) return 'day';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

/**
 * 今日の範囲を決める。
 *   dueIds: 今日復習する理論、newIds: 新しく覚える理論（fresh の先頭から newPerDay 件）
 */
export function makeDailyPlan(today, dueItems, freshItems, newPerDay = 3) {
  return {
    date: today,
    dueIds: dueItems.map((it) => it.id),
    newIds: freshItems.slice(0, Math.max(0, newPerDay)).map((it) => it.id),
  };
}

/** 今日の範囲のうち、今日学習したもの（記録に今日の日付があるもの）を数える */
export function planProgress(plan, states, today) {
  const ids = [...new Set([...(plan?.dueIds ?? []), ...(plan?.newIds ?? [])])];
  const doneIds = new Set(ids.filter((id) => states[id]?.history?.some((h) => h.date === today)));
  return { total: ids.length, done: doneIds.size, left: ids.length - doneIds.size, doneIds };
}

/**
 * 新しく覚える範囲を短い言葉にする。
 * 例：1-1-1, 1-1-2, 1-1-3 → 「1-1 課税の対象〔1〕〜〔3〕」
 */
export function rangeLabel(items) {
  const groups = groupByProblem(items);
  return groups
    .map((g) => {
      const nums = g.items.map((it) => (String(it.title).match(/〔(\d+)〕/) ?? [])[1]).filter(Boolean);
      if (nums.length === g.items.length && nums.length > 0) {
        const part = nums.length === 1 ? `〔${nums[0]}〕` : `〔${nums[0]}〕〜〔${nums[nums.length - 1]}〕`;
        return `${g.key} ${g.title}${part}`;
      }
      return g.items.map((it) => it.no).join('・');
    })
    .join('、');
}

// ---------- 学習スケジュール（学習記録シートから作ったもの） ----------

/**
 * 学習スケジュールを確かめる。
 * days: { 'YYYY-MM-DD': { learn: ['1-3-1', …], weekly: true|false, lecture, practice, test } }
 * progress: { '1-1': { nos: ['1-1-1', …], learned, last, count, next } }（すでに覚えた理論の記録）
 */
export function validateSchedule(s) {
  if (!s || typeof s !== 'object' || s.kind !== 'shohizei-schedule') throw new Error('学習スケジュールのファイルではありません。');
  const days = {};
  for (const [date, d] of Object.entries(s.days ?? {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !d || typeof d !== 'object') continue;
    days[date] = {
      learn: Array.isArray(d.learn) ? d.learn.map(String) : [],
      weekly: Boolean(d.weekly),
      lecture: String(d.lecture ?? ''),
      practice: String(d.practice ?? ''),
      test: String(d.test ?? ''),
    };
  }
  const progress = {};
  for (const [key, p] of Object.entries(s.progress ?? {})) {
    if (!p || !Array.isArray(p.nos)) continue;
    progress[key] = { nos: p.nos.map(String), learned: p.learned ?? null, last: p.last ?? null, count: Number(p.count) || 0, next: p.next ?? null };
  }
  return { kind: 'shohizei-schedule', source: String(s.source ?? ''), updated: String(s.updated ?? ''), days, progress };
}

/** 日付の差（b - a、日数） */
export function daysBetween(a, b) {
  const t = (d) => Date.UTC(...d.split('-').map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))));
  return Math.round((t(b) - t(a)) / 86400000);
}

/**
 * 学習記録シートの「覚えた日・最後に復習した日・次の復習日」を、アプリの復習の記録に引き継ぐ。
 * アプリにすでに記録がある理論はそのままにする。返り値: { states, seeded }
 */
export function seedFromSchedule(items, states, progress) {
  const out = { ...states };
  let seeded = 0;
  for (const p of Object.values(progress)) {
    for (const no of p.nos) {
      const it = items.find((x) => x.no === no);
      if (!it || out[it.id]?.history?.length || !p.learned) continue;
      const history = [{ date: p.learned, grade: 2, mode: 'sheet' }];
      if (p.last && p.last !== p.learned) history.push({ date: p.last, grade: 2, mode: 'sheet' });
      const base = p.last ?? p.learned;
      out[it.id] = {
        reps: p.count,
        interval: p.next ? Math.max(1, daysBetween(base, p.next)) : 1,
        ease: 2.3,
        due: p.next ?? addDays(base, 1),
        lastGrade: 2,
        history,
      };
      seeded++;
    }
  }
  return { states: out, seeded };
}

/** 最初に覚えた日が、今日の前の6日間（今週）に入る理論 */
export function learnedThisWeek(items, states, today) {
  const from = addDays(today, -6);
  return items.filter((it) => {
    const h = states[it.id]?.history;
    if (!h?.length) return false;
    const first = h.map((x) => x.date).sort()[0];
    return first >= from && first < today;
  });
}

/** 数を「3つ」「12個」のように言う（10以上は「つ」を使わない） */
export function countJa(n) {
  return n >= 1 && n <= 9 ? `${n}つ` : `${n}個`;
}

// ---------- ミスノート（全文書きで書けなかった語句）とクセ分析 ----------

/** ミスの種類（上ほど優先して主な種類にする） */
export const MISTAKE_TYPES = [
  { id: 'number', label: '数字・期間', tip: '数字は前後の言葉（「〜を経過した日から」「〜以内」）とセットで覚えます。数字クイズと「数字の横断チェック」で、ほかの理論の数字と並べて確認しましょう。' },
  { id: 'boundary', label: '以上・以下など', tip: '境目の言葉は意味で覚えます。以上・以下は「その数を含む」、超・未満は「含まない」。どちらかを理由と一緒に言えるようにします。' },
  { id: 'ending', label: '語尾', tip: '語尾は規定の効果です。「みなす」「することができる」「しなければならない」「適用しない」を、誰の権利か義務かと一緒に覚えます。' },
  { id: 'conjunction', label: '接続詞', tip: '「又は／若しくは」「及び／並びに」は大きいまとまりと小さいまとまりの区別です。並ぶ順番ごと覚えましょう。' },
  { id: 'scope', label: '除く・含む', tip: '「〜を除く」「〜を含む」は主語や対象の範囲を決める大事な部分です。何が除かれるのかを先に確認してから書きます。' },
  { id: 'paren', label: 'かっこ書き', tip: 'かっこの中は抜けやすい部分です。まず骨組み（かっこ外）を書けるようにし、次にかっこ書きを足す2段階で覚えます。' },
  { id: 'swap', label: '言葉の取り違え', tip: '似た用語と入れ替わっています（例：資産の譲渡等／課税資産の譲渡等）。用語の定義の違いを関連する理論で確認しましょう。' },
  { id: 'long', label: '長い抜け落ち', tip: '文や項目がまとまって抜けています。「書く前に思い出す」の骨組みヒントで、項目の順番を確認してから書きます。' },
  { id: 'word', label: '言葉の抜け', tip: '1〜2語の抜けです。穴埋めでその語句を重点的に確認します。' },
  { id: 'extra', label: '余分な語句', tip: '条文にない言葉を自分で足しています。条文の言い回しどおりに書く練習をしましょう。' },
];

const ENDING = /(する|しない|される|できる|できない|ならない|なければならない|みなす|いう|限る|とする|ものとする|この限りでない|適用しない|適用されない|免除する|免除されない|控除する|加算する|課さない|課する)$/;

/** ミスの種類を判定する。返り値: [主な種類, …ほかに当てはまる種類] */
export function classifyMistake({ answer, wrote, before, after }) {
  const both = `${answer}${wrote}`;
  const hits = [];
  if (!answer) return ['extra'];
  if (/\d/.test(both)) hits.push('number');
  if (/(以上|以下|超|未満|以内|以後|以前)/.test(both)) hits.push('boundary');
  if (ENDING.test(answer) && /^。/.test(after)) hits.push('ending');
  if (/(又は|若しくは|及び|並びに|かつ)/.test(both)) hits.push('conjunction');
  if (/(除く|除き|含む|含み)/.test(both)) hits.push('scope');
  const open = (before.match(/（/g) ?? []).length - (before.match(/）/g) ?? []).length;
  if (open > 0) hits.push('paren');
  if (wrote) hits.push('swap');
  if (!wrote && [...answer].length >= 10) hits.push('long');
  if (!hits.length) hits.push('word');
  return MISTAKE_TYPES.map((t) => t.id).filter((id) => hits.includes(id));
}

/**
 * 全文書きの答え合わせから、ミス（書けなかった語句）を取り出す。
 * 近いミスは1つにまとめ、【 】のキーワードにかかるときはキーワード全体を答えにする。
 * 返り値: [{ answer, wrote, before, after, types }]
 */
export function extractMistakes(text, actual) {
  const { ops } = diffChars(text, actual);
  const E = normalizeForCompare(text);
  // キーワード（【 】）の位置
  const keys = [];
  let pos = 0;
  for (const seg of parseBlanks(text)) {
    const n = normalizeForCompare(seg.text);
    if (seg.blank) keys.push([pos, pos + n.length]);
    pos += n.length;
  }
  const keysOk = pos === E.length;
  // ミスの位置を集める
  const events = [];
  let ei = 0;
  for (const o of ops) {
    const len = [...o.text].length;
    if (o.type === 'same') ei += len;
    else if (o.type === 'missing') {
      events.push({ s: ei, e: ei + len });
      ei += len;
    } else events.push({ s: ei, e: ei, extra: o.text });
  }
  // 3文字以内の間隔はまとめる
  const spans = [];
  for (const ev of events) {
    const last = spans[spans.length - 1];
    if (last && ev.s - last.e <= 3) last.e = Math.max(last.e, ev.e);
    else spans.push({ s: ev.s, e: ev.e });
  }
  const chars = [...E];
  // 解答側の文字列を、正解側の範囲 [s, e) について組み立てる
  const wroteIn = (s, e) => {
    let i = 0;
    let out = '';
    for (const o of ops) {
      const len = [...o.text].length;
      if (o.type === 'extra') {
        if (i >= s && i <= e) out += o.text;
        continue;
      }
      [...o.text].forEach((ch, k) => {
        if (o.type === 'same' && i + k >= s && i + k < e) out += ch;
      });
      i += len;
    }
    return out;
  };
  return spans.map((sp) => {
    let { s, e } = sp;
    if (keysOk && e > s) {
      for (const [a, b] of keys) if (a < e && b > s && b - a <= 20) { s = Math.min(s, a); e = Math.max(e, b); }
    }
    if (e > s && e - s < 2 && e < chars.length) e = Math.min(chars.length, s + 2);
    const answer = chars.slice(s, e).join('');
    const wrote = wroteIn(s, e);
    const before = chars.slice(Math.max(0, s - 15), s).join('');
    const after = chars.slice(e, e + 15).join('');
    const m = { answer, wrote: wrote === answer ? '' : wrote, before, after };
    return { ...m, types: classifyMistake(m) };
  }).filter((m) => !isEquivalentMistake(m));
}

/**
 * 穴埋めで「間違えた」印を付けた穴を、ミスノートに入れる形にする（全文書きのミスと同じ形）。
 * segs: blanksFor の結果、wrong: 間違えた穴の番号（穴だけを0から数えたもの）
 */
export function blankMistakes(segs, wrong) {
  const set = new Set(wrong);
  let chars = [];
  const pos = [];
  for (const s of segs) {
    const t = [...normalizeForCompare(s.text)];
    if (s.blank) pos.push([chars.length, chars.length + t.length]);
    chars = chars.concat(t);
  }
  const out = [];
  pos.forEach(([a, b], i) => {
    if (!set.has(i) || b <= a) return;
    const m = { answer: chars.slice(a, b).join(''), wrote: '', before: chars.slice(Math.max(0, a - 15), a).join(''), after: chars.slice(b, b + 15).join('') };
    out.push({ ...m, types: classifyMistake(m) });
  });
  return out;
}

/**
 * ミスノートに追加する。同じ理論・同じ答えのミスはまとめて回数を数え、段階を最初に戻す。
 * カードは次の日から出題する（40文字を超える長い抜けと余分な語句は分析だけに使う）。
 */
export function addMistakes(notes, item, found, today) {
  const out = notes.map((n) => ({ ...n }));
  for (const f of found) {
    if (isTrivialMistake(f) || isEquivalentMistake(f)) continue; // 記号だけ・書き方のゆれだけのミスは記録しない
    const card = Boolean(f.answer) && [...f.answer].length <= 40;
    const hit = out.find((n) => n.itemId === item.id && n.answer === f.answer && f.answer);
    if (hit) {
      Object.assign(hit, { count: hit.count + 1, stage: 0, next: addDays(today, 1), last: today, wrote: f.wrote || hit.wrote, done: false });
      continue;
    }
    out.push({
      id: `m-${today}-${out.length}-${Math.random().toString(36).slice(2, 7)}`,
      itemId: item.id,
      no: item.no,
      answer: f.answer,
      wrote: f.wrote,
      before: f.before,
      after: f.after,
      types: f.types,
      created: today,
      last: today,
      count: 1,
      stage: 0,
      next: card ? addDays(today, 1) : null,
      card,
      done: !card,
    });
  }
  return out;
}

/** 1日に出すミス直しの上限（残りは次の日以降に回す） */
export const FIX_PER_DAY = 20;

/**
 * 今日のミス直し（出題日が来ていて、まだ卒業していないカード）。
 * 1日 max 問まで（今日すでに解いた分も数える）。何度もまちがえている語句から先に出す。
 */
export function dueMistakes(notes, today, max = FIX_PER_DAY) {
  const due = notes.filter((n) => n.card && !n.done && n.next && n.next <= today);
  const doneToday = notes.filter((n) => n.fixed === today).length;
  const room = Math.max(0, max - doneToday);
  return due
    .sort((a, b) => (b.count ?? 1) - (a.count ?? 1) || (a.next < b.next ? -1 : a.next > b.next ? 1 : 0))
    .slice(0, room);
}

/** 上限をこえて、次の日以降に回したミス直しの数 */
export function deferredMistakes(notes, today, max = FIX_PER_DAY) {
  const all = notes.filter((n) => n.card && !n.done && n.next && n.next <= today).length;
  return Math.max(0, all - dueMistakes(notes, today, max).length);
}

/** ミス直しの答え合わせ（空白・全角半角・小さい仮名の違いは無視） */
export function judgeMistake(input, answer, before = '', after = '') {
  // 段落をまたぐ答えは「もの／外国の機関」のように／で区切って入力してよい
  const cut = (x) => normalizeForCompare(String(x).replace(/[/／]/g, ''));
  const a = cut(input);
  if (!a.length) return false;
  const b = cut(answer);
  if (a === b) return true;
  // 意味が同じ書き方のゆれ（場合には／場合は、売上げ／売上 など）は正解にする
  const pre = normalizeForCompare(before);
  const post = normalizeForCompare(after);
  return canonText(pre + a + post) === canonText(pre + b + post);
}

/**
 * ミス直しの結果を記録する（連続再学習）。
 *   その日1回目で正解 → 段階が1つ上がり、次は3日後・7日後。3段階で卒業
 *   1回目でまちがえた → 段階を0に戻し、次の日にもう一度
 */
export function applyMistakeResult(note, firstTryCorrect, today) {
  const n = { ...note, last: today, fixed: today };
  if (firstTryCorrect) {
    n.stage += 1;
    if (n.stage >= 3) {
      n.done = true;
      n.next = null;
    } else n.next = addDays(today, n.stage === 1 ? 3 : 7);
  } else {
    n.stage = 0;
    n.next = addDays(today, 1);
  }
  return n;
}

/** クセ分析：種類ごと・問題ごとの件数（回数で重み付け） */
export function mistakeStats(notes) {
  const byType = Object.fromEntries(MISTAKE_TYPES.map((t) => [t.id, 0]));
  const byProblem = {};
  let total = 0;
  for (const n of notes) {
    const w = n.count ?? 1;
    total += w;
    byType[n.types[0]] = (byType[n.types[0]] ?? 0) + w;
    const key = problemOf(n.no);
    byProblem[key] = (byProblem[key] ?? 0) + w;
  }
  return {
    total,
    byType: MISTAKE_TYPES.map((t) => ({ ...t, count: byType[t.id] })).filter((t) => t.count > 0).sort((a, b) => b.count - a.count),
    byProblem: Object.entries(byProblem).map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count),
    graduated: notes.filter((n) => n.card && n.done).length,
    active: notes.filter((n) => n.card && !n.done).length,
  };
}

/**
 * 全文書きの答え合わせを、本文の改行・記号のまま表示できる形にする。
 * 比べるのは diffChars と同じ（空白・改行・全角半角・小さい仮名の違いは無視）。
 * 返り値: [{ type: 'same'|'missing'|'extra'|'plain', text }]（plain は本文の空白・改行）
 */
export function diffForDisplay(expected, actual) {
  const { ops } = diffChars(expected, actual);
  const orig = [...stripMarks(expected)];
  // 本文の1文字ごとに、比べるときの文字（0文字以上）を対応させる
  const pieces = normPieces(expected).map((p) => [...p]);
  const out = [];
  const push = (type, text) => {
    const last = out[out.length - 1];
    if (last && last.type === type) last.text += text;
    else out.push({ type, text });
  };
  let oi = 0; // 本文の位置
  let used = 0; // 本文の今の文字のうち、すでに対応させた数
  let bad = false; // 今の文字に抜けが含まれるか
  const flushPlain = () => {
    while (oi < orig.length && pieces[oi].length === 0) push('plain', orig[oi++]);
  };
  for (const o of ops) {
    if (o.type === 'extra') {
      flushPlain();
      push('extra', o.text);
      continue;
    }
    for (let k = 0; k < [...o.text].length; k++) {
      flushPlain();
      if (oi >= orig.length) break;
      if (o.type === 'missing') bad = true;
      used++;
      if (used >= pieces[oi].length) {
        push(bad ? 'missing' : 'same', orig[oi]);
        oi++;
        used = 0;
        bad = false;
      }
    }
  }
  flushPlain();
  while (oi < orig.length) push('missing', orig[oi++]);
  return out;
}

// ---------- 答案の履歴 ----------

/** 理論ごとに残す答案の数 */
export const ANSWERS_PER_ITEM = 5;

/** 答案を追加し、理論ごとに新しいものから keep 件だけ残す */
export function addAnswer(answers, entry, keep = ANSWERS_PER_ITEM) {
  const list = [...answers, entry];
  const mine = list.filter((a) => a.itemId === entry.itemId);
  const drop = new Set(mine.slice(0, Math.max(0, mine.length - keep)));
  return list.filter((a) => !drop.has(a));
}

/** 容量が足りないときに、理論ごとに新しいものから keep 件だけ残す */
export function trimAnswers(answers, keep) {
  const count = {};
  const out = [];
  for (const a of [...answers].reverse()) {
    count[a.itemId] = (count[a.itemId] ?? 0) + 1;
    if (count[a.itemId] <= keep) out.push(a);
  }
  return out.reverse();
}

// ---------- 出だしクイズ（タイトル → 最初の1文） ----------

/** かっこの中の「。」では切らずに、最初の1文（「。」まで）を返す */
function firstSentence(line) {
  let depth = 0;
  const chars = [...line];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === '（' || c === '(') depth++;
    else if ((c === '）' || c === ')') && depth > 0) depth--;
    else if (c === '。' && depth === 0) return chars.slice(0, i + 1).join('');
  }
  return line;
}

/**
 * 理論の出だし。本文の前にある見出し行（(1) 課税の対象（法4①） など）は lead に入れ、
 * 最初の本文の行の1文目を sentence にする（【 】は残す）。
 */
export function openingOf(text) {
  const lead = [];
  for (const raw of String(text ?? '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(HEADING);
    if (m && !line.includes('【') && [...m[2].replace(LAW_REF, '').trim()].length <= 30) {
      lead.push(line);
      continue;
    }
    const sentence = firstSentence(m ? `${m[2]}` : line).trim();
    return { lead, sentence, head: firstClause(sentence) };
  }
  return { lead, sentence: '', head: '' };
}

/** 1文の出だし（かっこの外の最初の「、」まで。短すぎるときは次の「、」まで） */
function firstClause(sentence) {
  let depth = 0;
  let plain = 0;
  const chars = [...sentence];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === '（' || c === '(') depth++;
    else if ((c === '）' || c === ')') && depth > 0) depth--;
    if (c !== '【' && c !== '】') plain++;
    if (c === '、' && depth === 0 && plain >= 8) return chars.slice(0, i + 1).join('');
  }
  return sentence;
}

/** 出だしの答え合わせ。書き方のゆれはそろえてから比べる（ok / near / ng） */
export function judgeOpening(answer, input) {
  return judgeRecall(canonText(normalizeForCompare(stripMarks(answer))), canonText(normalizeForCompare(input)));
}

/**
 * 書いたところまでで判定する。出だし（head）より短く書いたら head と、長く書いたら1文の同じ長さまでと比べる。
 * 返り値 { v: ok|near|ng, target: 比べた正解（【 】なし） }
 */
export function judgeOpeningInput(op, input) {
  const sentence = canonText(normalizeForCompare(stripMarks(op.sentence)));
  const head = canonText(normalizeForCompare(stripMarks(op.head)));
  const inp = canonText(normalizeForCompare(input));
  if (!inp) return { v: 'ng', target: stripMarks(op.head) };
  const len = Math.max([...head].length, [...inp].length);
  const target = [...sentence].slice(0, len).join('');
  // 画面に出す正解：もとの書き方のまま、比べた長さのところまで
  const raw = [...stripMarks(op.sentence)];
  let shown = '';
  let n = 0;
  for (const c of raw) {
    if (n >= len) break;
    shown += c;
    n += [...canonText(normalizeForCompare(shown))].length - n;
  }
  return { v: judgeRecall(target, inp), target, shown };
}

export const OPENING_PER_ROUND = 10;

/**
 * 出だしクイズに出す理論を選ぶ。覚えた（一度でも学習した）理論が対象。
 * 前回×のもの → まだ出していないもの → 前に出した日が古いもの の順。今日もう○にしたものは出さない。
 */
export function pickOpenings(items, states, openings, today, n = OPENING_PER_ROUND) {
  const learned = items.filter((it) => states?.[it.id]?.history?.length && openingOf(it.text).sentence);
  const rec = (it) => openings?.[it.id];
  const pool = learned.filter((it) => !(rec(it)?.last === today && rec(it)?.result === 'ok'));
  const rank = (it) => {
    const r = rec(it);
    if (!r) return 1;
    return r.result === 'ng' ? 0 : 2;
  };
  return pool
    .sort((a, b) => rank(a) - rank(b) || String(rec(a)?.last ?? '').localeCompare(String(rec(b)?.last ?? '')) || compareNo(a, b))
    .slice(0, n);
}

/** 出だしクイズの結果を記録する */
export function applyOpeningResult(openings, id, ok, today) {
  const r = openings[id] ?? { ok: 0, ng: 0 };
  openings[id] = { ok: r.ok + (ok ? 1 : 0), ng: r.ng + (ok ? 0 : 1), last: today, result: ok ? 'ok' : 'ng' };
  return openings[id];
}
