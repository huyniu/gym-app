// Home: the three rings of the week and the stars. Classic script: shares the global scope.
/* ---------- the week: three rings, and a star when all three are full ----------
   Counted from what is logged, nothing is stored; only the week that was already celebrated is remembered on this phone. */
const WQ_KEY = 'gymlog.wq', WQ_DAYS = 5;
function weekQuest(ws = weekStart()) {
  const d0 = dayKey(ws), days = Array.from({ length: 7 }, (_, i) => addDays(d0, i)), t = S.profile ? targets(S.profile) : null, end = dayStart(addDays(d0, 7));
  const l = [['nW', S.workouts.filter(w => w.startedAt >= ws && w.startedAt < end).length, weekGoal(ws) || 3, 'buổi tập'],
    ['protein', t ? days.filter(k => dayTotals(k).p >= t.protein * .9).length : 0, WQ_DAYS, 'ngày đủ đạm'],
    ['sleep', days.filter(k => S.sleep?.[k] && sleepMin(S.sleep[k]) + Math.min(napMin(k), NAP_CAP) >= 420).length, WQ_DAYS, 'đêm ngủ đủ 7 tiếng']];
  return { ws, l, full: l.every(x => x[1] >= x[2]) };
}
const weekStars = (n = 26) => Array.from({ length: n }, (_, i) => weekQuest(weekStart(dayStart(addDays(dayKey(weekStart()), -7 * (n - 1 - i))) + 432e5)));
const starSvg = (on, size = 58) => `<svg class="wq-s${on ? ' on' : ''}" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><path d="M50 9l12.500 26.500 29 3.800-21.300 20 5.400 28.700L50 74 24.400 88l5.400-28.700L8.500 39.300l29-3.800z"/></svg>`;
const wqRings = q => q.l.map(([k, n, g, w], i) => `<button ${['data-act="tab" data-tab="history"', 'data-act="tab" data-tab="nutrition"', `data-act="sleepLog" data-k="${dayKey()}"`][i]} aria-label="${n} trên ${g} ${w}">${medal(k, Math.min(1, n / g), n >= g)}<b>${n}<small>/${g}</small></b></button>`).join('');
function questRow() {
  if (isNewUser()) return ''; const q = weekQuest(), n = weekStars().filter(x => x.full).length;
  if (q.full && !WOW_OFF) setTimeout(wqParty, 700);
  return `<div class="wq">${wqRings(q)}<button data-act="starOpen" aria-label="${n} sao tuần">${starSvg(q.full)}<b>${n}<small> sao</small></b></button></div>`;
}
function wqParty() {
  if (tab !== 'workout' || S.active || !$('#sheet').hidden) return; const q = weekQuest(); if (!q.full) return;
  try { if (localStorage.getItem(WQ_KEY) === String(q.ws)) return; localStorage.setItem(WQ_KEY, q.ws); } catch (e) { return; }
  wowShow(`<div class="wq-p">${starSvg(true, 190)}<div class="wq-n">Tuần trọn vẹn</div><div class="wq">${q.l.map(x => `<span>${medal(x[0], 1, true)}</span>`).join('')}</div></div>`, { cls: 'wow-star', burst: true, onOpen: () => buzz([40, 60, 40, 60, 160]) });
}
function openStars() {
  const l = weekStars(), q = l[l.length - 1];
  openSheet(`<div class="sheet-h"><h3>Sao tuần</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="wq-l">${q.l.map(([k, n, g, w]) => `<div>${medal(k, Math.min(1, n / g), n >= g)}<span><b>${n}<small>/${g}</small></b>${w}</span></div>`).join('')}</div>
    <p class="wq-t">Đầy cả ba vòng trong tuần là được một sao</p>
    <div class="wq-g">${l.map((x, i) => `<span class="${i === l.length - 1 ? 'now' : ''}" aria-label="Tuần ${dMon(x.ws)}${x.full ? ', có sao' : ''}">${starSvg(x.full, 34)}</span>`).join('')}</div>`);
}
const weekActs = { starOpen: () => openStars() };
