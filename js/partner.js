// The partner ("cộng sự"): the person who trains along with the user. The user makes the look piece by piece, like an avatar, and gives the name.
// Drawn in SVG, no files to download. Moods, poses and what the partner says are in js/niu.js, js/buddy.js, js/roast.js (the names there come from an older mascot).
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).
// Data: S.partner = { name, tone, and one value for each key of PT_OPT and PT_COL }

const PT_COL = { // key → [name, colours]
  skin: ['Màu da', ['#ffe3d0', '#fad2b3', '#f0bd94', '#dea274', '#c48355', '#9f6540', '#774a30', '#573626']],
  hc: ['Màu tóc', ['#262a38', '#4a3128', '#7a4a2e', '#b0713d', '#e2bb68', '#b9bfcb', '#b5432f', '#3d82ff', '#ef7fae', '#8f7bff']],
  ec: ['Màu mắt', ['#3b2417', '#6b4226', '#8a6d2f', '#4d7d4f', '#3f79b8', '#75808f']],
  lc: ['Màu môi', ['#cf8074', '#d9686f', '#c03348', '#96405a', '#b0705e']],
  gc: ['Màu gọng', ['#20242f', '#e9edf5', '#8a5a34', '#c9a24a', '#3d82ff']],
  kc: ['Màu', ['#3d82ff', '#f1f3f7', '#39425c', '#ff5d5d', '#2fbf8a', '#f2b544', '#8f7bff']],
  tc: ['Màu áo', ['#3d82ff', '#f1f3f7', '#39425c', '#ff5d5d', '#2fbf8a', '#f2b544', '#8f7bff', '#ef7fae']],
  pc: ['Màu quần', ['#39425c', '#7c879c', '#2459d6', '#e4e7ee', '#7a5a44', '#b8475a']],
};
const PT_OPT = { // key → [[value, name]], the first one is the default
  sex: [['m', 'Nam'], ['f', 'Nữ']],
  build: [['fit', 'Cân đối'], ['slim', 'Gầy'], ['big', 'To khỏe'], ['soft', 'Đầy đặn']],
  shape: [['oval', 'Trái xoan'], ['round', 'Tròn'], ['square', 'Vuông'], ['slim', 'Thon']],
  hair: [['quiff', 'Vuốt ngược'], ['side', 'Rẽ ngôi'], ['mid', 'Hai mái'], ['crop', 'Mái ngắn'], ['curl', 'Xoăn'], ['afro', 'Xù'], ['mohawk', 'Mohican'], ['buzz', 'Đầu đinh'], ['long', 'Dài thẳng'], ['wave', 'Dài xoăn'], ['bob', 'Ngang vai'], ['pony', 'Đuôi ngựa'], ['twin', 'Hai bím'], ['bun', 'Búi cao'], ['none', 'Trọc']],
  eye: [['almond', 'Hạnh nhân'], ['round', 'Tròn'], ['mono', 'Một mí'], ['up', 'Xếch'], ['droop', 'Cụp']],
  brow: [['soft', 'Tự nhiên'], ['thick', 'Rậm'], ['thin', 'Mảnh'], ['arch', 'Cong'], ['flat', 'Ngang']],
  nose: [['small', 'Nhỏ'], ['high', 'Cao'], ['wide', 'To'], ['button', 'Hếch']],
  mouth: [['smile', 'Mỉm cười'], ['grin', 'Cười tươi'], ['full', 'Môi dày'], ['thin', 'Môi mỏng']],
  beard: [['none', 'Không'], ['stubble', 'Lún phún'], ['stache', 'Ria mép'], ['goatee', 'Râu cằm'], ['full', 'Quai nón'], ['long', 'Rậm']],
  mark: [['none', 'Không'], ['blush', 'Má hồng'], ['dots', 'Tàn nhang'], ['mole', 'Nốt ruồi'], ['dimple', 'Lúm đồng tiền']],
  specs: [['none', 'Không'], ['round', 'Tròn'], ['square', 'Vuông'], ['sun', 'Kính râm']],
  hat: [['none', 'Không'], ['cap', 'Lưỡi trai'], ['beanie', 'Mũ len'], ['phones', 'Tai nghe']],
  top: [['tank', 'Ba lỗ'], ['tee', 'Áo thun'], ['sleeve', 'Dài tay'], ['hood', 'Hoodie'], ['jacket', 'Áo khoác'], ['crop', 'Áo ngắn']],
  bot: [['short', 'Quần đùi'], ['long', 'Quần bó'], ['jogger', 'Quần nỉ']],
};
// Anything saved, synced or imported goes through here, so a broken value never reaches the drawing
function ptClean(c) {
  c = c && typeof c === 'object' ? c : {}; const o = { name: String(c.name || '').trim().slice(0, 14) || 'Cộng sự', tone: c.tone === 'soft' ? 'soft' : 'hard' };
  for (const k in PT_OPT) o[k] = PT_OPT[k].some(x => x[0] === c[k]) ? c[k] : PT_OPT[k][0][0];
  for (const k in PT_COL) o[k] = Number.isInteger(c[k]) && c[k] >= 0 && c[k] < PT_COL[k][1].length ? c[k] : k === 'skin' ? 1 : 0;
  return o;
}
const ptMade = () => !!(S.partner && typeof S.partner === 'object' && S.partner.name);
let ptMemo = [null, null]; // cleaned once for as long as the saved one stays the same
const ptNow = () => ptMemo[0] === S && ptMemo[1] === S.partner && ptMemo[2] || (ptMemo = [S, S.partner, ptClean(S.partner)])[2];
const ptName = () => ptNow().name;
const ptSoft = () => ptNow().tone === 'soft';
const ptSay = (hard, soft) => ptSoft() ? soft : hard;

/* ---------- the drawing ---------- */
const ptMix = (a, b, p) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - p) + parseInt(b.slice(i, i + 2), 16) * p).toString(16).padStart(2, '0')).join('');
const ptLine = (d, col, w, x = '') => `<path d="${d}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"${x}/>`;
// [behind the head, over the forehead]. f: fill with the light from above, d: darker, l: lighter
const PT_FRONT = (f, d, l) => `<path d="M75 92Q64 24 120 22T165 92Q159 80 157 64Q132 60 116 40Q106 62 84 66Q82 82 75 92z" fill="${f}"/>${ptLine('M118 32Q100 38 90 54', l, 3.5)}${ptLine('M124 32Q142 36 152 52', l, 3.5)}${ptLine('M116 40Q112 52 100 60', d, 2)}`;
const PT_HAIR = {
  none: () => ['', ''],
  buzz: (f, d) => ['', `<path d="M78 76Q74 30 120 30T162 76Q159 58 150 52Q120 42 90 52Q81 58 78 76z" fill="${d}" opacity=".86"/>`],
  quiff: (f, d, l) => ['', `<path d="M77 80Q71 54 82 42Q80 26 98 24Q112 6 140 14Q166 18 165 44Q168 62 163 80Q159 72 157 60Q152 52 148 46Q126 54 98 46Q88 54 84 62Q82 72 77 80z" fill="${f}"/>${ptLine('M96 36Q116 16 146 26', l, 4)}${ptLine('M104 42Q124 30 152 38', l, 2.5)}${ptLine('M92 42Q98 30 108 26', d, 2)}`],
  side: (f, d, l) => ['', `<path d="M76 84Q68 44 90 30Q118 12 150 28Q172 42 164 84Q160 74 158 62Q130 62 104 42Q98 60 84 66Q82 76 76 84z" fill="${f}"/>${ptLine('M108 36Q134 40 154 54', l, 3.5)}${ptLine('M114 28Q140 28 156 44', l, 3)}${ptLine('M104 42Q100 34 104 26', d, 2.4)}`],
  mid: (f, d, l) => ['', `<path d="M74 90Q64 46 90 28Q104 18 119 26Q136 16 152 30Q176 48 166 90Q160 90 157 72Q134 66 120 38Q108 66 83 72Q80 90 74 90z" fill="${f}"/>${ptLine('M118 34Q100 36 86 62', l, 3.5)}${ptLine('M122 34Q142 36 154 62', l, 3.5)}${ptLine('M119 27V38', d, 2.4)}`],
  crop: (f, d, l) => ['', `<path d="M77 80Q70 26 120 25T163 80Q159 70 158 62L150 66L144 60L134 67L126 60L116 67L108 60L98 67L92 61L83 66Q81 74 77 80z" fill="${f}"/>${ptLine('M96 38Q118 28 144 38', l, 4)}${ptLine('M108 48V58M126 47V57M142 50V58', d, 2)}`],
  curl: (f, d, l) => ['', `<path d="M82 66Q80 40 120 36T158 66Q120 50 82 66z" fill="${d}"/>${[[82, 64, 10], [81, 49, 12], [92, 36, 14], [109, 27, 14], [127, 26, 14], [145, 33, 14], [157, 47, 12], [159, 63, 10], [98, 52, 11], [114, 49, 11], [130, 48, 11], [146, 54, 10]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>${ptLine(`M${x - r * .5} ${y - r * .1}q${r * .2} -${r * .6} ${r * .8} -${r * .4}`, l, 2.2)}`).join('')}`],
  afro: (f, d, l) => [`<circle cx="120" cy="56" r="55" fill="${d}"/>`, `<path d="M77 82Q58 72 68 44Q76 8 120 6T172 44Q182 72 163 82Q160 58 146 52Q120 44 94 52Q80 58 77 82z" fill="${f}"/>${[[84, 34], [102, 22], [122, 18], [142, 24], [156, 38], [98, 38], [118, 34], [138, 38], [76, 54], [164, 56]].map(([x, y]) => ptLine(`M${x} ${y}q3 -5 8 -2`, l, 2.6)).join('')}`],
  mohawk: (f, d, l) => ['', `<path d="M78 76Q76 34 120 32T162 76Q159 60 150 54Q120 46 90 54Q81 60 78 76z" fill="${d}" opacity=".55"/><path d="M100 54Q94 12 108 2L114 12L122 -2L128 11L137 4Q146 20 140 54Q120 46 100 54z" fill="${f}"/>${ptLine('M110 44Q106 24 113 14M122 42Q121 24 124 12M132 44Q136 28 133 16', l, 2.8)}`],
  long: (f, d, l) => [`<path d="M68 88Q58 20 120 20T172 88L178 172Q160 180 146 172H94Q80 180 62 172z" fill="${d}"/>${ptLine('M72 100L69 164M166 100L170 164', l, 2.5, ' opacity=".5"')}`, PT_FRONT(f, d, l)],
  wave: (f, d, l) => [`<path d="M68 82Q58 20 120 20T172 82Q186 96 176 112Q190 126 178 142Q188 160 168 170Q156 178 146 168H94Q84 178 72 170Q52 160 62 142Q50 126 64 112Q54 96 68 82z" fill="${d}"/>${ptLine('M70 104Q62 118 71 130Q64 146 74 158M170 104Q178 118 169 130Q176 146 166 158', l, 2.8, ' opacity=".55"')}`, PT_FRONT(f, d, l)],
  bob: (f, d, l) => [`<path d="M68 86Q58 20 120 20T172 86Q178 114 166 132Q154 138 146 130H94Q86 138 74 132Q62 114 68 86z" fill="${d}"/>`, `<path d="M70 98Q60 22 120 22T170 98Q160 98 160 64Q142 68 120 68T80 64Q80 98 70 98z" fill="${f}"/>${ptLine('M88 44Q112 28 146 38', l, 4)}${ptLine('M102 50V64M120 48V65M138 50V64', d, 1.8)}`],
  pony: (f, d, l) => [`<path d="M148 30Q200 18 200 78Q200 120 178 142Q182 112 166 88Q158 60 148 30z" fill="${d}"/>${ptLine('M168 38Q190 50 188 96', l, 3, ' opacity=".6"')}<circle cx="162" cy="38" r="8" fill="#f1f3f7"/>`, `<path d="M76 84Q66 24 120 22T164 84Q160 56 120 42Q82 54 76 84z" fill="${f}"/>${ptLine('M88 52Q108 30 148 32', l, 3.5)}${ptLine('M100 48Q122 34 154 42', l, 2.5)}`],
  twin: (f, d, l) => [[-1, 1].map(s => [0, 1, 2, 3].map(i => `<ellipse cx="${120 + s * (50 + i * 1.5)}" cy="${104 + i * 16}" rx="${11 - i}" ry="11" fill="${i % 2 ? d : f}"/>`).join('') + `<rect x="${120 + s * 54.5 - 7}" y="161" width="14" height="6" rx="3" fill="#ff6b5e"/><path d="M${120 + s * 54.5 - 6} 167h12l3 13h-18z" fill="${d}"/>`).join(''), `<path d="M74 96Q64 24 120 22T166 96Q160 58 120 28Q80 58 74 96z" fill="${f}"/>${ptLine('M118 30Q92 42 82 70M122 30Q148 42 158 70', l, 3.5)}${ptLine('M120 22V30', d, 2.4)}`],
  bun: (f, d, l) => [`<circle cx="120" cy="12" r="20" fill="${f}"/>${ptLine('M106 8Q114 -4 130 0M108 18Q120 26 134 16', l, 3)}`, `<path d="M76 84Q68 26 120 26T164 84Q158 54 120 44Q82 54 76 84z" fill="${f}"/>${ptLine('M90 52Q104 34 118 32M150 52Q138 36 124 32', l, 3.4)}${ptLine('M108 29h24', d, 4)}`],
};
const PT_SHAPE = { oval: 'M79 70Q79 32 120 32T161 70V86Q160 106 143 119Q131 127 120 127T97 119Q80 106 79 86z', round: 'M77 74Q77 32 120 32T163 74V90Q162 112 142 122Q131 127 120 127T98 122Q78 112 77 90z', square: 'M79 70Q79 32 120 32T161 70V94Q161 110 148 119Q136 128 120 128T92 119Q79 110 79 94z', slim: 'M80 70Q80 32 120 32T160 70V84Q158 100 136 120Q128 129 120 129T104 120Q82 100 80 84z' };
const PT_EYE = { almond: [10, 6.6, 4.4, 1], round: [9.6, 8.4, 6, 0], mono: [10, 4.8, 3.8, .6], up: [10.4, 6, 4, 3], droop: [10, 6.4, 4.6, -2.4] }; // half width, up, down, outer corner lifted by
const PT_LEVELS = { slim: [-4, -3, -4], fit: [0, 0, 0], big: [5, 3, 5], soft: [2, 9, 3] }; // shoulders, waist, arms and legs
// The parts that move keep the class names the moods in css/app.css use. head: true for only the face, 'bust' for the face and the shoulders.
function niuSvg(head, age = niuStageOf(meLevel().lv), gear = Array.isArray(S.niu?.on) ? S.niu.on : [], cfg = ptNow()) {
  const c = cfg, m = c.sex === 'm', a = age - 1, face = head === true, has = g => gear.includes(g), two = f => f(-1) + f(1), g = 'nu' + (++niuN), ink = '#20212e', col = k => PT_COL[k][1][c[k]], line = ptLine, U = x => `url(#${g}${x})`;
  const sk = col('skin'), skD = ptMix(sk, '#8a2f18', .26), skX = ptMix(sk, '#4a1a14', .42), skL = ptMix(sk, '#ffffff', .3), hc = col('hc'), hD = ptMix(hc, '#05060c', .32), hL = ptMix(hc, '#ffffff', .3), tc = col('tc'), tD = ptMix(tc, '#0b1430', .26), pc = col('pc'), pD = ptMix(pc, '#0b1430', .3), lip = ptMix(col('lc'), sk, c.lc ? .1 : .25), lipD = ptMix(lip, '#4a1020', .3), gc = col('gc'), kc = col('kc'), kD = ptMix(kc, '#0b1430', .28);
  const [bs, bw, ba] = PT_LEVELS[c.build], SH = (m ? [40, 44, 49] : [32, 34, 37])[a] + bs, WA = (m ? 26 : 20) + a + bw, HI = m ? WA + 2 : Math.max(29, WA + 5), AW = (m ? [16, 19, 23] : [12.5, 14, 16.5])[a] + ba * .7, LW = (m ? [23, 25, 28] : [22, 23, 25])[a] + ba, KW = LW * .74, L = 120 - SH, R = 120 + SH;
  const grad = (id, x, y, ...s) => `<linearGradient id="${g}${id}" x1="0" y1="0" x2="${x}" y2="${y}">${s.map(([o, q]) => `<stop offset="${o}" stop-color="${q}"/>`).join('')}</linearGradient>`;
  const defs = `<radialGradient id="${g}f" cx=".46" cy=".4" r=".68"><stop offset="0" stop-color="${skL}"/><stop offset=".55" stop-color="${sk}"/><stop offset="1" stop-color="${skD}"/></radialGradient>${grad('h', 0, 1, [0, ptMix(hc, '#ffffff', .16)], [.6, hc], [1, hD])}${face ? '' : grad('s', 1, 0, [0, sk], [.55, sk], [1, skD]) + grad('t', 1, 0, [0, ptMix(tc, '#ffffff', .1)], [.55, tc], [1, tD]) + grad('p', 1, 0, [0, pc], [.5, pc], [1, pD])}`;

  /* the body: skin first, clothes over it */
  const limb = (w0, w1, len, fill, y0 = 0) => `<path d="M${-w0 / 2} ${y0}Q${-w0 * .58} ${len * .4} ${-w1 / 2} ${len}A${w1 / 2} ${w1 / 2} 0 0 0 ${w1 / 2} ${len}Q${w0 * .58} ${len * .4} ${w0 / 2} ${y0}A${w0 / 2} ${w0 / 2} 0 0 0 ${-w0 / 2} ${y0}z" fill="${fill}"/>`;
  const long = ['hood', 'jacket', 'sleeve'].includes(c.top), loose = c.top === 'sleeve' ? 2.5 : 6, bell = `<g class="n-bar${has('gold') ? ' gold' : ''}"><rect x="-17" y="35" width="34" height="6" rx="3" fill="#c9ced8"/>${[-24, -16, 9, 17].map((x, i) => `<rect x="${x}" y="${i % 3 ? 24 : 28}" width="7" height="${i % 3 ? 28 : 20}" rx="3" fill="#f4f5f7"/>`).join('')}</g>`;
  const arm = s => `<g transform="translate(${120 + s * (SH - AW / 2 + 1)} 153)"><g class="${s > 0 ? 'n-ar' : 'n-al'}">${limb(AW, AW * .8, 33, U('s'))}${long ? limb(AW + loose, AW * .8 + loose, 33, U('t')) : c.top === 'tee' ? `<path d="M${-AW / 2 - 3} 0L${-AW / 2 - 4} 17q${AW / 2 + 4} 5 ${AW + 8} 0L${AW / 2 + 3} 0A${AW / 2 + 3} ${AW / 2 + 3} 0 0 0 ${-AW / 2 - 3} 0z" fill="${U('t')}"/>` : a && m ? line(`M${-AW * .28} 14q${AW * .28} 7 ${AW * .56} 0`, skD, 2, ' opacity=".6"') : ''}<g transform="translate(0 33)"><g class="${s > 0 ? 'n-fr' : 'n-fl'}">${limb(AW * .84, AW * .56, 29, U('s'))}${long ? limb(AW * .84 + loose, AW * .56 + loose, 23, U('t')) + (c.top === 'sleeve' ? '' : line(`M${-AW * .28 - 2} 25h${AW * .56 + 4}`, tD, 5)) : ''}${bell}<ellipse cx="0" cy="36" rx="${AW * .3 + 3}" ry="${AW * .3 + 4}" fill="${sk}"/>${line(`M${-s * 3} 33q${-s * 5} 3 ${-s * 3} 8`, skD, 1.8)}${s > 0 ? '<g class="n-food"><circle cx="0" cy="46" r="11" fill="#ff6b5e"/><path d="M0 56q2 6 7 7" fill="none" stroke="#7ad17f" stroke-width="4" stroke-linecap="round"/></g>' : ''}</g></g></g></g>`;
  const mid = m ? 172 : 168, side = (b, w, y = 0) => `M108 134Q${L + 8} 138 ${L + 1} 152Q${L + 1} ${mid} ${120 - b} 190L${120 - w} ${212 + y}H${120 + w}L${120 + b} 190Q${R - 1} ${mid} ${R - 1} 152Q${R - 8} 138 132 134z`;
  const vest = (st, low, end) => `<path d="M${120 - st - 5} 137L${120 - st + 3} 135Q120 ${low} ${120 + st - 3} 135L${120 + st + 5} 137Q${120 + st + 5} 158 ${120 + SH * .87} 166Q${120 + WA + 4} 178 ${120 + WA + 1} 190${end}${120 - WA - 1} 190Q${120 - WA - 4} 178 ${120 - SH * .87} 166Q${120 - st - 5} 158 ${120 - st - 5} 137z" fill="${U('t')}"/>`;
  const pecs = a && m ? line(`M${120 - SH * .56} 169q${SH * .26} 8 ${SH * .5} 0M${120 + SH * .06} 169q${SH * .24} 8 ${SH * .5} 0`, tD, 2.4, ' opacity=".7"') : '', bust = m ? '' : line(`M${120 - SH * .5} 170q${SH * .24} 7 ${SH * .46} 0M${120 + SH * .04} 170q${SH * .22} 7 ${SH * .46} 0`, tD, 2, ' opacity=".6"');
  const top = { tank: () => vest(SH * .46, 164, `L${120 + HI} 212H${120 - HI}L`), crop: () => vest(SH * .44, 160, `L${120 + WA + 2} 184H${120 - WA - 2}L`) + line(`M${120 - WA} 186h${WA * 2}`, tD, 5) + line('M120 194v10', skD, 2) + (a ? line(`M${120 - 7} 195v8M127 195v8`, skD, 1.6, ' opacity=".6"') : ''),
    tee: () => `<path d="${side(WA + 3, HI + 1)}" fill="${U('t')}"/><path d="M107 134q13 14 26 0z" fill="${skD}"/>${line('M107 134q13 14 26 0', tD, 3)}`, sleeve: () => `<path d="${side(WA + 1, HI)}" fill="${U('t')}"/>${line('M108 133q12 7 24 0', tD, 4)}`,
    hood: () => `<path d="${side(WA + 7, HI + 4, 3)}" fill="${U('t')}"/><path d="M94 144Q98 128 120 130T146 144Q140 158 120 158T94 144z" fill="${tD}"/><path d="M106 134q14 12 28 0q-4 14 -14 14t-14 -14z" fill="${skD}"/>${line('M112 155v14M128 155v14', '#f4f5f7', 2.6)}<path d="M${120 - WA + 4} 188h${WA * 2 - 8}l6 18h-${WA * 2 + 4}z" fill="${tD}"/>`,
    jacket: () => `<path d="${side(WA + 5, HI + 3)}" fill="${U('t')}"/><path d="M107 133L120 176L133 133z" fill="#f1f3f7"/><path d="M107 133q13 13 26 0z" fill="${skD}"/><path d="M104 131L118 176L100 150zM136 131L122 176L140 150z" fill="${tD}"/>${line('M120 176V212', '#dfe4ee', 2.4)}` }[c.top];
  const leg = s => { const x = 120 + s * (HI - LW / 2 + .5), kn = 248, full = `M${x - LW / 2} 208Q${x - LW * .54} 230 ${x - KW / 2} ${kn}Q${x - KW * .56} 262 ${x - KW * .36} 280H${x + KW * .36}Q${x + KW * .56} 262 ${x + KW / 2} ${kn}Q${x + LW * .54} 230 ${x + LW / 2} 208z`;
    return `<path d="${full}" fill="${c.bot === 'long' ? U('p') : U('s')}"/>${c.bot === 'jogger' ? `<path d="M${x - LW / 2 - 2} 208Q${x - LW * .6} 236 ${x - KW * .58} 272h${KW * 1.16}Q${x + LW * .6} 236 ${x + LW / 2 + 2} 208z" fill="${U('p')}"/>${line(`M${x - KW * .5} 273h${KW}`, pD, 5)}` : c.bot === 'short' ? `<path d="M${x - LW / 2 - 1.5} 206L${x - LW / 2 - 2.5} 240q${LW / 2 + 2} 5 ${LW + 5} 0L${x + LW / 2 + 1.5} 206z" fill="${U('p')}"/>` : ''}
    <path d="M${x - 11 + s * 2} 290q-2 -14 9 -15h5q11 1 9 15z" fill="#f4f5f7"/>${line(`M${x - 11 + s * 2} 290h23`, c.tc === 1 ? '#3d82ff' : tc, 4)}${line(`M${x - 3 + s * 2} 281h8`, '#b9c0cd', 2)}`; };
  const body = face ? '' : `${two(leg)}<path d="${side(WA, HI)}" fill="${U('s')}"/><path d="M109 112h22v24q-11 12 -22 0z" fill="${sk}"/><path d="M109 122q11 12 22 0v8q-11 9 -22 0z" fill="${skD}"/>
    <path d="M${120 - HI - 1} 204h${HI * 2 + 2}l1 12q-${HI * .5} 9 -${HI + 2} 9t-${HI + 2} -9z" fill="${U('p')}"/>${line(`M${120 - HI + 1} 207h${HI * 2 - 2}`, pD, 4)}${c.top === 'crop' ? line(`M${120 - SH * .2} 142l-9 -2M${120 + SH * .2} 142l9 -2`, skD, 2, ' opacity=".6"') : ''}${top()}${['tank', 'tee', 'sleeve', 'crop'].includes(c.top) ? pecs + bust : ''}
    ${has('belt') ? `<path d="M${120 - HI - 2} 196h${HI * 2 + 4}v14h-${HI * 2 + 4}z" fill="#b9784a"/><rect x="110" y="195" width="20" height="16" rx="4" fill="#ffc53d"/><rect x="115" y="200" width="10" height="6" rx="2" fill="#8a5a00"/>` : ''}${has('medal') ? '<path d="M107 137l13 29l13 -29" fill="none" stroke="#ff6b5e" stroke-width="5"/><circle cx="120" cy="171" r="9" fill="#ffc53d" stroke="#c98a12" stroke-width="3"/>' : ''}`;

  /* the head */
  const cap = c.hat === 'cap' || c.hat === 'beanie', worn = cap && !has('crown'), flat = worn && ['quiff', 'curl', 'afro', 'mohawk', 'bun'].includes(c.hair) ? 'crop' : c.hair, [back, front] = PT_HAIR[flat](U('h'), hD, hL);
  const [ew, eu, ed, et] = PT_EYE[c.eye], bc = c.hair === 'none' ? '#4a3a34' : ptMix(hc, '#14151d', c.hc > 3 ? .45 : .2), thick = { soft: 4.6, thick: 7, thin: 2.6, arch: 4, flat: 5 }[c.brow] * (m ? 1 : .82);
  const eye = s => { const x = 120 + s * 19.5, y = 85, d = `M${x - s * ew} ${y + 1}Q${x - s} ${y - eu * 2} ${x + s * ew} ${y - et}Q${x + s} ${y + ed * 2} ${x - s * ew} ${y + 1}z`, id = `${g}e${s > 0 ? 1 : 0}`; return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#fff"/><g clip-path="url(#${id})"><circle cx="${x}" cy="${y - 1}" r="6.1" fill="${col('ec')}"/><circle cx="${x}" cy="${y - 1}" r="3.2" fill="#0c0d14"/><circle cx="${x + 2.2}" cy="${y - 3.4}" r="1.9" fill="#fff"/></g>${line(`M${x - s * ew} ${y + 1}Q${x - s} ${y - eu * 2} ${x + s * ew} ${y - et}`, ink, m ? 2.8 : 3.4)}${m ? '' : line(`M${x + s * (ew - 1)} ${y - et - 1}l${s * 4.5} -3.5`, ink, 2.6)}${c.eye === 'mono' ? '' : line(`M${x - s * (ew - 3)} ${y - eu - 1.5}Q${x} ${y - eu * 1.7 - 3} ${x + s * (ew - 1)} ${y - eu - et}`, skD, 1.6)}`; };
  const shut = d => two(s => line(`M${120 + s * 19.5 - 9} ${d}`, ink, 3.4)), brow = s => { const x = 120 + s * 20; return line({ arch: `M${x - s * 11} 73Q${x + s * 3} 60 ${x + s * 12} 71`, flat: `M${x - s * 11} 69.5L${x + s * 11} 68.5` }[c.brow] || `M${x - s * 11} 71Q${x + s * 2} 63.5 ${x + s * 12} 70`, bc, thick); };
  const nose = { small: line('M115 99q5 4 10 0', skX, 2.4) + line('M123 90q2 3 2 6', skD, 2), high: line('M122 80q2 9 6 17q-3 4 -8 3.5', skX, 2.4) + line('M113 98q-2 -1 -1 -4', skD, 2), wide: line('M110 98q1 -5 5 -5M130 98q-1 -5 -5 -5', skD, 2.2) + line('M111 99q9 6 18 0', skX, 2.6), button: `<ellipse cx="120" cy="96" rx="6.5" ry="5" fill="${skD}" opacity=".45"/>` + line('M116 98q1 1.6 2.4 .6M124 98q-1 1.6 -2.4 .6', skX, 2.2) }[c.nose] + line('M119 82v9', skL, 3, ' opacity=".55"');
  const lips = (h1, h2, w) => `<path d="M${120 - w} 109q${w * .55} ${-h1 * 1.5} ${w * .8} ${-h1}q${w * .2} ${h1 * .45} ${w * .4} 0q${w * .25} ${-h1 * .5} ${w * .8} ${h1}q${-w} 3 ${-w * 2} 0z" fill="${lipD}"/><path d="M${120 - w} 109q${w} 3 ${w * 2} 0q${-w * .4} ${h2} ${-w} ${h2}t${-w} ${-h2}z" fill="${lip}"/>`;
  const mouth = { smile: `<path d="M108 107q12 5 24 0q-3 9 -12 9t-12 -9z" fill="${lip}"/>${line('M107 106q13 8 26 0', lipD, 2.6)}`, grin: `<path d="M106 105q14 4 28 0q-1 13 -14 13t-14 -13z" fill="#fff" stroke="${lipD}" stroke-width="2.6" stroke-linejoin="round"/>`, full: lips(5, 9, 13), thin: lips(2, 4, 12) }[c.mouth];
  const jaw = { oval: 'M79 84Q84 98 97 98Q120 94 143 98Q156 98 161 84Q161 107 143 119Q131 128 120 128T97 119Q79 107 79 84z', round: 'M77 86Q83 98 97 98Q120 94 143 98Q157 98 163 86Q163 113 142 123Q131 128 120 128T98 123Q77 113 77 86z', square: 'M79 86Q84 98 97 98Q120 94 143 98Q156 98 161 86V95Q161 111 148 120Q136 129 120 129T92 120Q79 111 79 95z', slim: 'M80 84Q86 98 99 98Q120 94 141 98Q154 98 160 84Q158 101 136 121Q128 130 120 130T104 121Q82 101 80 84z' }[c.shape];
  const stache = 'M120 101q-9 -4 -18 5q10 3 18 1q8 2 18 -1q-9 -9 -18 -5z', beard = { none: '', stubble: `<path d="${jaw}" fill="${hD}" opacity=".24"/>`, stache: `<path d="${stache}" fill="${hD}"/>`, goatee: `<path d="${stache}" fill="${hD}"/><path d="M108 116q12 4 24 0q-1 15 -12 15t-12 -15z" fill="${hD}"/>`,
    full: `<path d="${jaw}" fill="${hD}"/><path d="M104 104q16 -5 32 0q-1 15 -16 15t-16 -15z" fill="${sk}"/>`, long: `<path d="${jaw}" fill="${hD}"/><path d="M84 108Q90 146 120 148T156 108Q140 124 120 124T84 108z" fill="${hD}"/>${line('M104 128q2 8 6 12M120 128v14M136 128q-2 8 -6 12', hc, 2.4)}<path d="M104 104q16 -5 32 0q-1 14 -16 14t-16 -14z" fill="${sk}"/>` }[c.beard];
  const mark = { none: '', blush: two(s => `<ellipse cx="${120 + s * 28}" cy="100" rx="8" ry="5" fill="#ff6f7d" opacity=".38"/>`), dots: two(s => [[22, 96], [28, 99], [32, 94], [26, 93]].map(([x, y]) => `<circle cx="${120 + s * x}" cy="${y}" r="1.4" fill="${skX}" opacity=".7"/>`).join('')) + `<circle cx="117" cy="92" r="1.2" fill="${skX}" opacity=".6"/>`, mole: `<circle cx="137" cy="103" r="2" fill="${ptMix(skX, '#000000', .3)}"/>`, dimple: two(s => line(`M${120 + s * 20} 105q${s * 3} 3 0 7`, skX, 2)) }[c.mark];
  const lens = c.specs === 'round' ? s => `<circle cx="${120 + s * 20}" cy="86" r="14.5"/>` : s => `<rect x="${120 + s * 20 - 15.5}" y="75" width="31" height="22" rx="7"/>`, specs = has('glass') || c.specs === 'sun' ? `<path d="M83 76h74v5q-3 20 -19 20q-13 0 -15 -15h-6q-2 15 -15 15q-16 0 -19 -20z" fill="#0d1018"/>${line('M91 83l8 -3M129 83l8 -3', '#7fb0ff', 3)}${c.specs === 'sun' ? line('M83 76h74', gc, 3) : ''}` : c.specs === 'none' ? '' : `<g fill="rgba(210,230,255,.16)" stroke="${gc}" stroke-width="3">${two(lens)}<path d="M114 84q6 -4 12 0M85 82l-6 -2M155 82l6 -2" fill="none"/></g>`;
  const hat = !worn ? '' : c.hat === 'cap' ? `<path d="M74 64Q70 18 120 18T166 64Q120 48 74 64z" fill="${kc}"/>${line('M120 19v32M98 24q-8 12 -8 32M142 24q8 12 8 32', kD, 1.8)}<path d="M78 64Q120 42 162 64Q172 76 156 73Q120 58 84 73Q68 76 78 64z" fill="${kD}"/>` : `<path d="M73 60Q70 12 120 12T167 60z" fill="${kc}"/>${line('M92 26q-6 14 -6 30M110 18q-3 18 -3 38M130 18q3 18 3 38M148 26q6 14 6 30', kD, 2)}<rect x="70" y="52" width="100" height="17" rx="8" fill="${kD}"/>`;
  const headG = `<g class="n-h">${back}${two(s => `<ellipse cx="${120 + s * 42}" cy="87" rx="7" ry="10" fill="${sk}"/>${line(`M${120 + s * 43} 82q${s * 3} 4 0 9`, skD, 2)}`)}<path d="${PT_SHAPE[c.shape]}" fill="${U('f')}"/>${beard}${mark}
    <g class="n-lid"><g class="n-eo">${two(eye)}</g></g><g class="n-eh">${shut('88q9 -11 18 0')}</g><g class="n-es">${shut('85q9 7 18 0')}</g><g class="n-bn">${two(brow)}</g>${nose}
    <g class="n-mz"><g class="n-ms">${mouth}</g><path class="n-mo" d="M106 104q14 3 28 0q-1 17 -14 17t-14 -17z" fill="#7d2331"/><path class="n-mo" d="M108 105q12 2.5 24 0l-1 5q-11 2 -22 0z" fill="#fff"/><path class="n-mg" d="M110 113q10 -8 20 0" fill="none" stroke="${lipD}" stroke-width="3.6" stroke-linecap="round"/><ellipse class="n-mn" cx="120" cy="110" rx="4" ry="4.6" fill="#7d2331"/><path class="n-mw" d="M109 110q5.5 -5 11 0t11 0" fill="none" stroke="${lipD}" stroke-width="3.4" stroke-linecap="round"/></g>
    ${front}${hat}${specs}${c.hat === 'phones' ? `${line('M75 84Q68 14 120 14T165 84', kc, 6)}${two(s => `<rect x="${120 + s * 46 - 8}" y="71" width="16" height="31" rx="8" fill="${kc}"/><rect x="${120 + s * 41 - 3}" y="75" width="6" height="23" rx="3" fill="${kD}"/>`)}` : ''}${has('band') && !worn ? '<path d="M79 50Q120 32 161 50L163 63Q120 46 77 63z" fill="#f4f5f7"/><path d="M114 42h12v11h-12z" fill="#ff6b5e"/>' : ''}${has('crown') ? '<path d="M92 34l-6 -32l18 14l16 -22l16 22l18 -14l-6 32q-28 -9 -56 0z" fill="#ffc53d"/><circle cx="120" cy="20" r="5" fill="#ff6b5e"/>' : ''}
    <g class="n-brw" fill="none" stroke="${bc}" stroke-width="${thick + 1}" stroke-linecap="round"><path d="M88 65l21 9M152 65l-21 9"/></g><g class="n-st" fill="#dfe7f5"><circle cx="82" cy="60" r="6"/><circle cx="158" cy="60" r="6"/></g><path class="n-sw" d="M168 50q9 13 0 18q-10 -5 0 -18z" fill="#8fd3ff"/></g>`;
  return `<svg viewBox="${face ? '56 4 128 130' : head === 'bust' ? '52 16 136 146' : '42 20 156 278'}" aria-hidden="true"><defs>${defs}</defs>${face ? `<g class="n-b">${headG}</g>` : `<ellipse class="n-sh" cx="120" cy="291" rx="54" ry="6" fill="#10182a"/><g class="n-b">${body}${arm(-1)}<g transform="translate(16.8 17.6) scale(.86)">${headG}</g>${arm(1)}</g>
    <g class="n-zz" fill="#7fb0ff" font-size="20"><text x="176" y="62">z</text><text x="190" y="42" font-size="28">z</text></g><g class="n-dot" fill="#7fb0ff"><circle cx="172" cy="56" r="5"/><circle cx="184" cy="44" r="6.5"/><circle cx="198" cy="28" r="8.5"/></g>`}</svg>`;
}

/* ---------- making the look ---------- */
// The tabs of the maker: name, what each one sets, and whether the whole figure is shown instead of the face
const PT_TABS = [['Dáng', ['sex', 'build'], 1], ['Da', ['skin']], ['Mặt', ['shape']], ['Tóc', ['hc', 'hair']], ['Mắt', ['ec', 'eye']], ['Lông mày', ['brow']], ['Mũi', ['nose']], ['Miệng', ['lc', 'mouth']], ['Râu', ['beard']], ['Má', ['mark']], ['Kính', ['gc', 'specs']], ['Mũ', ['kc', 'hat']], ['Áo', ['tc', 'top'], 1], ['Quần', ['pc', 'bot'], 1]];
let ptDraft = null, ptTab = 0;
// the other figure: what was only the default for the first one changes along
const ptSex = (c, v) => c.sex === v ? {} : v === 'f' ? { sex: v, beard: 'none', ...(c.hair === 'quiff' ? { hair: 'pony' } : {}), ...(c.bot === 'short' ? { bot: 'long' } : {}) } : { sex: v, ...(c.hair === 'pony' ? { hair: 'quiff' } : {}), ...(c.bot === 'long' ? { bot: 'short' } : {}), ...(c.top === 'crop' ? { top: 'tank' } : {}) };
const ptHead = { sex: 'Giới tính', build: 'Vóc dáng' };
function ptMake() {
  ptDraft = { ...ptNow() }; ptTab = 0;
  openSheet(`<div class="pt-top"><div class="sheet-h"><button class="link pt-x" data-act="ptCancel">Hủy</button><h3>${ptMade() ? 'Chỉnh cộng sự' : 'Tạo cộng sự'}</h3><button class="link" data-act="ptNext">${ptMade() ? 'Lưu' : 'Tiếp'}</button></div>
      <div class="pt-pv"><div id="ptPv"></div><button class="icon pt-r" data-act="ptRand" aria-label="Ngẫu nhiên">${ic('refresh')}</button></div>
      <div class="pt-tabs" role="tablist">${PT_TABS.map(([n], i) => `<button role="tab" data-act="ptTab" data-v="${i}">${n}</button>`).join('')}</div></div><div id="ptOpts"></div>`);
  $('#sheetPanel').scrollTop = 0; ptDraw('hi');
}
function ptDraw(mood) {
  const c = ptDraft, [, keys, full] = PT_TABS[ptTab], fig = (set, whole) => niuSvg(!whole, 1, [], { ...c, ...set });
  $('#ptPv').className = full ? 'full' : ''; $('#ptPv').innerHTML = `<span class="niu" data-m="${mood || 'idle'}" aria-hidden="true">${niuSvg(full ? false : 'bust', 1, [], c)}</span>`; if (mood) niuMood($('#ptPv .niu'), mood, 'idle', 1900);
  document.querySelectorAll('.pt-tabs button').forEach((b, i) => { b.classList.toggle('on', i === ptTab); b.setAttribute('aria-selected', i === ptTab); });
  $('#ptOpts').innerHTML = keys.map(k => {
    if (k === 'skin') return `<div class="pt-f">${PT_COL.skin[1].map((x, i) => `<button class="${c.skin === i ? 'on' : ''}" data-act="ptSet" data-k="skin" data-v="${i}" aria-label="Màu da ${i + 1}" aria-pressed="${c.skin === i}">${fig({ skin: i })}</button>`).join('')}</div>`;
    if (PT_COL[k]) return { gc: c.specs === 'none', kc: c.hat === 'none', hc: false }[k] ? '' : `<div class="pt-c">${PT_COL[k][1].map((x, i) => `<button class="${c[k] === i ? 'on' : ''}" style="--c:${x}" data-act="ptSet" data-k="${k}" data-v="${i}" aria-label="${PT_COL[k][0]} ${i + 1}" aria-pressed="${c[k] === i}"></button>`).join('')}</div>`;
    return `${ptHead[k] ? `<h4>${ptHead[k]}</h4>` : ''}<div class="pt-f${full ? ' fig' : ''}">${PT_OPT[k].map(([v, n]) => `<button class="${c[k] === v ? 'on' : ''}" data-act="ptSet" data-k="${k}" data-v="${v}" aria-pressed="${c[k] === v}">${fig({ ...(k === 'sex' ? ptSex(c, v) : { [k]: v }), ...(k === 'hair' ? { hat: 'none' } : {}) }, full)}<small>${n}</small></button>`).join('')}</div>`;
  }).join('');
}
/* ---------- the name, and the way of talking ---------- */
let ptNaming = false; // a new look waits for its name
function ptNameOpen(isNew) {
  if (!isNew) ptDraft = { ...ptNow() }; ptNaming = isNew; const c = ptDraft;
  openSheet(`<div class="sheet-h"><h3>Đặt tên cho cộng sự</h3><button class="link" data-act="${isNew ? 'ptBack' : 'closeSheet'}">${isNew ? 'Quay lại' : 'Đóng'}</button></div>
    <div class="pt-pv"><div id="ptPv" class="full"><span class="niu" data-m="hi" aria-hidden="true">${niuSvg(false, 1, [], c)}</span></div></div>
    <input id="ptName" class="pt-n" maxlength="14" autocomplete="off" aria-label="Tên cộng sự" value="${ptMade() ? esc(c.name) : ''}" placeholder="Tên, ví dụ: Tí">
    <h4>Cách nói chuyện</h4>${[['hard', 'Nói thẳng', 'Thiếu 3 hiệp. Bỏ dở thì đừng hỏi sao chưa to.'], ['soft', 'Nhẹ nhàng', 'Hôm nay thiếu 3 hiệp, buổi sau mình làm bù nhé.']].map(([v, n, t]) => `<button class="pt-t${c.tone === v ? ' on' : ''}" data-act="ptTone" data-v="${v}" aria-pressed="${c.tone === v}"><b>${n}</b><small>“${t}”</small></button>`).join('')}
    <button class="cta mt" data-act="ptSave">${isNew ? 'Tập cùng nhau' : 'Lưu'}</button>`); $('#sheetPanel').scrollTop = 0;
}
function ptStore() { S.partner = ptClean(ptDraft); save(); render(); openNiu(); niuMood($('.n-big'), 'go', 'idle', 2600); niuStars($('.n-big')); }
const ptActs = {
  ptOpen: () => ptMake(), ptRename: () => ptNameOpen(false), ptCancel: () => ptMade() ? openNiu() : closeSheet(), ptBack: () => { const d = ptDraft; ptMake(); ptDraft = d; ptDraw(); },
  ptTab: (d, b) => { ptTab = +d.v; ptDraw(); $('#sheetPanel').scrollTop = 0; b.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: niuStill() ? 'auto' : 'smooth' }); },
  ptSet: d => {
    if (d.k === 'sex') Object.assign(ptDraft, ptSex(ptDraft, d.v)); else ptDraft[d.k] = PT_COL[d.k] ? +d.v : d.v;
    ptDraw(d.k === 'mouth' ? '' : ['top', 'sex'].includes(d.k) ? 'go' : '');
  },
  ptRand: () => { const c = ptDraft, r = l => Math.floor(Math.random() * l.length); for (const k in PT_OPT) if (k !== 'sex') c[k] = PT_OPT[k][r(PT_OPT[k])][0]; for (const k in PT_COL) c[k] = r(PT_COL[k][1]);
    if (c.sex === 'f') c.beard = 'none'; else { if (Math.random() < .6) c.beard = 'none'; if (c.top === 'crop') c.top = 'tee'; c.lc = 0; } if (Math.random() < .6) c.hat = 'none'; if (Math.random() < .5) c.specs = 'none'; ptDraw('go'); },
  ptNext: () => ptMade() ? ptStore() : ptNameOpen(true),
  ptTone: d => { ptDraft.tone = d.v; document.querySelectorAll('.pt-t').forEach(b => { b.classList.toggle('on', b.dataset.v === d.v); b.setAttribute('aria-pressed', b.dataset.v === d.v); }); niuMood($('#ptPv .niu'), d.v === 'hard' ? 'mad' : 'hi', 'idle', 2200); },
  ptSave: () => { const n = $('#ptName').value.trim(); if (!n) { toast('Đặt tên cho cộng sự đã'); $('#ptName').focus(); return; } ptDraft.name = n; ptStore(); },
};
