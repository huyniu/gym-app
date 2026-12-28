// What Niu does for the user: the jobs worth doing now, three small tasks a day with an apple as the reward,
// growing up with the user's level, and gear to wear. Drawing and moods are in js/niu.js.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).
// Data: S.niu = { read: last week of the diary opened, on: [gear worn], lv: last level shown, q: { k: day, ids }, days: { day: 1 when the apple was given } }

const niuData = () => { const o = S.niu && typeof S.niu === 'object' && !Array.isArray(S.niu) ? S.niu : (S.niu = {}); if (!Array.isArray(o.on)) o.on = []; if (!o.days || typeof o.days !== 'object') o.days = {}; return o; };
const niuApples = () => S.niu?.days && typeof S.niu.days === 'object' ? Object.keys(S.niu.days).length : 0;
const NIU_AGE = [[1, 'Nghé con'], [3, 'Trâu tơ'], [6, 'Trâu mộng']]; // from level, name
const NIU_GEAR = [['band', 2, 'Băng đầu', 'head'], ['belt', 4, 'Đai lưng', 'waist'], ['gold', 5, 'Tạ vàng', 'bar'], ['glass', 7, 'Kính đen', 'eyes'], ['medal', 8, 'Huy chương', 'neck'], ['crown', 10, 'Vương miện', 'head']]; // id, level, name, slot
const niuStageOf = lv => NIU_AGE.filter(a => lv >= a[0]).length;
const niuStill = () => WOW_OFF || matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- the jobs worth doing now, most useful first: [action, icon, title, reason, attributes] ---------- */
function niuJobs() {
  const out = [], hr = new Date().getHours(), k = logDay(), food = S.food[k] || [], add = (...x) => out.push(x);
  if (!S.profile && !S.workouts.length && !hasLog(S)) return [];
  const since = sinceBackup(), cj = cloudJob();
  if (oldHome()) add('moveOpen', 'download', 'Chuyển sang app mới', 'App đã có địa chỉ mới', ''); if (cj) add('cloud', 'user', cj[0], cj[2], '');
  if (backupDue(14)) add('exportData', 'download', 'Sao lưu dữ liệu', cloudSafe() ? 'Sức khỏe, chi tiêu, ghi chú chỉ ở máy này' : S.lastBackup ? `Bản cũ đã ${Math.floor(since)} ngày` : 'Chưa có bản nào', '');
  if (vaultDue()) add('vaultExport', 'download', 'Xuất kho ảnh', `${vaultUn.n} ảnh chỉ có ở máy này`, '');
  const dw = weekStart(dowOf(Date.now()) === 1 ? Date.now() - 3 * 864e5 : Date.now()); // the week is over: Sunday evening and Monday
  if ((dowOf(Date.now()) === 1 || (dowOf(Date.now()) === 7 && hr >= 18)) && !(S.niu?.read >= dw) && S.workouts.some(w => w.startedAt >= dw && w.startedAt < dw + 7 * 864e5)) add('diary', 'book', 'Đọc nhật ký tuần', 'Niu vừa vẽ xong', '');
  if (S.profile && food.length && hr >= 11) {
    const t = targets(S.profile), d = dayTotals(k), gap = Math.round(t.protein - d.p);
    if (gap >= 20 && d.kcal < t.kcal) add('nextMeal', 'apple', `Ăn thêm ${gap} g đạm`, 'Xem món vừa đủ', '');
  }
  if (S.profile && !food.length && hr >= 9) add('gotoFood', 'apple', 'Ghi bữa ăn', 'Hôm nay chưa ghi bữa nào', `data-k="${k}"`);
  if (!lastNight() && hr >= 4) add('sleepLog', 'moon', 'Ghi giấc ngủ', 'Đêm qua ngủ mấy tiếng?', `data-k="${k}"`);
  if (hr >= 11 && waterOf(k) < waterGoal() * Math.min(1, (hr - 6) / 15) - 400) add('water', 'drop', 'Uống một ly nước', `Mới ${fmtNum(waterOf(k) / 1000)} / ${fmtNum(waterGoal() / 1000)} lít`, 'data-v="250"');
  // a big muscle that was trained before and then forgotten
  if (S.workouts.length >= 6 && !offDay(k)) {
    const r = recovery(), m = MAJOR.filter(x => r[x].lastH != null && r[x].lastH >= 240).sort((a, b) => r[b].lastH - r[a].lastH)[0];
    if (m) add('muscle', 'pulse', `Tập lại ${MUSCLES[m].toLowerCase()}`, `Đã nghỉ ${Math.floor(r[m].lastH / 24)} ngày`, `data-m="${m}"`);
  }
  const ws = bodyLog().filter(b => b.w).pop(), wa = bodyLog().filter(b => b.waist).pop(), bp = bodyPending();
  if (S.profile && (!ws || daysAgo(ws.t) >= 3)) add('weighOpen', 'scale', 'Cân lại', ws ? `Lần trước ${Math.floor(daysAgo(ws.t))} ngày rồi` : 'Chưa cân lần nào', '');
  if (S.profile && (!wa || daysAgo(wa.t) >= 14)) add('weighOpen', 'scale', 'Đo vòng bụng', wa ? `Lần trước ${Math.floor(daysAgo(wa.t))} ngày rồi` : 'Để biết tỉ lệ mỡ', 'data-k="waist"');
  if (bp || !S.photoAt || daysAgo(S.photoAt) >= 7) add('openVault', 'camera', bp === 'review' ? 'Chấm ảnh body' : bp === 'retake' ? 'Chụp lại ảnh body' : 'Chụp ảnh body', 'Mỗi tuần một lần', '');
  const sp = (S.settings.supps || []).filter(s => !suppsOf(k).includes(s)); if (sp.length && hr >= 12) add('tab', 'check', `Uống ${sp[0]}`, 'Hôm nay chưa đánh dấu', 'data-tab="nutrition"');
  const late = dosesOf(k).filter(d => !d.on && d.t <= hhmm(Date.now())); if (late.length) add('tab', 'clock', 'Uống ' + esc(late[0].m.n), 'Lịch ' + late[0].t, 'data-tab="health"');
  const due = todosFor(k).find(t => t.d < k || t.h && t.h <= hhmm(Date.now())); if (due) add('tab', 'check', esc(due.n), 'Việc ' + (due.d < k ? 'quá hạn' : 'lúc ' + due.h), 'data-tab="desk"');
  const bill = billsDue().find(b => billDay(b, k.slice(0, 7)) <= k); if (bill) add('deskOpen', 'check', 'Trả ' + esc(bill.n), vnd(bill.v) + ', ngày ' + bill.dom, 'data-v="spend"');
  if (hr >= 20 && !moodOf(k)) add('tab', 'edit', 'Chấm ngày hôm nay', 'Tâm trạng và năng lượng', 'data-tab="life"');
  return out;
}
const niuTodo = () => Math.min(3, niuJobs().length);

/* ---------- three small tasks a day ---------- */
const NIU_Q = { // title, amount so far, share done, icon, action
  train: () => { const r = schedState()?.due; return { t: r ? `Tập ${plainName(r.name)}` : 'Xong một buổi tập', p: S.workouts.some(w => dayKey(w.startedAt) === logDay()) ? 1 : 0, i: 'barbell', a: r ? ['startRoutine', `data-id="${r.id}"`] : ['tab', 'data-tab="workout"'] }; },
  protein: () => { const t = targets(S.profile).protein, p = dayTotals(logDay()).p; return { t: `Đủ ${t} g đạm`, s: `${Math.round(p)} g`, p: p / t, i: 'apple', a: ['nextMeal', ''] }; },
  water: () => { const g = waterGoal(), w = waterOf(logDay()); return { t: `Uống ${fmtNum(g / 1000)} lít nước`, s: `${fmtNum(w / 1000)} lít`, p: w / g, i: 'drop', a: ['water', 'data-v="250"'] }; },
  meals: () => { const n = new Set((S.food[logDay()] || []).map(f => mealOf(f.t))).size; return { t: 'Ghi đủ 3 bữa', s: `${n} bữa`, p: n / 3, i: 'edit', a: ['gotoFood', `data-k="${logDay()}"`] }; },
  sleep: () => ({ t: 'Ghi giấc ngủ', p: lastNight() ? 1 : 0, i: 'moon', a: ['sleepLog', `data-k="${logDay()}"`] }),
  weigh: () => ({ t: 'Cân một lần', p: (S.body || []).some(b => b.w && b.t >= dayStart(logDay())) ? 1 : 0, i: 'scale', a: ['weighOpen', ''] }),
};
function niuQuests() { // picked once a day, so the three do not change while the day goes on
  const n = niuData(), k = logDay();
  if (n.q?.k !== k || !Array.isArray(n.q.ids)) {
    const st = schedState(), ids = [], rest = ['water', 'meals', 'sleep', 'weigh'], d = Math.round(dayStart(k) / 864e5);
    if (!offDay(k) && (st ? st.trainedToday || st.plan[st.dow] : S.workouts.length)) ids.push('train');
    if (S.profile) ids.push('protein');
    for (let i = 0; ids.length < 3; i++) ids.push(rest[(d + i) % 4]);
    n.q = { k, ids }; save();
  }
  return n.q.ids.filter(id => NIU_Q[id] && (id !== 'protein' || S.profile)).map(id => { const q = NIU_Q[id](); return { id, ...q, p: Math.min(1, q.p || 0), ok: q.p >= .995 }; });
}

/* ---------- Niu's page ---------- */
let niuShown = null; // ids of the finished tasks the open page showed last
const niuFed = () => !!niuData().days[logDay()];
function niuHtml() {
  const lv = meLevel(), jobs = niuJobs().slice(0, 3), qs = niuQuests(), all = qs.length > 0 && qs.every(q => q.ok), fed = niuFed(), on = niuData().on;
  return `<div class="sheet-h"><h3>Niu</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="nb-top">${niu(jobs.length ? 'hi' : 'idle', 'n-big', true)}<div class="nb-say">${esc(niuHome()[1])}</div></div>
    <div class="nb-lv"><b>${NIU_AGE[niuStageOf(lv.lv) - 1][1]}</b><span>Cấp ${lv.lv}</span></div><div class="me-lv" aria-hidden="true"><i style="width:${(lv.p * 100).toFixed(1)}%"></i></div>
    ${jobs.length ? `<h4>Nên làm bây giờ</h4>${jobs.map(([a, i, t, w, x]) => `<button class="nb-job" data-act="niuDo" data-do="${a}" ${x}><span class="nb-i">${ic(i)}</span><span class="grow"><b>${esc(t)}</b><small>${esc(w)}</small></span>${ic('chev')}</button>`).join('')}` : ''}
    <h4>Thử thách hôm nay</h4>${qs.map(q => `<button class="nb-q${q.ok ? ' ok' : ''}" data-q="${q.id}" ${q.ok ? 'disabled' : `data-act="niuDo" data-do="${q.a[0]}" ${q.a[1]}`}><span class="nb-c" style="--p:${(q.p * 100).toFixed(0)}">${ic(q.ok ? 'check' : q.i)}</span><span class="grow">${esc(q.t)}</span>${q.s && !q.ok ? `<small>${q.s}</small>` : ''}</button>`).join('')}
    ${fed ? '<p class="nb-fed">Niu no rồi. Mai có thử thách mới.</p>' : `<button class="cta nb-feed" data-act="niuFeed" ${all ? '' : 'disabled'}>${all ? 'Cho Niu ăn táo, +50 điểm' : `Xong cả 3 để cho Niu ăn (${qs.filter(q => q.ok).length}/3)`}</button>`}
    ${S.workouts.length ? `<button class="nb-job nb-dia" data-act="diary"><span class="nb-i">${ic('book')}</span><span class="grow"><b>Nhật ký của Niu</b><small>Truyện tranh về tuần của bạn</small></span>${ic('chev')}</button>` : ''}
    <h4>Đồ của Niu</h4><div class="nb-g">${NIU_GEAR.map(([id, l, n]) => lv.lv >= l ? `<button class="${on.includes(id) ? 'on' : ''}" data-act="niuWear" data-k="${id}" aria-pressed="${on.includes(id)}">${n}</button>` : `<button disabled>${n}<small>Cấp ${l}</small></button>`).join('')}</div>`;
}
const niuOks = () => niuQuests().filter(x => x.ok).map(x => x.id);
function openNiu() { niuShown = null; const ok = niuOks(); openSheet(`<div id="niuPage">${niuHtml()}</div>`, () => { niuShown = null; }); niuShown = ok; }
function niuRefresh() { // the page is open while something changed, for example a glass of water
  const box = $('#niuPage'); if (!box || !niuShown || $('#sheet').hidden) return;
  const was = niuShown, top = $('#sheetPanel').scrollTop; box.classList.add('still'); box.innerHTML = niuHtml(); $('#sheetPanel').scrollTop = top; niuShown = niuOks();
  for (const id of niuShown) if (!was.includes(id)) { const r = box.querySelector(`[data-q="${id}"]`); r?.classList.add('pop'); niuStars(r?.querySelector('.nb-c')); niuMood($('.n-big'), 'go', 'idle', 2600); }
}

/* ---------- growing up ---------- */
function niuPut(id, on) { // one thing per slot
  const n = niuData(), slotOf = x => NIU_GEAR.find(g => g[0] === x)?.[3], slot = slotOf(id); if (!slot) return;
  n.on = n.on.filter(x => x !== id && !(on && slotOf(x) === slot)); if (on) n.on.push(id);
}
function niuGrow() { // after anything that gives points. Silent the first time, so an old diary does not set off a row of screens
  const n = niuData(), lv = meLevel().lv, was = n.lv; if (was === lv) return;
  n.lv = lv;
  if (was == null) { if (!n.on.length) for (const g of NIU_GEAR) if (lv >= g[1] && g[0] !== 'glass') niuPut(g[0], true); save(); return; }
  if (lv < was) { save(); return; } // a workout was deleted
  const fresh = NIU_GEAR.filter(g => g[1] > was && g[1] <= lv), a = niuStageOf(was), b = niuStageOf(lv), old = [...n.on];
  fresh.forEach(g => niuPut(g[0], true)); save(); if (WOW_OFF || !niuOn()) return;
  const got = fresh.length ? `<div class="wow-sub2">Đồ mới: ${fresh.map(g => g[2].toLowerCase()).join(', ')}</div>` : '', hint = '<div class="wow-hint">Chạm để tiếp tục</div>';
  if (b > a) wowShow(`<div class="nb-evo"><span class="niu e1" data-m="idle">${niuSvg(false, a, old)}</span>${niu('up', 'e2')}<i></i></div><div class="nb-evt"><div class="wow-k">Niu lớn rồi</div><div class="wow-title">${NIU_AGE[b - 1][1]}</div><div class="wow-sub">Cấp ${lv}</div>${got}</div>${hint}`, { cls: 'wow-niu evo', onClose: () => render() });
  else wowShow(`${niu('go', 'n-wow')}<div class="wow-k">Niu lên cấp</div><div class="wow-big"><span data-count="${lv}">0</span></div>${got}${hint}`, { cls: 'wow-niu', auto: 4200, burst: true, onClose: () => render() });
}

/* ---------- effects of the page ---------- */
const niuTop = () => $('#sheetPanel').scrollTo({ top: 0, behavior: niuStill() ? 'auto' : 'smooth' }); // Niu is at the top of its page, the buttons are at the end
function niuFeedFx(from) { // the apple flies from the button to Niu's mouth
  const to = $('.n-big .n-mz'), a = from.getBoundingClientRect(), up = $('#sheetPanel').scrollTop; niuTop(); if (!to || niuStill()) return Promise.resolve();
  const b0 = to.getBoundingClientRect(), b = { x: b0.x, y: b0.y + up, width: b0.width, height: b0.height }, el = document.createElement('i'), dx = b.x + b.width / 2 - a.x - a.width / 2, dy = b.y + b.height / 2 - a.y - a.height / 2, at = (x, y, rest) => `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) ${rest}`;
  el.className = 'nb-apple'; el.innerHTML = '<svg viewBox="0 0 40 44"><circle cx="20" cy="26" r="16" fill="#ff6b5e"/><path d="M20 11q2 -8 9 -9" fill="none" stroke="#7ad17f" stroke-width="4" stroke-linecap="round"/></svg>';
  el.style.left = a.x + a.width / 2 + 'px'; el.style.top = a.y + a.height / 2 + 'px'; document.body.append(el);
  el.animate([{ transform: at(0, 0, 'scale(.4)') }, { transform: at(dx * .5 + 60, dy * .75, 'scale(1.5) rotate(-160deg)'), offset: .55 }, { transform: at(dx, dy, 'scale(.5) rotate(-340deg)') }], { duration: 850, easing: 'cubic-bezier(.4,0,.4,1)', fill: 'both' });
  return new Promise(r => setTimeout(() => { el.remove(); r(); }, 850));
}
function niuPlus(el, t) { // points rising from Niu
  const s = document.createElement('i'), r = el.getBoundingClientRect(); s.className = 'nb-plus'; s.textContent = t; s.style.left = r.x + r.width / 2 + 'px'; s.style.top = r.y + 14 + 'px'; document.body.append(s); setTimeout(() => s.remove(), 1500);
}
function niuJump(r) { // Niu leaps from where it stood to the top of its page
  const el = $('.n-big'); if (!el || niuStill()) return;
  const p = $('#sheetPanel'); p.style.animation = 'none'; const t = el.getBoundingClientRect(); p.style.animation = '';
  const x = r.x + r.width / 2 - t.x - t.width / 2, y = r.y + r.height / 2 - t.y - t.height / 2; el.style.zIndex = 5;
  el.animate([{ transform: `translate(${x}px,${y}px) scale(${r.width / t.width})` }, { transform: `translate(${x * .4}px,${Math.min(y, 0) - 40}px) scale(1.06,1.12)`, offset: .5, easing: 'ease-in' }, { transform: 'scale(1.12,.84)', offset: .8 }, { transform: 'none' }], { duration: 640, easing: 'cubic-bezier(.2,.7,.3,1)' });
}
const niuActs = {
  niu: (d, b) => { if (b.matches('.n-rest,.n-big')) { niuTap(b); return; } const r = b.getBoundingClientRect(); openNiu(); niuJump(r); },
  niuOpen: () => openNiu(),
  niuDo: (d, b) => { const f = A[d.do]; if (!f) return; if (d.do === 'water') { f({ v: d.v }, b); return; } if (d.do === 'nextMeal') foodDay = logDay(); closeSheet(); f(d, b); },
  niuWear: d => { niuPut(d.k, !niuData().on.includes(d.k)); save(); render(); niuTop(); niuMood($('.n-big'), d.k === 'gold' ? 'up' : 'go', 'idle', 2600); niuStars($('.n-big')); },
  niuFeed: async (d, b) => {
    const n = niuData(), k = logDay(); if (n.days[k] || !niuQuests().every(q => q.ok)) return;
    n.days[k] = 1; save(); b.disabled = true; await niuFeedFx(b);
    const el = $('.n-big'); if (el) { niuMood(el, 'eat'); niuStars(el); niuPlus(el, '+50'); await new Promise(r => setTimeout(r, niuStill() ? 0 : 1700)); }
    render(); niuGrow();
  },
};
