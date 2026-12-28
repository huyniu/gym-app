// Niu, the mascot: a small blue buffalo calf. niu(mood) gives its picture for a template, '' when it is switched off in settings.
// Moods: idle, hi, up (lifting), go (jumping), zz (asleep), eat, think, tired. Classic script, drawn in SVG, no files to download.
const niuOn = () => S.settings.niu !== false;
let niuN = 0, niuAte = 0, niuWon = 0, niuHinted = false; const niuBorn = Date.now();
function niuSvg(head, age = niuStageOf(meLevel().lv), gear = Array.isArray(S.niu?.on) ? S.niu.on : []) {
  const has = g => gear.includes(g), AX = [84, 76, 66][age - 1], AW = [18, 23, 30][age - 1], HS = [1, .93, .84][age - 1];
  const g = 'nu' + (++niuN), ink = '#0b1430', two = f => f(-1) + f(1);
  const eye = (s, p) => `<path d="M${120 + s * 31 - 8} ${p}" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`;
  const arm = (x, s) => `<g class="${s > 0 ? 'n-ar' : 'n-al'}"><path d="M${x} 174q${s * 22} 8 ${s * 20} 36" fill="none" stroke="#5b97ff" stroke-width="${AW}" stroke-linecap="round"/>${s > 0 ? '<g class="n-food"><circle cx="178" cy="216" r="15" fill="#ff6b5e"/><path d="M178 202q2 -9 9 -10" fill="none" stroke="#7ad17f" stroke-width="5" stroke-linecap="round"/></g>' : ''}</g>`;
  const bar = `<g class="n-bar${has('gold') ? ' gold' : ''}"><rect x="22" y="186" width="196" height="6" rx="3" fill="#c9ced8"/>${[[30, 46], [42, 34], [188, 34], [200, 46]].map(([x, h]) => `<rect x="${x}" y="${189 - h / 2}" width="10" height="${h}" rx="4" fill="#f4f5f7"/>`).join('')}</g>`;
  const BW = [[79, 41], [78, 42], [77, 43]][age - 1], body = age === 1 ? `<path d="M78 176q0 -26 42 -26t42 26v28q0 28 -42 28t-42 -28z" fill="url(#${g})"/><ellipse cx="120" cy="202" rx="25" ry="22" fill="#a9c8ff"/>`
    : age === 2 ? `<path d="M68 174q4 -26 52 -26t52 26q0 18 -10 32q-2 26 -42 26t-42 -26q-10 -14 -10 -32z" fill="url(#${g})"/><path d="M92 180q28 14 56 0q2 40 -28 42q-30 -2 -28 -42z" fill="#a9c8ff"/>`
    : `<path d="M56 172q6 -28 64 -28t64 28q2 22 -20 36q-2 24 -44 24t-44 -24q-22 -14 -20 -36z" fill="url(#${g})"/><path d="M80 172q18 -8 38 0v20q-32 8 -38 -20zM160 172q-18 -8 -38 0v20q32 8 38 -20z" fill="#a9c8ff"/><path d="M120 198v28M102 204h14M124 204h14M103 216h13M124 216h13" stroke="#8fb6ff" stroke-width="5" stroke-linecap="round"/>`;
  return `<svg viewBox="${head ? '14 20 212 150' : '0 0 240 252'}" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6aa1ff"/><stop offset=".55" stop-color="#3d82ff"/><stop offset="1" stop-color="#2459d6"/></linearGradient></defs>
    ${head ? '' : '<ellipse class="n-sh" cx="120" cy="243" rx="56" ry="7" fill="#10182a"/>'}<g class="n-b">
    ${head ? '' : `<path d="M98 220v18M142 220v18" stroke="#2459d6" stroke-width="${[24, 27, 31][age - 1]}" stroke-linecap="round"/>${body}${has('belt') ? `<path d="M${BW[0]} 205q${BW[1]} 11 ${BW[1] * 2} 0v14q-${BW[1]} 12 -${BW[1] * 2} 0z" fill="#f1ead9"/><rect x="109" y="207" width="22" height="17" rx="4" fill="#ffc53d"/><rect x="114" y="212" width="12" height="7" rx="2" fill="#8a5a00"/>` : ''}${has('medal') ? '<path d="M104 160l16 28l16 -28" fill="none" stroke="#ff6b5e" stroke-width="7"/><circle cx="120" cy="192" r="11" fill="#ffc53d" stroke="#c98a12" stroke-width="3"/>' : ''}${arm(AX, -1)}`}
    <g transform="translate(${120 * (1 - HS)} ${(head ? 100 : 160) * (1 - HS)}) scale(${HS})"><g class="n-h"><path d="${["M72 66Q44 60 46 28q14 22 44 22zM168 66q28 -6 26 -38q-14 22 -44 22z", "M70 70Q32 62 36 20q18 28 54 28zM170 70q38 -8 34 -50q-18 28 -54 28z", "M68 76Q16 70 18 14q12 14 24 20q22 12 50 12zM172 76q52 -6 50 -62q-12 14 -24 20q-22 12 -50 12z"][age - 1]}" fill="#f1ead9"/>
    <path class="n-el" d="M58 88q-30 -14 -38 6q12 22 40 14z" fill="#2f6df0"/><path class="n-er" d="M182 88q30 -14 38 6q-12 22 -40 14z" fill="#2f6df0"/>
    <path d="M54 100q0 -56 66 -56t66 56v18q0 48 -66 48t-66 -48z" fill="url(#${g})"/>${has('crown') ? '<path d="M92 50l-5 -32l18 14l15 -22l15 22l18 -14l-5 32q-28 -9 -56 0z" fill="#ffc53d"/><circle cx="120" cy="36" r="5" fill="#ff6b5e"/>' : '<path d="M104 45q2 -16 16 -20q-3 9 4 12q8 -6 14 -2q-5 5 -3 12q-16 8 -31 -2z" fill="#163a9c"/>'}${has('band') ? '<path d="M66 62q54 -19 108 0l7 16q-61 -20 -122 0z" fill="#f4f5f7"/><path d="M112 52h16v12h-16z" fill="#ff6b5e"/>' : ''}
    <g class="n-lid"><g class="n-eo">${two(s => `<ellipse cx="${120 + s * 31}" cy="96" rx="8.5" ry="11" fill="${ink}"/><circle cx="${123 + s * 31}" cy="92" r="3.2" fill="#fff"/>`)}</g></g>
    <g class="n-eh">${two(s => eye(s, '100q8 -13 16 0'))}</g><g class="n-es">${two(s => eye(s, '96q8 8 16 0'))}</g>
    ${has('glass') ? '<path d="M62 84h116v6q-4 24 -27 24q-20 0 -25 -18h-12q-5 18 -25 18q-23 0 -27 -24z" fill="#0b0f1a"/><path d="M74 92l10 -4M140 92l10 -4" stroke="#7fb0ff" stroke-width="4" stroke-linecap="round"/>' : ''}<g class="n-mz"><rect x="76" y="116" width="88" height="46" rx="23" fill="#c4d9ff"/>${two(s => `<ellipse cx="${120 + s * 16}" cy="130" rx="5" ry="4" fill="#2a52a8"/>`)}
    <path class="n-ms" d="M112 142q8 8 16 0" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/><path class="n-mo" d="M109 140h22q-1 15 -11 15t-11 -15z" fill="${ink}"/><path class="n-mg" d="M109 150q11 -9 22 0" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/><ellipse class="n-mn" cx="120" cy="146" rx="4" ry="5" fill="${ink}"/><path class="n-mw" d="M110 147q5 -6 10 0t10 0" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/></g>
    <g class="n-brw" fill="none" stroke="#0b1430" stroke-width="7" stroke-linecap="round"><path d="M74 78l27 11M166 78l-27 11"/></g><g class="n-st" fill="#dfe7f5"><circle cx="94" cy="134" r="8"/><circle cx="146" cy="134" r="8"/></g><path class="n-sw" d="M186 62q10 14 0 20q-11 -5 0 -20z" fill="#8fd3ff"/></g></g>${head ? '' : arm(240 - AX, 1) + bar}</g>
    ${head ? '' : `<g class="n-zz" fill="#7fb0ff" font-size="20"><text x="192" y="62">z</text><text x="206" y="42" font-size="28">z</text></g><g class="n-dot" fill="#7fb0ff"><circle cx="200" cy="52" r="5"/><circle cx="214" cy="40" r="6.5"/><circle cx="231" cy="24" r="8.5"/></g>`}</svg>`;
}
// tap: true makes it a button that reacts. cls: where it stands (see the styles).
const niu = (mood = 'idle', cls = '', tap = false) => !niuOn() ? '' : tap ? `<button class="niu ${cls}" data-m="${mood}" data-act="niu" aria-label="${cls === 'n-home' && niuTodo() ? `Niu, ${niuTodo()} việc nên làm` : 'Niu'}">${niuSvg()}${cls === 'n-home' && niuTodo() ? `<i class="n-cnt">${niuTodo()}</i>` : ''}</button>` : `<span class="niu ${cls}" data-m="${mood}" aria-hidden="true">${niuSvg()}</span>`;
const niuHead = (cls = '', mood = 'idle') => niuOn() ? `<span class="niu nh ${cls}" data-m="${mood}" aria-hidden="true">${niuSvg(true)}</span>` : '';
const niuBusy = () => niu('think', 'n-e') || ic('refresh'); // in place of the loading icon
function niuMood(el, m, back, ms) { // change the mood in place, and go back after a while
  if (!el) return; el.dataset.m = m; clearTimeout(el._t); if (back) el._t = setTimeout(() => { if (el.isConnected) el.dataset.m = back; }, ms);
}
function niuSay(el, text) {
  if (!el || !text) return; el.querySelector('.n-say')?.remove(); const b = document.createElement('i'); b.className = 'n-say'; b.textContent = text; el.append(b); clearTimeout(el._s); el._s = setTimeout(() => b.remove(), 2600);
}

/* ---------- how Niu feels on each page ---------- */
function niuHome() {
  const st = schedState(), done = S.workouts.find(w => dayKey(w.startedAt) === dayKey());
  if (done) { const r = niuRoast(done); return [r.mood, r.say]; }
  if (recOverall().pct < 55) return ['zz', 'Cơ còn mỏi, nay nghỉ nhé'];
  if (st && !homePick && !st.todayR && !st.lag) return ['zz', 'Nay là ngày nghỉ'];
  const n = streakDays(); return ['idle', n >= 3 ? `${n} ngày rồi, giữ nhịp nào` : 'Vào tập thôi!'];
}
function niuFood() {
  const t = targets(S.profile), d = dayTotals(foodDay), p = Math.round(t.protein - d.p), today = foodDay === dayKey() || foodDay === logDay();
  if (d.kcal > t.kcal * 1.08) return ['tired', 'No quá rồi…'];
  if (!d.kcal) return today && new Date().getHours() >= 22 ? ['zz', 'Khuya rồi, ngủ thôi'] : ['idle', 'Bụng đói meo'];
  return p <= 0 ? ['go', 'Đủ đạm rồi!'] : ['idle', `Còn ${p} g đạm nữa`];
}
// The mood a page is drawn with. Short ones (waving, eating, jumping) end by themselves through niuSettle().
const niuAt = { home: () => { const m = niuHome()[0].replace('mad', 'idle'); return m === 'idle' && Date.now() - niuBorn < 5e3 ? 'hi' : m === 'go' ? 'idle' : m; },
  food: () => { const now = Date.now(), [m] = niuFood(); return now - niuWon < 3500 ? 'go' : now - niuAte < 4500 ? 'eat' : m === 'go' ? 'idle' : m; } };
function niuSettle() { // after every render
  niuRefresh(); if (S.niu?.lv == null && S.workouts.length) niuGrow();
  if (!niuHinted && !WOW_OFF && document.querySelector('.n-home')) { niuHinted = true; setTimeout(() => { const j = niuJobs()[0], n = document.querySelector('.n-home'); if (j && n && $('#sheet').hidden) niuSay(n, j[2]); }, 1500); }
  document.querySelectorAll('.niu[data-m=hi]:not(.keep),.niu[data-m=eat]').forEach(el => niuMood(el, el.dataset.m, 'idle', el.dataset.m === 'hi' ? 3600 : 3000));
  document.querySelectorAll('.niu.n-food-at[data-m=go]').forEach(el => niuMood(el, 'go', 'idle', 3000));
}
const NIU_TAP = ['go', 'up', 'hi', 'eat']; let niuK = 0;
function niuTap(el) {
  const at = el.classList.contains('n-home') ? niuHome() : el.classList.contains('n-food-at') ? niuFood() : el.classList.contains('n-rest') ? ['idle', ['Thở sâu vào', 'Uống ngụm nước đi', 'Hiệp sau mạnh hơn nhé'][niuK % 3]] : ['idle', 'Niu đây!'];
  const back = at[0] === 'go' ? 'idle' : at[0], m = back === 'zz' ? 'hi' : back === 'tired' ? 'tired' : NIU_TAP[niuK % NIU_TAP.length]; niuK++;
  niuMood(el, m, back, 2600); niuSay(el, at[1]); niuStars(el);
}
function niuStars(el) { // small sparks around Niu
  if (!el || WOW_OFF || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const r = el.getBoundingClientRect();
  for (let k = 0; k < 8; k++) { const s = document.createElement('i'), a = k / 8 * 6.28 + .3, d = r.width * (.55 + Math.random() * .3); s.className = 'n-star'; s.style.left = r.x + r.width / 2 + 'px'; s.style.top = r.y + r.height / 2 + 'px'; document.body.append(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(1)`, opacity: 1, offset: .55 }, { transform: `translate(${Math.cos(a) * d * 1.25}px,${Math.sin(a) * d * 1.25 + 8}px) scale(0)`, opacity: 0 }], { duration: 720 + k * 25, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => s.remove(); }
}
