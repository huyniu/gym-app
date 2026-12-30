// A week put together from the highest scoring exercises, on the phone, without the AI.
// Each session gets its share of a muscle's weekly sets, the one furthest behind goes first, so a short week still covers the big ones.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const noEx = () => Array.isArray(S.noEx) ? S.noEx : []; // exercises the gym has no machine for
const BD_UP = ['chest', 'lats', 'midBack', 'sideDelt', 'triceps', 'biceps', 'rearDelt'], BD_LOW = ['quads', 'hamstrings', 'glutes', 'calves', 'abs'], BD_ALL = ['chest', 'lats', 'quads', 'hamstrings', 'midBack', 'glutes', 'sideDelt', 'triceps', 'biceps', 'rearDelt', 'calves', 'abs'];
const BD_KIND = { full: ['Toàn thân', BD_ALL], up: ['Thân trên', BD_UP], low: ['Thân dưới', BD_LOW], push: ['Đẩy', ['chest', 'sideDelt', 'triceps']], pull: ['Kéo', ['lats', 'midBack', 'rearDelt', 'biceps']], legs: ['Chân', BD_LOW] };
const BD_SPLIT = { 2: ['full', 'full'], 3: ['full', 'full', 'full'], 4: ['up', 'low', 'up', 'low'], 5: ['up', 'low', 'push', 'pull', 'legs'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] };
let bdSet = null; // { days, min, equip } and from the first questions also { at: weekdays, kinds, exp, soft, bmi }
const BD_JUMP = /Jump|Box|Burpee|Mountain Climber/;

const bdExp = set => set.exp || me().exp;
function bdGoal(m, exp = me().exp) { return SET_TARGET[m][0] * (exp === 'new' ? .7 : 1); }
// points off for what suits this body less: free bars for a beginner, bars and jumps for a body to go easy on, pull-ups and dips for a heavy one
function bdFit(n, { exp, soft, bmi }) {
  const l = EX_LOAD[n], bar = l === 'bb', hang = /Pull-up|Chin-up|Dip$/.test(n);
  return (soft && BD_JUMP.test(n) ? 9 : 0) + (bar ? soft ? 1.6 : exp === 'new' ? .8 : 0 : 0) + (hang ? bmi >= 27 || soft ? 3 : exp === 'new' ? 2 : 0 : 0);
}
function buildWeek(set, skip = noEx()) { // the most sets the time allows, up to one and a half times the low end
  let w; const exp = bdExp(set); for (const f of exp === 'new' ? [1] : [1.5, 1.3, 1.15, 1]) { w = buildAt(set, skip, f); if (!BD_ALL.some(m => w.vol[m] < bdGoal(m, exp) * f - 1)) break; } return w;
}
function buildAt(set, skip, f) {
  const { days, min, equip } = set, exp = bdExp(set), easy = set.soft || set.exp === 'new', goal = m => bdGoal(m, exp), kinds = equip === 'home' ? Array(days).fill('full') : set.kinds || BD_SPLIT[days], eq = AI_EQ[equip][1], vol = Object.fromEntries(Object.keys(SET_TARGET).map(m => [m, 0])), week = new Set(), no = new Set(skip);
  const ok = n => !no.has(n) && !KEEP.has(n) && !isCardio(n) && painHit(n)?.level !== 'p' && (!eq || eq.includes(EX_LOAD[n]) && !NEEDS_GEAR.has(n));
  const pool = Object.fromEntries(BD_ALL.map(m => [m, RANKS[m].l.filter(x => ok(x.n) && getEx(x.n)?.p.includes(m) && bdFit(x.n, set) < 9).map(x => [x, x.score - bdFit(x.n, set)]).sort((a, b) => b[1] - a[1]).map(([x, fit]) => ({ ...x, fit }))]));
  const out = kinds.map((kind, i) => {
    const ms = BD_KIND[kind][1], ex = [], dead = new Set(), subs = n => Object.entries(exSubs(n)).filter(x => x[1] === 1).map(x => x[0]).sort().join(), due = m => { const l = kinds.map(k => BD_KIND[k][1].includes(m)); return goal(m) * f * l.slice(0, i + 1).filter(Boolean).length / l.filter(Boolean).length; };
    for (let guard = 0; guard < 40; guard++) {
      const need = ms.filter(m => !dead.has(m)).map(m => { return [m, due(m) - vol[m]]; }).filter(x => x[1] >= 1).sort((a, b) => b[1] / goal(b[0]) - a[1] / goal(a[0]) || ms.indexOf(a[0]) - ms.indexOf(b[0]))[0]; if (!need) break;
      const [m, n] = need, mine = ex.filter(e => e.m === m), x = mine.length > 1 ? null : pool[m].filter(x => !ex.some(e => e.name === x.n)).map(x => [x, x.fit - (week.has(x.n) ? .8 : 0) - (mine.some(e => subs(e.name) === subs(x.n)) ? 1 : 0)]).sort((a, b) => b[1] - a[1])[0]?.[0]; if (!x) { dead.add(m); continue; } // a second time in the week costs points, and so does one that trains the very same part as the one before it
      const e = getEx(x.n), big = e.p.length + (e.s || []).length > 2 && !['calves', 'abs', 'sideDelt', 'rearDelt', 'biceps', 'triceps'].includes(m), sets = Math.max(2, Math.min(4, Math.round(n)));
      const row = { name: x.n, sets, reps: isTimed(x.n) ? '30–45' : equip === 'home' ? '12–20' : big ? easy ? '8–12' : '6–10' : ['calves', 'abs', 'sideDelt', 'rearDelt'].includes(m) ? '10–15' : '8–12', rest: big ? 120 : 75, m, score: x.score, big };
      if (estMinutes([...ex, row]) > min) { if (sets > 2 && estMinutes([...ex, { ...row, sets: 2 }]) <= min) row.sets = 2; else { dead.add(m); continue; } }
      ex.push(row); week.add(x.n); e.p.forEach(k => { vol[k] = (vol[k] || 0) + row.sets; }); (e.s || []).forEach(k => { vol[k] = (vol[k] || 0) + row.sets / 2; });
    }
    // little equipment, few exercises: fill a thin session up to four, never past the high end of a muscle's week
    while (ex.length < 4) {
      const c = ms.map(m => [m, pool[m].find(x => !ex.some(e => e.name === x.n))]).filter(([m, x]) => x && vol[m] + 2 <= SET_TARGET[m][1]).sort((a, b) => vol[a[0]] / goal(a[0]) - vol[b[0]] / goal(b[0]))[0]; if (!c) break;
      const [m, x] = c, e = getEx(x.n), row = { name: x.n, sets: 2, reps: isTimed(x.n) ? '30–45' : equip === 'home' ? '12–20' : '10–15', rest: 75, m, score: x.score, big: false }; if (estMinutes([...ex, row]) > min) break;
      ex.push(row); e.p.forEach(k => { vol[k] = (vol[k] || 0) + 2; }); (e.s || []).forEach(k => { vol[k] = (vol[k] || 0) + 1; });
    }
    ex.sort((a, b) => b.big - a.big || BD_ALL.indexOf(a.m) - BD_ALL.indexOf(b.m)); ex.splice(0, ex.length, ...ordList(ex).to); // heavy ones first, abs last
    const day = (set.at || AI_DAYS[days])[i], abc = kinds.filter(k => k === kind).length > 1 ? ' ' + 'ABCDEF'[kinds.slice(0, i).filter(k => k === kind).length] : ''; return { day, name: `${dowName(day)} · ${BD_KIND[kind][0]}${abc}`, ex };
  });
  return { days: out, vol, short: BD_ALL.filter(m => vol[m] < goal(m) - 1) };
}
function openBuild(keep, n) {
  const own = [...new Set(schedSeq().map(r => r.day))]; if (n) bdSet = null;
  if (!bdSet) bdSet = { days: S.routines.filter(r => r.day).length >= 2 ? Math.min(6, S.routines.filter(r => r.day).length) : 4, min: [45, 60, 75, 90].reduce((a, b) => Math.abs(b - (me().min || 60)) < Math.abs(a - (me().min || 60)) ? b : a), equip: me().equip || 'gym' };
  if (n) bdSet.days = n; if (bdSet.at?.length !== bdSet.days) { bdSet.at = own.length === bdSet.days ? own : [...AI_DAYS[bdSet.days]]; bdSet.split = 0; }
  const sp = splitsFor(bdSet); bdSet.kinds = (sp[bdSet.split] || sp[0])[1]; const fit = schedFit();
  const w = buildWeek(bdSet), at = keep ? $('#sheetPanel').scrollTop : 0, all = w.days.flatMap(d => d.ex), avg = all.length ? all.reduce((a, e) => a + e.score * e.sets, 0) / all.reduce((a, e) => a + e.sets, 0) : 0, seg = (k, l) => `<div class="seg">${l.map(([v, t]) => `<button class="${bdSet[k] === v ? 'on' : ''}" aria-pressed="${bdSet[k] === v}" data-act="bdPick" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div>`, gone = noEx();
  openSheet(`<div class="sheet-h"><h3>Chọn lịch tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${fit ? `<p class="rk-tip">3 tuần qua bạn tập ${fit.lo === fit.hi ? fit.lo : `${fit.lo} đến ${fit.hi}`} buổi, lịch đang ${schedSeq().length} buổi. Lịch ${fit.n} buổi dễ theo hơn.</p>` : ''}${oldSchedCard()}
    <label>Số buổi một tuần</label>${seg('days', [2, 3, 4, 5, 6].map(n => [n, n]))}<label>Ngày tập</label><div class="st-d">${[1, 2, 3, 4, 5, 6, 7].map(x => `<button class="${bdSet.at.includes(x) ? 'on' : ''}" aria-pressed="${bdSet.at.includes(x)}" aria-label="${dowName(x)}" data-act="bdDay" data-v="${x}">${x === 7 ? 'CN' : 'T' + (x + 1)}</button>`).join('')}</div>
    ${sp.length > 1 ? `<label>Kiểu chia</label><div class="me-o">${sp.map(([n, ks, x], i) => `<button class="${bdSet.split === i ? 'on' : ''}" aria-pressed="${bdSet.split === i}" data-act="bdPick" data-k="split" data-v="${i}"><b>${n}</b><span class="st-f">${ks.map(k => figHtml(figSpec(SUB_KEYS.filter(s => ST_MUS[k].includes(SUBS[s][2]))))).join('')}</span><small>${x}</small></button>`).join('')}</div>` : ''}<label>Phút mỗi buổi</label>${seg('min', [45, 60, 75, 90].map(n => [n, n]))}<label>Dụng cụ</label>${seg('equip', Object.entries(AI_EQ).map(([k, x]) => [k, x[0]]))}
    <div class="wr-top bd-t"><div><b>${scTxt(avg)}</b><small>Điểm trung bình</small></div><div><b>${all.reduce((a, e) => a + e.sets, 0)}</b><small>Hiệp một tuần</small></div><div><b>${BD_ALL.length - w.short.length}<small>/${BD_ALL.length}</small></b><small>Nhóm cơ đủ hiệp</small></div></div>
    ${w.short.length ? `<p class="rk-tip">Còn thiếu hiệp: ${w.short.map(m => MUSCLES[m].toLowerCase()).join(', ')}. ${bdSet.equip === 'home' ? 'Không có dụng cụ thì khó tập đủ mọi cơ.' : 'Thêm buổi hoặc thêm phút thì đủ hơn.'}</p>` : ''}
    ${w.days.map(d => `<h2 class="lf-h">${d.name}<span>${estMinutes(d.ex)} phút</span></h2>${d.ex.map(e => `<div class="bd-r"><i class="ph-s">${exThumbSm(e.name)}</i><button class="grow" data-act="bdEx" data-m="${e.m}" data-n="${esc(e.name)}">${esc(exTitle(e.name))}<small>${e.sets} hiệp, ${e.reps} ${isTimed(e.name) ? 'giây' : 'rep'}. ${MUSCLES[e.m]}</small></button><b>${scTxt(e.score)}</b><button class="bd-x" data-act="bdNo" data-n="${esc(e.name)}" aria-label="Phòng không có: ${esc(exTitle(e.name))}">Không có</button></div>`).join('') || '<p class="rk-tip">Không có bài hợp.</p>'}`).join('')}
    <p class="rk-tip">Phòng thiếu máy nào thì bấm “Không có”, app đổi sang bài điểm cao tiếp theo và nhớ luôn cho lần sau.</p>
    ${gone.length ? foldCard('bdGone', 'Bài phòng không có', gone.length + ' bài', gone.map(n => `<div class="bd-r"><span class="grow">${esc(exTitle(n))}</span><button class="bd-x" data-act="bdYes" data-n="${esc(n)}">Có rồi</button></div>`).join('')) : ''}
    <button class="btn primary big mt" data-act="bdUse" data-v="new">${S.routines.some(r => r.day) ? 'Thay lịch theo thứ đang dùng' : 'Dùng lịch này'}</button>${S.routines.some(r => r.day) ? '<button class="btn big mt" data-act="bdUse" data-v="add">Giữ lịch cũ, thêm vào</button>' : ''}`);
  $('#sheetPanel').scrollTop = at;
}
const weekRoutines = w => w.days.filter(d => d.ex.length).map(d => ({ id: uid(), name: d.name, day: d.day, exercises: d.ex.map(({ name, sets, reps, rest }) => ({ name, sets, reps, ...(rest ? { rest } : {}) })) }));
function bdUse(mode) {
  const was = JSON.stringify(S.routines), at = S.schedAt, l = weekRoutines(buildWeek(bdSet)); if (!l.length) { toast('Chưa có bài nào hợp'); return; }
  if (mode === 'new') schedKeep(); S.routines = [...(mode === 'new' ? S.routines.filter(r => !r.day) : S.routines), ...l]; S.schedAt = Date.now(); save(); closeSheet(); tab = 'workout'; render(); window.scrollTo(0, 0);
  toast(mode === 'new' ? `Đã đổi sang lịch ${l.length} buổi` : `Đã thêm ${l.length} buổi`, 10000, () => { S.routines = JSON.parse(was); if (at) S.schedAt = at; else delete S.schedAt; save(); render(); });
}
function noExSet(n, on) { S.noEx = on ? [...new Set([...noEx(), n])] : noEx().filter(x => x !== n); save(); }

// the plans still holding an exercise the gym has not got, and the best one to put there
function noExFor(n) {
  const m = rankTop(n)?.m, rs = S.routines.filter(r => r.exercises.some(e => e.name === n)); if (!m || m === 'cardio' || !rs.length) return null;
  const used = new Set(rs.flatMap(r => r.exercises.map(e => e.name))), to = RANKS[m].l.find(x => x.n !== n && !used.has(x.n) && !KEEP.has(x.n) && !painHit(x.n) && eqOk(x.n) && (!MUSCLES[m] || getEx(x.n)?.p.includes(m)) && isTimed(x.n) === isTimed(n)); return to ? { rs, to: to.n } : null;
}
const noExHtml = n => (f => f ? `<button class="btn big" data-act="noExFix" data-n="${esc(n)}">Đổi sang ${esc(exTitle(f.to))} trong ${f.rs.length} buổi</button>` : '')(noEx().includes(n) ? noExFor(n) : null);
function noExFix(n) {
  const f = noExFor(n); if (!f) return; const was = JSON.stringify(S.routines);
  f.rs.forEach(r => r.exercises.forEach(e => { if (e.name === n) e.name = f.to; })); save(); closeSheet(); render();
  toast(`Đã đổi sang ${exTitle(f.to)}`, 8000, () => { S.routines = JSON.parse(was); save(); render(); });
}

const buildActs = {
  noExFix: d => noExFix(d.n), noExSwap: d => { const n = S.active.exercises[+d.i].name; noExSet(n, true); openSwap(+d.i); toast(`App sẽ không gợi ý ${exTitle(n)} nữa`, 6000, () => { noExSet(n, false); }); },
  bdOpen: d => openBuild(false, +d.n || 0), bdPick: d => { bdSet[d.k] = d.k === 'equip' ? d.v : +d.v; if (d.k === 'equip') bdSet.split = 0; openBuild(true); },
  bdDay: d => { const x = +d.v, l = bdSet.at; if (l.includes(x) ? l.length < 3 : l.length > 5) { toast(l.length > 5 ? 'Chừa ít nhất một ngày nghỉ' : 'Chọn ít nhất 2 ngày'); return; } bdSet.at = l.includes(x) ? l.filter(y => y !== x) : [...l, x].sort((a, b) => a - b); bdSet.days = bdSet.at.length; bdSet.split = 0; openBuild(true); }, bdEx: d => openRankEx(d.m, d.n), bdUse: d => bdUse(d.v),
  bdNo: d => { noExSet(d.n, true); openBuild(true); toast(`Đã bỏ ${exTitle(d.n)}`, 6000, () => { noExSet(d.n, false); if (!$('#sheet').hidden && $('.bd-t')) openBuild(true); }); }, bdYes: d => { noExSet(d.n, false); openBuild(true); },
  noExTap: d => { const on = !noEx().includes(d.n); noExSet(d.n, on); openExercise(d.n); toast(on ? 'App sẽ không gợi ý bài này nữa' : 'App sẽ gợi ý lại bài này'); },
};
