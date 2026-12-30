// Home screen, weekly schedule, active workout screen, routines, rest timer, starting a session.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

// Pick what to train today: today's scheduled routine, else the most recovered routine, else a ready split.
function homeSuggestion() {
  const r = recovery();
  const musclesOf = rt => [...new Set(rt.exercises.flatMap(e => getEx(e.name)?.p || []))];
  const score = rt => { const ms = musclesOf(rt); return ms.length ? ms.reduce((a, m) => a + r[m].pct, 0) / ms.length : 0; };
  const pack = (k, rt, extra = {}) => ({ k, title: rt.name, sub: `${rt.exercises.length} bài · ${rt.exercises.reduce((t, e) => t + e.sets, 0)} hiệp`,
    act: `data-act="startRoutine" data-id="${rt.id}"`, min: estMinutes(rt.exercises), tag: dayTag(rt.exercises), ...extra });
  const st = schedState();
  if (st && st.due) {
    const d = st.due, extra = {};
    const on = Object.keys(st.plan).find(x => st.plan[x] === d); // the next session is on a later day: today is done or a day of rest
    if (on > st.dow && !st.lag) extra.rest = `${st.trainedToday ? 'Hôm nay tập xong' : 'Hôm nay nghỉ'}. ${dayAhead(+on)}:`;
    if (!st.trainedToday) {
      extra.skip = d.id;
      const tired = musclesOf(d).filter(m => r[m].lastH != null && r[m].pct < 60).sort((a, b) => r[a].pct - r[b].pct);
      if (tired.length) extra.tired = tired.slice(0, 3).map(m => [MUSCLES[m], r[m].pct]), extra.warn = `${tired.slice(0, 2).map(m => `${MUSCLES[m]} mới hồi ${r[m].pct}%`).join(', ')}, nên tập nhẹ`;
      if (st.lag && st.todayR && st.todayR !== d && !weekPlan()) extra.alt = st.todayR;
    }
    if (st.dropped.length && (st.lag || st.trainedToday))
      extra.note = `${st.dropped.map(x => (x.name.split('·')[1] || x.name).trim()).join(', ')} tuần này không kịp${st.restLeft.length ? ` · có thể tập bù vào ${st.restLeft.map(x => DOW_VI[x]).join(' hoặc ')}` : ', tuần sau lịch bắt đầu lại'}.`;
    const k = st.trainedToday ? 'Buổi tiếp theo'
      : st.lag ? 'Bù buổi lỡ'
      : st.todayR === d && !st.off ? 'Lịch hôm nay'
      : 'Buổi tiếp theo';
    return pack(k, d, extra);
  }
  if (S.routines.length) {
    const best = [...S.routines].sort((a, b) => score(b) - score(a))[0];
    return pack(st ? 'Xong lịch tuần' : S.workouts.length ? 'Gợi ý' : '', best);
  }
  // No routine yet: a sample workout for the first fully recovered split (core if none).
  const key = ['push', 'pull', 'legs'].find(k => SPLITS[k].muscles.every(m => r[m].pct >= 90)) || 'core', sp = SPLITS[key], exs = sp.ex.map(name => ({ name, sets: 3 }));
  return { k: !S.workouts.length ? 'Buổi đầu tiên' : key === 'core' ? 'Tập nhẹ' : 'Gợi ý',
    title: sp.name, sub: `${sp.ex.length} bài · ${sp.desc}`, act: `data-act="startSplit" data-k="${key}"`, min: estMinutes(exs), tag: dayTag(exs) };
}
// Rough session length: each set ~40 s of work plus its rest; cardio uses the minutes in its target.
function estMinutes(exs) {
  const sec = exs.reduce((t, e) => t + (isCardio(e.name) ? (parseInt(e.reps) || 15) * 60 : e.sets * (40 + (e.rest || S.settings.rest))), 0);
  return Math.max(5, Math.round(sec / 300) * 5);
}
function dayTag(exs) {
  const n = {}; let tot = 0;
  exs.forEach(e => { const x = getEx(e.name); if (!x || x.g === 'cardio') return; x.p.forEach(m => { n[m] = (n[m] || 0) + e.sets; tot += e.sets; }); });
  if (!tot) return '';
  const share = ms => ms.reduce((a, m) => a + (n[m] || 0), 0) / tot;
  const legs = share(['quads', 'hamstrings', 'glutes', 'calves', 'adductors']), core = share(['abs', 'obliques']);
  const push = share(['chest', 'frontDelt', 'sideDelt', 'triceps']), pull = share(['lats', 'midBack', 'biceps', 'traps', 'forearms', 'lowerBack']);
  if (legs >= .5) return 'Leg Day';
  if (core >= .5) return 'Core Day';
  if (legs > .25) return 'Full Body';
  if (push >= .7 * (push + pull)) return 'Push Day';
  if (pull >= .7 * (push + pull)) return 'Pull Day';
  return 'Upper Body';
}
// Consecutive training days, skipping rest days of the weekly schedule.
// Sick / travel days the user marked: they neither break the streak nor count as a missed session.
const OFF_KIND = { sick: ['Nghỉ ốm', 'drop'], trip: ['Công tác / bận', 'calendar'] };
const offDay = k => S.offDays?.[k] || null;
function streakDays() {
  const days = new Set(S.workouts.map(w => dayKey(w.startedAt))), sched = S.routines.some(r => r.day);
  const restDay = d => sched && !plannedOn(+d);
  const d = new Date(); if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  for (let i = 0; i < 400; i++, d.setDate(d.getDate() - 1)) { if (days.has(dayKey(d))) n++; else if (!restDay(d) && !offDay(dayKey(d))) break; }
  return n;
}

// Home: everything still to do today, as one row of small buttons
function todayTasks() {
  if (!S.profile && !S.workouts.length) return '';
  const out = [], hr = new Date().getHours(), t0 = dayStart(dayKey()), cj = cloudJob();
  if (oldHome()) out.push(['moveOpen', 'download', 'App mới', '']); if (cj) out.push(['cloud', 'user', cj[1], '']);
  if (!lastNight() && hr >= 4) out.push(['sleepLog', 'moon', 'Giấc ngủ', `data-k="${dayKey()}"`]);
  if (!(S.body || []).some(b => b.w && b.t >= t0) && hr < 12) out.push(['weighOpen', 'scale', 'Cân', '']);
  const bp = bodyPending(), photoDue = !S.photoAt || daysAgo(S.photoAt) >= 7;
  if (bp || photoDue) out.push(['openVault', 'camera', bp === 'review' ? 'Chấm body' : bp === 'retake' ? 'Chụp lại body' : 'Ảnh body', '']);
  const wa = bodyLog().filter(b => b.waist).pop(); if (S.profile && (!wa || daysAgo(wa.t) >= 14)) out.push(['weighOpen', 'scale', 'Đo bụng', 'data-k="waist"']);
  const sp = (S.settings.supps || []).filter(s => !suppsOf(dayKey()).includes(s)); if (sp.length && hr >= 12) out.push(['tab', 'check', sp[0] + (sp.length > 1 ? ` +${sp.length - 1}` : ''), 'data-tab="nutrition"']);
  if (hr >= 15 && waterOf(dayKey()) < waterGoal() / 2) out.push(['water', 'drop', 'Uống nước', 'data-v="250"']);
  if (vaultDue()) out.push(['vaultExport', 'download', 'Xuất ảnh', '']);
  if (backupDue(7)) out.push(['exportData', 'download', 'Sao lưu', '']);
  return out.length ? `<div class="tasks"><span>Cần làm</span><div class="tasks-row">${out.map(([a, i, l, x]) => `<button class="task" data-act="${a}" ${x}>${ic(i)}${l}</button>`).join('')}</div></div>` : '';
}
// One session of the user: tap to start it, the pencil changes it. on: today's, note: a small line above the name
function routineRow(r, on, day = '', more = '') {
  const f = figOf(r.exercises), n = r.exercises.length, own = S.routines.some(x => x.id === r.id);
  return `<div class="rt${on ? ' on' : ''}"><button class="rt-main" data-act="startRoutine" data-id="${r.id}">${figHtml(f)}
      <span class="grow">${on ? '<small class="rt-t">Hôm nay</small>' : ''}<div class="rt-name">${esc(plainName(r.name))}</div>
      ${n ? `<span class="rt-x" aria-hidden="true">${r.exercises.slice(0, 4).map(e => `<i>${exThumbSm(e.name)}</i>`).join('')}${n > 4 ? `<i class="m">+${n - 4}</i>` : ''}</span>` : ''}<div class="rt-sub" aria-label="${n} bài, ${estMinutes(r.exercises)} phút">${day ? day + ' ' : ''}${ic('clock')}${estMinutes(r.exercises)}'</div></span></button>
    ${own ? `<button class="icon" data-act="editRoutine" data-id="${r.id}" aria-label="Sửa buổi ${esc(plainName(r.name))}">${ic('edit')}</button>` : ''}${more}</div>`;
}
// The week as a line from Monday to Sunday: what was done, what comes, what was missed. Sessions without a place on it are folded up below
function weekBoard(st) {
  const list = l => l.map(r => routineRow(r, false, r.day ? (r.day < 7 ? 'T' + (r.day + 1) : 'CN') : '')).join('');
  if (!st) return `<div class="section-h"><h2 class="hs">Các buổi của tôi</h2></div>${S.routines.length ? list(sortedRoutines()) : `<button class="btn ghost big" data-act="newRoutine">${ic('plus')} Tạo lịch đầu tiên</button>`}`;
  const ws = weekStart(), goal = weekGoal(), shown = new Set(); let n = 0;
  const rows = [1, 2, 3, 4, 5, 6, 7].map(d => {
    const noon = ws + (d - .5) * 864e5, k = dayKey(noon), did = trainedOn(k), r = st.plan[d], off = offDay(k), now = d === st.dow; n += did.length;
    const row = (cls, html) => `<li class="w-${cls}${now ? ' now' : ''}"><span class="wb-d">${d < 7 ? 'T' + (d + 1) : 'CN'}</span><i>${cls === 'ok' ? ic('check') : ''}</i><div>${html}</div></li>`, quiet = t => `<p>${t}</p>`;
    if (did.length) return row('ok', did.map(w => { const v = volume(w), m = Math.round((w.endedAt - w.startedAt) / 6e4); return `<button class="wb-w" data-act="reviewOpen" data-id="${esc(w.id)}"><span class="grow"><b>${esc(plainName(w.name))}</b><small>${[m > 0 ? m + ' phút' : '', v ? tileKg(v).join(' ') : ''].filter(Boolean).join(', ')}</small></span>${ic('chev')}</button>`; }).join(''));
    if (off) return row('no', quiet(OFF_KIND[off][0]));
    if (r) { shown.add(r.id); return row('go', routineRow(r, now, '', st.due === r && !st.trainedToday ? `<button class="text-btn wb-s" data-act="skipDue" data-id="${r.id}">Bỏ qua buổi này</button>` : '')); }
    if (d < st.dow && plannedOn(noon) && noon > (S.schedAt || 0) && S.workouts.some(w => w.startedAt < noon)) return row('miss', quiet('Lỡ buổi'));
    return row('no', quiet('Nghỉ'));
  }).join('');
  const rest = sortedRoutines().filter(r => !shown.has(r.id));
  return `<div class="section-h"><h2 class="hs">${weekPlan() ? 'Tuần này, đã xếp lại' : 'Tuần này'}</h2><span class="wb-n"><b>${n}</b>/${goal} buổi</span></div><ol class="wb">${rows}</ol>${rest.length ? foldCard('rtRest', 'Buổi khác', rest.length + ' buổi', list(rest)) : ''}`;
}
function viewWorkout() {
  const a = S.active;
  if (!a) {
    const st = schedState(), off = offDay(dayKey());
    return `${homeTop()}
    ${off ? `<div class="deload-line">${ic(OFF_KIND[off][1])} ${OFF_KIND[off][0]}<button class="link" data-act="offDay" data-k="${dayKey()}" data-v="">Bỏ</button></div>` : ''}
    ${niuOn() ? '' : todayTasks()}${sleepWarn()}${deloadOn() ? deloadCard() : ''}${cycleNow() ? cycleCard() : ''}
    <div class="pills hm-p"><button data-act="quickOpen">${ic('edit')}Ghi nhanh</button><button data-act="startEmpty">${ic('plus')}Tự chọn bài</button><button data-act="hiit">${ic('clock')}HIIT</button><button data-act="newRoutine">${ic('calendar')}Tạo buổi</button></div>
    ${questRow()}${weekBoard(st)}
    ${(l => l ? `<div class="section-h"><h2 class="hs">Gợi ý</h2></div><div class="gy">${l}</div>` : '')(tuneRow() + orderRow() + (deloadOn() ? '' : deloadCard()) + (cycleNow() ? '' : cycleCard()) + yearCall())}
    ${schedSeq().length ? '<div class="section-h"><h2 class="hs">Lịch tập</h2></div>' : ''}${schedRows()}
    ${S.routines.some(r => r.tpl) ? '' : `<button class="btn ghost big mt" data-act="loadTemplate">${ic('calendar')} Lịch tập mẫu</button>`}
    <button class="btn ghost big mt" data-act="aiPlanOpen">${ic('bolt')} AI tạo lịch tập</button>`;
  }
  return viewActive();
}
// The exercise shown expanded: the one the user tapped, else the first with an unfinished set.
let focusEx = null;
function focusIndex() {
  const ex = S.active.exercises;
  if (focusEx != null && ex[focusEx]) return focusEx;
  const i = ex.findIndex(e => e.sets.some(s => !s.done));
  return i < 0 ? ex.length - 1 : i;
}
let exAllOpen = false;
const activeMs = a => Date.now() - a.startedAt - (a.pausedMs || 0) - (a.pausedAt ? Date.now() - a.pausedAt : 0);
// A session nobody ended: 40 minutes after the last ticked set the clock no longer counts.
const IDLE = 40 * 6e4, idleMs = a => Date.now() - (a.lastAt || a.startedAt);
const sessionMs = a => a.lastAt && idleMs(a) > IDLE ? Math.min(activeMs(a), (a.lastMs || 0) + 6e4) : activeMs(a);
const resumeAt = (a, ms) => { const now = Date.now(); a.pausedAt = null; a.pausedMs = now - a.startedAt - ms; a.lastAt = now; a.lastMs = ms; a.restLeft = 0; restEnd = 0; holdRun = null; }; // the clock goes on from ms
function askOpen() {
  const a = S.active; if (!a || idleMs(a) <= IDLE || !$('#sheet').hidden || document.getElementById('wow')) return false;
  const n = a.exercises.reduce((k, e) => k + e.sets.filter(s => s.done).length, 0), t = a.lastAt || a.startedAt, day = dayKey(t) === dayKey() ? '' : ' ' + dayLabel(dayKey(t)).toLowerCase();
  openSheet(`<div class="sheet-h"><h3>Buổi tập còn mở</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <p class="muted">${esc(plainName(a.name))}. ${n ? `${n} hiệp đã xong, hiệp cuối lúc ${hhmm(t)}${day}.` : `Bắt đầu lúc ${hhmm(t)}${day}, chưa có hiệp nào.`}</p>
    ${n ? `<button class="btn primary big mt" data-act="finishWorkout" data-force="1">Kết thúc${a.lastAt ? ' lúc ' + hhmm(t) : ''}</button><button class="btn big mt" data-act="goOn">Tập tiếp</button>` : '<button class="btn primary big mt" data-act="goOn">Tập tiếp</button><button class="btn big mt" data-act="cancelWorkout">Bỏ buổi này</button>'}`);
  return true;
}
// The workout just ended can be opened again for 3 hours, unless another one is running or it was edited since.
const canReopen = w => !S.active && S.lastActive?.id === w.id && Date.now() - S.lastActive.t < 3 * 36e5;
function reopenWorkout(id) {
  const w = S.workouts.find(x => x.id === id); if (!w || !canReopen(w)) { toast('Không mở lại được buổi này'); return; }
  const x = S.lastActive; S.workouts = S.workouts.filter(y => y !== w); S.active = JSON.parse(x.txt); S.lastActive = null; resumeAt(S.active, x.ms);
  focusEx = null; openId = null; closeSheet(); save(); requestWake(); tab = 'workout'; render(); window.scrollTo(0, 0); toast('Tập tiếp nào');
}
// current exercise and set: the tapped one, else the first unfinished set
function activePos() {
  const a = S.active, i = focusIndex(), ex = a.exercises[i];
  return { i, j: ex ? ex.sets.findIndex(s => !s.done) : -1 };
}
function openPos() {
  const a = S.active, p = activePos(); if (p.j >= 0) return p;
  for (let i = 0; i < a.exercises.length; i++) { const j = a.exercises[i].sets.findIndex(s => !s.done); if (j >= 0) return { i, j }; }
  return { i: p.i, j: -1 };
}
// value shown for a set field: typed value, else target hint, else last time
function setVal(ex, j, f) {
  const s = ex.sets[j]; if (s[f] !== '') return num(s[f]);
  const last = baseSets(ex.name), p = last && (last[j] || last[last.length - 1]);
  if (f === 'w') { const hn = ex.reps ? weightHint(ex.name, ex.reps) : null, base = hn ? hn.w : p ? p.w : 0; return S.active?.wF ? nearLoad(ex.name, base * S.active.wF) : base; }
  if (p && p.w > 0 && !isCardio(ex.name) && !isTimed(ex.name)) { // heavier than last time: offer the reps that can be expected, not last time's
    const w = num(setVal(ex, j, 'w')), same = ex.sets.slice(0, j).filter(x => x.done && x.type !== 'w' && num(x.w) === w).pop();
    const fit = !S.active?.wF && ex.reps ? weightHint(ex.name, ex.reps)?.fit : 0; if (fit && w < p.w - .01) return same ? num(same.r) : fit;
    if (w > p.w + .01) return same ? num(same.r) : Math.max(1, Math.min(p.r, Math.floor(30 * (p.w * (1 + p.r / 30) / w - 1) + .01)));
  }
  const r = parseReps(ex.reps); return p ? p.r : r ? r[1] : isCardio(ex.name) ? 20 : isTimed(ex.name) ? 30 : 10;
}
function abar2() {
  const a = S.active, { i, j } = openPos(), ex = a.exercises[i];
  return `<div class="dh"><div class="grow">${ex && j >= 0 ? `<button class="dh-ex" data-act="showEx" data-name="${esc(ex.name)}"><b>${esc(exTitle(ex.name))}</b></button>` : `<b>${esc(a.name)}</b>`}
    <button class="dh-t" data-act="pauseWorkout" aria-label="${a.pausedAt ? 'Tiếp tục' : 'Tạm dừng'}">${ex && j >= 0 ? `Bài ${i + 1}/${a.exercises.length}&ensp;` : ''}<span id="elapsed">${fmtDur(activeMs(a))}</span>${ic(a.pausedAt ? 'play' : 'pause')}</button></div>
    <button data-act="finishWorkout">Kết thúc</button></div>`;
}
let holdRun = null; // { i, j, start }
const holdSec = () => holdRun ? Math.max(0, Math.floor((Date.now() - holdRun.start) / 1000)) : 0;
// where the exercise lands: the same 3D picture as at the top of the screen, next to the names of the muscles
function exWhere(name, act = `data-act="showEx" data-name="${esc(name)}" aria-label="Xem cách tập"`, wide) { // wide: the page of the exercise, where the living body does the rep (js/live.js). Not during a workout: the body stands on that page
  const on = exSubs(name) || {}, names = t => musNames(SUB_KEYS.filter(k => t(on[k])).map(k => SUBS[k][1].replace(',', ''))), main = names(v => v === 1), help = names(v => v && v < 1);
  return main ? `<div class="${wide ? `exl${S.active ? '' : ' on3'}" data-ex="${esc(name)}` : 'ec-w'}">${heroHtml([{ name }], act)}<div><span>Cơ chính</span><b>${main}</b>${help ? `<span>Cơ phụ</span><p>${help}</p>` : ''}</div></div>` : '';
}
function exCard2(ex, i, curI) {
  const cardio = isCardio(ex.name), timed = isTimed(ex.name), body = isBodyEx(ex.name), n = ex.sets.filter(s => s.done).length, all = n === ex.sets.length;
  const pain = painHit(ex.name), open = i === curI || exAllOpen, cur = ex.sets.findIndex(s => !s.done), last = lastSets(ex.name), hint = ex.reps ? weightHint(ex.name, ex.reps) : null;
  const st = all ? ['done', 'Xong'] : i === curI ? ['cur', 'Đang tập'] : n ? ['part', 'Dở'] : ['todo', 'Chưa'];
  const prevTxt = j => { const p = last && last[j]; return p ? fmtSet(p, ex.name) : '—'; };
  const unitW = wUnit(ex.name), unitR = cardio ? 'phút' : timed ? 'giây' : 'reps', lb = isLb(ex.name), sw = j => kgShow(ex.name, setVal(ex, j, 'w'));
  const note = S.exNotes?.[ex.name];
  const ssTag = ex.ss ? `<em class="st ss">Siêu hiệp</em>` : '';
  const typeTag = s => { const tp = SET_TYPES[s.type || ''] || SET_TYPES['']; return tp[0] ? `<b class="stype ${s.type}">${tp[0]}</b>` : ''; };
  return `<div class="ec ${st[0]}${open ? ' open' : ''}${ex.ss ? ' in-ss' : ''}" id="ex${i}">
    <div class="ec-h"><button class="ec-hb" data-act="focusEx" data-i="${i}">${exPic(ex.name)}
      <span class="grow"><b>${esc(exTitle(ex.name))}</b>${cardio ? '' : `<small class="ec-mu">${musNames(mainMuscles([ex]).map(m => MUSCLES[m]))}</small>`}
        <span class="ec-meta">${all || (n && i !== curI) ? `<em class="st ${st[0]}">${st[1]}</em>` : ''}${ssTag}${pain ? `<em class="st pain">Đau ${esc(pain.area.toLowerCase())}</em>` : ''}${n}/${ex.sets.length} hiệp${ex.reps ? ` · ${esc(ex.reps)}` : ''}${!cardio ? ` <span class="rest-c">${ic('clock')}${fmtRest(ex.rest || S.settings.rest)}</span>` : ''}</span></span></button>
      <button class="icon" data-act="exMenu" data-i="${i}" aria-label="Tùy chọn">⋯</button></div>
    ${open ? `<div class="ec-b">
      ${cardio ? '' : exWhere(ex.name)}
      ${note ? `<button class="ex-pnote" data-act="exNote" data-i="${i}">${ic('edit')}<span>${esc(note)}</span></button>` : ''}
      ${pain && !all ? `<div class="pain-w">${ic('info')}<span class="grow">${pain.level === 'p' ? `Bài này dồn lực vào ${esc(pain.area.toLowerCase())} đang đau${swapCandidates(ex.name).length ? '.' : ', không có bài thay an toàn: nên bỏ hôm nay.'}` : `Bài này có dùng tới ${esc(pain.area.toLowerCase())}: tập nhẹ, đau thì dừng.`}</span>${pain.level === 'p' ? (swapCandidates(ex.name).length ? `<button class="btn" data-act="exSwap" data-i="${i}">Đổi bài</button>` : `<button class="btn" data-act="exRemove" data-i="${i}">Bỏ bài</button>`) : ''}</div>` : ''}
      ${hint || (exLoad(ex.name) && !body) ? `<div class="ec-note">${hintPill(ex.name, hint)}${exLoad(ex.name) && !body ? `<span>${lb ? LOAD_NOTE[exLoad(ex.name)].replace(/^kg/, 'lb') : LOAD_NOTE[exLoad(ex.name)]}</span>` : ''}</div>` : ''}
      ${i === curI ? (wu => wu && wu.length ? `<div class="warm">${ic('flame')}<span>Khởi động: <b>${wu.map(([w, r]) => `${fmtNum(kgShow(ex.name, w))}×${r}`).join(' · ')}</b>${lb ? ' lb' : ''}</span></div>` : '')(warmups(ex, i)) : ''}
      <div class="ec-cols"><span>Hiệp</span><span>Lần trước</span><span>${body ? '' : unitW}</span><span>${unitR}</span><span></span></div>
      ${ex.sets.map((s, j) => `<div class="ec-row ${s.done ? 'done' : i === curI && j === cur ? 'cur' : ''}"><button class="no stype-no" data-act="cycleSetType" data-i="${i}" data-j="${j}" title="Đổi loại hiệp">${typeTag(s) || (j + 1)}</button><span class="pv">${prevTxt(j)}</span>
          <span>${body ? '' : `<input inputmode="decimal" data-i="${i}" data-j="${j}" data-f="w" value="${esc(wField(ex.name, s.w))}" placeholder="${esc(fmtNum(sw(j)))}">`}</span>
          <span><input inputmode="decimal" data-i="${i}" data-j="${j}" data-f="r" value="${esc(s.r)}" placeholder="${esc(fmtNum(setVal(ex, j, 'r')))}"></span>
          ${(g => `<button class="ring-btn${s.done ? ' on' : ''}"${g ? ` style="background:${g.col};border-color:${g.col}"` : ''} data-act="toggleSet" data-i="${i}" data-j="${j}" aria-label="Hoàn thành hiệp">${g ? `<b>${g.score}</b>` : s.done ? ic('check') : ''}</button>`)(setGrade(ex, j))}</div>`).join('')}
      <div class="ec-f">${!timed ? `<button data-act="voiceSet" data-i="${i}">${ic('mic')} Nói</button>` : ''}<button data-act="addSet" data-i="${i}">${ic('plus')} Thêm hiệp</button>${ex.sets.length > 1 ? `<button class="muted" data-act="delSet" data-i="${i}">${ic('minus')} Bớt</button>` : ''}</div>
    </div>` : ''}
  </div>`;
}
function abot() {
  const a = S.active; if (!a) return '';
  const { i, j } = openPos(), ex = a.exercises[i], resting = restEnd > Date.now() && !a.pausedAt;
  if (resting && !restMin) return restFull(ex, j);
  const main = a.pausedAt ? '<button class="cta" data-act="pauseWorkout">Tập tiếp</button>'
    : resting ? `<button class="cta quiet" data-act="restMin" data-v="">Nghỉ <span id="abRest">${fmtDur(restEnd - Date.now() + 999)}</span></button>`
    : ex && j >= 0 ? `<button class="cta" data-act="completeSet">Xong hiệp ${j + 1}</button>`
    : a.exercises.length ? '<button class="cta" data-act="finishWorkout">Kết thúc buổi tập</button>' : '<button class="cta" data-act="addExercise">Thêm bài tập</button>';
  return `<div class="abot" data-state="${a.pausedAt ? 'pause' : resting ? 'rest' : 'set'}">${main}</div>`;
}
function viewActive() {
  const a = S.active, curI = activePos().i, n = a.exercises.filter(e => e.sets.every(s => s.done)).length;
  const cy = a.cyc && CYCLE_PH[a.cyc.ph] && !a.deload ? `<div class="deload-line" style="color:${CYCLE_COL[a.cyc.ph]};background:color-mix(in srgb,${CYCLE_COL[a.cyc.ph]} 12%,transparent)">${ic('calendar')} Tuần ${a.cyc.w}/${a.cyc.n} · ${CYCLE_PH[a.cyc.ph][0]}, dư ${CYCLE_PH[a.cyc.ph][5]} rep</div>` : '';
  return `<div class="act-l">${sleepWarn()}${cy}${a.deload ? `<div class="deload-line">${ic('drop')} Tuần giảm tải, tạ 90%</div>` : a.wF ? `<div class="deload-line">${ic('drop')} Buổi nhẹ, tạ ${Math.round(a.wF * 100)}%</div>` : ''}${a.quick ? `<div class="deload-line" style="color:var(--warn);background:color-mix(in srgb,var(--warn) 12%,transparent)">${ic('clock')} Buổi nhanh 30 phút</div>` : ''}${stage()}${abot()}</div>
    <div class="act-r"><div class="ec-head"><span>Bài tập <b>${n}/${a.exercises.length}</b></span><span class="grow"></span>
      <button class="icon" data-act="exAll" aria-label="${exAllOpen ? 'Thu gọn' : 'Mở tất cả'}">${ic(exAllOpen ? 'minus' : 'grid')}</button>
      <button class="icon add" data-act="addExercise" aria-label="Thêm bài">${ic('plus')}</button></div>
    ${a.exercises.map((ex, i) => exCard2(ex, i, curI)).join('') || '<div class="empty">Thêm bài tập đầu tiên để bắt đầu</div>'}
    <button class="btn big mt" data-act="activeNote">${ic('edit')} ${a.note ? 'Sửa ghi chú buổi tập' : 'Thêm ghi chú buổi tập'}</button>
    <button class="text-btn" data-act="cancelWorkout">Hủy buổi tập</button></div>`;
}
function openExMenu(i) {
  const a = S.active, ex = a.exercises[i], next = a.exercises[i + 1];
  const sameSs = ex.ss && next && next.ss === ex.ss;
  openSheet(`<div class="sheet-h"><h3>${esc(exTitle(ex.name))}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="wt qk-t">${[[`exSwap" data-i="${i}`, 'refresh', 'Đổi bài', 'Máy đang bận'], [`exRest" data-i="${i}`, 'clock', 'Nghỉ', fmtRest(ex.rest || S.settings.rest)], [`showEx" data-name="${esc(ex.name)}`, 'info', 'Cách tập', 'Ảnh và cơ'], ...(hasStep(ex.name) ? [[`exStep" data-name="${esc(ex.name)}`, 'plus', 'Mỗi nấc tạ', `${fmtNum(stepOf(ex.name))} ${wUnit(ex.name)}`]] : [])].map(([a, n, t, v]) => `<button class="wt-b" data-act="${a}">${ic(n)}<b>${t}</b><small>${v}</small></button>`).join('')}</div>
    <div class="menu-list">
      <button data-act="exNote" data-i="${i}">${ic('edit')} ${S.exNotes?.[ex.name] ? 'Sửa ghi chú máy/kỹ thuật' : 'Thêm ghi chú máy/kỹ thuật'}</button>
      ${next ? `<button data-act="exSuperset" data-i="${i}">${ic('bolt')} ${sameSs ? 'Tách siêu hiệp' : 'Ghép siêu hiệp với bài dưới'}</button>` : ex.ss ? `<button data-act="exSuperset" data-i="${i}">${ic('bolt')} Tách siêu hiệp</button>` : ''}
      ${i > 0 ? `<button data-act="exMove" data-i="${i}" data-d="-1">${ic('up')} Chuyển lên</button>` : ''}
      ${i < a.exercises.length - 1 ? `<button data-act="exMove" data-i="${i}" data-d="1"><span style="transform:rotate(180deg);display:inline-flex">${ic('up')}</span> Chuyển xuống</button>` : ''}
      ${isCardio(ex.name) ? `<button data-act="hiit">${ic('clock')} Hẹn giờ HIIT</button>` : ''}
      ${camModeOf(ex.name) ? `<button data-act="camOpen" data-i="${i}">${ic('camera')} Đếm rep bằng camera</button>` : ''}
      ${!isCardio(ex.name) && !isBodyEx(ex.name) ? `<button data-act="exUnit" data-name="${esc(ex.name)}">${ic('barbell')} Đổi sang ${isLb(ex.name) ? 'kg' : 'lb'}</button>` : ''}
      <button class="danger" data-act="exRemove" data-i="${i}">${ic('x')} Xóa bài khỏi buổi</button>
    </div>`);
}
function viewEdit() {
  const w = editW, d = new Date(w.startedAt);
  const local = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  return `
    <div class="card ed-top">
      <input class="name-input" data-bind="editName" value="${esc(w.name)}" aria-label="Tên buổi tập">
      <div class="edit-meta">
        <label>Bắt đầu<input type="datetime-local" id="editStart" value="${local}"></label>
        <label>Số phút tập<input id="editDur" inputmode="numeric" value="${esc(w._dur)}"></label>
      </div>
      <input class="mt" data-bind="editNote" value="${esc(w.note || '')}" placeholder="Ghi chú buổi tập (tùy chọn)">
    </div>
    ${w.exercises.map(exCard).join('') || '<div class="empty">Chưa có bài tập</div>'}
    <button class="btn big" data-act="addExercise">${ic('plus')} Thêm bài tập</button>
    <div class="row gap mt"><button class="btn" data-act="cancelEdit">Hủy</button><button class="btn primary grow" data-act="saveEdit">Lưu thay đổi</button></div>`;
}

function exCard(ex, i) {
  const last = lastSets(ex.name), b = bestOf(ex.name), editing = tab === 'edit', cardio = isCardio(ex.name), hint = !editing && ex.reps ? weightHint(ex.name, ex.reps) : null;
  const cur = editing ? -1 : ex.sets.findIndex(s => !s.done), img = exImg(ex.name, 0), timed = isTimed(ex.name), u = wUnit(ex.name);
  const tag = s => (SET_TYPES[s.type || ''] || SET_TYPES[''])[0];
  return `<div class="card${editing ? '' : ' ex-focus'}" id="ex${i}">
    <div class="row gap">${editing || !img ? `<span class="exm">${exPic(ex.name)}</span>` : ''}<button class="grow ex-name" data-act="showEx" data-name="${esc(ex.name)}" style="flex-direction:column;align-items:flex-start;gap:0">
        <span class="title">${esc(exTitle(ex.name))}${getEx(ex.name)?.steps?.length ? ` <span class="info">${ic('info')}</span>` : ''}</span>${exVi(ex.name) ? `<span class="ex-sub">${esc(ex.name)}</span>` : ''}</button>
      ${i > 0 ? `<button class="icon" data-act="moveEx" data-i="${i}" aria-label="Chuyển lên">${ic('up')}</button>` : ''}
      <button class="icon" data-act="removeEx" data-i="${i}" aria-label="Xóa bài tập">${ic('x')}</button></div>
    ${img && !editing ? `<button class="demo ex-photo" data-act="showEx" data-name="${esc(ex.name)}"><img src="${img}" alt=""><img class="f2" src="${exImg(ex.name, 1)}" alt=""></button>` : ''}
    ${ex.reps ? `<div class="target"><span>Mục tiêu: ${cardio ? '' : ex.sets.length + ' × '}${esc(ex.reps)}</span>${ex.rest ? `<span class="muted">Nghỉ ${fmtRest(ex.rest)}</span>` : ''}${hintPill(ex.name, hint)}</div>` : ''}
    ${EX_LOAD[ex.name] && !editing ? `<div class="load-note">${ic('info')} ${LOAD_NOTE[EX_LOAD[ex.name]]}</div>` : ''}
    ${b.best && !cardio && !timed && !editing ? `<div class="pr-line">${ic('trophy')} Kỷ lục: ${fmtNum(kgShow(ex.name, b.maxW))} ${u} · 1RM ước tính ~${fmtNum(Math.round(kgShow(ex.name, b.best)))} ${u}</div>` : ''}
    <div class="sets">
      <div class="set head"><span>Hiệp</span><span style="text-align:left">Trước</span><span>${u}</span><span>${cardio ? 'Phút' : timed ? 'Giây' : 'Reps'}</span><span>${editing ? '' : '✓'}</span></div>
      ${ex.sets.map((s, j) => { const p = last && (last[j] || last[last.length - 1]), pj = last && last[j];
        const st = editing ? '' : s.done ? 'done' : j === cur ? 'cur' : 'later'; return `
      <div class="set ${st}">
        ${cardio ? `<span class="setno">${j + 1}</span>` : `<button class="setno stype-no" data-act="cycleSetType" data-i="${i}" data-j="${j}" title="Đổi loại hiệp (W khởi động · D drop · F kiệt sức)">${tag(s) ? `<b class="stype ${s.type}">${tag(s)}</b>` : j + 1}</button>`}
        <button class="prev" data-act="copyLast" data-i="${i}" data-j="${j}" ${pj ? '' : 'disabled'} aria-label="Dùng lại mức tạ lần trước">${pj ? fmtSet(pj, ex.name) : '—'}</button>
        <input type="text" inputmode="decimal" data-i="${i}" data-j="${j}" data-f="w" value="${esc(wField(ex.name, s.w))}" placeholder="${hint ? esc(fmtNum(kgShow(ex.name, hint.w))) : p ? esc(fmtNum(kgShow(ex.name, p.w))) : '0'}">
        <input type="text" inputmode="numeric" data-i="${i}" data-j="${j}" data-f="r" value="${esc(s.r)}" placeholder="${p ? esc(p.r) : '0'}">
        ${editing ? `<button class="del" data-act="delSetAt" data-i="${i}" data-j="${j}" aria-label="Xóa hiệp này">${ic('x')}</button>`
          : `<button class="check" data-act="toggleSet" data-i="${i}" data-j="${j}" aria-label="Hoàn thành set">${ic('check')}</button>`}
      </div>`; }).join('')}
    </div>
    ${!editing && !cardio && cur >= 0 ? `<div class="qchips"><span>Chỉnh tạ nhanh:</span>${[-2.5, 1.25, 2.5, 5, 10].map(v => `<button data-act="bump" data-i="${i}" data-v="${v}">${v > 0 ? '+' : '−'}${fmtNum(Math.abs(v))} kg</button>`).join('')}</div>` : ''}
    <div class="set-actions"><button class="btn" data-act="delSet" data-i="${i}">${ic('minus')} Bớt hiệp</button><button class="btn" data-act="addSet" data-i="${i}">${ic('plus')} Thêm hiệp</button></div>
  </div>`;
}

const schedSeq = () => S.routines.filter(r => r.day).sort((a, b) => a.day - b.day);
const routineOfW = (w, seq = weekSeq()) => { return seq.find(r => r.id === w.routineId) || seq.find(r => r.name === w.name) || null; };
// Sessions run in order within the week; progress never goes backwards; each week restarts from the first session.
const dayAhead = d => d === dowOf(Date.now()) + 1 ? 'Ngày mai' : d === 7 ? 'Chủ Nhật' : 'Thứ ' + ['Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy'][d - 1]; // a day later this week
function schedState(now = Date.now()) {
  const seq = weekSeq(now); if (!seq.length) return null; // the usual one, or the one made for this week
  const ws = weekStart(now), dow = dowOf(now), sod = new Date(now).setHours(0, 0, 0, 0);
  const marks = [...S.workouts.filter(w => w.startedAt >= ws && w.startedAt < now).map(w => seq.indexOf(routineOfW(w, seq))),
    ...(S.skips || []).filter(s => s.t >= ws && s.t < now).map(s => seq.findIndex(r => r.id === s.id))].filter(i => i >= 0);
  const pos = marks.length ? Math.max(...marks) + 1 : 0;
  const trainedToday = S.workouts.some(w => w.startedAt >= sod && w.startedAt < now);
  const lag = Math.max(0, seq.filter(r => r.day < dow && ws + r.day * 864e5 > (S.schedAt || 0) && !offDay(dayKey(ws + (r.day - 1) * 864e5))).length - pos);
  const plan = {}, from = trainedToday ? dow + 1 : dow, isOff = d => offDay(dayKey(ws + (d - 1) * 864e5 + 432e5)), slots = []; let k = 0;
  for (let d = from; d <= 7; d++) if (seq.some(r => r.day === d) && !isOff(d)) slots.push(d);
  // sessions done in another order: those jumped over are still to come, as long as the days left can hold them all
  const open = seq.filter((r, i) => !marks.includes(i)), all = open.length <= slots.length, todo = all ? open : seq.slice(pos);
  for (const d of slots) if (k < todo.length) plan[d] = todo[k++];
  const restLeft = []; for (let d = from; d <= 7; d++) if (!seq.some(r => r.day === d) && !isOff(d)) restLeft.push(d);
  return { seq, due: todo[0] || null, jumped: all && open.some(r => seq.indexOf(r) < pos), lag, dow, off: offDay(dayKey(now)), todayR: seq.find(r => r.day === dow) || null, trainedToday, plan, dropped: todo.slice(k), restLeft };
}

let pickFor = null; // [exercises of the session being built, whether it is today's workout]
function openPicker(cb, onCancel, list = null, week = false) {
  pickCb = cb; pickFor = list && [list, week];
  openSheet(`<div class="sheet-h"><h3>Chọn bài tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <input id="pickQ" class="search" placeholder="Tìm hoặc nhập tên bài mới…" autocomplete="off" autocorrect="off">
    <div class="chips" id="pickChips"></div>
    <div class="chips" id="pickEq" style="margin-top:-6px"></div>
    <div id="pickList" class="pick-list"></div>`, onCancel);
  pickGroup = 'all'; pickEquip = 'all'; renderPick('');
}
let pickGroup = 'all', pickEquip = 'all';
const EQUIP_FILTERS = [['all', 'Mọi dụng cụ'], ['bb', 'Thanh đòn'], ['db', 'Tạ đơn'], ['machine', 'Máy'], ['cable', 'Cáp'], ['body', 'Tự trọng']];
const exEquipMatch = (n, eq) => eq === 'all' || (EX_LOAD[n] || S.exMeta?.[n]?.load) === eq;
function renderPick(q) {
  const t = q.trim(), ql = t.toLowerCase();
  $('#pickChips').innerHTML = [['all', 'Tất cả'], ...Object.entries(GROUPS)].map(([k, l]) => `<button class="chip ${pickGroup === k ? 'on' : ''}" data-act="pickGroup" data-g="${k}">${l}</button>`).join('');
  if ($('#pickEq')) $('#pickEq').innerHTML = EQUIP_FILTERS.map(([k, l]) => `<button class="chip ${pickEquip === k ? 'on' : ''}" data-act="pickEquip" data-eq="${k}">${l}</button>`).join('');
  // From the highest score down; the ones done lately first among equals.
  const items = allExercises().filter(n => exMatch(n, fold(t)) && (pickGroup === 'all' || getEx(n)?.g === pickGroup) && exEquipMatch(n, pickEquip))
    .map(n => [n, lastDoneH(n)]).sort((a, b) => (rankTop(b[0])?.score || 0) - (rankTop(a[0])?.score || 0) || (a[1] ?? 1e9) - (b[1] ?? 1e9) || exTitle(a[0]).localeCompare(exTitle(b[0]), 'vi'));
  const hint = !t && pickGroup === 'all' && pickEquip === 'all' && pickFor ? pickHints(...pickFor).map(x => [x, (rankIn(x.n, x.m) || rankTop(x.n))?.score || 0]).sort((a, b) => b[1] - a[1]).map(x => x[0]) : [];
  const exact = items.some(([n]) => n.toLowerCase() === ql);
  $('#pickList').innerHTML = (t && !exact ? `<button class="pick new" data-act="pick" data-name="${esc(t)}">${ic('plus')} Tạo bài "${esc(t)}"</button>` : '') +
    (hint.length ? `<p class="pk-h">${pickFor[0].length ? 'Hợp với buổi này' : 'Cơ đang cần tập'}</p>${hint.map(x => exRow(x.n, null, 'pick', x.m)).join('')}<p class="pk-h">Tất cả</p>` : '') +
    items.map(([n, h]) => exRow(n, h, 'pick')).join('');
}
function exRow(n, h, act, m, sc) { // m: the muscle this row is about, else the one it is best for; sc: the score to show instead
  const x = getEx(n), k = sc ?? (m ? rankIn(n, m) || rankTop(n) : rankTop(n))?.score;
  return `<button class="ex-row" data-act="${act}" data-name="${esc(n)}">${exThumb(n)}
    <div class="grow"><div class="ex-row-name">${esc(exTitle(n))}</div>${EX_VI[n] ? `<div class="ex-row-vi">${esc(n)}</div>` : ''}
    ${m || h != null || !EX_VI[n] ? `<div class="muted small">${m ? RANKS[m].name : h != null ? agoText(h) : x ? (x.p.length ? x.p.map(m => MUSCLES[m]).join(', ') : 'Cardio') : 'Bài tự tạo'}</div>` : ''}</div>${k ? `<b class="ex-sc" aria-label="${scTxt(k)} điểm">${scTxt(k)}</b>` : ''}</button>`;
}
const REST_OPTS = [0, 60, 75, 90, 120, 150, 180];
function renderRoutineSheet() {
  const days = [[0, 'Tự do'], [1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [7, 'CN']];
  openSheet(`<div class="sheet-h"><h3>${draft.id ? 'Sửa' : 'Tạo'} buổi tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <input class="search" data-bind="draftName" placeholder="Tên buổi, ví dụ: Ngực và vai" value="${esc(draft.name)}">
    <div class="seg day-seg">${days.map(([v, l]) => `<button class="${(draft.day || 0) === v ? 'on' : ''}" data-act="draftDay" data-v="${v}" aria-pressed="${(draft.day || 0) === v}">${l}</button>`).join('')}</div>
    ${draft.exercises.length ? `<p class="r-sum">${draft.exercises.length} bài, ${draft.exercises.reduce((a, e) => a + (isCardio(e.name) ? 0 : +e.sets), 0)} hiệp, khoảng ${estMinutes(draft.exercises)} phút</p>` : ''}
    ${draft.exercises.map((e, i) => `<div class="r-ex-box">
      <div class="row r-ex"><span class="grow">${exTag(e.name)}</span>
        ${i > 0 ? `<button class="icon" data-act="draftMove" data-i="${i}" data-d="-1" aria-label="Lên">${ic('up')}</button>` : ''}
        <button class="icon" data-act="draftRemove" data-i="${i}" aria-label="Xóa">${ic('x')}</button></div>
      <div class="r-ex-meta">
        <div class="r-st"><button class="icon" data-act="draftSets" data-i="${i}" data-d="-1" aria-label="Bớt hiệp">${ic('minus')}</button><span>${e.sets} hiệp</span><button class="icon" data-act="draftSets" data-i="${i}" data-d="1" aria-label="Thêm hiệp">${ic('plus')}</button></div>
        <input class="r-reps" data-dr="${i}" value="${esc(e.reps || '')}" placeholder="Số rep" aria-label="Số rep mục tiêu">
        <button class="chip" data-act="draftRest" data-i="${i}" aria-label="Thời gian nghỉ">${ic('clock')} ${fmtRest(e.rest || S.settings.rest)}</button>
      </div></div>`).join('') || '<div class="empty">Chưa có bài tập</div>'}
    <button class="btn big mt" data-act="draftAdd">${ic('plus')} Thêm bài tập</button>
    ${draft.id ? `<button class="btn big mt" data-act="dupRoutine">${ic('edit')} Nhân bản buổi này</button><button class="btn big mt" data-act="shOne">${ic('user')} Gửi buổi này</button>` : ''}
    <div class="row gap mt">${draft.id ? '<button class="btn danger" data-act="deleteRoutine">Xóa</button>' : ''}<button class="btn primary grow" data-act="saveRoutine">Lưu</button></div>`,
    () => { draft = null; });
}
const EXTRA_TPLS = {
  fb3: { label: '3 buổi/tuần · Toàn thân (T2 · T4 · T6)', list: [
    { day: 1, name: 'Thứ 2 · Toàn thân A', ex: [['Squat', 3, '6–8', 150], ['Bench Press', 3, '6–8', 150], ['Lat Pulldown', 3, '8–12', 120], ['Lateral Raise', 3, '12–15', 60], ['Leg Curl', 4, '10–12', 75], ['Cable Crunch', 3, '10–15', 60]] },
    { day: 3, name: 'Thứ 4 · Toàn thân B', ex: [['Romanian Deadlift', 4, '8–10', 150], ['Incline Dumbbell Press', 3, '8–12', 120], ['Seated Cable Row', 3, '8–12', 120], ['Leg Extension', 3, '10–15', 75], ['Bicep Curl', 3, '10–12', 60], ['Hanging Leg Raise', 3, '8–15', 60]] },
    { day: 5, name: 'Thứ 6 · Toàn thân C', ex: [['Leg Press', 3, '8–10', 150], ['Machine Shoulder Press', 3, '8–10', 120], ['Machine Row', 3, '10–12', 120], ['Pec Deck', 3, '12–15', 75], ['Rope Pushdown', 3, '10–12', 60], ['Calf Raise', 3, '12–15', 60]] },
  ] },
  ul4: { label: '4 buổi/tuần · Thân trên / Thân dưới', list: [
    { day: 1, name: 'Thứ 2 · Thân trên A', ex: [['Bench Press', 3, '6–8', 150], ['Seated Cable Row', 3, '8–10', 120], ['Machine Shoulder Press', 3, '8–10', 120], ['Lat Pulldown', 3, '10–12', 90], ['Rope Pushdown', 3, '10–12', 60], ['Bicep Curl', 2, '10–12', 60]] },
    { day: 2, name: 'Thứ 3 · Thân dưới A', ex: [['Squat', 3, '6–8', 150], ['Romanian Deadlift', 3, '8–10', 150], ['Leg Extension', 3, '10–15', 75], ['Leg Curl', 3, '10–12', 75], ['Calf Raise', 4, '12–15', 60], ['Cable Crunch', 3, '10–15', 60]] },
    { day: 4, name: 'Thứ 5 · Thân trên B', ex: [['Incline Dumbbell Press', 3, '8–12', 120], ['Machine Row', 3, '8–12', 120], ['Pec Deck', 3, '12–15', 75], ['Lateral Raise', 3, '12–20', 60], ['Reverse Pec Deck', 3, '12–15', 60], ['Skull Crusher', 3, '10–12', 60], ['Hammer Curl', 2, '10–12', 60]] },
    { day: 5, name: 'Thứ 6 · Thân dưới B', ex: [['Leg Press', 4, '8–10', 150], ['Hip Thrust', 3, '8–12', 120], ['Bulgarian Split Squat', 3, '8–10', 120], ['Seated Leg Curl', 3, '10–12', 75], ['Seated Calf Raise', 3, '12–15', 60], ['Hanging Leg Raise', 3, '8–15', 60]] },
  ] },
  ppl5: { label: '5 buổi/tuần · Đẩy · Kéo · Chân · Trên · Dưới', list: ROUTINE_TPL },
  ppl6: { label: '6 buổi/tuần · Push / Pull / Legs × 2', list: [
    { day: 1, name: 'Thứ 2 · Đẩy A', ex: [['Bench Press', 3, '6–8', 150], ['Incline Dumbbell Press', 3, '8–10', 120], ['Machine Shoulder Press', 3, '8–10', 120], ['Lateral Raise', 3, '12–20', 60], ['Rope Pushdown', 3, '10–12', 60]] },
    { day: 2, name: 'Thứ 3 · Kéo A', ex: [['Lat Pulldown', 3, '8–10', 150], ['Seated Cable Row', 3, '8–10', 120], ['Reverse Pec Deck', 3, '12–15', 75], ['Bicep Curl', 3, '10–12', 75], ['Hammer Curl', 2, '10–12', 60]] },
    { day: 3, name: 'Thứ 4 · Chân A', ex: [['Squat', 3, '6–8', 150], ['Romanian Deadlift', 3, '8–10', 150], ['Leg Extension', 3, '12–15', 75], ['Leg Curl', 3, '10–12', 75], ['Calf Raise', 4, '12–15', 60], ['Cable Crunch', 3, '10–15', 60]] },
    { day: 4, name: 'Thứ 5 · Đẩy B', ex: [['Incline Machine Chest Press', 3, '8–10', 120], ['Pec Deck', 3, '12–15', 75], ['Lateral Raise', 4, '12–20', 60], ['Overhead Tricep Extension', 3, '10–12', 60]] },
    { day: 5, name: 'Thứ 6 · Kéo B', ex: [['Machine Row', 3, '8–12', 120], ['Lat Pulldown', 3, '10–12', 120], ['Face Pull', 3, '12–15', 60], ['Preacher Curl', 3, '10–12', 60]] },
    { day: 6, name: 'Thứ 7 · Chân B', ex: [['Leg Press', 4, '8–12', 150], ['Hip Thrust', 3, '8–12', 120], ['Bulgarian Split Squat', 3, '8–10', 120], ['Leg Curl', 3, '10–12', 75], ['Seated Calf Raise', 3, '12–15', 60], ['Hanging Leg Raise', 3, '8–15', 60]] },
  ] },
};
function openTemplates() {
  openSheet(`<div class="sheet-h"><h3>Chọn lịch tập mẫu</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="menu-list">${Object.entries(EXTRA_TPLS).map(([k, v]) => `<button data-act="applyTemplate" data-k="${k}">${ic('calendar')} <span class="grow"><b>${esc(v.label)}</b><br><small class="muted">${v.list.map(x => x.name.split('·')[1]?.trim() || x.name).join(' · ')}</small></span>${ic('chev')}</button>`).join('')}</div>${grp(`<button class="rk-b" data-act="shGet">${li('download')}<span class="grow">Nhận lịch được gửi</span>${ic('chev')}</button>${S.routines.length ? `<button class="rk-b" data-act="shPlan">${li('user')}<span class="grow">Gửi lịch của tôi</span>${ic('chev')}</button>` : ''}`)}`);
}

let actx, lastPip = 0;
function unlockAudio() { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {} }
function pip() {
  if (S.settings.sound === false || S.settings.countdownBeep === false) return;
  try { unlockAudio(); const t = actx.currentTime, g = actx.createGain(), osc = actx.createOscillator(); osc.frequency.value = 660;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .09);
    osc.connect(g).connect(actx.destination); osc.start(t); osc.stop(t + .1); } catch (e) {}
}
function beep() {
  if (S.settings.sound !== false) {
    try { unlockAudio(); const t = actx.currentTime;
      [0, .25, .5].forEach(o => { const g = actx.createGain(), osc = actx.createOscillator(); osc.frequency.value = 880;
        g.gain.setValueAtTime(.0001, t + o); g.gain.exponentialRampToValueAtTime(.35, t + o + .02); g.gain.exponentialRampToValueAtTime(.0001, t + o + .2);
        osc.connect(g).connect(actx.destination); osc.start(t + o); osc.stop(t + o + .22); });
    } catch (e) {}
  }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
function updateMediaSession() {
  if (!S.settings.mediaSession || !('mediaSession' in navigator) || !S.active) return;
  try {
    const { i, j } = openPos(), ex = S.active.exercises[i];
    const resting = restEnd > Date.now() && !S.active.pausedAt;
    const title = ex ? `${exTitle(ex.name)}${j >= 0 ? ` · Hiệp ${j + 1}/${ex.sets.length}` : ' · Xong bài'}` : S.active.name;
    const artist = resting ? `Nghỉ ${fmtDur(restEnd - Date.now() + 999)}` : S.active.name;
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album: 'Gym Log' });
  } catch (e) {}
}
function flash() { const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function persistRest() { if (S.active) { S.active.restEnd = restEnd; S.active.restTotal = restTotal; save(); } }
// 10 seconds before the rest ends the phone reads out the next set. Off until it is switched on
function sayNext() {
  if (!S.settings.voiceNext || !S.active) return; const { i, j } = openPos(), ex = S.active.exercises[i]; if (!ex || j < 0) return; const r = fmtNum(setVal(ex, j, 'r')), w = kgShow(ex.name, setVal(ex, j, 'w')), done = ex.sets.some(s => s.done);
  say(`Còn 10 giây. ${done ? `Hiệp ${j + 1}` : exTitle(ex.name)}. ${isCardio(ex.name) ? r + ' phút' : isTimed(ex.name) ? r + ' giây' : `${w > 0 && !isBodyEx(ex.name) ? `${fmtNum(w)} ${isLb(ex.name) ? 'pao' : 'ký'}, ` : ''}${r} cái`}`, 1.05);
}
let saidAt = 0;
function startRest(sec) {
  if (S.settings.voiceNext) say(' '); // iPhone lets the voice speak later only when it was started by a tap
  restMin = false; restTotal = sec; restEnd = Date.now() + sec * 1000; lastPip = 0; if (S.active) S.active.restPlan = sec; persistRest(); tick(); }
function stopRest() { restEnd = 0; lastPip = 0; persistRest(); tick(); }
function tick() {
  document.querySelectorAll('.ai-sec').forEach(s => { s.textContent = Math.floor((Date.now() - +s.dataset.t0) / 1000) + ' giây'; });
  const el = $('#elapsed'); if (el && S.active) el.textContent = fmtDur(activeMs(S.active));
  const hv = $('#holdVal'); if (hv && holdRun) hv.textContent = fmtDur(holdSec() * 1000);
  const ab = $('.abot');
  if (ab && S.active) { const want = S.active.pausedAt ? 'pause' : restEnd > Date.now() ? 'rest' : 'set';
    if (ab.dataset.state !== want) swapAbot(); else if (want === 'rest') { $('#abRest').textContent = fmtDur(restEnd - Date.now() + 999); restDial(); } }
  updateMediaSession();
  const bar = $('#rest');
  if (!restEnd || !S.active) { bar.hidden = true; document.body.classList.remove('has-rest'); return; }
  const left = restEnd - Date.now();
  const secLeft = Math.ceil(left / 1000);
  if (secLeft <= 10 && secLeft >= 8 && restTotal >= 20 && saidAt !== restEnd) { saidAt = restEnd; sayNext(); }
  if (secLeft >= 1 && secLeft <= 3 && secLeft !== lastPip) { lastPip = secLeft; pip(); window.fxBeat?.(); }
  if (left <= 0) {
    // iOS has no vibration for web apps and suspends JS in the background, so:
    // just ended -> beep + full-screen flash; came back later -> say how long ago it ended.
    const over = -left;
    if (over < 5000) { beep(); flash(); toast('Hết giờ nghỉ, vào hiệp tiếp'); }
    else if (over < 30 * 60e3) { flash(); toast(`⏰ Đã hết giờ nghỉ ${over < 60e3 ? Math.round(over / 1000) + ' giây' : Math.round(over / 60e3) + ' phút'} trước`, 4000); }
    restEnd = 0; lastPip = 0; persistRest(); bar.hidden = true; document.body.classList.remove('has-rest'); return;
  }
  const onScreen = tab === 'workout'; bar.hidden = onScreen; document.body.classList.toggle('has-rest', !onScreen);
  $('#restTime').textContent = fmtDur(left + 999);
  $('#restRing').style.setProperty('--p', Math.min(100, left / (restTotal * 1000) * 100));
}
let wake = null;
async function requestWake() {
  try { if (S.active && 'wakeLock' in navigator && !wake && document.visibilityState === 'visible') {
    wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {}
}
function releaseWake() { try { if (wake) wake.release(); } catch (e) {} wake = null; }
function newSets(n, name) { return Array.from({ length: Math.max(1, n) }, () => ({ w: '', r: '', done: false })); }
function startFrom(name, exercises, extra = {}) {
  focusEx = null;
  const { mode, ...rest } = extra; extra = rest;
  const cw = cycleNow(), dl = deloadOn() || cw?.ph === 'dl';
  const sf = Math.min(dl ? .6 : cw ? cw.p[3] : 1, mode?.setsF || 1), wf = Math.min(dl ? .9 : cw ? cw.p[4] : 1, mode?.wF || 1), ns = n => Math.max(1, Math.round(n * sf));
  // build/peak weeks: one extra set on the first two strength exercises (not in a quick or low-energy session)
  const main = exercises.filter(e => !isCardio(e.name) && !isTimed(e.name) && !isBodyEx(e.name)).slice(0, 2).map(e => e.name);
  const add = e => cw && !mode?.quick && sf === 1 && main.includes(e.name) ? cw.p[2] : 0;
  if (mode?.quick) exercises = quickExs(exercises);
  S.active = { name, startedAt: Date.now(), ...(dl ? { deload: true } : {}), ...(wf < 1 ? { wF: wf } : {}), ...(mode?.quick ? { quick: true } : {}), ...(mode?.ready ? { ready: mode.ready } : {}), ...(cw ? { cyc: { ph: cw.ph, w: cw.i + 1, n: cw.n } } : {}), exercises: exercises.map(e => ({ name: e.name, sets: newSets(ns(e.sets) + add(e)), planSets: ns(e.sets) + add(e), ...(e.reps ? { reps: e.reps } : {}), ...(e.rest ? { rest: e.rest } : {}) })), ...extra };
  restEnd = 0; save(); tab = 'workout'; requestWake(); render(); window.scrollTo(0, 0);
  const hurt = S.active.exercises.filter(e => painHit(e.name)?.level === 'p').length;
  if (hurt) toast(`${hurt} bài dồn lực vào chỗ đang đau, có nút đổi bài trong từng bài`, 4000);
  else if (dl) toast('Tuần giảm tải: đã bớt số hiệp', 3000);
  else if (sf < 1) toast('Buổi nhẹ: đã bớt số hiệp và mức tạ', 3000);
}
