// A week that does not go to plan: the sessions still to do are spread over the days that are left, or put together into fewer ones,
// for this week only. Monday the usual schedule is back. Also: a lighter schedule when the usual one is missed week after week, and the schedules used before.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

// S.weekPlan = { ws, d0, t, done: [ids], l: [{ id, day }] or a session put together: { id, day, name, exercises, from: [ids] } }
const weekPlan = (now = Date.now()) => (p => p && p.ws === weekStart(now) && now >= p.d0 && p.t >= (S.schedAt || 0) && p.l.some(x => x.exercises || schedSeq().some(r => r.id === x.id)) ? p : null)(S.weekPlan);
const dayName = (n, d) => String(n).replace(/^(Thứ [2-7]|Chủ nhật|CN)(?=\s*·)/, dowName(d));
function weekSeq(now = Date.now()) { // the sessions in force at that moment
  const p = weekPlan(now), base = schedSeq(); if (!p) return base;
  return p.l.map(x => { if (x.exercises) return x; const r = base.find(r => r.id === x.id); return r && { ...r, day: x.day, name: dayName(r.name, x.day) }; }).filter(Boolean).sort((a, b) => a.day - b.day);
}
const routineBy = id => (weekPlan() && weekSeq().find(r => r.id === id)) || S.routines.find(r => r.id === id) || null;

function weekLeft(now = Date.now()) { // sessions of the usual schedule nobody did or skipped this week
  const p = weekPlan(now), ws = weekStart(now), base = schedSeq(), done = new Set(p?.done || []), put = id => (p?.l.find(x => x.id === id)?.from || [id]).forEach(i => done.add(i));
  for (const w of S.workouts) if (w.startedAt >= ws && w.startedAt < now) put(p?.l.some(x => x.id === w.routineId) ? w.routineId : routineOfW(w, base)?.id);
  for (const s of S.skips || []) if (s.t >= ws && s.t < now) put(s.id);
  return base.filter(r => !done.has(r.id));
}
function weekFree(now = Date.now()) { // days of this week that can still hold a session
  const ws = weekStart(now), sod = new Date(now).setHours(0, 0, 0, 0), out = [];
  for (let d = dowOf(now) + (S.workouts.some(w => w.startedAt >= sod && w.startedAt < now) ? 1 : 0); d <= 7; d++) if (!offDay(dayKey(ws + (d - 1) * 864e5 + 432e5))) out.push(d);
  return out;
}
// Days went by without their session, and as things stand some sessions will not be done. Returns those, or null
function weekMiss(now = Date.now()) {
  const st = schedState(now); if (!st) return null; const left = weekLeft(now); if (!left.length || !weekFree(now).length) return null;
  const ws = weekStart(now), ids = new Set(left.map(r => r.id)), open = r => (r.from || [r.id]).some(i => ids.has(i));
  if (!st.seq.some(r => open(r) && (r.day < st.dow || r.day === st.dow && st.trainedToday || offDay(dayKey(ws + (r.day - 1) * 864e5 + 432e5))) && ws + r.day * 864e5 > (S.schedAt || 0))) return null;
  const kept = new Set(Object.values(st.plan).flatMap(r => r.from || [r.id])), lost = left.filter(r => !kept.has(r.id)); return lost.length ? lost : null;
}

const setsOf = (o, exs) => { for (const e of exs) { const x = getEx(e.name), n = Array.isArray(e.sets) ? e.sets.filter(s => s.done).length : +e.sets || 0; if (x && !isCardio(e.name)) x.p.forEach(m => { o[m] = (o[m] || 0) + n; }); } return o; };
const subLoad = exs => { const o = {}; for (const e of exs) { if (isCardio(e.name)) continue; const n = Array.isArray(e.sets) ? e.sets.filter(s => s.done).length : +e.sets || 0; for (const [k, v] of Object.entries(exSubs(e.name))) o[k] = (o[k] || 0) + n * v; } return o; };
function weekDoneSets(now) { const o = {}, ws = weekStart(now); for (const w of S.workouts) if (w.startedAt >= ws && w.startedAt < now) setsOf(o, w.exercises); return o; }
function weekShare(rs, now) { // how much of the usual week's sets gets done, a muscle never counts for more than its share
  const base = {}, got = weekDoneSets(now); schedSeq().forEach(r => setsOf(base, r.exercises)); rs.forEach(r => setsOf(got, r.exercises));
  const all = Object.values(base).reduce((a, n) => a + n, 0); return all ? Math.round(Object.entries(base).reduce((a, [m, n]) => a + Math.min(n, got[m] || 0), 0) / all * 100) : 0;
}
// The sessions left over, on these days. Which goes where: least clash with muscles still tired, no session far too long
function weekMake(days, now = Date.now()) {
  const left = weekLeft(now).slice(0, 7), n = left.length, k = days.length; if (!n || !k) return null;
  const ws = weekStart(now), cap = Math.max(+me().min || 60, ...left.map(r => estMinutes(r.exercises))), noon = d => ws + (d - 1) * 864e5 + 18 * 36e5;
  const info = left.map(r => ({ o: subLoad(r.exercises), main: subMain(r), min: estMinutes(r.exercises) })), past = S.workouts.filter(w => w.startedAt < now && w.startedAt > now - 6 * 864e5).map(w => [w.startedAt, subLoad(w.exercises)]);
  const cost = at => {
    let c = 0; const by = days.map((d, i) => ({ t: noon(d), l: info.filter((_, j) => at[j] === i) })).filter(x => x.l.length);
    by.forEach((x, i) => {
      c += Math.max(0, x.l.reduce((a, s) => a + s.min, 0) - cap) * (x.l.length > 2 ? 2 : 1);
      for (const m of new Set(x.l.flatMap(s => s.main))) { let f = 0; const add = (t, l) => { if (l) f += Math.max(0, Math.min(1, l / 6) - (x.t - t) / 36e5 / RECOVERY_H[SUBS[m][2]]); };
        past.forEach(([t, o]) => add(t, o[m])); by.slice(0, i).forEach(y => add(y.t, y.l.reduce((a, s) => a + (s.o[m] || 0), 0))); c += Math.max(0, 85 - (1 - Math.min(1, f)) * 100); }
    });
    for (let j = 1; j < n; j++) if (at[j] < at[j - 1]) c += 3; // the usual order when nothing speaks against it
    return c;
  };
  let best = null; const at = [], used = days.map(() => 0), go = j => {
    if (j === n) { const c = cost(at); if (!best || c < best[0]) best = [c, at.slice()]; return; }
    const empty = used.filter(u => !u).length; for (let i = 0; i < k; i++) { if (k >= n ? used[i] : used[i] && n - j <= empty) continue; at[j] = i; used[i]++; go(j + 1); used[i]--; }
  }; go(0);
  const vol = weekDoneSets(now); left.forEach(r => setsOf(vol, r.exercises)); const cut = [];
  const l = days.map((d, i) => {
    const rs = left.filter((_, j) => best[1][j] === i); if (!rs.length) return null; if (rs.length === 1) return { ...rs[0], day: d, name: dayName(rs[0].name, d) };
    const ex = []; for (const e of rs.flatMap(r => r.exercises)) { if (isCardio(e.name)) continue; const was = ex.find(x => x.name === e.name); if (was) { const more = Math.min(5, was.sets + (+e.sets || 0)), gone = was.sets + (+e.sets || 0) - more; (getEx(e.name)?.p || []).forEach(m => { vol[m] -= gone; }); was.sets = more; continue; } const c = { ...e, sets: +e.sets || 3 }; delete c.ss; ex.push(c); }
    while (ex.length > 1 && estMinutes(ex) > cap) { // too long: take from the muscles that have the most without it
      const room = e => { const p = (getEx(e.name)?.p || []).filter(m => SET_TARGET[m]); return (p.length ? Math.min(...p.map(m => (vol[m] - (e.sets > 3 ? 1 : e.sets)) / SET_TARGET[m][0])) : .5) + (REP_ISO(e.name) ? .1 : 0); };
      const e = ex.reduce((a, b) => room(b) > room(a) ? b : a), x = e.sets > 3 ? 1 : e.sets; (getEx(e.name)?.p || []).forEach(m => { vol[m] -= x; });
      if (e.sets > 3) e.sets--; else { ex.splice(ex.indexOf(e), 1); cut.push(e.name); }
    }
    ex.sort((a, b) => !!REP_ISO(a.name) - !!REP_ISO(b.name)); // heavy ones first
    return { id: 'wk' + uid(), day: d, name: `${dowName(d)} · ${[...new Set(rs.map(r => plainName(r.name)))].join(' + ')}`, exercises: ordList(ex).to, from: rs.map(r => r.id) };
  }).filter(Boolean);
  return { l, cut: cut.filter(c => !l.some(r => r.exercises.some(e => e.name === c))), share: weekShare(l, now), n };
}
// Two ways to go on: get everything in with the help of rest days, or keep the days and put sessions together
function weekWays(now = Date.now()) {
  const n = weekLeft(now).length, free = weekFree(now), own = free.filter(d => schedSeq().some(r => r.day === d)), rest = free.filter(d => !own.includes(d)); if (!n || !free.length) return [];
  const full = own.slice(0, n); while (full.length < n && rest.length) { // the rest day furthest from the days already taken
    const gap = d => Math.min(7, ...full.map(x => Math.abs(x - d))), d = rest.reduce((a, b) => gap(b) > gap(a) ? b : a); full.push(d); rest.splice(rest.indexOf(d), 1);
  }
  full.sort((a, b) => a - b); const add = full.filter(d => !own.includes(d)), names = add.map(d => DOW_VI[d]).join(', ');
  const a = { days: full, t: full.length >= n ? `Tập đủ ${n} buổi` : `Gộp còn ${full.length} buổi`, x: add.length ? `Thêm ${names}` : 'Đúng những ngày cũ', add: add.length };
  if (!add.length || !own.length) return [a]; const b = { days: own, t: `Gộp còn ${own.length} buổi`, x: 'Giữ ngày cũ, bỏ bớt bài trùng', add: 0 };
  return full.length >= n && add.length === 1 ? [a, b] : [b, a]; // one more day is worth it, giving up every rest day is not
}
// Sessions that make the week complete: fewer when it was laid out again and still holds most of the work
const weekGoal = (ws = weekStart()) => S.weekNeed?.[ws] || (ws >= weekStart() ? schedSeq().length : S.planLog?.[ws]?.n ?? (schedOld(ws + 6.5 * 864e5) || schedSeq()).length);
// Weeks gone by are judged by the schedule they had, not by the one in use now. S.planLog = { [ws]: { d: '1010100' training days, n: sessions } }
const schedOld = t => oldScheds().filter(x => x.t > t).sort((a, b) => a.t - b.t)[0]?.l; // the replaced schedule that was in use at that time
function plannedOn(t) { // was, or is, that day a training day
  const d = dowOf(t), log = t < new Date().setHours(0, 0, 0, 0) && S.planLog?.[weekStart(t)]; if (log) return log.d[d - 1] === '1';
  return (schedOld(t) || weekSeq(t)).some(r => r.day === d);
}
function planNote(now = Date.now()) { // on every save: days gone by stay as they were noted
  const ws = weekStart(now), dow = dowOf(now), was = S.planLog?.[ws], n = schedSeq().length; if (!n && !was) return; const seq = weekSeq(now);
  const d = [1, 2, 3, 4, 5, 6, 7].map(i => (i < dow ? plannedOn(ws + (i - .5) * 864e5) : seq.some(r => r.day === i)) ? 1 : 0).join(''); if (was && was.d === d && was.n === n) return;
  S.planLog = Object.fromEntries(Object.entries({ ...S.planLog, [ws]: { d, n } }).sort((a, b) => a[0] - b[0]).slice(-160));
}
let wkDays = null;
function openWeek(keep) {
  const now = Date.now(), left = weekLeft(now), free = weekFree(now), on = weekPlan(now), at = keep ? $('#sheetPanel').scrollTop : 0;
  if (!schedSeq().length) { toast('Chưa có lịch theo ngày'); return; }
  const back = on ? '<button class="btn big mt" data-act="weekBack">Về lịch gốc</button>' : '';
  if (!left.length || !free.length) { openSheet(`<div class="sheet-h"><h3>Lịch tuần này</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="empty">${niu(left.length ? 'zz' : 'happy', 'n-e')}${left.length ? 'Tuần này hết ngày rồi. Thứ 2 lịch bắt đầu lại' : 'Tuần này đã đủ buổi'}</div>`); return; }
  const ways = weekWays(now); if (!keep || !wkDays) wkDays = [...(on ? on.l.map(x => x.day).filter(d => free.includes(d)) : ways[0].days)]; if (!wkDays.length) wkDays = [...ways[0].days];
  const w = weekMake(wkDays, now), st = schedState(now), was = weekShare(Object.values(st?.plan || {}), now), same = d => d.join() === wkDays.join();
  openSheet(`<div class="sheet-h"><h3>Lịch tuần này</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <p class="rk-tip wk-l">Còn ${left.length} buổi: ${left.map(r => esc(plainName(r.name))).join(', ')}</p>
    ${ways.length > 1 ? `<div class="me-o">${ways.map((x, i) => `<button class="${same(x.days) ? 'on' : ''}" aria-pressed="${same(x.days)}" data-act="weekWay" data-v="${i}"><b>${x.t}</b><small>${i ? '' : 'Nên chọn. '}${x.x}</small></button>`).join('')}</div>` : ''}
    <h4 class="sw-h">Ngày tập được</h4><div class="st-d">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button class="${wkDays.includes(d) ? 'on' : ''}" aria-pressed="${wkDays.includes(d)}" aria-label="${dowName(d)}" data-act="weekDay" data-v="${d}" ${free.includes(d) ? '' : 'disabled'}>${d === 7 ? 'CN' : 'T' + (d + 1)}</button>`).join('')}</div>
    ${w.l.map(r => `<h2 class="lf-h">${esc(r.name)}<span>${estMinutes(r.exercises)} phút</span></h2><div class="wk-g">${r.exercises.map(e => `<button data-act="showEx" data-name="${esc(e.name)}"><i class="ph-s">${exThumbSm(e.name)}</i><b>${isCardio(e.name) ? esc((e.reps || '').split(' ·')[0]) : e.sets + ' hiệp'}</b><span>${esc(exTitle(e.name))}</span></button>`).join('')}</div>`).join('')}
    <div class="kv"><div><span>Số hiệp cả tuần, so với lịch gốc</span><b>${was === w.share ? w.share + '%' : `${was}% → ${w.share}%`}</b></div></div>
    ${w.cut.length ? `<p class="rk-tip">Bỏ tuần này cho vừa giờ: ${w.cut.map(n => esc(exTitle(n))).join(', ')}.</p>` : ''}
    <button class="btn primary big mt" data-act="weekUse">Dùng cho tuần này</button>${back}<p class="rk-tip">Sang thứ 2 app tự về lịch gốc.</p>`);
  $('#sheetPanel').scrollTop = at;
}
const weekUndo = (was, need = JSON.stringify(S.weekNeed || {})) => () => { S.weekNeed = JSON.parse(need); if (was) S.weekPlan = JSON.parse(was); else delete S.weekPlan; save(); render(); };
function weekUse() {
  const now = Date.now(), w = weekMake(wkDays || [], now); if (!w) return; const ws = weekStart(now), undo = weekUndo(S.weekPlan ? JSON.stringify(S.weekPlan) : ''), n = S.workouts.filter(x => x.startedAt >= ws && x.startedAt < now).length + w.l.length, ids = new Set(weekLeft(now).map(r => r.id));
  S.weekPlan = { ws: weekStart(now), d0: new Date(now).setHours(0, 0, 0, 0), t: now, done: schedSeq().map(r => r.id).filter(i => !ids.has(i)), l: w.l.map(r => r.from ? r : { id: r.id, day: r.day }) };
  S.weekNeed = { ...S.weekNeed }; delete S.weekNeed[ws]; if (w.share >= 70 && n < schedSeq().length) S.weekNeed[ws] = n;
  wkDays = null; homePick = null; recSim = null; save(); closeSheet(); render(); window.scrollTo(0, 0); toast(`Đã xếp lại ${w.l.length} buổi cho tuần này`, 10000, undo);
}
function weekBack() { const undo = weekUndo(JSON.stringify(S.weekPlan)); if (S.weekNeed) { S.weekNeed = { ...S.weekNeed }; delete S.weekNeed[weekStart()]; } delete S.weekPlan; wkDays = null; homePick = null; save(); closeSheet(); render(); toast('Đã về lịch gốc', 8000, undo); }

/* ---------- a schedule that fits the weeks as they really go ---------- */
function schedFit(now = Date.now()) { // three full weeks in a row below the plan
  const per = schedSeq().length, first = Math.max(S.schedAt || 0, S.workouts.length ? S.workouts[S.workouts.length - 1].startedAt : Infinity), c = []; if (per < 3) return null;
  for (let i = 0, w = weekStart(now); i < 3; i++) { const end = w; w = weekStart(w - 3 * 864e5); if (w < weekStart(first) || w + 864e5 < first) return null; let off = 0; for (let t = w + 432e5; t < end; t += 864e5) if (offDay(dayKey(t))) off++; if (off > 1) return null; c.push(S.workouts.filter(x => x.startedAt >= w && x.startedAt < end).length); }
  if (c.some(x => !x || x >= per)) return null; const n = Math.max(2, ...c); return n < per ? { n, lo: Math.min(...c), hi: Math.max(...c) } : null;
}
const oldScheds = () => Array.isArray(S.oldSched) ? S.oldSched : [];
const schedKey = l => JSON.stringify(l.map(r => [r.day, r.name, r.exercises]));
function schedKeep(now = Date.now()) { const l = schedSeq(); if (l.length) S.oldSched = [{ t: now, l: JSON.parse(JSON.stringify(l)) }, ...oldScheds().filter(x => schedKey(x.l) !== schedKey(l))].slice(0, 3); } // called right before the schedule is replaced
function schedBack(i) {
  const x = oldScheds()[i]; if (!x) return; const was = JSON.stringify([S.routines, S.schedAt || 0, oldScheds()]), l = JSON.parse(JSON.stringify(x.l));
  S.oldSched = oldScheds().filter(y => y !== x); schedKeep(); const ids = new Set(l.map(r => r.id)); S.routines = [...S.routines.filter(r => !r.day && !ids.has(r.id)), ...l]; S.schedAt = Date.now(); save(); closeSheet(); tab = 'workout'; render(); window.scrollTo(0, 0);
  toast('Đã dùng lại lịch cũ', 10000, () => { const [r, t, o] = JSON.parse(was); S.routines = r; if (t) S.schedAt = t; else delete S.schedAt; S.oldSched = o; save(); render(); });
}
const oldSchedCard = () => (l => l.length ? foldCard('bdOld', 'Lịch đã dùng', l.length + ' lịch', l.map(([x, i]) => `<div class="bd-r"><span class="grow">${x.l.length} buổi, dùng đến ${new Date(x.t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}<small>${x.l.map(r => esc(plainName(r.name))).join(', ')}</small></span><button class="bd-x" data-act="schedBack" data-i="${i}">Dùng lại</button></div>`).join('')) : '')(oldScheds().map((x, i) => [x, i]).filter(([x]) => schedKey(x.l) !== schedKey(schedSeq())));
function schedRows() { // under the sessions on the workout page
  if (!schedSeq().length) return `<button class="fc2-l" data-act="bdOpen"><span class="grow">Chọn lịch tập</span>${ic('chev')}</button>`; const f = schedFit();
  const t = (act, icon, name, val, warn) => `<button class="wt-b" data-act="${act}">${ic(icon)}<b>${name}</b><small${warn ? ' class="w"' : ''}>${val}</small></button>`, short = planShort().length, miss = weekMiss();
  return `<div class="wt">${t('weekOpen', 'refresh', 'Đổi tuần này', weekPlan() ? 'Đã xếp lại' : miss ? 'Có buổi lỡ' : 'Dời, gộp buổi', miss)}${t(`bdOpen"${f ? ` data-n="${f.n}` : ''}`, 'calendar', 'Chọn lịch tập', f ? `Hợp hơn: ${f.n} buổi` : schedSeq().length + ' buổi')}
    ${t('planOpen', 'check', 'Soát lịch', short ? `Thiếu ${short} cơ` : 'Đủ 32 cơ', short)}${t('gymAtOpen', 'clock', 'Nhắc giờ tập', S.settings.gymAt ? gymAt().h : 'Chưa đặt')}</div>`;
}

/* ---------- the training hour, rung by the phone's calendar ---------- */
const gymAt = () => (a => ({ h: /^\d\d:\d\d$/.test(a?.h) ? a.h : (h => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 >= .5 ? '30' : '00'}`)(gymHour()), b: [0, 30, 60].includes(a?.b) ? a.b : 30 }))(S.settings.gymAt);
function gymIcs({ h, b } = gymAt(), now = Date.now()) {
  const st = schedState(now), base = schedSeq(), ws = weekStart(now), D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], [H, M] = h.split(':').map(Number), key = (d, w = 0) => dayKey(ws + (d - .5 + w * 7) * 864e5);
  const ahead = d => d > st.dow || new Date(now).setHours(H, M, 0, 0) > now, from = st.trainedToday ? st.dow + 1 : st.dow, ev = (r, k, x) => ({ k, h, b, min: Math.max(15, estMinutes(r.exercises)), sum: 'Tập ' + plainName(r.name), ...x });
  // a week that differs from the usual one gets its own single entries, the weekly ones then start on Monday
  const other = !!weekPlan(now) || Object.values(st.plan).some(r => !base.some(x => x.id === r.id)) || [1, 2, 3, 4, 5, 6, 7].some(d => d >= from && (st.plan[d]?.id || '') !== (base.find(r => r.day === d)?.id || ''));
  return icsOf([...(other ? Object.entries(st.plan).filter(([d]) => ahead(+d)).map(([d, r]) => ev(r, key(+d), { uid: `tap-${key(+d)}` })) : []),
    ...base.map(r => ev(r, key(r.day, other || r.day < from || !ahead(r.day) ? 1 : 0), { uid: `tap-${r.id}`, rule: 'FREQ=WEEKLY;BYDAY=' + D[r.day - 1] }))]);
}
function openGymAt() {
  const a = gymAt(); openSheet(`<div class="sheet-h"><h3>Nhắc giờ tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="sleep-in ga-in"><label class="slot-time">Giờ tập<input type="time" id="gaH" value="${a.h}" aria-label="Giờ tập"></label></div>
    <h4 class="sw-h">Báo trước</h4><div class="chips wrap">${[[0, 'Đúng giờ'], [30, '30 phút'], [60, '1 tiếng']].map(([v, t]) => `<button class="chip ${a.b === v ? 'on' : ''}" aria-pressed="${a.b === v}" data-act="gymAtB" data-v="${v}">${t}</button>`).join('')}</div>
    <p class="rk-why">App tạo file lịch cho ${schedSeq().length} buổi, lặp lại mỗi tuần. Mở file bằng app Lịch và chọn thêm tất cả, iPhone sẽ báo đúng giờ.</p><p class="rk-tip">Đổi lịch tập hoặc đổi giờ thì xóa nhắc cũ trong app Lịch rồi tạo lại, app này không tự xóa được.</p>
    <button class="btn primary big mt" data-act="gymIcsGo">Tạo file lịch</button>`);
}
const gymAtSet = o => { const h = $('#gaH')?.value; S.settings.gymAt = { ...gymAt(), ...(h ? { h } : {}), ...o }; save(); };

const shiftActs = {
  gymAtOpen: () => openGymAt(), gymAtB: d => { gymAtSet({ b: +d.v }); openGymAt(); }, gymIcsGo: () => { gymAtSet({}); return shareFile(new File([gymIcs()], 'gio-tap.ics', { type: 'text/calendar' })); },
  weekOpen: () => { wkDays = null; openWeek(); }, weekWay: d => { wkDays = [...weekWays()[+d.v].days]; openWeek(true); }, weekUse: () => weekUse(), weekBack: () => weekBack(), schedBack: d => schedBack(+d.i),
  weekDay: d => { const x = +d.v; if (!wkDays.includes(x)) wkDays = [...wkDays, x].sort((a, b) => a - b); else if (wkDays.length === 1) { toast('Chọn ít nhất 1 ngày'); return; } else wkDays = wkDays.filter(y => y !== x); openWeek(true); },
};
