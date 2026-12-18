// Coaching: set and exercise grading, load suggestions, warm-ups, plates, swaps, effort, deload, pain, readiness, weekly sets, workout review.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const barKg = () => S.settings.barKg || 20;
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const PLATE_COL = { 25: '#ef4444', 20: '#3b82f6', 15: '#eab308', 10: '#22c55e', 5: '#e5e7eb', 2.5: '#9ca3af', 1.25: '#6b7280' };
const availPlates = () => (S.settings.plates?.length ? S.settings.plates : PLATES).slice().sort((a, b) => b - a);
function platesCalc(w, load) {
  if (load !== 'bb' && load !== 'smith') return null;
  const bar = load === 'bb' ? barKg() : 0;
  let side = (w - bar) / 2; if (side <= 0) return { bar, out: [], rem: 0, empty: load === 'bb' };
  const out = []; for (const p of availPlates()) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return { bar, out, rem: side > .01 ? Math.round(side * 2 * 100) / 100 : 0, empty: false };
}
function platesText(w, load) {
  const c = platesCalc(w, load); if (!c) return '';
  if (c.empty) return 'Thanh không';
  return (c.out.length ? 'Mỗi bên: ' + c.out.map(fmtNum).join(' + ') : '') + (c.rem ? ` (lẻ ${fmtNum(c.rem)} kg)` : '');
}
function platesDiagram(w, load) {
  const c = platesCalc(w, load); if (!c || c.empty || !c.out.length) return '';
  return `<div class="plate-vis">${c.out.map(p => `<i class="pl-b" style="--pc:${PLATE_COL[p] || '#9ca3af'};height:${14 + Math.min(18, Math.round(p * .7))}px" title="${p} kg">${fmtNum(p)}</i>`).join('')}</div>`;
}
function openPlateCfg() {
  const have = new Set(availPlates());
  openSheet(`<div class="sheet-h"><h3>Bánh tạ & Thanh đòn</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="small muted" style="margin-bottom:6px">Thanh đòn chuẩn của phòng</div>
    <div class="seg" style="margin-bottom:14px">${[10, 15, 20].map(v => `<button class="${barKg() === v ? 'on' : ''}" data-act="setBarKg" data-v="${v}">${v} kg</button>`).join('')}</div>
    <div class="small muted" style="margin-bottom:8px">Chọn các loại bánh tạ phòng bạn có:</div>
    <div class="chips wrap">${PLATES.map(p => `<button class="chip ${have.has(p) ? 'on' : ''}" data-act="plateToggle" data-v="${p}">${fmtNum(p)} kg</button>`).join('')}</div>`);
}
// Warm-up only for the first exercise that works these muscles in the session, before its first set.
function warmups(ex, i) {
  const load = exLoad(ex.name); if (!load || load === 'body' || isCardio(ex.name) || isTimed(ex.name) || ex.sets.some(s => s.done)) return null;
  const a = S.active, p = getEx(ex.name)?.p || [];
  if (a.exercises.slice(0, i).some(e => e.sets.some(s => s.done) && (getEx(e.name)?.p || []).some(m => p.includes(m)))) return null;
  const w = setVal(ex, 0, 'w'), step = load === 'db' ? 1 : 2.5, rnd = v => Math.round(v / step) * step;
  if (load === 'bb' || load === 'smith') {
    const bar = load === 'bb' ? barKg() : 0; if (w < bar + 20) return null;
    const out = load === 'bb' ? [[bar, 10]] : [];
    for (const [k, r] of [[.4, 8], [.6, 5], [.8, 3]]) { const v = rnd(w * k); if (v > (out[out.length - 1]?.[0] || 0) && v < w) out.push([v, r]); }
    return out;
  }
  if (w < (load === 'db' ? 10 : 20)) return null;
  return [[rnd(w * .5), 10], [rnd(w * .75), 5]].filter(([v]) => v > 0 && v < w);
}

function swapCandidates(name) {
  const x = getEx(name); if (!x) return [];
  const used = new Set(S.active.exercises.map(e => e.name));
  return EX_DB.map(e => getEx(e[0])).filter(y => y && y.name !== name && !used.has(y.name) && !isCardio(y.name) && y.p.some(m => x.p.includes(m)) && painHit(y.name)?.level !== 'p')
    .map(y => ({ n: y.name, s: 3 * y.p.filter(m => x.p.includes(m)).length + (y.s || []).filter(m => (x.s || []).includes(m)).length - y.p.filter(m => !x.p.includes(m)).length + (exImg(y.name, 0) ? .5 : 0) + (name.split(' ').slice(-1)[0] === y.name.split(' ').slice(-1)[0] ? 2 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, 8).map(o => o.n);
}
function openSwap(i) {
  const ex = S.active.exercises[i], c = swapCandidates(ex.name);
  openSheet(`<div class="sheet-h"><h3>Đổi bài</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small" style="margin-bottom:8px">Thay cho <b>${esc(exTitle(ex.name))}</b>, cùng nhóm cơ chính:</div>
    ${c.length ? c.map(n => `<button class="swap-row" data-act="swapTo" data-i="${i}" data-name="${esc(n)}">${exTag(n)}${ic('chev')}</button>`).join('') : '<div class="empty">Không có bài tương tự</div>'}`);
}
function swapTo(i, name) {
  const a = S.active, ex = a.exercises[i], done = ex.sets.filter(s => s.done).length, left = ex.sets.length - done;
  const fresh = { name, sets: Array.from({ length: Math.max(1, left) }, () => ({ w: '', r: '', done: false })), planSets: Math.max(1, left), ...(ex.reps ? { reps: ex.reps } : {}), ...(ex.rest ? { rest: ex.rest } : {}) };
  if (done) { ex.sets = ex.sets.filter(s => s.done); ex.planSets = done; a.exercises.splice(i + 1, 0, fresh); focusEx = i + 1; }
  else { a.exercises[i] = fresh; focusEx = i; }
  save(); closeSheet(); render(); toast(`Đã đổi sang ${exTitle(name)}`);
}

const RIR = [[0, 'Hết sức'], [1, 'Còn 1'], [2, 'Còn 2'], [3, 'Còn 3+']];
function setGrade(ex, j) {
  const s = ex.sets[j]; if (!s?.done || s.type === 'w' || isCardio(ex.name) || isTimed(ex.name)) return null;
  const w = num(s.w), r = num(s.r), tr = parseReps(ex.reps), body = isBodyEx(ex.name), notes = [];
  const last = lastSets(ex.name), p = last && last[j], hint = ex.reps ? weightHint(ex.name, ex.reps) : null;
  const step = body ? 0 : exLoad(ex.name) === 'db' ? 1 : 2.5;
  let score = 100, adj = 0;
  if (tr && r < tr[0]) { score -= Math.min(45, 15 * (tr[0] - r)); notes.push(`thiếu ${tr[0] - r} rep so với mục tiêu ${tr[0]}–${tr[1]}`); }
  else if (tr && r >= tr[1]) notes.push(`chạm ${tr[1]} rep`);
  else if (tr) notes.push(`trong khoảng ${tr[0]}–${tr[1]} rep`);
  if (p) {
    const now = body ? r : e1rm(w, r), was = body ? p.r : e1rm(p.w, p.r);
    if (now > was * 1.01) notes.push(body ? `hơn lần trước ${r - p.r} rep` : `mạnh hơn lần trước (${fmtSet(p, ex.name)})`);
    else if (now < was * .97) { score -= 10; notes.push(`yếu hơn lần trước (${fmtSet(p, ex.name)})`); }
    else notes.push(`ngang lần trước (${fmtSet(p, ex.name)})`);
  }
  if (!body && hint && !S.active?.wF && w < hint.w - .01) { score -= 10; notes.push(`nhẹ hơn mức gợi ý ${fmtNum(hint.w)} kg`); }
  if (s.rir === 0 && tr && r < tr[0]) { score -= 5; if (step) adj = -step; }
  else if (s.rir != null && s.rir >= 3 && tr && r >= tr[0]) { score -= 5; notes.push('còn dư sức nhiều, tạ hơi nhẹ'); if (step) adj = step; }
  else if (tr && r >= tr[1] && step && (s.rir == null || s.rir >= 2)) adj = step;
  else if (tr && r < tr[0] - 1 && step) adj = -step;
  score = Math.max(0, Math.min(100, Math.round(score)));
  const label = score >= 90 ? 'Tốt' : score >= 70 ? 'Đạt' : score >= 50 ? 'Tạm' : 'Chưa đạt';
  return { score, label, col: score >= 90 ? 'var(--ok)' : score >= 70 ? 'var(--accent)' : score >= 50 ? 'var(--warn)' : 'var(--danger)', notes, adj, next: !body && adj ? Math.max(0, w + adj) : null };
}
// feedback for the set just finished, shown during the rest with a one-tap fix for the next set
function setFeedback() {
  const a = S.active, ls = a?.lastSet; if (!ls) return '';
  const ex = a.exercises[ls.i], g = ex && setGrade(ex, ls.j); if (!g) return '';
  const nextJ = ex.sets.findIndex(s => !s.done), canAdj = g.next != null && nextJ >= 0;
  return `<div class="sfb"><span class="sfb-s" style="background:${g.col}">${g.score}</span><div class="grow"><b style="color:${g.col}">Hiệp ${ls.j + 1}: ${g.label}</b><small>${esc(g.notes.join(' · '))}</small></div>
    ${canAdj ? `<button class="sfb-adj" data-act="setAdj" data-w="${g.next}">Hiệp sau ${g.adj > 0 ? '↑' : '↓'} ${fmtNum(g.next)} kg</button>` : ''}</div>`;
}
function rirChips() {
  const a = S.active, ls = a?.lastSet; if (!ls) return '';
  const ex = a.exercises[ls.i], s = ex?.sets[ls.j]; if (!s || !s.done || isCardio(ex.name)) return '';
  return `<div class="rir"><span>Hiệp vừa rồi còn sức mấy rep?</span><div>${RIR.map(([v, l]) => `<button class="${s.rir === v ? 'on' : ''}" data-act="setRir" data-v="${v}">${l}</button>`).join('')}</div></div>`;
}

const deloadOn = () => S.deload && Date.now() < S.deload.until;
function deloadCheck() {
  if (cycleNow() || deloadOn() || (S.deloadSnooze && Date.now() - S.deloadSnooze < 14 * 864e5) || S.workouts.length < 8) return null;
  const since = Math.max(S.deload?.until || 0, Math.min(...S.workouts.map(w => w.startedAt))), weeks = Math.floor((Date.now() - since) / (7 * 864e5));
  // stalled = best estimated 1RM of the last 3 sessions is not above the 3 before
  const by = {};
  for (const w of [...S.workouts].reverse()) for (const e of w.exercises) if (!isCardio(e.name) && !isTimed(e.name)) {
    const ws = workSets(e.sets); if (ws.length) (by[e.name] = by[e.name] || []).push(Math.max(...ws.map(s => e1rm(s.w, s.r))));
  }
  const stalled = Object.entries(by).filter(([, v]) => v.length >= 6 && Math.max(...v.slice(-3)) <= Math.max(...v.slice(-6, -3)) * 1.005).map(([n]) => n);
  const nights = [1, 2, 3, 4, 5, 6, 7].map(i => S.sleep?.[addDays(dayKey(), -i)]).filter(Boolean), shortSleep = nights.length >= 4 && nights.filter(e => sleepMin(e) < 360).length >= 4;
  const why = [];
  if (stalled.length >= 2) why.push(`${stalled.length} bài đứng yên hoặc tụt 3 buổi liền (${stalled.slice(0, 3).map(exTitle).join(', ')})`);
  if (weeks >= 6) why.push(`đã tập liên tục ${weeks} tuần chưa nghỉ giảm tải`);
  if (shortSleep && stalled.length) why.push('ngủ dưới 6 tiếng nhiều đêm trong tuần');
  return why.length && (stalled.length >= 2 || weeks >= 6) ? why : null;
}
function deloadCard() {
  if (deloadOn()) { const d = Math.ceil((S.deload.until - Date.now()) / 864e5);
    return `<div class="card deload on"><div class="row gap"><span class="qt-ic">${ic('drop')}</span><div class="grow"><b>Tuần giảm tải</b><small>Còn ${d} ngày · bớt ~40% số hiệp, tạ ~90%</small></div>
      <button class="link" data-act="deloadEnd">Kết thúc</button></div></div>`; }
  const why = deloadCheck(); if (!why) return '';
  return `<div class="card deload"><div class="row gap"><span class="qt-ic">${ic('drop')}</span><div class="grow"><b>Nên có 1 tuần giảm tải</b><small>${why.map(esc).join('; ')}</small></div></div>
    <div class="row gap mt"><button class="btn" data-act="deloadSnooze">Để sau</button><button class="btn primary grow" data-act="deloadStart">Bắt đầu tuần nhẹ</button></div></div>`;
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
  return `<div class="card pain"><div class="row gap"><b class="grow">${ic('info')} Đang đau ở đâu?</b>${on.length ? `<span class="muted small">${on.length} vùng</span>` : ''}</div>
    <div class="chips wrap mt">${Object.keys(PAIN).map(a => `<button class="chip${on.includes(a) ? ' on danger' : ''}" data-act="painToggle" data-a="${esc(a)}">${esc(a)}</button>`).join('')}</div>
    ${on.length ? `<div class="muted small mt">Bài dồn lực vào ${on.map(esc).join(', ').toLowerCase()} sẽ bị đánh dấu khi tập và được gợi ý đổi. Đau nhói, sưng hoặc kéo dài hơn 1 tuần thì đi khám.</div>` : ''}</div>`;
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
function renderReady() {
  const r = readyDraft, p = readyPlan(r), sl = lastNight(), exs = r.quick ? quickExs(r.exercises) : r.exercises;
  const seg = (k, opts) => `<div class="seg">${opts.map(([l], i) => `<button class="${r[k] === i ? 'on' : ''}" data-act="readySet" data-k="${k}" data-v="${i}">${l}</button>`).join('')}</div>`;
  const msg = [['Bình thường', 'Tập đủ kế hoạch.' + (READY_E[r.energy][1] > 0 && p.pts >= 0 ? ' Hôm nay khỏe: thử lên tạ nếu được gợi ý.' : '')],
    ['Buổi nhẹ', 'Bớt ~25% số hiệp, tạ ~95%.'], ['Buổi rất nhẹ', 'Bớt ~40% số hiệp, tạ ~90%. Tập cho có, đừng cố.']][p.level];
  openSheet(`<div class="sheet-h"><h3>Trước khi tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="rd-q"><span>Đêm qua ngủ</span>${sl ? `<b>${fmtHM(sleepMin(sl))}</b>` : `<div class="seg">${[['Dưới 6 tiếng', 5], ['Khoảng 6–7', 6.5], ['Đủ 7+', 8]].map(([l, v]) => `<button class="${r.sleepAns === v ? 'on' : ''}" data-act="readySleep" data-v="${v}">${l}</button>`).join('')}</div>`}</div>
    <div class="rd-q"><span>Năng lượng</span>${seg('energy', READY_E)}</div>
    <div class="rd-q"><span>Đau mỏi cơ</span>${seg('sore', READY_S)}</div>
    <button class="rd-quick${r.quick ? ' on' : ''}" data-act="readyQuick">${ic('clock')}<span class="grow"><b>Chỉ có khoảng 30 phút</b><small>Giữ 3 bài đầu (bài chính), tối đa 3 hiệp, nghỉ 75 giây</small></span><i>${r.quick ? ic('check') : ''}</i></button>
    <div class="rd-res lv${p.level}"><b>${msg[0]}</b><span>${msg[1]}</span><small>${exs.length} bài · ~${estMinutes(exs.map(e => ({ ...e, sets: Math.max(1, Math.round(e.sets * p.setsF)) })))} phút</small></div>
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
const setCol = (m, n) => { const [lo, hi] = SET_TARGET[m]; return n <= 0 ? null : n > hi ? '#ef4444' : n >= lo ? '#22c55e' : n >= lo / 2 ? '#eab308' : '#f97316'; };
let setsWeek = null;
function weekSetsCard() {
  const ws = setsWeek ?? weekStart(), cur = weekSets(ws), prev = weekSets(ws - 7 * 864e5), isNow = ws === weekStart();
  const first = S.workouts.length ? weekStart(Math.min(...S.workouts.map(w => w.startedAt))) : ws;
  const lbl = t => new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
  const ms = Object.keys(SET_TARGET).sort((a, b) => MAJOR.includes(b) - MAJOR.includes(a));
  const row = m => { const n = cur[m].n, [lo, hi] = SET_TARGET[m], c = setCol(m, n) || '#5f6470', d = n - prev[m].n;
    return `<button class="sets-row" data-act="setsMuscle" data-m="${m}" data-w="${ws}"><span class="sr-n">${MUSCLES[m]}</span>
      <span class="bar thin grow"><i style="width:${Math.min(100, n / lo * 100)}%;background:${c}"></i></span>
      <b style="color:${c}">${fmtNum(n)}</b><span class="muted small sr-t">/ ${lo}–${hi}</span>${isNow ? `<span class="sr-d">${prev[m].n ? fmtNum(prev[m].n) : '–'}</span>` : `<span class="sr-d ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d ? (d > 0 ? '+' : '') + fmtNum(d) : ''}</span>`}</button>`; };
  const short = ms.filter(m => cur[m].n < SET_TARGET[m][0]);
  let gap = '';
  if (isNow && S.workouts.length) {
    const st = schedState(), left = st ? Object.values(st.plan) : [];
    const majorShort = short.filter(m => MAJOR.includes(m));
    if (majorShort.length) gap = majorShort.slice(0, 3).map(m => {
      const need = SET_TARGET[m][0] - cur[m].n, r = left.find(r => r.exercises.some(e => getEx(e.name)?.p.includes(m)));
      return `${MUSCLES[m]} thiếu ${fmtNum(need)} set${r ? ` → thêm vào buổi ${esc(r.name)}` : ''}`;
    }).join('<br>');
  }
  return `<div class="section-h"><h2>Số set mỗi tuần ${tip('sets')}</h2></div>
    <div class="card">
      <div class="cal-h"><button class="icon" data-act="setsNav" data-v="-1" ${ws > first ? '' : 'disabled'} aria-label="Tuần trước">${ic('back')}</button>
        <div style="text-align:center"><b>${isNow ? 'Tuần này' : 'Tuần ' + lbl(ws)}</b><div class="muted small">${lbl(ws)} – ${lbl(ws + 6 * 864e5)}</div></div>
        <button class="icon" data-act="setsNav" data-v="1" ${isNow ? 'disabled' : ''} aria-label="Tuần sau">${ic('chev')}</button></div>
      <div class="sets-fig">${bodySvg(m => setCol(m, cur[m].n), {})}</div>
      <div class="legend"><span><i style="background:#f97316"></i>&lt;50%</span><span><i style="background:#eab308"></i>Chưa đủ</span><span><i style="background:#22c55e"></i>Đủ</span><span><i style="background:#ef4444"></i>Quá nhiều</span></div>
      <div class="muted small" style="text-align:center;margin:6px 0 4px">Đủ ${ms.length - short.length}/${ms.length} nhóm cơ</div>
      ${ms.map(row).join('')}
      ${gap ? `<div class="coach" style="margin:12px 0 0">${ic('bulb')}<div class="grow"><div class="coach-k">Còn thiếu tuần này</div>${gap}</div></div>` : ''}
    </div>`;
}
function openSetsMuscle(m, ws) {
  const x = weekSets(+ws)[m], [lo, hi] = SET_TARGET[m], list = Object.entries(x.from).sort((a, b) => b[1] - a[1]);
  openSheet(`<div class="sheet-h"><h3>${MUSCLES[m]}: ${fmtNum(x.n)} set</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small" style="margin-bottom:8px">Khuyến nghị ${lo}–${hi} set/tuần để tăng cơ. Dưới ${lo}: cơ phát triển chậm. Trên ${hi}: dễ quá tải, hồi phục không kịp.</div>
    ${list.length ? list.map(([n, k]) => `<div class="food" style="align-items:center"><span class="grow">${exTag(n)}</span><b>${fmtNum(k)} set</b></div>`).join('') : '<div class="empty">Tuần này chưa có bài nào cho nhóm cơ này.</div>'}`);
}

// Next-weight hint: every set of the last session reached the top of the rep range -> add one step.
function weightHint(name, reps) {
  const r = parseReps(reps), last = lastSets(name);
  if (!r || !last || isCardio(name)) return null;
  const top = Math.max(...last.map(s => s.w));
  if (!top) return null;
  const rated = last.filter(s => s.rir != null), step = weightStep(name);
  if (last.every(s => s.r >= r[1]) || (rated.length === last.length && rated.every(s => s.rir >= 3) && last.every(s => s.r >= r[0]))) return { w: top + step, up: true };
  if (rated.filter(s => s.rir === 0).length >= 2 && last.some(s => s.r < r[0])) return { w: Math.max(0, Math.round(top * .95 / 2.5) * 2.5), up: false, down: true };
  return { w: top, up: false };
}
function weeklySets(until) {
  const sets = {};
  for (const w of S.workouts) if (w.startedAt > until - 7 * 864e5 && w.startedAt <= until)
    for (const e of w.exercises) { const n = workSets(e.sets).length; if (n) (getEx(e.name)?.p || []).forEach(m => sets[m] = (sets[m] || 0) + n); }
  return sets;
}
function reviewWorkout(w) {
  const items = [], plan = w.plan || [];
  let planned = 0, done = 0, hit = 0, withTarget = 0, cmp = 0, better = 0;
  for (const p of plan) {
    planned += p.sets;
    const e = w.exercises.find(x => x.name === p.name);
    if (!e) { items.push(['warn', `Bỏ bài ${p.name}`]); continue; }
    const wn = workSets(e.sets).length;
    done += Math.min(p.sets, wn);
    if (wn < p.sets && !isCardio(p.name)) items.push(['warn', `${p.name}: ${wn}/${p.sets} set`]);
  }
  for (const e of w.exercises) {
    const ws = workSets(e.sets);
    if (isCardio(e.name)) { items.push(['ok', `${e.name}: ${e.sets.reduce((a, s) => a + s.r, 0)} phút cardio`]); continue; }
    if (isTimed(e.name)) { items.push(['ok', `${e.name}: giữ tổng ${ws.reduce((a, s) => a + s.r, 0)} giây`]); continue; }
    if (!ws.length) continue;
    const pl = plan.find(p => p.name === e.name), r = parseReps(pl?.reps), top = Math.max(...ws.map(s => s.w));
    if (r) {
      withTarget++;
      const allTop = ws.length >= (pl?.sets || 0) && ws.every(s => s.r >= r[1]), under = ws.filter(s => s.r < r[0]).length;
      if (allTop && top > 0) { hit++; items.push(['up', `${e.name}: đạt ${r[1]} rep mọi set → buổi sau lên ${fmtNum(top + weightStep(e.name))} kg`]); }
      else if (under) items.push(['warn', `${e.name}: ${under} set dưới ${r[0]} rep → giữ ${fmtNum(top)} kg hoặc giảm nhẹ`]);
      else { hit += .6; items.push(['ok', `${e.name}: trong khoảng ${r[0]}–${r[1]} rep, giữ ${fmtNum(top)} kg và cố thêm rep`]); }
    }
    const prev = prevSession(e.name, w.startedAt);
    if (prev) {
      const pws = workSets(prev.sets);
      if (pws.length) {
        cmp++;
        const b = Math.max(...ws.map(s => e1rm(s.w, s.r))), pb = Math.max(...pws.map(s => e1rm(s.w, s.r)));
        if (b > pb * 1.01) { better++; if (!r) items.push(['up', `${e.name}: mạnh hơn lần trước (1RM ~${fmtNum(Math.round(pb))} → ${fmtNum(Math.round(b))} kg)`]); }
        else if (b >= pb * .97) better += .7;
        else items.push(['warn', `${e.name}: yếu hơn lần trước (1RM ~${fmtNum(Math.round(pb))} → ${fmtNum(Math.round(b))} kg). Ngủ đủ, ăn đủ chưa?`]);
      }
    }
  }
  w.exercises.filter(e => e.skipped).forEach(e => items.push(['warn', `${e.name}: bỏ qua set bù được yêu cầu`]));
  (w.prs || []).forEach(n => items.unshift(['pr', `PR mới: ${n}`]));
  // Weekly volume per muscle — only once there is more than a week of history.
  if (S.workouts.some(x => x.startedAt < w.startedAt - 6 * 864e5)) {
    const ws = weeklySets(w.startedAt), mine = [...new Set(w.exercises.flatMap(e => getEx(e.name)?.p || []))];
    for (const m of mine) {
      if (ws[m] < 10) items.push(['info', `${MUSCLES[m]}: ${ws[m]} set/7 ngày — nên 10–20 set để tăng cơ`]);
      else if (ws[m] > 22) items.push(['info', `${MUSCLES[m]}: ${ws[m]} set/7 ngày — hơi nhiều, chú ý phục hồi`]);
    }
  }
  const completion = planned ? done / planned : 1, hitR = withTarget ? hit / withTarget : 1, prog = cmp ? better / cmp : 1;
  const score = Math.round(100 * (.45 * completion + .3 * hitR + .25 * prog));
  const grade = score >= 85 ? 'Xuất sắc' : score >= 70 ? 'Tốt' : score >= 50 ? 'Ổn' : 'Cần cố gắng';
  return { score, grade, items, completion };
}
const REV_IC = { pr: ['trophy', 'var(--warn)'], up: ['up', 'var(--accent)'], ok: ['check', 'var(--ok)'], warn: ['info', 'var(--danger)'], info: ['pulse', 'var(--muted)'] };
function openReview(id, offerRoutine) {
  const w = S.workouts.find(x => x.id === id); if (!w) return;
  const r = reviewWorkout(w), a = w.ai;
  openSheet(`<div class="sheet-h"><h3>Đánh giá buổi tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="score"><div class="ring" style="--p:${r.score}"><b>${r.score}</b></div>
      <div><div class="title">${r.grade}</div><div class="muted small">${esc(w.name)} · ${fmtDur(w.endedAt - w.startedAt)}${w.plan?.length ? ` · xong ${Math.round(r.completion * 100)}% kế hoạch` : ''}</div></div></div>
    <button class="btn big" style="width:100%;margin:4px 0 10px" data-act="stretch" data-id="${w.id}">${ic('pulse')} Giãn cơ 5 phút cho buổi này</button>
    <div class="rev">${r.items.map(([k, t]) => `<div class="rev-i"><span style="color:${REV_IC[k][1]}">${ic(REV_IC[k][0])}</span><span>${esc(t)}</span></div>`).join('') || '<div class="muted small">Chưa đủ dữ liệu để so sánh. Tập thêm vài buổi nhé.</div>'}</div>
    <div id="aiBox">${a ? aiReviewHtml(a) + `<button class="text-btn" data-act="aiReview" data-id="${w.id}">${ic('refresh')} Nhận xét lại</button>` : `<button class="btn big mt" data-act="aiReview" data-id="${w.id}">${ic('bolt')} AI nhận xét chi tiết</button>
      <div class="muted small" style="margin-top:6px;text-align:center">${!hasKey() ? 'Cần nhập API key trong Cài đặt' : aiProv() === 'gemini' ? 'Cần mạng · dùng Gemini' : 'Cần mạng · khoảng 750đ/lần'}</div>`}</div>
    <div class="row gap mt backup-row"><div class="grow muted small">${S.lastBackup ? 'Sao lưu lần cuối: ' + (daysAgo(S.lastBackup) ? daysAgo(S.lastBackup) + ' ngày trước' : 'hôm nay') : 'Chưa sao lưu lần nào'}</div>
      <button class="btn" data-act="exportData">${ic('download')} Sao lưu</button></div>
    ${offerRoutine ? `<button class="btn big mt" data-act="saveOffer">${ic('edit')} Lưu buổi này thành routine</button>` : ''}`,
    () => { routineOffer = null; });
}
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
  const w = S.workouts.find(x => x.id === id);
  const sess = x => ({ date: new Date(x.startedAt).toISOString().slice(0, 10), name: x.name, minutes: Math.round((x.endedAt - x.startedAt) / 6e4),
    exercises: x.exercises.map(e => ({ name: e.name, sets: e.sets.map(s => isCardio(e.name) ? `${s.r} phút${s.w ? ' ' + s.w + ' km' : ''}` : `${s.w}kg×${s.r}`), ...(e.skipped ? { skippedRequiredExtraSet: true } : {}) })) });
  const history = S.workouts.filter(x => x.startedAt < w.startedAt && x.startedAt > w.startedAt - 28 * 864e5).slice(0, 20).map(sess);
  const p = S.profile, data = {
    today: sess(w), plan: w.plan || null, ruleReview: reviewWorkout(w).items.map(i => i[1]),
    setsLast7DaysByMuscle: Object.fromEntries(Object.entries(weeklySets(w.startedAt)).map(([m, n]) => [MUSCLES[m], n])),
    athlete: p ? { sex: p.sex, age: p.age, heightCm: p.height, weightKg: p.weight, goal: GOALS[p.goal][0] } : null,
    weekday: new Date(w.startedAt).toLocaleDateString('vi-VN', { weekday: 'long' }),
    scheduleOrder: schedSeq().map(r => r.name),
    thisSession: routineOfW(w)?.name || 'buổi tự chọn ngoài lịch',
    previousScheduledSession: S.workouts.find(x => x.startedAt < w.startedAt && routineOfW(x))?.name || null,
    plannedMinutes: w.plan?.length ? estMinutes(w.plan) : null,
    weeklySchedule: S.routines.filter(r => r.day).map(r => r.name), history4Weeks: history,
    painAreas: painNow(),
    readiness: w.ready || null, quickSession: !!w.quick,
    sleepBeforeSession: (e => e ? { hours: Math.round(sleepMin(e) / 6) / 10, bed: e.bed, wake: e.wake } : 'không ghi')(S.sleep?.[dayKey(w.startedAt)]),
  };
  return askAI({
    system: 'Bạn là huấn luyện viên thể hình cực kỳ khó tính, nói tiếng Việt, phũ và thẳng như một HLV quân đội. Nhiệm vụ: soi lỗi buổi tập để người tập tiến bộ, KHÔNG phải để họ vui. ' +
      'Dữ liệu JSON gồm: buổi hôm nay, kế hoạch (số set, rep mục tiêu), số phút dự kiến (plannedMinutes), thứ tự lịch tuần (scheduleOrder), buổi theo lịch trước đó (previousScheduledSession), lịch sử 4 tuần, số set mỗi nhóm cơ trong 7 ngày, nhận xét tự động (ruleReview), giấc ngủ đêm trước buổi tập (sleepBeforeSession) và hồ sơ người tập. ' +
      'Nếu ngủ dưới 6 tiếng: tụt sức có thể do ngủ thiếu, nói thẳng việc ngủ ít là lỗi, buổi sau giữ tạ chứ không ép tăng. ' +
      'Luật bắt buộc: ' +
      '1) Cấm khen xã giao và cấm câu đệm an ủi ("không sao", "bạn đã cố gắng", "cứ từ từ", "tốt lắm", "tuyệt vời"). Không mở đầu bằng lời khen. ' +
      '2) Chỉ khen khi có số liệu chứng minh tiến bộ thật (ví dụ tăng tạ mà vẫn đủ rep), tối đa 2 ý. Không có thì good = []. ' +
      '3) Soi và gọi thẳng tên mọi lỗi có trong dữ liệu: bỏ bài, thiếu set, rep dưới mục tiêu, tạ đứng yên 3 buổi trở lên, tạ hoặc 1RM giảm, buổi tập ngắn/dài lệch nhiều so với plannedMinutes, nhảy cóc thứ tự lịch tuần (bỏ qua cả buổi). Lưu ý: người tập được phép lùi lịch khi bận, tập bù đúng thứ tự vào ngày khác hoặc ngày nghỉ là HỢP LỆ, không bắt lỗi điểm này; nhóm cơ dưới 10 set/tuần. Mỗi lỗi kèm con số và cách sửa cụ thể. ' +
      '4) verdict: "Đạt" chỉ khi làm đủ kế hoạch và đạt rep mục tiêu; "Không đạt" khi bỏ bài, thiếu nhiều set, hoặc tụt sức rõ; còn lại "Tạm". Chấm khắt khe, nghi ngờ thì hạ bậc. verdictReason: 1 câu, có số liệu. ' +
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
  const short = r ? plan * r[0] - sets.reduce((a, s) => a + s.r, 0) : 0, drop = !S.active.wF && pe1 > 0 && e1 > 0 && e1 < pe1 * .97;
  let score = 100 - 15 * under.length - 15 * Math.max(0, plan - sets.length) - (drop ? 15 : 0), fail = false;
  if (sets.length < plan) { fail = true; issues.push(`Thiếu ${plan - sets.length} set so với kế hoạch`); }
  if (short > 0) { fail = true; issues.push(`${under.length} set dưới ${r[0]} rep, thiếu ${short} rep so với mức tối thiểu (${plan} × ${r[0]})`); }
  else if (under.length) issues.push(`${under.length} set dưới ${r[0]} rep, nhưng tổng rep đã bù đủ`);
  if (drop) { if (!ex.extraAsked) fail = true; issues.push(`Yếu hơn buổi trước: 1RM ~${fmtNum(Math.round(pe1))} → ${fmtNum(Math.round(e1))} kg`); }
  if (allTop && top > 0) good.push(`Đạt ${r[1]} rep mọi set → buổi sau lên ${fmtNum(top + weightStep(ex.name))} kg`);
  else if (r && !under.length) good.push(`Trong khoảng ${r[0]}–${r[1]} rep, buổi sau giữ ${fmtNum(top)} kg và cố thêm rep`);
  if (pe1 > 0 && e1 > pe1 * 1.01) good.push(`Mạnh hơn buổi trước: 1RM ~${fmtNum(Math.round(pe1))} → ${fmtNum(Math.round(e1))} kg`);
  score = Math.max(0, score);
  const step = top >= 20 ? 2.5 : 1;
  const extraW = top > 0 ? Math.max(step, Math.round(top * .9 / step) * step) : 0;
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
      : `<button class="btn primary big mt" data-act="closeSheet">${g.fail ? 'Đã bù 2 set, sang bài tiếp' : 'Sang bài tiếp'}</button>`}`);
}

/* ===== AI builds a weekly routine from the user's goal, free days, equipment and sore spots ===== */
let aiPlanDraft = { days: 4, min: 60, eq: 'gym', focus: 'balance', result: null };
const AI_EQ = { gym: ['Phòng gym đủ máy', null], db: ['Chỉ tạ đơn + ghế', ['db', 'body']], home: ['Không dụng cụ', ['body']] };
const AI_FOCUS = { balance: 'Cân đối', upper: 'Ưu tiên thân trên', lower: 'Ưu tiên chân mông', fat: 'Đốt mỡ (nhiều cardio)' };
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
    <div class="muted small" style="margin-bottom:10px">AI chỉ chọn bài có trong thư viện, theo mục tiêu ${S.profile ? '<b>' + esc(GOALS[S.profile.goal][0].toLowerCase()) + '</b>' : 'của bạn'}${painNow().length ? ` và tránh vùng đang đau (<b>${esc(painNow().join(', ').toLowerCase())}</b>)` : ''}.</div>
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
    ${r.done ? '' : `<button class="btn primary big mt" data-act="aiPlanSave">${ic('check')} Lưu ${(r.routines || []).length} routine vào lịch</button><button class="text-btn" data-act="aiPlanRun">${ic('refresh')} Tạo lại</button>`}`;
}
// Keep only exercises the app knows (exact name, else a case/diacritic-insensitive match), clamp numbers.
function aiPlanClean(r) {
  const pool = aiPlanPool(), byFold = new Map(pool.map(n => [fold(n), n])), days = AI_DAYS[aiPlanDraft.days];
  const routines = (r.routines || []).slice(0, aiPlanDraft.days).map((x, i) => ({
    name: String(x.name || `Buổi ${i + 1}`).slice(0, 40), day: days.includes(x.day) ? x.day : days[i],
    exercises: (x.exercises || []).map(e => ({ ...e, name: pool.includes(e.name) ? e.name : byFold.get(fold(String(e.name || ''))) })).filter(e => e.name)
      .map(e => ({ name: e.name, sets: Math.min(6, Math.max(1, Math.round(e.sets) || 3)), reps: String(e.reps || '8–12').slice(0, 20), rest: Math.min(300, Math.max(30, Math.round(e.rest) || 90)) })),
  })).filter(x => x.exercises.length);
  return { summary: String(r.summary || ''), routines };
}
async function aiPlanRun() {
  if (!hasKey()) { toast('Cần nhập key AI trong Cài đặt trước'); return; }
  const d = aiPlanDraft, p = S.profile, pool = aiPlanPool(), box = () => $('#aiPlanBox');
  if (box()) box().innerHTML = `<div class="empty">${ic('refresh')} AI đang soạn giáo án… <span class="ai-sec" data-t0="${Date.now()}"></span></div>`;
  const recent = [...new Set(S.workouts.slice(0, 10).flatMap(w => w.exercises.map(e => e.name)))];
  const data = { daysPerWeek: d.days, allowedDays: AI_DAYS[d.days], minutesPerSession: d.min, equipment: AI_EQ[d.eq][0], focus: AI_FOCUS[d.focus],
    goal: p ? GOALS[p.goal][0] : 'chưa rõ', sex: p?.sex, age: p?.age, weightKg: p?.weight, painAreas: painNow(), recentlyUsed: recent,
    exerciseList: pool.map(n => `${n} (${GROUPS[getEx(n)?.g] || ''})`) };
  try {
    const r = await askAI({ system: 'Bạn là huấn luyện viên thể hình, viết tiếng Việt. Soạn lịch tập 1 tuần theo JSON đầu vào. ' +
      'Luật: đúng daysPerWeek buổi, day là một số trong allowedDays (1 = Thứ 2 … 7 = Chủ nhật), mỗi số dùng 1 lần; name dạng "Thứ 2 · Đẩy" ngắn gọn; ' +
      'exercises.name PHẢI chép y nguyên một tên trong exerciseList (phần trước dấu ngoặc), không bịa bài; số bài vừa minutesPerSession (khoảng 1 bài / 10 phút, tính cả nghỉ); ' +
      'bài ghép nhiều khớp trước, bài cô lập sau; mỗi nhóm cơ lớn ít nhất 2 lần/tuần nếu đủ buổi; tránh bài dồn lực vào painAreas; ' +
      'reps dạng "6–8" hoặc "10–12" (cardio: "20 phút"); rest tính bằng giây (60–180). summary: 1–2 câu giải thích vì sao chia như vậy, dưới 35 từ.',
      content: [{ text: JSON.stringify(data) }], schema: AI_PLAN_SCHEMA, think: 'LOW', maxTokens: 4000 });
    const c = aiPlanClean(r);
    if (!c.routines.length) throw new Error('AI không trả về bài nào có trong thư viện, thử lại nhé');
    aiPlanDraft.result = c; if (box()) box().innerHTML = aiPlanHtml(c) + aiStamp();
  } catch (e) { if (box()) box().innerHTML = `<div class="muted small" style="color:var(--danger);margin:10px 0">${esc(e.message)}</div><button class="btn big" data-act="aiPlanRun">Thử lại</button>`; }
}
function aiPlanSave() {
  const r = aiPlanDraft.result; if (!r || r.done) return;
  r.routines.forEach(x => S.routines.push({ id: uid(), name: x.name, day: x.day, ai: true, exercises: x.exercises.map(e => ({ name: e.name, sets: e.sets, reps: e.reps, rest: e.rest })) }));
  r.done = true; save(); closeSheet(); render(); toast(`Đã lưu ${r.routines.length} routine, xem ở mục Routine của tôi`);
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
    if (S.cycle && !S.cycle.stopped && Date.now() >= new Date(S.cycle.end + 'T23:59:59').getTime()) return `<button class="next-meal" data-act="cycleOpen">${ic('trophy')}<span class="grow"><b>Đã xong chu kỳ đến ${esc(S.cycle.label || g.label)}</b><small>Bấm để lên chu kỳ mới</small></span>${ic('chev')}</button>`;
    if (!S.routines.length || new Date(g.date + 'T23:59:59') <= Date.now()) return '';
    const n = Math.ceil((new Date(g.date + 'T23:59:59').getTime() - weekStart() + 1) / (7 * 864e5));
    return `<button class="next-meal" data-act="cycleOpen">${ic('calendar')}<span class="grow"><b>Lên chu kỳ tập đến ${esc(g.label)}</b><small>${n} tuần: tăng dần, có tuần giảm tải, tuần cuối về đích</small></span>${ic('chev')}</button>`;
  }
  const ws = cycleWeeks();
  return `<button class="card cyc-card" data-act="cycleOpen"><div class="row gap"><div class="grow"><small class="muted">Chu kỳ đến ${esc(S.cycle.label)} · tuần ${cw.i + 1}/${cw.n}</small>
      <b style="color:${CYCLE_COL[cw.ph]}">${cw.p[0]}</b></div>${ic('chev')}</div>
    <div class="cyc-bar">${ws.map(w => `<i class="${w.i === cw.i ? 'on' : w.i < cw.i ? 'past' : ''}" style="background:${CYCLE_COL[w.ph]}"></i>`).join('')}</div>
    <small class="muted">${esc(cw.p[1])}</small></button>`;
}
function openCycle() {
  const g = goalDeadline(), c = S.cycle && !S.cycle.stopped ? S.cycle : null, cw = cycleNow();
  const prev = c || { start: weekStart(), end: g.date, label: g.label }, ws = cycleWeeks(prev);
  const fmt = t => new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
  openSheet(`<div class="sheet-h"><h3>Chu kỳ đến ${esc(prev.label)}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small" style="margin-bottom:10px">${ws.length} tuần, từ ${fmt(prev.start)} đến ${new Date(prev.end + 'T12:00').toLocaleDateString('vi-VN')}. Khi bắt đầu buổi tập, app tự chỉnh số hiệp và mức tạ theo tuần. Đổi ngày đích ở Thêm → Cơ thể.</div>
    ${ws.map(w => `<div class="cyc-w${cw && w.i === cw.i ? ' on' : ''}"><span class="cyc-dot" style="background:${CYCLE_COL[w.ph]}"></span><div class="grow"><b>Tuần ${w.i + 1} · ${CYCLE_PH[w.ph][0]}</b><small>${fmt(w.from)}–${fmt(w.from + 6 * 864e5)} · còn dư ${CYCLE_PH[w.ph][5]} rep</small></div>${cw && w.i === cw.i ? '<span class="tag-lime">Tuần này</span>' : ''}</div>`).join('')}
    ${c ? `<button class="btn big mt" data-act="cycleStop">Dừng chu kỳ</button>` : `<button class="btn primary big mt" data-act="cycleStart">${ic('check')} Bắt đầu chu kỳ từ tuần này</button>`}`);
}
