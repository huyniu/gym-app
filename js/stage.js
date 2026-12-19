// Home and the workout screen, both built around the ring in js/ring.js.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

/* ---------- home ---------- */
const mainMuscles = exs => [...new Set(exs.flatMap(e => isCardio(e.name) ? [] : getEx(e.name)?.p || []))];
const capFirst = t => t.charAt(0).toUpperCase() + t.slice(1);
let homePick = null; // weekday the user tapped in the week row
const plainName = n => { const p = n.split('·'); return (p[1] || p[0]).trim(); };
function homeInfo() {
  const g = homeSuggestion(), due = /data-id="([^"]+)"/.exec(g.act)?.[1], picked = homePick && schedSeq().find(r => r.day === homePick);
  const rid = picked ? picked.id : due, r = rid && S.routines.find(x => x.id === rid);
  const exs = r ? r.exercises : (SPLITS[/data-k="([^"]+)"/.exec(g.act)?.[1]]?.ex || []).map(name => ({ name, sets: 3 }));
  return { g, exs, other: picked && picked.id !== due, title: plainName(r ? r.name : g.title), act: r ? `data-act="startRoutine" data-id="${r.id}"` : g.act, min: estMinutes(exs) };
}
function homeHeader() {
  const st = streakDays(), d = new Date().toLocaleDateString('vi-VN', { weekday: 'long' });
  return dialHead(esc(d), `<div class="dh-me">${st >= 2 ? `<span>${st} ngày liền</span>` : ''}<button data-act="tab" data-tab="profile" aria-label="Hồ sơ">${meAva('')}</button></div>`);
}
function weekRow() {
  const st = schedState(), seq = schedSeq(), now = new Date(), dow = (now.getDay() + 6) % 7 + 1;
  const sel = homePick || (st?.due && Object.entries(st.plan).find(([, r]) => r === st.due)?.[0]);
  const at = k => +new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + 1 + k);
  return `<div class="wkb">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((l, i) => {
    const done = S.workouts.some(w => w.startedAt >= at(i) && w.startedAt < at(i + 1)), r = seq.find(x => x.day === i + 1);
    const name = `${DOW_VI[i + 1] || l}${done ? ', đã tập' : ''}${r ? ', ' + plainName(r.name) : ', nghỉ'}`;
    return `<button ${r ? `data-act="homePick" data-v="${i + 1}"` : 'disabled'} class="${done ? 'done ' : r ? 'plan ' : ''}${+sel === i + 1 ? 'on ' : ''}${i + 1 === dow ? 'now' : ''}" aria-label="${esc(name)}"><i></i>${l}</button>`;
  }).join('')}</div>`;
}
function homeTop() {
  const { g, exs, other, title, act, min } = homeInfo(), o = recOverall();
  const say = other || g.k === 'Lịch hôm nay' ? '' : g.k;
  return `<section class="hm">${dial(o.pct / 100, `<b class="dial-n">${o.pct}</b><span>${o.label}</span>`, { act: 'data-act="tab" data-tab="recovery" aria-label="Xem phục hồi"' })}
    <div class="hm-t">${say ? `<p class="hm-k">${esc(say)}</p>` : ''}<h1 class="${title.length > 14 ? 'long' : ''}">${esc(title)}</h1>
      <p>${exs.length} bài, ${min} phút</p></div>
    ${isNewUser() ? `<button class="cta" data-act="setupOpen">Tạo lịch cho tôi</button><button class="cta line" ${act}>Tập thử ngay</button>` : `${weekRow()}<button class="cta" ${act}>Bắt đầu</button>`}</section>
    ${!other && (g.warn || g.note || g.alt || g.skip) ? `<div class="hm-notes">${g.warn ? `<p>${esc(g.warn)}</p>` : ''}${g.note ? `<p>${esc(g.note)}</p>` : ''}${g.alt || g.skip ? `<div>${g.alt ? `<button class="btn" data-act="startRoutine" data-id="${g.alt.id}">Tập theo lịch: ${esc(plainName(g.alt.name))}</button>` : ''}${g.skip ? `<button class="btn" data-act="skipDue" data-id="${g.skip}">Bỏ qua buổi này</button>` : ''}</div>` : ''}</div>` : ''}`;
}

/* ---------- the set on screen ---------- */
// What the ring stands for: the weight, or the reps / seconds / minutes when the exercise has no weight
const byRepEx = n => isCardio(n) || isTimed(n) || isBodyEx(n);
function dialMax(name, v) {
  let m = isCardio(name) ? 60 : isTimed(name) ? 120 : isBodyEx(name) ? 30 : { bb: 160, smith: 160, db: 40 }[exLoad(name)] || 100;
  if (!byRepEx(name) && isLb(name)) m *= 2;
  while (v > m) m *= 2;
  return m;
}
function stepSet(i, j, f, n) {
  const ex = S.active.exercises[i], cardio = isCardio(ex.name);
  const lb = f === 'w' && isLb(ex.name), sz = f === 'r' ? 1 : cardio ? .5 : lb ? 5 : exLoad(ex.name) === 'db' ? 1 : 2.5;
  const shown = lb ? kgShow(ex.name, setVal(ex, j, f)) : setVal(ex, j, f);
  const v = lb ? kgIn(ex.name, Math.max(0, Math.round((shown + n * sz) * 10) / 10)) : Math.max(0, Math.round((shown + n * sz) * 100) / 100);
  ex.sets[j][f] = String(v);
  if (f === 'w') for (let k = j + 1; k < ex.sets.length; k++) if (!ex.sets[k].done) ex.sets[k].w = String(v);
  return f === 'w' ? kgShow(ex.name, v) : v;
}
const stepBtn = (i, j, f, v, cls = '') => `<button class="stp ${cls}" data-act="step" data-i="${i}" data-j="${j}" data-f="${f}" data-v="${v}" aria-label="${v < 0 ? 'Bớt' : 'Thêm'} ${f === 'w' ? 'tạ' : 'rep'}">${ic(v < 0 ? 'minus' : 'plus')}</button>`;
const numIn = (i, j, f, val, label, cls) => `<input class="sg-n ${cls}" inputmode="decimal" data-i="${i}" data-j="${j}" data-f="${f}" value="${esc(fmtNum(val))}" style="--len:${fmtNum(val).length}" aria-label="${label}">`;
const setBars = (ex, j) => `<div class="sg-s">${ex.sets.map((x, k) => `<i class="${x.done ? 'ok' : k === j ? 'cur' : ''}"></i>`).join('')}</div>`;
function stage() {
  const a = S.active, { i, j } = openPos(), ex = a.exercises[i];
  if (!ex) return `<section class="sg">${dial(0, '<b class="dial-n">0</b><span>bài tập</span>')}<button class="btn big" data-act="addExercise">${ic('plus')} Thêm bài tập</button></section>`;
  if (j < 0) {
    const n = a.exercises.reduce((t, e) => t + e.sets.length, 0);
    return `<section class="sg">${dial(1, `<b class="dial-n">${n}</b><span>hiệp, xong hết</span>`)}<p class="sg-l">Bấm Kết thúc để lưu</p><button class="btn big" data-act="addExercise">${ic('plus')} Tập thêm một bài</button></section>`;
  }
  const s = ex.sets[j], cardio = isCardio(ex.name), timed = isTimed(ex.name), byRep = byRepEx(ex.name), f = byRep ? 'r' : 'w', step = timed ? 5 : 1;
  const r = setVal(ex, j, 'r'), v = byRep ? r : kgShow(ex.name, setVal(ex, j, 'w')), last = lastSets(ex.name), p = last && last[j];
  const pain = painHit(ex.name), note = S.exNotes?.[ex.name], wu = j === 0 && !cardio ? warmups(ex, i) : null, plates = !byRep && !isLb(ex.name) ? platesText(setVal(ex, j, 'w'), exLoad(ex.name)) : '';
  const type = (SET_TYPES[s.type || ''] || SET_TYPES[''])[1], run = holdRun && holdRun.i === i && holdRun.j === j;
  return `<section class="sg${a.pausedAt ? ' off' : ''}">
    ${dial(v / dialMax(ex.name, v), `${numIn(i, j, f, v, byRep ? 'Số rep' : 'Mức tạ', 'dial-n')}<span>${cardio ? 'phút' : timed ? 'giây' : byRep ? 'rep' : wUnit(ex.name)}</span>`, { cls: 'turn', extra: stepBtn(i, j, f, -step, 'l') + stepBtn(i, j, f, step, 'r') })}
    ${pain ? `<button class="sg-warn" data-act="exMenu" data-i="${i}">${esc(pain.area)} đang đau. ${pain.level === 'p' ? 'Nên đổi hoặc bỏ bài này.' : 'Tập nhẹ, đau thì dừng.'}</button>` : note ? `<button class="sg-warn soft" data-act="exNote" data-i="${i}">${esc(note)}</button>` : ''}
    ${!byRep ? `<div class="sg-r">${stepBtn(i, j, 'r', -1)}<label>${numIn(i, j, 'r', r, 'Số rep', 'rep')}<span>rep</span></label>${stepBtn(i, j, 'r', 1)}</div>`
      : timed ? `<button class="sg-hold${run ? ' on' : ''}" data-act="holdToggle" data-i="${i}" data-j="${j}">${run ? `Dừng ở <span id="holdVal">${fmtDur(holdSec() * 1000)}</span>` : 'Bấm giờ giữ'}</button>` : ''}
    <div class="sg-l">${p ? `<span>Lần trước ${esc(fmtSet(p, ex.name))}</span>` : ''}${wu?.length ? `<span>Khởi động ${wu.map(([x, y]) => `${fmtNum(kgShow(ex.name, x))}×${y}`).join(', ')}</span>` : plates ? `<button data-act="plateCfg">${plates}</button>` : ''}${!cardio && s.type ? `<button data-act="cycleSetType" data-i="${i}" data-j="${j}">Hiệp ${type.toLowerCase()}</button>` : ''}</div>
    ${setBars(ex, j)}</section>`;
}

/* ---------- resting ---------- */
let restMin = false; // rest screen folded down to a bar so the exercise list can be used
function restFull(ex, j) {
  const r = ex && j >= 0 ? setVal(ex, j, 'r') : 0, w = ex && j >= 0 ? kgShow(ex.name, setVal(ex, j, 'w')) : 0;
  const next = !ex || j < 0 ? '' : isCardio(ex.name) ? `${fmtNum(r)} phút` : isTimed(ex.name) ? `${fmtNum(r)} giây` : isBodyEx(ex.name) ? `${fmtNum(r)} rep` : `${fmtNum(w)} ${wUnit(ex.name)} × ${fmtNum(r)}`;
  return `<div class="abot full" data-state="rest">${dialHead('Nghỉ', '<button data-act="restMin" data-v="1">Xem bài tập</button>')}
    ${dial(restPct() / 100, `<b class="dial-n" id="abRest">${fmtDur(restEnd - Date.now() + 999)}</b>`, { id: 'abRing' })}
    <div class="rs-nx">${next ? `<b>${next}</b><p>${esc(exTitle(ex.name))}, ${j + 1}/${ex.sets.length}</p>` : '<b>Hết hiệp rồi</b>'}</div>
    <div class="rs-fb">${setFeedback() + rirChips()}</div>
    <div class="rs-b"><button data-act="restAdj" data-d="-15" aria-label="Bớt 15 giây">−15</button><button data-act="restAdj" data-d="15" aria-label="Thêm 15 giây">+15</button><button class="cta" data-act="restSkip">Tập tiếp</button></div></div>`;
}
const swapAbot = () => { const ab = document.querySelector('.abot'); if (ab) { ab.outerHTML = abot(); dialKick(); } };
