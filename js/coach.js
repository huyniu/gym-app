// Coaching: set and exercise grading, load suggestions, warm-ups, plates, swaps, effort, deload, pain, readiness, weekly sets, workout review.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const barKg = () => S.settings.barKg || 20;
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const PLATE_COL = { 25: '#ef4444', 20: '#3b82f6', 15: '#eab308', 10: '#22c55e', 5: '#e5e7eb', 2.5: '#9ca3af', 1.25: '#6b7280' };
const GYM_PLATES = [25, 20, 15, 10, 5, 2.5]; // the user's gym has 2,5 kg plates, but its machines have no 2,5 kg step (machineStep); changed in "Tạ của phòng"
const availPlates = () => (S.settings.plates?.length ? S.settings.plates : GYM_PLATES).slice().sort((a, b) => b - a);
function platesCalc(w, load) {
  if (load !== 'bb' && load !== 'smith') return null;
  const bar = load === 'bb' ? barKg() : 0;
  let side = (w - bar) / 2; if (side <= 0) return { bar, out: [], rem: 0, empty: load === 'bb' };
  const all = availPlates(), exact = (left, i) => { // fewest plates that add up exactly, biggest first
    if (left < .01) return [];
    for (let k = i; k < all.length; k++) if (all[k] <= left + .01) { const r = exact(left - all[k], k); if (r) return [all[k], ...r]; }
    return null;
  };
  const fit = plateLoads(0).includes(Math.round(side * 200) / 100) && exact(side, 0); if (fit) return { bar, out: fit, rem: 0, empty: false };
  const out = []; for (const p of all) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return { bar, out, rem: side > .01 ? Math.round(side * 2 * 100) / 100 : 0, empty: false };
}
/* ---------- weights that can really be put together in this gym ---------- */
const loadCache = {};
function plateLoads(bar) { // every total weight the plates allow, the same on both sides
  const ps = availPlates(), key = bar + ':' + ps.join();
  if (!loadCache[key]) {
    const ok = [true], out = [bar]; // one step = 1,25 kg on each side
    for (let i = 1; i <= 200; i++) if (ok[i] = ps.some(p => ok[i - p / 1.25])) out.push(bar + i * 2.5);
    loadCache[key] = out;
  }
  return loadCache[key];
}
const dbStep = () => S.settings.dbStep || 2.5, machineStep = () => S.settings.machineStep || 5;
const hasStep = name => !isCardio(name) && !isTimed(name) && !isBodyEx(name) && !['bb', 'smith'].includes(exLoad(name)); // bars follow the plates instead
// step of one exercise, in the unit it is shown in: its own if the user set it, else the one of the gym
const stepOf = name => S.exStep?.[name] || (isLb(name) ? 5 : exLoad(name) === 'db' ? dbStep() : machineStep());
function openExStep(name) {
  const u = wUnit(name), cur = stepOf(name), opts = isLb(name) ? [2.5, 5, 10, 15, 20] : [1, 2, 2.5, 5, 7, 10];
  openSheet(`<div class="sheet-h"><h3>Mỗi nấc tạ</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted" style="margin-bottom:12px">${esc(exTitle(name))}. Xem hai số liền nhau trên máy cách nhau bao nhiêu ${u}.</div>
    <div class="chips" style="flex-wrap:wrap">${[...new Set([...opts, cur])].sort((a, b) => a - b).map(v => `<button class="chip ${v === cur ? 'on' : ''}" data-act="exStepSet" data-name="${esc(name)}" data-v="${v}">${fmtNum(v)} ${u}</button>`).join('')}</div>`);
}
// the next weight up (d = 1) or down (d = -1) from w, in kg
function nextLoad(name, w, d = 1) {
  const grid = (v, s) => Math.max(0, d > 0 ? (Math.floor(v / s + 1e-3) + 1) * s : (Math.ceil(v / s - 1e-3) - 1) * s);
  if (isLb(name)) return kgIn(name, grid(kgShow(name, w), hasStep(name) ? stepOf(name) : 5));
  if (S.exStep?.[name] && hasStep(name)) return grid(w, S.exStep[name]);
  const kind = exLoad(name), load = kind !== 'mix' ? kind : w >= 40 ? 'bb' : 'db'; // mix: done with a bar or with dumbbells, told apart by the weight
  if (load !== 'bb' && load !== 'smith') return grid(w, load === 'db' ? dbStep() : machineStep());
  const all = plateLoads(load === 'bb' ? barKg() : 0);
  return d > 0 ? all.find(x => x > w + .01) ?? w + 2.5 : all.filter(x => x < w - .01).pop() ?? 0;
}
function nearLoad(name, w) { const a = nextLoad(name, w + .02, -1), b = nextLoad(name, a); return w - a <= b - w ? a : b; }
// the weight to go up to, and how many reps to reach first: a big jump needs extra reps, or the new weight cannot be lifted for the minimum
function upPlan(name, w, r) {
  let n = nextLoad(name, w); const small = weightStep(name), min = small > 2.5 || !hasStep(name) ? small : 0;
  if (isLb(name)) { if (small > 2.5) n = nextLoad(name, n); } else for (let i = 0; i < 40 && n < w + min - .01; i++) n = nextLoad(name, n);
  return { w: n, reps: repsFirst(name, w, n, r) };
}
function repsFirst(name, w, n, r) {
  if (n - w <= weightStep(name) + .1 && n <= w * 1.1 + .1) return r[1]; // 2,5 kg is a lot on a light dumbbell
  return Math.max(r[1], Math.min(r[1] + 5, Math.ceil(30 * (n * (1 + r[0] / 30) / w - 1) - .01)));
}
// what to do next time after every set reached the top of the rep range
function nextSay(name, sets, top, r) {
  const u = upPlan(name, top, r), kg = v => `${fmtNum(kgShow(name, v))} ${wUnit(name)}`;
  return sets.every(s => s.r >= u.reps) ? `buổi sau lên ${kg(u.w)}` : `buổi sau giữ ${kg(top)}, cố ${u.reps} rep mỗi hiệp rồi mới lên ${kg(u.w)}`;
}
const hintPill = (name, h) => h ? `<span class="up-pill${h.up ? '' : ' hold'}">${ic(h.up ? 'up' : 'minus')} ${h.up ? 'Lên' : h.down ? 'Giảm' : 'Giữ'} ${fmtNum(kgShow(name, h.w))} ${wUnit(name)}${h.reps ? `, cố ${h.reps} rep` : ''}</span>` : '';
const gymText = () => `Thanh đòn ${fmtNum(barKg())} kg; bánh tạ phòng có: ${availPlates().map(fmtNum).join(', ')} kg (lắp đều hai bên); tạ đơn mỗi nấc ${fmtNum(dbStep())} kg; máy mỗi nấc ${fmtNum(machineStep())} kg. Chỉ gợi ý mức tạ lắp được. Nếu bước nhảy lớn thì bảo tăng rep trước rồi mới lên tạ.`;

function platesText(w, load) {
  const c = platesCalc(w, load); if (!c) return '';
  if (c.empty) return 'Thanh không';
  return (c.out.length ? 'Mỗi bên: ' + c.out.map(fmtNum).join(' + ') : '') + (c.rem ? ` (lẻ ${fmtNum(c.rem)} kg)` : '');
}
function openPlateCfg() {
  const have = new Set(availPlates());
  openSheet(`<div class="sheet-h"><h3>Tạ của phòng</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="small muted" style="margin-bottom:6px">Thanh đòn chuẩn của phòng</div>
    <div class="seg" style="margin-bottom:14px">${[10, 15, 20].map(v => `<button class="${barKg() === v ? 'on' : ''}" data-act="setBarKg" data-v="${v}">${v} kg</button>`).join('')}</div>
    <div class="small muted" style="margin-bottom:8px">Chọn các loại bánh tạ phòng bạn có:</div>
    <div class="chips wrap">${PLATES.map(p => `<button class="chip ${have.has(p) ? 'on' : ''}" data-act="plateToggle" data-v="${p}">${fmtNum(p)} kg</button>`).join('')}</div>
    ${[['dbStep', 'Tạ đơn, mỗi nấc cách nhau', [1, 2, 2.5, 5], dbStep()], ['machineStep', 'Máy, mỗi nấc cách nhau', [2.5, 5, 10], machineStep()]].map(([k, l, vs, cur]) => `<div class="small muted" style="margin:16px 0 8px">${l}</div>
    <div class="seg">${vs.map(v => `<button class="${cur === v ? 'on' : ''}" data-act="gymStep" data-k="${k}" data-v="${v}">${fmtNum(v)} kg</button>`).join('')}</div>`).join('')}`);
}
// Warm-up only for the first exercise that works these muscles in the session, before its first set.
function warmups(ex, i) {
  const load = exLoad(ex.name); if (!load || load === 'body' || isCardio(ex.name) || isTimed(ex.name) || ex.sets.some(s => s.done)) return null;
  const a = S.active, p = getEx(ex.name)?.p || [];
  if (a.exercises.slice(0, i).some(e => e.sets.some(s => s.done) && (getEx(e.name)?.p || []).some(m => p.includes(m)))) return null;
  const w = setVal(ex, 0, 'w'), rnd = v => nearLoad(ex.name, v);
  if (load === 'bb' || load === 'smith') {
    const bar = load === 'bb' ? barKg() : 0; if (w < bar + 20) return null;
    const out = load === 'bb' ? [[bar, 10]] : [];
    for (const [k, r] of [[.4, 8], [.6, 5], [.8, 3]]) { const v = rnd(w * k); if (v > (out[out.length - 1]?.[0] || 0) && v < w) out.push([v, r]); }
    return out;
  }
  if (w < (load === 'db' ? 10 : 20)) return null;
  return [[rnd(w * .5), 10], [rnd(w * .75), 5]].filter(([v]) => v > 0 && v < w);
}

// newest session of every lift: { name: { t, s: best set } }
function lastTimes() {
  const o = {};
  for (const w of S.workouts) for (const e of w.exercises) { if (o[e.name]) continue; const s = workSets(e.sets); if (s.length) o[e.name] = { t: w.startedAt, s: s.reduce((a, b) => num(b.w) > num(a.w) || num(b.w) === num(a.w) && num(b.r) > num(a.r) ? b : a) }; }
  return o;
}
function swapCandidates(name, seen = lastTimes()) {
  const x = getEx(name); if (!x) return [];
  const used = new Set((S.active?.exercises || []).map(e => e.name));
  return EX_DB.map(e => getEx(e[0])).filter(y => y && y.name !== name && !used.has(y.name) && !noEx().includes(y.name) && !isCardio(y.name) && y.p.some(m => x.p.includes(m)) && painHit(y.name)?.level !== 'p')
    .map(y => ({ n: y.name, s: 3 * y.p.filter(m => x.p.includes(m)).length + (y.s || []).filter(m => (x.s || []).includes(m)).length - y.p.filter(m => !x.p.includes(m)).length + (exImg(y.name, 0) ? .5 : 0) + (name.split(' ').slice(-1)[0] === y.name.split(' ').slice(-1)[0] ? 2 : 0) + (seen[y.name] ? 1.5 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, 8).map(o => o.n);
}
function openSwap(i) {
  const ex = S.active.exercises[i], seen = lastTimes(), c = swapCandidates(ex.name, seen), own = rankOf(ex.name)[0]?.m, best = n => rankIn(n, own)?.score || 0, up = (a, b) => best(b) - best(a), old = c.filter(n => seen[n]).sort(up), rest = c.filter(n => !seen[n]).sort(up);
  const row = n => { const x = seen[n]; return `<button class="swap-row" data-act="swapTo" data-i="${i}" data-name="${esc(n)}"><span class="exm">${exPic(n)}<span class="exm-t"><b>${esc(exTitle(n))}</b><small>${x ? agoText((Date.now() - x.t) / 36e5) + (best(n) ? `, ${scTxt(best(n))} điểm` : '') : exVi(n) ? esc(n) : ''}</small></span></span>${x ? `<em>${esc(fmtSet(x.s, n))}</em>` : best(n) ? `<em class="q">${scTxt(best(n))} điểm</em>` : ''}${ic('chev')}</button>`; };
  openSheet(`<div class="sheet-h"><h3>Đổi bài</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small" style="margin-bottom:8px">Thay cho <b>${esc(exTitle(ex.name))}</b>, cùng nhóm cơ chính:</div>
    ${old.length ? `<h4 class="sw-h">Bạn đã tập</h4>${old.map(row).join('')}` : ''}${old.length && rest.length ? '<h4 class="sw-h">Bài khác</h4>' : ''}${rest.map(row).join('')}${c.length ? '' : '<div class="empty">Không có bài tương tự</div>'}
    ${rankTop(ex.name) && !noEx().includes(ex.name) ? `<button class="text-btn" data-act="noExSwap" data-i="${i}">Phòng không có ${esc(exTitle(ex.name))}</button>` : ''}`);
}
function swapTo(i, name) {
  const a = S.active, before = JSON.stringify(a.exercises), at = focusEx, ex = a.exercises[i], done = ex.sets.filter(s => s.done).length, left = ex.sets.length - done;
  const fresh = { name, sets: Array.from({ length: Math.max(1, left) }, () => ({ w: '', r: '', done: false })), planSets: Math.max(1, left), ...(ex.reps ? { reps: ex.reps } : {}), ...(ex.rest ? { rest: ex.rest } : {}) };
  if (done) { ex.sets = ex.sets.filter(s => s.done); ex.planSets = done; a.exercises.splice(i + 1, 0, fresh); focusEx = i + 1; }
  else { a.exercises[i] = fresh; focusEx = i; }
  save(); closeSheet(); render(); 
  const now = JSON.stringify(a.exercises); // the way back stays open only until something else changes
  toast(`Đã đổi sang ${exTitle(name)}`, 6000, () => { if (S.active !== a || JSON.stringify(a.exercises) !== now) { toast('Buổi tập đã thay đổi, không hoàn tác được'); return; } a.exercises = JSON.parse(before); focusEx = at; save(); render(); });
}

const RIR = [[0, 'Hết sức'], [1, 'Còn 1'], [2, 'Còn 2'], [3, 'Còn 3+']];
function setGrade(ex, j) {
  const s = ex.sets[j]; if (!s?.done || s.type === 'w' || isCardio(ex.name) || isTimed(ex.name)) return null;
  const w = num(s.w), r = num(s.r), tr = parseReps(ex.reps), body = isBodyEx(ex.name), notes = [];
  const last = baseSets(ex.name), p = last && last[j], hint = ex.reps ? weightHint(ex.name, ex.reps) : null;
  const up = !body && w > 0 && tr ? nextLoad(ex.name, w) : 0, dn = !body && w > 0 ? nextLoad(ex.name, w, -1) : 0, need = up ? repsFirst(ex.name, w, up, tr) : 0;
  const down = () => dn > 0 && (dn >= w * .88 || tr[0] - r >= 3) ? dn : null; // a big step down only when far off
  const fit = !body && tr && last ? repFit(ex.name, tr, last, wasRange(ex.name)) : null, climb = fit?.climb && p && w >= p.w && r >= p.r;
  let score = 100, next = null;
  if (climb && r < tr[0]) notes.push(`đang lên dần tới ${tr[0]} rep`);
  else if (tr && r < tr[0]) { score -= Math.min(45, 15 * (tr[0] - r)); notes.push(`thiếu ${tr[0] - r} rep so với mục tiêu ${tr[0]}–${tr[1]}`); }
  else if (tr && r >= tr[1]) notes.push(`chạm ${tr[1]} rep`);
  else if (tr) notes.push(`trong khoảng ${tr[0]}–${tr[1]} rep`);
  if (p) {
    const now = body ? r : e1rm(w, r), was = body ? p.r : e1rm(p.w, p.r);
    if (now > was * 1.01) notes.push(body ? `hơn lần trước ${r - p.r} rep` : `mạnh hơn lần trước (${fmtSet(p, ex.name)})`);
    else if (fit && !fit.climb && tr && r >= tr[0]) notes.push('đúng khoảng rep mới');
    else if (!tr && !body && w < p.w && r >= p.r + 3) notes.push('nhẹ hơn để thêm rep');
    else if (now < was * .97) { score -= 10; notes.push(`yếu hơn lần trước (${fmtSet(p, ex.name)})`); }
    else notes.push(`ngang lần trước (${fmtSet(p, ex.name)})`);
  }
  if (!body && hint && !S.active?.wF && w < hint.w - .01) { score -= 10; notes.push(`nhẹ hơn mức gợi ý ${fmtNum(hint.w)} kg`); }
  if (climb && r < tr[0]) { /* the next weight down is far too light */ }
  else if (s.rir === 0 && tr && r < tr[0]) { score -= 5; next = down(); }
  else if (s.rir != null && s.rir >= 3 && tr && r >= tr[0]) { score -= 5; notes.push('còn dư sức nhiều, tạ hơi nhẹ'); if (up && (need === tr[1] || r + 3 >= need)) next = up; }
  else if (tr && r >= tr[1] && up && (s.rir == null || s.rir >= 2)) { if (r >= need) next = up; else notes.push(`cố ${need} rep rồi lên ${fmtNum(kgShow(ex.name, up))} ${wUnit(ex.name)}`); }
  else if (tr && r < tr[0] - 1) next = down();
  score = Math.max(0, Math.min(100, Math.round(score)));
  const label = score >= 90 ? 'Tốt' : score >= 70 ? 'Đạt' : score >= 50 ? 'Tạm' : 'Chưa đạt';
  return { score, label, col: score >= 90 ? 'var(--ok)' : score >= 70 ? 'var(--accent)' : score >= 50 ? 'var(--warn)' : 'var(--danger)', notes, adj: next == null ? 0 : next - w, next };
}
// feedback for the set just finished, shown during the rest with a one-tap fix for the next set
function setFeedback() {
  const a = S.active, ls = a?.lastSet; if (!ls) return '';
  const ex = a.exercises[ls.i], g = ex && setGrade(ex, ls.j); if (!g) return '';
  const nextJ = ex.sets.findIndex(s => !s.done), canAdj = g.next != null && nextJ >= 0;
  return `<div class="sfb"><span class="sfb-s" style="color:${g.col}">${g.score}</span><div class="grow"><b>Hiệp ${ls.j + 1}: ${g.label}</b><small>${esc(g.notes.join(' · '))}</small></div>
    ${canAdj ? `<button class="sfb-adj" data-act="setAdj" data-w="${g.next}">Hiệp sau ${g.adj > 0 ? '↑' : '↓'} ${fmtNum(kgShow(ex.name, g.next))} ${wUnit(ex.name)}</button>` : ''}</div>`;
}
function rirChips() {
  const a = S.active, ls = a?.lastSet; if (!ls) return '';
  const ex = a.exercises[ls.i], s = ex?.sets[ls.j]; if (!s || !s.done || isCardio(ex.name)) return '';
  return `<div class="rir"><span>Còn sức mấy rep?</span><div>${RIR.map(([v, l]) => `<button class="${s.rir === v ? 'on' : ''}" data-act="setRir" data-v="${v}">${l}</button>`).join('')}</div></div>`;
}

// A session meant to be light: a deload week, or one started tired. Its weights say nothing about strength
const easyDay = w => !!(w.easy || w.ready?.level > 0 || (S.deload && w.startedAt < S.deload.until && w.startedAt >= (S.deload.from || S.deload.until - 7 * 864e5)) || cycleNow(w.startedAt)?.ph === 'dl');
const deloadOn = () => S.deload && Date.now() < S.deload.until;
function deloadCheck() {
  if (cycleNow() || deloadOn() || (S.deloadSnooze && Date.now() - S.deloadSnooze < 14 * 864e5) || S.workouts.length < 8) return null;
  const since = Math.max(S.deload?.until || 0, Math.min(...S.workouts.map(w => w.startedAt))), weeks = Math.floor((Date.now() - since) / (7 * 864e5));
  // stalled = best estimated 1RM of the last 3 sessions is not above the 3 before
  const by = {}, cut = repCuts(Infinity, true);
  for (const w of [...S.workouts].reverse()) if (!easyDay(w)) for (const e of w.exercises) if (!isCardio(e.name) && !isTimed(e.name) && w.startedAt >= (cut[e.name] || 0)) {
    const ws = workSets(e.sets); if (ws.length) (by[e.name] = by[e.name] || []).push(Math.max(...ws.map(s => e1rm(s.w, s.r))));
  }
  const stalled = Object.entries(by).filter(([, v]) => v.length >= 6 && Math.max(...v.slice(-3)) <= Math.max(...v.slice(-6, -3)) * 1.005).map(([n]) => n);
  const nights = [1, 2, 3, 4, 5, 6, 7].map(i => S.sleep?.[addDays(dayKey(), -i)]).filter(Boolean), shortSleep = nights.length >= 4 && nights.filter(e => sleepMin(e) < 360).length >= 4;
  const why = [];
  if (stalled.length >= 2) why.push(`${stalled.length} bài đứng yên hoặc tụt 3 buổi liền (${stalled.slice(0, 3).map(exTitle).join(', ')})`);
  if (weeks >= 6) why.push(`đã tập liên tục ${weeks} tuần chưa nghỉ giảm tải`);
  if (shortSleep && stalled.length) why.push('ngủ dưới 6 tiếng nhiều đêm trong tuần');
  return why.length && (stalled.length >= 2 || weeks >= 6) ? Object.assign(why, { stalled, weeks }) : null;
}
function deloadCard() {
  if (deloadOn()) { const d = Math.ceil((S.deload.until - Date.now()) / 864e5);
    return `<div class="card deload on"><div class="row gap"><span class="qt-ic">${ic('drop')}</span><div class="grow"><b>Tuần giảm tải</b><small>Còn ${d} ngày</small></div>
      <button class="link" data-act="deloadEnd">Kết thúc</button></div></div>`; }
  const why = deloadCheck(); if (!why) return '';
  return `<button class="next-meal" data-act="deloadOpen">${ic('drop')}<span class="grow"><b>Nên có 1 tuần giảm tải</b><small>${why.stalled.length >= 2 ? `${why.stalled.length} bài đứng yên hoặc tụt` : `Đã tập ${why.weeks} tuần liền`}</small></span>${ic('chev')}</button>`;
}
// why a light week now, and what it changes
function openDeload() {
  const why = deloadCheck(); if (!why) return; const L = liftTrends(), rows = why.stalled.map(n => L.find(x => x.n === n)).filter(Boolean).slice(0, 5);
  openSheet(`<div class="sheet-h"><h3>Tuần giảm tải</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="dl-w">${why.weeks >= 6 ? `<b>${why.weeks}</b><span>tuần liền chưa nghỉ nhẹ</span>` : `<b>${why.stalled.length}</b><span>bài đứng yên hoặc tụt</span>`}</div>
    <p class="rk-tip">7 ngày tập nhẹ để hồi sức. Mỗi buổi app tự bớt 40% số hiệp và 10% mức tạ.</p>${rows.length ? `<div class="td dl-l">${rows.map(x => trendRow(x, 'exProg')).join('')}</div>` : ''}
    <button class="btn primary big mt" data-act="deloadStart">Bắt đầu tuần nhẹ</button><button class="btn big mt" data-act="deloadSnooze">Để sau 2 tuần</button>`);
}

const PAIN = { 'Vai': ['frontDelt', 'sideDelt', 'rearDelt'], 'Khuỷu tay': ['biceps', 'triceps'], 'Cổ tay': ['forearms'], 'Cổ / cầu vai': ['traps'],
  'Ngực': ['chest'], 'Lưng dưới': ['lowerBack'], 'Hông': ['glutes', 'adductors'], 'Gối': ['quads', 'hamstrings'], 'Cổ chân': ['calves'] };
// heavy compound lifts that load the lower back / knees even when those are not listed as primary
const PAIN_EX = { 'Lưng dưới': /Deadlift|Squat|Good Morning|Barbell Row|Rack Pull|Swing/i, 'Gối': /Squat|Lunge|Leg Press|Leg Extension|Step|Split/i, 'Vai': /Press|Dip|Push-up|Bench/i };
const painNow = () => (S.pain || []).map(p => p.area);
function painHit(name) {
  const x = getEx(name); if (!x) return null;
  for (const a of painNow()) {
    const ms = PAIN[a] || [];
    if (x.p.some(m => ms.includes(m)) || PAIN_EX[a]?.test(name)) return { area: a, level: 'p' };
    if ((x.s || []).some(m => ms.includes(m))) return { area: a, level: 's' };
  }
  return null;
}
function painCard() {
  const on = painNow();
  return foldCard('pain', li('heart') + 'Chỗ đang đau', on.length ? esc(on.join(', ')) : 'Không', `<div class="chips wrap">${Object.keys(PAIN).map(a => `<button class="chip${on.includes(a) ? ' on danger' : ''}" data-act="painToggle" data-a="${esc(a)}">${esc(a)}</button>`).join('')}</div>
    ${on.length ? '<div class="muted small mt">Đau nhói, sưng hoặc quá 1 tuần thì đi khám.</div>' : ''}`);
}
let readyDraft = null;
const READY_E = [['Mệt', -2], ['Bình thường', 0], ['Sung', 1]], READY_S = [['Không', 0], ['Hơi mỏi', -1], ['Đau nhiều', -2]];
function readyPlan(r) {
  const sl = lastNight(), h = sl ? sleepMin(sl) / 60 : r.sleepAns;
  const pts = (h == null ? 0 : h < 6 ? -2 : h < 7 ? -1 : 0) + READY_E[r.energy][1] + READY_S[r.sore][1];
  const level = pts <= -3 ? 2 : pts <= -1 ? 1 : 0;
  return { pts, level, setsF: [1, .75, .6][level], wF: [1, .95, .9][level], h };
}
function quickExs(exs) { return exs.slice(0, 3).map(e => ({ ...e, sets: Math.min(3, e.sets), rest: Math.min(e.rest || S.settings.rest, 75) })); }
function openReady(name, exercises, extra) {
  readyDraft = readyDraft && readyDraft.name === name ? { ...readyDraft, exercises, extra } : { name, exercises, extra, energy: 1, sore: 0, sleepAns: null, quick: false };
  renderReady();
}
const RD_PIC = {
  energy: i => `<svg class="rd-p" viewBox="0 0 44 24" aria-hidden="true"><rect x="1.500" y="1.500" width="37" height="21" rx="6"/><path d="M41.500 9v6"/>${[0, 1, 2].slice(0, i + 1).map(j => `<rect class="f" x="${6 + j * 10}" y="6" width="8" height="12" rx="2"/>`).join('')}</svg>`,
  sore: i => `<svg class="rd-p" viewBox="0 0 44 24" aria-hidden="true"><circle cx="22" cy="12" r="10.500"/><path d="M18.500 9.200v.1M25.500 9.200v.1${['M17 14.500q5 4.500 10 0', 'M17.500 16h9', 'M17 17.500q5-4.500 10 0'][i]}"/></svg>` };
function renderReady() {
  const r = readyDraft, p = readyPlan(r), sl = lastNight(), exs = r.quick ? quickExs(r.exercises) : r.exercises;
  const seg = (k, opts) => `<div class="seg rd-s">${opts.map(([l], i) => `<button class="${r[k] === i ? 'on' : ''}" data-act="readySet" data-k="${k}" data-v="${i}">${RD_PIC[k](i)}${l}</button>`).join('')}</div>`;
  const msg = [['Bình thường', 'Tập đủ kế hoạch.' + (READY_E[r.energy][1] > 0 && p.pts >= 0 ? ' Hôm nay khỏe: thử lên tạ nếu được gợi ý.' : '')],
    ['Buổi nhẹ', 'Bớt ~25% số hiệp, tạ ~95%.'], ['Buổi rất nhẹ', 'Bớt ~40% số hiệp, tạ ~90%. Tập cho có, đừng cố.']][p.level];
  openSheet(`<div class="sheet-h"><h3>Trước khi tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${niuOrder(r.extra?.routineId, r.name)}<div class="rd-q"><span>Đêm qua ngủ</span>${sl ? `<b>${fmtHM(sleepMin(sl))}</b>` : `<div class="seg">${[['Dưới 6 tiếng', 5], ['Khoảng 6–7', 6.5], ['Đủ 7+', 8]].map(([l, v]) => `<button class="${r.sleepAns === v ? 'on' : ''}" data-act="readySleep" data-v="${v}">${l}</button>`).join('')}</div>`}</div>
    <div class="rd-q"><span>Năng lượng</span>${seg('energy', READY_E)}</div>
    <div class="rd-q"><span>Đau mỏi cơ</span>${seg('sore', READY_S)}</div>
    <button class="rd-quick${r.quick ? ' on' : ''}" data-act="readyQuick">${''}<span class="grow"><b>Chỉ có 30 phút</b><small>Chỉ 3 bài chính</small></span><i>${r.quick ? ic('check') : ''}</i></button>
    <div class="rd-res lv${p.level}"><b>${msg[0]}</b><span>${msg[1]}</span><span class="rt-x" aria-hidden="true">${exs.slice(0, 6).map(e => `<i>${exThumbSm(e.name)}</i>`).join('')}${exs.length > 6 ? `<i class="m">+${exs.length - 6}</i>` : ''}</span><small>${exs.length} bài · ~${estMinutes(exs.map(e => ({ ...e, sets: Math.max(1, Math.round(e.sets * p.setsF)) })))} phút</small></div>
    <button class="btn primary big mt" data-act="readyGo">${ic('play')} Bắt đầu</button>
    <button class="text-btn" data-act="readySkip">Bỏ qua, tập theo kế hoạch</button>`, () => { readyDraft = null; });
}
function readyGo(skip) {
  const r = readyDraft; if (!r) return;
  const p = readyPlan(r), mode = skip ? null : { setsF: p.setsF, wF: p.wF, quick: r.quick, ready: { energy: READY_E[r.energy][0], sore: READY_S[r.sore][0], level: p.level } };
  readyDraft = null; sheetOnClose = null; closeSheet();
  startFrom(r.name, r.exercises, { ...r.extra, ...(mode ? { mode } : {}) });
}

const SET_TARGET = { chest: [10, 20], lats: [10, 20], midBack: [8, 16], sideDelt: [8, 16], rearDelt: [6, 12], frontDelt: [4, 12], biceps: [8, 16], triceps: [8, 16], quads: [10, 20], hamstrings: [8, 16],
  glutes: [8, 16], calves: [6, 12], abs: [6, 12], obliques: [4, 10], traps: [4, 10], forearms: [4, 10], lowerBack: [4, 10], adductors: [4, 10] };
const MAJOR = ['chest', 'lats', 'sideDelt', 'rearDelt', 'biceps', 'triceps', 'quads', 'hamstrings'];
function weekSets(ws) {
  const out = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, { n: 0, from: {} }]));
  for (const w of S.workouts) if (w.startedAt >= ws && w.startedAt < ws + 7 * 864e5)
    for (const e of w.exercises) {
      const x = getEx(e.name); if (!x || isCardio(e.name)) continue;
      const n = workSets(e.sets).length; if (!n) continue;
      const add = (m, k) => { if (!out[m]) return; out[m].n += n * k; out[m].from[e.name] = (out[m].from[e.name] || 0) + n * k; };
      x.p.forEach(m => add(m, 1)); (x.s || []).forEach(m => add(m, .5));
    }
  return out;
}
let setsWeek = null; // week shown in the recovery tab; null = this week

// Next-weight hint: every set of the last session reached the top of the rep range -> the next weight this gym has.
// When that is a big jump, keep the weight and aim for more reps first ({ reps, next }).
// The plan now asks for more reps than the session before did: the old weight is too heavy for them.
// → { w, reps } on a lighter weight that fits, or { w, reps, climb } when the next one down is far too light: same weight, one rep more each time.
function wasRange(name, t) { const w = S.workouts.find(w => (!t || w.startedAt < t) && w.exercises.some(e => e.name === name)); return parseReps(w?.plan?.find(p => p.name === name)?.reps); }
// { exercise: time of the first session done lighter for more reps }. The estimated 1RM from a light weight comes out lower, so strength is only compared from there on.
// The plan tells what was meant; without one (exercises picked by hand) it is a lighter weight with at least 3 reps more.
// trend: someone going back to the heavy weight and low reps takes heavy and light days in turn, that is no change of range. Those lifts are left out.
// Judging many days at once asks for this again and again: within cutHold the workouts are read only once. Nothing is kept afterwards, so an edit is never missed
let cutLog = null;
function cutHold(f) { if (cutLog) return f(); cutLog = []; try { return f(); } finally { cutLog = null; } }
function repCuts(until = Infinity, trend = false) {
  if (cutLog && !trend && until !== Infinity) { if (!cutLog.read) { repCutRun(Infinity, false, (n, t) => cutLog.push([n, t])); cutLog.read = true; } const o = {}; for (const [n, t] of cutLog) { if (t > until) break; o[n] = t; } return o; }
  return repCutRun(until, trend);
}
function repCutRun(until, trend, note) {
  const was = {}, cut = {}, from = {}, turn = {};
  for (const w of [...S.workouts].sort((a, b) => a.startedAt - b.startedAt)) if (w.startedAt <= until) for (const e of w.exercises) {
    if (isCardio(e.name) || isTimed(e.name)) continue;
    const n = e.name, ws = workSets(e.sets), top = Math.max(0, ...ws.map(s => num(s.w))); if (!top) continue;
    const l = ws.filter(s => num(s.w) === top).map(s => num(s.r)).sort((x, y) => x - y), r = l[Math.floor((l.length - 1) / 2)], lo = parseReps(w.plan?.find(p => p.name === n)?.reps)?.[0], o = was[n];
    if (o && top < o.top - .01 && (lo && o.lo ? lo > o.lo : r >= o.r + 3)) { if (!trend || !(w.startedAt - turn[n] < 42 * 864e5)) { cut[n] = w.startedAt; from[n] = o; note?.(n, w.startedAt); } was[n] = { lo, top, r }; continue; }
    if (trend && cut[n] && top >= from[n].top - .01 && r <= from[n].r + 1) { turn[n] = w.startedAt; delete cut[n]; }
    was[n] = { lo: lo || o?.lo, top, r };
  }
  return cut;
}
function repFit(name, r, last, old) {
  if (!r || !last?.length || isCardio(name) || isTimed(name) || isBodyEx(name)) return null;
  const top = Math.max(...last.map(s => s.w)), l = last.filter(s => s.w === top).map(s => s.r).sort((a, b) => a - b), mid = l[Math.floor((l.length - 1) / 2)]; if (!top || mid >= r[0]) return null;
  const can = w => Math.floor(30 * (top * (1 + mid / 30) / w - 1) + .01); let d = nextLoad(name, top, -1); while (d > 0 && can(d) < r[0]) d = nextLoad(name, d, -1);
  if (!(d > 0) || can(d) > r[1] + 5) return { w: top, reps: mid + 1, climb: true };
  return old && r[0] > old[0] ? { w: d, reps: Math.min(r[1], can(d)) } : null;
}
// What the next weight is built on: the last session done at full strength. After a light week the way goes on from before it, not from its lighter weights
const baseSets = name => { const from = Date.now() - 42 * 864e5; return lastSets(name, w => w.startedAt < from || easyDay(w)) || lastSets(name); };
function weightHint(name, reps) {
  const r = parseReps(reps), last = baseSets(name);
  if (!r || !last || isCardio(name)) return null;
  const top = Math.max(...last.map(s => s.w));
  if (!top) return null;
  const f = repFit(name, r, last, wasRange(name)); if (f) return f.climb ? { w: f.w, up: false, reps: f.reps } : { w: f.w, up: false, down: true, fit: f.reps };
  const rated = last.filter(s => s.rir != null), u = upPlan(name, top, r), allTop = last.every(s => s.r >= r[1]), easy = rated.length === last.length && rated.every(s => s.rir >= 3) && last.every(s => s.r >= r[0]);
  if (last.every(s => s.r >= u.reps) || (easy && (u.reps === r[1] || last.every(s => s.r + 3 >= u.reps)))) return { w: u.w, up: true };
  if (allTop) return { w: top, up: false, reps: u.reps, next: u.w };
  if (rated.filter(s => s.rir === 0).length >= 2 && last.some(s => s.r < r[0])) {
    const near = nearLoad(name, top * .95), d = near < top ? near : nextLoad(name, top, -1);
    if (d >= top * .85) return { w: d, up: false, down: true };
  }
  return { w: top, up: false };
}
function weeklySets(until) {
  const sets = {};
  for (const w of S.workouts) if (w.startedAt > until - 7 * 864e5 && w.startedAt <= until)
    for (const e of w.exercises) { const n = workSets(e.sets).length; if (n) (getEx(e.name)?.p || []).forEach(m => sets[m] = (sets[m] || 0) + n); }
  return sets;
}
function reviewWorkout(w) {
  const items = [], plan = w.plan || [], cut = repCuts(w.startedAt);
  let planned = 0, done = 0, hit = 0, withTarget = 0, cmp = 0, better = 0;
  for (const p of plan) {
    planned += p.sets;
    const e = w.exercises.find(x => x.name === p.name);
    if (!e) { items.push(['warn', `Bỏ bài ${exTitle(p.name)}`]); continue; }
    const wn = workSets(e.sets).length;
    done += Math.min(p.sets, wn);
    if (wn < p.sets && !isCardio(p.name)) items.push(['warn', `${exTitle(p.name)}: ${wn}/${p.sets} hiệp`]);
  }
  for (const e of w.exercises) {
    const ws = workSets(e.sets);
    if (isCardio(e.name)) { items.push(['ok', `${exTitle(e.name)}: ${e.sets.reduce((a, s) => a + s.r, 0)} phút cardio`, 'row']); continue; }
    if (isTimed(e.name)) { items.push(['ok', `${exTitle(e.name)}: giữ tổng ${ws.reduce((a, s) => a + s.r, 0)} giây`, 'row']); continue; }
    if (!ws.length) continue;
    const pl = plan.find(p => p.name === e.name), r = parseReps(pl?.reps), top = Math.max(...ws.map(s => s.w)), pv = workSets(prevSession(e.name, w.startedAt)?.sets || []), avg = l => l.reduce((a, s) => a + s.r, 0) / l.length;
    const fit = r && pv.length ? repFit(e.name, r, pv, wasRange(e.name, w.startedAt)) : null, climb = !!fit?.climb && top >= fit.w && avg(ws) >= avg(pv);
    if (r) {
      withTarget++;
      const allTop = ws.length >= (pl?.sets || 0) && ws.every(s => s.r >= r[1]), under = ws.filter(s => s.r < r[0]).length;
      if (allTop && top > 0) { hit++; items.push(['up', `${exTitle(e.name)}: đạt ${r[1]} rep mọi hiệp → ${nextSay(e.name, ws, top, r)}`, 'row']); }
      else if (under && climb) { hit += .8; items.push(['ok', `${exTitle(e.name)}: đang lên dần tới ${r[0]} rep, giữ ${fmtNum(top)} kg và thêm 1 rep`, 'row']); }
      else if (under) items.push(['warn', `${exTitle(e.name)}: ${under} hiệp dưới ${r[0]} rep → giữ ${fmtNum(top)} kg hoặc giảm nhẹ`, 'row']);
      else { hit += .6; items.push(['ok', `${exTitle(e.name)}: trong khoảng ${r[0]}–${r[1]} rep, giữ ${fmtNum(top)} kg và cố thêm rep`, 'row']); }
    }
    const prev = prevSession(e.name, w.startedAt);
    if (prev) {
      const pws = workSets(prev.sets);
      if (pws.length) {
        cmp++;
        const b = Math.max(...ws.map(s => e1rm(s.w, s.r))), pb = Math.max(...pws.map(s => e1rm(s.w, s.r)));
        if (b > pb * 1.01) { better++; if (!r) items.push(['up', `${exTitle(e.name)}: mạnh hơn lần trước (1RM ~${fmtNum(Math.round(pb))} → ${fmtNum(Math.round(b))} kg)`]); }
        else if (b >= pb * .97 || (fit && !fit.climb && ws.every(s => s.r >= r[0])) || (!r && cut[e.name] === w.startedAt)) better += .7; // lighter on purpose, for the new reps
        else items.push(['warn', `${exTitle(e.name)}: yếu hơn lần trước (1RM ~${fmtNum(Math.round(pb))} → ${fmtNum(Math.round(b))} kg). Ngủ đủ, ăn đủ chưa?`]);
      }
    }
  }
  w.exercises.filter(e => e.skipped).forEach(e => items.push(['warn', `${exTitle(e.name)}: bỏ qua hiệp bù`]));
  if (w.prs?.length) items.unshift(['pr', `Kỷ lục mới: ${w.prs.map(exTitle).join(', ')}`]);
  // Weekly volume per muscle — only once there is more than a week of history.
  if (S.workouts.some(x => x.startedAt < w.startedAt - 6 * 864e5)) {
    const ws = weeklySets(w.startedAt), mine = [...new Set(w.exercises.flatMap(e => getEx(e.name)?.p || []))];
    for (const m of mine) {
      if (ws[m] < 10) items.push(['info', `${MUSCLES[m]}: ${ws[m]} hiệp trong 7 ngày, nên 10–20`]);
      else if (ws[m] > 22) items.push(['info', `${MUSCLES[m]}: ${ws[m]} hiệp trong 7 ngày, hơi nhiều`]);
    }
  }
  const completion = planned ? done / planned : 1, hitR = withTarget ? hit / withTarget : 1, prog = cmp ? better / cmp : 1;
  const score = Math.round(100 * (.45 * completion + .3 * hitR + .25 * prog));
  const grade = score >= 85 ? 'Xuất sắc' : score >= 70 ? 'Tốt' : score >= 50 ? 'Ổn' : 'Cần cố gắng';
  return { score, grade, items, completion };
}
const REV_IC = { pr: ['trophy', 'var(--warn)'], up: ['up', 'var(--accent)'], ok: ['check', 'var(--ok)'], warn: ['info', 'var(--danger)'], info: ['pulse', 'var(--muted)'] };
function aiReviewHtml(a) {
  const list = (h, xs) => xs?.length ? `<h4>${h}</h4><ul class="tips">${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const vc = { 'Đạt': 'var(--ok)', 'Tạm': 'var(--warn)', 'Không đạt': 'var(--danger)' }[a.verdict];
  return `<div class="ai-card"><div class="ai-h">${ic('bolt')} Nhận xét của AI</div>
    ${a.verdict ? `<div class="verdict" style="color:${vc};background:color-mix(in srgb, ${vc} 15%, transparent)"><b>${esc(a.verdict)}</b><span>${esc(a.verdictReason || '')}</span></div>` : ''}<p>${esc(a.summary)}</p>
    ${list('Làm tốt', a.good)}${list('Cần cải thiện', a.improve)}
    ${a.nextSession?.length ? `<h4>Buổi sau</h4><ul class="tips">${a.nextSession.map(n => `<li><b>${esc(n.exercise)}:</b> ${esc(n.advice)}</li>`).join('')}</ul>` : ''}</div>`;
}

const REVIEW_SCHEMA = obj({ verdict: { type: 'string', enum: ['Đạt', 'Tạm', 'Không đạt'] }, verdictReason: { type: 'string' }, summary: { type: 'string' }, good: { type: 'array', items: { type: 'string' } }, improve: { type: 'array', items: { type: 'string' } },
  nextSession: { type: 'array', items: obj({ exercise: { type: 'string' }, advice: { type: 'string' } }) } });
async function aiReviewWorkout(id, onPartial) {
  const w = S.workouts.find(x => x.id === id); if (!w) throw new Error('Không còn buổi tập này');
  const sess = x => ({ date: dayKey(x.startedAt), name: x.name, minutes: Math.round((x.endedAt - x.startedAt) / 6e4),
    exercises: x.exercises.map(e => ({ name: e.name, sets: e.sets.map(s => isCardio(e.name) ? `${s.r} phút${s.w ? ' ' + s.w + ' km' : ''}` : `${s.w}kg×${s.r}`), ...(e.skipped ? { skippedRequiredExtraSet: true } : {}) })) });
  const history = S.workouts.filter(x => x.startedAt < w.startedAt && x.startedAt > w.startedAt - 28 * 864e5).slice(0, 20).map(sess);
  const p = S.profile, data = {
    today: sess(w), plan: w.plan || null, newRepRange: Object.entries(repCuts(w.startedAt)).filter(([, t]) => t > w.startedAt - 28 * 864e5).map(([n, t]) => `${n}: từ ${dayKey(t)}`), ruleReview: reviewWorkout(w).items.map(i => i[1]),
    setsLast7DaysByMuscle: Object.fromEntries(Object.entries(weeklySets(w.startedAt)).map(([m, n]) => [MUSCLES[m], n])),
    athlete: p ? { sex: p.sex, age: p.age, heightCm: p.height, weightKg: p.weight, goal: GOALS[p.goal][0] } : null,
    weekday: new Date(w.startedAt).toLocaleDateString('vi-VN', { weekday: 'long' }),
    scheduleOrder: weekSeq(w.startedAt).map(r => r.name),
    thisSession: routineOfW(w)?.name || 'buổi tự chọn ngoài lịch',
    previousScheduledSession: S.workouts.find(x => x.startedAt < w.startedAt && routineOfW(x))?.name || null,
    plannedMinutes: w.plan?.length ? estMinutes(w.plan) : null,
    weeklySchedule: S.routines.filter(r => r.day).map(r => r.name), history4Weeks: history,
    painAreas: painNow(), gymWeights: gymText(),
    readiness: w.ready || null, quickSession: !!w.quick,
    sleepBeforeSession: (e => e ? { hours: Math.round(sleepMin(e) / 6) / 10, bed: e.bed, wake: e.wake, ...(e.more ? { backToSleep: e.more.map(x => `${x.s}–${x.e}`) } : {}) } : 'không ghi')(S.sleep?.[dayKey(w.startedAt)]),
  };
  return askAI({
    system: 'Bạn là huấn luyện viên thể hình cực kỳ khó tính, nói tiếng Việt, phũ và thẳng như một HLV quân đội. Nhiệm vụ: soi lỗi buổi tập để người tập tiến bộ, KHÔNG phải để họ vui. ' +
      'Dữ liệu JSON gồm: buổi hôm nay, kế hoạch (số hiệp, rep mục tiêu), số phút dự kiến (plannedMinutes), thứ tự lịch tuần (scheduleOrder), buổi theo lịch trước đó (previousScheduledSession), lịch sử 4 tuần, số hiệp mỗi nhóm cơ trong 7 ngày, nhận xét tự động (ruleReview), giấc ngủ đêm trước buổi tập (sleepBeforeSession) và hồ sơ người tập. ' +
      'Nếu ngủ dưới 6 tiếng: tụt sức có thể do ngủ thiếu, nói thẳng việc ngủ ít là lỗi, buổi sau giữ tạ chứ không ép tăng. ' +
      'Luật bắt buộc: ' +
      '1) Cấm khen xã giao và cấm câu đệm an ủi ("không sao", "bạn đã cố gắng", "cứ từ từ", "tốt lắm", "tuyệt vời"). Không mở đầu bằng lời khen. ' +
      '2) Chỉ khen khi có số liệu chứng minh tiến bộ thật (ví dụ tăng tạ mà vẫn đủ rep), tối đa 2 ý. Không có thì good = []. ' +
      '3) Soi và gọi thẳng tên mọi lỗi có trong dữ liệu: bỏ bài, thiếu hiệp, rep dưới mục tiêu, tạ đứng yên 3 buổi trở lên, tạ hoặc 1RM giảm, buổi tập ngắn/dài lệch nhiều so với plannedMinutes, nhảy cóc thứ tự lịch tuần (bỏ qua cả buổi). Lưu ý: người tập được phép lùi lịch khi bận, tập bù đúng thứ tự vào ngày khác hoặc ngày nghỉ là HỢP LỆ, không bắt lỗi điểm này; nhóm cơ dưới 10 set/tuần. Mỗi lỗi kèm con số và cách sửa cụ thể. ' +
      'Bài trong newRepRange vừa đổi sang nhiều rep hơn từ ngày ghi kèm, nên tạ nhẹ lại là đúng kế hoạch: chỉ so với các buổi từ ngày đó, không gọi là tụt sức. ' +
      '4) verdict: "Đạt" chỉ khi làm đủ kế hoạch và đạt rep mục tiêu; "Không đạt" khi bỏ bài, thiếu nhiều hiệp, hoặc tụt sức rõ; còn lại "Tạm". Chấm khắt khe, nghi ngờ thì hạ bậc. verdictReason: 1 câu, có số liệu. ' +
      '5) Viết NGẮN. summary: 2 câu, tổng dưới 40 từ, giọng phũ, nói điều quan trọng nhất cần sửa. improve: tối đa 3 ý, mỗi ý dưới 20 từ, ra lệnh rõ ràng. nextSession: chỉ tối đa 4 bài chính, advice dưới 12 từ, ghi mức tạ × rep cụ thể. ' +
      '6) Chỉ nói điều có căn cứ trong dữ liệu, không bịa. Phũ về hiệu suất, không xúc phạm con người. ' +
      '7) An toàn trên hết: không bảo tập quá sức, không ép bỏ ngày nghỉ, không khuyên ăn ít đi. Nếu dữ liệu cho thấy tụt sức nhiều buổi liền, ra lệnh nghỉ/giảm tải và kiểm tra ngủ, ăn. Không chẩn đoán y tế; đau hoặc chấn thương thì bảo dừng và đi khám.',
    content: [{ text: JSON.stringify(data) }], schema: REVIEW_SCHEMA, think: 'LOW', onPartial,
  });
}

function exGrade(ex) {
  const sets = ex.sets.filter(s => s.done && s.type !== 'w').map(s => ({ w: num(s.w), r: num(s.r) })), r = parseReps(ex.reps);
  if (!sets.length) return { score: 100, sets: [], fail: false, issues: [], good: ['Đã xong hiệp khởi động'], verdict: 'Đạt', extra: null };
  const plan = ex.planSets || sets.length, top = Math.max(...sets.map(s => s.w)), issues = [], good = [];
  const prev = prevSession(ex.name, S.active.startedAt), pws = prev ? workSets(prev.sets) : [];
  const e1 = Math.max(...sets.map(s => e1rm(s.w, s.r))), pe1 = pws.length ? Math.max(...pws.map(s => e1rm(s.w, s.r))) : 0;
  // Fail = not enough work for growth: fewer sets than planned, or total reps below plan × minimum reps
  // (an extra set can make that up), or clearly weaker than last time (one back-off set settles it).
  const under = r ? sets.filter(s => s.r < r[0]) : [], allTop = r ? sets.every(s => s.r >= r[1]) : false;
  const fit = r && prev ? repFit(ex.name, r, pws, wasRange(ex.name, S.active.startedAt)) : null, sum = l => l.reduce((a, s) => a + s.r, 0), climb = !!fit?.climb && top >= fit.w && under.length > 0 && sum(sets) / sets.length >= sum(pws) / pws.length;
  const light = !r && pws.length > 0 && top < Math.max(...pws.map(s => s.w)) && Math.min(...sets.map(s => s.r)) >= Math.max(...pws.map(s => s.r)) + 3; // no target: lighter on purpose for more reps
  const short = r && !climb ? plan * r[0] - sets.reduce((a, s) => a + s.r, 0) : 0, drop = !S.active.wF && !light && !(fit && !fit.climb && !under.length) && pe1 > 0 && e1 > 0 && e1 < pe1 * .97;
  let score = 100 - (climb ? 0 : 15 * under.length) - 15 * Math.max(0, plan - sets.length) - (drop ? 15 : 0), fail = false;
  if (sets.length < plan) { fail = true; issues.push(`Thiếu ${plan - sets.length} hiệp so với kế hoạch`); }
  if (short > 0) { fail = true; issues.push(`${under.length} hiệp dưới ${r[0]} rep, thiếu ${short} rep so với mức tối thiểu (${plan} × ${r[0]})`); }
  else if (climb) good.push(`Đang lên dần tới ${r[0]} rep. Nấc dưới quá nhẹ nên cứ giữ ${fmtNum(kgShow(ex.name, top))} ${wUnit(ex.name)}`);
  else if (under.length) issues.push(`${under.length} hiệp dưới ${r[0]} rep, nhưng tổng rep đã bù đủ`);
  if (drop) { if (!ex.extraAsked) fail = true; issues.push(`Yếu hơn buổi trước: 1RM ~${fmtNum(Math.round(pe1))} → ${fmtNum(Math.round(e1))} kg`); }
  if (allTop && top > 0) good.push(`Đạt ${r[1]} rep mọi hiệp → ${nextSay(ex.name, sets, top, r)}`);
  else if (r && !under.length) good.push(`Trong khoảng ${r[0]}–${r[1]} rep, buổi sau giữ ${fmtNum(top)} kg và cố thêm rep`);
  if (light && e1 < pe1 * .97) good.push('Nhẹ hơn để thêm rep');
  if (pe1 > 0 && e1 > pe1 * 1.01) good.push(`Mạnh hơn buổi trước: 1RM ~${fmtNum(Math.round(pe1))} → ${fmtNum(Math.round(e1))} kg`);
  score = Math.max(0, score);
  const back = nearLoad(ex.name, top * .9), extraW = top > 0 ? (back < top ? back : nextLoad(ex.name, top, -1)) || top : 0;
  return { score, sets, fail, issues, good, verdict: !fail && allTop ? 'Xuất sắc' : !fail ? 'Đạt' : 'Chưa đạt',
    extra: fail && (ex.extraAsked || 0) < 2 ? { w: extraW, reps: r ? `${r[0]}–${r[1]}` : String(Math.max(...sets.map(s => s.r))) } : null };
}
function openExGrade(i) {
  const ex = S.active?.exercises[i]; if (!ex || !ex.sets.every(s => s.done)) return;
  const g = exGrade(ex), vc = g.verdict === 'Chưa đạt' ? 'var(--danger)' : g.verdict === 'Đạt' ? 'var(--warn)' : 'var(--ok)';
  openSheet(`<div class="sheet-h"><h3>Chấm bài</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div style="margin-bottom:10px">${exTag(ex.name)}</div>
    <div class="score"><div class="ring" style="--p:${g.score}"><b>${g.score}</b></div><div><div class="title" style="color:${vc}">${g.verdict}</div>
      <div class="muted small">${ex.sets.filter(s => s.done).map((s, k) => `${fmtNum(num(s.w))}×${num(s.r)}${s.g != null ? ` (${s.g})` : ''}`).join(' · ')}${ex.reps ? ` · mục tiêu ${esc(ex.reps)}` : ''}</div></div></div>
    <div class="rev">${g.issues.map(t => `<div class="rev-i"><span style="color:var(--danger)">${ic('info')}</span><span>${esc(t)}</span></div>`).join('')}
      ${g.good.map(t => `<div class="rev-i"><span style="color:var(--accent)">${ic('up')}</span><span>${esc(t)}</span></div>`).join('')}</div>
    ${g.extra ? `<div class="muted small mt">Tập bù ngay khi còn nóng người.</div>
      <button class="btn primary big mt" data-act="extraSet" data-i="${i}" data-w="${g.extra.w}">${ic('plus')} Tập thêm 1 set: ${g.extra.w ? fmtNum(g.extra.w) + ' kg × ' : ''}${esc(g.extra.reps)} rep</button>
      <button class="text-btn" data-act="skipExtra" data-i="${i}">Bỏ qua (ghi vào đánh giá buổi tập)</button>`
      : `<button class="btn primary big mt" data-act="closeSheet">${g.fail ? 'Đã bù 2 hiệp, sang bài tiếp' : 'Sang bài tiếp'}</button>`}`);
}

/* ===== AI builds a weekly routine from the user's goal, free days, equipment and sore spots ===== */
let aiPlanDraft = { days: 4, min: 60, eq: 'gym', focus: 'balance', result: null };
const AI_EQ = { gym: ['Phòng gym', null], db: ['Tạ đơn', ['db', 'body']], home: ['Không dụng cụ', ['body']] };
const AI_FOCUS = { balance: 'Cân đối', upper: 'Thân trên', lower: 'Chân mông', fat: 'Đốt mỡ' };
const AI_DAYS = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
const AI_PLAN_SCHEMA = obj({ summary: { type: 'string' }, routines: { type: 'array', items: obj({ name: { type: 'string' }, day: { type: 'integer' },
  exercises: { type: 'array', items: obj({ name: { type: 'string' }, sets: { type: 'integer' }, reps: { type: 'string' }, rest: { type: 'integer' } }) } }) } });
function aiPlanPool() {
  const eq = AI_EQ[aiPlanDraft.eq][1];
  return DEFAULT_EX.filter(n => !eq || isCardio(n) || eq.includes(EX_LOAD[n]));
}
function openAiPlan() {
  const d = aiPlanDraft, r = d.result;
  const seg = (k, opts) => `<div class="seg" style="margin-bottom:10px;flex-wrap:wrap">${opts.map(([v, l]) => `<button class="${d[k] === v ? 'on' : ''}" data-act="aiPlanOpt" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  openSheet(`<div class="sheet-h"><h3>AI tạo giáo án</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small" style="margin-bottom:10px">Mục tiêu ${S.profile ? '<b>' + esc(GOALS[S.profile.goal][0].toLowerCase()) + '</b>' : 'của bạn'}${painNow().length ? `, tránh chỗ đau (<b>${esc(painNow().join(', ').toLowerCase())}</b>)` : ''}.</div>
    <h4>Số buổi mỗi tuần</h4>${seg('days', [2, 3, 4, 5, 6].map(n => [n, n + ' buổi']))}
    <h4>Mỗi buổi</h4>${seg('min', [[30, '30 phút'], [45, '45 phút'], [60, '60 phút'], [90, '90 phút']])}
    <h4>Dụng cụ</h4>${seg('eq', Object.entries(AI_EQ).map(([k, v]) => [k, v[0]]))}
    <h4>Ưu tiên</h4>${seg('focus', Object.entries(AI_FOCUS))}
    <div id="aiPlanBox">${r ? aiPlanHtml(r) : `<button class="btn primary big mt" data-act="aiPlanRun">${ic('bolt')} Tạo giáo án</button>`}</div>`);
}
function aiPlanHtml(r) {
  const DOW = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
  return `${r.summary ? `<div class="small" style="margin:8px 0 10px">${esc(r.summary)}</div>` : ''}
    ${(r.routines || []).map(x => `<div class="card" style="margin-bottom:8px"><div class="title">${esc(x.name)} <span class="muted small">${DOW[x.day] || ''}</span></div>
      ${(x.exercises || []).map(e => `<div class="food"><span class="grow">${esc(exTitle(e.name))}</span><span class="muted small">${e.sets} × ${esc(e.reps)}${e.rest ? ' · nghỉ ' + fmtRest(e.rest) : ''}</span></div>`).join('')}</div>`).join('')}
    ${r.done ? '' : `<button class="btn primary big mt" data-act="aiPlanSave">${ic('check')} Lưu ${(r.routines || []).length} buổi vào lịch</button><button class="text-btn" data-act="aiPlanRun">${ic('refresh')} Tạo lại</button>`}`;
}
// Keep only exercises the app knows (exact name, else a case/diacritic-insensitive match), clamp numbers.
function aiPlanClean(r) {
  const pool = aiPlanPool().filter(n => !noEx().includes(n)), byFold = new Map(pool.map(n => [fold(n), n])), days = AI_DAYS[aiPlanDraft.days];
  const routines = (r.routines || []).slice(0, aiPlanDraft.days).map((x, i) => ({
    name: String(x.name || `Buổi ${i + 1}`).slice(0, 40), day: days.includes(x.day) ? x.day : days[i],
    exercises: (x.exercises || []).map(e => ({ ...e, name: pool.includes(e.name) ? e.name : byFold.get(fold(String(e.name || ''))) })).filter(e => e.name)
      .map(e => ({ name: e.name, sets: Math.min(6, Math.max(1, Math.round(e.sets) || 3)), reps: String(e.reps || '8–12').slice(0, 20), rest: Math.min(300, Math.max(30, Math.round(e.rest) || 90)) })),
  })).filter(x => x.exercises.length).map(x => ({ ...x, exercises: ordList(x.exercises).to })); // the order is not left to the AI
  return { summary: String(r.summary || ''), routines };
}
async function aiPlanRun() {
  if (!hasKey()) { toast('Cần nhập key AI trong Cài đặt trước'); return; }
  const d = aiPlanDraft, p = S.profile, pool = aiPlanPool().filter(n => !noEx().includes(n)), box = () => $('#aiPlanBox');
  if (box()) box().innerHTML = `<div class="empty">${niuBusy()}AI đang soạn giáo án… <span class="ai-sec" data-t0="${Date.now()}"></span></div>`;
  const recent = [...new Set(S.workouts.slice(0, 10).flatMap(w => w.exercises.map(e => e.name)))];
  const data = { daysPerWeek: d.days, allowedDays: AI_DAYS[d.days], minutesPerSession: d.min, equipment: AI_EQ[d.eq][0], focus: AI_FOCUS[d.focus],
    goal: p ? GOALS[p.goal][0] : 'chưa rõ', sex: p?.sex, age: p?.age, weightKg: p?.weight, painAreas: painNow(), experience: ME_EXP[me().exp], healthNotes: me().note || undefined, recentlyUsed: recent,
    exerciseList: pool.map(n => { const x = rankTop(n); return `${n} (${GROUPS[getEx(n)?.g] || ''}${x ? `, ${RANKS[x.m].name} ${x.score}` : ''})`; }) };
  try {
    const r = await askAI({ system: 'Bạn là huấn luyện viên thể hình, viết tiếng Việt. Soạn lịch tập 1 tuần theo JSON đầu vào. ' +
      'Luật: đúng daysPerWeek buổi, day là một số trong allowedDays (1 = Thứ 2 … 7 = Chủ nhật), mỗi số dùng 1 lần; name dạng "Thứ 2 · Đẩy" ngắn gọn; ' +
      'exercises.name PHẢI chép y nguyên một tên trong exerciseList (phần trước dấu ngoặc), không bịa bài; số bài vừa minutesPerSession (khoảng 1 bài / 10 phút, tính cả nghỉ); ' +
      'bài ghép nhiều khớp trước, bài cô lập sau; mỗi nhóm cơ lớn ít nhất 2 lần/tuần nếu đủ buổi; số trong ngoặc là điểm theo nghiên cứu cho nhóm cơ đó, tối đa 10: ưu tiên bài điểm cao, chênh dưới 0,5 coi như ngang nhau, một buổi đừng lặp hai bài gần giống nhau; tránh bài dồn lực vào painAreas và bài không hợp healthNotes; người mới (experience) thì bài dễ, ít hiệp; ' +
      'reps: bài lớn nhiều khớp "6–8" (người mới "8–12"), bài nhỏ một khớp, bắp chân và bụng "10–15", cardio "20 phút"; rest tính bằng giây (60–180). summary: 1–2 câu giải thích vì sao chia như vậy, dưới 35 từ.',
      content: [{ text: JSON.stringify(data) }], schema: AI_PLAN_SCHEMA, think: 'LOW', maxTokens: 4000 });
    const c = aiPlanClean(r);
    if (!c.routines.length) throw new Error('AI không trả về bài nào có trong thư viện, thử lại nhé');
    aiPlanDraft.result = c; if (box()) box().innerHTML = aiPlanHtml(c) + aiStamp();
  } catch (e) { if (box()) box().innerHTML = `<div class="muted small" style="color:var(--danger);margin:10px 0">${esc(e.message)}</div><button class="btn big" data-act="aiPlanRun">Thử lại</button>`; }
}
function aiPlanSave() {
  const r = aiPlanDraft.result; if (!r || r.done) return;
  r.routines.forEach(x => S.routines.push({ id: uid(), name: x.name, day: x.day, ai: true, exercises: x.exercises.map(e => ({ name: e.name, sets: e.sets, reps: e.reps, rest: e.rest })) }));
  r.done = true; S.schedAt = Date.now(); save(); closeSheet(); render(); toast(`Đã lưu ${r.routines.length} buổi`);
}

/* ===== Training cycle to the goal date (default Tết): 4-week blocks, last week eases off ===== */
// phase: [name, short advice, extra sets on the first 2 strength exercises, sets factor, weight factor, target reps in reserve]
const CYCLE_PH = {
  acc: ['Tích lũy', 'Tạ vừa, mỗi hiệp còn dư 2–3 rep. Tập đúng kỹ thuật.', 0, 1, 1, '2–3'],
  up: ['Tăng tải', 'Thêm 1 hiệp cho 2 bài chính, còn dư khoảng 2 rep.', 1, 1, 1, '2'],
  peak: ['Đỉnh', 'Thêm 1 hiệp cho 2 bài chính, đẩy tới còn 0–1 rep, thử phá kỷ lục.', 1, 1, 1, '0–1'],
  dl: ['Giảm tải', 'Bớt khoảng 40% số hiệp, tạ còn khoảng 90%. Cho cơ và khớp hồi phục.', 0, .6, .9, '3+'],
  fin: ['Về đích', 'Tuần cuối nhẹ để giữ phong độ: bớt hiệp, giữ mức tạ, ngủ đủ.', 0, .7, 1, '2–3'],
};
const CYCLE_COL = { acc: 'var(--sky)', up: 'var(--accent)', peak: 'var(--warn)', dl: '#8b8f98', fin: 'var(--ok)' };
// Week list from the cycle start to the week containing the goal date.
function cycleWeeks(c = S.cycle) {
  if (!c) return [];
  const end = new Date(c.end + 'T23:59:59').getTime(), n = Math.max(1, Math.ceil((end - c.start + 1) / (7 * 864e5)));
  const pat = ['acc', 'up', 'peak', 'dl'];
  return Array.from({ length: n }, (_, i) => ({ i, from: c.start + i * 7 * 864e5, ph: n > 1 && i === n - 1 ? 'fin' : pat[i % 4] }))
    // no back-to-back easy weeks: a deload right before the final week becomes a peak week
    .map((w, i, a) => w.ph === 'dl' && a[i + 1]?.ph === 'fin' ? { ...w, ph: 'peak' } : w);
}
function cycleNow(t = Date.now()) {
  const c = S.cycle; if (!c || c.stopped) return null;
  const ws = cycleWeeks(c), w = ws.find(x => t >= x.from && t < x.from + 7 * 864e5);
  return w ? { ...w, n: ws.length, p: CYCLE_PH[w.ph] } : null;
}
function cycleCard() {
  const cw = cycleNow(), g = goalDeadline();
  if (!cw) {
    if (S.cycle && !S.cycle.stopped && Date.now() >= new Date(S.cycle.end + 'T23:59:59').getTime()) return `<button class="next-meal" data-act="cycleOpen">${ic('trophy')}<span class="grow"><b>Đã xong chu kỳ đến ${esc(S.cycle.label || g.label)}</b></span>${ic('chev')}</button>`;
    if (!S.routines.length || new Date(g.date + 'T23:59:59') <= Date.now()) return '';
    const n = Math.ceil((new Date(g.date + 'T23:59:59').getTime() - weekStart() + 1) / (7 * 864e5));
    return `<button class="next-meal" data-act="cycleOpen">${ic('calendar')}<span class="grow"><b>Lên chu kỳ tập đến ${esc(g.label)}</b><small>${n} tuần</small></span>${ic('chev')}</button>`;
  }
  const ws = cycleWeeks();
  return `<button class="card cyc-card" data-act="cycleOpen"><div class="row gap"><div class="grow"><small class="muted">Chu kỳ đến ${esc(S.cycle.label)} · tuần ${cw.i + 1}/${cw.n}</small>
      <b style="color:${CYCLE_COL[cw.ph]}">${cw.p[0]}</b></div>${ic('chev')}</div>
    <div class="cyc-bar">${ws.map(w => `<i class="${w.i === cw.i ? 'on' : w.i < cw.i ? 'past' : ''}" style="background:${CYCLE_COL[w.ph]}"></i>`).join('')}</div></button>`;
}
// sets of a week of this kind, by the same rule startFrom uses
function cycleSets(ph) {
  const p = CYCLE_PH[ph], l = S.routines.some(r => r.day != null) ? S.routines.filter(r => r.day != null) : S.routines;
  return l.reduce((a, r) => { const main = r.exercises.filter(e => !isCardio(e.name) && !isTimed(e.name) && !isBodyEx(e.name)).slice(0, 2).map(e => e.name); return a + r.exercises.reduce((b, e) => b + Math.max(1, Math.round(e.sets * p[3])) + (p[3] === 1 && main.includes(e.name) ? p[2] : 0), 0); }, 0);
}
let cycSel = null; // week looked at; null: the current one
function openCycle() {
  const g = goalDeadline(), c = S.cycle && !S.cycle.stopped ? S.cycle : null, cw = cycleNow();
  const prev = c || { start: weekStart(), end: g.date, label: g.label }, ws = cycleWeeks(prev), on = Math.min(ws.length - 1, cycSel ?? cw?.i ?? 0), w = ws[on], p = CYCLE_PH[w.ph], n = ws.map(x => cycleSets(x.ph)), h = ws.map((x, i) => n[i] || CYCLE_PH[x.ph][3] * 10 + CYCLE_PH[x.ph][2]), mx = Math.max(...h);
  const fmt = t => new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
  openSheet(`<div class="sheet-h"><h3>Chu kỳ đến ${esc(prev.label)}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <p class="cy-k">${ws.length} tuần${n[0] ? ', số hiệp mỗi tuần theo lịch của bạn' : ''}</p>
    <div class="cy${ws.length > 9 ? ' many' : ''}">${ws.map((x, i) => `<button class="${i === on ? 'on' : cw && i < cw.i ? 'past' : ''}" data-act="cycSel" data-i="${i}" aria-label="Tuần ${i + 1}, ${CYCLE_PH[x.ph][0]}"${i === on ? ' aria-current="true"' : ''}><em>${n[i] || ''}</em><i style="height:${Math.round(h[i] / mx * 96)}px"></i><span>${i + 1}</span></button>`).join('')}</div>
    <div class="cy-w"><h2>${p[0]}${cw?.i === on ? '<span>Tuần này</span>' : ''}</h2><p>Tuần ${on + 1}, ${fmt(w.from)}–${fmt(w.from + 6 * 864e5)}</p><p>${p[1]}</p></div>
    ${c ? `<button class="btn big mt" data-act="cycleStop">Dừng chu kỳ</button>` : `<button class="btn primary big mt" data-act="cycleStart">Bắt đầu từ tuần này</button>`}`);
}
