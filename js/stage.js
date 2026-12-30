// Home and the workout screen. Both show the 3D body from js/hero.js with the muscles of the workout or exercise lit up.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const dialHead = (title, right = '') => `<div class="dh"><b>${title}</b>${right}</div>`; // header of the main screens

/* ---------- home ---------- */
const mainMuscles = exs => [...new Set(exs.flatMap(e => isCardio(e.name) ? [] : getEx(e.name)?.p || []))];
const capFirst = t => t.charAt(0).toUpperCase() + t.slice(1);
let homePick = null; // weekday the user tapped in the week row
const plainName = n => { const p = n.split('·'); return (p[1] || p[0]).trim(); };
function homeInfo() {
  const g = homeSuggestion(), due = /data-id="([^"]+)"/.exec(g.act)?.[1], picked = homePick && weekSeq().find(r => r.day === homePick);
  const rid = picked ? picked.id : due, r = rid && routineBy(rid);
  const exs = r ? r.exercises : (SPLITS[/data-k="([^"]+)"/.exec(g.act)?.[1]]?.ex || []).map(name => ({ name, sets: 3 }));
  return { g, exs, other: picked && picked.id !== due, title: plainName(r ? r.name : g.title), act: r ? `data-act="startRoutine" data-id="${r.id}"` : g.act, min: estMinutes(exs) };
}
const heroNames = exs => { const m = mainMuscles(exs).slice(0, 3).map(x => MUSCLES[x]); return m.length ? capFirst(m.join(', ').toLowerCase()) + '. ' : ''; };
function homeHeader() {
  const st = streakDays(), d = new Date().toLocaleDateString('vi-VN', { weekday: 'long' }), o = recOverall();
  return dialHead(esc(d), `${st >= 2 ? `<span class="dh-st">${st} ngày liền</span>` : ''}<div class="dh-me"><button class="dh-rd" data-act="recGo" data-v="rec" aria-label="${o.label}, ${o.pct} phần trăm. Xem phục hồi">Sẵn sàng <b style="color:${o.color}">${o.pct}</b></button><button data-act="tab" data-tab="profile" aria-label="Hồ sơ">${meAva('')}</button></div>`);
}
function weekRow() {
  const st = schedState(), seq = weekSeq(), now = new Date(), dow = (now.getDay() + 6) % 7 + 1;
  const sel = homePick || (st?.due && Object.entries(st.plan).find(([, r]) => r === st.due)?.[0]);
  const at = k => +new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + 1 + k);
  return `<div class="wkb">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((l, i) => {
    const done = S.workouts.some(w => w.startedAt >= at(i) && w.startedAt < at(i + 1)), r = seq.find(x => x.day === i + 1);
    const name = `${DOW_VI[i + 1] || l}${done ? ', đã tập' : ''}${r ? ', ' + plainName(r.name) : ', nghỉ'}`;
    return `<button ${r ? `data-act="homePick" data-v="${i + 1}"` : 'disabled'} class="${done ? 'done ' : r ? 'plan ' : ''}${+sel === i + 1 ? 'on ' : ''}${i + 1 === dow ? 'now' : ''}" aria-label="${esc(name)}"><i></i>${l}</button>`;
  }).join('')}</div>`;
}
function homeTop() {
  const { g, exs, other, title, act, min } = homeInfo();
  const miss = other ? null : weekMiss(); if (miss) g.note = `Lỡ buổi nên không kịp tập ${miss.map(r => plainName(r.name)).join(', ')}`;
  if (g.skip && Object.values(schedState()?.plan || {}).some(r => r.id === g.skip)) delete g.skip; // that button stands with the session, in the week below
  const rest = !other && g.rest, say = other || g.k === 'Lịch hôm nay' ? '' : g.rest || g.k;
  return `<section class="hm">${heroHtml(exs)}
    <div class="hm-t"><div class="hm-h">${niu(niuAt.home(), 'n-home', true)}${say ? `<p class="hm-k">${esc(say)}</p>` : ''}<h1 class="${title.length > 14 ? 'long' : ''}">${esc(title)}</h1></div>
      <div class="hm-x"><span>${exs.slice(0, 5).map(e => `<i>${exPic(e.name)}</i>`).join('')}${exs.length > 5 ? `<i class="m">+${exs.length - 5}</i>` : ''}</span><em>${ic('clock')}${min}'</em></div></div>
    ${isNewUser() ? `<button class="cta" data-act="setupOpen">Tạo lịch cho tôi</button><button class="cta line" ${act}>Tập thử ngay</button>` : `${weekRow()}${rest ? '' : tierHome(exs)}<button class="cta${rest ? ' line' : ''}" ${act}>${rest ? 'Tập luôn hôm nay' : 'Bắt đầu'}</button>`}</section>
    ${!other && (g.warn || g.note || g.alt || g.skip) ? `<div class="hm-notes">${g.tired ? `<p>Cơ chưa hồi, nên tập nhẹ</p><div class="hm-rc">${g.tired.map(([n, p]) => `<span>${n}</span><i><u style="width:${p}%"></u></i><b>${p}%</b>`).join('')}</div>` : g.warn ? `<p>${esc(g.warn)}</p>` : ''}${g.note ? `<p>${esc(g.note)}</p>` : ''}${g.alt || g.skip || miss ? `<div>${miss ? '<button class="btn primary" data-act="weekOpen">Chuyển lịch tuần này</button>' : ''}${g.alt ? `<button class="btn" data-act="startRoutine" data-id="${g.alt.id}">Tập theo lịch: ${esc(plainName(g.alt.name))}</button>` : ''}${g.skip ? `<button class="btn" data-act="skipDue" data-id="${g.skip}">Bỏ qua buổi này</button>` : ''}</div>` : ''}</div>` : ''}`;
}

/* ---------- the set on screen ---------- */
// The big number: the weight, or the reps / seconds / minutes when the exercise has no weight
const byRepEx = n => isCardio(n) || isTimed(n) || isBodyEx(n);
function stepSet(i, j, f, n) {
  const ex = S.active.exercises[i], cardio = isCardio(ex.name);
  const lb = f === 'w' && isLb(ex.name), sz = f === 'r' ? 1 : cardio ? .5 : lb ? 5 : exLoad(ex.name) === 'db' ? 1 : 2.5;
  const shown = lb ? kgShow(ex.name, setVal(ex, j, f)) : setVal(ex, j, f);
  if (f === 'w' && !cardio && (exLoad(ex.name) !== 'db' || S.settings.dbStep || S.exStep?.[ex.name])) { // straight to the next weight the gym has
    let w = num(setVal(ex, j, 'w')); for (let k = Math.abs(n); k > 0; k--) w = nextLoad(ex.name, w, Math.sign(n));
    return putWeight(ex, j, w);
  }
  const v = lb ? kgIn(ex.name, Math.max(0, Math.round((shown + n * sz) * 10) / 10)) : Math.max(0, Math.round((shown + n * sz) * 100) / 100);
  if (f === 'w') return putWeight(ex, j, v);
  ex.sets[j][f] = String(v); return v;
}
function putWeight(ex, j, w) { // this set and the ones still to do
  for (let k = j; k < ex.sets.length; k++) if (k === j || !ex.sets[k].done) ex.sets[k].w = String(w);
  return kgShow(ex.name, w);
}
const stepBtn = (i, j, f, v, cls = '') => `<button class="stp ${cls}" data-act="step" data-i="${i}" data-j="${j}" data-f="${f}" data-v="${v}" aria-label="${v < 0 ? 'Bớt' : 'Thêm'} ${f === 'w' ? 'tạ' : 'rep'}">${ic(v < 0 ? 'minus' : 'plus')}</button>`;
const numLen = t => t.length - (/[.,]/.test(t) ? .5 : 0); // a comma is half as wide as a digit
const numIn = (i, j, f, val, label, cls) => `<input class="sg-n ${cls}" inputmode="decimal" data-i="${i}" data-j="${j}" data-f="${f}" value="${esc(fmtIn(val))}" style="--len:${numLen(fmtNum(val))}" aria-label="${label}">`;
// the sets of this exercise as cells, with last time above each: done, the one on screen, still to do
function setRow(ex, j, last) {
  const n = ex.sets.length;
  return `<div class="sx${n > 3 ? ' many' : ''}" style="--n:${Math.min(6, n)}">${ex.sets.map((s, k) => { const p = last?.[k]; return `<div><small>${p ? (k || n > 3 ? '' : 'Trước ') + (isCardio(ex.name) || isTimed(ex.name) ? fmtNum(p.r) : esc(fmtSet(p, ex.name)).replace('×', '<wbr>×')) : '&nbsp;'}</small>${setCell({ w: setVal(ex, k, 'w'), r: setVal(ex, k, 'r'), type: s.type }, ex.name, false, s.done ? 'ok' : k === j ? 'cur' : 'no')}</div>`; }).join('')}</div>`;
}
// The ruler under the weight: the chosen weight is always in the middle, last time and the record are marks on it
function ruler(ex, j, last) {
  const show = w => kgShow(ex.name, w), done = ex.sets.filter((s, k) => k !== j && s.done && s.type !== 'w').map(s => num(s.w)), l = last?.[j]?.w || last?.[last.length - 1]?.w || 0, b = Math.max(bestOf(ex.name).maxW, 0), best = b ? Math.max(b, ...done) : 0;
  const v = show(setVal(ex, j, 'w')), ref = Math.max(show(best), show(l)) || v || 20, [px, t, T] = ref < 16 ? [15, 1, 5] : ref < 90 ? [7.2, 2.5, 10] : [4, 5, 20], end = Math.min(4000, Math.ceil((Math.max(ref, v) * 1.6 + 60) / T) * T);
  let a = '', c = '', n = ''; for (let k = 0; k <= end; k += t) { const x = (k * px + .5).toFixed(1); if (k % T === 0) { c += `M${x} 30V14`; n += `<text x="${x}" y="10">${k}</text>`; } else a += `M${x} 30V${T === 10 && k % 5 ? 24 : 20}`; }
  const mark = (c, k, s) => k > 0 ? `<span class="rl-m ${c}" data-k="${k}">${s}</span>` : '';
  return `<div class="rl" data-v="${v}" data-px="${px}" data-id="${ex.name}:${j}" data-l="${show(l)}" data-b="${show(best)}" aria-hidden="true"><svg width="${end * px + 2}" height="32"><path d="${a}"/><path class="T" d="${c}"/>${n}</svg><i class="rl-f"></i><i class="rl-p"></i>${l && Math.abs(l - best) < .01 ? mark('b', show(best), 'Trước, kỷ lục') : mark('l', show(l), 'Trước') + mark('b', show(best), 'Kỷ lục')}</div>`;
}
function rulerSet(el, v) {
  const px = +el.dataset.px, W = el.clientWidth, best = +el.dataset.b, last = +el.dataset.l, up = best > 0 && v > best + .01, ms = [...el.querySelectorAll('.rl-m')], q = c => el.querySelector(c); el.dataset.v = v;
  q('svg').style.transform = `translateX(${(W / 2 - v * px).toFixed(1)}px)`; const f = last && v > last ? Math.min(W / 2, (v - last) * px) : 0; q('.rl-f').style.width = f.toFixed(1) + 'px';
  const pos = ms.map(m => (+m.dataset.k - v) * px), near = ms.length === 2 && Math.abs(pos[0] - pos[1]) < 54;
  ms.forEach((m, i) => { const lim = W / 2 - 34, x = Math.max(-lim, Math.min(lim, pos[i])), off = Math.abs(pos[i]) > W / 2 - 8; m.style.transform = `translateX(${x.toFixed(1)}px)`; m.classList.toggle('off', off); m.classList.toggle('toL', near && pos[i] < pos[1 - i]); m.classList.toggle('toR', near && pos[i] > pos[1 - i]); });
  el.classList.toggle('up', up); const sg = el.closest('.sg'), g = sg?.querySelector('.sg-goal'); sg?.querySelector('.sg-w')?.classList.toggle('up', up);
  if (g) g.textContent = up ? `Hơn kỷ lục ${fmtNum(round1(v - best))} ${sg.querySelector('.sg-w label span').textContent}` : g.dataset.g;
}
/* ---------- the race against last time ---------- */
// Every finished set is held against the same set of the last full session of that exercise, by estimated 1RM: more weight for fewer reps is not a loss,
// as it would be when counting kilos. Sets without a counterpart do not count. Easy days are no race: neither this one nor an old one.
// p: how much stronger or weaker so far in %, n of all: sets compared
function raceNow(a = S.active) { // also for a finished workout: held against what came before it
  if (!a || a.deload || a.easy || a.ready?.level > 0 || a.endedAt && easyDay(a)) return null; const skip = a.endedAt ? x => x.id === a.id || x.startedAt >= a.startedAt || easyDay(x) : easyDay; let me = 0, was = 0, n = 0, all = 0; const seen = {}, rm = s => e1rm(num(s.w), num(s.r));
  for (const e of a.exercises) { if (isCardio(e.name) || isTimed(e.name)) continue; const old = lastSets(e.name, skip); if (!old) continue;
    const k0 = seen[e.name] || 0, mine = workSets(e.sets); seen[e.name] = k0 + mine.length;
    mine.forEach((s, k) => { const o = old[k0 + k] ? rm(old[k0 + k]) : 0; if (!(o > 0)) return; all++; if (s.done || a.endedAt) { n++; me += rm(s); was += o; } }); }
  const p = n ? (me / was - 1) * 100 : 0; return n ? { p: Math.abs(p) < 1 ? 0 : Math.round(p), n, all } : null; // under 1% is noise
}
function raceHtml() { // a thin track: the grey mark is last time, the blue one is today. A lead of 1% is drawn as 2.5% of the track, so it can be seen
  const r = raceNow(); if (!r) return ''; const x = r.n / r.all * 100, was = Math.max(3, Math.min(97, x)), me = Math.max(0, Math.min(100, was + Math.max(-14, Math.min(14, r.p * 2.5)))), v = Math.abs(r.p);
  return `<div class="race${r.p > 0 ? ' up' : ''}" data-me="${me.toFixed(1)}" role="img" aria-label="${r.p ? `${r.p > 0 ? 'Khỏe hơn' : 'Yếu hơn'} lần trước ${v}%` : 'Ngang lần trước'}"><div><i style="width:${me.toFixed(1)}%"></i><u style="left:${was.toFixed(1)}%"></u><em style="left:${me.toFixed(1)}%"></em></div><b>${r.p ? (r.p > 0 ? '+' : '−') + v + '%' : 'Ngang'}</b></div>`;
}
let raceWas = { id: 0, x: 0 };
function raceRun() { // the mark runs on from where it stood
  const el = document.querySelector('.abot.full .race') || document.querySelector('.sg .race'); if (!el) return; const x = +el.dataset.me, id = S.active?.startedAt, from = raceWas.id === id ? raceWas.x : 0; raceWas = { id, x }; if (Math.abs(x - from) < .1 || niuStill()) return;
  const o = { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' }; el.querySelector('i').animate([{ width: from + '%' }, { width: x + '%' }], o); el.querySelector('em').animate([{ left: from + '%' }, { left: x + '%' }], o);
}
let rulerWas = {};
function rulerSettle() { // called after every render: slides on from where the ruler stood before
  raceRun();
  const el = document.querySelector('.rl'); if (!el) { rulerWas = {}; return; }
  const v = +el.dataset.v, id = el.dataset.id; el.classList.add('still'); rulerSet(el, rulerWas.id === id ? rulerWas.v : v); el.offsetWidth; el.classList.remove('still'); if (rulerWas.id === id && rulerWas.v !== v) rulerSet(el, v); rulerWas = { id, v };
}
addEventListener('resize', () => rulerSettle());
// the next exercise with sets left, in either direction
function exNext(i, d) { const a = S.active.exercises; for (let k = i + d; a[k]; k += d) if (a[k].sets.some(s => !s.done)) return k; return -1; }
const exGoBtn = (i, d) => { const k = exNext(i, d); return k < 0 ? '' : `<button class="sg-go ${d < 0 ? 'l' : 'r'}" data-act="exGo" data-d="${d}" aria-label="${d < 0 ? 'Bài trước' : 'Bài sau'}: ${esc(exTitle(S.active.exercises[k].name))}">${ic(d < 0 ? 'back' : 'chev')}</button>`; };
function exGo(d) { const k = S.active ? exNext(openPos().i, d) : -1; if (k >= 0) { focusEx = k; render(); } }
function stage() {
  const a = S.active, { i, j } = openPos(), ex = a.exercises[i];
  if (!ex) return `<section class="sg">${heroHtml([])}<div class="sg-w one"><b class="big-n">0</b><span>bài tập</span></div></section>`;
  if (j < 0) {
    const n = a.exercises.reduce((t, e) => t + e.sets.length, 0);
    return `<section class="sg">${heroHtml(a.exercises)}<div class="sg-w one"><b class="big-n">${n}</b><span>hiệp, xong hết</span></div><p class="sg-l">Bấm Kết thúc để lưu</p><button class="btn big" data-act="addExercise">${ic('plus')} Tập thêm một bài</button></section>`;
  }
  const s = ex.sets[j], cardio = isCardio(ex.name), timed = isTimed(ex.name), byRep = byRepEx(ex.name), f = byRep ? 'r' : 'w', step = timed ? 5 : 1;
  const r = setVal(ex, j, 'r'), v = byRep ? r : kgShow(ex.name, setVal(ex, j, 'w')), last = lastSets(ex.name);
  const pain = painHit(ex.name), note = S.exNotes?.[ex.name], wu = j === 0 && !cardio ? warmups(ex, i) : null, plates = !byRep && !isLb(ex.name) ? platesText(setVal(ex, j, 'w'), exLoad(ex.name)) : '';
  const goal = !byRep && ex.reps ? weightHint(ex.name, ex.reps) : null;
  const type = (SET_TYPES[s.type || ''] || SET_TYPES[''])[1], run = holdRun && holdRun.i === i && holdRun.j === j;
  return `<section class="sg${a.pausedAt ? ' off' : ''}">
    ${heroHtml([ex], `data-act="showEx" data-name="${esc(ex.name)}" aria-label="Xem cách tập"`)}${exGoBtn(i, -1)}${exGoBtn(i, 1)}${raceHtml()}
    <div class="sg-w">${stepBtn(i, j, f, -step)}<label>${numIn(i, j, f, v, byRep ? 'Số rep' : 'Mức tạ', 'big-n')}<span>${cardio ? 'phút' : timed ? 'giây' : byRep ? 'rep' : wUnit(ex.name)}</span></label>${stepBtn(i, j, f, step)}</div>
    ${byRep ? '' : ruler(ex, j, last)}
    ${pain ? `<button class="sg-warn" data-act="exMenu" data-i="${i}">${esc(pain.area)} đang đau. ${pain.level === 'p' ? 'Nên đổi hoặc bỏ bài này.' : 'Tập nhẹ, đau thì dừng.'}</button>` : note ? `<button class="sg-warn soft" data-act="exNote" data-i="${i}">${esc(note)}</button>` : ''}
    ${!byRep ? `<div class="sg-r">${stepBtn(i, j, 'r', -1)}<label>${numIn(i, j, 'r', r, 'Số rep', 'rep')}<span>rep</span></label>${stepBtn(i, j, 'r', 1)}</div>`
      : timed ? `<button class="sg-hold${run ? ' on' : ''}" data-act="holdToggle" data-i="${i}" data-j="${j}">${run ? `Dừng ở <span id="holdVal">${fmtDur(holdSec() * 1000)}</span>` : 'Bấm giờ giữ'}</button>` : ''}
    <div class="sg-l">${byRep ? '' : (g => `<b class="sg-goal" data-g="${g}">${g}</b>`)(goal?.fit ? `Nhẹ lại cho đủ ${ex.reps} rep` : goal?.reps ? `Cố ${goal.reps} rep mỗi hiệp${goal.next ? `, đủ thì lên ${fmtNum(kgShow(ex.name, goal.next))} ${wUnit(ex.name)}` : ''}` : '')}${wu?.length ? `<span>Khởi động ${wu.map(([x, y]) => `${fmtNum(kgShow(ex.name, x))}×${y}`).join(', ')}</span>` : plates ? `<button data-act="plateCfg">${plates}</button>` : ''}${!cardio && s.type ? `<button data-act="cycleSetType" data-i="${i}" data-j="${j}">Hiệp ${type.toLowerCase()}</button>` : ''}</div>
    ${setRow(ex, j, last)}</section>`;
}

/* ---------- resting ---------- */
let restMin = false; // rest screen folded down to a bar so the exercise list can be used
// Niu leads the breath while the timer runs: in for 4 seconds, out for 6. Stops before the countdown.
function restBreath() {
  const left = (restEnd - Date.now()) / 1000, gone = Math.max(0, restTotal - left), n = Math.floor((Math.min(restTotal, 200) - 4) / 10);
  return restTotal < 40 || left < 12 || gone >= n * 10 ? '' : `<div class="br" style="--d:${(-gone).toFixed(1)}s;--n:${n}" aria-hidden="true"><i></i><i></i><span>Hít vào</span><span>Thở ra</span></div>`;
}
function restFull(ex, j) {
  const r = ex && j >= 0 ? setVal(ex, j, 'r') : 0, w = ex && j >= 0 ? kgShow(ex.name, setVal(ex, j, 'w')) : 0;
  const next = !ex || j < 0 ? '' : isCardio(ex.name) ? `${fmtNum(r)} phút` : isTimed(ex.name) ? `${fmtNum(r)} giây` : isBodyEx(ex.name) ? `${fmtNum(r)} rep` : `${fmtNum(w)} ${wUnit(ex.name)} × ${fmtNum(r)}`;
  return `<div class="abot full" data-state="rest">${dialHead('Nghỉ', '<button data-act="restMin" data-v="1">Xem bài tập</button>')}${raceHtml()}
    ${heroHtml(ex ? [ex] : [], 'data-act="restMin" data-v="1" aria-label="Xem bài tập"')}
    ${niu(restTotal >= 40 && restEnd - Date.now() > 12e3 ? 'calm' : 'idle', 'n-rest', true)}<div class="rs-t">${restDialHtml()}${restBreath()}<b class="big-n" id="abRest">${fmtDur(restEnd - Date.now() + 999)}</b></div>
    <div class="rs-nx">${next ? `<b>${next}</b><p>${esc(exTitle(ex.name))}, ${j + 1}/${ex.sets.length}</p>` : '<b>Hết hiệp rồi</b>'}</div>
    <div class="rs-fb">${setFeedback() + rirChips()}</div>
    <div class="rs-b"><button data-act="restAdj" data-d="-15" aria-label="Bớt 15 giây">−15</button><button data-act="restAdj" data-d="15" aria-label="Thêm 15 giây">+15</button><button class="cta" data-act="restSkip">Tập tiếp</button></div></div>`;
}
const swapAbot = () => { const ab = document.querySelector('.abot'); if (ab) { ab.outerHTML = abot(); heroFill(); restDial(); raceRun(); } };

/* ---------- sliding a finger across the big number changes it ---------- */
(() => {
  let run = null;
  document.addEventListener('pointerdown', e => { const w = e.target.closest?.('.sg-w:not(.one)'); if (w && e.isPrimary) run = { w, id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; });
  document.addEventListener('pointermove', e => {
    if (!run || e.pointerId !== run.id || !S.active) return;
    if (!run.on) {
      const dx = Math.abs(e.clientX - run.x), dy = Math.abs(e.clientY - run.y);
      if (dy > 12 && dy > dx) { run = null; return; }
      if (dx < 12) return;
      run.on = true; run.x = e.clientX; document.activeElement?.blur?.();
      try { run.w.setPointerCapture(e.pointerId); } catch (er) { /* pointer already gone */ }
    }
    const n = Math.trunc((e.clientX - run.x) / 14); if (!n) return;
    run.x += n * 14;
    const inp = run.w.querySelector('.sg-n'), i = +inp.dataset.i, j = +inp.dataset.j;
    const v = fmtNum(stepSet(i, j, inp.dataset.f, n * (isTimed(S.active.exercises[i].name) ? 5 : 1)));
    inp.value = v; inp.style.setProperty('--len', numLen(v)); const rl = document.querySelector('.rl'), c = document.querySelector('.sx .cur b'); if (c) c.textContent = v; if (rl) { rulerSet(rl, num(v)); rulerWas.v = num(v); }
    try { navigator.vibrate?.(4); } catch (er) { /* not supported */ }
  });
  const end = e => { if (!run || e.pointerId !== run.id) return; const m = run.on; run = null; if (m && S.active) { save(); render(); } };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
})();

/* ---------- swiping the picture goes to the next or previous exercise ---------- */
(() => {
  let run = null, at = 0;
  document.addEventListener('pointerdown', e => { if (e.isPrimary) run = e.target.closest?.('.sg>.hero') ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null; });
  document.addEventListener('pointerup', e => {
    if (!run || e.pointerId !== run.id) return; const dx = e.clientX - run.x, dy = e.clientY - run.y; run = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) { at = Date.now(); exGo(dx < 0 ? 1 : -1); }
  });
  document.addEventListener('pointercancel', () => { run = null; });
  document.addEventListener('click', e => { if (Date.now() - at < 350 && e.target.closest?.('.sg')) { e.stopPropagation(); e.preventDefault(); } }, true); // the swipe is not a tap
})();
