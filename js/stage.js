// Poster home and the workout stage: every session has the colour of a weight plate, the body is the picture,
// and the thing you are lifting is drawn the way it stands in the gym.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).
const INK = '#15110f';
const PLATE_DAY = {
  push: { c: '#e8382f', t: '#fff', lit: '#fff' }, pull: { c: '#2c63e6', t: '#fff', lit: '#fff' }, legs: { c: '#f6c514', t: INK, lit: '#fff' },
  upper: { c: '#14854f', t: '#fff', lit: '#fff' }, lower: { c: '#f1ede4', t: INK, lit: '#e8382f' },
};
const LOWER_M = ['quads', 'adductors', 'calves', 'glutes', 'hamstrings'];
const setCount = e => Array.isArray(e.sets) ? e.sets.length : e.sets || 3;
const mainMuscles = exs => [...new Set(exs.flatMap(e => isCardio(e.name) ? [] : getEx(e.name)?.p || []))];
// Colour, side and crop of the body for a list of exercises. The second leg day of the week gets its own colour.
function themeOf(exs, rid) {
  const tag = dayTag(exs.map(e => ({ name: e.name, sets: setCount(e) }))), ms = mainMuscles(exs);
  let k = { 'Push Day': 'push', 'Pull Day': 'pull', 'Leg Day': 'legs', 'Upper Body': 'upper', 'Full Body': 'lower' }[tag] || 'upper';
  if (k === 'legs' && rid) { const legs = schedSeq().filter(r => dayTag(r.exercises) === 'Leg Day'); if (legs.findIndex(r => r.id === rid) > 0) k = 'lower'; }
  const low = tag === 'Leg Day', back = k === 'pull' || (low && k === 'lower');
  return { k, ...PLATE_DAY[k], low, side: back ? 'back' : 'front', ms };
}
const themeOfRoutine = r => themeOf(r.exercises, r.id);
const themeOfWorkout = w => { const r = routineOfW(w); return r ? themeOfRoutine(r) : themeOf(w.exercises); };
function bodyPoster(th, dim = '#332b28', base = INK) {
  const low = th.low, skin = low && !th.box ? BODY_BASE.replace(/<path d="M(22 202|32 148)[^>]*>/g, '') : BODY_BASE; // legs crop: no hands at the edge
  return `<svg viewBox="${th.box || (low ? '34 192 132 206' : '28 2 144 190')}" preserveAspectRatio="${th.box ? 'xMidYMid' : 'xMidYMin'} slice" role="img" aria-label="Nhóm cơ: ${esc(th.ms.map(m => MUSCLES[m]).join(', '))}">
    <g fill="${base}">${skin}</g><g stroke="${base}" stroke-width="1.6" stroke-linejoin="round">${(th.side === 'front' ? BODY_FRONT : BODY_BACK).filter(([m]) => !low || th.box || m !== 'forearms').map(([m, s]) => { const on = th.ms.includes(m); return `<g${on ? ' class="lit"' : ''} fill="${on ? th.lit : dim}">${s}</g>`; }).join('')}</g></svg>`;
}

/* ---------- home ---------- */
let homePick = null; // weekday the user tapped on the plates
const plainName = n => { const p = n.split('·'); return (p[1] || p[0]).trim(); };
function homeInfo() {
  const g = homeSuggestion(), st = schedState(), picked = homePick && schedSeq().find(r => r.day === homePick);
  const rid = picked ? picked.id : /data-id="([^"]+)"/.exec(g.act)?.[1], r = rid && S.routines.find(x => x.id === rid);
  const exs = r ? r.exercises : (SPLITS[/data-k="([^"]+)"/.exec(g.act)?.[1]]?.ex || []).map(name => ({ name, sets: 3 }));
  const th = r ? themeOfRoutine(r) : themeOf(exs), other = picked && picked.id !== /data-id="([^"]+)"/.exec(g.act)?.[1];
  return { g, st, r, exs, th, other, title: plainName(r ? r.name : g.title), act: r ? `data-act="startRoutine" data-id="${r.id}"` : g.act, min: estMinutes(exs) };
}
function homeHeader() {
  const { th } = homeInfo(), st = streakDays(), d = new Date().toLocaleDateString('vi-VN', { weekday: 'long' });
  document.body.style.setProperty('--day', th.c); document.body.style.setProperty('--day-t', th.t);
  return `<div class="pt-top"><span>${esc(d)}</span>${st >= 2 ? `<span aria-label="Chuỗi ${st} ngày tập">${st} ngày</span>` : ''}</div>`;
}
function weekPlates() {
  const st = schedState(), seq = schedSeq(), now = new Date(), dow = (now.getDay() + 6) % 7 + 1;
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + 1);
  const sel = homePick || (st?.due && Object.entries(st.plan).find(([, r]) => r === st.due)?.[0]);
  return `<div class="pt-week">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((l, i) => {
    const s = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i), e = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i + 1);
    const ws = S.workouts.filter(w => w.startedAt >= +s && w.startedAt < +e), done = ws.length > 0, r = seq.find(x => x.day === i + 1);
    const c = done ? themeOfWorkout(ws[ws.length - 1]).c : r ? themeOfRoutine(r).c : '';
    const name = `${DOW_VI[i + 1] || l}${done ? ', đã tập' : ''}${r ? ', ' + plainName(r.name) : ', nghỉ'}`;
    return `<button ${r ? `data-act="homePick" data-v="${i + 1}"` : 'disabled'} class="${+sel === i + 1 ? 'on' : ''}${i + 1 === dow ? ' now' : ''}" aria-label="${esc(name)}"><span class="disc${c ? '' : ' rest'}${done ? ' done' : ''}" style="--d:${c}">${done ? ic('check') : ''}</span>${l}</button>`;
  }).join('')}</div>`;
}
function homePoster() {
  const { g, r, exs, th, other, title, act, min } = homeInfo();
  const names = th.ms.slice(0, 4).map(m => MUSCLES[m].toLowerCase()).join(', ');
  const say = other ? '' : /^Lịch hôm nay$/.test(g.k) ? '' : g.k;
  return `<section class="pt${th.low ? ' low' : ''}"><div class="pt-fig">${bodyPoster(th)}</div>
    <div class="pt-in">${say ? `<p class="pt-k">${esc(say)}</p>` : ''}<h1 class="${title.length > 12 ? 'long' : ''}">${esc(title)}</h1>
      <p>${names ? names.charAt(0).toUpperCase() + names.slice(1) + '<br>' : ''}${exs.length} bài, khoảng ${min} phút</p>
      <button class="pt-go" ${act}><span>Vào tập</span>${ic('chev')}</button>${weekPlates()}</div></section>
    ${!other && (g.warn || g.note || g.alt || g.skip) ? `<div class="pt-notes">${g.warn ? `<p>${esc(g.warn)}</p>` : ''}${g.note ? `<p>${esc(g.note)}</p>` : ''}${g.alt || g.skip ? `<div>${g.alt ? `<button class="btn" data-act="startRoutine" data-id="${g.alt.id}">Tập theo lịch: ${esc(plainName(g.alt.name))}</button>` : ''}${g.skip ? `<button class="btn" data-act="skipDue" data-id="${g.skip}">Bỏ qua buổi này</button>` : ''}</div>` : ''}</div>` : ''}`;
}

/* ---------- what is being lifted ---------- */
const PLATE_PAINT = { 25: '#e8382f', 20: '#2c63e6', 15: '#f6c514', 10: '#17955a', 5: '#f1ede4', 2.5: '#8d8580', 1.25: '#5f5853' }, PLATE_H = { 25: 168, 20: 168, 15: 146, 10: 122, 5: 92, 2.5: 72, 1.25: 56 };
function drawBar(w, load) {
  const c = platesCalc(w, load), out = c ? c.out : []; let off = 0, s = '';
  const tot = out.reduce((a, p) => a + (p >= 15 ? 31 : p >= 5 ? 23 : 16), 0), k = Math.min(1, 98 / Math.max(1, tot)); // heavy loads: thinner plates so they still fit
  for (const p of out) { const z = (p >= 15 ? 28 : p >= 5 ? 20 : 13) * k, h = PLATE_H[p] || 80; for (const x of [104 - off - z, 271 + off]) s += `<rect x="${x.toFixed(1)}" y="${95 - h / 2}" width="${z.toFixed(1)}" height="${h}" rx="${6 * k}" fill="${PLATE_PAINT[p] || '#8d8580'}"/>`; off += z + 3 * k; }
  return `<svg viewBox="0 0 375 190" role="img" aria-label="Thanh đòn ${fmtNum(w)} kg"><rect x="-200" y="90" width="775" height="10" fill="#8d8580"/>${s}<rect x="104" y="82" width="8" height="26" rx="2" fill="#d6d0c9"/><rect x="263" y="82" width="8" height="26" rx="2" fill="#d6d0c9"/></svg>`;
}
function drawDumbbell(w, col) {
  const h = 62 + Math.min(40, Math.max(0, w)) * 2.3, z = 34 + Math.min(40, w) * .7, y = 95 - h / 2, cut = h * .2;
  const head = x => `<path d="M${x} ${y + cut} L${x + 9} ${y} H${x + z - 9} L${x + z} ${y + cut} V${y + h - cut} L${x + z - 9} ${y + h} H${x + 9} L${x} ${y + h - cut} Z" fill="${col}"/>`;
  return `<svg viewBox="0 0 375 190" role="img" aria-label="Tạ đơn ${fmtNum(w)} kg"><rect x="125" y="84" width="125" height="22" rx="5" fill="#a39c95"/>${[150, 168, 186, 204, 222].map(x => `<rect x="${x}" y="84" width="4" height="22" fill="#7a736d"/>`).join('')}${head(132 - z)}${head(243)}</svg>`;
}
function drawStack(w, col) {
  const n = 18, step = w > 90 ? 10 : 5, on = Math.max(w > 0 ? 1 : 0, Math.min(n, Math.round(w / step)));
  return `<svg viewBox="0 0 375 190" role="img" aria-label="Cọc tạ ${fmtNum(w)} kg"><rect x="184" y="-60" width="7" height="72" fill="#a39c95"/>${Array.from({ length: n }, (_, i) => `<rect x="112" y="${8 + i * 10}" width="151" height="8" rx="2" fill="${i < on ? col : '#3a322e'}"/>`).join('')}${on ? `<rect x="255" y="${8 + (on - 1) * 10 - 2}" width="46" height="12" rx="6" fill="#f1ede4"/>` : ''}</svg>`;
}
function drawTrack(p, col) {
  const d = 'M130 25 H245 A70 70 0 0 1 245 165 H130 A70 70 0 0 1 130 25 Z';
  return `<svg viewBox="0 0 375 190" role="img" aria-label="Đường chạy">${[1, .74, .48].map(k => `<path d="${d}" fill="none" stroke="#3a322e" stroke-width="${14 / k}" transform="translate(${187.5 * (1 - k)} ${95 * (1 - k)}) scale(${k})"/>`).join('')}<path d="${d}" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(1, Math.min(100, p * 100)).toFixed(0)} 100"/></svg>`;
}
const MUSCLE_Y = { traps: 78, frontDelt: 88, sideDelt: 92, rearDelt: 88, chest: 100, biceps: 128, triceps: 128, forearms: 170, abs: 158, obliques: 152, lats: 130, midBack: 126, lowerBack: 172, glutes: 214, quads: 254, adductors: 244, hamstrings: 268, calves: 338 }; // where each muscle sits on the 200×400 figure
function drawLift(ex, j, th) {
  const load = exLoad(ex.name), w = num(setVal(ex, j, 'w')), col = th.k === 'lower' ? '#f1ede4' : th.c === '#2c63e6' ? '#4a7dff' : th.c;
  if (isCardio(ex.name)) return drawTrack(setVal(ex, j, 'r') / 60, col);
  if (load === 'body' || isTimed(ex.name) || !load) { const m = getEx(ex.name)?.p || [], y = m.length ? m.reduce((t, x) => t + (MUSCLE_Y[x] || 120), 0) / m.length : 110, back = m.length && m.every(x => BACK_ONLY.includes(x));
    return bodyPoster({ ms: m, box: `15 ${Math.max(0, Math.min(290, y - 52)).toFixed(0)} 170 104`, side: back ? 'back' : 'front', lit: col }, '#2b2522', '#3d3531'); }
  if ((load === 'bb' || load === 'smith') && !isLb(ex.name)) return drawBar(w, load);
  if (load === 'cable' || load === 'machine') return drawStack(w, col);
  return drawDumbbell(w, col);
}

/* ---------- the set on screen ---------- */
const bigIn = (i, j, f, val, label) => `<input class="sg-n" inputmode="decimal" data-i="${i}" data-j="${j}" data-f="${f}" value="${esc(fmtNum(val))}" size="${Math.max(2, fmtNum(val).length)}" style="--len:${fmtNum(val).replace(/[,.]/g, '').length + (/[,.]/.test(fmtNum(val)) ? .45 : 0)}" aria-label="${label}">`;
const stepBtn = (i, j, f, v) => `<button class="sg-st" data-act="step" data-i="${i}" data-j="${j}" data-f="${f}" data-v="${v}" aria-label="${v < 0 ? 'Bớt' : 'Thêm'}">${ic(v < 0 ? 'minus' : 'plus')}</button>`;
function stage(th) {
  const a = S.active, { i, j } = openPos(), ex = a.exercises[i];
  if (!ex) return `<section class="sg sg-end"><h2>Chưa có bài nào</h2><button class="btn big" data-act="addExercise">${ic('plus')} Thêm bài tập</button></section>`;
  if (j < 0) return `<section class="sg sg-end"><h2>Xong hết rồi</h2><p>${a.exercises.length} bài, ${a.exercises.reduce((t, e) => t + e.sets.length, 0)} hiệp. Bấm Kết thúc để lưu buổi tập.</p><button class="btn big" data-act="addExercise">${ic('plus')} Tập thêm một bài</button></section>`;
  const s = ex.sets[j], cardio = isCardio(ex.name), timed = isTimed(ex.name), body = isBodyEx(ex.name), lb = isLb(ex.name), load = exLoad(ex.name);
  const w = kgShow(ex.name, setVal(ex, j, 'w')), r = setVal(ex, j, 'r'), last = lastSets(ex.name), p = last && last[j], byRep = cardio || timed || body, img = exImg(ex.name, 0);
  const pain = painHit(ex.name), note = S.exNotes?.[ex.name], wu = j === 0 && !cardio ? warmups(ex, i) : null, plates = !body && !cardio && !lb ? platesText(setVal(ex, j, 'w'), load) : '';
  const type = (SET_TYPES[s.type || ''] || SET_TYPES[''])[1], run = holdRun && holdRun.i === i && holdRun.j === j;
  const step = timed ? 5 : 1, base = Math.max(step * 3, r), reps = [-2, -1, 0, 1, 2].map(k => base + k * step);
  return `<section class="sg" style="--sc:${th.c}" data-kind="${byRep ? 'r' : 'w'}">
    <div class="sg-h"><button class="grow" data-act="showEx" data-name="${esc(ex.name)}"><h2>${esc(exTitle(ex.name))}</h2><p>Hiệp ${j + 1} trên ${ex.sets.length}${p ? `. Lần trước ${esc(fmtSet(p, ex.name))}` : ''}</p></button>${img ? `<button class="sg-pic" data-act="showEx" data-name="${esc(ex.name)}" aria-label="Cách tập"><img src="${img}" alt=""></button>` : ''}</div>
    ${pain ? `<button class="sg-warn" data-act="exMenu" data-i="${i}">${esc(pain.area)} đang đau. ${pain.level === 'p' ? 'Nên đổi hoặc bỏ bài này.' : 'Tập nhẹ, đau thì dừng.'}</button>` : note ? `<button class="sg-warn soft" data-act="exNote" data-i="${i}">${esc(note)}</button>` : ''}
    <div class="sg-v">${drawLift(ex, j, th)}</div>
    <div class="sg-k">${stepBtn(i, j, byRep ? 'r' : 'w', -step)}<label>${bigIn(i, j, byRep ? 'r' : 'w', byRep ? r : w, byRep ? 'Số rep' : 'Mức tạ')}<small>${cardio ? 'phút' : timed ? 'giây' : body ? 'rep' : wUnit(ex.name)}</small></label>${stepBtn(i, j, byRep ? 'r' : 'w', step)}</div>
    ${byRep ? (timed ? `<button class="sg-hold${run ? ' on' : ''}" data-act="holdToggle" data-i="${i}" data-j="${j}">${run ? `Dừng ở <span id="holdVal">${fmtDur(holdSec() * 1000)}</span>` : 'Bấm giờ giữ'}</button>` : '')
      : `<div class="sg-r" role="group" aria-label="Số rep">${reps.map(v => `<button class="${v === r ? 'on' : ''}" data-act="pickRep" data-i="${i}" data-j="${j}" data-v="${v}">${v}</button>`).join('')}</div>`}
    <div class="sg-l">${wu?.length ? `Khởi động trước: ${wu.map(([x, y]) => `${fmtNum(kgShow(ex.name, x))}×${y}`).join(', ')}` : plates ? `<button data-act="plateCfg">${plates}</button>` : byRep ? '' : 'rep'}${!cardio ? `<button data-act="cycleSetType" data-i="${i}" data-j="${j}">Hiệp ${type.toLowerCase()}</button>` : ''}</div>
    <div class="sg-s">${ex.sets.map((x, k) => `<i class="${x.done ? 'ok' : k === j ? 'cur' : ''}"></i>`).join('')}</div></section>`;
}
let restMin = false; // rest screen folded down to a bar so the exercise list can be used
