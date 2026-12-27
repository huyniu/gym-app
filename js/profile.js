// Personal profile: photo, level, lifetime numbers, records, measurements, habits the AI must respect,
// the three-step setup for a new user, quick weigh-in and the search over every function of the app.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).
// Data: S.me = { name, equip, min, exp, noEat: [], note }, S.mePic = small square JPEG, S.tape = [{ id, t, k, v }], S.profile.birth

const me = () => S.me || {};
const setMe = o => { S.me = { ...me(), ...o }; save(); };
const ageOf = (b, at = new Date()) => { const d = new Date(b + 'T12:00'); let a = at.getFullYear() - d.getFullYear(); if (at.getMonth() < d.getMonth() || (at.getMonth() === d.getMonth() && at.getDate() < d.getDate())) a--; return a; };
if (S.profile?.birth) { const a = ageOf(S.profile.birth); if (a >= 12 && a <= 90) S.profile.age = a; } // a year older on the birthday
const meName = () => (me().name || '').trim();
const meAva = cls => `<span class="ava ${cls}">${S.mePic ? `<img src="${esc(S.mePic)}" alt="">` : meName() ? esc(meName().split(/\s+/).pop().charAt(0).toUpperCase()) : ic('user')}</span>`;

/* ---------- numbers ---------- */
// Points: 100 a session, 50 a record, 100 a badge, 50 an apple for Niu. Level n starts at 250·n·(n−1) points.
function meLevel() {
  const prs = S.workouts.reduce((a, w) => a + (w.prs || []).length, 0), xp = S.workouts.length * 100 + prs * 50 + Object.keys(S.badges || {}).length * 100 + niuApples() * 50;
  const lv = Math.max(1, Math.floor((1 + Math.sqrt(1 + xp / 62.5)) / 2)), from = 250 * lv * (lv - 1), to = 250 * lv * (lv + 1);
  return { xp, lv, p: (xp - from) / (to - from), left: to - xp };
}
function longestStreak() {
  if (!S.workouts.length) return 0;
  const days = new Set(S.workouts.map(w => dayKey(w.startedAt))), sched = new Set(S.routines.filter(r => r.day).map(r => r.day));
  let best = 0, n = 0;
  for (let k = [...days].sort()[0], end = dayKey(); k <= end; k = addDays(k, 1)) {
    if (days.has(k)) best = Math.max(best, ++n);
    else if (k !== end && !offDay(k) && !(sched.size && !sched.has(dowOf(dayStart(k))))) n = 0;
  }
  return best;
}
function meTotals() {
  const ws = S.workouts, vol = ws.reduce((a, w) => a + volume(w), 0), min = ws.reduce((a, w) => a + Math.max(0, Math.min(240, ((w.endedAt || w.startedAt) - w.startedAt) / 6e4)), 0);
  return { n: ws.length, vol, hours: Math.round(min / 60), prs: ws.reduce((a, w) => a + (w.prs || []).length, 0), streak: longestStreak(),
    sets: ws.reduce((a, w) => a + w.exercises.reduce((b, e) => b + workSets(e.sets).length, 0), 0) };
}
function meRecords() {
  const r = {};
  for (const w of S.workouts) for (const e of w.exercises) if (!isCardio(e.name) && !isTimed(e.name)) for (const s of workSets(e.sets)) {
    const v = e1rm(num(s.w), num(s.r)); if (v > (r[e.name]?.v || 0)) r[e.name] = { n: e.name, v, s, t: w.startedAt };
  }
  return Object.values(r).sort((a, b) => b.v - a.v);
}
const BAL = { 'Đẩy': ['chest', 'frontDelt', 'sideDelt', 'triceps'], 'Kéo': ['lats', 'midBack', 'traps', 'rearDelt', 'biceps'], 'Chân': ['quads', 'hamstrings', 'glutes', 'calves', 'adductors'] };
function meBalance() {
  const from = Date.now() - 28 * 864e5, n = { 'Đẩy': 0, 'Kéo': 0, 'Chân': 0 };
  for (const w of S.workouts) if (w.startedAt > from) for (const e of w.exercises) { const m = getEx(e.name)?.p?.[0], k = Object.keys(BAL).find(x => BAL[x].includes(m)); if (k) n[k] += workSets(e.sets).length; }
  const tot = n['Đẩy'] + n['Kéo'] + n['Chân'], low = Object.keys(n).sort((a, b) => n[a] - n[b])[0], top = Math.max(...Object.values(n));
  return { n, tot, top, low: tot >= 12 && n[low] < top * .6 ? low : '' };
}
function meMilestones() {
  const ws = [...S.workouts].sort((a, b) => a.startedAt - b.startedAt), out = [];
  for (const k of [1, 10, 25, 50, 100, 200, 300, 500]) if (ws[k - 1]) out.push([ws[k - 1].startedAt, k === 1 ? 'Buổi đầu tiên' : `Buổi thứ ${k}`]);
  const pr = ws.find(w => w.prs?.length); if (pr) out.push([pr.startedAt, 'Kỷ lục đầu tiên']);
  let v = 0; const marks = [10, 50, 100, 250, 500, 1000];
  for (const w of ws) { v += volume(w); while (marks.length && v >= marks[0] * 1000) out.push([w.startedAt, `Nâng đủ ${fmtNum(marks.shift())} tấn`]); }
  const big = ws.reduce((a, w) => volume(w) > (a ? volume(a) : 0) ? w : a, null); if (big && ws.length > 4) out.push([big.startedAt, `Buổi nặng nhất, ${tonnes(volume(big))}`]);
  return out.sort((a, b) => b[0] - a[0]);
}

/* ---------- the page ---------- */
const TAPE = { chest: 'Ngực', shoulder: 'Vai', arm: 'Bắp tay', thigh: 'Đùi', calf: 'Bắp chân' };
const tapeOf = k => (S.tape || []).filter(x => x.k === k).sort((a, b) => a.t - b.t);
const meStrip = xs => `<div class="mac me-n">${xs.map(([v, u, l]) => `<div><b>${v}${u ? `<small>${u}</small>` : ''}</b><span>${l}</span></div>`).join('')}</div>`;
const meSec = (t, right = '') => `<div class="section-h"><h2>${t}</h2>${right}</div>`;
function meYear() { // the last 26 weeks, one column a week
  const sets = {}; for (const w of S.workouts) { const k = dayKey(w.startedAt); sets[k] = (sets[k] || 0) + w.exercises.reduce((a, e) => a + workSets(e.sets).length, 0); }
  const ws = weekStart(), today = dayKey(); let h = '', n = 0;
  for (let w = 25; w >= 0; w--) { const k0 = addDays(dayKey(ws), -7 * w); h += '<div>';
    for (let d = 0; d < 7; d++) { const k = addDays(k0, d), s = sets[k] || 0; if (s) n++; h += `<i class="${k > today ? 'no' : s ? (s >= 18 ? 'l3' : s >= 9 ? 'l2' : 'l1') : ''}${k === today ? ' now' : ''}"></i>`; }
    h += '</div>'; }
  return `${meSec('6 tháng qua', `<span class="muted">${n} ngày tập</span>`)}<button class="me-y" data-act="tab" data-tab="history" aria-label="${n} ngày tập trong 6 tháng, mở lịch sử">${h}</button>`;
}
function viewProfile() {
  const p = S.profile, lv = meLevel(), t = meTotals(), c = bodyComp(), b3 = big3(), got = S.badges || {}, st = badgeStats(), rec = meRecords(), bal = meBalance(), ms = meMilestones(), m = me(), tc = trendCount(liftTrends()), judged = tc.up + tc.flat + tc.down;
  const nBadge = BADGES.filter(b => got[b[0]]).length, next = BADGES.filter(b => !got[b[0]]).map(b => [b, Math.min(1, (st[b[3]] || 0) / b[4])]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const [tv, tu] = t.vol >= 1000 ? [fmtNum(Math.round(t.vol / 100) / 10), 'tấn'] : [fmtNum(Math.round(t.vol)), 'kg'];
  const chg = (v, u) => v == null || Math.abs(v) < .05 ? '' : `${fmtSigned(Math.round(v * 10) / 10)}${u}`, bmi = p?.height && c.w ? c.w / (p.height / 100) ** 2 : 0;
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${(m[k] ?? '') === v ? 'on' : ''}" data-act="meSet" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const recRow = r => `<button data-act="meRec" data-n="${esc(r.n)}"><span class="grow">${esc(exTitle(r.n))}</span><b>${esc(fmtSet(r.s, r.n))}</b></button>`;
  return `<section class="me"><div class="me-h"><button class="me-av" data-act="meEdit" aria-label="Sửa hồ sơ">${meAva('big')}</button>
      <div class="grow"><h1>${esc(meName() || 'Thêm tên của bạn')}</h1><p>Cấp ${lv.lv}, còn ${fmtNum(lv.left)} điểm ${tip('level')}</p></div></div>
      <div class="me-lv" aria-hidden="true"><i style="width:${(lv.p * 100).toFixed(1)}%"></i></div>
      <div class="two"><button class="cta line" data-act="meEdit">Sửa</button><button class="cta line" data-act="meShare">Chia sẻ</button></div></section>
    ${meStrip([[t.n, '', 'Buổi tập'], [tv, tu, 'Đã nâng'], [fmtNum(t.hours), 'giờ', 'Ở phòng tập'], [t.prs, '', 'Kỷ lục'], [t.streak, 'ngày', 'Chuỗi dài nhất'], [fmtNum(t.sets), '', 'Hiệp']])}
    ${meYear()}
    ${meSec('Cơ thể', '<button class="link" data-act="weighOpen">Ghi</button>')}
    <div class="kv"><button data-act="tab" data-tab="body"><span>Cân nặng</span><b>${c.w ? fmtNum(c.w) + ' kg' : '—'} <small>${chg(c.dW, '')}</small></b></button>
      <div><span>Mỡ ${tip('comp')}</span><b>${c.bf != null ? fmtNum(c.bf) + ' %' : '—'} <small>${chg(c.dBF, '')}</small></b></div>
      <div><span>Khối nạc</span><b>${c.lean ? fmtNum(c.lean) + ' kg' : '—'} <small>${chg(c.dLean, '')}</small></b></div>
      ${bmi ? `<div><span>BMI</span><b>${fmtNum(Math.round(bmi * 10) / 10)}</b></div>` : ''}</div>
    ${foldCard('tape', 'Số đo', (S.tape || []).length ? '' : 'Chưa có', `<div class="kv">${Object.entries(TAPE).map(([k, l]) => { const x = tapeOf(k), a = x[0], z = x[x.length - 1];
      return `<button data-act="${z ? 'tapeHist' : 'tapeOpen'}" data-k="${k}"><span>${l}</span><b>${z ? `${fmtNum(z.v)} cm <small>${x.length > 1 ? chg(z.v - a.v, '') : ''}</small>` : '—'}</b></button>`; }).join('')}</div><button class="btn big mt" data-act="tapeOpen">Ghi số đo</button>`)}
    ${goalsCard()}
    ${judged ? `${meSec('8 tuần qua')}<button class="me-t" data-act="meTrend">${trendBar(tc)}<span class="td-k">${Object.entries(TREND).map(([k, l]) => `<span><b>${tc[k]}</b><i class="${k}"></i>${l}</span>`).join('')}</span></button>` : ''}
    ${b3.total ? `${meSec(`Sức mạnh ${tip('big3')}`, `<span class="muted">${fmtNum(b3.total)} kg</span>`)}
    <div class="me-b">${b3.lifts.filter(l => l.best).map(l => `<div><div class="row"><span class="grow">${esc(exTitle(l.n))}</span><b>${l.best ? `${fmtNum(l.best)} kg` : '—'}</b></div>
      <div class="lvb">${LEVELS.map((_, i) => `<i class="${l.best && i <= l.lv ? 'on' : ''}"></i>`).join('')}</div>
      <small>${l.best ? LEVELS[l.lv] + (l.next != null ? `, thêm ${fmtNum(l.next)} kg để lên ${LEVELS[l.lv + 1].toLowerCase()}` : '') : 'Chưa tập'}</small></div>`).join('')}</div>` : ''}
    ${rec.length ? `${meSec('Kỷ lục')}<div class="kv me-r">${rec.slice(0, 3).map(recRow).join('')}</div>${rec.length > 3 ? foldCard('recs', `Cả ${rec.length} bài`, '', `<div class="kv me-r">${rec.slice(3).map(recRow).join('')}</div>`) : ''}` : ''}
    ${bal.tot ? `${meSec('Cân đối 4 tuần', bal.low ? `<span style="color:var(--warn)">Thiếu ${bal.low.toLowerCase()}</span>` : '<span class="muted">Ổn</span>')}
      <div class="mac">${Object.entries(bal.n).map(([k, v]) => `<div><b>${v}<small>hiệp</small></b><i><u style="width:${v / bal.top * 100}%${k === bal.low ? ';background:var(--warn)' : ''}"></u></i><span>${k}</span></div>`).join('')}</div>` : ''}
    ${meSec('Huy hiệu', `<span class="muted">${nBadge}/${BADGES.length}</span>`)}
    ${next.length ? `<div class="me-b">${next.map(([[, name, desc, k, goal], q]) => `<div><div class="row"><span class="grow">${name}</span><b>${fmtNum(Math.round(Math.min(goal, st[k] || 0) * 100) / 100)}/${fmtNum(goal)}</b></div><div class="lvb one"><i><u style="width:${q * 100}%"></u></i></div><small>${desc}</small></div>`).join('')}</div>` : ''}
    ${foldCard('badges', 'Tất cả huy hiệu', '', `<div class="badges">${BADGES.map(([id, name, desc]) => `<div class="badge-c${got[id] ? ' on' : ''}"><span class="b-ic">${ic('trophy')}</span><b>${name}</b>${got[id] ? '' : `<small>${desc}</small>`}</div>`).join('')}</div>`)}
    ${ms.length ? foldCard('miles', 'Cột mốc', '', `<div class="kv">${ms.map(([d, l]) => `<div><span>${new Date(d).toLocaleDateString('vi-VN')}</span><b>${l}</b></div>`).join('')}</div>`) : ''}
    ${meSec('Để app hiểu bạn')}
    ${foldCard('mTrain', 'Cách tập', m.equip ? ME_EQ[m.equip] : '', `<h4>Dụng cụ</h4>${seg('equip', Object.entries(ME_EQ))}<h4>Mỗi buổi</h4>${seg('min', [[30, '30'], [45, '45'], [60, '60'], [90, '90 phút']])}<h4>Kinh nghiệm</h4>${seg('exp', Object.entries(ME_EXP))}`)}
    ${foldCard('mEat', 'Không ăn được', (m.noEat || []).length || '', `<input id="meNoEat" aria-label="Món không ăn được, cách nhau dấu phẩy" placeholder="Sữa, hải sản, đậu phộng" value="${esc((m.noEat || []).join(', '))}"><div class="muted small mt">Thực đơn và AI sẽ tránh các món này</div>`)}
    ${painCard()}
    ${foldCard('mNote', 'Ghi chú sức khỏe', m.note ? 'Có' : '', `<textarea id="meNote" rows="3" aria-label="Ghi chú sức khỏe" placeholder="Thoát vị đĩa đệm, hen suyễn…">${esc(m.note || '')}</textarea><div class="muted small mt">Gửi cho AI khi bạn hỏi HLV hoặc tạo lịch</div>`)}
    ${foldCard('calc', 'Máy tính 1RM', '', `<div class="form3" style="grid-template-columns:1fr 1fr">
      <label>Mức tạ (kg)<input id="calcW" inputmode="decimal" placeholder="60"></label><label>Số rep<input id="calcR" inputmode="numeric" placeholder="8"></label></div><div id="calcOut" class="mt"></div>`)}`;
}

/* ---------- edit ---------- */
const ME_EQ = { gym: 'Phòng gym', db: 'Tạ đơn', home: 'Không có' }, ME_EXP = { new: 'Mới', mid: 'Trên 6 tháng', adv: 'Trên 2 năm' };
let meDraft = null; // also used by the setup; { step } only while setting up
const meStart = () => { const p = S.profile || {}; return { name: meName(), sex: p.sex || 'm', birth: p.birth || '', age: p.age || '', height: p.height || '', weight: bodyComp().w || p.weight || '', act: p.act || 1.55, goal: p.goal || 'cut', days: 4, min: me().min || 60, equip: me().equip || 'gym', exp: me().exp || 'new' }; };
// what is typed in the open sheet goes into the draft before the sheet is drawn again
function meRead() { for (const [id, k] of [['meName', 'name'], ['meBirth', 'birth'], ['meH', 'height'], ['meW', 'weight'], ['meAct', 'act']]) { const el = $('#' + id); if (el) meDraft[k] = el.value.trim(); } }
const meSeg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(meDraft[k]) === String(v) ? 'on' : ''}" data-act="meOpt" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
const meBody = () => `<button class="me-pic" data-act="mePic">${meAva('mid')}<span>${S.mePic ? 'Đổi ảnh' : 'Thêm ảnh'}</span></button>
    <label class="lbl">Tên<input id="meName" maxlength="30" autocomplete="given-name" value="${esc(meDraft.name)}" placeholder="Tên của bạn"></label>
    ${meSeg('sex', [['m', 'Nam'], ['f', 'Nữ']])}
    <label class="lbl">Ngày sinh<input type="date" id="meBirth" value="${esc(meDraft.birth)}" min="1935-01-01" max="${addDays(dayKey(), -12 * 366)}"></label>
    <div class="form3" style="grid-template-columns:1fr 1fr"><label>Cao (cm)<input id="meH" inputmode="decimal" value="${esc(meDraft.height)}" placeholder="170"></label><label>Nặng (kg)<input id="meW" inputmode="decimal" value="${esc(meDraft.weight)}" placeholder="65"></label></div>`;
function openMe() {
  openSheet(`<div class="sheet-h"><h3>Hồ sơ</h3><button class="link" data-act="closeSheet">Đóng</button></div>${meBody()}
    <label class="lbl">Vận động<select id="meAct">${ACT.map(([k, l]) => `<option value="${k}" ${+meDraft.act === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${meSeg('goal', Object.entries(GOALS).map(([k, [l]]) => [k, l]))}
    <button class="btn primary big mt" data-act="meSave">Lưu</button>${S.mePic ? '<button class="text-btn" data-act="mePicDel">Xóa ảnh</button>' : ''}`);
}
// null = fine, else what is wrong. Body numbers may all stay empty when only the name is filled in.
function meCheck(d, must) {
  const h = num(d.height), w = num(d.weight), a = d.birth ? ageOf(d.birth) : num(d.age);
  if (!must && !d.height && !d.weight && !d.birth) return null;
  return !(a >= 12 && a <= 90) ? 'Kiểm tra lại ngày sinh' : !(h >= 120 && h <= 230) ? 'Kiểm tra lại chiều cao' : !(w >= 30 && w <= 250) ? 'Kiểm tra lại cân nặng' : null;
}
function meApply(d) {
  S.me = { ...me(), name: d.name.slice(0, 30) };
  const h = num(d.height), w = num(d.weight);
  if (h && w) {
    const old = S.profile || {}, p = { ...old, sex: d.sex, age: d.birth ? ageOf(d.birth) : num(d.age), height: h, weight: w, act: +d.act, goal: d.goal };
    if (d.birth) p.birth = d.birth; else delete p.birth;
    if (old.goal && old.goal !== d.goal) for (const k of ['kcalDelta', 'protPerKg', 'adj']) delete p[k]; // those were tuned for the old goal
    const last = bodyComp().w; S.profile = p;
    if (last !== w) logBody({ w });
  }
}
function logBody(o) { // one record a day
  S.body = S.body || []; let b = S.body.find(x => dayKey(x.t) === dayKey());
  if (!b) S.body.push(b = { id: uid(), t: Date.now() });
  Object.assign(b, o); if (o.w && S.profile) S.profile.weight = o.w;
}

/* ---------- setup in three steps ---------- */
const isNewUser = () => !S.profile && !S.workouts.length && !S.routines.length;
function openSetup() {
  const d = meDraft, s = d.step;
  const pick = (k, opts) => `<div class="me-o">${opts.map(([v, l, x]) => `<button class="${String(d[k]) === String(v) ? 'on' : ''}" data-act="meOpt" data-k="${k}" data-v="${v}"><b>${l}</b>${x ? `<small>${x}</small>` : ''}</button>`).join('')}</div>`;
  openSheet(`<div class="sheet-h"><h3>${['Về bạn', 'Mục tiêu', 'Lịch tập'][s]}</h3><button class="link" data-act="closeSheet">Để sau</button></div>
    <div class="sg-s me-st">${[0, 1, 2].map(i => `<i class="${i < s ? 'ok' : i === s ? 'cur' : ''}"></i>`).join('')}</div>
    ${niu(['hi', 'up', 'go'][s], 'n-e keep')}${s === 0 ? meBody() : s === 1 ? `${pick('goal', [['cut', 'Giảm mỡ', 'Ăn ít hơn 450 kcal mỗi ngày'], ['keep', 'Giữ cân', 'Ăn vừa đủ'], ['bulk', 'Tăng cơ', 'Ăn thêm 300 kcal mỗi ngày']])}<h4>Đã tập bao lâu</h4>${meSeg('exp', Object.entries(ME_EXP))}`
      : `<h4>Số buổi mỗi tuần</h4>${meSeg('days', [2, 3, 4, 5, 6].map(n => [n, n]))}<h4>Dụng cụ</h4>${meSeg('equip', Object.entries(ME_EQ))}<h4>Mỗi buổi</h4>${meSeg('min', [[30, '30'], [45, '45'], [60, '60'], [90, '90 phút']])}`}
    <div class="two">${s ? '<button class="cta line" data-act="setupStep" data-v="-1">Quay lại</button>' : ''}<button class="cta" data-act="setupStep" data-v="1">${s === 2 ? 'Xong' : 'Tiếp'}</button></div>`);
}
// "body" exercises that still need a bar, a bench station or a band
const NEEDS_GEAR = new Set(['Chest Dip', 'Pull-up', 'Chin-up', 'Hanging Leg Raise', 'Ab Wheel', 'Inverted Row', 'Back Extension', 'Bench Dip', 'Scapular Pull-up', 'Band Pull-Apart', 'Glute Ham Raise', 'Nordic Curl', 'Monster Walk', 'Decline Crunch', 'Box Jump', 'Bench Knee Tuck', 'Incline Push-up', 'Decline Push-up']);
// Without equipment every session is full body: there are too few exercises for a split
const HOME_DAYS = [['Bodyweight Squat', 'Push-up', 'Single-Leg Glute Bridge', 'Plank', 'Mountain Climber'], ['Jump Squat', 'Diamond Push-up', 'Glute Kickback', 'Lying Leg Raise', 'Side Plank'], ['Bodyweight Squat', 'Wide Push-up', 'Single-Leg Glute Bridge', 'Bicycle Crunch', 'Dead Bug']];
// A sample plan cut to the days, time, equipment and experience of this person
function planFor({ days, equip, min, exp }) {
  if (equip === 'home') return AI_DAYS[days].map((day, i) => ({ id: uid(), name: `${day === 7 ? 'Chủ nhật' : 'Thứ ' + (day + 1)} · Toàn thân ${'ABC'[i % 3]}`, day, tpl: true,
    exercises: HOME_DAYS[i % 3].slice(0, min <= 30 ? 4 : 5).map(name => ({ name, sets: exp === 'new' ? 3 : 4, reps: isTimed(name) ? '30–45' : '12–20', rest: 60 })) }));
  const list = EXTRA_TPLS[{ 2: 'fb3', 3: 'fb3', 4: 'ul4', 5: 'ppl5', 6: 'ppl6' }[days]].list.slice(0, days), eq = AI_EQ[equip][1];
  const ok = n => !eq || (eq.includes(EX_LOAD[n]) && !NEEDS_GEAR.has(n)), at = days === 2 ? AI_DAYS[2] : null;
  return list.map((t, i) => {
    const used = new Set(), ex = [];
    for (const [name, sets, reps, rest] of t.ex) {
      let n = name;
      if (!ok(n) || used.has(n)) { const m = getEx(name)?.p?.[0]; const fit = DEFAULT_EX.filter(x => ok(x) && !used.has(x) && getEx(x)?.p?.[0] === m).sort((a, b) => (rankIn(b, m)?.score || 0) - (rankIn(a, m)?.score || 0)); n = fit.find(x => EX_LOAD[x] === 'db') || fit[0]; }
      if (n && !used.has(n)) { used.add(n); ex.push({ name: n, sets: exp === 'new' ? Math.min(3, sets) : sets, reps: isTimed(n) ? '30–45' : reps, ...(rest ? { rest } : {}) }); }
    }
    while (ex.length > 3 && estMinutes(ex) > min + 5) ex.pop();
    return { id: uid(), name: at ? `${['Thứ 2', 'Thứ 5'][i]} · ${t.name.split('·')[1].trim()}` : t.name, day: at ? at[i] : t.day, tpl: true, exercises: ex };
  });
}
function setupDone() {
  const d = meDraft; d.act = d.days <= 3 ? 1.375 : d.days <= 5 ? 1.55 : 1.725;
  meApply(d); Object.assign(S.me, { equip: d.equip, min: +d.min, exp: d.exp });
  S.routines.push(...planFor(d)); S.schedAt = Date.now(); meDraft = null; save(); closeSheet(); tab = 'workout'; render(); window.scrollTo(0, 0); toast(`Đã xếp lịch ${d.days} buổi mỗi tuần`, 3000);
}

/* ---------- quick weigh-in and tape ---------- */
let weigh = null;
function openWeigh(k = 'w') {
  const last = bodyLog().filter(b => b[k]).pop()?.[k]; weigh = { k, v: last || (k === 'w' ? S.profile?.weight || 65 : 80) };
  openSheet(`<div class="sheet-h"><h3>${k === 'w' ? 'Cân nặng' : 'Vòng bụng'}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="seg">${[['w', 'Cân nặng'], ['waist', 'Vòng bụng']].map(([v, l]) => `<button class="${k === v ? 'on' : ''}" data-act="weighOpen" data-k="${v}">${l}</button>`).join('')}</div>
    <div class="wg"><button class="stp" data-act="weighStep" data-v="-1" aria-label="Bớt">${ic('minus')}</button><label><input id="weighV" inputmode="decimal" value="${esc(fmtIn(weigh.v))}" aria-label="${k === 'w' ? 'Cân nặng' : 'Vòng bụng'}"><span>${k === 'w' ? 'kg' : 'cm'}</span></label><button class="stp" data-act="weighStep" data-v="1" aria-label="Thêm">${ic('plus')}</button></div>
    <button class="btn primary big" data-act="weighSave">Lưu</button>`);
}
const TAPE_HOW = { chest: 'Ngang núm vú, thở ra nhẹ', shoulder: 'Vòng qua chỗ to nhất, tay thả lỏng', arm: 'Gồng tay, đo chỗ to nhất', thigh: 'Chỗ to nhất, ngay dưới mông', calf: 'Đứng thẳng, đo chỗ to nhất' };
const tapeDate = t => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}${d.getFullYear() === new Date().getFullYear() ? '' : '/' + d.getFullYear()}`; };
// the last value from another day: today's own entry is what is being replaced
const tapePrev = k => tapeOf(k).filter(x => dayKey(x.t) !== dayKey()).pop();
function tapeNote(k, v) { // under the name: how far from last time, or the last value, or where to measure
  const p = tapePrev(k); if (!p) return v >= 15 && v <= 200 ? 'Lần đo đầu' : TAPE_HOW[k];
  if (!(v >= 15 && v <= 200)) return `${tapeDate(p.t)}: ${fmtNum(p.v)} cm`;
  const d = Math.round((v - p.v) * 10) / 10; return d ? `<em>${fmtSigned(d)} cm</em> so với ${tapeDate(p.t)}` : `Bằng lần ${tapeDate(p.t)}`;
}
function openTape() {
  openSheet(`<div class="sheet-h"><h3>Số đo</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${Object.entries(TAPE).map(([k, l]) => { const z = tapeOf(k).pop(), now = z && dayKey(z.t) === dayKey(); return `<div class="tpe"><button class="grow" data-act="tapeHist" data-k="${k}"><b>${l}</b><small id="tp-${k}">${tapeNote(k, now ? z.v : 0)}</small></button><label><input data-tape="${k}" inputmode="decimal" autocomplete="off" value="${now ? fmtIn(z.v) : ''}" placeholder="${z ? esc(fmtNum(z.v)) : '0'}" aria-label="${l}, cm"><span>cm</span></label></div>`; }).join('')}
    <button class="btn primary big mt" data-act="tapeSave">Lưu</button><p class="muted small mt" style="text-align:center">Đo lại sau mỗi 4 tuần, lúc chưa tập</p>`);
}
function openTapeHist(k) {
  const l = tapeOf(k), z = l[l.length - 1];
  openSheet(`<div class="sheet-h"><h3>${TAPE[k]}</h3><button class="link" data-act="tapeOpen">Ghi số đo</button></div>
    ${l.length === 1 ? `<div class="tp-n"><b>${fmtNum(z.v)}<small>cm</small></b></div>` : ''}
    ${l.length > 1 ? `<div class="pl">${chart(l.map(x => x.v), l.map(x => tapeDate(x.t)), { unit: ' cm', t: l.map(x => x.t) })}</div>` : ''}
    <p class="muted small">Cách đo: ${TAPE_HOW[k].toLowerCase()}.</p>
    ${l.length ? `<div class="kv">${[...l].reverse().slice(0, 24).map(x => `<div class="tp-r"><span class="grow">${tapeDate(x.t)}</span><b>${fmtNum(x.v)} cm</b><button class="del" data-act="tapeDel" data-id="${x.id}" data-k="${k}" aria-label="Xóa lần đo ${tapeDate(x.t)}">${ic('x')}</button></div>`).join('')}</div>` : ''}`);
}

/* ---------- foods this person cannot eat, and facts for the AI ---------- */
const noEatHit = name => {
  const has = (hay, w) => (' ' + hay.replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ').includes(` ${w} `), low = name.toLowerCase(), flat = fold(name);
  return (me().noEat || []).find(raw => { const w = raw.toLowerCase(), k = fold(raw); return has(low, w) || (w === k && has(flat, k)) || (NO_EAT_ALSO[k] || []).some(x => has(flat, x)); });
};
const NO_EAT_ALSO = { 'hai san': ['tom', 'cua', 'muc', 'ca hoi', 'ca basa', 'ca ngu', 'ngheu', 'oc'], sua: ['whey', 'pho mai'], lactose: ['sua', 'whey', 'pho mai'], gluten: ['banh mi', 'mi', 'yen mach'], 'dau nanh': ['dau phu', 'sua dau'], lac: ['dau phong'] };
const meFacts = () => { const m = me(), o = {}; if (m.equip) o.equipment = ME_EQ[m.equip]; if (m.min) o.minutesPerSession = m.min; if (m.exp) o.experience = ME_EXP[m.exp]; if (m.noEat?.length) o.mustNotEat = m.noEat; if (m.note) o.healthNotes = m.note; return o; };

/* ---------- find any function ---------- */
const go = k => `data-act="tab" data-tab="${k}"`;
const FIND = [
  ['Khóa ảnh bằng Face ID', 'kho anh body mat khau khuon mat passkey', 'data-act="openVault"', 'camera'],
  ['Lịch từ bài điểm cao', 'tao lich tap tu dong nghien cuu phong khong co may', 'data-act="bdOpen"', 'barbell'],
  ['Tâm trạng cả năm', 'mau nam cam xuc nang luong', 'data-act="moodYear"', 'calendar'],
  ['Lịch tháng', 'lich hen viec calendar', 'data-act="agShow"', 'calendar'], ['Khoản thu', 'luong thuong tien vao thu nhap', 'data-act="deskOpen" data-v="spend"', 'chart'], ['Tiết kiệm', 'de danh muc tieu tien', 'data-act="deskOpen" data-v="spend"', 'chart'],
  ['Tổng kết năm', 'bao cao ca nam nhin lai', 'data-act="yearReport"', 'chart'], ['Vay mượn', 'no cho vay tra tien', 'data-act="deskOpen" data-v="spend"', 'calendar'],
  ['Ghi nhanh', 'nhap nhanh mot dong', 'data-act="quickOpen"', 'edit'], ['Gõ được những gì', 'huong dan ghi nhanh vi du', 'data-act="sayOpen"', 'book'], ['Tập trung', 'pomodoro hen gio hoc lam viec', 'data-act="focusOpen"', 'clock'], ['Thở chậm', 'tho thu gian cang thang thien stress', 'data-act="breathOpen"', 'pulse'],
  ['Khoản chi cố định', 'hang thang tien nha dien mang', 'data-act="deskOpen" data-v="spend"', 'calendar'],
  ['Mật khẩu file sao lưu', 'khoa backup ma hoa bao mat', 'data-act="bkLock"', 'info'],
  ['Việc cần làm', 'todo lich hen nhac viec cong viec', 'data-act="deskOpen" data-v="todo"', 'check'], ['Chi tiêu', 'tien ngan sach mua sam', 'data-act="deskOpen" data-v="spend"', 'chart'], ['Ghi chú', 'note so tay', 'data-act="deskOpen" data-v="notes"', 'edit'],
  ['Bước chân', 'di bo so buoc steps', 'data-act="stepsOpen"', 'pulse'], ['Lấy từ app Sức khỏe', 'apple health iphone nhap dong ho watch', 'data-act="appleOpen"', 'download'],
  ['Sức khỏe', 'suc khoe y te bac si benh', go('health'), 'pulse'], ['Huyết áp', 'do huyet ap mmhg', 'data-act="vitOpen" data-k="bp"', 'drop'], ['Nhịp tim nghỉ', 'mach tim', 'data-act="vitOpen" data-k="hr"', 'pulse'], ['Thuốc', 'lich uong thuoc nhac lieu', go('health'), 'clock'], ['Xét nghiệm', 'ket qua mau mo mau duong huyet cholesterol', go('health'), 'chart'], ['Tóm tắt để đi khám', 'bac si kham benh', 'data-act="healthText"', 'edit'],
  ['Hôm nay', 'mot ngay tong hop viec can lam', go('life'), 'sun'], ['Thêm thói quen', 'habit theo doi chuoi ngay', 'data-act="habitOpen"', 'check'], ['Tâm trạng', 'cam xuc nang luong nhat ky ghi chep', go('life'), 'edit'], ['Giờ nhịn ăn', 'nhin an gian doan 16 8 fasting', 'data-act="fastOpen"', 'clock'],
  ['Cân nặng', 'can nang kg do bung', 'data-act="weighOpen"', 'scale'], ['Chụp bữa ăn', 'chup anh do an calo', 'data-act="snapMeal"', 'camera'], ['Nhập món ăn', 'ghi an calo do an', 'data-act="addFoodManual"', 'apple'],
  ['Quét mã vạch', 'ma vach barcode san pham', 'data-act="scanOpen"', 'barcode'], ['Bữa tiếp ăn gì', 'goi y mon an', 'data-act="nextMeal"', 'bulb'], ['Nấu gì từ tủ lạnh', 'nau an nguyen lieu', 'data-act="ideas"', 'bulb'], ['Thực đơn tuần AI', 'thuc don 7 ngay', 'data-act="mealPlan"', 'calendar'], ['Mâm cơm gia đình', 'mam com', 'data-act="famOpen"', 'apple'], ['Đi chợ', 'mua do danh sach', 'data-act="groceryOpen"', 'check'],
  ['Ghi giấc ngủ', 'ngu dem qua', 'data-act="sleepLog"', 'moon'], ['Ngủ trưa', 'nap', 'data-act="napLog"', 'clock'], ['Uống nước', 'nuoc ly', 'data-act="water" data-v="250"', 'drop'],
  ['Tự chọn bài', 'buoi tap trong', 'data-act="startEmpty"', 'plus'], ['Tạo lịch tập', 'routine moi', 'data-act="newRoutine"', 'edit'], ['Lịch tập mẫu', 'template push pull legs', 'data-act="loadTemplate"', 'calendar'], ['AI tạo lịch tập', 'giao an', 'data-act="aiPlanOpen"', 'bolt'], ['Chu kỳ tập', 'chu ky giam tai tet', 'data-act="cycleOpen"', 'calendar'], ['HIIT', 'hen gio interval tabata', 'data-act="hiit"', 'clock'], ['Giãn cơ', 'gian co stretch', 'data-act="stretch"', 'pulse'], ['Đếm rep bằng camera', 'camera ai dem rep tu the', 'data-act="camOpen"', 'camera'], ['Tạ của phòng', 'banh ta thanh don plate dia ta nac may', 'data-act="plateCfg"', 'barbell'],
  ['Cơ còn thiếu', 'co nho thieu phuc hoi', go('recovery'), 'pulse'], ['Cơ thể 3D', '3d co the', 'data-act="open3D"', 'cube'], ['Niu', 'linh vat thu thach viec can lam', 'data-act="niuOpen"', 'star'], ['Nhật ký của Niu', 'truyen tranh tuan linh vat', 'data-act="diary"', 'book'], ['HLV AI', 'hoi chat huan luyen vien', 'data-act="coachChat"', 'chat'],
  ['Soát số liệu', 'so sai go nham la loi du lieu', 'data-act="oddOpen"', 'info'], ['Hồ sơ', 'ho so ca nhan ten anh cap huy hieu ky luc', go('profile'), 'trophy'], ['Số đo cơ thể', 'bap tay nguc dui vai', 'data-act="tapeOpen"', 'sliders'], ['Thêm mục tiêu', 'muc tieu', 'data-act="goalAdd"', 'trophy'], ['Ảnh body', 'kho anh mat khau', 'data-act="openVault"', 'camera'], ['Cơ thể', 'bieu do can nang mo', go('body'), 'scale'],
  ['Lịch sử tập', 'buoi da tap lich', go('history'), 'calendar'], ['Tiến độ từng bài', 'bieu do 1rm', go('progress'), 'chart'], ['Thư viện bài tập', 'bai tap ky thuat', go('library'), 'book'], ['Soát cách tập', 'nghi giua hiep gang suc rep rir', 'data-act="how"', 'clock'], ['Soát lịch tập', 'lich thieu hiep nhom co so hiep moi tuan', 'data-act="planOpen"', 'calendar'], ['Bài nên đổi trong lịch', 'thay bai tot hon nghien cuu', 'data-act="rankPlan"', 'refresh'], ['Xếp hạng bài tập', 'bai nao tot nhat diem nghien cuu khoa hoc', 'data-act="rank"', 'trophy'], ['Báo cáo tháng', 'tong ket thang so sanh', 'data-act="monthReport"', 'chart'], ['Báo cáo tuần', 'tong ket tuan', 'data-act="weekReport"', 'chart'], ['Wrapped', 'tong ket nam', 'data-act="wrapped"', 'star'],
  ['Xuất dữ liệu', 'sao luu backup', 'data-act="exportData"', 'download'], ['Nhập dữ liệu', 'khoi phuc import', 'data-act="importData"', 'download'], ['Cài đặt', 'key ai thoi gian nghi am thanh', go('settings'), 'sliders'],
];
function findHtml(q) {
  const f = fold(q.trim()); if (!f) return '';
  const low = ` ${q.trim().toLowerCase()} `, near = ([l]) => ` ${l.toLowerCase()} `.includes(low) ? 2 : ` ${fold(l)} `.includes(` ${f} `) ? 1 : 0; // the exact word first
  const ws = f.split(/\s+/), hit = FIND.filter(([l, k]) => { const h = fold(l) + ' ' + k; return ws.every(w => (' ' + h).includes(' ' + w)); }).sort((x, y) => near(y) - near(x)).slice(0, 6), ex = f.length > 1 ? allExercises().filter(n => exMatch(n, f)).slice(0, 6) : [], own = f.length > 1 ? ownFind(f) : [];
  const r = f.length > 3 ? quickLine(q) : null, put = r && (!/^(Việc|Lịch hẹn)$/.test(r.kind) || !(hit.length + ex.length + own.length) && ws.length > 1) ? `<button class="lib-item" data-act="findRun"><span class="ti-big">${ic('plus')}</span><div class="grow">${esc(r.say)}<div class="muted small">Ghi vào ${r.kind.toLowerCase()}</div></div></button>` : '';
  return `<div class="lst">${put}${hit.map(([l, , a, i]) => `<button class="lib-item" ${a}><span class="ti-big">${ic(i)}</span><div class="grow">${l}</div><span class="chev">${ic('chev')}</span></button>`).join('')}
    ${ex.map(n => `<button class="lib-item" data-act="showEx" data-name="${esc(n)}"><span class="ti-big">${ic('barbell')}</span><div class="grow">${esc(exTitle(n))}</div><span class="chev">${ic('chev')}</span></button>`).join('')}
    ${own.map(([i, l, s, a]) => `<button class="lib-item" ${a}><span class="ti-big">${ic(i)}</span><div class="grow">${esc(l)}<div class="muted small">${esc(s)}</div></div><span class="chev">${ic('chev')}</span></button>`).join('')}</div>${put || hit.length + ex.length + own.length ? '' : '<div class="empty">Không tìm thấy</div>'}`;
}
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.tape && $('#tp-' + t.dataset.tape)) $('#tp-' + t.dataset.tape).innerHTML = tapeNote(t.dataset.tape, num(t.value));
  else if (t.id === 'findQ') { $('#findOut').innerHTML = findHtml(t.value); document.body.classList.toggle('finding', !!t.value.trim()); }
  else if (t.id === 'meNoEat') setMe({ noEat: t.value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 20) });
  else if (t.id === 'meNote') setMe({ note: t.value.trim().slice(0, 500) });
  else if (t.id === 'weighV' && weigh) weigh.v = num(t.value);
});

/* ---------- profile card as a picture ---------- */
async function meCard() {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1080; c.height = 1350; try { await document.fonts?.ready; } catch (e) { /* system font */ }
  const F = (s, w = 400) => `${w} ${s}px Geist, -apple-system, system-ui, sans-serif`, lv = meLevel(), t = meTotals(), mid = (s, y, f, col) => { x.font = f; x.fillStyle = col; x.textAlign = 'center'; x.fillText(s, 540, y); };
  x.fillStyle = '#08090b'; x.fillRect(0, 0, 1080, 1350); x.lineWidth = 6; x.lineCap = 'round';
  for (let i = 0; i < 126; i++) { const a = i / 126 * Math.PI * 2 - Math.PI / 2, on = i < lv.p * 126; x.strokeStyle = on ? '#3d82ff' : '#2a2d33'; x.beginPath(); x.moveTo(540 + Math.cos(a) * 300, 420 + Math.sin(a) * 300); x.lineTo(540 + Math.cos(a) * 338, 420 + Math.sin(a) * 338); x.stroke(); }
  x.save(); x.beginPath(); x.arc(540, 420, 225, 0, 7); x.clip(); x.fillStyle = '#1b1e24'; x.fillRect(300, 180, 480, 480);
  if (S.mePic) { const im = new Image(); await new Promise(r => { im.onload = im.onerror = r; im.src = S.mePic; }); if (im.width) x.drawImage(im, 315, 195, 450, 450); } else mid(String(lv.lv), 505, F(240), '#fff');
  x.restore(); mid(meName() || 'Gym Log', 880, F(84, 500), '#f4f5f7'); mid(`Cấp ${lv.lv}`, 945, F(42), '#8b919c');
  const tn = t.vol >= 1000 ? [fmtNum(Math.round(t.vol / 1000)), 'tấn đã nâng'] : [fmtNum(Math.round(t.vol)), 'kg đã nâng'];
  [[fmtNum(t.n), 'buổi tập'], tn, [fmtNum(t.prs), 'kỷ lục']].forEach(([v, l], i) => { const cx = 210 + i * 330; x.textAlign = 'center'; x.fillStyle = '#f4f5f7'; x.font = F(92); x.fillText(v, cx, 1120); x.fillStyle = '#8b919c'; x.font = F(36); x.fillText(l, cx, 1175); });
  mid('Gym Log', 1290, F(38, 500), '#3d82ff');
  return new Promise(r => c.toBlob(r, 'image/png'));
}

const meAct = {
  meEdit: () => { meDraft = meStart(); openMe(); },
  meOpt: d => { meRead(); meDraft[d.k] = d.v; if (d.k === 'days') meDraft.days = +d.v; meDraft.step != null ? openSetup() : openMe(); },
  meSave: () => { meRead(); const bad = meCheck(meDraft); if (bad) { toast(bad); return; } meApply(meDraft); meDraft = null; save(); closeSheet(); render(); toast('Đã lưu'); },
  mePic: () => $('#meFile').click(),
  mePicDel: () => { meRead(); delete S.mePic; save(); openMe(); render(); },
  meSet: d => { setMe({ [d.k]: d.k === 'min' ? +d.v : d.v }); render(); },
  meRec: d => { progEx = d.n; progIn = false; backFrom.progress = 'profile'; tab = 'progress'; render(); window.scrollTo(0, 0); },
  meShare: async () => {
    const blob = await meCard(), file = new File([blob], 'gym-log-ho-so.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
  setupOpen: () => { meDraft = { ...meStart(), step: 0 }; openSetup(); },
  setupStep: d => { meRead(); const s = meDraft.step, v = +d.v; if (v > 0 && s === 0) { const bad = meCheck(meDraft, true); if (bad) { toast(bad); return; } } if (v > 0 && s === 2) return setupDone(); meDraft.step = s + v; openSetup(); },
  weighOpen: d => openWeigh(d.k || 'w'),
  weighStep: d => { weigh.v = Math.max(0, Math.round((weigh.v + d.v * (weigh.k === 'w' ? .1 : .5)) * 10) / 10); $('#weighV').value = fmtIn(weigh.v); },
  weighSave: () => { const { k, v } = weigh, [lo, hi] = k === 'w' ? [30, 250] : [40, 200]; if (!(v >= lo && v <= hi)) { toast('Kiểm tra lại con số'); return; } if (oddBody(k, v)) return; logBody({ [k]: v }); save(); closeSheet(); render(); toast(`Đã ghi ${fmtNum(v)} ${k === 'w' ? 'kg' : 'cm'}`); },
  tapeOpen: () => openTape(),
  tapeHist: d => openTapeHist(d.k),
  tapeDel: d => { dropUndo(() => S.tape, S.tape.findIndex(x => x.id === d.id), 'Đã xóa lần đo', () => { if (!$('#sheet').hidden) openTapeHist(d.k); }); },
  tapeSave: () => {
    const xs = [...document.querySelectorAll('[data-tape]')].map(i => [i.dataset.tape, num(i.value)]).filter(([, v]) => v); if (!xs.length) { toast('Nhập ít nhất một số đo'); return; }
    if (xs.some(([, v]) => v < 15 || v > 200)) { toast('Số đo từ 15 đến 200 cm'); return; }
    const odd = xs.find(([k, v]) => { const p = tapePrev(k); return p && Math.abs(v - p.v) / p.v > .15; });
    if (odd && !confirm(`${TAPE[odd[0]]} ${fmtNum(odd[1])} cm, lần trước ${fmtNum(tapePrev(odd[0]).v)} cm. Có đúng không?`)) return;
    S.tape = (S.tape || []).filter(x => !(dayKey(x.t) === dayKey() && xs.some(([k]) => k === x.k))).concat(xs.map(([k, v]) => ({ id: uid(), t: Date.now(), k, v })));
    foldOpen.add('tape'); save(); closeSheet(); render(); toast('Đã ghi số đo');
  },
};
$('#meFile').addEventListener('change', e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (meDraft) meRead();
  photoToJpeg(f).then(u => thumbOf(u, 320)).then(u => { if (!u) throw new Error('Không đọc được ảnh'); S.mePic = u; save(); if (meDraft) meDraft.step != null ? openSetup() : openMe(); render(); }).catch(err => toast(err.message));
});
