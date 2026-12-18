// Home screen, weekly schedule, active workout screen, routines, rest timer, starting a session.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

function weekSummary() {
  if (!S.workouts.length) return '';
  const now = Date.now(), within = (a, b) => S.workouts.filter(w => w.startedAt >= now - a * 864e5 && w.startedAt < now - b * 864e5);
  const ws = within(7, 0), prev = within(14, 7);
  const kg = ws.reduce((a, w) => a + volume(w), 0), pkg = prev.reduce((a, w) => a + volume(w), 0);
  const mins = Math.round(ws.reduce((a, w) => a + (w.endedAt - w.startedAt), 0) / 6e4), goal = S.routines.filter(r => r.day).length;
  const kgFmt = v => v >= 1000 ? [fmtNum(Math.round(v / 100) / 10), 'tấn'] : [fmtNum(Math.round(v)), 'kg'];
  const [kv, ku] = kgFmt(kg), diff = kg - pkg, [dv, du] = kgFmt(Math.abs(diff));
  return `<div class="section-h"><h2 class="hs">${ic('chart')} 7 ngày qua</h2>${goal ? `<span class="muted small">${ws.length}/${goal} mục tiêu tuần</span>` : ''}</div>
  <div class="card stats-card"><div class="stats">
    <div class="stat"><b class="lime">${ws.length}</b><span>Buổi tập</span>${goal ? `<em>Đạt ${Math.min(100, Math.round(ws.length / goal * 100))}%</em>` : ''}</div>
    <div class="stat"><b>${kv}<small>${ku}</small></b><span>Khối lượng</span>${prev.length ? `<em class="${diff >= 0 ? 'lime' : ''}">${diff >= 0 ? '+' : '−'}${dv} ${du} so tuần trước</em>` : ''}</div>
    <div class="stat"><b>${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}</b><span>Thời gian</span>${ws.length ? `<em>~${Math.round(mins / ws.length)}p / buổi</em>` : ''}</div>
  </div></div>`;
}

function weekStrip() {
  const now = new Date(), mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7), st = schedState();
  return `<div class="week">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d, i) => {
    const day = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i), s = day.getTime(), e = s + 864e5;
    const ws = S.workouts.filter(w => w.startedAt >= s && w.startedAt < e), done = ws.length > 0, today = +now >= s && +now < e;
    const r = done ? routineOfW(ws[ws.length - 1]) : st && s >= new Date().setHours(0, 0, 0, 0) ? st.plan[i + 1] : null;
    const lbl = r ? `<em>${esc(shortName(r))}</em>` : done ? '<em>Tự do</em>' : '';
    return today ? `<div class="day today"><small>Hôm nay</small><b>${d}</b>${done ? ic('check') : '<i></i>'}${lbl}</div>`
      : `<div class="day${done ? ' done' : ''}"><span>${d}</span>${done ? `<i>${ic('check')}</i>` : `<b>${day.getDate()}</b>`}${lbl}</div>`;
  }).join('')}</div>`;
}

// Pick what to train today: today's scheduled routine, else the most recovered routine, else a ready split.
function homeSuggestion() {
  const r = recovery();
  const musclesOf = rt => [...new Set(rt.exercises.flatMap(e => getEx(e.name)?.p || []))];
  const score = rt => { const ms = musclesOf(rt); return ms.length ? ms.reduce((a, m) => a + r[m].pct, 0) / ms.length : 0; };
  const pack = (k, rt, extra = {}) => ({ k, title: rt.name, sub: `${rt.exercises.length} bài · ${rt.exercises.reduce((t, e) => t + e.sets, 0)} set`,
    act: `data-act="startRoutine" data-id="${rt.id}"`, min: estMinutes(rt.exercises), tag: dayTag(rt.exercises), ...extra });
  const st = schedState();
  if (st && st.due) {
    const d = st.due, extra = {};
    if (!st.trainedToday) {
      extra.skip = d.id;
      const tired = musclesOf(d).filter(m => r[m].lastH != null && r[m].pct < 60).sort((a, b) => r[a].pct - r[b].pct);
      if (tired.length) extra.warn = `${tired.slice(0, 2).map(m => `${MUSCLES[m]} mới hồi ${r[m].pct}%`).join(', ')}: cân nhắc tập nhẹ hoặc nghỉ thêm.`;
      if (st.lag && st.todayR && st.todayR !== d) extra.alt = st.todayR;
    }
    if (st.dropped.length && (st.lag || st.trainedToday))
      extra.note = `${st.dropped.map(x => (x.name.split('·')[1] || x.name).trim()).join(', ')} tuần này không kịp${st.restLeft.length ? ` · có thể tập bù vào ${st.restLeft.map(x => DOW_VI[x]).join(' hoặc ')}` : ', tuần sau lịch bắt đầu lại'}.`;
    const k = st.trainedToday ? 'Đã tập hôm nay · buổi tiếp theo'
      : st.lag ? `Bù buổi bị lỡ · lịch lùi ${st.lag} buổi`
      : st.todayR === d ? 'Lịch hôm nay'
      : !st.todayR ? 'Ngày nghỉ theo lịch · buổi tiếp theo' : 'Đi trước lịch · buổi tiếp theo';
    return pack(k, d, extra);
  }
  if (S.routines.length) {
    const best = [...S.routines].sort((a, b) => score(b) - score(a))[0];
    return pack(st ? 'Xong lịch tuần · tập thêm?' : S.workouts.length ? `Gợi ý theo phục hồi · ${Math.round(score(best))}% sẵn sàng` : 'Bắt đầu nhanh', best);
  }
  // No routine yet: a sample workout for the first fully recovered split (core if none).
  const key = ['push', 'pull', 'legs'].find(k => SPLITS[k].muscles.every(m => r[m].pct >= 90)) || 'core', sp = SPLITS[key], exs = sp.ex.map(name => ({ name, sets: 3 }));
  return { k: !S.workouts.length ? 'Buổi đầu tiên · bài mẫu' : key === 'core' ? 'Cơ lớn còn mỏi · tập nhẹ' : 'Gợi ý theo phục hồi · bài mẫu',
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
  const restDay = d => sched && !S.routines.some(r => r.day === (d.getDay() + 6) % 7 + 1);
  const d = new Date(); if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  for (let i = 0; i < 400; i++, d.setDate(d.getDate() - 1)) { if (days.has(dayKey(d))) n++; else if (!restDay(d) && !offDay(dayKey(d))) break; }
  return n;
}

// Home: everything still to do today, as one row of small buttons
function todayTasks() {
  if (!S.profile && !S.workouts.length) return '';
  const out = [], hr = new Date().getHours(), t0 = dayStart(dayKey());
  if (!lastNight() && hr >= 4) out.push(['sleepLog', 'moon', 'Giấc ngủ', `data-k="${dayKey()}"`]);
  if (!(S.body || []).some(b => b.w && b.t >= t0) && hr < 12) out.push(['tab', 'scale', 'Cân', 'data-tab="body"']);
  const bp = bodyPending(), photoDue = !S.photoAt || daysAgo(S.photoAt) >= 7;
  if (bp || photoDue) out.push(['openVault', 'camera', bp === 'review' ? 'Chấm body' : bp === 'retake' ? 'Chụp lại body' : 'Ảnh body', '']);
  const wa = bodyLog().filter(b => b.waist).pop(); if (S.profile && (!wa || daysAgo(wa.t) >= 14)) out.push(['tab', 'scale', 'Đo bụng', 'data-tab="body"']);
  const sp = (S.settings.supps || []).filter(s => !suppsOf(dayKey()).includes(s)); if (sp.length && hr >= 12) out.push(['tab', 'check', sp[0] + (sp.length > 1 ? ` +${sp.length - 1}` : ''), 'data-tab="nutrition"']);
  if (hr >= 15 && waterOf(dayKey()) < waterGoal() / 2) out.push(['water', 'drop', 'Uống nước', 'data-v="250"']);
  if (S.workouts.length >= 3) { const since = S.lastBackup || Math.min(...S.workouts.map(w => w.startedAt)); if (Date.now() - since >= 7 * 864e5) out.push(['exportData', 'download', 'Sao lưu', '']); }
  return out.length ? `<div class="tasks"><span>Cần làm</span><div class="tasks-row">${out.map(([a, i, l, x]) => `<button class="task" data-act="${a}" ${x}>${ic(i)}${l}</button>`).join('')}</div></div>` : '';
}
function viewWorkout() {
  const a = S.active;
  if (!a) {
    const g = homeSuggestion(), st = schedState(), todayPlan = st && !st.trainedToday ? st.plan[st.dow] : null;
    const off = offDay(dayKey());
    return `${off ? `<div class="deload-line">${ic(OFF_KIND[off][1])} Hôm nay: ${OFF_KIND[off][0]}. Chuỗi ngày tập được giữ, lịch không tính là bỏ buổi.<button class="link" data-act="offDay" data-k="${dayKey()}" data-v="">Bỏ</button></div>` : ''}${ringCard()}${weekStrip()}
    <div class="hero">${ic('barbell', 'hero-wm')}
      <div class="hero-top"><span class="hero-tag"><i></i>${esc(g.k)}</span>${g.tag ? `<span class="hero-tag2">${esc(g.tag)}</span>` : ''}</div>
      <h3>${esc(g.title)}</h3>
      <p><span>${esc(g.sub)}</span>${g.min ? `<span class="sep">•</span><span class="soft">${ic('clock')} ~${g.min} phút</span>` : ''}</p>
      ${g.warn ? `<div class="hero-note">${ic('info')}<span>${esc(g.warn)}</span></div>` : ''}
      ${g.note ? `<div class="hero-note">${ic('calendar')}<span>${esc(g.note)}</span></div>` : ''}
      <button class="go" ${g.act}>${ic('play')} Bắt đầu</button>
      ${g.alt || g.skip ? `<div class="hero-alt">${g.alt ? `<button data-act="startRoutine" data-id="${g.alt.id}">Hoặc theo lịch: <b>${esc(g.alt.name)}</b></button>` : '<span></span>'}${g.skip ? `<button data-act="skipDue" data-id="${g.skip}">Bỏ qua buổi này</button>` : ''}</div>` : ''}
    </div>
    ${todayTasks()}${sleepWarn()}${deloadCard()}${cycleCard()}${[0, 1].includes(new Date().getDay()) && S.workouts.length ? `<button class="next-meal" data-act="weekReport">${ic('chart')}<span class="grow"><b>Báo cáo tuần</b><small>Tổng kết tuần + dự đoán cân nặng tới Tết</small></span>${ic('chev')}</button>` : ''}${wrapCard()}
    <div class="quick">
      <button class="qtile" data-act="startEmpty"><span class="qt-top"><span class="qt-ic">${ic('plus')}</span>${ic('chev')}</span><b>Tự chọn bài</b><small>Thêm bài trong lúc tập</small></button>
      <button class="qtile" data-act="newRoutine"><span class="qt-top"><span class="qt-ic">${ic('edit')}</span>${ic('chev')}</span><b>Tạo routine</b><small>Soạn sẵn danh sách bài</small></button>
      <button class="qtile" data-act="hiit"><span class="qt-top"><span class="qt-ic">${ic('clock')}</span>${ic('chev')}</span><b>Hẹn giờ HIIT</b><small>Tabata, 30/30, 40/20</small></button>
      <button class="qtile" data-act="coachChat"><span class="qt-top"><span class="qt-ic">${ic('chat')}</span>${ic('chev')}</span><b>HLV AI</b><small>Hỏi bằng số liệu của bạn</small></button>
    </div>
    ${weekSummary()}
    <div class="section-h"><h2 class="hs">Routine của tôi ${S.routines.length ? `<span class="count">${S.routines.length}</span>` : ''}</h2></div>
    ${S.routines.length ? sortedRoutines().map(r => `
      <div class="rt${r === todayPlan ? ' on' : ''}">
        <button class="rt-main" data-act="startRoutine" data-id="${r.id}">
          <span class="rt-ic">${ic('barbell')}</span>
          <span class="grow"><div class="rt-name">${esc(r.name)}</div>
          <div class="rt-sub">${r === todayPlan ? '<span class="tag-lime">Hôm nay</span> ' : ''}${r.exercises.length} bài · ${r.exercises.reduce((t, e) => t + e.sets, 0)} set</div></span>
        </button>
        <button class="icon" data-act="editRoutine" data-id="${r.id}" aria-label="Sửa routine">${ic('edit')}</button>
      </div>`).join('') : `<button class="btn ghost big" data-act="newRoutine">${ic('plus')} Tạo routine đầu tiên (VD: Push / Pull / Legs)</button>`}
    ${S.routines.some(r => r.tpl) ? '' : `<button class="btn ghost big mt" data-act="loadTemplate">${ic('calendar')} Nạp lịch tập mẫu (3 / 4 / 5 / 6 buổi)</button>`}
    <button class="btn ghost big mt" data-act="aiPlanOpen">${ic('bolt')} AI tạo giáo án theo lịch rảnh và dụng cụ</button>`;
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
  const last = lastSets(ex.name), p = last && (last[j] || last[last.length - 1]);
  if (f === 'w') { const hn = ex.reps ? weightHint(ex.name, ex.reps) : null, base = hn ? hn.w : p ? p.w : 0; return S.active?.wF ? Math.round(base * S.active.wF / 2.5) * 2.5 : base; }
  const r = parseReps(ex.reps); return p ? p.r : r ? r[1] : isCardio(ex.name) ? 20 : isTimed(ex.name) ? 30 : 10;
}
function abar2() {
  const a = S.active, sets = a.exercises.flatMap(e => e.sets), done = sets.filter(s => s.done).length;
  return `<div class="abar2"><div class="grow"><b>${esc(a.name)}</b><small>${done}/${sets.length} hiệp</small></div>
    <span class="ab-time${a.pausedAt ? ' paused' : ''}"><i></i><span id="elapsed">${fmtDur(activeMs(a))}</span></span></div>`;
}
function heroCard() {
  const a = S.active, { i, j } = activePos(), ex = a.exercises[i]; if (!ex) return '';
  const img = exImg(ex.name, 0), img1 = exImg(ex.name, 1);
  return `<div class="hero2">
    <button class="h2-img" data-act="showEx" data-name="${esc(ex.name)}">${img ? `<img src="${img}" alt="">${img1 ? `<img class="f2" src="${img1}" alt="" onerror="this.style.display='none'">` : ''}` : `<span class="h2-ph">${esc(exTitle(ex.name))}</span>`}</button>
    <span class="h2-tag"><i></i>${j < 0 ? 'Xong bài' : 'Đang tập'} · ${i + 1} / ${a.exercises.length}</span>
    <button class="h2-info" data-act="showEx" data-name="${esc(ex.name)}" aria-label="Cách tập">${ic('info')}</button>
    <div class="h2-name"><b>${esc(exTitle(ex.name))}</b><small>${j < 0 ? `${ex.sets.length}/${ex.sets.length} hiệp` : `Hiệp ${j + 1} / ${ex.sets.length}`}</small></div>
    <div class="h2-prog">${a.exercises.map((e, k) => `<i class="${k === i ? 'on' : ''}"><b style="width:${e.sets.filter(s => s.done).length / e.sets.length * 100}%"></b></i>`).join('')}</div>
  </div>`;
}
function stepper(i, j, f, val, unit) {
  return `<div class="stp"><button data-act="step" data-i="${i}" data-j="${j}" data-f="${f}" data-v="-1" aria-label="Giảm">${ic('minus')}</button>
    <label><input inputmode="decimal" data-i="${i}" data-j="${j}" data-f="${f}" value="${esc(fmtNum(val))}" aria-label="${unit}"><small>${unit}</small></label>
    <button data-act="step" data-i="${i}" data-j="${j}" data-f="${f}" data-v="1" aria-label="Tăng">${ic('plus')}</button></div>`;
}
let holdRun = null; // { i, j, start }
const holdSec = () => holdRun ? Math.max(0, Math.floor((Date.now() - holdRun.start) / 1000)) : 0;
function exCard2(ex, i, curI) {
  const cardio = isCardio(ex.name), timed = isTimed(ex.name), body = isBodyEx(ex.name), n = ex.sets.filter(s => s.done).length, all = n === ex.sets.length;
  const pain = painHit(ex.name), open = i === curI || exAllOpen, cur = ex.sets.findIndex(s => !s.done), last = lastSets(ex.name), hint = ex.reps ? weightHint(ex.name, ex.reps) : null;
  const st = all ? ['done', 'Xong'] : i === curI ? ['cur', 'Đang tập'] : n ? ['part', 'Dở'] : ['todo', 'Chưa'];
  const prevTxt = j => { const p = last && last[j]; return p ? fmtSet(p, ex.name) : '—'; };
  const unitW = wUnit(ex.name), unitR = cardio ? 'phút' : timed ? 'giây' : 'reps', lb = isLb(ex.name), sw = j => kgShow(ex.name, setVal(ex, j, 'w'));
  const note = S.exNotes?.[ex.name];
  const ssTag = ex.ss ? `<em class="st ss">Superset</em>` : '';
  const typeTag = s => { const tp = SET_TYPES[s.type || ''] || SET_TYPES['']; return tp[0] ? `<b class="stype ${s.type}">${tp[0]}</b>` : ''; };
  return `<div class="ec ${st[0]}${open ? ' open' : ''}${ex.ss ? ' in-ss' : ''}" id="ex${i}">
    <div class="ec-h"><button class="ec-hb" data-act="focusEx" data-i="${i}">${exPic(ex.name)}
      <span class="grow"><b>${esc(exTitle(ex.name))}</b><small>${EX_VI[ex.name] ? esc(ex.name) : esc(exVi(ex.name))}</small>
        <span class="ec-meta"><em class="st ${st[0]}">${st[1]}</em>${ssTag}${pain ? `<em class="st pain">Đau ${esc(pain.area.toLowerCase())}</em>` : ''}${n}/${ex.sets.length} hiệp${ex.reps ? ` · ${esc(ex.reps)}` : ''}${!cardio ? ` <span class="rest-c">${ic('clock')}${fmtRest(ex.rest || S.settings.rest)}</span>` : ''}</span></span></button>
      <button class="icon" data-act="exMenu" data-i="${i}" aria-label="Tùy chọn">⋯</button></div>
    ${open ? `<div class="ec-b">
      ${note ? `<button class="ex-pnote" data-act="exNote" data-i="${i}">${ic('edit')}<span>${esc(note)}</span></button>` : ''}
      ${pain && !all ? `<div class="pain-w">${ic('info')}<span class="grow">${pain.level === 'p' ? `Bài này dồn lực vào ${esc(pain.area.toLowerCase())} đang đau${swapCandidates(ex.name).length ? '.' : ', không có bài thay an toàn: nên bỏ hôm nay.'}` : `Bài này có dùng tới ${esc(pain.area.toLowerCase())}: tập nhẹ, đau thì dừng.`}</span>${pain.level === 'p' ? (swapCandidates(ex.name).length ? `<button class="btn" data-act="exSwap" data-i="${i}">Đổi bài</button>` : `<button class="btn" data-act="exRemove" data-i="${i}">Bỏ bài</button>`) : ''}</div>` : ''}
      ${hint || (exLoad(ex.name) && !body) ? `<div class="ec-note">${hint ? `<span class="up-pill${hint.up ? '' : ' hold'}">${ic(hint.up ? 'up' : 'minus')} ${hint.up ? 'Lên' : hint.down ? 'Giảm' : 'Giữ'} ${fmtNum(kgShow(ex.name, hint.w))} ${wUnit(ex.name)}</span>` : ''}${exLoad(ex.name) && !body ? `<span>${lb ? LOAD_NOTE[exLoad(ex.name)].replace(/^kg/, 'lb') : LOAD_NOTE[exLoad(ex.name)]}</span>` : ''}</div>` : ''}
      ${i === curI ? (wu => wu && wu.length ? `<div class="warm">${ic('flame')}<span>Khởi động: <b>${wu.map(([w, r]) => `${fmtNum(kgShow(ex.name, w))}×${r}`).join(' · ')}</b>${lb ? ' lb' : ''}</span></div>` : '')(warmups(ex, i)) : ''}
      <div class="ec-cols"><span>Hiệp</span><span>Lần trước</span><span>${body ? '' : unitW}</span><span>${unitR}</span><span></span></div>
      ${ex.sets.map((s, j) => j === cur && i === curI ? `<div class="ec-cur">
          <div class="ec-cur-h"><b>Hiệp ${j + 1}</b>${!cardio ? `<button class="stype-btn ${s.type || ''}" data-act="cycleSetType" data-i="${i}" data-j="${j}">${(SET_TYPES[s.type || ''] || SET_TYPES[''])[1]}</button>` : ''}<span>Lần trước: ${prevTxt(j)}</span><button class="ring-btn" data-act="toggleSet" data-i="${i}" data-j="${j}" aria-label="Hoàn thành hiệp"></button></div>
          <div class="stps${body ? ' one' : ''}">${body ? '' : stepper(i, j, 'w', sw(j), unitW)}${stepper(i, j, 'r', setVal(ex, j, 'r'), unitR)}</div>
          ${timed ? `<button class="btn big mt hold-btn${holdRun && holdRun.i === i && holdRun.j === j ? ' on' : ''}" data-act="holdToggle" data-i="${i}" data-j="${j}">${ic('clock')} ${holdRun && holdRun.i === i && holdRun.j === j ? `Dừng (<span id="holdVal">${fmtDur(holdSec() * 1000)}</span>)` : 'Bấm giờ giữ'}</button>` : ''}
          ${!body && !cardio && !lb && platesText(setVal(ex, j, 'w'), exLoad(ex.name)) ? `<div class="plates"><div class="grow">${platesDiagram(setVal(ex, j, 'w'), exLoad(ex.name))}<div>${platesText(setVal(ex, j, 'w'), exLoad(ex.name))}</div></div><button class="link" data-act="plateCfg">${exLoad(ex.name) === 'bb' ? `thanh ${barKg()} kg` : 'bánh tạ'}</button></div>` : ''}</div>`
        : `<div class="ec-row ${s.done ? 'done' : ''}"><button class="no stype-no" data-act="cycleSetType" data-i="${i}" data-j="${j}" title="Đổi loại hiệp">${typeTag(s) || (j + 1)}</button><span class="pv">${prevTxt(j)}</span>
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
  let main;
  if (a.pausedAt) main = `<button class="ab-main off" data-act="pauseWorkout"><b>Đang tạm dừng</b><small>Bấm để tiếp tục</small></button>`;
  else if (resting) main = `<button class="ab-main rest" data-act="restSkip"><b>${ic('play')} Bỏ qua nghỉ</b><small>Vào hiệp tiếp theo ngay</small></button>`;
  else if (ex && j >= 0) { const c = isCardio(ex.name), tm = isTimed(ex.name), w = kgShow(ex.name, setVal(ex, j, 'w')), r = setVal(ex, j, 'r'), u = wUnit(ex.name);
    main = `<button class="ab-main" data-act="completeSet"><b>${ic('check')} Hoàn thành hiệp</b><small>Hiệp ${j + 1} · ${c ? `${fmtNum(r)} phút` : tm ? `${fmtNum(r)} giây${w && !isBodyEx(ex.name) ? ` · ${fmtNum(w)} ${u}` : ''}` : isBodyEx(ex.name) ? `${fmtNum(r)} reps` : `${fmtNum(w)} ${u} × ${fmtNum(r)}`}</small></button>`; }
  else main = `<button class="ab-main" data-act="finishWorkout"><b>${ic('check')} Kết thúc buổi tập</b><small>Đã xong mọi hiệp</small></button>`;
  const restRing = resting ? `${setFeedback() + rirChips()}<div class="ab-rest"><div class="ab-ring" id="abRing" style="--p:${restPct()}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" stroke-opacity=".18"/><circle class="ab-ring-v" cx="50" cy="50" r="44" pathLength="100" transform="rotate(-90 50 50)"/></svg><b id="abRest">${fmtDur(restEnd - Date.now() + 999)}</b><small>Nghỉ</small></div>
    <div class="ab-rest-r"><small>Tiếp theo</small><b>${ex && j >= 0 ? esc(exTitle(ex.name)) : 'Kết thúc buổi'}</b>${ex && j >= 0 ? `<em>Hiệp ${j + 1} / ${ex.sets.length}</em>` : ''}<div class="ab-adj"><button data-act="restAdj" data-d="-15">−15s</button><button data-act="restAdj" data-d="15">+15s</button></div></div></div>` : '';
  return `<div class="abot" data-state="${a.pausedAt ? 'pause' : resting ? 'rest' : 'set'}">${restRing}<div class="ab-row">
    <button class="ab-side" data-act="pauseWorkout">${ic(a.pausedAt ? 'play' : 'pause')}<span>${a.pausedAt ? 'Tiếp tục' : 'Tạm dừng'}</span></button>
    ${main}
    <button class="ab-side end" data-act="finishWorkout"><i class="sq"></i><span>Kết thúc</span></button></div></div>`;
}
function viewActive() {
  const a = S.active, curI = activePos().i, n = a.exercises.filter(e => e.sets.every(s => s.done)).length;
  const cy = a.cyc && CYCLE_PH[a.cyc.ph] && !a.deload ? `<div class="deload-line" style="color:${CYCLE_COL[a.cyc.ph]};background:color-mix(in srgb,${CYCLE_COL[a.cyc.ph]} 12%,transparent)">${ic('calendar')} Tuần ${a.cyc.w}/${a.cyc.n} · ${CYCLE_PH[a.cyc.ph][0]}: mỗi hiệp còn dư ${CYCLE_PH[a.cyc.ph][5]} rep</div>` : '';
  return `<div class="act-l">${sleepWarn()}${cy}${a.deload ? `<div class="deload-line">${ic('drop')} Tuần giảm tải: ít hiệp hơn, tạ ~90%, đừng cố phá kỷ lục</div>` : a.wF ? `<div class="deload-line">${ic('drop')} Buổi nhẹ theo trạng thái hôm nay: ít hiệp hơn, tạ ~${Math.round(a.wF * 100)}%</div>` : ''}${a.quick ? `<div class="deload-line" style="color:var(--warn);background:color-mix(in srgb,var(--warn) 12%,transparent)">${ic('clock')} Buổi nhanh ~30 phút: chỉ giữ bài chính</div>` : ''}${heroCard()}${abot()}</div>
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
    <div class="menu-list">
      <button data-act="showEx" data-name="${esc(ex.name)}">${ic('info')} Cách tập</button>
      <button data-act="exNote" data-i="${i}">${ic('edit')} ${S.exNotes?.[ex.name] ? 'Sửa ghi chú máy/kỹ thuật' : 'Thêm ghi chú máy/kỹ thuật'}</button>
      ${next ? `<button data-act="exSuperset" data-i="${i}">${ic('bolt')} ${sameSs ? 'Tách Superset với bài dưới' : 'Ghép Superset với bài dưới'}</button>` : ex.ss ? `<button data-act="exSuperset" data-i="${i}">${ic('bolt')} Tách khỏi Superset</button>` : ''}
      ${i > 0 ? `<button data-act="exMove" data-i="${i}" data-d="-1">${ic('up')} Chuyển lên</button>` : ''}
      ${i < a.exercises.length - 1 ? `<button data-act="exMove" data-i="${i}" data-d="1"><span style="transform:rotate(180deg);display:inline-flex">${ic('up')}</span> Chuyển xuống</button>` : ''}
      ${isCardio(ex.name) ? `<button data-act="hiit">${ic('clock')} Hẹn giờ HIIT</button>` : ''}
      ${camModeOf(ex.name) ? `<button data-act="camOpen" data-i="${i}">${ic('camera')} Đếm rep bằng camera</button>` : ''}
      <button data-act="exSwap" data-i="${i}">${ic('refresh')} Đổi bài (máy đang bận)</button>
      <button data-act="exRest" data-i="${i}">${ic('clock')} Thời gian nghỉ: ${fmtRest(ex.rest || S.settings.rest)}</button>
      ${!isCardio(ex.name) && !isBodyEx(ex.name) ? `<button data-act="exUnit" data-name="${esc(ex.name)}">${ic('barbell')} Đơn vị tạ: ${isLb(ex.name) ? '<b>lb</b> · bấm để đổi sang kg' : '<b>kg</b> · bấm để đổi sang lb (máy nhập)'}</button>` : ''}
      <button class="danger" data-act="exRemove" data-i="${i}">${ic('x')} Xóa bài khỏi buổi</button>
    </div>`);
}
function viewEdit() {
  const w = editW, d = new Date(w.startedAt);
  const local = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  return `
    <div class="card">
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
        <span class="title">${esc(ex.name)}${getEx(ex.name)?.steps?.length ? ` <span class="info">${ic('info')}</span>` : ''}</span>${exVi(ex.name) ? `<span class="ex-sub">${esc(exVi(ex.name))}</span>` : ''}</button>
      ${i > 0 ? `<button class="icon" data-act="moveEx" data-i="${i}" aria-label="Chuyển lên">${ic('up')}</button>` : ''}
      <button class="icon" data-act="removeEx" data-i="${i}" aria-label="Xóa bài tập">${ic('x')}</button></div>
    ${img && !editing ? `<button class="demo ex-photo" data-act="showEx" data-name="${esc(ex.name)}"><img src="${img}" alt=""><img class="f2" src="${exImg(ex.name, 1)}" alt=""></button>` : ''}
    ${ex.reps ? `<div class="target"><span>Mục tiêu: ${cardio ? '' : ex.sets.length + ' × '}${esc(ex.reps)}</span>${ex.rest ? `<span class="muted">Nghỉ ${fmtRest(ex.rest)}</span>` : ''}${hint ? `<span class="up-pill${hint.up ? '' : ' hold'}">${ic(hint.up ? 'up' : 'minus')} ${hint.up ? 'Lên' : hint.down ? 'Giảm' : 'Giữ'} ${fmtNum(kgShow(ex.name, hint.w))} ${wUnit(ex.name)}</span>` : ''}</div>` : ''}
    ${EX_LOAD[ex.name] ? `<div class="load-note">${ic('info')} ${LOAD_NOTE[EX_LOAD[ex.name]]}</div>` : ''}
    ${b.best && !cardio && !timed ? `<div class="pr-line">${ic('trophy')} Kỷ lục: ${fmtNum(kgShow(ex.name, b.maxW))} ${u} · 1RM ước tính ~${fmtNum(Math.round(kgShow(ex.name, b.best)))} ${u}</div>` : ''}
    <div class="sets">
      <div class="set head"><span>Set</span><span style="text-align:left">Trước</span><span>${u}</span><span>${cardio ? 'Phút' : timed ? 'Giây' : 'Reps'}</span><span>${editing ? '' : '✓'}</span></div>
      ${ex.sets.map((s, j) => { const p = last && (last[j] || last[last.length - 1]), pj = last && last[j];
        const st = editing ? '' : s.done ? 'done' : j === cur ? 'cur' : 'later'; return `
      <div class="set ${st}">
        ${cardio ? `<span class="setno">${j + 1}</span>` : `<button class="setno stype-no" data-act="cycleSetType" data-i="${i}" data-j="${j}" title="Đổi loại hiệp (W khởi động · D drop · F kiệt sức)">${tag(s) ? `<b class="stype ${s.type}">${tag(s)}</b>` : j + 1}</button>`}
        <button class="prev" data-act="copyLast" data-i="${i}" data-j="${j}" ${pj ? '' : 'disabled'} aria-label="Dùng lại mức tạ lần trước">${pj ? fmtSet(pj, ex.name) : '—'}</button>
        <input type="text" inputmode="decimal" data-i="${i}" data-j="${j}" data-f="w" value="${esc(wField(ex.name, s.w))}" placeholder="${hint ? esc(fmtNum(kgShow(ex.name, hint.w))) : p ? esc(fmtNum(kgShow(ex.name, p.w))) : '0'}">
        <input type="text" inputmode="numeric" data-i="${i}" data-j="${j}" data-f="r" value="${esc(s.r)}" placeholder="${p ? esc(p.r) : '0'}">
        ${editing ? `<button class="del" data-act="delSetAt" data-i="${i}" data-j="${j}" aria-label="Xóa set này">${ic('x')}</button>`
          : `<button class="check" data-act="toggleSet" data-i="${i}" data-j="${j}" aria-label="Hoàn thành set">${ic('check')}</button>`}
      </div>`; }).join('')}
    </div>
    ${!editing && !cardio && cur >= 0 ? `<div class="qchips"><span>Chỉnh tạ nhanh:</span>${[-2.5, 1.25, 2.5, 5, 10].map(v => `<button data-act="bump" data-i="${i}" data-v="${v}">${v > 0 ? '+' : '−'}${fmtNum(Math.abs(v))} kg</button>`).join('')}</div>` : ''}
    <div class="set-actions"><button class="btn" data-act="delSet" data-i="${i}">${ic('minus')} Bớt set</button><button class="btn" data-act="addSet" data-i="${i}">${ic('plus')} Thêm set</button></div>
  </div>`;
}

const schedSeq = () => S.routines.filter(r => r.day).sort((a, b) => a.day - b.day);
const routineOfW = w => { const seq = schedSeq(); return seq.find(r => r.id === w.routineId) || seq.find(r => r.name === w.name) || null; };
const shortName = r => { const p = (r.name.split('·')[1] || r.name).trim().split(/\s+/), w = p[p.length - 1]; return p.length > 1 ? w.charAt(0).toUpperCase() + w.slice(1) : w; };
// Sessions run in order within the week; progress never goes backwards; each week restarts from the first session.
function schedState(now = Date.now()) {
  const seq = schedSeq(); if (!seq.length) return null;
  const ws = weekStart(now), dow = dowOf(now), sod = new Date(now).setHours(0, 0, 0, 0);
  const marks = [...S.workouts.filter(w => w.startedAt >= ws && w.startedAt < now).map(w => seq.indexOf(routineOfW(w))),
    ...(S.skips || []).filter(s => s.t >= ws && s.t < now).map(s => seq.findIndex(r => r.id === s.id))].filter(i => i >= 0);
  const pos = marks.length ? Math.max(...marks) + 1 : 0;
  const trainedToday = S.workouts.some(w => w.startedAt >= sod && w.startedAt < now);
  const lag = Math.max(0, seq.filter(r => r.day < dow && !offDay(dayKey(ws + (r.day - 1) * 864e5))).length - pos);
  const plan = {}, from = trainedToday ? dow + 1 : dow; let k = pos;
  for (let d = from; d <= 7 && k < seq.length; d++) if (seq.some(r => r.day === d)) plan[d] = seq[k++];
  const restLeft = []; for (let d = from; d <= 7; d++) if (!seq.some(r => r.day === d)) restLeft.push(d);
  return { seq, due: seq[pos] || null, lag, dow, off: offDay(dayKey(now)), todayR: seq.find(r => r.day === dow) || null, trainedToday, plan, dropped: seq.slice(k), restLeft };
}

function openPicker(cb, onCancel) {
  pickCb = cb;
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
  // Recently used first, then alphabetical.
  const items = allExercises().filter(n => exMatch(n, fold(t)) && (pickGroup === 'all' || getEx(n)?.g === pickGroup) && exEquipMatch(n, pickEquip))
    .map(n => [n, lastDoneH(n)]).sort((a, b) => (a[1] ?? 1e9) - (b[1] ?? 1e9) || a[0].localeCompare(b[0]));
  const exact = items.some(([n]) => n.toLowerCase() === ql);
  $('#pickList').innerHTML = (t && !exact ? `<button class="pick new" data-act="pick" data-name="${esc(t)}">${ic('plus')} Tạo bài "${esc(t)}"</button>` : '') +
    items.map(([n, h]) => exRow(n, h, 'pick')).join('');
}
function exRow(n, h, act) {
  const x = getEx(n);
  return `<button class="ex-row" data-act="${act}" data-name="${esc(n)}">${exThumb(n)}
    <div class="grow"><div class="ex-row-name">${esc(n)}</div>${EX_VI[n] ? `<div class="ex-row-vi">${esc(EX_VI[n])}</div>` : ''}
    <div class="muted small">${h != null ? agoText(h) : x ? (x.p.length ? x.p.map(m => MUSCLES[m]).join(', ') : 'Cardio') : 'Bài tự tạo'}</div></div></button>`;
}
const REST_OPTS = [0, 60, 75, 90, 120, 150, 180];
function renderRoutineSheet() {
  const days = [[0, 'Không gắn'], [1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [7, 'CN']];
  openSheet(`<div class="sheet-h"><h3>${draft.id ? 'Sửa' : 'Tạo'} routine</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <input class="search" data-bind="draftName" placeholder="Tên routine (VD: Push Day)" value="${esc(draft.name)}">
    <div class="small muted" style="margin-bottom:6px">Ngày tập trong tuần (tự xếp lịch):</div>
    <div class="chips wrap" style="margin-bottom:10px">${days.map(([v, l]) => `<button class="chip ${(draft.day || 0) === v ? 'on' : ''}" data-act="draftDay" data-v="${v}">${l}</button>`).join('')}</div>
    ${draft.exercises.map((e, i) => `<div class="r-ex-box">
      <div class="row r-ex"><span class="grow">${exTag(e.name)}</span>
        ${i > 0 ? `<button class="icon" data-act="draftMove" data-i="${i}" data-d="-1" aria-label="Lên">${ic('up')}</button>` : ''}
        <button class="icon" data-act="draftSets" data-i="${i}" data-d="-1" aria-label="Bớt set">${ic('minus')}</button><span class="pill">${e.sets} set</span>
        <button class="icon" data-act="draftSets" data-i="${i}" data-d="1" aria-label="Thêm set">${ic('plus')}</button>
        <button class="icon" data-act="draftRemove" data-i="${i}" aria-label="Xóa">${ic('x')}</button></div>
      <div class="r-ex-meta">
        <label>Rep mục tiêu<input class="r-reps" data-dr="${i}" value="${esc(e.reps || '')}" placeholder="VD: 8–12"></label>
        <button class="chip" data-act="draftRest" data-i="${i}">${ic('clock')} ${e.rest ? fmtRest(e.rest) : 'Nghỉ mặc định'}</button>
      </div></div>`).join('') || '<div class="empty">Chưa có bài tập</div>'}
    <button class="btn big mt" data-act="draftAdd">${ic('plus')} Thêm bài tập</button>
    ${draft.id ? `<button class="btn big mt" data-act="dupRoutine">${ic('edit')} Nhân bản routine này</button>` : ''}
    <div class="row gap mt">${draft.id ? '<button class="btn danger" data-act="deleteRoutine">Xóa</button>' : ''}<button class="btn primary grow" data-act="saveRoutine">Lưu routine</button></div>`,
    () => { draft = null; });
}
const EXTRA_TPLS = {
  fb3: { label: '3 buổi/tuần · Toàn thân (T2 · T4 · T6)', list: [
    { day: 1, name: 'Thứ 2 · Toàn thân A', ex: [['Squat', 3, '6–8', 150], ['Bench Press', 3, '6–8', 150], ['Lat Pulldown', 3, '8–12', 120], ['Lateral Raise', 3, '12–15', 60], ['Leg Curl', 3, '10–12', 75]] },
    { day: 3, name: 'Thứ 4 · Toàn thân B', ex: [['Romanian Deadlift', 3, '8–10', 150], ['Incline Dumbbell Press', 3, '8–12', 120], ['Seated Cable Row', 3, '8–12', 120], ['Leg Press', 3, '10–12', 120], ['Bicep Curl', 3, '10–12', 60]] },
    { day: 5, name: 'Thứ 6 · Toàn thân C', ex: [['Leg Press', 3, '8–10', 150], ['Machine Shoulder Press', 3, '8–10', 120], ['Machine Row', 3, '10–12', 120], ['Pec Deck', 3, '12–15', 75], ['Rope Pushdown', 3, '10–12', 60], ['Calf Raise', 3, '12–15', 60]] },
  ] },
  ul4: { label: '4 buổi/tuần · Thân trên / Thân dưới', list: [
    { day: 1, name: 'Thứ 2 · Thân trên A', ex: [['Bench Press', 3, '6–8', 150], ['Seated Cable Row', 3, '8–10', 120], ['Machine Shoulder Press', 3, '8–10', 120], ['Lat Pulldown', 3, '10–12', 90], ['Rope Pushdown', 2, '10–12', 60], ['Bicep Curl', 2, '10–12', 60]] },
    { day: 2, name: 'Thứ 3 · Thân dưới A', ex: [['Squat', 3, '6–8', 150], ['Romanian Deadlift', 3, '8–10', 150], ['Leg Extension', 3, '10–15', 75], ['Leg Curl', 3, '10–12', 75], ['Calf Raise', 4, '12–15', 60]] },
    { day: 4, name: 'Thứ 5 · Thân trên B', ex: [['Incline Dumbbell Press', 3, '8–12', 120], ['Machine Row', 3, '8–12', 120], ['Pec Deck', 3, '12–15', 75], ['Lateral Raise', 3, '12–20', 60], ['Reverse Pec Deck', 3, '12–15', 60], ['Hammer Curl', 2, '10–12', 60]] },
    { day: 5, name: 'Thứ 6 · Thân dưới B', ex: [['Leg Press', 4, '8–10', 150], ['Hip Thrust', 3, '8–12', 120], ['Bulgarian Split Squat', 3, '8–10', 120], ['Seated Leg Curl', 3, '10–12', 75], ['Seated Calf Raise', 3, '12–15', 60]] },
  ] },
  ppl5: { label: '5 buổi/tuần · Đẩy · Kéo · Chân · Trên · Dưới', list: ROUTINE_TPL },
  ppl6: { label: '6 buổi/tuần · Push / Pull / Legs × 2', list: [
    { day: 1, name: 'Thứ 2 · Đẩy A', ex: [['Bench Press', 3, '6–8', 150], ['Incline Dumbbell Press', 3, '8–10', 120], ['Machine Shoulder Press', 3, '8–10', 120], ['Lateral Raise', 3, '12–20', 60], ['Rope Pushdown', 3, '10–12', 60]] },
    { day: 2, name: 'Thứ 3 · Kéo A', ex: [['Lat Pulldown', 3, '8–10', 150], ['Seated Cable Row', 3, '8–10', 120], ['Reverse Pec Deck', 3, '12–15', 75], ['Bicep Curl', 3, '10–12', 75], ['Hammer Curl', 2, '10–12', 60]] },
    { day: 3, name: 'Thứ 4 · Chân A', ex: [['Squat', 3, '6–8', 150], ['Romanian Deadlift', 3, '8–10', 150], ['Leg Extension', 3, '12–15', 75], ['Leg Curl', 3, '10–12', 75], ['Calf Raise', 4, '12–15', 60]] },
    { day: 4, name: 'Thứ 5 · Đẩy B', ex: [['Incline Machine Chest Press', 3, '8–10', 120], ['Pec Deck', 3, '12–15', 75], ['Lateral Raise', 4, '12–20', 60], ['Overhead Tricep Extension', 3, '10–12', 60]] },
    { day: 5, name: 'Thứ 6 · Kéo B', ex: [['Machine Row', 3, '8–12', 120], ['Lat Pulldown', 3, '10–12', 120], ['Face Pull', 3, '12–15', 60], ['Preacher Curl', 3, '10–12', 60]] },
    { day: 6, name: 'Thứ 7 · Chân B', ex: [['Leg Press', 4, '8–12', 150], ['Hip Thrust', 3, '8–12', 120], ['Bulgarian Split Squat', 3, '8–10', 120], ['Leg Curl', 3, '10–12', 75], ['Seated Calf Raise', 3, '12–15', 60]] },
  ] },
};
function openTemplates() {
  openSheet(`<div class="sheet-h"><h3>Chọn lịch tập mẫu</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small" style="margin-bottom:10px">Các buổi đã xếp sẵn thứ trong tuần, rep mục tiêu và thời gian nghỉ.</div>
    <div class="menu-list">${Object.entries(EXTRA_TPLS).map(([k, v]) => `<button data-act="applyTemplate" data-k="${k}">${ic('calendar')} <span class="grow"><b>${esc(v.label)}</b><br><small class="muted">${v.list.map(x => x.name.split('·')[1]?.trim() || x.name).join(' · ')}</small></span>${ic('chev')}</button>`).join('')}</div>`);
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
function startRest(sec) { restTotal = sec; restEnd = Date.now() + sec * 1000; lastPip = 0; persistRest(); tick(); }
function stopRest() { restEnd = 0; lastPip = 0; persistRest(); tick(); }
const restPct = () => restTotal ? Math.max(0, Math.min(100, (restEnd - Date.now()) / (restTotal * 1000) * 100)).toFixed(1) : 0;
function tick() {
  document.querySelectorAll('.ai-sec').forEach(s => { s.textContent = Math.floor((Date.now() - +s.dataset.t0) / 1000) + ' giây'; });
  const el = $('#elapsed'); if (el && S.active) el.textContent = fmtDur(activeMs(S.active));
  const hv = $('#holdVal'); if (hv && holdRun) hv.textContent = fmtDur(holdSec() * 1000);
  const ab = $('.abot');
  if (ab && S.active) { const want = S.active.pausedAt ? 'pause' : restEnd > Date.now() ? 'rest' : 'set';
    if (ab.dataset.state !== want) ab.outerHTML = abot(); else if (want === 'rest') { $('#abRest').textContent = fmtDur(restEnd - Date.now() + 999); $('#abRing')?.style.setProperty('--p', restPct()); } }
  updateMediaSession();
  const bar = $('#rest');
  if (!restEnd || !S.active) { bar.hidden = true; document.body.classList.remove('has-rest'); return; }
  const left = restEnd - Date.now();
  const secLeft = Math.ceil(left / 1000);
  if (secLeft >= 1 && secLeft <= 3 && secLeft !== lastPip) { lastPip = secLeft; pip(); }
  if (left <= 0) {
    // iOS has no vibration for web apps and suspends JS in the background, so:
    // just ended -> beep + full-screen flash; came back later -> say how long ago it ended.
    const over = -left;
    if (over < 5000) { beep(); flash(); toast('Hết giờ nghỉ! 💪 Vào set tiếp'); }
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
