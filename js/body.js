// Body: weigh-ins and measurements, calorie advice, sleep, body composition, Big 3, badges, profile, goals, weekly report.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).
let bodyCh = 'w', bodyAll = false; // body history: show the latest 7 unless expanded

// kg per week from a least-squares line through the last 28 days of weigh-ins
function weightSlope(until = Date.now()) {
  const xs = bodyLog().filter(b => b.w && b.t > until - 28 * 864e5 && b.t <= until);
  if (xs.length < 4 || xs[xs.length - 1].t - xs[0].t < 10 * 864e5) return null;
  const mx = xs.reduce((a, b) => a + b.t, 0) / xs.length, my = xs.reduce((a, b) => a + b.w, 0) / xs.length;
  const k = xs.reduce((a, b) => a + (b.t - mx) * (b.w - my), 0) / xs.reduce((a, b) => a + (b.t - mx) ** 2, 0);
  return { perWeek: k * 7 * 864e5, now: my + k * (until - mx) };
}
function tetProjection() {
  const s = weightSlope(); if (!s) return null;
  const gd = goalDeadline(), weeks = (new Date(gd.date + 'T00:00') - Date.now()) / (7 * 864e5); if (weeks <= 0) return null;
  const c = bodyComp(), at = s.now + s.perWeek * weeks;
  return { now: s.now, perWeek: s.perWeek, weeks, at, leanNow: c.lean, bf: c.bf, label: gd.label,
    bfAt: c.bf != null && c.lean ? Math.max(3, (1 - c.lean / at) * 100) : null }; // assumes lean mass is kept
}
function weekReport(ws) { return cutHold(() => weekSum(ws)); }
function weekSum(ws) {
  const we = ws + 7 * 864e5, days = Array.from({ length: 7 }, (_, i) => dayKey(ws + i * 864e5 + 12 * 36e5)).filter(k => k <= dayKey());
  const wos = S.workouts.filter(w => w.startedAt >= ws && w.startedAt < we), plan = weekGoal(ws);
  const sets = weekSets(ws), short = MAJOR.filter(m => sets[m].n < SET_TARGET[m][0]);
  const p = S.profile, t = p ? targets(p) : null, fed = days.filter(k => (S.food[k] || []).length);
  const kcal = fed.length ? fed.reduce((a, k) => a + dayTotals(k).kcal, 0) / fed.length : null, prot = fed.length ? fed.reduce((a, k) => a + dayTotals(k).p, 0) / fed.length : null;
  const nights = days.map(k => S.sleep?.[k]).filter(Boolean), sleep = nights.length ? nights.reduce((a, e) => a + sleepMin(e), 0) / nights.length : null;
  const scored = days.filter(k => { const h = dayHas(k); return h.t || h.f || h.s || h.w; }).map(k => dayScore(k).score);
  const wNow = avgWeight(ws, we), wPrev = avgWeight(ws - 7 * 864e5, ws), rev = S.bodyRev?.[ws];
  return { ws, days: days.length, wos: wos.length, plan, setsTotal: wos.reduce((a, w) => a + w.exercises.reduce((b, e) => b + e.sets.length, 0), 0), short,
    kcal, prot, t, fed: fed.length, sleep, nights: nights.length, score: scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null,
    wNow, wPrev, rev, prs: wos.reduce((a, w) => a + (w.prs || []).length, 0) };
}
// A finished week next to the one before it; nothing when that one is empty
function weekVs(r) {
  const q = weekReport(weekStart(r.ws - 36e5)); if (r.ws >= weekStart() || !q.wos && !q.fed && !q.nights) return '';
  const it = [['Điểm', r.score, q.score, x => fmtSigned(x), 1], ['Hiệp', r.wos || q.wos ? r.setsTotal : null, q.setsTotal, x => fmtSigned(x), 1], ['Calo', r.kcal, q.kcal, x => fmtSigned(Math.round(x)), 0], ['Đạm', r.prot, q.prot, x => fmtSigned(Math.round(x)) + ' g', 1], ['Ngủ', r.sleep, q.sleep, x => fmtSigned(Math.round(x)) + ' phút', 1]].filter(i => i[1] != null && i[2] != null);
  return it.length < 2 ? '' : `<div class="wr-v"><p>So với tuần trước</p><div>${it.map(([l, a, b, f, good]) => { const d = Math.round(a - b); return `<span><b class="${!d || !good ? '' : d > 0 ? 'up' : 'dn'}">${d ? f(d) : 'Bằng'}</b>${l}</span>`; }).join('')}</div></div>`;
}
let reportWeek = null;
// The seven days side by side: sets, calories, protein, sleep. Blue = the day reached its goal
function weekGrid(r) {
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(r.ws); d.setDate(d.getDate() + i); return dayKey(d); }), today = dayKey(), t = r.t, off = 'var(--warn)';
  const sets = days.map(k => trainedOn(k).reduce((a, w) => a + w.exercises.reduce((b, e) => b + workSets(e.sets).length, 0), 0)), food = days.map(k => (S.food[k] || []).length ? dayTotals(k) : null), sl = days.map(k => S.sleep?.[k] ? sleepMin(S.sleep[k]) : 0);
  const row = (name, v, goal, ok, val, bad) => { const mx = goal || Math.max(1, ...v); return `<div class="wkg-r"><span>${name}</span>${v.map((x, i) => `<i class="${days[i] > today ? 'nx' : x && ok(x) ? 'ok' : ''}">${x ? `<u style="height:${Math.round(Math.max(.12, Math.min(1, x / mx)) * 100)}%"></u>` : ''}</i>`).join('')}<b${bad ? ` style="color:${off}"` : ''}>${val}</b></div>`; };
  return `<div class="wkg"><div class="wkg-r wkg-h"><span></span>${days.map((k, i) => `<em class="${k === today ? 'on' : ''}">${i < 6 ? 'T' + (i + 2) : 'CN'}</em>`).join('')}<b></b></div>
    ${row('Tập', sets, 0, () => true, `${r.setsTotal}<small> hiệp</small>`)}
    ${row('Calo', food.map(f => f ? f.kcal : 0), t?.kcal, x => !t || Math.abs(x - t.kcal) <= t.kcal * .1, r.kcal == null ? '—' : `${fmtNum(Math.round(r.kcal))}${t ? `<small>/${fmtNum(t.kcal)}</small>` : ''}`, t && r.kcal != null && Math.abs(r.kcal - t.kcal) > t.kcal * .1)}
    ${row('Đạm', food.map(f => f ? f.p : 0), t?.protein, x => !t || x >= t.protein * .9, r.prot == null ? '—' : `${Math.round(r.prot)}<small>${t ? '/' + t.protein : ''} g</small>`, t && r.prot != null && r.prot < t.protein * .9)}
    ${row('Ngủ', sl, 480, x => x >= 420, r.sleep == null ? '—' : fmtHM(r.sleep), r.sleep != null && r.sleep < 420)}
    ${days.some(stepsOf) ? row('Bước', days.map(stepsOf), stepGoal(), x => x >= stepGoal(), fmtNum(Math.round(meanOf(days.map(stepsOf).filter(Boolean))))) : ''}</div>`;
}
function weekLife(ws) { // the week outside the gym: only what was written down
  const ks = Array.from({ length: 7 }, (_, i) => addDays(dayKey(ws + 36e5), i)), md = ks.map(k => moodOf(k)?.m).filter(Boolean), hb = ks.reduce((a, k) => a + (S.habitLog?.[k]?.length || 0), 0), fo = ks.reduce((a, k) => a + focusMin(k), 0), dn = (S.todos || []).filter(t => t.done && ks.includes(dayKey(t.done))).length, sp = sumV((S.spend || []).filter(x => ks.includes(x.k)));
  return [md.length && ['Tâm trạng', fmtNum(Math.round(meanOf(md) * 10) / 10) + ' trên 5'], hb && ['Lần giữ thói quen', fmtNum(hb)], dn && ['Việc đã xong', fmtNum(dn)], fo && ['Tập trung', fo < 60 ? fo + ' phút' : fmtHM(fo)], sp && ['Đã chi', vnd(sp)]].filter(Boolean);
}
function openWeekReport(ws) {
  reportWeek = ws = ws ?? (new Date().getDay() === 1 ? weekStart() - 7 * 864e5 : weekStart());
  const r = weekReport(ws), pj = tetProjection(), lbl = x => new Date(x).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
  const line = (ok, label, val) => `<div class="wr-l"><span class="grow">${label}</span><b${ok === false ? ' style="color:var(--warn)"' : ''}>${val}</b></div>`; // amber: below the goal
  const over = ws < weekStart(), best = [...new Set(S.workouts.filter(w => w.startedAt >= ws && w.startedAt < ws + 7 * 864e5).flatMap(w => w.prs || []))]; // a week that is still running is not judged on its workouts and muscles
  openSheet(`<div class="sheet-h"><h3>Tuần ${lbl(ws)} – ${lbl(ws + 6 * 864e5)}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="wr-top"><div><b style="color:${r.score == null ? 'var(--muted)' : scoreCol(r.score)}">${r.score ?? '—'}</b><small>Điểm</small></div>
      <div><b>${r.wos}${r.plan ? `<small>/${r.plan}</small>` : ''}</b><small>Buổi tập</small></div><div><b>${r.prs}</b><small>Kỷ lục</small></div></div>
    ${weekGrid(r)}${weekVs(r)}
    <div class="wr-sec">
      ${over && r.plan && r.wos < r.plan ? line(false, 'Buổi còn thiếu', r.plan - r.wos) : ''}
      ${line(r.short.length && over ? false : null, over ? 'Cơ thiếu hiệp' : 'Cơ còn thiếu', r.short.length ? r.short.slice(0, 3).map(m => MUSCLES[m]).join(', ') + (r.short.length > 3 ? ` và ${r.short.length - 3} cơ nữa` : '') : 'Đủ hết')}
      ${best.length ? line(null, 'Kỷ lục', best.slice(0, 2).map(n => esc(exTitle(n))).join(', ') + (best.length > 2 ? ` và ${best.length - 2} bài nữa` : '')) : ''}
      ${line(r.wNow != null && r.wPrev != null ? (S.profile?.goal === 'bulk' ? r.wNow > r.wPrev : r.wNow <= r.wPrev) : null, 'Cân nặng', r.wNow != null ? `${fmtNum(Math.round(r.wNow * 10) / 10)} kg${r.wPrev != null ? ` (${fmtSigned(Math.round((r.wNow - r.wPrev) * 10) / 10)})` : ''}` : (b => b ? `${fmtNum(b.w)} kg` : 'Chưa cân')(bodyLog().filter(b => b.w && b.t >= ws && b.t < ws + 7 * 864e5).pop()))}
      ${r.rev && !r.rev.retake ? line(r.rev.score >= 60, 'AI chấm body', `${r.rev.score}/100, ${esc(r.rev.verdict).toLowerCase()}`) : ''}
      ${(S.goals || []).map(g => { const s = goalStatus(g); return line(s.done || s.ok ? true : s.cur == null ? null : false, `Mục tiêu ${g.kind === 'lift' ? esc(exTitle(g.ex)) : GOAL_KIND[g.kind][0].toLowerCase()} ${fmtNum(g.target)}`, esc(s.txt)); }).join('')}
    </div>
    <div class="wr-pj">${pj ? `<div class="muted small">Dự đoán tới ${esc(pj.label)} (${fmtNum(Math.round(pj.weeks))} tuần nữa) nếu giữ nhịp ${fmtSigned(Math.round(pj.perWeek * 100) / 100)} kg/tuần:</div>
      <div class="wr-pj-n"><b>${fmtNum(Math.round(pj.at * 10) / 10)} kg</b>${pj.bfAt != null ? `<span>~${fmtNum(Math.round(pj.bfAt))}% mỡ nếu giữ được cơ</span>` : ''}</div>
      <div class="muted small">${S.profile?.goal === 'cut' ? (pj.perWeek > -.2 ? 'Đang giảm quá chậm: siết calo hoặc tăng vận động.' : pj.perWeek < -1 ? 'Giảm quá nhanh, dễ mất cơ: ăn thêm một chút, giữ đạm cao.' : 'Tốc độ giảm hợp lý (0,2–1 kg/tuần), giữ nguyên.') : ''}</div>`
      : `<div class="muted small">Cần cân ít nhất 4 lần trong 10 ngày trở lên để dự đoán cân nặng tới ${esc(goalDeadline().label)}.</div>`}</div>
    ${weekLife(ws).map(([l, v]) => line(null, l, v)).join('')}
    ${niuOn() ? `<button class="rq-o nd-in" data-act="diary" data-w="${ws + 36e5}">${niuHead()}<b class="grow">Nhật ký của Niu</b>${ic('chev')}</button>` : ''}
    <div class="row gap mt"><button class="btn" data-act="weekReportNav" data-v="-1">${ic('back')} Tuần trước</button>${ws < weekStart() ? `<button class="btn" data-act="weekReportNav" data-v="1">Tuần sau ${ic('chev')}</button>` : ''}</div>`);
}

/* ---------- month report ----------
   A running month is held against the same days of the month before, so the 10th is not compared with 31 days. */
let reportMonth = null; // months since year 0
function monthStats(q, upto) {
  const y = Math.floor(q / 12), m = q % 12, n = Math.min(upto || 31, new Date(y, m + 1, 0).getDate()), days = Array.from({ length: n }, (_, i) => dayKey(new Date(y, m, i + 1, 12)));
  const from = new Date(y, m, 1).getTime(), to = new Date(y, m, n + 1).getTime(), wos = S.workouts.filter(w => w.startedAt >= from && w.startedAt < to), avg = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
  const fed = days.filter(k => (S.food[k] || []).length).map(dayTotals), ws = bodyLog().filter(b => b.w && b.t >= from && b.t < to).map(b => b.w), best = {};
  for (const w of wos) for (const e of w.exercises) if (!isCardio(e.name) && !isTimed(e.name)) for (const s of workSets(e.sets)) best[e.name] = Math.max(best[e.name] || 0, e1rm(num(s.w), num(s.r)));
  return { days, from, to, wos, best, n: wos.length, sets: wos.reduce((a, w) => a + w.exercises.reduce((b, e) => b + workSets(e.sets).length, 0), 0), vol: wos.reduce((a, w) => a + volume(w), 0), min: wos.reduce((a, w) => a + durMin(w), 0),
    prs: new Set(wos.flatMap(w => w.prs || [])).size, kcal: avg(fed.map(f => f.kcal)), prot: avg(fed.map(f => f.p)), sleep: avg(days.filter(k => S.sleep?.[k]).map(k => sleepMin(S.sleep[k]))), w: avg(ws),
    steps: avg(days.map(stepsOf).filter(Boolean)), mood: avg(days.map(k => moodOf(k)?.m).filter(Boolean)), spend: sumV((S.spend || []).filter(x => days.includes(x.k))), inc: sumV((S.income || []).filter(x => days.includes(x.k))), done: (S.todos || []).filter(x => x.done >= from && x.done < to).length, focus: days.reduce((a, k) => a + focusMin(k), 0), habit: habits().length ? avg(days.map(k => S.habitLog?.[k]?.length || 0)) : null };
}
const monthNow = () => new Date().getFullYear() * 12 + new Date().getMonth();
function openMonthReport(q) {
  const now = monthNow(); reportMonth = q = q ?? (new Date().getDate() <= 3 ? now - 1 : now);
  const live = q === now, a = monthStats(q, live ? new Date().getDate() : 0), b = monthStats(q - 1, live ? new Date().getDate() : 0), first = new Date(Math.min(dayStart(firstDataDay()), Date.now())), min = first.getFullYear() * 12 + first.getMonth(), t = S.profile ? targets(S.profile) : null, cut = S.profile?.goal !== 'bulk';
  const row = (l, x, y, f, good) => { // good: 1 more is better, -1 less is better, 0 no judgement
    if (x == null || !x && !y) return ''; const d = y ? x - y : null, p = f(Math.abs(d || 0));
    return `<div class="mr-r"><span class="grow">${l}</span><b>${f(x)}</b><em class="${d == null || p === f(0) || !good ? '' : d * good > 0 ? 'up' : 'dn'}">${d == null ? '—' : p === f(0) ? 'Bằng' : (d > 0 ? '+' : '−') + p}</em></div>`; };
  const int = v => fmtNum(Math.round(v)), hr = v => fmtNum(Math.round(v / 6) / 10) + ' giờ', kg = v => tileKg(v).join(' ');
  const lifts = Object.entries(a.best).map(([n, v]) => [n, v, b.best[n]]).filter(x => x[1] > 0 && x[2] > 0).map(x => [...x, x[1] / x[2] - 1]).sort((x, y) => y[3] - x[3]), up = lifts.filter(x => x[3] >= .005).slice(0, 3), dn = lifts.filter(x => x[3] <= -.03).slice(-2).reverse();
  const lift = ([n, v, o, r]) => `<button class="mr-l" data-act="exProg" data-n="${esc(n)}"><span class="grow">${esc(exTitle(n))}<small>1RM ${fmtNum(Math.round(kgShow(n, o)))} → ${fmtNum(Math.round(kgShow(n, v)))} ${wUnit(n)}</small></span><em class="${r > 0 ? 'up' : 'dn'}">${r > 0 ? '+' : '−'}${fmtNum(Math.round(Math.abs(r) * 1000) / 10)}%</em></button>`;
  const wk = []; for (let s = weekStart(a.from); s < Math.min(a.to, Date.now()); s = weekStart(s + 7.5 * 864e5)) wk.push(S.workouts.filter(w => w.startedAt >= Math.max(s, a.from) && w.startedAt < Math.min(a.to, weekStart(s + 7.5 * 864e5))).length);
  const mx = Math.max(1, ...wk), mn = x => `tháng ${x % 12 + 1}`;
  openSheet(`<div class="sheet-h"><h3>Tháng ${q % 12 + 1}${Math.floor(q / 12) === new Date().getFullYear() ? '' : ' ' + Math.floor(q / 12)}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="wr-top"><div><b>${a.n}</b><small>Buổi tập</small></div><div><b>${tileKg(a.vol)[0]}<small> ${tileKg(a.vol)[1]}</small></b><small>Đã nâng</small></div><div><b>${a.prs}</b><small>Bài lập kỷ lục</small></div></div>
    ${a.n ? `<div class="mr-w" role="img" aria-label="Số buổi mỗi tuần: ${wk.join(', ')}">${wk.map((n, i) => `<div><i style="height:${Math.max(4, Math.round(n / mx * 56))}px" class="${n ? 'on' : ''}"></i><b>${n}</b><span>Tuần ${i + 1}</span></div>`).join('')}</div>` : `<div class="empty">${niu('tired', 'n-e')}Tháng này chưa có buổi tập</div>`}
    <div class="mr-h"><h4>So với ${mn(q - 1 + 12)}</h4>${live ? `<span>cùng ${a.days.length} ngày đầu</span>` : ''}</div>
    ${row('Buổi tập', a.n, b.n, int, 1)}${row('Hiệp', a.sets, b.sets, int, 1)}${row('Khối lượng', a.vol, b.vol, kg, 1)}${row('Giờ tập', a.min, b.min, hr, 1)}
    ${row('Calo mỗi ngày', a.kcal, b.kcal, int, 0)}${row('Đạm mỗi ngày', a.prot, b.prot, v => int(v) + ' g', a.prot != null && t && a.prot >= t.protein ? 0 : 1)}${row('Ngủ mỗi đêm', a.sleep, b.sleep, fmtHM, 1)}${row('Cân nặng', a.w, b.w, v => fmtNum(Math.round(v * 10) / 10) + ' kg', S.profile && S.profile.goal !== 'keep' ? cut ? -1 : 1 : 0)}
    ${row('Bước chân mỗi ngày', a.steps, b.steps, int, 1)}${row('Tâm trạng', a.mood, b.mood, v => fmtNum(Math.round(v * 10) / 10), 1)}${row('Thói quen mỗi ngày', a.habit, b.habit, v => fmtNum(Math.round(v * 10) / 10), 1)}${row('Việc đã xong', a.done, b.done, int, 1)}${row('Giờ tập trung', a.focus, b.focus, hr, 1)}${row('Khoản thu', a.inc, b.inc, vnd, 0)}${row('Chi tiêu', a.spend, b.spend, vnd, 0)}
    ${up.length ? `<div class="mr-h"><h4>Tiến bộ nhất</h4></div>${up.map(lift).join('')}` : ''}${dn.length ? `<div class="mr-h"><h4>Đang tụt</h4></div>${dn.map(lift).join('')}` : ''}
    ${a.n > 1 ? `<button class="btn big mt" data-act="wrapped" data-q="${q}" data-sheet="1">${ic('star')}Xem bằng cơ thể 3D</button>` : ''}
    <div class="row gap mt">${q > min ? `<button class="btn" data-act="monthReportNav" data-v="-1">${ic('back')} Tháng trước</button>` : ''}${q < now ? `<button class="btn" data-act="monthReportNav" data-v="1">Tháng sau ${ic('chev')}</button>` : ''}</div>`);
}

/* ---------- year report ---------- */
function yearStats(y) {
  const now = monthNow(), ms = Array.from({ length: 12 }, (_, m) => y * 12 + m <= now ? monthStats(y * 12 + m) : null), l = ms.filter(Boolean), sum = f => l.reduce((a, m) => a + (f(m) || 0), 0), wos = l.flatMap(m => m.wos), from = `${y}-01-01`, to = `${y}-12-31`;
  const inY = o => Object.entries(o || {}).filter(([k]) => k >= from && k <= to), av = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  const first = {}, best = {}; for (const m of l) for (const [n, v] of Object.entries(m.best)) if (v > 0) { first[n] ??= [v, m]; best[n] = Math.max(best[n] || 0, v); }
  const cnt = {}; for (const w of wos) for (const e of w.exercises) if (!isCardio(e.name) && workSets(e.sets).length) cnt[e.name] = (cnt[e.name] || 0) + 1;
  const wk = [...new Set(wos.map(w => weekStart(w.startedAt)))].sort((a, b) => a - b); let run = 0, long = 0, was = null; for (const s of wk) { run = was != null && weekStart(was + 7.5 * 864e5) === s ? run + 1 : 1; long = Math.max(long, run); was = s; }
  const sp = (S.spend || []).filter(x => x.k >= from && x.k <= to), cats = CATS.map(c => [c[0], sumV(sp.filter(x => x.c === c[0]))]).sort((a, b) => b[1] - a[1]), t0 = new Date(y, 0, 1).getTime(), t1 = new Date(y + 1, 0, 1).getTime(), ws = bodyLog().filter(b => b.w && b.t >= t0 && b.t < t1);
  return { ms: ms.map(m => m?.n ?? 0), n: wos.length, vol: sum(m => m.vol), min: sum(m => m.min), sets: sum(m => m.sets), days: new Set(wos.map(w => dayKey(w.startedAt))).size, long, prs: new Set(wos.flatMap(w => w.prs || [])).size,
    most: Object.entries(cnt).sort((a, b) => b[1] - a[1])[0], lifts: Object.keys(best).map(n => [n, first[n][0], best[n], best[n] / first[n][0] - 1]).filter(x => x[3] >= .01).sort((a, b) => b[3] - a[3]).slice(0, 5),
    steps: inY(S.steps).reduce((a, [k]) => a + (stepsOf(k) || 0), 0), sleep: av(inY(S.sleep).map(x => sleepMin(x[1]))), mood: av(inY(S.mood).map(([k]) => moodOf(k)?.m).filter(Boolean)), habit: inY(S.habitLog).reduce((a, x) => a + x[1].length, 0), done: sum(m => m.done), focus: sum(m => m.focus), spend: sumV(sp), inc: sum(m => m.inc), cat: cats[0], w: ws.length > 1 ? [ws[0].w, ws[ws.length - 1].w] : null };
}
let reportYear = null;
function openYearReport(y) {
  const now = new Date().getFullYear(); reportYear = y = Math.min(now, y ?? (new Date().getMonth() ? now : now - 1)); const min = Math.min(now, +firstDataDay().slice(0, 4)); if (y < min) reportYear = y = min;
  const a = yearStats(y), mx = Math.max(1, ...a.ms), top = a.ms.indexOf(Math.max(...a.ms)), int = v => fmtNum(Math.round(v)), row = (l, v, s) => v ? `<div class="mr-r"><span class="grow">${l}${s ? `<small>${s}</small>` : ''}</span><b>${v}</b></div>` : '', f1 = v => fmtNum(Math.round(v * 10) / 10);
  openSheet(`<div class="sheet-h"><h3>Năm ${y}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="wr-top"><div><b>${a.n}</b><small>Buổi tập</small></div><div><b>${tileKg(a.vol)[0]}<small> ${tileKg(a.vol)[1]}</small></b><small>Đã nâng</small></div><div><b>${int(a.min / 60)}</b><small>Giờ tập</small></div></div>
    ${a.n ? `<div class="mr-w mr-12" role="img" aria-label="Số buổi mỗi tháng: ${a.ms.join(', ')}">${a.ms.map((n, i) => `<div><i style="height:${Math.max(4, Math.round(n / mx * 72))}px" class="${n ? 'on' : ''}"></i><b>${n || ''}</b><span>${i + 1}</span></div>`).join('')}</div><p class="rk-tip">Chăm nhất là tháng ${top + 1}, ${a.ms[top]} buổi.</p>` : `<div class="empty">${niu('tired', 'n-e')}Năm này chưa có buổi tập</div>`}
    ${row('Tập đều dài nhất', a.long > 1 && a.long + ' tuần liền')}${row('Bài lập kỷ lục', a.prs)}${row('Hiệp', a.sets && int(a.sets))}${a.most ? row('Tập nhiều nhất', a.most[1] + ' buổi', esc(exTitle(a.most[0]))) : ''}${a.w ? row('Cân nặng', `${f1(a.w[0])} → ${f1(a.w[1])} kg`) : ''}
    ${row('Ngủ mỗi đêm', a.sleep && fmtHM(a.sleep))}${row('Bước chân', a.steps && int(a.steps))}${row('Tâm trạng', a.mood && f1(a.mood) + ' trên 5')}${row('Lần giữ thói quen', a.habit && int(a.habit))}${row('Việc đã xong', a.done && int(a.done))}${row('Giờ tập trung', a.focus && f1(a.focus / 60))}${row('Đã thu', a.inc && vnd(a.inc))}${a.spend ? row('Đã chi', vnd(a.spend), `Nhiều nhất: ${a.cat[0].toLowerCase()}, ${vnd(a.cat[1])}`) : ''}
    ${a.lifts.length ? `<div class="mr-h"><h4>Mạnh lên nhiều nhất</h4></div>${a.lifts.map(([n, o, v, r]) => `<button class="mr-l" data-act="exProg" data-n="${esc(n)}"><span class="grow">${esc(exTitle(n))}<small>1RM ${fmtNum(Math.round(kgShow(n, o)))} → ${fmtNum(Math.round(kgShow(n, v)))} ${wUnit(n)}</small></span><em class="up">+${fmtNum(Math.round(r * 100))}%</em></button>`).join('')}` : ''}
    ${a.n ? `<button class="btn big mt" data-act="wrapped" data-y="${y}">${ic('star')}Xem bằng cơ thể 3D</button>` : ''}
    <div class="row gap mt">${y > min ? `<button class="btn" data-act="yearReportNav" data-v="-1">${ic('back')} Năm trước</button>` : ''}${y < now ? `<button class="btn" data-act="yearReportNav" data-v="1">Năm sau ${ic('chev')}</button>` : ''}</div>`);
}

const GOAL_KIND = { lift: ['Tạ', 'kg', 1], weight: ['Cân nặng', 'kg', -1], waist: ['Vòng bụng', 'cm', -1], bf: ['% mỡ', '%', -1] };
function goalNow(g) {
  if (g.kind === 'lift') { const m = bestOf(g.ex).maxW; return m || null; }
  if (g.kind === 'weight') { const s = weightSlope(); return s ? s.now : (bodyLog().filter(b => b.w).pop() || {}).w ?? null; }
  if (g.kind === 'waist') return (bodyLog().filter(b => b.waist).pop() || {}).waist ?? null;
  return bodyComp().bf;
}
// change per week from a straight line through recent points
function slopeOf(pts) {
  if (pts.length < 3 || pts[pts.length - 1][0] - pts[0][0] < 10 * 864e5) return null;
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0) * 7 * 864e5;
}
function goalRate(g) {
  const since = Date.now() - 56 * 864e5;
  if (g.kind === 'weight') return weightSlope()?.perWeek ?? null;
  if (g.kind === 'waist') return slopeOf(bodyLog().filter(b => b.waist && b.t > since).map(b => [b.t, b.waist]));
  if (g.kind === 'bf') return slopeOf(bfSeries().filter(x => x.t > since).map(x => [x.t, x.bf]));
  return slopeOf(S.workouts.filter(w => w.startedAt > since).map(w => { const e = w.exercises.find(e => e.name === g.ex); return e ? [w.startedAt, Math.max(...e.sets.map(s => s.w))] : null; }).filter(Boolean).reverse());
}
function goalStatus(g) {
  const gd = goalDeadline(), cur = goalNow(g), dir = GOAL_KIND[g.kind][2], weeks = Math.max(0, (new Date(gd.date + 'T00:00') - Date.now()) / (7 * 864e5));
  if (cur == null) return { cur, pct: 0, txt: 'Chưa có số liệu' };
  const done = dir > 0 ? cur >= g.target : cur <= g.target, span = g.target - g.start;
  const pct = done ? 100 : span ? Math.max(0, Math.min(100, (cur - g.start) / span * 100)) : 0;
  if (done) return { cur, pct, done, txt: 'Đã đạt 🎉' };
  const r0 = goalRate(g), rate = g.kind === 'lift' && r0 != null ? Math.min(r0, weightStep(g.ex) / 2) : r0, need = weeks ? (g.target - cur) / weeks : null, at = rate != null ? cur + rate * weeks : null;
  const ok = at != null && (dir > 0 ? at >= g.target : at <= g.target), u = GOAL_KIND[g.kind][1];
  return { cur, pct, ok, txt: at == null ? (need != null ? `Cần ${fmtSigned(Math.round(need * 100) / 100)} ${u}/tuần` : 'Đã qua hạn mục tiêu') : ok ? `Kịp ${gd.label} (dự kiến ${fmtNum(Math.round(at * 10) / 10)} ${u})` : `Chưa kịp: dự kiến ${fmtNum(Math.round(at * 10) / 10)} ${u}${need != null ? `, cần ${fmtSigned(Math.round(need * 100) / 100)} ${u}/tuần` : ''}` };
}
function goalsCard() {
  const gs = S.goals || [], gd = goalDeadline();
  return `<div class="section-h"><h2>Mục tiêu tới ${esc(gd.label)}</h2>${gs.length ? `<button class="link" data-act="goalAdd">${ic('plus')} Thêm</button>` : ''}</div>
    ${gs.length ? `<div class="gls">${gs.map(g => { const s = goalStatus(g), [lbl, u] = GOAL_KIND[g.kind], good = s.done || s.ok, r = v => fmtNum(Math.round(v * 10) / 10);
      return `<div class="gl${good ? ' ok' : ''}"><p><span>${g.kind === 'lift' ? esc(exTitle(g.ex)) : lbl}</span><button class="del" data-act="goalDel" data-id="${g.id}" aria-label="Xóa">${ic('x')}</button></p>
        <b>${s.cur != null ? r(s.cur) : '—'}<small>/ ${fmtNum(g.target)} ${u}</small></b><i><u style="width:${s.pct}%"></u></i><em>${s.txt}</em></div>`; }).join('')}</div>`
    : grp(addRow('goalAdd', 'Đặt mục tiêu', 'Cân nặng, vòng bụng hoặc mức tạ'))}`;
}
let goalDraft = null;
// a target that can be reached: today's pace until the date, on a weight this gym has
function goalSuggest(g) {
  const cur = goalNow(g); if (cur == null) return null;
  const weeks = Math.max(1, (new Date(goalDeadline().date + 'T00:00') - Date.now()) / (7 * 864e5)), r = goalRate(g);
  if (g.kind === 'lift') { const at = Math.min(cur * 1.15, cur + Math.min(r || 0, weightStep(g.ex) / 2) * weeks), v = nearLoad(g.ex, at); return Math.max(nextLoad(g.ex, cur), v > at ? nextLoad(g.ex, v, -1) : v); }
  const lose = Math.min(cur * .1, (r < 0 ? -r : .4) * weeks), v = Math.ceil((cur - lose) * 2) / 2;
  return v < cur ? v : v - .5;
}
const goalStepTo = (g, v, d) => g.kind === 'lift' ? nextLoad(g.ex, v, d) : Math.max(0, Math.round((v + d * .5) * 2) / 2);
function goalVerdict() {
  const g = goalDraft, cur = goalNow(g), el = $('#goalV'); if (!el) return;
  const s = g.t > 0 && cur != null ? goalStatus({ ...g, target: g.t, start: cur }) : null;
  el.textContent = cur == null ? 'Chưa có số liệu' : !s ? '' : s.done ? 'Bạn đã đạt mức này' : s.txt; el.className = 'gl-v' + (s && !s.done ? s.ok ? ' ok' : ' no' : '');
}
function openGoalAdd() {
  const top = liftTrends().filter(x => x.u === 'kg' || x.u === 'lb').sort((a, b) => b.p.length - a.p.length).map(x => x.n);
  goalDraft = goalDraft || { kind: 'lift', ex: top[0] || 'Bench Press' };
  const gd = goalDeadline(), lifts = [...new Set([...top, 'Bench Press', 'Squat', 'Deadlift', 'Overhead Press'])], g = goalDraft, cur = goalNow(g), u = GOAL_KIND[g.kind][1]; g.t ??= goalSuggest(g);
  openSheet(`<div class="sheet-h"><h3>Mục tiêu tới ${esc(gd.label)}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="seg" style="margin-bottom:10px">${Object.entries(GOAL_KIND).map(([k, [l]]) => `<button class="${g.kind === k ? 'on' : ''}" data-act="goalKind" data-v="${k}">${l}</button>`).join('')}</div>
    ${g.kind === 'lift' ? `<select id="goalEx" aria-label="Bài tập">${lifts.map(n => `<option value="${esc(n)}" ${n === g.ex ? 'selected' : ''}>${esc(exTitle(n))}</option>`).join('')}</select>` : ''}
    <div class="wg gl-w"><button class="stp" data-act="goalStep" data-v="-1" aria-label="Bớt">${ic('minus')}</button><label><input id="goalT" inputmode="decimal" value="${g.t != null ? esc(fmtIn(g.t)) : ''}" placeholder="0" aria-label="Mục tiêu"><span>${u}</span></label><button class="stp" data-act="goalStep" data-v="1" aria-label="Thêm">${ic('plus')}</button></div>
    <div class="gl-c">${cur != null ? `Hiện tại ${fmtNum(Math.round(cur * 10) / 10)} ${u}` : ''}</div><div id="goalV" class="gl-v" aria-live="polite"></div>
    <button class="btn primary big mt" data-act="goalSave">Lưu mục tiêu</button>`);
  goalVerdict();
}
function navyBF(waist, neck, hip) {
  const p = S.profile; if (!p || !waist || !neck || waist <= neck) return null;
  const v = p.sex === 'f' ? (hip ? 495 / (1.29579 - .35004 * Math.log10(waist + hip - neck) + .221 * Math.log10(p.height)) - 450 : null)
    : 495 / (1.0324 - .19077 * Math.log10(waist - neck) + .15456 * Math.log10(p.height)) - 450;
  return v && v > 2 && v < 60 ? Math.round(v * 10) / 10 : null;
}
function bfSeries() {
  const out = []; let neck = null, hip = null;
  for (const b of bodyLog()) { if (b.neck) neck = b.neck; if (b.hip) hip = b.hip; if (b.waist) { const v = navyBF(b.waist, neck, hip); if (v) out.push({ t: b.t, bf: v }); } }
  return out;
}
function aiBF() {
  const ks = Object.keys(S.bodyRev || {}).map(Number).sort((a, b) => b - a), k = ks.find(x => S.bodyRev[x].bodyFat && !S.bodyRev[x].retake);
  if (k == null) return null;
  const n = String(S.bodyRev[k].bodyFat).match(/\d+(?:[.,]\d+)?/g); if (!n) return null;
  const v = n.map(x => +x.replace(',', '.')); return { t: k, txt: S.bodyRev[k].bodyFat, bf: v.reduce((a, b) => a + b, 0) / v.length };
}
function bodyComp() {
  const log = bodyLog().filter(b => b.w), lastW = log.length ? log[log.length - 1].w : S.profile?.weight || null;
  const nav = bfSeries(), navNow = nav[nav.length - 1] || null, ai = aiBF();
  const bf = navNow ? navNow.bf : ai ? Math.round(ai.bf * 10) / 10 : null;
  const old = log.filter(b => b.t <= Date.now() - 21 * 864e5).pop(), oldNav = nav.filter(x => x.t <= Date.now() - 21 * 864e5).pop();
  return { w: lastW, bf, lean: lastW && bf != null ? Math.round(lastW * (1 - bf / 100) * 10) / 10 : null, nav: navNow, ai,
    dW: old ? lastW - old.w : null, dBF: oldNav && navNow ? navNow.bf - oldNav.bf : null,
    dLean: old && oldNav && navNow ? lastW * (1 - navNow.bf / 100) - old.w * (1 - oldNav.bf / 100) : null };
}

const BIG3 = [['Squat', ['Squat', 'Front Squat']], ['Bench Press', ['Bench Press']], ['Deadlift', ['Deadlift']]];
const LEVELS = ['Mới tập', 'Cơ bản', 'Trung bình', 'Khá', 'Giỏi'];
const STD = { m: { 'Squat': [.75, 1.25, 1.5, 2.25, 2.75], 'Bench Press': [.5, .75, 1, 1.5, 2], 'Deadlift': [1, 1.5, 2, 2.5, 3] },
  f: { 'Squat': [.5, .75, 1.25, 1.5, 2], 'Bench Press': [.25, .5, .75, 1, 1.5], 'Deadlift': [.5, 1, 1.25, 1.75, 2.5] } };
function big3() {
  const bw = bodyComp().w, std = STD[S.profile?.sex === 'f' ? 'f' : 'm'];
  const lifts = BIG3.map(([n, names]) => {
    const best = Math.max(0, ...names.map(x => bestOf(x).best)), r = bw ? best / bw : 0, s = std[n];
    let lv = 0; for (let i = 1; i < s.length; i++) if (r >= s[i]) lv = i;
    const next = lv < s.length - 1 && bw ? Math.max(0, Math.ceil((s[lv + 1] * bw - best) / 2.5) * 2.5) : null;
    return { n, best: Math.round(best * 10) / 10, r, lv, next };
  });
  return { bw, lifts, total: Math.round(lifts.reduce((a, l) => a + l.best, 0)) };
}
const PCT_REPS = [[100, 1], [95, 2], [90, 4], [85, 6], [80, 8], [75, 10], [70, 12], [65, 15], [60, 18]];
function calcOut() {
  const w = num($('#calcW')?.value), r = num($('#calcR')?.value), el = $('#calcOut'); if (!el) return;
  if (!(w > 0 && r > 0 && r <= 30)) { el.innerHTML = '<div class="muted small">Nhập mức tạ và số rep bạn làm được (1–30 rep).</div>'; return; }
  const one = e1rm(w, r);
  el.innerHTML = `<div class="calc-1rm">1RM ước tính <b>${fmtNum(Math.round(one * 10) / 10)} kg</b></div>
    <div class="calc-t">${PCT_REPS.map(([p, n]) => `<div><span>${p}%</span><b>${fmtNum(Math.round(one * p / 100 / 2.5) * 2.5)} kg</b><small>~${n} rep${p >= 85 ? ' · sức mạnh' : p >= 65 ? ' · to cơ' : ' · sức bền'}</small></div>`).join('')}</div>`;
}

function badgeStats() { return cutHold(badgeCount); }
function badgeCount() {
  const ws = S.workouts, today = dayKey(), p = S.profile, t = p ? targets(p) : null;
  const first = firstDataDay();
  // Days with 85+ points, newest first; 30 is the highest goal. Training and sleep give at most 50, so a day
  // with under 35 points for food and tracking (see dayScore) cannot get there and needs no full score.
  const weighed = new Set((S.body || []).filter(b => b.w).map(b => dayKey(b.t)));
  const canBe = k => { const l = S.food[k]; if (!l?.length) return false; const m = new Set(l.map(f => mealOf(f.t))).size; return foodPts(dayTotals(k), t) + (weighed.has(k) ? 8 : 0) + (m >= 3 ? 7 : m === 2 ? 4 : 2) >= 35; };
  let perfect = 0; if (p) for (let k = addDays(today, -1); k >= first && perfect < 30; k = addDays(k, -1)) if (canBe(k) && dayScore(k).score >= 85) perfect++;
  const streak = test => { let n = 0, k = test(today) ? today : addDays(today, -1); while (k >= first && test(k)) { n++; k = addDays(k, -1); } return n; };
  const protein = t ? streak(k => dayTotals(k).p >= t.protein * .9) : 0;
  const sleep = streak(k => S.sleep?.[k] && sleepMin(S.sleep[k]) / 60 >= sleepGoal().h);
  const perWeek = w => weekGoal(w) || 3;
  let wkStreak = 0; for (let w = weekStart() - (ws.filter(x => x.startedAt >= weekStart()).length >= perWeek(weekStart()) ? -7 * 864e5 : 0) - 7 * 864e5; ; w -= 7 * 864e5) {
    if (ws.filter(x => x.startedAt >= w && x.startedAt < w + 7 * 864e5).length >= perWeek(w)) wkStreak++; else break; if (wkStreak > 520) break; }
  const fullWeek = ws.length ? (() => { for (let w = weekStart(); w >= weekStart(ws[ws.length - 1].startedAt); w -= 7 * 864e5) { const s = weekSets(w); if (MAJOR.every(m => s[m].n >= SET_TARGET[m][0])) return 1; } return 0; })() : 0;
  let photoStreak = 0; for (let w = weekStart(); ; w -= 7 * 864e5) { const v = S.vPoses?.[w]; if (v && POSES.every(x => v.p.includes(x))) photoStreak++; else if (w !== weekStart()) break; if (photoStreak > 520 || w < weekStart() - 3 * 365 * 864e5) break; }
  const b3 = big3(), lift = n => b3.lifts.find(l => l.n === n);
  return { nW: ws.length, prs: ws.reduce((a, w) => a + (w.prs || []).length, 0), perfect, protein, sleep, wkStreak, fullWeek, photoStreak,
    bodyBest: Math.max(0, ...Object.values(S.bodyRev || {}).map(r => r.retake ? 0 : r.score || 0)),
    weighDays: weighed.size,
    benchR: lift('Bench Press').r, squatR: lift('Squat').r, deadR: lift('Deadlift').r, total: b3.total };
}
const BADGES = [
  ['w1', 'Buổi đầu tiên', 'Hoàn thành 1 buổi tập', 'nW', 1], ['w10', 'Vào guồng', '10 buổi tập', 'nW', 10], ['w25', 'Chăm chỉ', '25 buổi tập', 'nW', 25],
  ['w50', 'Kỷ luật', '50 buổi tập', 'nW', 50], ['w100', 'Trăm buổi', '100 buổi tập', 'nW', 100], ['w200', 'Gym là nhà', '200 buổi tập', 'nW', 200],
  ['pr1', 'Kỷ lục đầu', 'Lập 1 PR', 'prs', 1], ['pr10', 'Phá kỷ lục', '10 PR', 'prs', 10], ['pr50', 'Cỗ máy PR', '50 PR', 'prs', 50],
  ['wk2', 'Đúng lịch', '2 tuần liền đủ số buổi', 'wkStreak', 2], ['wk4', 'Một tháng không bỏ', '4 tuần liền đủ số buổi', 'wkStreak', 4],
  ['wk8', 'Thói quen thép', '8 tuần liền đủ số buổi', 'wkStreak', 8], ['wk12', 'Không thể cản', '12 tuần liền đủ số buổi', 'wkStreak', 12],
  ['d1', 'Ngày hoàn hảo', '1 ngày đạt 85+ điểm', 'perfect', 1], ['d7', 'Tuần vàng', '7 ngày đạt 85+ điểm', 'perfect', 7], ['d30', 'Tháng vàng', '30 ngày đạt 85+ điểm', 'perfect', 30],
  ['p3', 'Đủ đạm', '3 ngày liền đủ đạm', 'protein', 3], ['p7', 'Đạm cả tuần', '7 ngày liền đủ đạm', 'protein', 7], ['p30', 'Thánh đạm', '30 ngày liền đủ đạm', 'protein', 30],
  ['s3', 'Ngủ ngoan', '3 đêm liền ngủ đủ', 'sleep', 3], ['s7', 'Tuần ngủ đủ', '7 đêm liền ngủ đủ', 'sleep', 7], ['s30', 'Đồng hồ sinh học', '30 đêm liền ngủ đủ', 'sleep', 30],
  ['full', 'Cân đối', 'Một tuần đủ hiệp mọi nhóm cơ chính', 'fullWeek', 1],
  ['ph4', 'Theo dõi body', '4 tuần liền chụp ảnh body', 'photoStreak', 4], ['ph12', 'Nhật ký body', '12 tuần liền chụp ảnh body', 'photoStreak', 12],
  ['ai70', 'Giám khảo gật đầu', 'Điểm body AI từ 70', 'bodyBest', 70], ['wd30', 'Cân đều', 'Cân 30 ngày', 'weighDays', 30],
  ['bench1', 'Đẩy bằng người', 'Bench 1RM = 1× cân nặng', 'benchR', 1], ['squat15', 'Chân trụ', 'Squat 1RM = 1,5× cân nặng', 'squatR', 1.5],
  ['dead2', 'Nhấc gấp đôi', 'Deadlift 1RM = 2× cân nặng', 'deadR', 2], ['t300', 'Câu lạc bộ 300', 'Tổng Big 3 đạt 300 kg', 'total', 300],
  ['t400', 'Câu lạc bộ 400', 'Tổng Big 3 đạt 400 kg', 'total', 400], ['t500', 'Câu lạc bộ 500', 'Tổng Big 3 đạt 500 kg', 'total', 500],
];
function checkBadges(quiet) {
  if (!S.profile && !S.workouts.length) return;
  const st = badgeStats(), had = S.badges || {}, first = !S.badges, fresh = [];
  S.badges = { ...had };
  for (const [id, name, , k, goal] of BADGES) if (st[k] >= goal && !had[id]) { S.badges[id] = Date.now(); fresh.push(name); }
  if (!fresh.length && !first) return;
  writeState();
  if (quiet) return;
  if (first) { if (fresh.length) toast(`Đã mở ${fresh.length} huy hiệu từ dữ liệu cũ. Xem ở Thêm → Hồ sơ`, 4000); }
  else toast(`Huy hiệu mới: ${fresh.join(', ')}`, 4000);
}
let badgeTimer = null;
const queueBadges = () => { clearTimeout(badgeTimer); badgeTimer = setTimeout(() => { try { checkBadges(); } catch (e) {} }, 1500); };

function avgWeight(from, to) {
  const xs = bodyLog().filter(b => b.w && b.t >= from && b.t < to);
  return xs.length >= 3 ? xs.reduce((a, b) => a + b.w, 0) / xs.length : null;
}
// Weekly change from 7-day averages (needs ≥3 weigh-ins in each of the last two weeks), so daily water swings don't mislead.
function weightTrend() {
  const now = Date.now(), a = avgWeight(now - 7 * 864e5, now + 1), b = avgWeight(now - 14 * 864e5, now - 7 * 864e5);
  return a && b ? { now: a, prev: b, rate: a - b } : null;
}
// Compare the real trend with the goal. Water moves the scale by half a kilo from day to day, so the slope of every weigh-in of the last
// four weeks counts (since the last change of the calories), and a change is suggested only when the slope is clearly outside the good range
function kcalAdvice() {
  const p = S.profile; if (!p) return null; const W = 7 * 864e5, now = Date.now(), from = Math.max(now - 4 * W, p.adjT || 0), pts = bodyLog().filter(b => b.w && b.t >= from && b.t <= now + 1).map(b => [(b.t - now) / W, b.w]);
  const span = pts.length ? pts[pts.length - 1][0] - pts[0][0] : 0, f = pts.length >= 6 && span >= 1.8 ? fitLine(pts) : null;
  if (!f || pts[pts.length - 1][0] < -1.2) return p.adjT && now - p.adjT < 3 * W ? { text: 'Vừa đổi mức calo. Cân đều khoảng 2 tuần nữa để biết kết quả.' } : null;
  const kg = f.at(0), k = f.k, sure = 1.15 * Math.max(f.se, .35 * f.se / (f.s || .35)), rate = `${fmtSigned(round1(k))} kg/tuần`, t = targets(p); // sure: how far the slope can be off
  const [lo, hi] = p.goal === 'cut' ? [-.01 * kg, -.002 * kg] : p.goal === 'bulk' ? [.05, .5] : [-.25, .25];
  if (k >= lo && k <= hi) return { text: `Đúng hướng: ${rate}. Giữ nguyên mức calo hiện tại.` };
  const slow = k > hi, why = p.goal === 'cut' ? (slow ? `Cân gần như không giảm (${rate}).` : `Giảm hơi nhanh (${rate}), dễ mất cơ.`) : p.goal === 'bulk' ? (slow ? `Tăng hơi nhanh (${rate}), dễ tích mỡ.` : `Cân chưa tăng (${rate}).`) : `Cân đang thay đổi (${rate}) dù mục tiêu là giữ cân.`;
  if (slow ? k - sure <= hi : k + sure >= lo) return { text: `${why} Chưa chắc vì cân còn dao động, cân thêm vài hôm rồi tính.` };
  const ate = []; for (let i = 1; i <= 14; i++) { const x = (S.food?.[addDays(dayKey(), -i)] || []).reduce((a, q) => a + num(q.kcal), 0); if (x > 800) ate.push(x); } const mean = ate.length >= 7 ? Math.round(ate.reduce((a, x) => a + x, 0) / ate.length / 10) * 10 : 0;
  if (mean && (slow ? mean > t.kcal + 100 : mean < t.kcal - 100)) return { text: `${why} Bạn đang ăn trung bình ${fmtNum(mean)} kcal, ${slow ? 'cao' : 'thấp'} hơn mục tiêu ${fmtNum(Math.abs(mean - t.kcal))}. Ăn sát mục tiêu trước, chưa cần đổi mức.` };
  if (S.adjAt && now - S.adjAt < W) return { text: `${why} Đã xem gần đây, đợi thêm vài ngày.` };
  const plan = (p.kcalDelta ?? GOALS[p.goal][1]) / 1100, d = Math.max(100, Math.min(300, Math.round(Math.abs(k - plan) * 1100 * .7 / 50) * 50)) * (slow ? -1 : 1); // 1.100 kcal a day = 1 kg a week
  const floor = Math.max(p.sex === 'm' ? 1500 : 1200, t.bmr); if (d < 0 && t.kcal + d < floor) return { text: `${why} Calo đã ở mức thấp an toàn, nên đi bộ thêm thay vì ăn ít hơn.` };
  return { d, text: `${why} Gợi ý ${d > 0 ? 'tăng' : 'giảm'} ${Math.abs(d)} kcal/ngày (${fmtNum(t.kcal)} → ${fmtNum(t.kcal + d)}).` };
}
function adviceCard(always) {
  const a = kcalAdvice();
  if (!a) return always ? `<div class="coach">${ic('bulb')}<div class="grow"><div class="coach-k">Điều chỉnh calo</div>Cân ít nhất 3 lần mỗi tuần trong 2 tuần liền, app sẽ so xu hướng cân với mục tiêu và gợi ý chỉnh calo.</div></div>` : '';
  if (!a.d && !always) return '';
  return `<div class="coach">${ic('bulb')}<div class="grow"><div class="coach-k">Điều chỉnh calo<span>Theo xu hướng cân</span></div>${esc(a.text)}
    ${a.d ? `<div class="row gap mt"><button class="btn primary grow" data-act="applyAdj" data-d="${a.d}">Áp dụng</button><button class="btn" data-act="skipAdj">Để tuần sau</button></div>` : ''}</div></div>`;
}
function openBodyEdit(id) {
  const b = (S.body || []).find(x => x.id === id); if (!b) return;
  openSheet(`<div class="sheet-h"><h3>Sửa số đo · ${esc(fmtDate(b.t))}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <label>Ngày<input type="date" id="ebDate" value="${dayKey(b.t)}" max="${dayKey()}"></label>
    <div class="form3 mt" style="grid-template-columns:1fr 1fr">
      <label>Cân nặng (kg)<input id="ebW" inputmode="decimal" value="${b.w ? esc(fmtIn(b.w)) : ''}"></label>
      <label>Vòng bụng (cm)<input id="ebWaist" inputmode="decimal" value="${b.waist ? esc(fmtIn(b.waist)) : ''}"></label>
      <label>Vòng cổ (cm)<input id="ebNeck" inputmode="decimal" value="${b.neck ? esc(fmtIn(b.neck)) : ''}"></label>
      ${S.profile?.sex === 'f' ? `<label>Vòng hông (cm)<input id="ebHip" inputmode="decimal" value="${b.hip ? esc(fmtIn(b.hip)) : ''}"></label>` : ''}
    </div>
    <button class="btn primary big mt" data-act="saveBodyEdit" data-id="${b.id}">Lưu thay đổi</button>`);
}
function viewBody() {
  const log = bodyLog(), ws = log.filter(b => b.w), wa = log.filter(b => b.waist), bfs = bfSeries(), lastW = ws[ws.length - 1], lastWa = wa[wa.length - 1];
  const gd = goalDeadline(), tet = new Date(gd.date + 'T00:00'), left = Math.ceil((tet - new Date().setHours(0, 0, 0, 0)) / 864e5);
  const change = (xs, k) => xs.length >= 2 ? `<em>${fmtSigned(Math.round((xs[xs.length - 1][k] - xs[0][k]) * 100) / 100)}</em>` : '';
  const dm = t => new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
  const photoD = daysAgo(S.photoAt);
  const charts = [['w', 'Cân nặng', ws, 'w', ' kg'], ['waist', 'Vòng bụng', wa, 'waist', ' cm'], ['bf', 'Mỡ', bfs, 'bf', '%']].filter(c => c[2].length >= 2), ch = charts.find(c => c[0] === bodyCh) || charts[0];
  const sp = ch && spanCut(ch[2]), cr = sp && spanThin(sp.rows, ch[3]), wAvg = ch?.[0] === 'w' && !sp.far && cr.length > 3 && cr.length === sp.rows.length ? cr.map((_, i) => { const q = cr.slice(Math.max(0, i - 6), i + 1); return q.reduce((a, b) => a + b.v, 0) / q.length; }) : null;
  const rk = Object.keys(S.bodyRev || {}).map(Number).sort((a, b) => b - a)[0], rev = rk ? S.bodyRev[rk] : null, bp = bodyPending();
  const photoNote = bp ? `<small class="w">${bp === 'retake' ? 'Cần chụp lại' : 'AI chưa chấm'}</small>`
    : photoD == null || photoD >= 7 ? '<small>Đến lúc chụp</small>' : rev && !rev.retake ? `<small>AI chấm ${rev.score}/100</small>` : '';
  return `
    <div class="bd-h"><h2>${left > 0 ? `Còn ${left} ngày` : `Đã đến ${esc(gd.label)}`}</h2><span>${left > 0 ? 'đến ' + esc(gd.label) : ''}</span></div>
    <div class="mac me-n bd-n">${[['Cân nặng', lastW?.w, 'kg', ws, 'w'], ['Vòng bụng', lastWa?.waist, 'cm', wa, 'waist'], ['Mỡ', bfs.length ? Math.round(bfs[bfs.length - 1].bf * 10) / 10 : null, '%', bfs, 'bf']].map(([l, v, u, xs, k]) => (h => charts.length > 1 && charts.some(c => c[0] === k) ? `<button class="${ch[0] === k ? 'on' : ''}" aria-pressed="${ch[0] === k}" data-act="bodyCh" data-v="${k}">${h}</button>` : `<div>${h}</div>`)(`<b>${v ? fmtNum(v) : '—'}<small>${v ? u : ''}</small></b><span>${l}</span>${change(xs, k)}`)).join('')}</div>
    ${charts.length ? `<div class="pl bd-c">${chart(cr.map(b => b.v), cr.map(b => spanDay(b.t, cr)), { unit: ch[4], t: cr.map(b => b.t), avg: wAvg, next: ch[0] === 'w' && !sp.far ? weightNext() : null })}${sp.seg}</div>` : ''}
    <div class="two"><button class="cta" data-act="weighOpen">Ghi cân</button><button class="cta line" data-act="openVault">Ảnh body${photoNote}</button></div>
    ${adviceCard(false)}
    <div class="fcs"><h2>Số đo</h2><div class="gp">${foldCard('bform', li('edit') + 'Nhập số đo', '', `<div class="form3" style="grid-template-columns:1fr 1fr">
        <label>Cân nặng (kg)<input id="bW" inputmode="decimal" placeholder="${lastW ? esc(fmtNum(lastW.w)) : '72'}"></label>
        <label>Vòng bụng (cm)<input id="bWaist" inputmode="decimal" placeholder="${lastWa ? esc(fmtNum(lastWa.waist)) : '80'}"></label>
        <label>Vòng cổ (cm)<input id="bNeck" inputmode="decimal" placeholder="${(n => n ? esc(fmtNum(n)) : '38')((log.filter(b => b.neck).pop() || {}).neck)}"></label>
        ${S.profile?.sex === 'f' ? `<label>Vòng hông (cm)<input id="bHip" inputmode="decimal" placeholder="${(log.filter(b => b.hip).pop() || {}).hip ? esc(fmtNum(log.filter(b => b.hip).pop().hip)) : 'chỗ to nhất'}"></label>` : ''}
        <label>Ngày<input type="date" id="bDate" value="${dayKey()}" max="${dayKey()}"></label>
      </div><div class="row gap mt"><button class="btn primary big grow" data-act="saveBody">Lưu</button>${tip('body')}</div>`)}
    <button class="fc2-l" data-act="tapeOpen"><span class="grow">${li('tape')}Số đo cơ</span><em>${(x => x ? agoText((Date.now() - x) / 36e5).replace('Vừa tập', 'Vừa đo') : 'Chưa có')(Math.max(0, ...(S.tape || []).map(x => x.t)))}</em>${ic('chev')}</button>
    ${log.length ? foldCard('blog', li('clock') + 'Lịch sử', log.length + ' lần', `${[...log].reverse().slice(0, bodyAll ? 400 : 7).map(b => `<div class="food" style="align-items:center">
      <button class="grow" style="text-align:left" data-act="editBody" data-id="${b.id}">${new Date(b.t).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' })}</button>
      <span>${b.w ? fmtNum(b.w) + ' kg' : ''}${b.w && b.waist ? ' · ' : ''}${b.waist ? fmtNum(b.waist) + ' cm' : ''}</span>
      <button class="del" data-act="delBody" data-id="${b.id}" aria-label="Xóa">${ic('x')}</button></div>`).join('')}${log.length > 7 ? `<button class="link more-rows" data-act="bodyAll">${bodyAll ? 'Thu gọn' : `Xem tất cả ${log.length}`}</button>` : ''}`) : ''}</div>
    ${(h => h ? '<h2>Theo dõi</h2>' + h : '')(grp(forecastCard() + sleepSection() + scoreChart()))}
    <h2>Báo cáo</h2><div class="rp3">${[['week', 'chart', 'Tuần'], ['month', 'calendar', 'Tháng'], ['year', 'star', 'Năm']].map(([k, i, l]) => `<button data-act="${k}Report" aria-label="Báo cáo ${l.toLowerCase()}">${ic(i)}${l}</button>`).join('')}</div></div>`;
}

const sleepGoal = () => ({ bed: S.settings.sleepBed || '23:30', h: S.settings.sleepH || 7.5 });
const hm2m = s => { const [a, b] = String(s).split(':').map(Number); return a * 60 + (b || 0); };
const m2hm = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const gapMin = (a, b) => (hm2m(b) - hm2m(a) + 1440) % 1440;
// One night: { bed, wake, more: [{ s, e }] }. more = went back to sleep after waking up; the time awake in between is not counted
const sleepMin = e => e ? gapMin(e.bed, e.wake) + (e.more || []).reduce((a, x) => a + gapMin(x.s, x.e), 0) : 0;
const sleepSpan = e => [`${e.bed}–${e.wake}`, ...(e.more || []).map(x => `${x.s}–${x.e}`)].join(', ');
function sleepBad(e) { // what is wrong with the times, or ''
  const m = sleepMin(e); let at = gapMin(e.bed, e.wake);
  for (const x of e.more || []) { const a = gapMin(e.bed, x.s), b = a + gapMin(x.s, x.e); if (a < at || b === a || b > 1440) return 'Giờ ngủ tiếp phải sau giờ dậy trước đó'; at = b; }
  return m < 60 || m > 960 ? `${fmtHM(m)} nghe không hợp lý, kiểm tra lại giờ` : '';
}
const fmtHM = m => { m = Math.round(m); return Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'); };
const lastNight = () => S.sleep?.[dayKey()] || null;
const shortSleep = () => { const e = lastNight(); return e && sleepMin(e) < 360 ? e : null; };
// minutes later than the goal bedtime (negative = earlier), wrapped to −12h…+12h
const bedLate = e => (hm2m(e.bed) - hm2m(sleepGoal().bed) + 2160) % 1440 - 720;
// Naps: S.naps[day] = [{ s: 'HH:MM', e: 'HH:MM' }]. Up to NAP_CAP minutes a day count toward the sleep goal.
const NAP_CAP = 90;
const napsOf = k => S.naps?.[k] || [];
const napMin = k => napsOf(k).reduce((a, n) => a + sleepMin({ bed: n.s, wake: n.e }), 0);
// a nap is "bad" when it is long or late, because it makes falling asleep at night harder
const napBad = k => { const m = napMin(k), late = napsOf(k).some(n => hm2m(n.s) >= 16 * 60); return m > NAP_CAP ? 'long' : late ? 'late' : ''; };
function sleepPts(k) { // out of 15
  const e = S.sleep?.[k]; if (!e) return null;
  const nap = napMin(k), napUsed = Math.min(nap, NAP_CAP);
  const hrs = (sleepMin(e) + napUsed) / 60, g = sleepGoal(), late = bedLate(e);
  let p = hrs >= g.h ? 15 : hrs >= 7 ? 12 : hrs >= 6 ? 8 : 3;
  if (late > 60) p = Math.max(0, p - 3);
  return { p, hrs, late, e, nap, napUsed };
}
function sleepPrefill(k) {
  const e = S.sleep?.[k]; if (e) return e;
  const keys = Object.keys(S.sleep || {}).sort(), prev = keys.length ? S.sleep[keys[keys.length - 1]] : null, g = sleepGoal();
  return prev ? { bed: prev.bed, wake: prev.wake } : { bed: g.bed, wake: m2hm(hm2m(g.bed) + g.h * 60) };
}
const sleepInputs = (k, p) => { const v = sleepPrefill(k); return `<div class="sleep-in">
    <label class="slot-time">Ngủ<input type="time" id="${p}Bed" value="${esc(v.bed)}" aria-label="Giờ đi ngủ"></label>
    <label class="slot-time">Dậy<input type="time" id="${p}Wake" value="${esc(v.wake)}" aria-label="Giờ thức dậy"></label></div>`; };
let sleepDraft = [];
const sleepRows = () => sleepDraft.map((x, i) => `<div class="sleep-in sl-m"><label class="slot-time">Ngủ<input type="time" data-slm="${i}" data-f2="s" value="${esc(x.s)}" aria-label="Giờ ngủ tiếp lần ${i + 1}"></label>
    <label class="slot-time">Dậy<input type="time" data-slm="${i}" data-f2="e" value="${esc(x.e)}" aria-label="Giờ dậy lần ${i + 2}"></label>
    <button class="del" data-act="slMoreDel" data-i="${i}" aria-label="Bỏ lần ngủ tiếp">${ic('x')}</button></div>`).join('') + (sleepDraft.length < 4 ? `<button class="text-btn" data-act="slMore">Dậy rồi ngủ tiếp</button>` : '');
function openSleep(k, more) { // more: add one more stretch right away
  const e = S.sleep?.[k]; sleepDraft = (e?.more || []).map(x => ({ ...x }));
  openSheet(`<div class="sheet-h"><h3>Giấc ngủ đêm trước</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="sl-k"><button data-act="sleepLog" data-k="${addDays(k, -1)}" aria-label="Đêm trước đó">${ic('chev')}</button><span>Sáng ${esc(new Date(k + 'T12:00').toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' }))}${e ? '' : '<small>Chưa ghi</small>'}</span><button data-act="sleepLog" data-k="${addDays(k, 1)}" aria-label="Đêm sau"${k >= dayKey() ? ' disabled' : ''}>${ic('chev')}</button></div>
    ${sleepWeek(k)}
    <div class="sl-d"><b id="slH"></b><span id="slT"></span>${k === dayKey() && new Date().getHours() >= 4 && new Date().getHours() < 15 ? '<button class="chip" data-act="slNow">Vừa dậy</button>' : ''}</div>
    ${sleepInputs(k, 'sh')}<div id="slMore">${sleepRows()}</div>
    <button class="btn primary big mt" data-act="saveSleep" data-k="${k}" data-p="sh">Lưu</button>
    ${e ? `<button class="text-btn" data-act="delSleep" data-k="${k}">Xóa lần ghi này</button>` : ''}`);
  if (more) A.slMore(); else sleepLive();
}
// the week around the chosen night; every column opens its night
function sleepWeek(k) {
  const end = k > addDays(dayKey(), -7) ? dayKey() : addDays(k, 3) > dayKey() ? dayKey() : addDays(k, 3), g = sleepGoal().h * 60, top = Math.max(g * 1.25, 600), h = m => Math.min(100, m / top * 100).toFixed(1);
  return `<div class="sl-w" style="--g:${h(g)}">${Array.from({ length: 7 }, (_, i) => addDays(end, i - 6)).map(d => { const m = sleepMin(S.sleep?.[d]); return `<button class="${d === k ? 'on' : ''}" data-act="sleepLog" data-k="${d}" aria-label="${esc(dayLabel(d))}, ${m ? fmtHM(m) : 'chưa ghi'}"${d === k ? ' aria-current="date"' : ''}><span><i class="${m && m < g - 5 ? 'lo' : ''}" style="height:${h(m)}%"></i></span>${dowOf(dayStart(d) + 432e5) === 7 ? 'CN' : 'T' + (dowOf(dayStart(d) + 432e5) + 1)}</button>`; }).join('')}</div>`;
}
function sleepLive() {
  const bed = $('#shBed')?.value, wake = $('#shWake')?.value, h = $('#slH'); if (!h) return;
  const v = { bed, wake, more: sleepDraft }, m = bed && wake && sleepDraft.every(x => x.s && x.e) ? sleepMin(v) : 0, ok = m > 0 && !sleepBad(v), miss = Math.round(sleepGoal().h * 60 - m); h.textContent = m ? fmtHM(m) : '—';
  $('#slT').textContent = !m ? '' : !ok ? 'Kiểm tra lại giờ' : miss > 5 ? `Thiếu ${miss < 60 ? miss + ' phút' : fmtHM(miss)}` : 'Đủ giấc'; $('#slT').style.color = ok && miss <= 5 ? 'var(--ok)' : 'var(--warn)';
}
function openNap(k) {
  const today = k === dayKey(), list = napsOf(k), m = napMin(k), bad = napBad(k);
  openSheet(`<div class="sheet-h"><h3>Ngủ trưa</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small" style="margin-bottom:8px">${esc(new Date(k + 'T12:00').toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' }))}, tốt nhất 20–30 phút</div>
    ${today ? `<div class="small" style="margin-bottom:6px">Vừa ngủ dậy:</div><div class="chips wrap">${[20, 30, 60, 90].map(v => `<button class="chip" data-act="napQuick" data-k="${k}" data-v="${v}">${v} phút</button>`).join('')}</div>
      <div class="small" style="margin:14px 0 0">Hoặc nhập giờ:</div>` : ''}
    <div class="sleep-in">
      <label class="slot-time">Từ<input type="time" id="napS" value="13:00" aria-label="Giờ bắt đầu ngủ trưa"></label>
      <label class="slot-time">Đến<input type="time" id="napE" value="13:30" aria-label="Giờ thức dậy"></label>
      <button class="btn primary" data-act="saveNap" data-k="${k}">Thêm</button></div>
    ${list.length ? `<div class="mt">${list.map((n, i) => `<div class="food" style="align-items:center"><span class="grow">${esc(n.s)}–${esc(n.e)}</span><span class="muted small">${sleepMin({ bed: n.s, wake: n.e })} phút</span>
      <button class="del" data-act="delNap" data-k="${k}" data-i="${i}" aria-label="Xóa">${ic('x')}</button></div>`).join('')}</div>
      <div class="small mt" style="color:${bad ? 'var(--warn)' : 'var(--muted)'}">Tổng ${m} phút${bad === 'long' ? `: quá ${NAP_CAP} phút, chỉ tính ${NAP_CAP}, và dễ khó ngủ tối nay` : bad === 'late' ? ': ngủ sau 16 giờ dễ làm tối khó ngủ' : ''}</div>` : ''}`);
}
function sleepWarn() {
  const e = shortSleep(); if (!e) return '';
  return `<div class="card remind sleep-warn"><span class="qt-ic">${ic('moon')}</span><span class="grow"><b>Đêm qua ngủ ${fmtHM(sleepMin(e))}</b>
    <small>Giữ mức tạ cũ. Chóng mặt thì dừng.</small></span>
    ${napMin(dayKey()) ? '' : `<button class="btn" data-act="napLog" data-k="${dayKey()}">Ngủ trưa</button>`}</div>`;
}
function sleepSection() {
  if (!S.profile && !S.workouts.length) return '';
  const g = sleepGoal(), days = []; for (let i = 13; i >= 0; i--) days.push(addDays(dayKey(), -i));
  const have = days.filter(k => S.sleep?.[k]), last7 = days.slice(-7).filter(k => S.sleep?.[k]);
  const avg = last7.length ? last7.reduce((a, k) => a + sleepMin(S.sleep[k]) + Math.min(napMin(k), NAP_CAP), 0) / last7.length : 0;
  return foldCard('bsleep', li('moon') + 'Giấc ngủ', last7.length ? fmtHM(avg) : '', `${have.length >= 2 ? sleepBars(days) : '<div class="muted small">Cần 2 đêm để có biểu đồ</div>'}
      ${avg && avg < g.h * 60 - 30 ? `<div class="small mt" style="color:var(--warn)">Thiếu trung bình ${fmtHM(g.h * 60 - avg)} mỗi đêm</div>` : ''}
      <div class="row gap mt"><button class="btn grow" data-act="sleepLog" data-k="${dayKey()}">${ic('moon')} ${lastNight() ? 'Sửa đêm qua' : 'Ghi đêm qua'}</button>
      <button class="btn grow" data-act="napLog" data-k="${dayKey()}">${ic('clock')} ${napMin(dayKey()) ? `Trưa ${napMin(dayKey())}p` : 'Ngủ trưa'}</button></div>`);
}
// 14 nights as they were: every column runs from falling asleep to waking up, with the time awake left open
let nightK = null; // the night whose times are shown
const NIGHT0 = 1080, nightAt = t => (hm2m(t) - NIGHT0 + 1440) % 1440; // minutes after 18:00
const nightParts = e => { const a = nightAt(e.bed), o = [[a, a + gapMin(e.bed, e.wake)]]; for (const x of e.more || []) { const s = a + gapMin(e.bed, x.s); o.push([s, s + gapMin(x.s, x.e)]); } return o; };
const nightHm = m => m2hm(Math.round((m + NIGHT0) / 5) * 5);
function sleepBars(days) {
  const got = days.filter(k => S.sleep?.[k]), P = Object.fromEntries(got.map(k => [k, nightParts(S.sleep[k])])), g = sleepGoal(), sel = got.includes(nightK) ? nightK : got[got.length - 1], e = S.sleep[sel];
  const beds = got.map(k => P[k][0][0]), ends = got.map(k => P[k][P[k].length - 1][1]), lo = Math.floor((Math.min(...beds) - 20) / 60) * 60, hi = Math.ceil((Math.max(...ends) + 20) / 60) * 60, all = hi - lo, y = v => ((v - lo) / all * 100).toFixed(2), step = all > 900 ? 240 : all > 480 ? 180 : 120;
  const lines = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) lines.push(v); const gb = nightAt(g.bed), nap = napMin(sel), mid = l => l.reduce((a, b) => a + b, 0) / l.length, off = Math.round(mid(beds.map(b => Math.abs(b - mid(beds)))));
  return `<div class="nt-s" role="status"><span><b>${fmtHM(sleepMin(e) + Math.min(nap, NAP_CAP))}</b>${capFirst(dayLabel(sel))}</span><button class="link" data-act="sleepLog" data-k="${sel}">Sửa</button><small>${sleepSpan(e)}${nap ? `, trưa ${nap} phút` : ''}</small></div>
    <div class="nt"><div class="nt-y" aria-hidden="true">${lines.map(v => `<i style="top:${y(v)}%">${m2hm(v + NIGHT0).slice(0, 2)}h</i>`).join('')}</div>
    <div class="nt-g">${lines.map(v => `<u style="top:${y(v)}%"></u>`).join('')}${gb > lo && gb < hi ? `<u class="gb" style="top:${y(gb)}%"></u>` : ''}${days.map(k => `<button ${S.sleep?.[k] ? `data-act="nightSel" data-k="${k}" aria-pressed="${k === sel}" aria-label="${dMon(dayStart(k))}, ngủ ${fmtHM(sleepMin(S.sleep[k]))}, ${sleepSpan(S.sleep[k])}"` : `data-act="sleepLog" data-k="${k}" aria-label="${dMon(dayStart(k))}, chưa ghi"`} class="${k === sel ? 'on' : ''}">${(P[k] || []).map(([a, b]) => `<i class="${sleepMin(S.sleep[k]) < 360 ? 'lo' : ''}" style="top:${y(a)}%;height:${(Math.max(8, b - a) / all * 100).toFixed(2)}%"></i>`).join('')}</button>`).join('')}</div>
    <div class="nt-x" aria-hidden="true">${days.map((k, n) => `<span>${n % 2 ? '' : +k.slice(8)}</span>`).join('')}</div></div>
    <div class="nt-m"><div><span>Thường ngủ</span><b>${nightHm(mid(beds))}</b></div><div><span>Thường dậy</span><b>${nightHm(mid(ends))}</b></div><div><span>Lệch giờ ngủ</span><b${off > 60 ? ' class="bad"' : ''}>${off} phút</b></div></div>`;
}

