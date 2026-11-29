import { countJa } from './core.js';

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

// ミオ先輩：やさしい先輩税理士（女性）。おろしたロングヘア、黒のジャケットに白いシャツ
function drawSenpai(e) {
  const hair = '#4A2E25', hairHi = '#6B4436', skin = '#FFE3CF', ink = '#3A2A24', jacket = '#23242B';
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
    normal: `<rect x="66" y="92" width="22" height="16" rx="2" fill="#F2F4F8" stroke="#3A3B44" stroke-width="1.5" transform="rotate(-8 77 100)"/><path d="M70 96 h13 M70 100 h13 M70 104 h9" stroke="#9AA3B5" stroke-width="1.2" transform="rotate(-8 77 100)"/><circle cx="68" cy="102" r="5" fill="${skin}"/>`,
    happy: `<circle cx="90" cy="80" r="6" fill="${skin}"/><path d="M90 74 v-6" stroke="${skin}" stroke-width="4" stroke-linecap="round"/><path d="M98 66 l4 -3 M100 74 h5 M96 60 l2 -4" stroke="#E6B422" stroke-width="2" stroke-linecap="round"/>`,
    sad: `<circle cx="40" cy="72" r="5.5" fill="${skin}"/><path d="M76 62 q3 5 0 7 q-3 -2 0 -7z" fill="#6EC6FF"/>`,
    party: `<path d="M30 56 L40 84 M90 56 L80 84" stroke="${jacket}" stroke-width="9" stroke-linecap="round"/><circle cx="28" cy="50" r="5.5" fill="${skin}"/><circle cx="92" cy="50" r="5.5" fill="${skin}"/><rect x="40" y="6" width="40" height="17" rx="3" fill="#fff" stroke="#D9463B" stroke-width="2"/><text x="60" y="19" font-size="11" text-anchor="middle" fill="#D9463B" font-weight="700">合格！</text><path d="M30 45 L44 20 M90 45 L76 20" stroke="#B9A27A" stroke-width="2"/>`,
  }[e];
  return `<svg viewBox="0 0 120 120" role="img" aria-label="ミオ先輩"><g class="bob">
    ${e === 'party' ? confetti(['#FF7AA2', '#E6B422', '#5BA8FF', '#2EC4A6']) : ''}
    <ellipse cx="60" cy="117" rx="30" ry="3" fill="rgba(0,0,0,.08)"/>
    <path d="M30 54 Q26 22 60 21 Q94 22 90 54 L93 104 Q84 110 74 100 L76 74 Q60 80 44 74 L46 100 Q36 110 27 104 Z" fill="${hair}"/>
    <rect x="54" y="74" width="12" height="10" fill="${skin}"/>
    <path d="M24 119 Q26 88 60 84 Q94 88 96 119 Z" fill="${jacket}"/>
    <path d="M49 85 L60 106 L71 85 Z" fill="#FFFFFF"/>
    <path d="M49 85 L55 94 L57 84 Z M71 85 L65 94 L63 84 Z" fill="#FFFFFF" stroke="#D5D8E0" stroke-width=".8"/>
    <path d="M60 94 v12" stroke="#E3E6EC" stroke-width="1"/>
    <path d="M48 85 L56 98 L51 119 M72 85 L64 98 L69 119" stroke="#3A3B44" stroke-width="1.6" fill="none"/>
    <circle cx="79" cy="97" r="2.6" fill="#E6B422" stroke="#A67C00" stroke-width=".8"/>
    <path d="M33 56 Q29 84 32 106 Q39 110 45 102 Q41 82 43 62 Z M87 56 Q91 84 88 106 Q81 110 75 102 Q79 82 77 62 Z" fill="${hair}"/>
    <ellipse cx="60" cy="56" rx="24" ry="26" fill="${skin}"/>
    <path d="M35 58 Q33 26 60 25 Q87 26 85 58 Q82 44 72 37 Q66 46 52 44 Q42 48 35 58 Z" fill="${hair}"/>
    <path d="M47 31 Q57 27 69 30" stroke="${hairHi}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M38 46 l7 -3" stroke="#E6B422" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="44" cy="64" rx="4.5" ry="2.6" fill="#FFA7B3" opacity=".7"/><ellipse cx="76" cy="64" rx="4.5" ry="2.6" fill="#FFA7B3" opacity=".7"/>
    ${eyes}${mouth}${hands}
  </g></svg>`;
}

// ぐりお：いがぐり頭にぐるぐるメガネの勉強家。語尾は「〜やんす」
function spiral(cx, cy, turns = 3, maxR = 9) {
  const pts = [];
  for (let i = 0; i <= turns * 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    const r = (maxR * i) / (turns * 24);
    pts.push(`${(cx + r * Math.cos(t)).toFixed(1)},${(cy + r * Math.sin(t)).toFixed(1)}`);
  }
  return `<polyline points="${pts.join(' ')}" fill="none" stroke="#4E5D80" stroke-width="1.3"/>`;
}

function drawGurio(e) {
  const skin = '#FFDCC0', ink = '#2B2522', buzz = '#3F3F44', cardigan = '#3E7C59';
  const spikes = Array.from({ length: 15 }, (_, i) => {
    const a = Math.PI * (1.08 + (i / 14) * 0.84);
    const x1 = 60 + 30 * Math.cos(a), y1 = 54 + 30 * Math.sin(a);
    const x2 = 60 + 34 * Math.cos(a), y2 = 54 + 34 * Math.sin(a);
    return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${buzz}" stroke-width="2.2" stroke-linecap="round"/>`;
  }).join('');
  const dots = [[46, 32], [54, 28], [62, 27], [70, 29], [78, 34], [40, 40], [50, 37], [60, 35], [70, 36], [82, 42], [44, 45], [76, 44]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#26262A"/>`).join('');
  const brows = {
    normal: '',
    happy: '',
    sad: `<path d="M38 41 L52 45 M82 41 L68 45" stroke="${buzz}" stroke-width="2.5" stroke-linecap="round"/>`,
    party: '',
  }[e];
  const mouth = {
    normal: `<path d="M53 70 Q60 75 67 70" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M57 71.5 h6 v3 h-6 z" fill="#fff" stroke="${ink}" stroke-width=".8"/>`,
    happy: `<path d="M50 68 Q60 81 70 68 Z" fill="#C8463B"/><path d="M53 68.5 h14 v3 h-14 z" fill="#fff"/>`,
    sad: `<path d="M51 73 q4.5 -3.5 9 0 q4.5 3.5 9 0" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M86 40 q3.5 6 0 8 q-3.5 -2 0 -8z" fill="#6EC6FF"/>`,
    party: `<path d="M48 67 Q60 84 72 67 Z" fill="#C8463B"/><path d="M52 67.5 h16 v3 h-16 z" fill="#fff"/><path d="M56 76 Q60 79 64 76" fill="#FF9AA8"/>`,
  }[e];
  const glint = e === 'happy' || e === 'party'
    ? `<path d="M38 46 l3 -3 l-3 -3 l-3 3 z M86 46 l3 -3 l-3 -3 l-3 3 z" fill="#FFE066"/><path d="M40 52 l6 -6 M64 52 l6 -6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`
    : '';
  const book = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-11" y="-14" width="22" height="28" rx="2" fill="#7A2E2E"/><rect x="-11" y="-14" width="4" height="28" fill="#5A1F1F"/><rect x="-5" y="-9" width="13" height="16" fill="#F3E6C8"/><text x="1.5" y="-2" font-size="5.5" text-anchor="middle" fill="#7A2E2E" font-weight="700">法令</text><text x="1.5" y="5" font-size="5.5" text-anchor="middle" fill="#7A2E2E" font-weight="700">集</text></g>`;
  const arms = {
    normal: book(78, 100, -6) + `<circle cx="70" cy="104" r="5" fill="${skin}"/>`,
    happy: book(86, 92, 12) + `<circle cx="80" cy="98" r="5" fill="${skin}"/><circle cx="36" cy="96" r="5" fill="${skin}"/>`,
    sad: `<circle cx="40" cy="102" r="5" fill="${skin}"/><circle cx="80" cy="102" r="5" fill="${skin}"/>`,
    party: `<path d="M32 58 L40 86 M88 58 L80 86" stroke="${cardigan}" stroke-width="9" stroke-linecap="round"/>` + book(92, 32, 14) + `<circle cx="30" cy="52" r="5.5" fill="${skin}"/><circle cx="90" cy="50" r="5.5" fill="${skin}"/>`,
  }[e];
  return `<svg viewBox="0 0 120 120" role="img" aria-label="ぐりお"><g class="bob">
    ${e === 'party' ? confetti(['#3E7C59', '#E6B422', '#5BA8FF', '#FF7AA2']) : ''}
    <ellipse cx="60" cy="117" rx="30" ry="3" fill="rgba(0,0,0,.08)"/>
    <path d="M26 119 Q28 88 60 84 Q92 88 94 119 Z" fill="${cardigan}"/>
    <path d="M50 85 L60 100 L70 85 Z" fill="#FFFFFF"/>
    <path d="M60 100 v19" stroke="#2F6045" stroke-width="1.4"/><circle cx="57" cy="106" r="1.3" fill="#E6D3A1"/><circle cx="57" cy="113" r="1.3" fill="#E6D3A1"/>
    <circle cx="30" cy="58" r="6" fill="${skin}"/><circle cx="90" cy="58" r="6" fill="${skin}"/>
    <circle cx="60" cy="54" r="30" fill="${skin}"/>
    <path d="M30.5 50 Q31 24 60 24 Q89 24 89.5 50 Q84 40 60 38 Q36 40 30.5 50 Z" fill="${buzz}" opacity=".9"/>
    ${spikes}${dots}
    <ellipse cx="38" cy="66" rx="4" ry="2.4" fill="#FF9AA8" opacity=".6"/><ellipse cx="82" cy="66" rx="4" ry="2.4" fill="#FF9AA8" opacity=".6"/>
    <circle cx="47" cy="56" r="12" fill="#F4F8FF" stroke="#222" stroke-width="3"/><circle cx="73" cy="56" r="12" fill="#F4F8FF" stroke="#222" stroke-width="3"/>
    <path d="M59 55 h2 M35 54 l-5 -2 M85 54 l5 -2" stroke="#222" stroke-width="3" stroke-linecap="round"/>
    ${spiral(47, 56)}${spiral(73, 56)}
    ${glint}${brows}
    <path d="M59 63 q1.5 2 3 0" stroke="#D99A80" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    ${mouth}${arms}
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
      greet: { morning: 'おはようにゃ！', day: 'こんにちはにゃ！', evening: 'おかえりにゃ！', night: '夜おそくまでえらいにゃ。' },
      plan: (c) => `今日の範囲は${c.plan}にゃ。いっしょに覚えるにゃ！`,
      progress: (c) => `いい調子にゃ！${countJa(c.done)}終わって、あと${countJa(c.left)}にゃ。`,
      finished: {
        morning: (c) => `朝のうちに今日の分ぜんぶ終わったにゃ！${c.streak}日連続にゃ。今日はもう余裕にゃ`,
        day: (c) => `今日の分ぜんぶ終わったにゃ！${c.streak}日連続にゃ。お昼ごはんがおいしいにゃ`,
        evening: (c) => `今日もお疲れさまにゃ！${c.streak}日連続にゃ。花丸あげるにゃ`,
        night: (c) => `今日もお疲れさまにゃ。${c.streak}日連続にゃ。もう寝るにゃ、おやすみにゃ`,
      },
      due: (c) => `おかえりにゃ！今日の復習はあと${countJa(c.due)}。${c.first}からいくにゃ`,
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
      greet: { morning: 'ホッホー、おはよう。', day: 'ホッホー、ごきげんよう。', evening: 'ホッホー、今日もよく来ましたな。', night: 'ホッホー、夜更けまで感心ですな。' },
      plan: (c) => `本日の範囲は${c.plan}。まずは趣旨から思い出してみなさい。`,
      progress: (c) => `よく進んでおりますな。${countJa(c.done)}済んで、残りは${countJa(c.left)}ですぞ。`,
      finished: {
        morning: (c) => `朝のうちに本日の分を皆済とは見事。${c.streak}日続いておりますな。`,
        day: (c) => `本日の分は皆済ですぞ。${c.streak}日続いておりますな。午後は数字クイズで腕だめしもよろしい。`,
        evening: (c) => `本日もご苦労でしたな。${c.streak}日続いておりますぞ。`,
        night: (c) => `本日もご苦労でしたな。${c.streak}日続いております。よく眠るのも勉強のうちですぞ。`,
      },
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
    about: 'やさしい先輩税理士。ロングヘアに黒のジャケット。一緒に勉強しながらコツを教えてくれる',
    draw: drawSenpai,
    say: {
      greet: { morning: 'おはよう！', day: 'こんにちは！', evening: 'おかえり！', night: 'こんばんは。遅くまでがんばってるね。' },
      plan: (c) => `今日の範囲は${c.plan}だよ。一緒にがんばろう。`,
      progress: (c) => `その調子！${countJa(c.done)}終わって、あと${countJa(c.left)}だよ。`,
      finished: {
        morning: (c) => `朝のうちに今日の分は全部おわり！${c.streak}日連続だね。今日一日、気持ちよく過ごせるね。`,
        day: (c) => `今日の分は全部おわり！${c.streak}日連続だね。少し休憩してね。`,
        evening: (c) => `今日もお疲れさま！${c.streak}日連続だね。合格に近づいてるよ。`,
        night: (c) => `今日もお疲れさま。${c.streak}日連続だね。今日はゆっくり休んでね、おやすみ。`,
      },
      due: (c) => `おつかれさま！今日の復習はあと${countJa(c.due)}だよ。${c.first}から一緒にやろう。`,
      fresh: (c) => `今日の復習はばっちり。次は${c.next}を覚えよう。よく出るところだよ。`,
      done: (c) => `今日の復習、全部おわり！${c.streak}日連続だね。合格に近づいてるよ。`,
      right: (c) => `正解！「${c.answer}」、さすがだね。`,
      wrong: (c) => `おしい！正解は「${c.answer}」。本番でも狙われやすいところだから、一緒に覚えよう。`,
      end: (c) => (c.correct === c.total ? '全問正解！すごく頼もしいよ。' : `${c.correct}/${c.total}問正解。まちがえたところを見直したら、もう一回やってみよう。`),
      tip: (c) => `先輩からのひとこと：${c.tip}`,
    },
  },
  gurio: {
    name: 'ぐりお',
    about: 'いがぐり頭にぐるぐるメガネの勉強家。法令集をいつも持ち歩く。語尾は「〜やんす」',
    draw: drawGurio,
    say: {
      greet: { morning: 'おはようでやんす！', day: 'こんにちはでやんす！', evening: 'こんばんはでやんす！', night: '夜ふかしでやんすね。' },
      plan: (c) => `今日の範囲は${c.plan}でやんす。メガネを光らせていくでやんす！`,
      progress: (c) => `順調でやんす！${countJa(c.done)}終わって、あと${countJa(c.left)}でやんす。`,
      finished: {
        morning: (c) => `朝から全部終わったでやんす！${c.streak}日連続でやんす。今日はもう勝ちでやんす`,
        day: (c) => `今日の分は全部終わったでやんす！${c.streak}日連続でやんす。おやつにするでやんす`,
        evening: (c) => `今日もお疲れさまでやんす！${c.streak}日連続でやんす。メガネが輝いてるでやんす`,
        night: (c) => `今日もお疲れさまでやんす。${c.streak}日連続でやんす。早く寝るでやんすよ`,
      },
      due: (c) => `おつかれさまでやんす！今日の復習はあと${countJa(c.due)}でやんす。${c.first}からいくでやんす`,
      fresh: (c) => `今日の復習は終わってるでやんす。次は${c.next}を攻めるでやんす`,
      done: (c) => `復習ぜんぶ終わったでやんす！${c.streak}日連続でやんす。メガネが輝いてるでやんす`,
      right: (c) => `正解でやんす！「${c.answer}」、完璧でやんす`,
      wrong: (c) => `あちゃー、正解は「${c.answer}」でやんす。ここは引っかけでやんすよ`,
      end: (c) => (c.correct === c.total ? '全問正解でやんす！天才でやんす' : `${c.correct}/${c.total}問正解でやんす。まちがえたところを見直すでやんす`),
      tip: (c) => `ここだけの話でやんす：${c.tip}`,
    },
  },
  robo: {
    name: 'カルク',
    about: 'ドット絵の電卓ロボ。正解で経験値がたまり、レベルが上がる',
    draw: drawRobo,
    say: {
      greet: { morning: 'GOOD MORNING。', day: 'SYSTEM ONLINE。', evening: 'WELCOME BACK。', night: 'NIGHT MODE。' },
      plan: (c) => `TODAY'S QUEST：${c.plan}。Lv.${c.level}（次のレベルまで ${c.toNext} EXP）`,
      progress: (c) => `QUEST 進行中：${c.done}/${c.done + c.left} クリア。のこり ${c.left}。`,
      finished: {
        morning: (c) => `QUEST COMPLETE！ ${c.streak}日連続ログイン。午前クリアボーナス獲得。Lv.${c.level}`,
        day: (c) => `QUEST COMPLETE！ ${c.streak}日連続ログイン。Lv.${c.level}。おまけクエスト：数字クイズ`,
        evening: (c) => `QUEST COMPLETE！ ${c.streak}日連続ログイン。Lv.${c.level}。おつかれさま`,
        night: (c) => `QUEST COMPLETE！ ${c.streak}日連続ログイン。Lv.${c.level}。SLEEP MODE をすすめます`,
      },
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
