// Actions (A), event listeners and startup.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

$('#restRing').innerHTML = ic('clock');
setInterval(tick, 250);

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && vault.key) vaultAutoLock(); if (document.visibilityState === 'visible') { requestWake(); tick(); if ($('#sheet').hidden) eveningCheck(false); } });

// a number that was typed but cannot be right (725 for 72,5) is named; before, it was dropped without a word
const bodyBad = (w, waist, neck, hip) => { const x = [['Cân nặng', w, 30, 250, 'kg'], ['Vòng bụng', waist, 40, 200, 'cm'], ['Vòng cổ', neck, 20, 70, 'cm'], ['Vòng mông', hip, 50, 200, 'cm']].find(([, v, a, b]) => v && !(v >= a && v <= b)); if (x) toast(`${x[0]} từ ${x[2]} đến ${x[3]} ${x[4]}, kiểm tra lại`, 3500); return !!x; };
const savedAgain = () => { if (!$('#sheet').hidden) openSavedFoods(); }; // the list is open: draw it again
const A = {
  recGo: d => { closeSheet(); recMode = d.v; recSel = null; recIn = 0; recSim = null; setsWeek = null; A.tab({ tab: 'recovery' }); },
  tab: d => {
    if (tab === 'edit' && d.tab !== 'edit') { if (JSON.stringify(editW) !== editOrig && !confirm('Bỏ các thay đổi chưa lưu?')) return; editW = null; }
    if (d.tab === 'life' && tab !== 'life') lifeK = null;
    homePick = null; if (SUB.includes(d.tab) && !d.back && tab !== 'edit' && tab !== d.tab) backFrom[d.tab] = tab;
    document.body.classList.remove('finding'); if (d.tab === 'progress' && !d.back) progEx = null; recIn = 0; recSim = null; tab = d.tab; render(); window.scrollTo(0, 0);
  },
  editWorkout: d => {
    const w = S.workouts.find(x => x.id === d.id); if (!w) return;
    editW = JSON.parse(JSON.stringify(w));
    editW._dur = String(Math.max(1, Math.round((w.endedAt - w.startedAt) / 6e4)));
    editW.exercises.forEach(e => e.sets.forEach(s => { s.w = String(s.w); s.r = String(s.r); s.done = true; }));
    editOrig = JSON.stringify(editW); tab = 'edit'; render(); window.scrollTo(0, 0);
  },
  cancelEdit: () => { if (JSON.stringify(editW) !== editOrig && !confirm('Bỏ các thay đổi chưa lưu?')) return; const id = editW.id; editW = null; tab = 'history'; openId = id; render(); },
  saveEdit: () => {
    const exs = editW.exercises.map(e => ({ name: e.name, ...(e.ss ? { ss: e.ss } : {}), ...(e.reps ? { reps: e.reps } : {}), ...(e.rest ? { rest: e.rest } : {}),
      sets: e.sets.map(s => ({ w: num(s.w), r: num(s.r), ...(s.type ? { type: s.type } : {}), ...(s.rir != null ? { rir: s.rir } : {}), ...(s.rs ? { rs: s.rs } : {}), ...(s.g != null ? { g: s.g } : {}) })).filter(s => s.r > 0) })).filter(e => e.sets.length);
    if (!exs.length) { toast('Cần ít nhất 1 hiệp có số reps'); return; }
    if (!isFinite(editW.startedAt) || editW.startedAt > Date.now()) { toast('Ngày giờ bắt đầu không hợp lệ'); return; }
    const dur = num(editW._dur); if (dur < 1 || dur > 600) { toast('Thời lượng phải từ 1 đến 600 phút'); return; }
    const note = (editW.note || '').trim();
    const w = { id: editW.id, name: editW.name.trim() || 'Buổi tập', startedAt: editW.startedAt, endedAt: editW.startedAt + dur * 6e4, exercises: exs,
      ...(note ? { note } : {}), ...(editW.plan ? { plan: editW.plan } : {}), ...(editW.routineId ? { routineId: editW.routineId } : {}),
      ...(editW.ai ? { ai: editW.ai } : {}), ...(editW.ready ? { ready: editW.ready } : {}), ...(editW.quick ? { quick: true } : {}), ...(editW.easy ? { easy: true } : {}) };
    S.workouts = (S.workouts.some(x => x.id === w.id) ? S.workouts.map(x => x.id === w.id ? w : x) : [...S.workouts, w]).sort((a, b) => b.startedAt - a.startedAt);
    if (S.lastActive?.id === w.id) S.lastActive = null; // reopening would lose the edit
    recomputePRs(); save(); editW = null; tab = 'history'; openId = w.id; render(); window.scrollTo(0, 0); toast('Đã lưu thay đổi');
  },
  delSetAt: d => { const ex = target().exercises[+d.i]; if (ex.sets.length > 1) dropUndo(() => ex.sets, +d.j, 'Đã xóa hiệp'); else toast('Mỗi bài cần ít nhất 1 hiệp (hoặc xóa cả bài)'); },
  startEmpty: () => startFrom('Buổi tập ' + new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }), []),
  startRoutine: d => { const r = routineBy(d.id); if (r) openReady(r.name, r.exercises, { routineId: r.id }); },
  startSplit: d => { const sp = SPLITS[d.k]; if (sp) openReady(sp.name, sp.ex.map(name => ({ name, sets: 3 })), {}); },
  addExercise: () => openPicker(name => { target().exercises.push({ name, sets: newSets(lastSets(name)?.length || 3) }); save(); render(); window.scrollTo(0, document.body.scrollHeight); }, undefined, target().exercises, tab !== 'edit'),
  undo: () => { const f = toastUndo; toastUndo = null; $('#toast').classList.remove('show', 'act'); if (f) f(); },
  removeEx: d => { const w = target(), ex = w.exercises[+d.i]; dropUndo(() => w.exercises, +d.i, `Đã xóa ${exTitle(ex.name)}`, () => { focusEx = null; }); },
  moveEx: d => { const i = +d.i, a = target().exercises; [a[i - 1], a[i]] = [a[i], a[i - 1]]; focusEx = null; save(); render(); },
  addSet: d => { const ex = target().exercises[+d.i], p = ex.sets[ex.sets.length - 1]; ex.sets.push({ w: p ? p.w : '', r: p ? p.r : '', done: tab === 'edit' }); save(); render(); },
  delSet: d => { const ex = target().exercises[+d.i]; if (ex.sets.length > 1) dropUndo(() => ex.sets, ex.sets.length - 1, 'Đã xóa hiệp'); },
  toggleSet: d => {
    const i = +d.i, j = +d.j, ex = S.active.exercises[i], s = ex.sets[j];
    if (!s.done) {
      if (holdRun && holdRun.i === i && holdRun.j === j) { if (s.r === '') s.r = String(Math.max(1, holdSec())); holdRun = null; }
      const last = lastSets(ex.name), p = last && (last[j] || last[last.length - 1]);
      if (s.w === '' && p) s.w = String(setVal(ex, j, 'w')); // exactly what the row shows, also in a light week
      if (s.r === '' && p) s.r = String(setVal(ex, j, 'r'));
      if (s.r === '' || num(s.r) <= 0) { toast(isCardio(ex.name) ? 'Nhập số phút trước nhé' : isTimed(ex.name) ? 'Nhập số giây trước nhé' : 'Nhập số reps trước nhé'); return; }
      const w = num(s.w), maxW = bestOf(ex.name).maxW;
      if (!isCardio(ex.name) && !isTimed(ex.name) && s.type !== 'w' && (w > 300 && w > maxW || (maxW > 0 && w > maxW * 1.6 && w > maxW + 10)) && !confirm(`${fmtNum(w)} kg cho ${exTitle(ex.name)}${maxW ? ` (cao nhất trước đây ${fmtNum(maxW)} kg)` : ''}. Có đúng không?`)) return;
      if (!isCardio(ex.name) && !isTimed(ex.name) && num(s.r) > 100 && !confirm(`${fmtNum(num(s.r))} reps cho ${exTitle(ex.name)}. Có đúng không?`)) return;
      const rs = restTook(S.active, i, j); if (rs) s.rs = rs; else delete s.rs;
      s.done = true; S.active.lastAt = Date.now(); S.active.lastMs = activeMs(S.active); S.active.lastSet = { i, j }; s.g = setGrade(ex, j)?.score;
      // Superset: if another exercise in the same superset still needs this round, jump to it without resting yet.
      let jumped = false;
      if (ex.ss) {
        const partnerIdx = S.active.exercises.findIndex((o, k) => k !== i && o.ss === ex.ss && o.sets.some(x => !x.done) && (k > i ? o.sets.filter(x => x.done).length < ex.sets.filter(x => x.done).length : o.sets.filter(x => x.done).length < ex.sets.filter(x => x.done).length - 1));
        if (partnerIdx >= 0) { focusEx = partnerIdx; jumped = true; toast(`Tiếp: ${exTitle(S.active.exercises[partnerIdx].name)}`); }
      }
      if (!jumped && !isCardio(ex.name)) startRest(s.type === 'w' ? Math.min(60, ex.rest || S.settings.rest) : (ex.rest || S.settings.rest));
      if (!jumped && ex.sets.every(x => x.done) && focusEx === i) focusEx = null;
      if (ex.sets.every(x => x.done) && !isCardio(ex.name) && !isTimed(ex.name) && workSets(ex.sets).length) setTimeout(() => openExGrade(i), 250);
    } else { s.done = false; delete s.rs; }
    save(); render();
  },
  cycleSetType: d => {
    const ex = target().exercises[+d.i], s = ex.sets[+d.j], order = ['', 'w', 'd', 'f'];
    s.type = order[(order.indexOf(s.type || '') + 1) % order.length];
    if (s.done && S.active && target() === S.active) s.g = setGrade(ex, +d.j)?.score;
    save(); render(); toast(`Loại hiệp: ${(SET_TYPES[s.type] || SET_TYPES[''])[1]}`);
  },
  holdToggle: d => {
    const i = +d.i, j = +d.j, ex = S.active.exercises[i];
    if (holdRun && holdRun.i === i && holdRun.j === j) {
      ex.sets[j].r = String(Math.max(1, holdSec())); holdRun = null; save(); render();
    } else { holdRun = { i, j, start: Date.now() }; render(); }
  },
  restAdj: d => { restEnd += +d.d * 1000; restTotal = Math.max(1, restTotal + +d.d); if (restEnd <= Date.now()) stopRest(); else { persistRest(); tick(); } },
  restSkip: () => stopRest(),
  restMin: d => { restMin = !!d.v; swapAbot(); },
  homePick: d => { homePick = +d.v; render(); },
  cancelWorkout: () => { if (confirm('Hủy buổi tập này? Dữ liệu buổi này sẽ không được lưu.')) { const a = S.active; closeSheet(); S.active = null; restEnd = 0; holdRun = null; save(); releaseWake(); render(); toast('Đã hủy buổi tập', 6000, () => { if (S.active) return; S.active = a; save(); requestWake(); render(); }); } },
  oddOpen: () => openOdd(),
  oddOk: d => { S.oddOk = [...(S.oddOk || []), d.k].slice(-300); save(); render(); openOdd(); },
  oddDur: d => { const w = S.workouts.find(x => x.id === d.id); if (!w) return; const was = w.endedAt; w.endedAt = w.startedAt + +d.v * 6e4; save(); render(); openOdd(); toast(`Đã đặt ${d.v} phút`, 6000, () => { w.endedAt = was; save(); render(); if (!$('#sheet').hidden) openOdd(); }); },
  goOn: () => { const a = S.active; if (!a) return; resumeAt(a, a.lastMs || 0); closeSheet(); save(); requestWake(); tab = 'workout'; render(); },
  reopen: d => { reopenWorkout(d.id); },
  finishWorkout: d => {
    const a = S.active; if (!a) return;
    const exs = a.exercises.map(e => ({ name: e.name, sets: e.sets.filter(s => s.done).map(s => ({ w: num(s.w), r: num(s.r), ...(s.type ? { type: s.type } : {}), ...(s.rir != null ? { rir: s.rir } : {}), ...(s.rs ? { rs: s.rs } : {}) })), ...(e.skipped ? { skipped: true } : {}), ...(e.ss ? { ss: e.ss } : {}) })).filter(e => e.sets.length);
    if (!exs.length) { if (confirm('Chưa có hiệp nào được tick ✓. Hủy buổi tập?')) { S.active = null; restEnd = 0; holdRun = null; save(); releaseWake(); render(); } return; }
    const left = a.exercises.reduce((n, e) => n + (e.skipped ? 0 : e.sets.filter(s => !s.done).length), 0);
    if (left && !d?.force && !confirm(`Còn ${left} hiệp chưa tập. Kết thúc luôn?`)) return;
    const prs = exs.filter(e => { const b = bestOf(e.name), ws = workSets(e.sets); return !isCardio(e.name) && !isTimed(e.name) && ws.length && b.maxW > 0 && Math.max(...ws.map(s => s.w)) > b.maxW; }).map(e => e.name);
    const note = (a.note || '').trim(), ms = Math.max(6e4, sessionMs(a)), cut = activeMs(a) - ms > 6e4; if (d?.force) closeSheet();
    const w = { id: uid(), name: a.name.trim() || 'Buổi tập', startedAt: a.startedAt, endedAt: a.startedAt + ms, exercises: exs, prs,
      ...(note ? { note } : {}), plan: a.exercises.map(e => ({ name: e.name, sets: e.sets.length, ...(e.reps ? { reps: e.reps } : {}) })), ...(a.routineId ? { routineId: a.routineId } : {}), ...(a.deload ? { easy: true } : {}), ...(a.ready ? { ready: a.ready } : {}), ...(a.quick ? { quick: true } : {}) };
    S.lastActive = { id: w.id, t: Date.now(), ms, txt: JSON.stringify(a) }; if (cut) setTimeout(() => toast(`Tính thời gian tới hiệp cuối: ${Math.round(ms / 6e4)} phút`, 4000), 900);
    S.workouts.unshift(w); S.active = null; restEnd = 0; holdRun = null; save(); releaseWake();
    tab = 'history'; openId = w.id; render(); window.scrollTo(0, 0);
    // Show the workout page; when not started from a routine, it also offers to save it as one.
    const plan = a.exercises.map(e => ({ name: e.name, sets: e.sets.length }));
    const offer = !a.routineId && !S.routines.some(r => r.name.toLowerCase() === w.name.toLowerCase());
    routineOffer = offer ? { name: w.name, exercises: plan } : null;
    workPage(w, { done: true, offer });
  },
  saveOffer: () => { if (!routineOffer) return; draft = { id: null, ...routineOffer }; routineOffer = null; renderRoutineSheet(); },
  histMore: () => histMore(), histMode: d => { histMode = d.v === 'list' ? 'list' : 'cal'; if (d.v !== 'list') calMode = d.v; render(); },
  histPR: () => { histPR = !histPR; render(); },
  menuEat: d => menuEat(+d.m),
  copyMeal: d => copyMeal(d.m),
  aiPlanOpen: () => { aiWarm(); if (!aiPlanDraft.mine) Object.assign(aiPlanDraft, { mine: true, ...(me().equip ? { eq: me().equip } : {}), ...(me().min ? { min: me().min } : {}) }); openAiPlan(); },
  aiPlanOpt: d => { aiPlanDraft[d.k] = d.k === 'days' || d.k === 'min' ? +d.v : d.v; aiPlanDraft.result = null; openAiPlan(); },
  aiPlanRun: () => aiPlanRun(),
  aiPlanSave: () => aiPlanSave(),
  calNav: d => { const n = new Date(), c = calM || new Date(n.getFullYear(), n.getMonth(), 1); calM = new Date(c.getFullYear(), c.getMonth() + +d.v, 1); render(); },
  calDay: d => openDay(d.k),
  calWeek: d => { calW = (calW ?? weekStart()) + +d.v * 7 * 864e5; if (calW >= weekStart()) calW = null; render(); },
  dayEditW: d => { closeSheet(); A.editWorkout(d); },
  recMode: d => { recMode = d.v; recSel = null; recIn = 0; recSim = null; render(); },
  recSim: d => { // tap again: back to now
    const t = +d.t, off = recSim && recSim.n === d.n && Math.abs(recSim.t - t) < 36e5; recSim = off ? null : { t, n: d.n }; recIn = off ? 0 : Math.max(0, Math.min(TW_N - 1, Math.round((t - Date.now()) / 288e5))); recSel = null;
    render(); window.scrollTo({ top: 0, behavior: niuStill() ? 'auto' : 'smooth' });
  },
  weekFixOpen, weekFixDo,
  recUp: () => { closeSheet(); recMode = 'up'; recSel = null; A.tab({ tab: 'recovery' }); },
  recMore: () => { recAll = !recAll; render(); },
  subPick: d => pickSub(d.k, d.up),
  planOpen: () => openPlan(),
  planAdd: d => planAdd(d.k),
  subOpen: d => openSub(d.k),
  subAdd: d => subAdd(d.k, d.name),
  subAddTo: d => subAddTo(d.id, d.name, +d.n),
  subStart: d => { closeSheet(); startFrom(exTitle(d.name), [{ name: d.name, sets: +d.n, reps: '10–15' }]); },
  toggleHist: d => { openId = openId === d.id ? null : d.id; render(); },
  deleteWorkout: d => dropUndo(() => S.workouts, S.workouts.findIndex(w => w.id === d.id), 'Đã xóa buổi tập', recomputePRs),
  repeatWorkout: d => {
    if (S.active) { toast('Đang có buổi tập dở — kết thúc trước đã'); return; }
    const w = S.workouts.find(x => x.id === d.id); startFrom(w.name, w.exercises.map(e => ({ name: e.name, sets: e.sets.length })));
  },
  histToRoutine: d => { const w = S.workouts.find(x => x.id === d.id); draft = { id: null, name: w.name, exercises: w.exercises.map(e => ({ name: e.name, sets: e.sets.length })) }; renderRoutineSheet(); },
  loadTemplate: () => openTemplates(),
  applyTemplate: d => {
    const tpl = EXTRA_TPLS[d.k]; if (!tpl) return;
    tpl.list.forEach(t => S.routines.push({ id: uid(), name: t.name, day: t.day, tpl: true,
      exercises: t.ex.map(([name, sets, reps, rest]) => ({ name, sets, reps, ...(rest ? { rest } : {}) })) }));
    save(); closeSheet(); render(); toast(`Đã nạp lịch ${tpl.list.length} buổi`);
  },
  reviewOpen: d => { const w = S.workouts.find(x => x.id === d.id); if (w) { aiWarm(); workPage(w); } },
  aiReview: async d => {
    const spin = `<div class="empty">${niuBusy()}AI đang xem buổi tập… <span class="ai-sec" data-t0="${Date.now()}"></span></div>`; $('#aiBoxW').innerHTML = spin;
    const part = t => { const p = partialJSON(t), box = $('#aiBoxW'); if (box && p?.summary) box.innerHTML = aiReviewHtml({ ...p, nextSession: (p.nextSession || []).filter(n => n.advice) }) + spin; };
    try { const a = await aiReviewWorkout(d.id, part), w = S.workouts.find(x => x.id === d.id); if (w) { w.ai = a; save(); } if ($('#aiBoxW')) $('#aiBoxW').innerHTML = aiReviewHtml(a) + aiStamp(); }
    catch (e) { if ($('#aiBoxW')) $('#aiBoxW').innerHTML = `<div class="muted small" style="color:var(--danger);margin:10px 0">${esc(e.message)}</div><button class="btn big" data-act="aiReview" data-id="${d.id}">Thử lại</button>`; }
  },
  foodPick: d => { if (d.k <= dayKey()) { foodDay = d.k; render(); } },
  foodDay: d => { const t = new Date(foodDay + 'T12:00'); t.setDate(t.getDate() + +d.d); const k = dayKey(t); if (k <= dayKey()) { foodDay = k; render(); } },
  foodEdit: d => openFoodEdit(d.id),
  foodEditSave: () => {
    const x = findFood(foodEditing?.id); if (!x) return; const f = x.f, k = numK($('#feK').value);
    if (!(k >= 0) || k > FOOD_MAX.kcal) { toast('Số calo quá lớn, kiểm tra lại'); return; }
    const newK = $('#feDay')?.value || x.k;
    const [hh, mm] = ($('#feTime').value || hhmm(f.t)).split(':').map(Number);
    Object.assign(f, { name: $('#feName').value.trim() || f.name, g: Math.round(numK($('#feG').value)) || 0, kcal: k, p: num($('#feP').value), c: num($('#feC').value), f: num($('#feF').value), t: dayStart(newK) + hh * 36e5 + mm * 6e4, edited: true }); foodClean(f);
    const dish = DISHES.find(z => z[0] === f.name); if (dish) f.dish = dish[0];
    if (newK !== x.k) {
      S.food[x.k] = S.food[x.k].filter(z => z.id !== f.id);
      if (!S.food[x.k].length) delete S.food[x.k];
      (S.food[newK] = S.food[newK] || []).push(f);
      foodDay = newK;
    }
    save(); sheetOnClose = null; closeSheet(); foodEditing = null; render(); toast('Đã sửa');
  },
  feScale: d => foodScale(+d.k),
  foodEditDel: () => { const x = findFood(foodEditing?.id); if (!x) return; sheetOnClose = null; closeSheet(); foodEditing = null; foodDrop(x.k, x.f.id); },
  delFood: d => foodDrop(foodDay, d.id),
  snapMeal: () => { if (!hasKey()) { toast('Nhập API key trong Thêm → Cài đặt trước', 3500); return; } aiWarm(); $('#mealFile').click(); },
  mealAddItem: () => { mealDraft.items.push({ name: '', grams: 100, kcal: 0, protein: 0, carbs: 0, fat: 0, per: { kcal: 0, protein: 0, carbs: 0, fat: 0 } }); renderMealSheet(); setTimeout(() => { const ins = document.querySelectorAll('.mi-name'); ins[ins.length - 1]?.focus(); }, 50); },
  mealFix: async () => {
    const m = mealDraft, fix = $('#mealFix').value.trim(); if (!fix) { toast('Ghi chỗ AI nhìn sai trước'); return; }
    const prev = m.items.map(i => `${i.name} ${Math.round(i.grams)} g`).join(', ');
    const hint = [m.hint, `Lần trước bạn liệt kê: ${prev}. Người dùng sửa lại: ${fix}. Tính lại toàn bộ bữa theo lời sửa này.`].filter(Boolean).join('\n');
    m.stage = 'busy'; renderMealSheet();
    try { const r = await aiMeal(m.img, hint, mealPart); m.items = (r.isFood ? r.items : []).filter(i => i.grams > 0).map(i => ({ ...i, per: { kcal: i.kcal / i.grams, protein: i.protein / i.grams, carbs: i.carbs / i.grams, fat: i.fat / i.grams } })); m.note = r.note; m.hint = [m.hint, fix].filter(Boolean).join('. '); }
    catch (e) { toast(e.message, 6000); }
    m.stage = 'edit'; if (mealDraft === m) renderMealSheet();
  },
  mealAnalyze: async () => {
    const m = mealDraft; m.hint = $('#mealHint').value.trim();
    if (!navigator.onLine) { A.mealQueue(); return; }
    m.stage = 'busy'; renderMealSheet();
    try {
      const r = await aiMeal(m.img, m.hint, mealPart);
      m.items = (r.isFood ? r.items : []).filter(i => i.grams > 0).map(i => ({ ...i, per: { kcal: i.kcal / i.grams, protein: i.protein / i.grams, carbs: i.carbs / i.grams, fat: i.fat / i.grams } }));
      m.note = r.isFood ? r.note : 'Ảnh này không giống đồ ăn.'; m.stage = 'edit';
    } catch (e) {
      if (e.offline && mealDraft === m) { A.mealQueue(); return; }
      m.stage = 'note'; toast(e.message, 9000);
    }
    if (mealDraft === m) renderMealSheet();
  },
  // No network: keep the photo and let the AI do it later (runMealQueue).
  mealQueue: () => { const m = mealDraft; queueMeal(m.img, m.hint, slot); mealDraft = null; slot = null; sheetOnClose = null; closeSheet(); render(); toast('Không có mạng: đã giữ ảnh. Có mạng app tự tính và thêm vào nhật ký.', 4500); },
  queueRun: () => { (S.mealQueue || []).forEach(q => delete q.err); runMealQueue(); toast('Đang gửi cho AI…'); },
  queueDel: d => { if (!confirm('Bỏ ảnh này khỏi hàng chờ?')) return; S.mealQueue = (S.mealQueue || []).filter(q => q.id !== d.id); save(); render(); },
  repeatOpen: d => openRepeat(d.id),
  repeatSave: () => repeatSave(),
  favAdd: () => favAdd(),
  favDel: () => favDel(),
  scanOpen: () => openScan(),
  scanType: () => lookupBarcode($('#scanCode').value),
  scanPick: () => $('#scanPick').click(),
  scanPhoto: () => { scanStop(); $('#scanFile').click(); },
  prodG: d => { $('#pdG').value = d.v; prodTot(); },
  prodSave: () => prodSave(),
  prodForget: () => prodForget(),
  mealDel: d => { mealDraft.items.splice(+d.i, 1); renderMealSheet(); },
  mealSave: async () => {
    let ph = null;
    if (mealDraft.img) { const src = await thumbOf(mealDraft.img); if (src) { ph = uid(); S.photos = { ...(S.photos || {}), [ph]: { t: Date.now(), src } }; } }
    addFood(mealDraft.items.filter(i => i.grams > 0 || i.kcal > 0).map(i => ({ name: i.name.trim() || 'Món ăn', g: Math.round(i.grams), kcal: i.kcal, p: i.protein, c: i.carbs, f: i.fat, src: 'ai', ...(ph ? { ph } : {}) })));
    const lbl = `${slot.meal.toLowerCase()} ${dayLabel(slot.k).toLowerCase()} lúc ${slot.time}`; mealDraft = null; slot = null; sheetOnClose = null; closeSheet(); render(); toast(`Đã thêm vào bữa ${lbl}`);
  },
  addFoodManual: () => openManualFood(),
  famOpen: () => openFamily(),
  famSnap: () => { if (!hasKey()) { toast('Nhập API key trong Thêm → Cài đặt trước, hoặc chọn món bằng tay', 3500); return; } aiWarm(); $('#famFile').click(); },
  famStep: d => famStep(+d.i, +d.d),
  famAdd: d => { const x = famDraft._extra[+d.i]; if (x) { famDraft.items.push({ ...x, n: 1 }); renderFamily(); const p = $('#sheetPanel'); if (p) p.scrollTop = p.scrollHeight; } },
  famBowl: () => { const z = [120, 150, 180, 220, 250], i = z.indexOf(bowlG()); S.settings.bowlG = z[(i + 1) % z.length]; save(); renderFamily(); },
  famSave: () => famSave(),
  fitPick: d => { A.dishPick(d); slot = newSlot(foodDay); sheetOnClose = () => { slot = null; }; },
  dishPick: d => {
    const x = DISHES[+d.i];
    openSheet(`<div class="sheet-h"><h3>${esc(x[0])}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      ${dishBig(x[0])}<div class="row gap" style="margin-bottom:12px"><div class="grow"><b>${esc(x[1])}</b><div class="muted small">${x[3]} kcal · ${fmtNum(x[4])} g đạm · ${x[2]}g</div></div></div>
      <div class="small muted" style="margin-bottom:6px">Chọn số phần:</div>
      <div class="chips wrap" style="margin-bottom:10px">${[0.5, 1, 1.5, 2].map(v => `<button class="chip ${v === 1 ? 'on' : ''}" data-act="dishQ" data-v="${v}">${fmtNum(v)} phần</button>`).join('')}</div>
      <label>Số phần<input id="dishN" inputmode="decimal" value="1"></label>
      <div class="fam-tot"><span class="grow">Tổng</span><b id="dishTot">${x[3]} kcal · ${fmtNum(x[4])} g đạm</b></div>
      ${aftBox}<button class="btn primary big mt" data-act="dishSave" data-i="${d.i}">Thêm vào nhật ký</button>`);
  },
  dishQ: d => { $('#dishN').value = fmtIn(+d.v); $('#dishN').dispatchEvent(new Event('input', { bubbles: true })); },
  dishSave: d => {
    const x = DISHES[+d.i], n = num($('#dishN').value); if (n <= 0) { toast('Số phần phải > 0'); return; }
    addFood([{ name: n === 1 ? x[0] : `${x[0]} (${fmtNum(n)} phần)`, g: Math.round(x[2] * n), kcal: x[3] * n, p: x[4] * n, c: x[5] * n, f: x[6] * n, src: 'manual', dish: x[0] }]);
    slot = null; closeSheet(); render(); toast(`Đã thêm ${Math.round(x[3] * n)} kcal`);
  },
  askDishAI: async () => {
    const q = $('#mfQ').value.trim(); if (!q) return;
    if (!hasKey()) { toast('Nhập API key trong Thêm → Cài đặt trước', 3500); return; }
    const m = mealDraft = { img: null, stage: 'busy', hint: q, items: [] }; renderMealSheet();
    try {
      const r = await aiMeal(null, q, mealPart);
      m.items = (r.isFood ? r.items : []).filter(i => i.grams > 0).map(i => ({ ...i, per: { kcal: i.kcal / i.grams, protein: i.protein / i.grams, carbs: i.carbs / i.grams, fat: i.fat / i.grams } }));
      m.note = r.isFood ? r.note : 'Không nhận ra món ăn này.'; m.stage = 'edit';
    } catch (e) { m.stage = 'edit'; m.note = e.message; }
    if (mealDraft === m) renderMealSheet();
  },
  setSlotMeal: d => {
    slot.meal = d.v; slot.guessed = false;
    if (mealOf(slotTime()) !== d.v) { slot.time = mealDefaultTime(d.v); if ($('#slotTime')) $('#slotTime').value = slot.time; }
    document.querySelectorAll('[data-act="setSlotMeal"]').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); $('.slot-hint')?.remove(); if ($('#mfList')) renderManualList($('#mfQ').value);
  },
  mfPick: d => {
    const f = FOODS[d.name];
    openSheet(`<div class="sheet-h"><h3>${esc(d.name)}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      <div class="muted small" style="margin-bottom:10px">${f[0]} kcal · ${fmtNum(f[1])} g đạm mỗi 100g (đã nấu chín)</div>
      <div class="chips wrap" style="margin-bottom:10px">${[50, 100, 150, 200, 250].map(v => `<button class="chip ${v === 100 ? 'on' : ''}" data-act="mfQ" data-v="${v}">${v} g</button>`).join('')}</div>
      <label>Khối lượng (gram)<input id="mfG" inputmode="decimal" value="100"></label>
      <div class="fam-tot"><span class="grow">Tổng</span><b id="mfTot">${Math.round(f[0])} kcal · ${Math.round(f[1])} g đạm</b></div>
      ${aftBox}<button class="btn primary big mt" data-act="mfPickSave" data-name="${esc(d.name)}">Thêm vào nhật ký</button>`);
  },
  mfQ: d => { $('#mfG').value = d.v; $('#mfG').dispatchEvent(new Event('input', { bubbles: true })); },
  mfPickSave: d => {
    const g = numK($('#mfG').value); if (g <= 0) { toast('Khối lượng phải > 0'); return; } if (g > 5000) { toast('Khối lượng quá lớn, kiểm tra lại'); return; }
    const [k, p, c, f] = macro(d.name, g); addFood([{ name: d.name, g, kcal: k, p, c, f, src: 'manual' }]); slot = null; closeSheet(); render(); toast(`Đã thêm ${Math.round(k)} kcal`);
  },
  foodQuick: d => foodQuick(d.src, d.i),
  cfPick: d => {
    const c = (S.customFoods || []).find(x => x.id === d.id); if (!c) return;
    addFood([{ name: c.name, g: c.g || 0, kcal: c.kcal, p: c.p || 0, c: c.c || 0, f: c.f || 0, src: 'manual' }]);
    slot = null; closeSheet(); render(); toast(`Đã thêm ${Math.round(c.kcal)} kcal`);
  },
  quickAdd: () => openQuickAdd(),
  wrapped: d => { if (d?.y || d?.sheet) closeSheet(); openWrapped(d?.y ? +d.y : undefined, d?.q ? +d.q : undefined); },
  coachChat: () => openCoach(),
  bodyCh: d => { bodyCh = d.v; render(); },
  bodyAll: () => { bodyAll = !bodyAll; render(); },
  ...meAct, ...niuActs, ...ptActs, ...swapActs, ...weekActs, ...diaryActs, ...lifeActs, ...healthActs, ...appleActs, ...deskActs, ...backupActs, ...calmActs, ...planActs, ...buildActs, ...scanActs, ...setupActs, ...shiftActs, ...cloudActs, ...faceActs, ...boardActs,
  coachAsk: d => coachSend(COACH_Q[+d.i]),
  coachSend: () => coachSend($('#chatQ')?.value),
  coachClear: () => { if (confirm('Xóa cuộc trò chuyện với HLV AI?')) { S.chat = []; save(); openCoach(); } },
  ideas: () => openIdeas(),
  ideaRun: () => ideaRun(),
  ideaEat: d => ideaEat(+d.i),
  mealPlan: () => openMealPlan(),
  mpStyle: d => { mpDraft.style = d.v; openMealPlan(); },
  mpMeals: d => { mpDraft.meals = +d.v; openMealPlan(); },
  mpDay: d => { mpDraft.day = +d.v; openMealPlan(); },
  mpRun: () => mpRun(),
  mpEat: d => mpEat(+d.i),
  hiit: () => { closeSheet(); openHiit(); },
  hiitPreset: d => { const [, work, rest, rounds] = HIIT_PRESETS[+d.i]; S.settings.hiit = { work, rest, rounds }; save(); openHiit(); },
  hiitStep: d => hiitStep(d.k, +d.d),
  hiitStart: () => hiitStart(),
  stretch: d => openStretch(d.id ? musclesOf(S.workouts.find(w => w.id === d.id)) : Object.entries(recovery()).filter(([, r]) => r.lastH != null && r.pct < 85).map(([m]) => m)),
  stretchGo: () => stretchGo(),
  voiceSet: d => voiceSet(+d.i),
  open3D: () => open3D(),
  timelapse: () => openTimelapse(),
  tlPose: d => { tl.pose = d.v; openTimelapse(); },
  tlSpeed: d => { tl.speed = +d.v; openTimelapse(); },
  tlMake: () => makeTimelapse(),
  tlSave: () => saveTimelapse(),
  tlRedo: () => { tlFree(); tl.blob = null; openTimelapse(); },
  camOpen: d => { closeSheet(); openCam(+d.i); },
  cycleOpen: () => { cycSel = null; openCycle(); },
  cycSel: d => { cycSel = +d.i; openCycle(); },
  cycleStart: () => { const g = goalDeadline(); S.cycle = { start: weekStart(), end: g.date, label: g.label, created: Date.now() }; save(); closeSheet(); render(); toast(`Bắt đầu chu kỳ ${cycleWeeks().length} tuần đến ${g.label}`, 3000); },
  cycleStop: () => { if (!confirm('Dừng chu kỳ tập? Buổi tập sẽ về số hiệp bình thường.')) return; S.cycle = { ...S.cycle, stopped: Date.now() }; save(); closeSheet(); render(); },
  quickSave: () => {
    const kcal = Math.round(numK($('#qaK').value)), p = num($('#qaP').value), c = num($('#qaC')?.value), f = num($('#qaF')?.value);
    if (kcal <= 0 && p > 0) { toast('Nhập cả số calo nhé (xem trên bao bì)'); return; }
    if (kcal <= 0) { toast('Nhập số calo'); return; }
    if (kcal > 5000) { toast('Số calo quá lớn, kiểm tra lại'); return; }
    quickLog({ name: $('#qaN')?.value.trim() || 'Ăn nhanh', kcal, p, c, f });
  },
  quickAgain: d => { const r = (S.quickRecent || [])[+d.i]; if (r) quickLog({ ...r }); },
  mfSave: () => {
    const name = $('#mfName').value.trim(), k = numK($('#mfKcal').value), p = num($('#mfP').value);
    if (!name || k <= 0) { toast('Nhập tên món và số calo'); return; } if (k > 5000) { toast('Số calo quá lớn, kiểm tra lại'); return; }
    if ($('#mfKeep')?.checked) S.customFoods = [{ id: uid(), name, g: 0, kcal: k, p, c: 0, f: 0 }, ...(S.customFoods || []).filter(x => fold(x.name) !== fold(name))].slice(0, 50);
    addFood([{ name, g: 0, kcal: k, p, c: 0, f: 0, src: 'manual' }]); slot = null; closeSheet(); render(); toast(`Đã thêm ${Math.round(k)} kcal`);
  },
  groceryOpen: () => openGrocery(),
  groceryDays: d => { groceryDays = +d.v; openGrocery(); },
  groceryShare: () => groceryShare(),
  groceryClear: () => { S.groceryDone = []; save(); openGrocery(); },
  savedFoodsOpen: () => openSavedFoods(),
  delCustomFood: d => dropUndo(() => S.customFoods = S.customFoods || [], (S.customFoods || []).findIndex(c => c.id === d.id), 'Đã xóa món đã lưu', savedAgain),
  delBarcode: d => { const x = S.barcodes?.[d.code]; if (!x) return; const put = v => { if (v) (S.barcodes = S.barcodes || {})[d.code] = v; else delete S.barcodes[d.code]; save(); savedAgain(); }; put(null); toast('Đã xóa mã vạch', 6000, () => put(x)); },
  delFamRecent: d => dropUndo(() => S.famRecent = S.famRecent || [], +d.i, 'Đã xóa món đã lưu', savedAgain),
  saveKey: () => {
    const v = $('#apiKey').value.trim();
    if (!v) { toast('Dán API key vào ô trước'); return; }
    const p = AI[aiProv()];
    if (!p.prefix.some(x => v.startsWith(x))) { toast(`Key ${p.name} phải bắt đầu bằng ${p.prefix.join(" hoặc ")}`, 3000); return; }
    try { localStorage.setItem(p.store, v); } catch (e) { toast('Bộ nhớ đầy nên chưa lưu được key', 4000); return; } render(); toast('Đã lưu key ' + p.name);
  },
  clearKey: () => { if (confirm('Xóa API key khỏi máy này?')) { try { localStorage.removeItem(AI[aiProv()].store); } catch (e) {} render(); } },
  aiSpeed: async () => {
    if (!hasKey()) { toast('Nhập key Gemini trước'); return; }
    const rows = {}, show = done => openSheet(`<div class="sheet-h"><h3>Đo tốc độ Gemini</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      <div class="muted small" style="margin-bottom:8px">Gửi cùng một ảnh món ăn nhỏ tới từng model Flash mà key của bạn dùng được, rồi chọn model nhanh nhất trả lời được.</div>
      <div class="rev">${Object.entries(rows).map(([m, x]) => `<div class="rev-i"><span style="color:${!x ? 'var(--muted)' : x.ok ? 'var(--ok)' : 'var(--danger)'}">${ic(!x ? 'clock' : x.ok ? 'check' : 'x')}</span>
        <span class="grow">${esc(m)}${m === gemModel() ? ' <b class="lime">· đang dùng</b>' : ''}<br><span class="muted small">${!x ? 'đang thử…' : x.ok ? (x.ms / 1000).toFixed(1).replace('.', ',') + ' giây' : esc(x.err)}</span></span></div>`).join('')}</div>
      ${done || ''}`);
    show(); let res;
    try { res = await geminiSpeedTest((m, x) => { rows[m] = x; show(); }); }
    catch (e) { show(`<div class="small mt" style="color:var(--danger)">${esc(e.message)}</div>`); return; }
    const okR = res.filter(x => x.ok).sort((a, b) => a.ms - b.ms);
    if (!okR.length) { show('<div class="small mt" style="color:var(--danger)">Không model nào trả lời được lúc này (thường do hết lượt miễn phí hoặc Google quá tải). Thử lại sau.</div>'); return; }
    const best = okR[0], before = gemModel(); S.settings.gemModel = best.m; save(); geminiAlts = null;
    show(`<div class="small mt">Đã chọn <b class="lime">${esc(best.m)}</b> (${(best.ms / 1000).toFixed(1).replace('.', ',')} giây)${before !== best.m ? `, thay cho ${esc(before)}` : ''}. Các lần chụp bữa ăn, chấm buổi tập, chấm ngày và chấm body đều dùng model này; model khác chỉ dùng khi model này quá tải.</div>
      <button class="text-btn" data-act="aiModelReset">Quay về model mặc định (${GEMINI_MAIN})</button>`);
    render();
  },
  aiModelReset: () => { delete S.settings.gemModel; save(); geminiAlts = null; closeSheet(); render(); toast('Đã quay về ' + GEMINI_MAIN); },
  testKey: async () => {
    const p = aiProv(), name = AI[p].name, lines = [];
    const show = done => openSheet(`<div class="sheet-h"><h3>Kiểm tra kết nối ${name}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      <div class="rev">${lines.map(([ok, t]) => `<div class="rev-i"><span style="color:${ok == null ? 'var(--muted)' : ok ? 'var(--ok)' : 'var(--danger)'}">${ic(ok == null ? 'clock' : ok ? 'check' : 'x')}</span><span>${esc(t)}</span></div>`).join('')}</div>
      ${done ? `<div class="muted small mt">Mạng: ${navigator.onLine ? 'có' : 'không'} · Key ${esc(getKey().slice(0, 3))}… (${getKey().length} ký tự) · App ${esc(navigator.userAgent.match(/(iPhone OS [\d_]+|Android [\d.]+|Windows NT [\d.]+|Mac OS X [\d_]+)/)?.[0] || '')}<br>Nếu có dòng đỏ, chụp màn hình này gửi người hỗ trợ (ảnh không chứa key).</div>` : '<div class="empty">Đang kiểm tra…</div>'}`);
    const step = async (label, fn) => { lines.push([null, label]); show(false); try { const t = await fn(); lines[lines.length - 1] = [true, t || label]; return true; } catch (e) { lines[lines.length - 1] = [false, label + ': ' + e.message]; return false; } };
    if (p === 'gemini') {
      const gm = gemModel();
      await step('Kết nối tới Google và kiểm tra key', async () => {
        let r; try { r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(gm), { headers: { 'x-goog-api-key': getKey() } }); }
        catch (e) { throw new Error(`không gửi được yêu cầu (${e.name}: ${e.message})`); }
        const d = await r.json().catch(() => ({})), x = Array.isArray(d) ? d[0] || {} : d;
        if (!r.ok) throw new Error(`Google trả lỗi ${r.status} ${x.error?.status || ''}: ${x.error?.message || r.statusText}`);
        return `Kết nối Google được, key hợp lệ, có model ${gm}`;
      });
    }
    const textOk = await step('Gọi AI bằng chữ', async () => { const r = await askAI({ system: 'Trả lời ngắn.', content: [{ text: 'Trả về ok=true.' }], schema: obj({ ok: { type: 'boolean' } }), maxTokens: 1000 }); if (!r.ok) throw new Error('AI trả lời lạ'); return 'Gọi AI bằng chữ: thành công'; });
    if (textOk) await step('Gọi AI bằng ảnh', async () => {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e33'; g.fillRect(0, 0, 64, 64);
      const r = await askAI({ system: 'Trả lời ngắn.', content: [{ image: c.toDataURL('image/jpeg', .8).split(',')[1] }, { text: 'Ảnh này màu gì? Trả về color.' }], schema: obj({ color: { type: 'string' } }), maxTokens: 1000 });
      return `Gọi AI bằng ảnh: thành công (AI thấy màu "${r.color}")`;
    });
    show(true);
  },
  tip: d => openSheet(`<div class="sheet-h"><h3>${TIPS[d.k][0]}</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="tip-body">${TIPS[d.k][1]}</div>`),
  saveBody: () => {
    const w = num($('#bW').value), waist = num($('#bWaist').value), neck = num($('#bNeck')?.value), hip = num($('#bHip')?.value);
    const dk = $('#bDate')?.value || dayKey();
    if (bodyBad(w, waist, neck, hip)) return;
    const okNeck = neck >= 20 && neck <= 70, okHip = hip >= 50 && hip <= 200;
    if (!(w >= 30 && w <= 250) && !(waist >= 40 && waist <= 200) && !okNeck && !okHip) { toast('Nhập cân nặng (kg) hoặc số đo (cm)'); return; }
    const at = dk === dayKey() ? Date.now() : dayStart(dk) + 8 * 36e5; if (w >= 30 && w <= 250 && oddBody('w', w, at) || waist >= 40 && waist <= 200 && oddBody('waist', waist, at)) return;
    S.body = S.body || [];
    let b = S.body.find(x => dayKey(x.t) === dk);
    if (!b) { b = { id: uid(), t: dk === dayKey() ? Date.now() : dayStart(dk) + 8 * 36e5 }; S.body.push(b); }
    if (w >= 30 && w <= 250) { b.w = w; const latest = bodyLog().filter(x => x.w).pop(); if (S.profile && (!latest || b.t >= latest.t)) S.profile.weight = w; }
    if (waist >= 40 && waist <= 200) b.waist = waist;
    if (okNeck) b.neck = neck;
    if (okHip) b.hip = hip;
    save(); render(); toast('Đã lưu');
  },
  editBody: d => openBodyEdit(d.id),
  saveBodyEdit: d => {
    const b = (S.body || []).find(x => x.id === d.id); if (!b) return;
    const dk = $('#ebDate')?.value || dayKey(b.t), w = num($('#ebW').value), waist = num($('#ebWaist').value), neck = num($('#ebNeck').value), hip = num($('#ebHip')?.value);
    if (!(w >= 30 && w <= 250) && !(waist >= 40 && waist <= 200) && !(neck >= 20 && neck <= 70) && !(hip >= 50 && hip <= 200)) { toast('Cần ít nhất 1 số đo hợp lệ'); return; }
    if (bodyBad(w, waist, neck, hip)) return;
    b.t = dk === dayKey(b.t) ? b.t : dayStart(dk) + 8 * 36e5;
    if (w >= 30 && w <= 250) b.w = w; else delete b.w;
    if (waist >= 40 && waist <= 200) b.waist = waist; else delete b.waist;
    if (neck >= 20 && neck <= 70) b.neck = neck; else delete b.neck;
    if (hip >= 50 && hip <= 200) b.hip = hip; else delete b.hip;
    const latest = bodyLog().filter(x => x.w).pop(); if (S.profile && latest) S.profile.weight = latest.w;
    save(); closeSheet(); render(); toast('Đã cập nhật');
  },
  delBody: d => dropUndo(() => S.body, S.body.findIndex(b => b.id === d.id), 'Đã xóa lần ghi', () => { const l = bodyLog().filter(x => x.w).pop(); if (S.profile && l) S.profile.weight = l.w; }),
  applyAdj: d => { S.profile.adj = (S.profile.adj || 0) + +d.d; S.adjAt = S.profile.adjT = Date.now(); save(); render(); toast(`Mục tiêu mới: ${fmtNum(targets(S.profile).kcal)} kcal/ngày`); },
  skipAdj: () => { S.adjAt = Date.now(); save(); render(); },
  resetAdj: () => { if (confirm('Bỏ phần điều chỉnh calo, quay về mức tính theo công thức?')) { delete S.profile.adj; S.adjAt = S.profile.adjT = Date.now(); save(); render(); } },
  setAi: d => { S.settings.ai = d.v; save(); render(); },
  progOpen: d => { progTop = window.scrollY; progIn = true; progEx = d.n; render(); window.scrollTo(0, 0); },
  meTrend: () => { backFrom.progress = tab; progIn = false; progEx = null; tab = 'progress'; render(); window.scrollTo(0, 0); },
  exProg: d => { if (tab !== 'progress') { backFrom.progress = tab; progIn = false; } progEx = d.n; tab = 'progress'; closeSheet(); render(); window.scrollTo(0, 0); },
  progFilter: d => { progF = d.v; render(); },
  progAll: () => { progEx = null; render(); window.scrollTo(0, progTop); },
  progPick: () => openProgPicker(),
  progSet: d => { progEx = d.name; closeSheet(); render(); window.scrollTo(0, 0); },
  extraSet: d => {
    const ex = S.active.exercises[+d.i]; ex.extraAsked = (ex.extraAsked || 0) + 1; ex.skipped = false;
    ex.sets.push({ w: +d.w ? String(d.w) : '', r: '', done: false });
    focusEx = +d.i; save(); closeSheet(); render(); requestAnimationFrame(() => $('#ex' + d.i)?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    toast('Set bù đã thêm. Nghỉ xong thì tập và nhập số rep.');
  },
  skipExtra: d => { S.active.exercises[+d.i].skipped = true; save(); closeSheet(); toast('Đã ghi: bỏ qua hiệp bù'); },
  openVault: () => { closeSheet(); openVault(); },
  bodyReview: d => bodyReviewUI(+d.w, d.id || undefined),
  bodyRevView: d => { const r = vault.reviews?.[d.w]; if (r) openSheet(bodyRevHtml(r, +d.w)); },
  vaultSetup: async () => {
    const a = $('#vPw').value, b = $('#vPw2').value;
    if (a.length < 4) { toast('Mật khẩu ít nhất 4 ký tự'); return; }
    if (a !== b) { toast('Hai lần nhập không khớp'); return; }
    vault.busy = true; render(); try { await vaultSetPassword(a); vault.needsSetup = false; toast('Đã tạo kho ảnh. Nhớ kỹ mật khẩu!', 3500); } catch (e) { toast(e.message, 4000); } finally { vault.busy = false; render(); }
  },
  vaultOpen: async () => {
    if (Date.now() < vault.lockUntil) { toast(`Sai nhiều lần, đợi ${Math.ceil((vault.lockUntil - Date.now()) / 1000)} giây`); return; }
    const pw = $('#vPw').value; if (!pw) return;
    vault.busy = true; render(); let ok = false;
    try { ok = await vaultUnlock(pw); } catch (e) { vaultLock(); vault.busy = false; render(); toast('Chưa đọc được kho ảnh, thử lại nhé', 3500); return; } finally { vault.busy = false; }
    if (ok) vault.fails = 0; else { vault.fails++; if (vault.fails >= 5) { vault.lockUntil = Date.now() + 30000; vault.fails = 0; } toast('Sai mật khẩu'); }
    render();
    if (ok) await vaultAfter();
  },
  vaultRetry: () => openVault(),
  vaultLock: () => { vaultLock(); render(); },
  vaultPose: d => { vault.pose = d.v; render(); },
  vaultShot: () => $('#vaultFile').click(),
  vaultView: async d => {
    const src = await vaultFull(d.id), it = vault.items.find(i => i.id === d.id); if (!src) return;
    openSheet(`<div class="sheet-h"><h3>${esc(it.pose)} · ${new Date(it.t).toLocaleDateString('vi-VN')}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      <img src="${src}" alt="" style="width:100%;border-radius:14px"><button class="btn danger big mt" data-act="vaultDel" data-id="${it.id}">Xóa ảnh này</button>`);
  },
  vaultDel: async d => {
    const it = vault.items.find(i => i.id === d.id), w = it ? weekStart(it.t) : null, graded = w != null && (vault.reviews?.[w] || S.bodyRev?.[w]);
    if (!confirm(graded ? 'Xóa vĩnh viễn ảnh này? Kết quả AI chấm tuần này cũng bị xóa; chụp ảnh mới là AI chấm lại.' : 'Xóa vĩnh viễn ảnh này?')) return;
    const key = vault.key; await vDel('photos', d.id);
    if (graded) { delete vault.reviews[w]; if (S.bodyRev) delete S.bodyRev[w]; save(); await saveReviews(key); }
    closeSheet(); await vaultLoad(); render(); toast(graded ? 'Đã xóa ảnh và kết quả chấm tuần này' : 'Đã xóa ảnh');
  },
  vaultSave: () => vaultSavePending(),
  vaultCancel: () => closeSheet(),
  vaultRepick: () => { closeSheet(); $('#vaultFile').click(); },
  vaultPoseSheet: d => { vault.pose = d.v; const f = vault.pendingFile; vault.pendingFile = null; closeSheet(); vault.pendingFile = f; render(); vaultPreview(); },
  vaultGhost: () => { vault.ghost = !vault.ghost; const f = vault.pendingFile; vault.pendingFile = null; closeSheet(); vault.pendingFile = f; vaultPreview(); },
  vaultSlide: d => openSlider(d.a, d.b, d.p),
  vaultPwOpen: () => openVaultPw(),
  vaultPwSave: async (d, b) => {
    const o = $('#vpOld').value, n1 = $('#vpNew').value, n2 = $('#vpNew2').value;
    if (n1.length < 4) { toast('Mật khẩu mới ít nhất 4 ký tự'); return; }
    if (n1 !== n2) { toast('Mật khẩu nhập lại không khớp'); return; }
    b.disabled = true; b.textContent = 'Đang đổi…';
    try { await vaultChangePassword(o, n1); closeSheet(); render(); toast('Đã đổi mật khẩu kho ảnh'); } catch (e) { toast(e.message); } finally { b.disabled = false; b.textContent = 'Đổi mật khẩu'; }
  },
  vaultExport: () => vaultExport().catch(e => toast(e.message, 4000)),
  vaultImportPw: async (d, b) => {
    const pw = $('#vfPw').value; if (!pw || !vaultFileText) return;
    b.disabled = true; b.textContent = 'Đang mở file…';
    try { await vaultImportFile(vaultFileText, pw); } catch (e) { toast(e.message, 4000); } finally { b.disabled = false; b.textContent = 'Nhập ảnh'; }
  },
  vaultImportBtn: () => $('#vaultImportFile').click(),
  saveSleep: d => {
    const bed = $('#' + d.p + 'Bed').value, wake = $('#' + d.p + 'Wake').value;
    if (!bed || !wake) { toast('Nhập giờ ngủ và giờ dậy'); return; }
    const more = d.p === 'sh' ? sleepDraft.map(x => ({ ...x })) : S.sleep?.[d.k]?.more || [], e = { bed, wake, ...(more.length ? { more } : {}) }; if (more.some(x => !x.s || !x.e)) { toast('Nhập giờ ngủ tiếp và giờ dậy'); return; }
    const m = sleepMin(e), bad = sleepBad(e); if (bad) { toast(bad, 3500); return; }
    S.sleep = S.sleep || {}; S.sleep[d.k] = e;
    if (!S.sleepSince || d.k < S.sleepSince) S.sleepSince = d.k;
    save(); if (d.p === 'sh') closeSheet(); render();
    toast(`Đã ghi: ngủ ${fmtHM(m)}${m < 360 ? '. Ngủ thiếu, hôm nay đừng ép tạ' : ''}`, 3000);
  },
  slMore: () => { const l = sleepDraft[sleepDraft.length - 1], w = l ? l.e : $('#shWake')?.value || '07:00', s = m2hm(hm2m(w) + 60); sleepDraft.push({ s, e: m2hm(hm2m(s) + 60) }); $('#slMore').innerHTML = sleepRows(); sleepLive(); },
  nightSel: d => { nightK = d.k; render(); },
  slNow: () => { // woke up just now; already woken up once today and it was a while ago: this is one more stretch
    const now = m2hm(new Date().getHours() * 60 + new Date().getMinutes()), l = sleepDraft[sleepDraft.length - 1], w = l ? l.e : $('#shWake').value, away = gapMin(w, now), saved = !!lastNight();
    if (saved && away >= 30 && away < 720 && sleepDraft.length < 4) { sleepDraft.push({ s: m2hm(hm2m(w) + Math.min(60, Math.round(away / 2))), e: now }); $('#slMore').innerHTML = sleepRows(); toast('Sửa lại giờ ngủ tiếp nếu chưa đúng'); }
    else if (l) { l.e = now; $('#slMore').innerHTML = sleepRows(); } else $('#shWake').value = now; sleepLive();
  },
  slMoreDel: d => { sleepDraft.splice(+d.i, 1); $('#slMore').innerHTML = sleepRows(); sleepLive(); },
  sleepLog: d => openSleep(d.k || logDay()),
  napLog: d => openNap(d.k),
  napQuick: d => { const now = new Date(), nm = now.getHours() * 60 + now.getMinutes(), e = m2hm(nm), s = m2hm(nm - +d.v); A.addNap(d.k, s, e); },
  saveNap: d => { const s = $('#napS').value, e = $('#napE').value; if (!s || !e) { toast('Nhập giờ bắt đầu và kết thúc'); return; } A.addNap(d.k, s, e); },
  addNap: (k, s, e) => {
    const m = sleepMin({ bed: s, wake: e });
    if (m < 5 || m > 4 * 60) { toast(`${m} phút nghe không hợp lý, kiểm tra lại giờ`); return; }
    const n = S.sleep?.[k], after = n && { ...n, more: [...(n.more || []), { s, e }] };
    if (after && hm2m(s) < 660 && hm2m(e) > hm2m(s) && !sleepBad(after)) { S.sleep[k] = after; save(); closeSheet(); render(); toast(`Buổi sáng nên tính là ngủ tiếp: tổng ${fmtHM(sleepMin(after))}`, 3500); return; } // back to bed in the morning is part of the night
    S.naps = S.naps || {}; S.naps[k] = [...napsOf(k), { s, e }].sort((a, b) => hm2m(a.s) - hm2m(b.s));
    save(); openNap(k); render();
    const bad = napBad(k);
    toast(bad === 'long' ? `Đã ghi. Tổng ${napMin(k)} phút, chỉ tính ${NAP_CAP}; ngủ trưa dài dễ khó ngủ tối` : bad === 'late' ? 'Đã ghi. Ngủ sau 16 giờ dễ làm tối khó ngủ' : `Đã ghi ngủ trưa ${m} phút`, 3000);
  },
  delNap: d => dropUndo(() => (S.naps = S.naps || {})[d.k] ??= [], +d.i, 'Đã xóa giấc ngủ trưa', () => { if (!S.naps[d.k].length) delete S.naps[d.k]; if (!$('#sheet').hidden) openNap(d.k); }),
  delSleep: d => { const old = S.sleep[d.k]; delete S.sleep[d.k]; save(); closeSheet(); render(); toast('Đã xóa giấc ngủ', 6000, () => { S.sleep[d.k] = old; save(); render(); }); },
  setSleepH: d => { S.settings.sleepH = +d.v; save(); render(); },
  step: d => { stepSet(+d.i, +d.j, d.f, +d.v); save(); render(); },
  completeSet: () => {
    const { i, j } = openPos(); if (j < 0) return;
    const ex = S.active.exercises[i], s = ex.sets[j];
    if (s.r === '') s.r = String(setVal(ex, j, 'r'));
    if (s.w === '') s.w = isBodyEx(ex.name) ? '0' : String(setVal(ex, j, 'w'));
    A.toggleSet({ i: String(i), j: String(j) });
  },
  pauseWorkout: () => {
    const a = S.active, now = Date.now();
    if (!a.pausedAt) { a.pausedAt = now; if (restEnd > now) { a.restLeft = restEnd - now; restEnd = 0; persistRest(); } toast('Đã tạm dừng'); }
    else { a.pausedMs = (a.pausedMs || 0) + now - a.pausedAt; a.pausedAt = null; if (a.restLeft) { restEnd = now + a.restLeft; a.restLeft = 0; persistRest(); } }
    save(); render();
  },
  exAll: () => { exAllOpen = !exAllOpen; render(); },
  exMenu: d => openExMenu(+d.i),
  exMove: d => { const a = S.active.exercises, i = +d.i, k = i + +d.d; [a[i], a[k]] = [a[k], a[i]]; focusEx = null; closeSheet(); save(); render(); },
  exRest: d => { const ex = S.active.exercises[+d.i], z = [60, 90, 120, 150, 180], c = ex.rest || S.settings.rest; ex.rest = z[(z.indexOf(c) + 1) % z.length] || 90; save(); render(); openExMenu(+d.i); },
  exRemove: d => { closeSheet(); A.removeEx(d); },
  exSwap: d => openSwap(+d.i),
  rank: d => openRank(d.m || rankM, true),
  rankM: d => openRank(d.m, d.m === rankM),
  rankAll: () => { rankAll = true; openRank(rankM, true); },
  rankEx: d => openRankEx(d.m, d.n),
  rankHow: () => openRankHow(),
  rankPlan: () => openRankPlan(),
  how: () => openHow(), repsOpen: () => openReps(), repsFix: () => repsFix(), mythsOpen: () => openMyths(), orderOpen: () => openOrder(), orderFix: () => orderFix(), orderBack: () => orderBack(), orderedOk: () => { localStorage.removeItem(ORDERED); closeSheet(); render(); }, tunedOpen: () => openTuned(), tunedBack: () => tunedBack(), tunedOk: () => { localStorage.removeItem(TUNED); closeSheet(); render(); }, tuneOpen: () => openTune(), tuneUse: () => tuneUse(), tuneTap: d => { tuneNo.has(d.id) ? tuneNo.delete(d.id) : tuneNo.add(d.id); openTune(true); }, tuneOff: () => { S.settings.tuneOff = tuneKey(planTune()); save(); closeSheet(); render(); toast('Đã ẩn. Tìm “Cập nhật lịch” khi cần'); },
  liftFix: d => liftFix(d.k, d.n),
  rankSwapAll: () => rankSwapAll(),
  rankSwap: d => rankSwap(d.r, d.from, d.to),
  swapTo: d => swapTo(+d.i, d.name),
  offDay: d => { S.offDays = S.offDays || {}; if (d.v) S.offDays[d.k] = d.v; else delete S.offDays[d.k]; save(); render(); if ($('#sheet') && !$('#sheet').hidden && $('.sheet-panel .dd-sec')) openDay(d.k); toast(d.v ? `Đã đánh dấu: ${OFF_KIND[d.v][0]}` : 'Đã bỏ đánh dấu ngày nghỉ'); },
  exUnit: d => { S.exUnit = S.exUnit || {}; if (S.exStep) delete S.exStep[d.name]; // the step was in the other unit
    if (isLb(d.name)) delete S.exUnit[d.name]; else S.exUnit[d.name] = 'lb'; save(); closeSheet(); render(); toast(`${exTitle(d.name)}: ghi tạ bằng ${wUnit(d.name)}`); },
  plateCfg: () => openPlateCfg(),
  exStep: d => openExStep(d.name),
  exStepSet: d => { (S.exStep ||= {})[d.name] = +d.v; save(); closeSheet(); render(); toast(`${exTitle(d.name)}: mỗi nấc ${fmtNum(+d.v)} ${wUnit(d.name)}`); },
  gymStep: d => { S.settings[d.k] = +d.v; save(); openPlateCfg(); render(); },
  setBarKg: d => { S.settings.barKg = +d.v; save(); openPlateCfg(); render(); },
  plateToggle: d => {
    const p = +d.v, cur = new Set(availPlates());
    if (cur.has(p)) { if (cur.size <= 1) { toast('Phải giữ ít nhất 1 loại bánh tạ'); return; } cur.delete(p); } else cur.add(p);
    S.settings.plates = [...cur].sort((a, b) => b - a); save(); openPlateCfg(); render();
  },
  activeNote: () => {
    openSheet(`<div class="sheet-h"><h3>Ghi chú buổi tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      <input id="actNoteIn" value="${esc(S.active.note || '')}" placeholder="VD: Hơi mệt, tập giữ kỹ thuật">
      <button class="btn primary big mt" data-act="saveActiveNote">Lưu ghi chú</button>`);
  },
  saveActiveNote: () => { S.active.note = $('#actNoteIn').value.trim(); save(); closeSheet(); render(); },
  exNote: d => {
    const ex = S.active.exercises[+d.i];
    openSheet(`<div class="sheet-h"><h3>Ghi chú</h3><button class="link" data-act="closeSheet">Đóng</button></div>
      <div class="muted small" style="margin-bottom:8px">${esc(exTitle(ex.name))}, hiện mỗi lần tập bài này.</div>
      <input id="exNoteIn" value="${esc(S.exNotes?.[ex.name] || '')}" placeholder="VD: Ghế số 4, chốt mức 3">
      <button class="btn primary big mt" data-act="saveExNote" data-name="${esc(ex.name)}">Lưu</button>`);
  },
  saveExNote: d => {
    const v = $('#exNoteIn').value.trim(); S.exNotes = S.exNotes || {};
    if (v) S.exNotes[d.name] = v; else delete S.exNotes[d.name];
    save(); closeSheet(); render();
  },
  exSuperset: d => {
    const a = S.active.exercises, i = +d.i, cur = a[i], nxt = a[i + 1];
    if (cur.ss && (!nxt || nxt.ss === cur.ss)) {
      const id = cur.ss;
      a.forEach(e => { if (e.ss === id) delete e.ss; });
      toast('Đã tách siêu hiệp');
    } else if (nxt) {
      const id = cur.ss || uid(); cur.ss = id; nxt.ss = id;
      toast(`Đã ghép siêu hiệp: ${exTitle(cur.name)} + ${exTitle(nxt.name)}`);
    }
    save(); closeSheet(); render();
  },
  toggleSetting: d => {
    S.settings[d.k] = !(S.settings[d.k] ?? !['mediaSession', 'voiceNext'].includes(d.k));
    if (d.k === 'voiceNext' && S.settings.voiceNext) { S.settings.sound = true; if (window.speechSynthesis) say('Còn 10 giây. Hiệp 2. 50 ký, 8 cái', 1.05); else toast('Máy này không có giọng đọc'); } // a sample, also to hear whether the phone can
    save(); render();
  },
  testBeep: () => { beep(); toast('Đã phát tiếng bíp'); },
  nextMeal: () => openNextMeal(),
  nextMealAdd: d => {
    const x = nextIdeas?.ideas[+d.i]; if (!x) return;
    addFood(x.items.map(it => ({ name: it.name, g: Math.round(it.g), kcal: it.kcal, p: it.p, c: it.c, f: it.f, src: 'suggest', ...(it.dish ? { dish: it.dish } : {}) })));
    closeSheet(); render(); toast(`Đã ghi ${fmtNum(Math.round(x.tot.kcal))} kcal`);
  },
  setRir: d => { const ls = S.active?.lastSet; if (!ls) return; const ex = S.active.exercises[ls.i]; ex.sets[ls.j].rir = +d.v; ex.sets[ls.j].g = setGrade(ex, ls.j)?.score; save(); render(); },
  deloadOpen: () => openDeload(),
  deloadStart: () => { closeSheet(); S.deload = { from: Date.now(), until: Date.now() + 7 * 864e5 }; save(); render(); toast('Bắt đầu tuần giảm tải 7 ngày', 3000); },
  deloadEnd: () => { if (confirm('Kết thúc tuần giảm tải?')) { S.deload.until = Date.now(); save(); render(); } },
  deloadSnooze: () => { closeSheet(); S.deloadSnooze = Date.now(); save(); render(); },
  painToggle: d => { S.pain = S.pain || []; const i = S.pain.findIndex(p => p.area === d.a); if (i >= 0) S.pain.splice(i, 1); else S.pain.push({ area: d.a, t: Date.now() }); save(); render(); },
  weekReport: d => openWeekReport(d.w ? +d.w : undefined),
  yearReport: () => openYearReport(), yearReportNav: d => openYearReport(reportYear + +d.v),
  monthReport: d => openMonthReport(d.q ? +d.q : undefined),
  monthReportNav: d => openMonthReport(Math.min(monthNow(), reportMonth + +d.v)),
  weekReportNav: d => { const first = weekStart(Math.min(...S.workouts.map(w => w.startedAt), Date.now())); openWeekReport(Math.max(first, Math.min(weekStart(), reportWeek + +d.v * 7 * 864e5))); },
  collage: () => openCollage(),
  collageSave: () => saveCollage(),
  water: d => { const k = tab === 'nutrition' ? foodDay : logDay(); S.water = S.water || {}; S.water[k] = Math.max(0, waterOf(k) + +d.v); save(); render(); if (+d.v > 0 && waterOf(k) >= waterGoal() && waterOf(k) - +d.v < waterGoal()) toast('Đủ nước hôm nay 💧'); },
  supp: d => { const k = foodDay; S.suppLog = S.suppLog || {}; const l = S.suppLog[k] = suppsOf(k).slice(); const i = l.indexOf(d.s); if (i >= 0) l.splice(i, 1); else l.push(d.s); save(); render(); },
  readySet: d => { readyDraft[d.k] = +d.v; renderReady(); },
  readySleep: d => { readyDraft.sleepAns = +d.v; renderReady(); },
  readyQuick: () => { readyDraft.quick = !readyDraft.quick; renderReady(); },
  readyGo: () => readyGo(false),
  readySkip: () => readyGo(true),
  goalAdd: () => { goalDraft = null; openGoalAdd(); },
  goalKind: d => { goalDraft.kind = d.v; goalDraft.t = null; openGoalAdd(); },
  goalStep: d => { const g = goalDraft; g.t = goalStepTo(g, g.t || goalNow(g) || 0, +d.v); $('#goalT').value = fmtIn(g.t); goalVerdict(); },
  goalSave: () => {
    const g = goalDraft, t = num($('#goalT').value), cur = goalNow({ kind: g.kind, ex: g.ex });
    if (!(t > 0)) { toast('Nhập con số mục tiêu'); return; }
    S.goals = [...(S.goals || []), { id: uid(), kind: g.kind, ...(g.kind === 'lift' ? { ex: g.ex } : {}), target: t, start: cur != null ? Math.round(cur * 10) / 10 : t, t: Date.now() }];
    goalDraft = null; save(); closeSheet(); render(); toast('Đã thêm mục tiêu');
  },
  goalDel: d => dropUndo(() => S.goals, S.goals.findIndex(g => g.id === d.id), 'Đã xóa mục tiêu'),
  setAdj: d => {
    const ls = S.active?.lastSet; if (!ls) return; const ex = S.active.exercises[ls.i];
    for (let k = 0; k < ex.sets.length; k++) if (!ex.sets[k].done) ex.sets[k].w = String(d.w);
    save(); render(); toast(`Các hiệp sau: ${fmtNum(kgShow(ex.name, +d.w))} ${wUnit(ex.name)}`);
  },
  exGo: d => exGo(+d.d),
  focusEx: d => { focusEx = +d.i; render(); requestAnimationFrame(() => $('#ex' + d.i)?.scrollIntoView({ block: 'start', behavior: 'smooth' })); },
  bump: d => {
    const ex = target().exercises[+d.i], cur = ex.sets.findIndex(s => !s.done); if (cur < 0) return;
    const base = num(setVal(ex, cur, 'w')), v = Math.max(0, Math.round((base + +d.v) * 100) / 100);
    for (let j = cur; j < ex.sets.length; j++) if (!ex.sets[j].done) ex.sets[j].w = String(v);
    save(); render();
  },
  skipDue: d => {
    const r = routineBy(d.id); if (!r || !confirm(`Bỏ qua "${r.name}" tuần này và chuyển sang buổi kế tiếp?`)) return;
    S.skips = [...(S.skips || []).filter(s => s.t >= weekStart()), { id: r.id, t: Date.now() }]; save(); render(); toast('Đã bỏ qua, chuyển sang buổi kế tiếp');
  },
  openDay: d => { aiWarm(); openDay(d.k); },
  aiDay: async d => {
    const spin = `<div class="empty">${niuBusy()}AI đang chấm ngày… <span class="ai-sec" data-t0="${Date.now()}"></span></div>`; $('#aiBox').innerHTML = spin;
    const part = t => { const p = partialJSON(t), box = $('#aiBox'); if (box && p?.verdict && p.summary) box.innerHTML = aiDayHtml(p) + spin; };
    try { const a = await aiReviewDay(d.k, part); S.dayAI = { ...(S.dayAI || {}), [d.k]: a }; save(); render(); if ($('#aiBox')) $('#aiBox').innerHTML = aiDayHtml(a) + aiStamp(); }
    catch (e) { if ($('#aiBox')) $('#aiBox').innerHTML = `<div class="muted small" style="color:var(--danger);margin:10px 0">${esc(e.message)}</div><button class="btn big" data-act="aiDay" data-k="${d.k}">Thử lại</button>`; }
  },
  gotoFood: d => { foodDay = d.k; sheetOnClose = null; closeSheet(); tab = 'nutrition'; render(); window.scrollTo(0, 0); },
  backfillDay: d => {
    const r = routineBy(d.id), t = new Date(d.k + 'T18:00').getTime();
    editW = { id: uid(), name: r ? r.name : 'Buổi tập', startedAt: t, endedAt: t + 3600e3, _dur: '60', prs: [], ...(r ? { routineId: r.id, plan: r.exercises.map(e => ({ name: e.name, sets: e.sets, ...(e.reps ? { reps: e.reps } : {}) })) } : {}),
      exercises: (r ? r.exercises : []).map(e => ({ name: e.name, sets: Array.from({ length: e.sets }, () => ({ w: '', r: '', done: true })) })) };
    editOrig = JSON.stringify(editW); sheetOnClose = null; closeSheet(); tab = 'edit'; render(); window.scrollTo(0, 0);
    toast('Nhập kg và reps đã tập rồi bấm Lưu. Set để trống sẽ bị bỏ.', 4000);
  },
  newRoutine: () => { draft = { id: null, name: '', exercises: [] }; renderRoutineSheet(); },
  editRoutine: d => { draft = JSON.parse(JSON.stringify(S.routines.find(r => r.id === d.id))); renderRoutineSheet(); },
  draftAdd: () => openPicker(name => { exPut(draft.exercises, { name, sets: isCardio(name) ? 1 : 3, ...(repsFor(name) ? { reps: repsFor(name) } : {}) }); renderRoutineSheet(); }, renderRoutineSheet, draft.exercises),
  draftDay: d => { if (+d.v) draft.day = +d.v; else delete draft.day; renderRoutineSheet(); },
  draftMove: d => { const i = +d.i, k = i + +d.d, a = draft.exercises; if (a[k]) [a[i], a[k]] = [a[k], a[i]]; renderRoutineSheet(); },
  draftRest: d => { const e = draft.exercises[+d.i]; e.rest = REST_OPTS[(REST_OPTS.indexOf(e.rest || 0) + 1) % REST_OPTS.length]; if (!e.rest) delete e.rest; renderRoutineSheet(); },
  dupRoutine: () => {
    if (!draft) return;
    const copy = { ...JSON.parse(JSON.stringify(draft)), id: uid(), name: (draft.name.trim() || 'Buổi tập') + ' (bản sao)' };
    delete copy.tpl; delete copy.day;
    S.routines.push(copy); save(); sheetOnClose = null; closeSheet(); draft = null; render(); toast('Đã nhân bản');
  },
  draftSets: d => { const e = draft.exercises[+d.i]; e.sets = Math.min(10, Math.max(1, e.sets + +d.d)); renderRoutineSheet(); },
  draftRemove: d => { draft.exercises.splice(+d.i, 1); renderRoutineSheet(); },
  saveRoutine: () => {
    if (!draft) return;
    if (!draft.name.trim()) { toast('Đặt tên cho buổi nhé'); return; }
    if (!draft.exercises.length) { toast('Thêm ít nhất 1 bài tập'); return; }
    draft.name = draft.name.trim();
    draft.exercises.forEach(e => { if (e.reps) e.reps = e.reps.trim(); if (!e.reps) delete e.reps; });
    if (draft.id) S.routines = S.routines.map(r => r.id === draft.id ? draft : r); else S.routines.push({ ...draft, id: uid() });
    save(); sheetOnClose = null; closeSheet(); draft = null; tab = 'workout'; render(); toast('Đã lưu buổi tập');
  },
  deleteRoutine: () => { const i = S.routines.findIndex(r => r.id === draft?.id), n = draft?.name; closeSheet(); if (i >= 0) dropUndo(() => S.routines, i, `Đã xóa ${n}`); }, // a second tap finds nothing left
  pick: d => {
    const name = d.name, cb = pickCb || (() => {}); pickCb = null;
    const isNew = !DEFAULT_EX.includes(name) && !S.customEx.includes(name) && !getEx(name);
    if (!DEFAULT_EX.includes(name) && !S.customEx.includes(name)) { S.customEx.push(name); save(); }
    sheetOnClose = null; $('#sheet').hidden = true;
    if (isNew) openMuscleChooser(name, cb); else cb(name);
  },
  recSide: d => { recSide = d.v; recSel = null; render(); },
  muscle: d => openMuscle(d.m),
  copyLast: d => {
    const ex = target().exercises[+d.i], s = ex.sets[+d.j], p = lastSets(ex.name)?.[+d.j];
    if (p) { s.w = String(p.w); s.r = String(p.r); save(); render(); }
  },
  mcLoad: d => { if (muscleDraft) { muscleDraft.load = d.v; renderMuscleChooser(); } },
  mcTap: (d, el, e) => { const k = subAt(e.clientX, e.clientY); if (k) A.mcMuscle({ m: SUBS[k][2] }); },
  mcMuscle: ({ m }) => {
    const d = muscleDraft; if (!d) return; const main = d.p.includes(m), help = d.s.includes(m);
    d.p = d.p.filter(x => x !== m); d.s = d.s.filter(x => x !== m); if (main) d.s.push(m); else if (!help) d.p.push(m);
    renderMuscleChooser();
  },
  mcSave: () => {
    const d = muscleDraft; if (!d) return;
    if (!d.p.length) { toast('Chạm vào hình để chọn cơ chính'); return; }
    const gMap = { chest: 'chest', frontDelt: 'shoulders', sideDelt: 'shoulders', rearDelt: 'shoulders', traps: 'back', lats: 'back', midBack: 'back', lowerBack: 'back', biceps: 'arms', triceps: 'arms', forearms: 'arms', abs: 'core', obliques: 'core' };
    S.exMeta[d.name] = { g: gMap[d.p[0]] || 'legs', p: d.p, s: d.s, load: d.load, ...(d.timed ? { timed: true } : {}) };
    const cb = d.cb; muscleDraft = null; save(); sheetOnClose = null; $('#sheet').hidden = true; render(); if (cb) cb(d.name); toast('Đã lưu bài tập');
  },
  addExFromLib: d => {
    if (!S.active) return;
    S.active.exercises.push({ name: d.name, sets: newSets(lastSets(d.name)?.length || 3) });
    save(); closeSheet(); tab = 'workout'; render(); toast(`Đã thêm ${exTitle(d.name)}`);
  },
  editCustomEx: d => openMuscleChooser(d.name, null, true),
  delCustomEx: d => {
    if (!confirm(`Xóa bài tự tạo "${d.name}" khỏi thư viện?`)) return;
    S.customEx = S.customEx.filter(x => x !== d.name); delete S.exMeta[d.name]; save(); closeSheet(); render(); toast('Đã xóa bài tập');
  },
  showEx: d => openExercise(d.name),
  libGroup: d => { libGroup = d.g; libSub = null; render(); },
  libSub: d => { libSub = d.k || null; libGroup = 'all'; render(); },
  libTap: (d, el, e) => { const k = subAt(e.clientX, e.clientY); if (k) A.libSub({ k: k === libSub ? '' : k }); },
  libEquip: d => { libEquip = d.eq; render(); },
  pickGroup: d => { pickGroup = d.g; renderPick($('#pickQ').value); },
  pickEquip: d => { pickEquip = d.eq; renderPick($('#pickQ').value); },
  pSex: d => { pDraft.sex = d.v; render(); },
  pGoal: d => { pDraft.goal = d.v; if ($('#pDelta')) pDraft.kcalDelta = GOALS[d.v][1]; if ($('#pProt')) pDraft.protPerKg = d.v === 'cut' ? 2.2 : 2; render(); },
  saveProfile: () => {
    const p = { ...pDraft, age: num(pDraft.age), height: num(pDraft.height), weight: num(pDraft.weight), act: +pDraft.act };
    if (p.age < 12 || p.age > 90 || p.height < 120 || p.height > 230 || p.weight < 30 || p.weight > 250) { toast('Kiểm tra lại tuổi, chiều cao, cân nặng'); return; }
    if ($('#pDelta')) {
      const kd = num($('#pDelta').value), pr = num($('#pProt').value), ft = num($('#pFat').value);
      if (isFinite(kd) && kd >= -1200 && kd <= 1200) p.kcalDelta = kd;
      if (pr >= 1 && pr <= 3.5) p.protPerKg = pr;
      if (ft >= 15 && ft <= 50) p.fatPct = ft;
    }
    if (p.birth && ageOf(p.birth) !== p.age) delete p.birth;
    const was = S.profile; if (was && (was.goal !== p.goal || was.act !== p.act || (was.kcalDelta ?? null) !== (p.kcalDelta ?? null)) && targets({ ...was, weight: p.weight }).kcal !== targets(p).kcal) p.adjT = Date.now(); // another number of calories: weigh-ins from before say nothing about it
    S.profile = p; save(); nutEdit = false; pDraft = null; render(); window.scrollTo(0, 0);
  },
  editProfile: () => { nutEdit = true; pDraft = null; render(); },
  cancelProfile: () => { nutEdit = false; pDraft = null; render(); },
  nextMenu: () => { S.menuIdx = (S.menuIdx + 1) % MENUS.length; save(); render(); },
  closeSheet: () => closeSheet(),
  metric: d => { progMetric = d.k; render(); },
  chartSpan: d => { chartSpan = d.v; render(); },
  setRest: d => { S.settings.rest = +d.v; save(); render(); },
  exportCsv: async () => {
    const q = v => { const s = v == null ? '' : String(v); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const csv = rows => '\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n');
    const d = t => new Date(t), ymd = t => dayKey(t), n = v => v === '' || v == null ? '' : Math.round(num(v) * 100) / 100;
    const train = [['Ngày', 'Giờ', 'Buổi', 'Bài', 'Tên tiếng Việt', 'Hiệp', 'Loại', 'kg / km', 'Reps / phút / giây', 'PR']];
    for (const w of [...S.workouts].sort((a, b) => a.startedAt - b.startedAt)) for (const e of w.exercises) e.sets.forEach((s, j) =>
      train.push([ymd(w.startedAt), hhmm(w.startedAt), w.name, e.name, exVi(e.name) || '', j + 1, (SET_TYPES[s.type || ''] || SET_TYPES[''])[1], n(s.w), n(s.r), (w.prs || []).includes(e.name) ? 'PR' : '']));
    const food = [['Ngày', 'Giờ', 'Bữa', 'Món', 'Gram', 'kcal', 'Đạm (g)', 'Tinh bột (g)', 'Béo (g)']];
    for (const k of Object.keys(S.food || {}).sort()) for (const f of [...S.food[k]].sort((a, b) => a.t - b.t))
      food.push([k, hhmm(f.t), mealOf(f.t), f.name, n(f.g), n(f.kcal), n(f.p), n(f.c), n(f.f)]);
    const body = [['Ngày', 'Giờ', 'Cân nặng (kg)', 'Vòng bụng (cm)', 'Vòng cổ (cm)', 'Vòng hông (cm)']];
    for (const b of [...(S.body || [])].sort((a, b) => a.t - b.t)) body.push([ymd(b.t), hhmm(b.t), n(b.w), n(b.waist), n(b.neck), n(b.hip)]);
    const day = dayKey();
    const files = [['tap-luyen', train], ['an-uong', food], ['co-the', body]].filter(([, r]) => r.length > 1)
      .map(([nm, r]) => new File([csv(r)], `gym-${nm}-${day}.csv`, { type: 'text/csv' }));
    if (!files.length) { toast('Chưa có dữ liệu để xuất'); return; }
    if (navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files, title: 'Gym Log CSV' }); toast(`Đã xuất ${files.length} file CSV`); } catch (e) { /* cancelled */ } return; }
    for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    toast(`Đã tải ${files.length} file CSV`);
  },
  importMerge: () => {
    const d = pendingImport; pendingImport = null; if (!d) return;
    snapTake('Trước khi nhập file'); // the copy is taken at once, only writing it goes on in the background
    const isNew = !S.workouts.length && !S.profile; // a new phone: the settings of the file win
    const ids = new Set(S.workouts.map(w => w.id)), add = d.workouts.filter(w => !ids.has(w.id));
    S.workouts = [...S.workouts, ...add].sort((a, b) => b.startedAt - a.startedAt);
    const rids = new Set(S.routines.map(r => r.id)); S.routines.push(...d.routines.filter(r => !rids.has(r.id)));
    S.customEx = [...new Set([...S.customEx, ...(d.customEx || [])])];
    S.exMeta = { ...(d.exMeta || {}), ...S.exMeta };
    S.exNotes = { ...(d.exNotes || {}), ...(S.exNotes || {}) };
    S.exStep = { ...(d.exStep || {}), ...(S.exStep || {}) };
    S.exUnit = { ...(d.exUnit || {}), ...(S.exUnit || {}) };
    S.offDays = { ...(d.offDays || {}), ...(S.offDays || {}) };
    if (d.weekNeed) S.weekNeed = { ...d.weekNeed, ...S.weekNeed }; if (d.planLog) S.planLog = { ...d.planLog, ...S.planLog };
    if (d.cycle && !S.cycle) S.cycle = d.cycle;
    if (!S.profile && d.profile) S.profile = d.profile;
    const bids = new Set((S.body || []).map(b => b.id)); S.body = [...(S.body || []), ...(d.body || []).filter(b => !bids.has(b.id))];
    if (d.photoAt && !(S.photoAt > d.photoAt)) S.photoAt = d.photoAt;
    S.photos = { ...(d.photos || {}), ...(S.photos || {}) };
    S.barcodes = { ...(d.barcodes || {}), ...(S.barcodes || {}) };
    const fids = new Set((S.favMeals || []).map(m => m.id)); S.favMeals = [...(S.favMeals || []), ...(d.favMeals || []).filter(m => !fids.has(m.id))];
    const cfIds = new Set((S.customFoods || []).map(c => c.id)); S.customFoods = [...(S.customFoods || []), ...(d.customFoods || []).filter(c => !cfIds.has(c.id))];
    if (d.famRecent?.length) S.famRecent = [...(S.famRecent || []), ...d.famRecent.filter(x => !(S.famRecent || []).some(y => fold(y.name) === fold(x.name)))].slice(0, 24);
    S.sleep = { ...(d.sleep || {}), ...(S.sleep || {}) }; S.naps = { ...(d.naps || {}), ...(S.naps || {}) };
    if (d.sleepSince && !(S.sleepSince <= d.sleepSince)) S.sleepSince = d.sleepSince;
    for (const [k, v] of Object.entries(d.food || {})) { const have = new Set((S.food[k] || []).map(f => f.id)); S.food[k] = [...(S.food[k] || []), ...v.filter(f => !have.has(f.id))]; }
    for (const [k, v] of Object.entries(d.water || {})) { S.water = S.water || {}; S.water[k] = Math.max(S.water[k] || 0, v); }
    for (const [k, v] of Object.entries(d.suppLog || {})) { S.suppLog = S.suppLog || {}; S.suppLog[k] = [...new Set([...(S.suppLog[k] || []), ...v])]; }
    const old = new Map((S.habits || []).map(h => [fold(h.n), h.id])), same = Object.fromEntries((d.habits || []).filter(h => old.has(fold(h.n))).map(h => [h.id, old.get(fold(h.n))])); // the same habit made on two phones
    if (d.habits?.length) S.habits = [...(S.habits || []), ...d.habits.filter(h => !same[h.id] && !(S.habits || []).some(x => x.id === h.id))];
    for (const [k, v] of Object.entries(d.habitLog || {})) { S.habitLog = S.habitLog || {}; S.habitLog[k] = [...new Set([...(S.habitLog[k] || []), ...v.map(x => same[x] || x)])]; }
    for (const q of ['vitals', 'meds', 'labs', 'todos', 'spend', 'notes', 'bills', 'debts', 'income', 'saves']) if (d[q]?.length) S[q] = [...(S[q] || []), ...d[q].filter(x => !(S[q] || []).some(y => y.id === x.id))];
    for (const [k, v] of Object.entries(d.medLog || {})) { S.medLog = S.medLog || {}; S.medLog[k] = [...new Set([...(S.medLog[k] || []), ...v])]; }
    for (const [k, v] of Object.entries(d.steps || {})) { S.steps = S.steps || {}; S.steps[k] = Math.max(S.steps[k] || 0, v); }
    for (const [k, v] of Object.entries(d.focusLog || {})) { S.focusLog = S.focusLog || {}; const have = new Set((S.focusLog[k] || []).map(x => x.t)); S.focusLog[k] = [...(S.focusLog[k] || []), ...v.filter(x => !have.has(x.t))]; }
    for (const [k, v] of Object.entries(d.calmLog || {})) { S.calmLog = S.calmLog || {}; S.calmLog[k] = Math.max(S.calmLog[k] || 0, v); }
    if (d.noEx?.length) S.noEx = [...new Set([...noEx(), ...d.noEx])];
    if (d.mood) S.mood = { ...d.mood, ...(S.mood || {}) };
    const gids = new Set((S.goals || []).map(g => g.id)); S.goals = [...(S.goals || []), ...(d.goals || []).filter(g => !gids.has(g.id))];
    const pareas = new Set((S.pain || []).map(p => p.area)); S.pain = [...(S.pain || []), ...(d.pain || []).filter(p => !pareas.has(p.area))];
    if (d.deload && (!S.deload || d.deload.until > S.deload.until)) S.deload = d.deload;
    const skey = s => s.id + '|' + s.t; const sks = new Set((S.skips || []).map(skey)); S.skips = [...(S.skips || []), ...(d.skips || []).filter(s => !sks.has(skey(s)))];
    S.dayAI = { ...(d.dayAI || {}), ...(S.dayAI || {}) };
    S.bodyRev = { ...(d.bodyRev || {}), ...(S.bodyRev || {}) };
    S.vPoses = { ...(d.vPoses || {}), ...(S.vPoses || {}) };
    if (d.vDays?.length) S.vDays = [...new Set([...(S.vDays || []), ...d.vDays])];
    if (d.badges) S.badges = { ...d.badges, ...(S.badges || {}) };
    S.settings = isNew ? { ...S.settings, ...(d.settings || {}) } : { ...(d.settings || {}), ...S.settings };
    if (d.niu && typeof d.niu === 'object') { const days = { ...(d.niu.days || {}), ...niuData().days }, on = S.niu.on.length ? S.niu.on : d.niu.on; S.niu = { ...d.niu, ...S.niu, days, on, lv: null }; }
    if (!ptMade() && d.partner?.name) S.partner = ptClean(d.partner);
    if (d.me) S.me = { ...d.me, ...(S.me || {}) };
    const tids = new Set((S.tape || []).map(x => x.id)); if (d.tape?.length) S.tape = [...(S.tape || []), ...d.tape.filter(x => !tids.has(x.id))];
    if (d.quickRecent?.length) S.quickRecent = [...(S.quickRecent || []), ...d.quickRecent].filter((x, i, l) => l.findIndex(y => y.name === x.name && y.kcal === x.kcal && y.p === x.p) === i).slice(0, 6);
    for (const k of ['mePic', 'mealPlan', 'mealPlanDone', 'schedAt', 'weekPlan', 'oldSched', 'adjAt', 'chat', 'wrapSeen']) if (S[k] == null && d[k] != null) S[k] = d[k];
    recomputePRs(); save(); sheetOnClose = null; closeSheet(); render(); toast(`Đã thêm ${add.length} buổi tập mới`);
  },
  importReplace: async () => {
    const d = pendingImport; if (!d || !confirm('Thay thế TOÀN BỘ dữ liệu hiện tại bằng file này?')) return; pendingImport = null;
    await snapTake('Trước khi nhập file');
    S = hydrate(d); restEnd = 0;
    recomputePRs(); save(); sheetOnClose = null; closeSheet(); render(); toast('Đã nhập dữ liệu');
  },
  importData: () => $('#importFile').click(),
  clearAll: () => { if (confirm('Xóa TOÀN BỘ dữ liệu? Không thể hoàn tác. Kho ảnh body vẫn giữ nguyên.') && confirm('Chắc chắn chứ?')) { cloudOut(); S = defaults(); restEnd = 0; save(); snapJob = snapJob.catch(() => {}).then(() => kvPut(SNAPS, [])); render(); toast('Đã xóa'); } },
  snapBack: async d => { if (hasLog(S) && !confirm(`Quay lại bản lưu ${fmtDate(+d.t)}, ${hhmm(+d.t)}? Bản hiện tại được giữ lại trong danh sách.`)) return; if (await snapBack(+d.t)) { sheetOnClose = null; closeSheet(); render(); toast('Đã quay lại bản lưu'); } },
};

document.addEventListener('click', e => {
  unlockAudio(); if (vault.key) vaultTouch();
  const b = e.target.closest('[data-act]'); if (!b) return;
  const fn = A[b.dataset.act]; if (fn) fn(b.dataset, b, e);
});
document.addEventListener('input', e => {
  if (vault.key) vaultTouch();
  const t = e.target, d = t.dataset;
  if (t.id === 'slRange' && $('#sliderBox')) { $('#sliderBox').style.setProperty('--pos', t.value + '%'); return; }
  if (t.id === 'dishN') { const btn = $('[data-act="dishSave"]'); const x = btn && DISHES[+btn.dataset.i]; if (x && $('#dishTot')) { const n = Math.max(0, num(t.value)); $('#dishTot').textContent = `${fmtNum(Math.round(x[3] * n))} kcal · ${Math.round(x[4] * n)} g đạm`; } return; }
  if (t.id === 'mfG') { const btn = $('[data-act="mfPickSave"]'); const f = btn && FOODS[btn.dataset.name]; if (f && $('#mfTot')) { const g = Math.max(0, numK(t.value)) / 100; $('#mfTot').textContent = `${fmtNum(Math.round(f[0] * g))} kcal · ${Math.round(f[1] * g)} g đạm`; } return; }
  if (d.dr != null && draft) { draft.exercises[+d.dr].reps = t.value; return; }
  if (d.rep != null && repeatDraft) { repeatDraft.items[+d.rep].on = t.checked; $('#repTot').textContent = repeatTotText(); return; }
  if (/^pd[KPCFG]$/.test(t.id) && prodDraft) { prodTot(); return; }
  if (t.id === 'qaK' || t.id === 'qaP') t.value = t.value.replace(/[^\d.,]/g, '');
  if (t.id === 'histQ') { histQ = t.value; if ($('#histList')) $('#histList').innerHTML = histListHtml(); figFill(); return; }
  if (d.f && target()) { const ex = target().exercises[+d.i], s = ex.sets[+d.j], v = d.f === 'w' && t.value.trim() !== '' && isLb(ex.name) ? String(kgIn(ex.name, t.value)) : t.value, ok = d.f in SET_MAX ? setOk(d.f, v) : v; s[d.f] = ok; if (ok !== v) { t.value = fmtIn(d.f === 'w' ? kgShow(ex.name, num(ok)) : ok); toast(num(v) < 0 ? 'Không nhập số âm' : `Tối đa ${fmtNum(d.f === 'w' ? kgShow(ex.name, SET_MAX.w) : SET_MAX.r)}`); } save(); }
  else if (d.bind === 'activeName' && S.active) { S.active.name = t.value; save(); }
  else if (d.bind === 'editName' && editW) editW.name = t.value;
  else if (d.bind === 'editNote' && editW) editW.note = t.value;
  else if (t.id === 'editStart' && editW) { const ts = new Date(t.value).getTime(); editW.startedAt = isFinite(ts) ? ts : NaN; }
  else if (t.id === 'editDur' && editW) editW._dur = t.value;
  else if (d.bind === 'draftName' && draft) draft.name = t.value;
  else if (t.id === 'setGoalLabel') { S.settings.goalLabel = t.value; save(); }
  else if (t.id === 'setGoalDate' && t.value) { S.settings.goalDate = t.value; save(); }
  else if (t.id === 'pickQ') renderPick(t.value);
  else if (t.id === 'mfQ') renderManualList(t.value);
  else if (t.id === 'progQ') renderProgList(t.value);
  else if (t.id === 'calcW' || t.id === 'calcR') calcOut();
  else if (t.id === 'goalEx' && goalDraft) { goalDraft.ex = t.value; goalDraft.t = null; openGoalAdd(); }
  else if (t.id === 'goalT' && goalDraft) { goalDraft.t = num(t.value) || null; goalVerdict(); }
  else if (t.id === 'shBed' || t.id === 'shWake') sleepLive();
  else if (d.slm != null) { if (sleepDraft[+d.slm]) sleepDraft[+d.slm][d.f2] = t.value; sleepLive(); }
  else if (t.id === 'setBed' && t.value) { S.settings.sleepBed = t.value; save(); }
  else if (t.id === 'setSupps') { S.settings.supps = t.value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 8); save(); }
  else if ((t.id === 'vCmpA' || t.id === 'vCmpB') && vault.key) cmpPick(t.id === 'vCmpB' ? 1 : 0, +t.value, '');
  else if ((t.id === 'vDayA' || t.id === 'vDayB') && vault.key) { const i = t.id === 'vDayB' ? 1 : 0; cmpPick(i, cmpSides()[i].w, t.value); }
  else if (t.id === 'slotDay' && slot) { slot.k = t.value; slot.guessed = false; $('.slot-hint')?.remove(); }
  else if (t.id === 'slotTime' && slot && t.value) { slot.time = t.value; slot.meal = mealOf(slotTime()); slot.guessed = false; $('.slot-hint')?.remove();
    document.querySelectorAll('[data-act="setSlotMeal"]').forEach(b => b.classList.toggle('on', b.dataset.v === slot.meal)); if ($('#mfList')) renderManualList($('#mfQ').value); }
  else if (t.id === 'mealHint' && mealDraft) mealDraft.hint = t.value;
  else if (t.id === 'feG' && foodEditing) { const b = foodEditing.base, g = numK(t.value); if (b.g > 0 && g > 0) { const k = g / b.g; $('#feK').value = fmtIn(Math.round(b.kcal * k)); $('#feP').value = fmtIn(Math.round(b.p * k * 10) / 10); $('#feC').value = fmtIn(Math.round(b.c * k * 10) / 10); $('#feF').value = fmtIn(Math.round(b.f * k * 10) / 10); } }
  else if (t.id === 'feName' && foodEditing) { const dish = DISHES.find(x => x[0] === t.value); if (dish) { $('#feG').value = dish[2]; $('#feK').value = dish[3]; $('#feP').value = dish[4]; $('#feC').value = dish[5]; $('#feF').value = dish[6]; foodEditing.base = { g: dish[2], kcal: dish[3], p: dish[4], c: dish[5], f: dish[6] }; } }
  else if (d.mi != null && mealDraft) {
    const it = mealDraft.items[+d.mi]; if (!it) return;
    if (d.k === 'name') {
      it.name = t.value;
      const dish = DISHES.find(x => x[0] === t.value), fd = FOODS[t.value];
      if (dish || fd) {
        if (dish) Object.assign(it, { grams: dish[2], kcal: dish[3], protein: dish[4], carbs: dish[5], fat: dish[6] });
        else { const g = it.grams || 100; Object.assign(it, { grams: g, kcal: fd[0] * g / 100, protein: fd[1] * g / 100, carbs: fd[2] * g / 100, fat: fd[3] * g / 100 }); }
        it.per = { kcal: it.kcal / it.grams, protein: it.protein / it.grams, carbs: it.carbs / it.grams, fat: it.fat / it.grams };
        $('#mig' + d.mi).value = fmtIn(Math.round(it.grams)); $('#mik' + d.mi).value = fmtIn(Math.round(it.kcal)); $('#mip' + d.mi).value = fmtIn(Math.round(it.protein));
      }
    } else if (d.k === 'grams') {
      it.grams = numK(t.value); for (const k of ['kcal', 'protein', 'carbs', 'fat']) it[k] = (it.per[k] || 0) * it.grams;
      $('#mik' + d.mi).value = fmtIn(Math.round(it.kcal)); $('#mip' + d.mi).value = fmtIn(Math.round(it.protein));
    } else { const k = d.k, v = numK(t.value); if (k === 'kcal' && it.kcal > 0) { const f = v / it.kcal; it.carbs *= f; it.fat *= f; } it[k] = v; if (it.grams > 0) it.per[k] = v / it.grams; }
    $('#mealTot').textContent = `${fmtNum(Math.round(mealDraft.items.reduce((a, i) => a + (i.kcal || 0), 0)))} kcal · ${Math.round(mealDraft.items.reduce((a, i) => a + (i.protein || 0), 0))} g đạm`;
  }
  else if (t.id === 'libQ') { libQ = t.value; $('.lb').hidden = !!libQ.trim(); $('#libList').innerHTML = libList(); if (libSub) $('#lbN').textContent = libNames().length + ' bài'; }
  else if (pDraft && { pAge: 'age', pHeight: 'height', pWeight: 'weight', pAct: 'act' }[t.id]) pDraft[{ pAge: 'age', pHeight: 'height', pWeight: 'weight', pAct: 'act' }[t.id]] = t.value;
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.rep != null && repeatDraft) { repeatDraft.items[+t.dataset.rep].on = t.checked; $('#repTot').textContent = repeatTotText(); }
  else if (t.dataset.groc != null) { const set = new Set(S.groceryDone || []); if (t.checked) set.add(t.dataset.groc); else set.delete(t.dataset.groc); S.groceryDone = [...set]; S.groceryAt = Date.now(); save(); if ($('#grLeft')) $('#grLeft').textContent = groceryLeft(groceryItems(), set); }
  else if (t.id === 'mcTimed' && muscleDraft) { muscleDraft.timed = t.checked; }
  else if (t.dataset.bind === 'progEx') { progEx = t.value; render(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pickQ') { const f = document.querySelector('#pickList .pick, #pickList .ex-row'); if (f) f.click(); } });
$('#labelFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) labelFromPhoto(f); });
for (const q of ['#scanFile', '#scanPick']) $(q).addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) scanFromPhoto(f); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'scanCode') lookupBarcode(e.target.value); });
$('#famFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || !famDraft) return;
  try { await famPhoto(f); } catch (err) { toast(err.message); }
});
$('#mealFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const img = await photoToJpeg(f);
    // A library photo taken earlier (15 min – 7 days ago): guess its day and meal from the file time.
    const lm = f.lastModified, age = Date.now() - lm;
    slot = age > 15 * 6e4 && age < 7 * 864e5 ? { k: dayKey(lm), meal: mealOf(lm), time: hhmm(lm), guessed: true } : newSlot(foodDay);
    mealDraft = { img, stage: 'note', hint: '', items: [] };
    renderMealSheet();
  } catch (err) { toast(err.message); }
});
$('#vaultFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  vault.pendingFile = f;
  if (vault.key) vaultPreview(); else toast('Mở khóa kho ảnh để lưu ảnh vừa chọn', 4000);
});
$('#vaultImportFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { await vaultImportFile(await f.text()); }
  catch (err) { toast(err.message, 4500); }
});
$('#importFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (d?.gymlogLock) bkAsk(d); else importOpen(d);
  } catch (err) { toast('File không hợp lệ'); }
});

render(); window.gymOk?.(); tick(); requestWake(); mediaLoaded = stateLoad().then(mediaLoad); mediaLoaded.then(foodRepair).catch(() => {}); mediaLoaded.then(focusGo).catch(() => {}); // a focus session goes on after iOS closed the app
// once a day a copy of everything; an empty app with copies still there offers the latest one
if (!TEST) mediaLoaded.then(async () => {
  if (hasLog(S)) return setTimeout(snapTake, 3000);
  const x = stateReady && (await snapList()).find(q => q.n); if (!x || hasLog(S)) return;
  openSheet(`<div class="sheet-h"><h3>Dữ liệu đang trống</h3><button class="link" data-act="closeSheet">Đóng</button></div><p class="muted">Trong máy còn bản lưu ${fmtDate(x.t)}, có ${x.n} buổi tập.</p><button class="btn primary big mt" data-act="snapBack" data-t="${x.t}">Lấy lại dữ liệu</button>`);
}).catch(() => {});
// An edit in progress is written down when the app goes out of sight and comes back if iOS closed the app meanwhile.
const DRAFT = KEY + '.draft' + TEST;
function draftKeep() {
  const e = tab === 'edit' && editW && JSON.stringify(editW) !== editOrig, r = !e && draft;
  try { if (e || r) localStorage.setItem(DRAFT, JSON.stringify({ t: Date.now(), ...(e ? { editW, editOrig } : { draft }) })); else localStorage.removeItem(DRAFT); } catch (x) { /* full: nothing to keep it in */ }
}
function draftBack() {
  let d = null; try { d = JSON.parse(localStorage.getItem(DRAFT)); localStorage.removeItem(DRAFT); } catch (x) { /* unreadable */ }
  if (!d || Date.now() - d.t > 864e5 || !$('#sheet').hidden) return false;
  if (d.editW) { editW = d.editW; editOrig = d.editOrig; if (editW.startedAt == null) editW.startedAt = JSON.parse(editOrig).startedAt; tab = 'edit'; render(); }
  else if (d.draft) { draft = d.draft; tab = 'workout'; render(); renderRoutineSheet(); } else return false;
  toast('Đã mở lại bản đang sửa dở', 3500); return true;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') draftKeep(); else { const old = shownDay !== dayKey() + logDay(); dayRoll(); if (old && $('#sheet').hidden && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) render(); } }); // back on another day
window.addEventListener('pagehide', draftKeep);
if (!TEST) mediaLoaded.then(draftBack).catch(() => {});
// Meal photos taken without network go to the AI as soon as the phone is online again.
window.addEventListener('online', () => { render(); setTimeout(runMealQueue, 1500); });
window.addEventListener('offline', () => render());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { runMealQueue(); if (!TEST) { askOpen(); tuneAuto(); orderAuto(); } } });
if (!TEST) mediaLoaded.then(() => { if (cloudBack()) return; setTimeout(() => { askOpen(); setupFirst(); tuneAuto(); orderAuto(); }, 1200); }).catch(() => {}); // coming back from Google or Facebook goes first
// iOS: after the keyboard closes, fixed bars (tabs, rest timer) can stay where the keyboard's top edge was
// until the page scrolls. A one-pixel scroll puts them back at the bottom.
const kbNudge = () => setTimeout(() => { if (document.activeElement?.matches('input,textarea,select')) return; const y = scrollY; scrollTo(scrollX, y + 1); scrollTo(scrollX, y); }, 150);
document.addEventListener('focusout', kbNudge);
for (const ev of ['input', 'change', 'click']) document.addEventListener(ev, aftPaint); // after the handlers above
// Typing a weight on the stage redraws the plates once the number is final.
document.addEventListener('change', e => { if (e.target.matches?.('.sg-n')) render(); });
window.visualViewport?.addEventListener('resize', kbNudge);
setTimeout(runMealQueue, 2000);
if (!TEST) setTimeout(() => vaultCount().then(() => { if (vaultDue() && tab === 'workout' && $('#sheet').hidden && !document.activeElement?.matches('input,textarea,select')) render(); }).catch(() => {}), 2500);
setTimeout(() => { try { checkBadges(); } catch (e) {} }, 2500);
if (/[?&]check/.test(location.search)) { history.replaceState(null, '', location.pathname); eveningCheck(true); } else eveningCheck(false);
// The app always opens from the phone's cache. A new version downloads in the background and is switched on
// only while the app is out of sight with nothing open, so it never reloads under the user's fingers.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const sw = navigator.serviceWorker;
  let reg = null, switching = false;
  const idle = () => document.visibilityState === 'hidden' && !S.active && $('#sheet').hidden && !document.getElementById('wow');
  window.addEventListener('load', () => sw.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; return sw.ready; })
    .then(r => setTimeout(() => r.active?.postMessage('media'), 4000)).catch(() => {}));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reg?.update().catch(() => {});
    else if (reg?.waiting && idle()) { switching = true; reg.waiting.postMessage('update'); }
  });
  sw.addEventListener('controllerchange', () => { if (switching && idle()) location.reload(); switching = false; });
}
