// The questions asked the first time the app opens, and the week they lead to: who you are, what you want, where you train,
// which days you have. The split follows from the number of days, the exercises from the place, the body and the sore spots.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

// name, sessions in order, why
const WEEK_SPLITS = {
  2: [['Toàn thân', ['full', 'full'], 'Mỗi cơ được tập 2 lần một tuần'], ['Trên / Dưới', ['up', 'low'], 'Mỗi buổi ít nhóm cơ hơn, mỗi cơ 1 lần']],
  3: [['Toàn thân', ['full', 'full', 'full'], 'Mỗi cơ 3 lần, lỡ một buổi vẫn ổn'], ['Trên / Dưới / Toàn thân', ['up', 'low', 'full'], 'Mỗi cơ 2 lần, buổi gọn hơn'], ['Đẩy / Kéo / Chân', ['push', 'pull', 'legs'], 'Tập kỹ từng nhóm, mỗi cơ 1 lần']],
  4: [['Trên / Dưới', ['up', 'low', 'up', 'low'], 'Mỗi cơ 2 lần, nghỉ đủ giữa hai lần'], ['Đẩy / Kéo / Chân + Toàn thân', ['push', 'pull', 'legs', 'full'], 'Tập kỹ từng nhóm rồi nhắc lại cả người'], ['Toàn thân', ['full', 'full', 'full', 'full'], 'Buổi nào cũng đủ cơ, dễ bù khi lỡ']],
  5: [['Đẩy / Kéo / Chân + Trên / Dưới', ['push', 'pull', 'legs', 'up', 'low'], 'PPL và UL: mỗi cơ 2 lần, 3 buổi tập kỹ, 2 buổi gộp'], ['Trên / Dưới + Toàn thân', ['up', 'low', 'up', 'low', 'full'], 'Ít kiểu buổi hơn, dễ nhớ']],
  6: [['Đẩy / Kéo / Chân × 2', ['push', 'pull', 'legs', 'push', 'pull', 'legs'], 'Mỗi cơ 2 lần, buổi gọn'], ['Trên / Dưới × 3', ['up', 'low', 'up', 'low', 'up', 'low'], 'Mỗi cơ 3 lần, mỗi lần ít hiệp']],
};
const dowName = d => d === 7 ? 'Chủ nhật' : 'Thứ ' + (d + 1);
function splitsFor(d) { // best first for this person
  const n = d.at.length, l = WEEK_SPLITS[n]; if (d.equip === 'home') return [['Toàn thân', Array(n).fill('full'), 'Không dụng cụ thì ít bài, chia nhỏ sẽ thiếu bài']];
  return l;
}
// A body that asks for steadier exercises: older, much heavier, or both.
const setupBmi = d => { const h = num(d.height), w = num(d.weight); return h && w ? w / (h / 100) ** 2 : 0; };
const setupAge = d => d.birth ? ageOf(d.birth) : num(d.age);
const setupSoft = d => setupAge(d) >= 55 || setupBmi(d) >= 30;
const setupWalk = d => d.goal === 'cut' && d.equip === 'gym' && +d.min >= 45; // a walk at the end, taken out of the lifting time
const setupSet = d => ({ days: d.at.length, at: d.at, kinds: splitsFor(d)[d.split]?.[1] || splitsFor(d)[0][1], min: +d.min - (setupWalk(d) ? 10 : 0), equip: d.equip, exp: d.exp, soft: setupSoft(d), bmi: setupBmi(d) });
function setupWeek(d) {
  const w = buildWeek(setupSet(d)); if (setupWalk(d)) { const n = ['Treadmill Walk', 'Recumbent Bike', 'Stationary Bike'].find(n => !noEx().includes(n) && !painHit(n)); if (n) w.days.forEach(x => x.ex.length && x.ex.push({ name: n, sets: 1, reps: '10 phút', rest: 0, m: 'cardio' })); }
  return w;
}
function setupWhy(d) {
  const out = [], pain = painNow(), near = d.at.some((x, i) => d.at.includes(x % 7 + 1)), kinds = setupSet(d).kinds;
  if (d.exp === 'new') out.push('Bạn mới tập nên ít hiệp hơn, ưu tiên máy, cáp và tạ đơn');
  if (setupSoft(d)) out.push('Chọn bài vững, mức 8 đến 15 lần, không có bài nhảy');
  if (pain.length) out.push(`Tránh bài dồn vào ${pain.map(p => p.toLowerCase()).join(', ')}`);
  if (setupWalk(d)) out.push('Cuối buổi thêm 10 phút cardio nhẹ để giảm mỡ');
  if (near && kinds.every(k => k === 'full')) out.push('Có hai ngày toàn thân liền nhau. Cách nhau một ngày sẽ hồi tốt hơn');
  return out;
}

function setupStart() {
  const old = [...new Set(S.routines.map(r => r.day).filter(Boolean))].sort((a, b) => a - b).slice(0, 6), d = meStart();
  meDraft = { ...d, step: 0, at: old.length > 1 ? old : [...AI_DAYS[4]], min: [30, 45, 60, 90].reduce((a, b) => Math.abs(b - d.min) < Math.abs(a - d.min) ? b : a), split: 0 }; openSetup();
}
const ST_MUS = (p => ({ ...p, up: [...p.push, ...p.pull], low: p.legs, full: [...p.push, ...p.pull, ...p.legs] }))({ push: ['chest', 'frontDelt', 'sideDelt', 'triceps'], pull: ['lats', 'midBack', 'traps', 'rearDelt', 'biceps'], legs: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors'] }); // muscles of each kind of session
const SETUP_T = ['Về bạn', 'Mục tiêu', 'Nơi tập', 'Thời gian', 'Lịch của bạn'];
function openSetup(keep) {
  const d = meDraft, s = d.step, last = SETUP_T.length - 1, at = keep ? $('#sheetPanel').scrollTop : 0;
  const pic = { cut: ic('flame'), keep: ic('scale'), bulk: ic('barbell'), gym: exThumbSm('Lat Pulldown'), db: exThumbSm('Dumbbell Bench Press'), home: exThumbSm('Push-up') }, pick = (k, opts) => `<div class="me-o pc-o">${opts.map(([v, l, x]) => `<button class="${String(d[k]) === String(v) ? 'on' : ''}" aria-pressed="${String(d[k]) === String(v)}" data-act="meOpt" data-k="${k}" data-v="${v}">${pic[v] ? `<i class="ph-s">${pic[v]}</i>` : ''}<span><b>${l}</b>${x ? `<small>${x}</small>` : ''}</span></button>`).join('')}</div>`;
  const page = [
    () => `${cloudHas() && !cloudOn() && isNewUser() ? '<button class="btn big st-in" data-act="cloudIn">Đã có tài khoản? Đăng nhập</button>' : ''}${meBody()}`,
    () => `${pick('goal', [['cut', 'Giảm mỡ', 'Ăn ít hơn 450 kcal mỗi ngày'], ['keep', 'Giữ cân', 'Ăn vừa đủ'], ['bulk', 'Tăng cơ', 'Ăn thêm 300 kcal mỗi ngày']])}<h4>Đã tập bao lâu</h4>${meSeg('exp', Object.entries(ME_EXP))}`,
    () => `${pick('equip', [['gym', 'Phòng gym', 'Có máy, cáp, tạ đòn, tạ đơn'], ['db', 'Ở nhà, có tạ đơn', 'Tạ đơn và bài tự trọng'], ['home', 'Không có dụng cụ', 'Ở nhà hoặc công viên']])}<h4>Đang đau chỗ nào</h4><div class="chips wrap">${Object.keys(PAIN).map(a => `<button class="chip${painNow().includes(a) ? ' on' : ''}" aria-pressed="${painNow().includes(a)}" data-act="setupPain" data-a="${esc(a)}">${esc(a)}</button>`).join('')}</div>`,
    () => `<h4>Tập được những ngày nào</h4><div class="st-d">${[1, 2, 3, 4, 5, 6, 7].map(x => `<button class="${d.at.includes(x) ? 'on' : ''}" aria-pressed="${d.at.includes(x)}" aria-label="${dowName(x)}" data-act="setupDay" data-v="${x}">${x === 7 ? 'CN' : 'T' + (x + 1)}</button>`).join('')}</div><p class="st-n"><b>${d.at.length}</b> buổi một tuần</p><h4>Mỗi buổi</h4>${meSeg('min', [[30, '30'], [45, '45'], [60, '60'], [90, '90 phút']])}`,
    () => { const w = setupWeek(d), why = setupWhy(d), l = splitsFor(d);
      return `${l.length > 1 ? `<div class="me-o st-s">${l.map(([n, ks, x], i) => `<button class="${d.split === i ? 'on' : ''}" aria-pressed="${d.split === i}" data-act="setupSplit" data-v="${i}"><b>${n}</b><span class="st-f">${ks.map(k => figHtml(figSpec(SUB_KEYS.filter(s => ST_MUS[k].includes(SUBS[s][2]))))).join('')}</span><small>${i ? '' : 'Hợp nhất. '}${x}</small></button>`).join('')}</div>` : ''}
      ${why.length ? `<ul class="st-w">${why.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${w.days.map(x => `<h2 class="lf-h">${x.name}<span>${estMinutes(x.ex)} phút</span></h2>${x.ex.map(e => `<div class="bd-r"><i class="ph-s">${exThumbSm(e.name)}</i><span class="grow">${esc(exTitle(e.name))}<small>${e.m === 'cardio' ? e.reps : `${e.sets} hiệp, ${e.reps} ${isTimed(e.name) ? 'giây' : 'rep'}. ${MUSCLES[e.m]}`}</small></span><button class="bd-x" data-act="setupNo" data-n="${esc(e.name)}" aria-label="Đổi bài: ${esc(exTitle(e.name))}">Không có</button></div>`).join('') || '<p class="rk-tip">Không có bài hợp.</p>'}`).join('')}
      <p class="rk-tip">Chỗ tập thiếu bài nào thì bấm “Không có”, app đổi bài khác.</p>`; },
  ][s]();
  openSheet(`<div class="sheet-h"><h3>${SETUP_T[s]}</h3><button class="link" data-act="closeSheet">Để sau</button></div>
    <div class="sg-s me-st">${SETUP_T.map((_, i) => `<i class="${i < s ? 'ok' : i === s ? 'cur' : ''}"></i>`).join('')}</div>
    ${s < last ? niu(['hi', 'up', 'idle', 'go'][s], 'n-e keep') : ''}${page}
    <div class="two st-b">${s ? '<button class="cta line" data-act="setupStep" data-v="-1">Quay lại</button>' : ''}<button class="cta" data-act="setupStep" data-v="1">${s === last ? 'Dùng lịch này' : 'Tiếp'}</button></div>`);
  $('#sheetPanel').scrollTop = at;
}
function setupStep(v) {
  meRead(); const d = meDraft, s = d.step;
  if (v > 0 && s === 0) { const bad = meCheck(d, true); if (bad) { toast(bad); return; } }
  if (v > 0 && s === 3 && d.at.length < 2) { toast('Chọn ít nhất 2 ngày'); return; }
  if (v > 0 && s === SETUP_T.length - 1) return setupDone();
  d.step = s + v; openSetup();
}
function setupDay(x) {
  const d = meDraft; if (d.at.includes(x)) d.at = d.at.filter(y => y !== x); else if (d.at.length === 6) { toast('Chừa ít nhất một ngày nghỉ'); return; } else d.at = [...d.at, x].sort((a, b) => a - b);
  d.split = 0; openSetup(true);
}
function setupDone() {
  const d = meDraft, n = d.at.length, was = JSON.stringify(S.routines), at0 = S.schedAt, had = S.routines.some(r => r.day), l = weekRoutines(setupWeek(d)); if (!l.length) { toast('Chưa có bài nào hợp'); return; }
  d.act = n <= 3 ? 1.375 : n <= 5 ? 1.55 : 1.725; meApply(d); Object.assign(S.me, { equip: d.equip, min: +d.min, exp: d.exp });
  schedKeep(); S.routines = [...S.routines.filter(r => !r.day), ...l]; S.schedAt = Date.now(); meDraft = null; save(); closeSheet(); tab = 'workout'; render(); window.scrollTo(0, 0);
  toast(`Đã xếp lịch ${l.length} buổi mỗi tuần`, had ? 10000 : 3000, had ? () => { S.routines = JSON.parse(was); if (at0) S.schedAt = at0; else delete S.schedAt; save(); render(); } : undefined);
}
// Asked by itself once, on a phone with nothing in the app yet.
async function setupFirst() {
  if (!isNewUser() || !stateReady || (await snapList().catch(() => [])).some(q => q.n)) return; // copies of older data are still here: getting those back comes first
  if (!isNewUser() || !$('#sheet').hidden || S.active) return; try { if (localStorage.getItem('gymlog.asked')) return; localStorage.setItem('gymlog.asked', '1'); } catch (e) { return; }
  setupStart();
}
const setupActs = {
  setupOpen: setupStart, setupStep: d => setupStep(+d.v), setupDay: d => setupDay(+d.v), setupSplit: d => { meDraft.split = +d.v; openSetup(true); },
  setupPain: d => { S.pain = S.pain || []; const i = S.pain.findIndex(p => p.area === d.a); if (i >= 0) S.pain.splice(i, 1); else S.pain.push({ area: d.a, t: Date.now() }); save(); openSetup(true); },
  setupNo: d => { noExSet(d.n, true); openSetup(true); toast(`Đã đổi ${exTitle(d.n)}`, 6000, () => { noExSet(d.n, false); if (meDraft?.step === 4 && !$('#sheet').hidden) openSetup(true); }); },
};
