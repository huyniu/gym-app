// Training data in and out: workouts taken over from Hevy or Strong, a plan sent to a friend as a link, and the strength score.
// Nothing leaves the phone by itself: a plan is only put into the link the user sends.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

/* ---------- workouts from Hevy and Strong ---------- */
function csvRows(text) { // quoted fields may hold separators and line breaks
  const s = String(text).replace(/^\uFEFF/, ''), head = s.slice(0, s.search(/\r?\n|$/)), sep = (head.match(/;/g) || []).length > (head.match(/,/g) || []).length ? ';' : ',', rows = [[]];
  let f = '', q = false; const end = () => { rows[rows.length - 1].push(f); f = ''; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c !== '"') f += c; else if (s[i + 1] === '"') { f += c; i++; } else q = false; }
    else if (c === '"') q = true; else if (c === sep) end(); else if (c === '\n') { end(); rows.push([]); } else if (c !== '\r') f += c;
  }
  end(); return rows.filter(r => r.some(x => x.trim()));
}
// Names the other apps use that do not follow the pattern "Lift (Tool)"
const IM_NAME = {
  'incline bench press|dumbbell': 'Incline Dumbbell Press', 'incline chest press|machine': 'Incline Machine Chest Press', 'incline bench press|smith machine': 'Smith Machine Incline Press', 'decline bench press|dumbbell': 'Decline Dumbbell Press', 'chest press|machine': 'Machine Chest Press',
  'chest fly|dumbbell': 'Dumbbell Fly', 'chest fly|machine': 'Pec Deck', 'chest fly|': 'Dumbbell Fly', 'butterfly|pec deck': 'Pec Deck', 'butterfly|': 'Pec Deck', 'cable fly crossover|': 'Cable Crossover', 'cable fly crossovers|': 'Cable Crossover', 'chest dip|weighted': 'Chest Dip',
  'lat pulldown|cable': 'Lat Pulldown', 'lat pulldown|machine': 'Lat Pulldown', 'lat pulldown close grip|cable': 'Close-Grip Lat Pulldown', 'straight arm lat pulldown|cable': 'Straight-Arm Pulldown', 'seated cable row v grip|cable': 'Seated Cable Row', 'seated row|cable': 'Seated Cable Row', 'seated row|machine': 'Machine Row', 'iso lateral row|machine': 'Iso-Lateral Row', 'bent over row|barbell': 'Barbell Row', 'bent over row|dumbbell': 'Bent-Over Dumbbell Row', 'bent over one arm row|dumbbell': 'Dumbbell Row', 'pull up|weighted': 'Pull-up', 'chin up|weighted': 'Chin-up',
  'shoulder press|dumbbell': 'Dumbbell Shoulder Press', 'overhead press|dumbbell': 'Dumbbell Shoulder Press', 'seated overhead press|dumbbell': 'Dumbbell Shoulder Press', 'shoulder press|machine plates': 'Machine Shoulder Press', 'seated shoulder press|machine': 'Machine Shoulder Press', 'strict military press|barbell': 'Overhead Press', 'lateral raise|cable': 'Cable Lateral Raise', 'single arm lateral raise|cable': 'Cable Lateral Raise', 'rear delt reverse fly|dumbbell': 'Rear Delt Fly', 'reverse fly|dumbbell': 'Rear Delt Fly', 'rear delt reverse fly|machine': 'Reverse Pec Deck', 'reverse fly|machine': 'Reverse Pec Deck', 'rear delt reverse fly|cable': 'Cable Rear Delt Fly', 'shrug|dumbbell': 'Shrug',
  'bicep curl|barbell': 'Barbell Curl', 'bicep curl|cable': 'Cable Curl', 'bicep curl|machine': 'Machine Bicep Curl', 'ez bar biceps curl|': 'EZ Bar Curl', 'seated incline curl|dumbbell': 'Incline Dumbbell Curl', 'incline curl|dumbbell': 'Incline Dumbbell Curl', 'hammer curl|cable': 'Cable Hammer Curl', 'preacher curl|machine': 'Machine Preacher Curl', 'triceps pushdown|': 'Tricep Pushdown', 'triceps pushdown|cable straight bar': 'Tricep Pushdown', 'triceps rope pushdown|': 'Rope Pushdown', 'skullcrusher|barbell': 'Skull Crusher', 'overhead triceps extension|cable': 'Cable Overhead Tricep Extension', 'triceps extension|dumbbell': 'Overhead Tricep Extension', 'triceps extension|cable': 'Cable Overhead Tricep Extension', 'triceps extension|machine': 'Machine Tricep Extension', 'bench press close grip|barbell': 'Close-Grip Bench Press',
  'squat|smith machine': 'Smith Machine Squat', 'squat|bodyweight': 'Bodyweight Squat', 'hack squat|machine': 'Hack Squat', 'leg press horizontal|machine': 'Leg Press', 'lying leg curl|machine': 'Leg Curl', 'seated leg curl|machine': 'Seated Leg Curl', 'romanian deadlift|dumbbell': 'Romanian Deadlift', 'deadlift|trap bar': 'Trap Bar Deadlift', 'deadlift high pull|barbell': '', 'bulgarian split squat|dumbbell': 'Bulgarian Split Squat', 'bulgarian split squat|': 'Bulgarian Split Squat', 'lunge|dumbbell': 'Lunge', 'walking lunge|dumbbell': 'Walking Lunge', 'hip thrust|machine': 'Hip Thrust', 'standing calf raise|': 'Calf Raise', 'standing calf raise|machine': 'Calf Raise', 'standing calf raise|dumbbell': 'Calf Raise', 'calf press|machine': 'Leg Press Calf Raise', 'hip adduction|machine': 'Hip Adduction', 'hip abduction|machine': 'Hip Abduction', 'back extension|hyperextension': 'Back Extension',
  'treadmill|': 'Treadmill Run', 'running|treadmill': 'Treadmill Run', 'walking|': 'Treadmill Walk', 'cycling|indoor': 'Stationary Bike', 'elliptical trainer|': 'Elliptical', 'stair machine|': 'Stair Climber', 'ab wheel|': 'Ab Wheel', 'crunch|machine': 'Ab Crunch Machine',
};
const imKey = s => fold(String(s)).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(w => w.length > 3 && /[^s]s$/.test(w) && w !== 'triceps' && w !== 'biceps' ? w.slice(0, -1) : w).join(' ').replace(/\btriceps\b/g, 'tricep').replace(/\bbiceps\b/g, 'bicep');
let imMap = null;
function imName(raw) { // the exercise here for a name in the file; a lift done with another tool is never put together with ours
  const m = String(raw).trim().match(/^(.*?)\s*(?:\(([^()]*)\))?$/), base = imKey(m[1]), eq = imKey(m[2] || '').replace(/^plate loaded$/, 'machine');
  if (!imMap) { imMap = { ex: new Map(), al: new Map() }; for (const n of DEFAULT_EX) imMap.ex.set(imKey(n), n); for (const [k, v] of Object.entries(IM_NAME)) { const [a, b] = k.split('|'); imMap.al.set(imKey(a) + '|' + imKey(b), v); } }
  const own = allExercises().find(n => fold(n) === fold(String(raw).trim())); if (own) return own;
  const al = imMap.al.get(base + '|' + eq); if (al) return al;
  const at = k => imMap.ex.get(k), load = { barbell: 'bb', dumbbell: 'db', cable: 'cable', machine: 'machine', bodyweight: 'body', weighted: 'body', assisted: 'x' }[eq];
  const named = eq && at(eq + ' ' + base), same = at(base); if (named) return named;
  return same && (!eq || EX_LOAD[same] === load || EX_LOAD[same] === 'mix' && load !== 'x' || isCardio(same)) ? same : String(raw).trim().slice(0, 60);
}
const IM_MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function imTime(s) { // "28 Mar 2025, 17:29" (Hevy) or "2025-03-28 17:29:00" (Strong); Safari reads neither by itself
  let m = String(s).match(/^(\d{4})-(\d\d?)-(\d\d?)[ T](\d\d?):(\d\d)/); if (m) return new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime();
  m = String(s).match(/^(\d\d?) (\w{3})\w*\.? (\d{4}),? (\d\d?):(\d\d)/); const i = m ? IM_MON.indexOf(m[2].toLowerCase()) : -1; return i < 0 ? NaN : new Date(+m[3], i, +m[1], +m[4], +m[5]).getTime();
}
function imRead(text) { // → { app, unit: 'kg' | 'lb' | '' when the file does not say, list } or null
  const rows = csvRows(text), H = (rows[0] || []).map(h => h.trim().toLowerCase()), at = (...n) => { for (const x of n) { const i = H.indexOf(x); if (i >= 0) return i; } return -1; };
  const hevy = at('exercise_title') >= 0 && at('start_time') >= 0, strong = at('exercise name') >= 0 && at('date') >= 0; if (!hevy && !strong) return null;
  const c = hevy ? { t: at('start_time'), e: at('end_time'), n: at('title'), x: at('exercise_title'), ty: at('set_type'), w: at('weight_kg', 'weight_lbs', 'weight_lb'), r: at('reps'), d: at('distance_km', 'distance_miles'), s: at('duration_seconds') }
    : { t: at('date'), e: at('duration', 'duration (sec)', 'workout duration'), n: at('workout name'), x: at('exercise name'), ty: at('set order'), w: at('weight', 'weight (kg)', 'weight (lbs)', 'weight (lb)'), r: at('reps'), d: at('distance', 'distance (km)', 'distance (meters)', 'distance (miles)'), s: at('seconds'), u: at('weight unit'), du: at('distance unit') };
  const uw = c.u >= 0 ? (rows[1]?.[c.u] || '') : H[c.w] || '', unit = /lb/i.test(uw) ? 'lb' : /kg/i.test(uw) ? 'kg' : '', ud = c.du >= 0 ? rows[1]?.[c.du] || '' : H[c.d] || '', far = /mi(le)?s?\b|miles/i.test(ud) ? 1.609344 : /meters|^m$/i.test(ud) ? .001 : 1;
  const W = new Map(), names = new Map(), taken = new Map(), nameOf = raw => { // the barbell and the dumbbell version of one lift in the same file stay two exercises
    if (!names.has(raw)) { let n = imName(raw); if (EX_LOAD[n] === 'mix' && (taken.get(n) || raw) !== raw) n = raw.slice(0, 60); taken.set(n, raw); names.set(raw, n); } return names.get(raw);
  };
  for (const r of rows.slice(1)) {
    const g = i => i >= 0 ? (r[i] || '').trim() : '', t = imTime(g(c.t)), raw = g(c.x), ty = g(c.ty).toLowerCase(); if (!Number.isFinite(t) || !raw || /rest timer|note/.test(ty)) continue;
    let w = W.get(t + g(c.n)); if (!w) { const e = g(c.e), z = hevy ? imTime(e) : t + (/^\d+$/.test(e) ? +e * 1e3 : ((+(e.match(/(\d+)\s*h/) || [])[1] || 0) * 60 + (+(e.match(/(\d+)\s*m/) || [])[1] || 0)) * 6e4); W.set(t + g(c.n), w = { t, end: z > t && z - t < 864e5 ? z : t, name: g(c.n).slice(0, 60) || 'Buổi tập', ex: [] }); }
    const name = nameOf(raw), km = num(g(c.d)) * far, sec = num(g(c.s)), reps = Math.round(num(g(c.r)));
    const s = isCardio(name) ? { w: Math.round(km * 100) / 100, r: Math.round(sec / 6) / 10 } : isTimed(name) ? { w: num(g(c.w)), r: Math.round(sec) || reps } : { w: num(g(c.w)), r: reps }; if (!(s.r > 0) || !(s.w >= 0)) continue;
    const k = /^w/.test(ty) ? 'w' : /^d/.test(ty) ? 'd' : /^f/.test(ty) ? 'f' : ''; if (k) s.type = k;
    let x = w.ex.find(y => y.name === name); if (!x) w.ex.push(x = { name, sets: [] }); x.sets.push(s);
  }
  return { app: hevy ? 'Hevy' : 'Strong', unit, list: [...W.values()].filter(w => w.ex.length).sort((a, b) => b.t - a.t) };
}
let imGot = null;
function openImport(err = '') {
  imGot = null; openSheet(`<div class="sheet-h"><h3>Lấy từ Hevy, Strong</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <p class="rk-tip">Trong app cũ, vào Settings, chọn Export data (Hevy) hoặc Export Strong Data để có file CSV, rồi chọn file đó ở đây.</p>${err ? `<p class="hl-bad">${err}</p>` : ''}
    <button class="btn primary big" data-act="imPick">Chọn file CSV</button>`);
}
const imNew = () => imGot.list.filter(w => !S.workouts.some(x => Math.abs(x.startedAt - w.t) < 6e4));
function imShow() {
  const l = imNew(), old = imGot.list.length - l.length, own = [...new Set(l.flatMap(w => w.ex.map(e => e.name)))].filter(n => !allExercises().includes(n));
  openSheet(`<div class="sheet-h"><h3>Từ ${imGot.app}</h3><button class="link" data-act="closeSheet">Hủy</button></div>
    ${l.length ? `<div class="wr-top"><div><b>${fmtNum(l.length)}</b><small>Buổi tập</small></div><div><b>${fmtNum(l.reduce((a, w) => a + w.ex.reduce((b, e) => b + e.sets.length, 0), 0))}</b><small>Hiệp</small></div><div><b>${new Date(l[l.length - 1].t).toLocaleDateString('vi-VN', { month: 'numeric', year: 'numeric' })}</b><small>Từ tháng</small></div></div>
    ${imGot.unit ? '' : `<p class="rk-tip">File không ghi đơn vị. Trong app cũ bạn dùng:</p><div class="seg">${['kg', 'lb'].map(u => `<button class="${(imGot.pick || 'kg') === u ? 'on' : ''}" data-act="imUnit" data-v="${u}">${u}</button>`).join('')}</div>`}
    ${old ? `<p class="rk-tip">${old} buổi đã có sẵn, bỏ qua.</p>` : ''}${own.length ? `<p class="rk-tip">${own.length} bài chưa có trong thư viện, sẽ được thêm: ${esc(own.slice(0, 4).join(', '))}${own.length > 4 ? '…' : ''}</p>` : ''}
    <button class="btn primary big" data-act="imSave">Thêm ${fmtNum(l.length)} buổi</button>` : '<div class="empty">Các buổi trong file đều đã có rồi.</div>'}`);
}
function imSave() {
  const l = imNew(), lb = (imGot.unit || imGot.pick || 'kg') === 'lb'; if (!l.length) return; snapTake('Trước khi lấy từ ' + imGot.app);
  const add = l.map((w, i) => ({ id: uid() + i, name: w.name, startedAt: w.t, endedAt: w.end, prs: [], exercises: w.ex.map(e => ({ name: e.name, sets: e.sets.map(s => ({ ...s, w: lb && !isCardio(e.name) ? Math.round(s.w * LB * 1000) / 1000 : s.w })) })) }));
  const own = [...new Set(add.flatMap(w => w.exercises.map(e => e.name)))].filter(n => !allExercises().includes(n)), ids = new Set(add.map(w => w.id));
  S.workouts = [...S.workouts, ...add].sort((a, b) => b.startedAt - a.startedAt); S.customEx = [...S.customEx, ...own]; recomputePRs(); save(); closeSheet(); render(); imGot = null;
  toast(`Đã thêm ${fmtNum(add.length)} buổi`, 8000, () => { S.workouts = S.workouts.filter(w => !ids.has(w.id)); S.customEx = S.customEx.filter(n => !own.includes(n)); recomputePRs(); save(); render(); });
}
function imPick() {
  const f = document.createElement('input'); f.type = 'file'; f.accept = '.csv,text/csv';
  f.onchange = async () => { const x = f.files[0]; if (!x) return; if (x.size > 3e7) return openImport('File quá lớn.'); const r = imRead(await x.text()); if (!r?.list.length) return openImport('File này không phải của Hevy hay Strong.'); imGot = r; imShow(); };
  f.click();
}

/* ---------- a plan for a friend ---------- */
const shCode = list => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(list.map(r => [r.name, r.day || 0, r.exercises.map(e => [e.name, e.sets, e.reps || '', e.rest || 0])]))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const shLink = list => `${location.origin}${location.pathname}#lich=${shCode(list)}`;
function shRead(text) { // the plan in a link or a bare code, or null; it comes from someone else, so every value is checked
  try {
    const m = String(text).match(/#lich=([\w-]+)/) || String(text).trim().match(/^([\w-]{20,})$/); if (!m || m[1].length > 4e4) return null;
    const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))), str = (x, n) => typeof x === 'string' ? x.trim().slice(0, n) : '', int = (x, lo, hi, d) => Number.isFinite(+x) ? Math.max(lo, Math.min(hi, Math.round(+x))) : d;
    const l = (Array.isArray(a) ? a : []).slice(0, 14).map(r => ({ name: str(r?.[0], 60) || 'Buổi tập', day: int(r?.[1], 0, 7, 0), exercises: (Array.isArray(r?.[2]) ? r[2] : []).slice(0, 25).map(e => ({ name: str(e?.[0], 60), sets: int(e?.[1], 1, 12, 3), reps: str(e?.[2], 30), rest: int(e?.[3], 0, 600, 0) })).filter(e => e.name) })).filter(r => r.exercises.length);
    return l.length ? l : null;
  } catch (e) { return null; }
}
async function shSend(list) {
  const url = shLink(list), text = list.length > 1 ? `Lịch tập ${list.length} buổi của mình` : `Buổi tập: ${list[0].name}`;
  if (navigator.share) { try { await navigator.share({ title: 'Gym Log', text, url }); } catch (e) { /* cancelled */ } return; }
  try { await navigator.clipboard.writeText(url); toast('Đã chép đường dẫn, dán gửi cho bạn'); } catch (e) { toast('Máy này không chép được'); }
}
let shGot = null;
function openGet(err = '') { openSheet(`<div class="sheet-h"><h3>Nhận lịch được gửi</h3><button class="link" data-act="closeSheet">Đóng</button></div><p class="rk-tip">Dán đường dẫn lịch tập người khác gửi cho bạn.</p><textarea id="shT" rows="3" aria-label="Đường dẫn lịch tập" autocomplete="off"></textarea>${err ? `<p class="hl-bad">${err}</p>` : ''}<button class="btn primary big mt" data-act="shLook">Xem lịch</button>`); }
function shShow(l) {
  shGot = l; openSheet(`<div class="sheet-h"><h3>${l.length > 1 ? `Lịch ${l.length} buổi` : 'Buổi tập được gửi'}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${l.map(r => `<h2 class="lf-h">${esc(plainName(r.name))}<span>${r.exercises.length} bài</span></h2>${grp(r.exercises.map(e => `<div class="rk-b"><span class="grow">${esc(exTitle(e.name))}<small>${e.sets} hiệp${e.reps ? ` × ${esc(e.reps)}` : ''}</small></span></div>`).join(''))}`).join('')}
    <button class="btn primary big mt" data-act="shAdd">Thêm vào lịch của tôi</button>`);
}
function shAdd() {
  if (!shGot) return; const busy = schedSeq().length > 0, add = shGot.map(r => ({ id: uid(), name: r.name, ...(r.day && !busy ? { day: r.day } : {}), exercises: r.exercises.map(e => ({ name: e.name, sets: e.sets, ...(e.reps ? { reps: e.reps } : {}), ...(e.rest ? { rest: e.rest } : {}) })) })), ids = new Set(add.map(r => r.id));
  const own = [...new Set(add.flatMap(r => r.exercises.map(e => e.name)))].filter(n => !allExercises().includes(n)); shGot = null;
  S.routines.push(...add); S.customEx = [...S.customEx, ...own]; save(); closeSheet(); tab = 'workout'; render();
  toast(`Đã thêm ${add.length} buổi${busy ? ', chưa xếp ngày' : ''}`, 6000, () => { S.routines = S.routines.filter(r => !ids.has(r.id)); S.customEx = S.customEx.filter(n => !own.includes(n)); save(); render(); });
}
const shOpen = () => { if (!location.hash.startsWith('#lich=')) return; const l = shRead(location.hash); history.replaceState(null, '', location.pathname + location.search); if (l) shShow(l); else toast('Đường dẫn lịch tập bị thiếu hoặc hỏng'); };
addEventListener('load', () => setTimeout(shOpen, 300)); addEventListener('hashchange', shOpen);

/* ---------- strength score: DOTS, the formula powerlifting meets use to compare people of different weight ---------- */
const DOTS = { m: [-307.75076, 24.0900756, -.1918759221, .0007391293, -.000001093], f: [-57.96288, 13.6175032, -.1126655495, .0005158568, -.0000010706] };
const dotsOf = (total, bw, sex) => { const b = Math.max(40, Math.min(sex === 'f' ? 150 : 210, bw)); return total * 500 / DOTS[sex === 'f' ? 'f' : 'm'].reduce((a, c, i) => a + c * b ** i, 0); };
const DOTS_EX = [['Squat', ['Squat']], ['Bench Press', ['Bench Press']], ['Deadlift', ['Deadlift', 'Sumo Deadlift']]];
function bigLifts(to = Date.now()) { // the best estimated one-rep max of the half year before `to`; sets over 10 reps say little about it
  return DOTS_EX.map(([n, l]) => { let b = null; for (const w of S.workouts) if (w.startedAt <= to && w.startedAt > to - 182 * 864e5) for (const e of w.exercises) if (l.includes(e.name)) for (const s of workSets(e.sets)) if (s.r <= 10) { const v = e1rm(num(s.w), s.r); if (v > (b?.v || 0)) b = { v, w: num(s.w), r: s.r, t: w.startedAt }; } return { n, b }; });
}
function strengthNow(to) {
  const L = bigLifts(to), ws = bodyLog().filter(b => b.w && b.t <= (to || Date.now())), bw = ws.length ? ws[ws.length - 1].w : num(S.profile?.weight) || 0, all = L.every(x => x.b), total = L.reduce((a, x) => a + (x.b?.v || 0), 0);
  return { L, bw, total, dots: all && bw ? Math.round(dotsOf(total, bw, S.profile?.sex === 'f' || S.profile?.sex === 'female' ? 'f' : 'm')) : null };
}
function openStrength() {
  const a = strengthNow(), b = strengthNow(Date.now() - 91 * 864e5), d = a.dots != null && b.dots != null ? a.dots - b.dots : null, miss = a.L.filter(x => !x.b).map(x => exTitle(x.n));
  openSheet(`<div class="sheet-h"><h3>Điểm sức mạnh</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${a.dots != null ? `<div class="wr-top"><div><b>${a.dots}</b><small>Điểm DOTS</small></div><div><b>${fmtNum(Math.round(a.total))}</b><small>Tổng 3 bài, kg</small></div>${d != null ? `<div><b>${fmtSigned(d)}</b><small>Sau 3 tháng</small></div>` : ''}</div>` : `<p class="rk-tip">${!a.bw ? 'Cân một lần để tính điểm.' : `Còn thiếu ${esc(miss.join(', '))} trong 6 tháng gần đây (hiệp từ 10 rep trở xuống).`}</p>`}
    ${grp(a.L.map(x => `<button class="rk-b" data-act="showEx" data-name="${x.n}"><span class="grow">${esc(exTitle(x.n))}<small>${x.b ? `${fmtNum(x.b.w)} kg × ${x.b.r}, ${fmtDate(x.b.t)}` : 'Chưa tập'}</small></span>${x.b ? `<b>${fmtNum(Math.round(x.b.v))} kg${a.bw ? `<small> · ${fmtNum(Math.round(x.b.v / a.bw * 10) / 10)}× cân nặng</small>` : ''}</b>` : ''}${ic('chev')}</button>`).join(''))}
    <p class="rk-tip">Mức nâng tối đa ước tính từ hiệp nặng nhất, so theo cân nặng để người nhẹ và người nặng ngang nhau. Đây là số ước tính, không cần nâng thử tối đa.</p>`);
}

const swapActs = {
  imOpen: () => openImport(), imPick: () => imPick(), imSave: () => imSave(), imUnit: d => { imGot.pick = d.v; imShow(); },
  shPlan: () => shSend(schedSeq().length ? schedSeq() : S.routines), shOne: () => { const r = S.routines.find(x => x.id === draft?.id); if (r) shSend([r]); }, shGet: () => openGet(), shLook: () => { const l = shRead($('#shT').value); if (l) shShow(l); else openGet('Đường dẫn không đúng hoặc bị cắt mất.'); }, shAdd: () => shAdd(),
  strOpen: () => openStrength(),
};
