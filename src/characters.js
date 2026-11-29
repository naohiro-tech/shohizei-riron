// マスコットキャラクター（すべてオリジナルの絵。SVG で描く）
// 表情: normal（ふつう）/ happy（正解）/ sad（まちがい）/ party（おいわい）

function confetti(colors) {
  const pts = [[14, 18], [104, 14], [22, 44], [98, 40], [10, 74], [110, 70], [30, 8], [90, 6]];
  return pts
    .map(([x, y], i) => `<rect x="${x}" y="${y}" width="6" height="3" rx="1" fill="${colors[i % colors.length]}" transform="rotate(${i * 37} ${x + 3} ${y + 1})"/>`)
    .join('');
}

// ぜいにゃん：朱ペンを持ったねこの税理士見習い
function drawNyan(e) {
  const fur = '#F5A04B', dark = '#D97A26', ink = '#3A2A24';
  const eyes = {
    normal: `<circle cx="47" cy="52" r="4.5" fill="${ink}"/><circle cx="73" cy="52" r="4.5" fill="${ink}"/><circle cx="48.5" cy="50.5" r="1.5" fill="#fff"/><circle cx="74.5" cy="50.5" r="1.5" fill="#fff"/>`,
    happy: `<path d="M41 54 Q47 46 53 54 M67 54 Q73 46 79 54" stroke="${ink}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    sad: `<circle cx="47" cy="54" r="4" fill="${ink}"/><circle cx="73" cy="54" r="4" fill="${ink}"/><path d="M40 46 L52 49 M80 46 L68 49" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/><path d="M78 60 q3 6 0 8 q-3 -2 0 -8z" fill="#6EC6FF"/>`,
    party: `<path d="M41 54 Q47 46 53 54 M67 54 Q73 46 79 54" stroke="${ink}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  }[e];
  const mouth = {
    normal: `<path d="M54 66 Q57 70 60 66 Q63 70 66 66" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    happy: `<path d="M53 66 Q60 76 67 66 Z" fill="#D9463B"/>`,
    sad: `<path d="M54 70 Q60 65 66 70" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
    party: `<path d="M51 65 Q60 80 69 65 Z" fill="#D9463B"/><path d="M56 70 Q60 74 64 70" fill="#FF9AA8"/>`,
  }[e];
  const arms =
    e === 'party'
      ? `<ellipse cx="30" cy="80" rx="7" ry="11" fill="${fur}" transform="rotate(35 30 80)"/><ellipse cx="90" cy="80" rx="7" ry="11" fill="${fur}" transform="rotate(-35 90 80)"/><g transform="translate(60 14)"><circle r="12" fill="none" stroke="#D9463B" stroke-width="3"/><path d="M-6 0 a6 6 0 1 1 6 6" fill="none" stroke="#D9463B" stroke-width="2.5"/></g>`
      : e === 'sad'
        ? `<ellipse cx="38" cy="98" rx="7" ry="10" fill="${fur}"/><ellipse cx="82" cy="98" rx="7" ry="10" fill="${fur}"/>`
        : `<ellipse cx="38" cy="96" rx="7" ry="10" fill="${fur}"/><g transform="rotate(${e === 'happy' ? -35 : -15} 84 92)"><rect x="80" y="70" width="7" height="30" rx="2" fill="#D9463B"/><rect x="80" y="70" width="7" height="6" fill="#FFD3C9"/><path d="M80 100 L83.5 106 L87 100 Z" fill="#3A2A24"/></g><ellipse cx="84" cy="94" rx="7" ry="9" fill="${fur}"/>`;
  return `<svg viewBox="0 0 120 120" role="img" aria-label="ぜいにゃん"><g class="bob">
    ${e === 'party' ? confetti(['#FF5F8A', '#FFB25B', '#1DBF9A', '#5BA8FF']) : ''}
    <ellipse cx="60" cy="112" rx="30" ry="4" fill="rgba(0,0,0,.08)"/>
    <ellipse cx="60" cy="94" rx="28" ry="20" fill="${fur}"/>
    <ellipse cx="60" cy="98" rx="15" ry="12" fill="#FFF3E2"/>
    <circle cx="60" cy="96" r="6" fill="#fff" stroke="#D9463B" stroke-width="1.5"/><text x="60" y="99" font-size="7" text-anchor="middle" fill="#D9463B" font-weight="700">税</text>
    <path d="M30 40 L28 12 L52 28 Z M90 40 L92 12 L68 28 Z" fill="${fur}"/>
    <path d="M33 34 L32 18 L46 28 Z M87 34 L88 18 L74 28 Z" fill="#FFB3B8"/>
    <circle cx="60" cy="54" r="31" fill="${fur}"/>
    <path d="M52 26 l2 8 M60 24 v9 M68 26 l-2 8" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="60" cy="66" rx="15" ry="11" fill="#FFF3E2"/>
    <ellipse cx="39" cy="63" rx="5" ry="3" fill="#FF9AA8" opacity=".7"/><ellipse cx="81" cy="63" rx="5" ry="3" fill="#FF9AA8" opacity=".7"/>
    <path d="M57 61 h6 l-3 3 z" fill="#E97A8B"/>
    <path d="M44 66 h-12 M44 69 l-11 3 M76 66 h12 M76 69 l11 3" stroke="${dark}" stroke-width="1.2" stroke-linecap="round"/>
    ${eyes}${mouth}${arms}
  </g></svg>`;
}

// ホー先生：メガネと角帽のふくろう
function drawOwl(e) {
  const brown = '#8A6A4D', ink = '#1F1B17', navy = '#24366B';
  const eyes = {
    normal: `<circle cx="46" cy="56" r="5" fill="${ink}"/><circle cx="74" cy="56" r="5" fill="${ink}"/><circle cx="47.5" cy="54.5" r="1.6" fill="#fff"/><circle cx="75.5" cy="54.5" r="1.6" fill="#fff"/>`,
    happy: `<path d="M40 58 Q46 51 52 58 M68 58 Q74 51 80 58" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    sad: `<path d="M40 56 h12 M68 56 h12" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><path d="M86 44 q3 5 0 7 q-3 -2 0 -7z" fill="#6EC6FF"/>`,
    party: `<path d="M40 58 Q46 51 52 58 M68 58 Q74 51 80 58" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  }[e];
  const wings =
    e === 'party'
      ? `<path d="M28 74 Q10 50 22 40 Q30 60 38 70 Z M92 74 Q110 50 98 40 Q90 60 82 70 Z" fill="${brown}"/><g transform="translate(96 30) rotate(15)"><rect x="-4" y="-16" width="8" height="32" rx="2" fill="#F5F0E4" stroke="#C9A45C"/><text x="0" y="-4" font-size="7" text-anchor="middle" fill="#C33A2C" font-weight="700" font-family="serif">合</text><text x="0" y="6" font-size="7" text-anchor="middle" fill="#C33A2C" font-weight="700" font-family="serif">格</text></g>`
      : `<path d="M27 70 Q18 92 34 104 Q34 84 38 72 Z M93 70 Q102 92 86 104 Q86 84 82 72 Z" fill="${brown}"/>` +
        (e === 'happy' ? `<path d="M93 72 Q108 66 108 54" stroke="${brown}" stroke-width="7" fill="none" stroke-linecap="round"/>` : '');
  const open = e === 'happy' || e === 'party';
  return `<svg viewBox="0 0 120 120" role="img" aria-label="ホー先生"><g class="bob">
    ${e === 'party' ? confetti(['#C33A2C', '#C9A45C', '#24366B', '#2F6B4F']) : ''}
    <ellipse cx="60" cy="113" rx="28" ry="4" fill="rgba(0,0,0,.08)"/>
    <ellipse cx="60" cy="74" rx="33" ry="38" fill="${brown}"/>
    <ellipse cx="60" cy="86" rx="21" ry="23" fill="#EBDCC2"/>
    <path d="M50 80 l4 4 l4 -4 M62 80 l4 4 l4 -4 M56 92 l4 4 l4 -4" stroke="#B89B78" stroke-width="1.6" fill="none"/>
    <path d="M32 44 L30 26 L44 38 Z M88 44 L90 26 L76 38 Z" fill="${brown}"/>
    <circle cx="46" cy="56" r="14" fill="#F4EAD8"/><circle cx="74" cy="56" r="14" fill="#F4EAD8"/>
    ${eyes}
    <circle cx="46" cy="56" r="12" fill="none" stroke="${navy}" stroke-width="2.5"/><circle cx="74" cy="56" r="12" fill="none" stroke="${navy}" stroke-width="2.5"/><path d="M58 55 h4" stroke="${navy}" stroke-width="2.5"/>
    <path d="M56 66 L64 66 L60 ${open ? 76 : 73} Z" fill="#E8A23A"/>
    ${open ? '<path d="M57 70 L63 70 L60 74 Z" fill="#B5492F"/>' : ''}
    ${wings}
    <path d="M50 110 v4 M54 110 v4 M66 110 v4 M70 110 v4" stroke="#E8A23A" stroke-width="3" stroke-linecap="round"/>
    <path d="M34 28 L60 18 L86 28 L60 38 Z" fill="${navy}"/><rect x="48" y="30" width="24" height="9" fill="${navy}"/><path d="M86 28 v12" stroke="#C9A45C" stroke-width="2"/><circle cx="86" cy="42" r="2.5" fill="#C9A45C"/>
  </g></svg>`;
}

// ミオ先輩：やさしい先輩税理士（女性）
function drawSenpai(e) {
  const hair = '#5B3A2E', hairHi = '#7A5142', skin = '#FFE3CF', ink = '#3A2A24', navy = '#2F3E6B';
  const eyes = {
    normal: `<ellipse cx="50" cy="56" rx="3.6" ry="4.6" fill="${ink}"/><ellipse cx="70" cy="56" rx="3.6" ry="4.6" fill="${ink}"/><circle cx="51.3" cy="54.3" r="1.4" fill="#fff"/><circle cx="71.3" cy="54.3" r="1.4" fill="#fff"/><path d="M45 50 l4 1 M75 50 l-4 1" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>`,
    happy: `<path d="M45 57 Q50 51 55 57 M65 57 Q70 51 75 57" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,
    sad: `<ellipse cx="50" cy="57" rx="3.4" ry="4" fill="${ink}"/><ellipse cx="70" cy="57" rx="3.4" ry="4" fill="${ink}"/><circle cx="51" cy="55.5" r="1.2" fill="#fff"/><circle cx="71" cy="55.5" r="1.2" fill="#fff"/><path d="M45 49 L54 51 M75 49 L66 51" stroke="${hair}" stroke-width="2" stroke-linecap="round"/>`,
    party: `<path d="M45 57 Q50 51 55 57" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M65 55 l10 0 M67 52 l6 6 M73 52 l-6 6" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`,
  }[e];
  const mouth = {
    normal: `<path d="M56 67 Q60 70 64 67" stroke="#C0505A" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    happy: `<path d="M55 66 Q60 73 65 66 Z" fill="#D9535E"/>`,
    sad: `<path d="M56 69 Q60 66 64 69" stroke="#C0505A" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    party: `<path d="M54 65 Q60 75 66 65 Z" fill="#D9535E"/>`,
  }[e];
  const hands = {
    normal: `<rect x="66" y="92" width="22" height="16" rx="2" fill="#E8EEF7" stroke="${navy}" stroke-width="1.5" transform="rotate(-8 77 100)"/><path d="M70 96 h13 M70 100 h13 M70 104 h9" stroke="#9AA7C7" stroke-width="1.2" transform="rotate(-8 77 100)"/><circle cx="68" cy="102" r="5" fill="${skin}"/>`,
    happy: `<circle cx="88" cy="80" r="6" fill="${skin}"/><path d="M88 74 v-6" stroke="${skin}" stroke-width="4" stroke-linecap="round"/><path d="M96 66 l4 -3 M98 74 h5 M94 60 l2 -4" stroke="#E6B422" stroke-width="2" stroke-linecap="round"/>`,
    sad: `<circle cx="38" cy="70" r="5.5" fill="${skin}"/><path d="M76 62 q3 5 0 7 q-3 -2 0 -7z" fill="#6EC6FF"/>`,
    party: `<circle cx="26" cy="50" r="5.5" fill="${skin}"/><circle cx="94" cy="50" r="5.5" fill="${skin}"/><path d="M30 56 L40 84 M90 56 L80 84" stroke="${navy}" stroke-width="9" stroke-linecap="round"/><rect x="40" y="8" width="40" height="17" rx="3" fill="#fff" stroke="#D9463B" stroke-width="2"/><text x="60" y="21" font-size="11" text-anchor="middle" fill="#D9463B" font-weight="700">合格！</text><path d="M30 46 L44 22 M90 46 L76 22" stroke="#B9A27A" stroke-width="2"/>`,
  }[e];
  return `<svg viewBox="0 0 120 120" role="img" aria-label="ミオ先輩"><g class="bob">
    ${e === 'party' ? confetti(['#FF7AA2', '#E6B422', '#5BA8FF', '#2EC4A6']) : ''}
    <ellipse cx="60" cy="116" rx="30" ry="3.5" fill="rgba(0,0,0,.08)"/>
    <ellipse cx="94" cy="62" rx="9" ry="20" fill="${hair}" transform="rotate(-18 94 62)"/>
    <circle cx="86" cy="42" r="5" fill="#F28CA0"/>
    <circle cx="60" cy="52" r="31" fill="${hair}"/>
    <rect x="54" y="74" width="12" height="10" fill="${skin}"/>
    <path d="M26 118 Q28 88 60 84 Q92 88 94 118 Z" fill="${navy}"/>
    <path d="M50 85 L60 102 L70 85 Z" fill="#FFFFFF"/>
    <path d="M50 85 L56 96 L52 118 M70 85 L64 96 L68 118" stroke="#24305A" stroke-width="1.5" fill="none"/>
    <circle cx="78" cy="96" r="3" fill="#E6B422" stroke="#A67C00" stroke-width=".8"/>
    <ellipse cx="60" cy="56" rx="24" ry="26" fill="${skin}"/>
    <path d="M35 56 Q34 26 60 25 Q87 25 85 56 Q80 42 70 37 Q64 45 50 43 Q42 47 35 56 Z" fill="${hair}"/>
    <path d="M48 30 Q58 27 68 30" stroke="${hairHi}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="44" cy="64" rx="4.5" ry="2.6" fill="#FFA7B3" opacity=".7"/><ellipse cx="76" cy="64" rx="4.5" ry="2.6" fill="#FFA7B3" opacity=".7"/>
    ${eyes}${mouth}${hands}
  </g></svg>`;
}

// カルク：ドット絵の電卓ロボ
function drawRobo(e) {
  const C = { K: '#0E0F24', B: '#4C5BD4', L: '#8C9BFF', S: '#0B3B2E', G: '#8BFF5C', Y: '#FFD84F', P: '#FF4FD2', C: '#5CF2FF' };
  const m = [
    '.......YY.......', '.......KK.......', '....KKKKKKKK....', '...KBBBBBBBBK...',
    '...KBSSSSSSBK...', '...KBSGSSGSBK...', '...KBSGSSGSBK...', '...KBSSSSSSBK...',
    '...KBSSGGSSBK...', '...KBBBBBBBBK...', '...KBPBLBPBLK...', '...KBLBPBLBPK...',
    '...KBBBBBBBBK...', '....KKKKKKKK....', '.....KK..KK.....', '.....KK..KK.....',
  ].map((r) => r.split(''));
  const set = (r, s) => (m[r] = s.split(''));
  if (e === 'happy' || e === 'party') {
    set(6, '...KBGSGGSGBK...');
    set(8, '...KBSGGGGSBK...');
  }
  if (e === 'sad') {
    set(5, '...KBGSGGSGBK...');
    set(6, '...KBSGSSGSBK...');
    set(8, '...KBSGGGGSBK...');
    m[7][10] = 'C';
  }
  if (e === 'party') {
    [[3, 1], [4, 1], [5, 2], [3, 14], [4, 14], [5, 13]].forEach(([r, c]) => (m[r][c] = 'K'));
    m[2][1] = 'Y'; m[2][14] = 'Y'; m[0][2] = 'Y'; m[0][13] = 'Y'; m[1][3] = 'P'; m[1][12] = 'C';
  } else if (e === 'happy') {
    [[9, 2], [10, 2], [7, 13], [8, 13], [6, 14]].forEach(([r, c]) => (m[r][c] = 'K'));
    m[5][14] = 'Y';
  } else {
    [[9, 2], [10, 2], [11, 2], [9, 13], [10, 13], [11, 13]].forEach(([r, c]) => (m[r][c] = 'K'));
  }
  let rects = '';
  m.forEach((row, y) => row.forEach((ch, x) => { if (C[ch]) rects += `<rect x="${x * 7 + 4}" y="${y * 7 + 2}" width="7" height="7" fill="${C[ch]}"/>`; }));
  return `<svg viewBox="0 0 120 120" role="img" aria-label="カルク" shape-rendering="crispEdges"><g class="bob">${rects}</g></svg>`;
}

/**
 * セリフ。c は状況に応じた値:
 *   due, first, next, streak, level, toNext, answer, correct, total, tip
 */
export const CHARACTERS = {
  nyan: {
    name: 'ぜいにゃん',
    about: '朱ペンを持ったねこの税理士見習い。明るくはげましてくれる',
    draw: drawNyan,
    say: {
      due: (c) => `おかえりにゃ！今日の復習はあと${c.due}つ。${c.first}からいくにゃ`,
      fresh: (c) => `今日の復習はおわってるにゃ。次は${c.next}を覚えるにゃ`,
      done: (c) => `今日の復習ぜんぶ終わったにゃ！${c.streak}日連続にゃ。花丸あげるにゃ`,
      right: (c) => `正解にゃ！「${c.answer}」、ばっちりにゃ`,
      wrong: (c) => `おしいにゃ…正解は「${c.answer}」にゃ。もう一回見ておくにゃ`,
      end: (c) => (c.correct === c.total ? '全問正解にゃ！天才にゃ' : `${c.correct}/${c.total}問正解にゃ。まちがえた所を見直すにゃ`),
      tip: (c) => `ポイントにゃ：${c.tip}`,
    },
  },
  owl: {
    name: 'ホー先生',
    about: '角帽とメガネのふくろうの先生。趣旨や「型」を教えてくれる',
    draw: drawOwl,
    say: {
      due: (c) => `ホッホー。本日の復習は${c.due}件ですな。まずは${c.first}から、趣旨を思い出してみなさい。`,
      fresh: (c) => `ホッホー。本日の復習は済んでおりますな。次は${c.next}に取り組みなさい。`,
      done: (c) => `見事！本日の復習は皆済ですぞ。${c.streak}日続いておりますな。`,
      right: (c) => `よろしい。「${c.answer}」、正解ですぞ。`,
      wrong: (c) => `ふむ、惜しい。正解は「${c.answer}」。型を思い出すのです。`,
      end: (c) => (c.correct === c.total ? '満点ですな。合格の巻物を授けよう。' : `${c.correct}問正解。誤ったところこそ伸びしろですぞ。`),
      tip: (c) => `ホッホー、要点はここですぞ。${c.tip}`,
    },
  },
  senpai: {
    name: 'ミオ先輩',
    about: 'やさしい先輩税理士。一緒に勉強しながら、コツを教えてくれる',
    draw: drawSenpai,
    say: {
      due: (c) => `おつかれさま！今日の復習はあと${c.due}つだよ。${c.first}から一緒にやろう。`,
      fresh: (c) => `今日の復習はばっちり。次は${c.next}を覚えよう。よく出るところだよ。`,
      done: (c) => `今日の復習、全部おわり！${c.streak}日連続だね。合格に近づいてるよ。`,
      right: (c) => `正解！「${c.answer}」、さすがだね。`,
      wrong: (c) => `おしい！正解は「${c.answer}」。本番でも狙われやすいところだから、一緒に覚えよう。`,
      end: (c) => (c.correct === c.total ? '全問正解！すごく頼もしいよ。' : `${c.correct}/${c.total}問正解。まちがえたところを見直したら、もう一回やってみよう。`),
      tip: (c) => `先輩からのひとこと：${c.tip}`,
    },
  },
  robo: {
    name: 'カルク',
    about: 'ドット絵の電卓ロボ。正解で経験値がたまり、レベルが上がる',
    draw: drawRobo,
    say: {
      due: (c) => `MISSION：復習 ${c.due}件。${c.first} から攻略開始。Lv.${c.level}（次のレベルまで ${c.toNext} EXP）`,
      fresh: (c) => `MISSION クリア済み。次のクエスト：${c.next}。Lv.${c.level}`,
      done: (c) => `MISSION COMPLETE！ ${c.streak}日連続ログイン。Lv.${c.level}`,
      right: (c) => `CRITICAL HIT！ +10 EXP「${c.answer}」`,
      wrong: (c) => `MISS！ 正解は「${c.answer}」。リトライで EXP を取り返そう`,
      end: (c) => (c.correct === c.total ? `PERFECT CLEAR！ +${c.correct * 10} EXP` : `RESULT：${c.correct}/${c.total}。+${c.correct * 10} EXP`),
      tip: (c) => `HINT：${c.tip}`,
    },
  },
};

export const SKINS = [
  { id: 'shittori', name: 'しっとり', color: '#1F4E5F' },
  { id: 'pop', name: 'ポップ', color: '#FF5F8A' },
  { id: 'game', name: 'ゲーム', color: '#0E0F24' },
  { id: 'natural', name: 'ナチュラル', color: '#4F8466' },
  { id: 'wa', name: '和モダン', color: '#24366B' },
];
