// The partner on screen (drawn in js/partner.js; "niu" in the code is the name of an older mascot). niu(mood) gives the picture for a template, '' when it is switched off in settings.
// Moods: idle, hi, up (lifting), go (jumping), five (high five), zz (asleep), eat, think, tired, mad, calm. Classic script.
const niuOn = () => S.settings.figure === true; // the drawn partner is off for everyone: the user did not like the look. What it had to say about a session stays, without the picture
let niuN = 0, niuAte = 0, niuWon = 0, niuHinted = false; const niuBorn = Date.now();
// tap: true makes it a button that reacts. cls: where it stands (see the styles).
const niu = (mood = 'idle', cls = '', tap = false) => !niuOn() ? '' : tap ? `<button class="niu ${cls}" data-m="${mood}" data-act="niu" aria-label="${cls === 'n-home' && niuTodo() ? `${esc(ptName())}, ${niuTodo()} việc nên làm` : esc(ptName())}">${niuSvg()}${cls === 'n-home' && niuTodo() ? `<i class="n-cnt">${niuTodo()}</i>` : ''}</button>` : `<span class="niu ${cls}" data-m="${mood}" aria-hidden="true">${niuSvg()}</span>`;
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
  const at = el.classList.contains('n-home') ? niuHome() : el.classList.contains('n-food-at') ? niuFood() : el.classList.contains('n-rest') ? ['idle', ['Thở sâu vào', 'Uống ngụm nước đi', 'Hiệp sau mạnh hơn nhé'][niuK % 3]] : ['idle', `${ptName()} đây!`];
  const back = at[0] === 'go' ? 'idle' : at[0], m = back === 'zz' ? 'hi' : back === 'tired' ? 'tired' : NIU_TAP[niuK % NIU_TAP.length]; niuK++;
  niuMood(el, m, back, 2600); niuSay(el, at[1]); niuStars(el);
}
function niuStars(el) { // small sparks around Niu
  if (!el || WOW_OFF || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const r = el.getBoundingClientRect();
  for (let k = 0; k < 8; k++) { const s = document.createElement('i'), a = k / 8 * 6.28 + .3, d = r.width * (.55 + Math.random() * .3); s.className = 'n-star'; s.style.left = r.x + r.width / 2 + 'px'; s.style.top = r.y + r.height / 2 + 'px'; document.body.append(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(1)`, opacity: 1, offset: .55 }, { transform: `translate(${Math.cos(a) * d * 1.25}px,${Math.sin(a) * d * 1.25 + 8}px) scale(0)`, opacity: 0 }], { duration: 720 + k * 25, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => s.remove(); }
}
