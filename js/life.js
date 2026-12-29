// The whole day on one page: training, protein, water, sleep, mood, own habits, hours since the last meal, and what goes together in the diary.
// Everything stays on the phone. Mood, notes and habits are not sent to the AI.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

let lifeK = null; // the day shown; null = today
const lifeDay = () => lifeK || logDay();
const MOODS = ['Tệ', 'Kém', 'Thường', 'Tốt', 'Tuyệt'], POWER = ['Kiệt', 'Mệt', 'Thường', 'Khỏe', 'Sung'];
const HABIT_IDEAS = ['Đi bộ 20 phút', 'Đọc sách', 'Giãn cơ', 'Không uống ngọt', 'Không rượu bia', 'Ngồi thiền', 'Tắt màn hình trước 23 giờ', 'Ăn rau hai bữa', 'Học ngoại ngữ', 'Ra nắng buổi sáng'];
const habits = () => Array.isArray(S.habits) ? S.habits : [];
const habitDone = (id, k) => !!S.habitLog?.[k]?.includes(id);
const moodOf = k => S.mood?.[k] || null;
// days in a row up to today; today itself may still be open
function habitRun(id, k = logDay()) { let n = 0; if (!habitDone(id, k)) k = addDays(k, -1); while (habitDone(id, k)) { n++; k = addDays(k, -1); } return n; }
const habitWk = (id, k) => { const ws = weekStart(dayStart(k) + 432e5); let n = 0; for (let i = 0; i < 7; i++) if (habitDone(id, dayKey(ws + (i * 24 + 12) * 36e5))) n++; return n; }; // times in the week of that day
const habitOk = (h, k) => habitDone(h.id, k) || !!h.w && habitWk(h.id, k) >= h.w;
function habitSay(h, k) {
  if (!h.w) { const r = habitRun(h.id, k); return r > 1 ? r + ' ngày liền' : ''; }
  const n = habitWk(h.id, k); let r = n >= h.w ? 1 : 0; for (let d = addDays(k, -7); habitWk(h.id, d) >= h.w; d = addDays(d, -7)) r++; return `${n}/${h.w} lần tuần này${r > 1 ? `, ${r} tuần liền` : ''}`;
}
function habitTick(id, k) {
  S.habitLog = S.habitLog || {}; const l = (S.habitLog[k] || []).slice(), i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.push(id);
  if (l.length) S.habitLog[k] = l; else delete S.habitLog[k]; save(); render();
}
function moodSet(k, f, v) { // the same button again takes it back
  S.mood = S.mood || {}; const m = { ...S.mood[k] }; if (m[f] === v || v === '') delete m[f]; else m[f] = v;
  if (Object.keys(m).length) S.mood[k] = m; else delete S.mood[k]; save();
}

/* ---------- hours since the last meal ---------- */
function lastMealT(now = Date.now()) { let t = 0; for (let i = 0; i < 3 && !t; i++) for (const f of S.food?.[addDays(dayKey(now), -i)] || []) if (f.t <= now && f.t > t) t = f.t; return t || null; }
const fastH = () => S.settings.fastH || 0;
function fastRow() {
  const t = lastMealT(), h = fastH(), ms = t ? Date.now() - t : 0, m = Math.floor(ms / 6e4), left = h * 60 - m;
  return `<button class="rk-b" data-act="fastOpen">${li('clock')}<span class="grow">Từ bữa cuối<small>${!t ? 'Chưa ghi bữa nào' : !h ? 'Lúc ' + hhmm(t) : left > 0 ? `Đủ ${h} giờ lúc ${hhmm(t + h * 36e5)}` : `Đã đủ ${h} giờ`}</small></span>${t ? `<b>${fmtHM(m)}</b>` : ''}${ic('chev')}</button>${t && h ? `<div class="lf-bar" aria-hidden="true"><i style="width:${Math.min(100, m / h / 60 * 100).toFixed(1)}%"></i></div>` : ''}`;
}
function openFast() {
  openSheet(`<div class="sheet-h"><h3>Giờ nhịn ăn</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <p class="rk-tip">App tự tính từ bữa cuối bạn ghi. Chọn mốc nếu bạn ăn theo khung giờ.</p>
    <div class="seg">${[[0, 'Không đặt'], [12, '12 giờ'], [14, '14 giờ'], [16, '16 giờ']].map(([v, l]) => `<button class="${fastH() === v ? 'on' : ''}" data-act="fastSet" data-v="${v}">${l}</button>`).join('')}</div>
    <p class="rk-tip">Nhịn ăn không tự làm giảm mỡ nhanh hơn. Khi cùng ăn ít calo như nhau, ăn theo khung giờ giảm cân không khác rõ sau 12 tháng. Đang bệnh, đang dùng thuốc hoặc từng rối loạn ăn uống thì hỏi bác sĩ trước.</p>
    <a class="rk-s" href="https://pubmed.ncbi.nlm.nih.gov/35443107/" target="_blank" rel="noopener"><span class="grow"><b>Liu 2022</b>139 người béo phì, 12 tháng</span>${ic('chev')}</a>`);
}

/* ---------- habits ---------- */
function openHabit(id) {
  const h = habits().find(x => x.id === id), have = new Set(habits().map(x => fold(x.n)));
  openSheet(`<div class="sheet-h"><h3>${h ? 'Sửa thói quen' : 'Thêm thói quen'}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <input id="hbN" maxlength="40" placeholder="Tên thói quen" aria-label="Tên thói quen" value="${h ? esc(h.n) : ''}" autocomplete="off">
    <label for="hbW">Bao lâu một lần</label><select id="hbW"><option value="">Mỗi ngày</option>${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}"${h?.w === n ? ' selected' : ''}>${n} lần một tuần</option>`).join('')}</select>
    <button class="btn primary big mt" data-act="habitSave" data-id="${h ? esc(h.id) : ''}">Lưu</button>${h ? habitWeeks(h.id) : ''}
    ${h ? `<button class="text-btn" data-act="habitDel" data-id="${esc(h.id)}" style="color:var(--danger)">Bỏ thói quen này</button>`
      : `<h4 class="sw-h">Gợi ý</h4><div class="lf-ideas">${HABIT_IDEAS.filter(n => !have.has(fold(n))).map(n => `<button class="chip" data-act="habitAdd" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>`}`);
}
function habitAdd(n, id, w) {
  n = String(n || '').trim().slice(0, 40); if (!n) { toast('Nhập tên thói quen trước'); return; }
  if (habits().some(x => x.id !== id && fold(x.n) === fold(n))) { toast('Đã có thói quen này'); return; }
  const h = habits().find(x => x.id === id); if (h) { h.n = n; if (w) h.w = w; else delete h.w; } else S.habits = [...habits(), { id: uid(), n, from: dayKey(), ...(w ? { w } : {}) }];
  save(); closeSheet(); render();
}

/* ---------- what goes together ----------
   For each thing done or not done in a day: is mood or energy different on those days? Both sides need 6 days,
   the gap at least 0.4 points and twice its own uncertainty. It shows what goes together, not what causes what. */
function lifeLinks(days = 90) {
  const p = S.profile ? targets(S.profile).protein : 0, trained = new Set(S.workouts.map(w => dayKey(w.startedAt))), ks = Array.from({ length: days }, (_, i) => addDays(dayKey(), -i)).filter(k => moodOf(k)), first = habits().map(h => [h.id, Object.keys(S.habitLog || {}).filter(k => habitDone(h.id, k)).sort()[0]]);
  const F = [['ngủ từ 7 tiếng', k => S.sleep?.[k] ? sleepMin(S.sleep[k]) >= 420 : null], ['có tập', k => trained.has(k)], [`đi từ ${fmtNum(stepGoal())} bước`, k => stepsOf(k) ? stepsOf(k) >= stepGoal() : null], ['uống đủ nước', k => waterOf(k) ? waterOf(k) >= waterGoal() : null],
    ...(p ? [['ăn đủ đạm', k => S.food?.[k]?.length ? dayTotals(k).p >= p * .95 : null]] : []), ...habits().map(h => [`có “${h.n}”`, k => { const f = first.find(x => x[0] === h.id)[1]; return f && k >= f ? habitDone(h.id, k) : null; }])];
  const st = l => { const m = l.reduce((a, v) => a + v, 0) / l.length; return [m, Math.max(.1, l.reduce((a, v) => a + (v - m) ** 2, 0) / (l.length - 1)) / l.length]; }, out = [];
  for (const [n, f] of F) for (const [o, l] of [['m', 'tâm trạng'], ['e', 'năng lượng']]) {
    const a = [], b = []; for (const k of ks) { const v = moodOf(k)[o], y = f(k); if (v && y != null) (y ? a : b).push(v); }
    if (a.length < 6 || b.length < 6) continue; const [ma, va] = st(a), [mb, vb] = st(b), d = ma - mb, z = Math.abs(d) / Math.sqrt(va + vb);
    if (Math.abs(d) >= .4 && z >= 2) out.push({ n, l, a: ma, b: mb, d, z, days: a.length + b.length });
  }
  return out.sort((x, y) => y.z - x.z).slice(0, 4);
}
function linksHtml() {
  const l = lifeLinks(), n = Object.values(S.mood || {}).filter(m => m.m || m.e).length, f = v => v.toFixed(1).replace('.', ',');
  if (!l.length) return n < 14 ? `<div class="lk"><b>${n}<small>/14 ngày</small></b><p>Chấm tâm trạng đủ 14 ngày, app sẽ tìm việc nào đi cùng ngày vui, ngày khỏe.</p><div class="lk-b" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div></div>` : '<p class="rk-tip">Chưa thấy điều gì khác rõ. Cứ ghi tiếp.</p>';
  return l.map(x => `<div class="lf-l"><p>Ngày ${esc(x.n)}, ${x.l} ${x.d > 0 ? 'cao' : 'thấp'} hơn</p><b>${f(x.a)}<small>ngày khác ${f(x.b)}</small></b></div>`).join('') + '<p class="rk-tip">Thang 5 điểm. Hai việc hay đi cùng nhau, chưa chắc việc này gây ra việc kia.</p>';
}

/* ---------- a year of days ---------- */
let myF = 'm', myY = 0;
function openMoodYear() {
  const y = myY || +dayKey().slice(0, 4), L = myF === 'm' ? MOODS : POWER, V = {}, dow = Array.from({ length: 7 }, () => []), cnt = [0, 0, 0, 0, 0], ys = Object.keys(S.mood || {}).map(k => +k.slice(0, 4)).filter(Boolean), min = Math.min(+dayKey().slice(0, 4), ...ys);
  for (const [k, m] of Object.entries(S.mood || {})) if (k.startsWith(y + '-') && m[myF] >= 1 && m[myF] <= 5) { V[k] = m[myF]; dow[dowOf(dayStart(k) + 432e5) - 1].push(m[myF]); cnt[m[myF] - 1]++; }
  const n = Object.keys(V).length, avg = dow.map(l => l.length >= 3 ? meanOf(l) : 0), hi = Math.max(...avg);
  openSheet(`<div class="sheet-h"><h3>Năm ${y}</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="seg">${[['m', 'Tâm trạng'], ['e', 'Năng lượng']].map(([f, l]) => `<button class="${myF === f ? 'on' : ''}" aria-pressed="${myF === f}" data-act="moodYear" data-f="${f}">${l}</button>`).join('')}</div>
    <div class="my-g" role="img" aria-label="${n} ngày đã chấm">${Array.from({ length: 12 }, (_, m) => `<div><span>${m + 1}</span>${Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, d) => `<i class="q${V[`${y}-${String(m + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`] || 0}"></i>`).join('')}</div>`).join('')}</div>
    <div class="my-l">${L.map((l, i) => `<span><i class="q${i + 1}"></i>${l}<b>${cnt[i]}</b></span>`).join('')}</div>
    ${avg.filter(Boolean).length > 4 ? `<h4 class="sw-h">Trung bình theo thứ</h4><div class="mr-w">${avg.map((v, i) => `<div><i style="height:${Math.max(4, Math.round(v / 5 * 60))}px" class="${v && v === hi ? 'on' : ''}"></i><b>${v ? fmtNum(Math.round(v * 10) / 10) : '–'}</b><span>${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][i]}</span></div>`).join('')}</div>` : ''}
    <div class="row gap mt">${y > min ? `<button class="btn" data-act="moodYear" data-y="${y - 1}">${ic('back')} ${y - 1}</button>` : ''}${y < +dayKey().slice(0, 4) ? `<button class="btn" data-act="moodYear" data-y="${y + 1}">${y + 1} ${ic('chev')}</button>` : ''}</div>`);
}

/* ---------- the page ---------- */
// five faces for the mood, five fillings of a battery for the energy
const FACE = ['M8 16.4c2-2.6 6-2.6 8 0', 'M8.6 15.8c2-1.4 4.8-1.4 6.8 0', 'M8.6 15.2h6.8', 'M8.6 14.6c2 1.6 4.8 1.6 6.8 0', 'M7.6 13.8c1.4 4.2 7.4 4.2 8.8 0z'];
const moodPic = (f, i) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${f === 'm' ? `<circle cx="12" cy="12" r="9.2"/><path d="M9 9.6v.6M15 9.6v.6"/><path d="${FACE[i]}"/>` : `<rect x="2.5" y="7" width="17" height="10" rx="3"/><path d="M22 10.8v2.4"/><rect x="5" y="9.5" width="${(i + 1) * 2.4}" height="5" rx="1" fill="currentColor" stroke="none"/>`}</svg>`;
function lifeCells(k) {
  const w = S.workouts.filter(x => dayKey(x.startedAt) === k), due = k === dayKey() && !w.length ? schedState()?.plan[dowOf(Date.now())] : null, p = S.profile ? targets(S.profile).protein : 0, pr = Math.round(dayTotals(k).p), s = sleepMin(S.sleep?.[k]), sg = sleepGoal().h * 60, wa = waterOf(k), wg = waterGoal();
  const c = (act, i, l, v, sub, r) => `<button class="lf-c${r >= 1 ? ' ok' : ''}" ${act}${act.includes('lifeWater') ? ' aria-label="Uống thêm 250 ml nước"' : ''}><span>${ic(i)}${l}</span><b>${v}</b><small>${sub}</small><i aria-hidden="true"><u style="width:${(Math.min(1, r || 0) * 100).toFixed(1)}%"></u></i></button>`;
  return `<div class="lf-g">${c(due ? `data-act="startRoutine" data-id="${due.id}"` : w.length ? `data-act="openDay" data-k="${k}"` : 'data-act="tab" data-tab="workout"', 'barbell', 'Tập', w.length ? Math.round(w.reduce((a, x) => a + x.endedAt - x.startedAt, 0) / 6e4) + ' phút' : due ? 'Chưa tập' : 'Nghỉ', w.length ? esc(plainName(w[0].name)) : due ? esc(plainName(due.name)) : 'Không có buổi', w.length ? 1 : 0)}
    ${c(`data-act="gotoFood" data-k="${k}"`, 'apple', 'Đạm', pr + ' g', p ? `trong ${p} g` : 'Chưa đặt mục tiêu', p ? pr / p : 0)}
    ${c('data-act="lifeWater"', 'drop', 'Nước' + ic('plus'), fmtNum(wa / 1000) + ' lít', `trong ${fmtNum(wg / 1000)} lít`, wa / wg)}
    ${c(`data-act="sleepLog" data-k="${k}"`, 'moon', 'Ngủ', s ? fmtHM(s) : 'Chưa ghi', `nên ${fmtHM(sg)}`, s / sg)}</div>`;
}
function viewLife() {
  const k = lifeDay(), m = moodOf(k) || {}, H = habits(), wk = Array.from({ length: 7 }, (_, i) => addDays(k, i - 6)), pick = (f, L, t) => `<div class="ck-r" role="group" aria-label="${t}"><p>${t}</p>${L.map((l, i) => `<button class="${m[f] === i + 1 ? 'on' : ''}" aria-pressed="${m[f] === i + 1}" data-act="mood" data-f="${f}" data-v="${i + 1}"><i>${moodPic(f, i)}</i>${l}</button>`).join('')}</div>`, dt = deskToday(k), now = k >= logDay();
  return `<div class="lf"><div class="lf-d"><button class="icon" data-act="lifeGo" data-d="-1" aria-label="Ngày trước">${ic('back')}</button><b>${capFirst(dayLabel(k))}</b><button class="icon nx" data-act="lifeGo" data-d="1" aria-label="Ngày sau"${k === dayKey() ? ' disabled' : ''}>${ic('chev')}</button></div>
    ${k >= logDay() ? quickBox() : ''}${lifeCells(k)}
    <h2 class="lf-h">Bạn thấy thế nào<button class="link" data-act="moodYear">Cả năm</button></h2>
    <div class="gp ck">${pick('m', MOODS, 'Tâm trạng')}${pick('e', POWER, 'Năng lượng')}
    <textarea id="lifeN" rows="2" maxlength="1000" placeholder="Ghi vài dòng về hôm nay" aria-label="Ghi chép trong ngày">${esc(m.n || '')}</textarea></div>
    ${dt[0]}
    ${dosesOf(k).length ? `<h2 class="lf-h">Thuốc<span>${dosesOf(k).filter(d => d.on).length}/${dosesOf(k).length}</span></h2>${grp(doseRows(k))}` : ''}
    <h2 class="lf-h">Thói quen${H.length ? `<span>${H.filter(h => habitOk(h, k)).length}/${H.length}</span>` : ''}</h2>
    ${grp(H.map(h => { const on = habitDone(h.id, k); return `<div class="lf-r"><button class="lf-t${on ? ' on' : ''}" data-act="habitTick" data-id="${esc(h.id)}" aria-pressed="${on}" aria-label="${esc(h.n)}">${ic('check')}</button><button class="grow" data-act="habitOpen" data-id="${esc(h.id)}">${esc(h.n)}<small>${habitSay(h, k)}</small></button><span class="lf-w" aria-hidden="true">${wk.map(d => `<i class="${habitDone(h.id, d) ? 'on' : ''}"></i>`).join('')}</span></div>`; }).join('') + addRow('habitOpen', 'Thêm thói quen', H.length ? '' : 'Đọc sách, đi bộ, ngủ sớm'))}
    <h2 class="lf-h">Trong ngày</h2>${grp(stepRow(k) + (now ? fastRow() : '') + dt[1] + (now ? healthRow() : '') + `<button class="rk-b" data-act="openDay" data-k="${k}">${li('calendar')}<span class="grow">Xem hết ngày này</span>${ic('chev')}</button>`)}
    ${now ? calmRow() : ''}
    <h2 class="lf-h">Điều gì hợp với bạn</h2>${grp(linksHtml())}</div>`;
}
// the way in from More
function lifeTile() {
  const k = logDay(), H = habits(), n = H.filter(h => habitOk(h, k)).length, m = moodOf(k), days = Array.from({ length: 7 }, (_, i) => addDays(k, i - 6));
  if (H.length) return `<button class="tl w" ${go('life')} aria-label="Thói quen, hôm nay xong ${n}/${H.length}"><span class="tl-h">Thói quen, 7 ngày${tileUp}</span><span class="hb7">${H.slice(0, 4).map(h => `<span>${esc(h.n)}</span><span>${days.map((d, i) => `<i class="${habitDone(h.id, d) ? 'on' : ''}${i === 6 ? ' td' : ''}"></i>`).join('')}</span>`).join('')}</span>${H.length > 4 ? `<span class="tl-f">Còn ${H.length - 4} thói quen nữa</span>` : ''}</button>`;
  return `<button class="tl w lf-tl" ${go('life')}><span class="grow"><b>Hôm nay</b><small>${['Thói quen', m?.m ? 'tâm trạng ' + MOODS[m.m - 1].toLowerCase() : 'chưa chấm tâm trạng'].join(', ')}</small></span>${tileUp}</button>`;
}
// what the calendar shows for a day
const lifeBits = k => { const m = moodOf(k), h = habits().filter(x => habitDone(x.id, k)); return [...(stepsOf(k) ? [`<b>${fmtNum(stepsOf(k))}</b> bước`] : []), ...(m?.m ? [`Tâm trạng <b>${MOODS[m.m - 1].toLowerCase()}</b>`] : []), ...(m?.e ? [`Năng lượng <b>${POWER[m.e - 1].toLowerCase()}</b>`] : []), ...(h.length ? [`Thói quen: <b>${h.map(x => esc(x.n)).join(', ')}</b>`] : []), ...(m?.n ? [esc(m.n)] : [])]; };

const lifeActs = {
  lifeGo: d => { const k = addDays(lifeDay(), +d.d); if (k > dayKey()) return; lifeK = k === logDay() ? null : k; render(); },
  lifeWater: () => { const k = lifeDay(); S.water = S.water || {}; S.water[k] = waterOf(k) + 250; save(); render(); toast('Thêm 250 ml', 4000, () => { S.water[k] = Math.max(0, waterOf(k) - 250); save(); render(); }); },
  mood: d => { moodSet(lifeDay(), d.f, +d.v); render(); },
  habitTick: d => habitTick(d.id, lifeDay()),
  habitOpen: d => openHabit(d.id),
  habitAdd: d => habitAdd(d.n, null, +$('#hbW')?.value || 0),
  moodYear: d => { if (d.f) myF = d.f; else myY = d.y ? +d.y : 0; openMoodYear(); },
  habitSave: d => habitAdd($('#hbN').value, d.id, +$('#hbW').value || 0),
  habitDel: d => { closeSheet(); dropUndo(() => S.habits, habits().findIndex(h => h.id === d.id), 'Đã bỏ thói quen'); },
  fastOpen: () => openFast(),
  fastSet: d => { S.settings.fastH = +d.v; save(); render(); openFast(); },
};
document.addEventListener('input', e => { if (e.target.id === 'lifeN') moodSet(lifeDay(), 'n', e.target.value.trim() ? e.target.value : ''); });
