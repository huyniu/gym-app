// Recovery tab: the body cut into 32 small muscles. Shows which ones still lack sets this week and how recovered each one is.
// Exercises only store the 18 big muscles (data.js); exSubs() splits those by the angle and grip in the exercise name, so the numbers are estimates.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

// small muscle: [short label, full name, big muscle it belongs to, fewest sets a week, best exercise to add]
const SUBS = {
  chestUp: ['Trên', 'Ngực trên', 'chest', 6, 'Incline Dumbbell Press'], chestMid: ['Giữa', 'Ngực giữa', 'chest', 6, 'Bench Press'], chestLow: ['Dưới', 'Ngực dưới', 'chest', 4, 'Cable Crossover'],
  frontDelt: ['Trước', 'Vai trước', 'frontDelt', 4, 'Dumbbell Shoulder Press'], sideDelt: ['Giữa', 'Vai giữa', 'sideDelt', 8, 'Cable Lateral Raise'], rearDelt: ['Sau', 'Vai sau', 'rearDelt', 6, 'Reverse Pec Deck'],
  lats: ['Lưng xô', 'Lưng xô', 'lats', 10, 'Lat Pulldown'], teres: ['Tròn lớn', 'Cơ tròn lớn', 'lats', 4, 'Close-Grip Lat Pulldown'], rhomb: ['Cơ trám', 'Cơ trám', 'midBack', 6, 'Seated Cable Row'],
  trapUp: ['Cầu vai', 'Cầu vai trên', 'traps', 4, 'Shrug'], trapMid: ['Giữa lưng', 'Cầu vai giữa và dưới', 'traps', 4, 'Chest-Supported Dumbbell Row'], lowerBack: ['Lưng dưới', 'Lưng dưới', 'lowerBack', 4, 'Back Extension'],
  bicL: ['Đầu dài', 'Tay trước, đầu dài', 'biceps', 5, 'Incline Dumbbell Curl'], bicS: ['Đầu ngắn', 'Tay trước, đầu ngắn', 'biceps', 5, 'Preacher Curl'], brach: ['Cánh tay', 'Cơ cánh tay', 'biceps', 4, 'Hammer Curl'],
  triL: ['Đầu dài', 'Tay sau, đầu dài', 'triceps', 6, 'Cable Overhead Tricep Extension'], triO: ['Đầu ngoài', 'Tay sau, đầu ngoài', 'triceps', 5, 'Rope Pushdown'], triM: ['Đầu trong', 'Tay sau, đầu trong', 'triceps', 4, 'Reverse-Grip Pushdown'],
  faF: ['Mặt trong', 'Cẳng tay, mặt trong', 'forearms', 4, 'Wrist Curl'], faE: ['Mặt ngoài', 'Cẳng tay, mặt ngoài', 'forearms', 4, 'Reverse Curl'],
  absU: ['Trên', 'Bụng trên', 'abs', 5, 'Cable Crunch'], absL: ['Dưới', 'Bụng dưới', 'abs', 5, 'Lying Leg Raise'], obl: ['Chéo', 'Bụng chéo', 'obliques', 4, 'Cable Woodchopper'],
  qR: ['Thẳng đùi', 'Cơ thẳng đùi', 'quads', 5, 'Leg Extension'], qO: ['Đùi ngoài', 'Đùi trước, phía ngoài', 'quads', 6, 'Leg Press'], qT: ['Giọt nước', 'Đùi trước, cơ giọt nước', 'quads', 6, 'Leg Extension'],
  ham: ['Đùi sau', 'Đùi sau', 'hamstrings', 8, 'Seated Leg Curl'], add: ['Cơ khép', 'Cơ khép đùi', 'adductors', 4, 'Hip Adduction'], gMax: ['Mông lớn', 'Mông lớn', 'glutes', 6, 'Hip Thrust'], gMed: ['Mông bên', 'Mông bên', 'glutes', 4, 'Hip Abduction'],
  gas: ['Bụng chân', 'Bụng chân', 'calves', 6, 'Calf Raise'], sol: ['Cơ dép', 'Cơ dép', 'calves', 4, 'Seated Calf Raise'],
};
const SUB_GROUPS = [['Ngực', ['chestUp', 'chestMid', 'chestLow']], ['Vai', ['frontDelt', 'sideDelt', 'rearDelt']], ['Lưng', ['lats', 'teres', 'rhomb', 'trapUp', 'trapMid', 'lowerBack']], ['Tay trước', ['bicL', 'bicS', 'brach']],
  ['Tay sau', ['triL', 'triO', 'triM']], ['Cẳng tay', ['faF', 'faE']], ['Bụng', ['absU', 'absL', 'obl']], ['Đùi và mông', ['qR', 'qO', 'qT', 'ham', 'add', 'gMax', 'gMed']], ['Bắp chân', ['gas', 'sol']]];
const SUB_KEYS = Object.keys(SUBS);

/* ---------- drawing: viewBox 10 0 180 396, left half mirrored at x = 100 ---------- */
const SUB_OUT = 'M100 6 C91 6 86 13 87 23 C87 31 90 37 93 40 L92 49 C87 57 76 61 65 64 C52 67 43 76 42 92 C41 106 38 118 37 134 C31 144 28 158 28 172 L26 188 C21 196 20 206 23 212 C28 217 34 212 36 203 L38 187 C45 170 51 156 52 140 C56 128 59 116 61 106 C62 126 66 144 70 160 C66 172 63 186 62 204 C60 232 64 258 71 286 C66 302 65 320 70 340 C73 354 75 364 76 374 C70 380 66 386 68 390 C76 393 86 392 89 388 L88 372 C91 356 94 338 93 318 C92 304 91 294 92 284 C96 262 99 240 99 216 L100 212 Z'; // silhouette
const SUB_FRONT = {
  trapUp:'M92 50 C87 58 77 62 67 65 L89 67 C92 62 93 56 92 50Z',
  chestUp:'M98.5 70 C88 67 78 67 70 70 C67 73 65 77 64 81 C76 79 88 80 98.5 84Z',
  chestMid:'M98.5 86 C88 82 76 81 63 83 C61 90 62 96 64 101 C76 103 88 102 98.5 100Z',
  chestLow:'M98.5 102 C88 104 76 105 65 103 C68 112 78 117 88 115 C93 114 97 111 98.5 108Z',
  frontDelt:'M68 68 C60 68 55 72 53 79 C52 87 53 93 55 98 C59 92 62 84 66 77 C67 73 68 71 68 68Z',
  sideDelt:'M58 67.5 C49 71 44 80 43 92 C44 97 46 101 48 104 C50 98 51 88 52 79 C53 74 55 71 58 67.5Z',
  bicL:'M46 104 C42 114 41 123 42 134 C45 136 47 134 48 130 C49 120 49 110 50 101Z',
  bicS:'M52 100 C51 110 50 122 50 133 C54 131 57 120 58 108 C58 103 56 100 53 99Z',
  brach:'M41 120 C38 129 37.5 136 39 142 L44 138 C42 134 41 127 41 120Z',
  faF:'M50 138 C51 148 47 164 40 185 L35 185 C37 168 40 152 45 140Z',
  faE:'M42 142 C35 147 31 157 30.5 167 C30 174 29.5 180 29.5 185 L33 185 C35 168 38 153 42 142Z',
  absU:['M87.5 119 C91 118 95 117 98.5 115 V128 H87Z','M86.5 130 H98.5 V142 H86Z'],
  absL:['M86 144 H98.5 V157 H86Z','M86 159 H98.5 V192 C92 184 87 172 86 159Z'],
  obl:'M65 108 C66 126 69 144 73 160 L70 176 C75 180 80 184 86 188 C84 164 83 140 85.5 119 C78 119 70 116 65 108Z',
  qO:'M72 190 C64 210 63 244 70 274 C72 279 75 280 77 278 C71 250 71 220 77 195Z',
  qR:'M79 196 C74 216 74 246 79 276 C83 279 86 277 87 272 C90 246 89 220 85 202Z',
  qT:'M90 246 C89 258 87 268 86 279 C89 286 94 284 94 276 C95 265 93 254 90 246Z',
  add:'M88 203 C92 216 92 232 92 244 C95.5 236 98 224 98.5 212Z',
  gas:'M89 300 C93 312 92 328 87 342 C85 330 86 312 89 300Z',
  sol:'M86 344 C88 342 90 338 91 334 C90 346 88 358 86 366 C84 360 84 350 86 344Z',
};
const SUB_BACK = {
  trapUp:'M99 42 V78 C92 72 80 68 66 66 C78 62 88 57 92 48Z',
  trapMid:'M99 80 V128 C94 112 86 92 78 76 C86 76 93 78 99 80Z',
  sideDelt:SUB_FRONT.sideDelt,
  rearDelt:'M66 68 C58 68 53 72 52 80 C51 88 52 93 54 97 C61 92 68 86 75 80 C73 75 70 71 66 68Z',
  rhomb:'M79 83 C76 87 73 91 72 95 C78 101 86 107 92.5 113 C89 102 85 92 79 83Z',
  teres:'M62 92 C60 97 60 101 61 104 C66 107 70 106 74 103 C71 98 68 94 62 92Z',
  lats:'M61 107 C62 126 68 146 78 160 C84 162 92 158 98.5 150 V133 C92 119 84 109 75 105 C70 109 65 110 61 107Z',
  lowerBack:'M98.5 154 C92 162 86 164 80 163 C78 170 78 174 81 177 C88 181 93 185 95 190 L98.5 191Z',
  triL:'M58 101 C56 100 54 102 52 104 C51 116 50 126 51 133 C55 127 58 114 59 104Z',
  triO:'M49.5 104 C44 108 42 118 42 128 C44 128 47 126 48 122 C50 116 50 110 49.5 104Z',
  triM:'M42 130 C41 134 42 139 44 141 C48 140 50 137 49.5 133 C49 130 49 127 48 125 C47 128 45 130 42 130Z',
  faE:'M50 140 C50 150 46 166 40 185 L36 185 C37 168 39 154 43 143Z',
  faF:'M41 142 C35 148 31 157 30.5 167 C30 174 29.5 180 29.5 185 L34 185 C35 168 37 153 41 142Z',
  gMed:'M79 174 C72 178 68 186 66 196 C74 189 84 187 94 191 C92 186 87 179 79 174Z',
  gMax:'M98.5 194 C88 189 74 192 66 199 C63 214 70 226 82 228 C90 229 96 224 98.5 216Z',
  ham:['M69 230 C66 250 70 270 76 286 L81 284 C81 266 80 248 80 231Z','M83 231 C83 248 84 266 84 284 L90 285 C94 266 96 246 96.5 226 C93 230 88 232 83 231Z'],
  gas:['M74 296 C68 306 67 322 71 334 C75 338 78 337 80 334 C81 320 80 306 78 296Z','M83 296 C82 308 82 322 83 335 C87 338 90 334 91 328 C93 314 91 302 88 295Z'],
  sol:'M71 338 C73 352 77 362 80 368 L86 368 C89 358 90 346 89 338 C84 342 77 342 71 338Z',
};

/* ---------- exercise -> small muscles ---------- */
// k: 1 = the exercise trains the big muscle directly, .5 = it only helps
// Where a study measured the small muscles apart, its numbers decide (see STUDY in rank.js); the rest follows angle and grip.
function subSplit(n, m, k) {
  const has = re => re.test(n), half = k / 2;
  switch (m) {
    case 'chest': return k < 1 ? { chestMid: k } : has(/Decline Push|Incline(?! Push)|Low Cable|ngực trên/i) ? { chestUp: 1, chestMid: .5 } : has(/Decline|Dip|Crossover|Incline Push|ngực dưới/i) ? { chestLow: 1, chestMid: .5 }
      : has(/Fly|Pec Deck/i) ? { chestMid: 1 } : { chestMid: 1, chestLow: .5, chestUp: .5 }; // a flat press works the upper part too, less than an incline (Chaves 2020)
    case 'triceps': return k < 1 ? { triO: k, triM: k } : has(/Overhead/i) ? { triL: 1, triO: 1, triM: 1 } : has(/Skull|Lying/i) ? { triL: 1, triM: 1, triO: .5 } : { triO: 1, triM: 1, triL: has(/Kickback/i) ? .5 : .7 }; // overhead grew every head more, a pushdown gave the long head 0.7 of it (Maeo 2023); lying: Brandão 2020
    case 'biceps': return k < 1 ? { bicL: k, bicS: k, brach: k } : has(/Hammer|Zottman|Reverse/i) ? { brach: 1, bicL: .5 } : has(/Incline|Drag/i) ? { bicL: 1, bicS: .5, brach: .5 }
      : has(/Preacher/i) ? { bicS: 1, brach: 1, bicL: .5 } : has(/Spider|Concentration|Overhead/i) ? { bicS: 1, bicL: .5, brach: .5 } : { bicL: 1, bicS: 1, brach: .5 };
    case 'forearms': return has(/Reverse|Hammer|Zottman/i) ? { faE: k } : { faF: k };
    case 'traps': return has(/Row|Face|Rear|Pec|Scap|Pull-up/i) && !has(/Upright/i) ? { trapMid: k } : { trapUp: k };
    case 'midBack': return { rhomb: k, trapMid: k };
    case 'lats': return { lats: k, teres: has(/Pulldown|Pull-up|Chin/i) ? k : half };
    case 'abs': return has(/Raise|Reverse|Flutter|Tuck|Climber/i) ? { absL: k, absU: half } : has(/Crunch|Sit-up/i) ? { absU: k, absL: half } : { absU: k, absL: k };
    case 'obliques': return { obl: k };
    case 'glutes': return has(/Abduction|Monster/i) ? { gMed: k, gMax: half } : has(/Lunge|Split|Step|Single|Kickback/i) ? { gMax: k, gMed: half } : { gMax: k };
    case 'quads': return has(/Extension/i) ? { qR: k, qO: k, qT: k } : { qO: k, qT: k, ...(k < 1 ? {} : { qR: .25 }) }; // presses and squats hardly grow the rectus femoris (Kinoshita 2026, Kubo 2019, Kassiano 2026)
    case 'adductors': return { add: k };
    case 'hamstrings': return { ham: k };
    case 'calves': return has(/Seated/i) ? { sol: k } : { gas: k, sol: k }; // bent knee: the gastrocnemius did not grow, the soleus grew the same both ways (Kinoshita 2023)
    default: return SUBS[m] ? { [m]: k } : {}; // the three delts and the lower back are not split further
  }
}
function exSubs(name) {
  const x = getEx(name), out = {};
  for (const [ms, k] of [[x?.p || [], 1], [x?.s || [], .5]]) for (const m of ms) for (const [q, v] of Object.entries(subSplit(name, m, k))) out[q] = Math.max(out[q] || 0, v);
  return out;
}
const subZero = () => Object.fromEntries(SUB_KEYS.map(k => [k, 0]));
function weekSubs(ws, skip) { // skip: a workout to leave out
  const out = Object.fromEntries(SUB_KEYS.map(k => [k, { n: 0, from: {} }]));
  for (const w of S.workouts) if (w !== skip && w.startedAt >= ws && w.startedAt < ws + 7 * 864e5) for (const e of w.exercises) {
    const n = isCardio(e.name) ? 0 : workSets(e.sets).length; if (!n) continue;
    for (const [k, v] of Object.entries(exSubs(e.name))) { out[k].n += n * v; out[k].from[e.name] = (out[k].from[e.name] || 0) + n * v; }
  }
  return out;
}
// sets still to come this week: the workout on screen plus the sessions left in the schedule
function subsAhead() {
  const out = subZero(), add = (name, n) => { for (const [k, v] of Object.entries(exSubs(name))) out[k] += n * v; };
  S.active?.exercises.forEach(e => add(e.name, e.sets.filter(s => s.type !== 'w').length));
  Object.values(schedState()?.plan || {}).filter(r => r.id !== S.active?.routineId).forEach(r => r.exercises.forEach(e => add(e.name, +e.sets || 0)));
  return out;
}
const subRecovery = (now, list) => recoveryOf(SUB_KEYS, exSubs, k => RECOVERY_H[SUBS[k][2]], now, list);
// Looking ahead, when nothing is trained until then. recIn: steps of 8 hours from now, 0 = now
// recSim: a session of the plan that was tapped, { t: when it starts, n: name }; the sessions planned before it count as done
let recIn = 0, recSim = null;
const recTime = (i = recIn) => recSim && i === recIn ? recSim.t : i ? Date.now() + i * 8 * 36e5 : undefined;
const recNear = () => S.workouts.filter(w => w.startedAt > Date.now() - 14 * 864e5); // older ones no longer tire anything
const recWhen = t => { const d = new Date(t), n = Math.round((new Date(t).setHours(12, 0, 0, 0) - new Date().setHours(12, 0, 0, 0)) / 864e5); return `${d.getHours()}h ${n === 0 ? 'hôm nay' : n === 1 ? 'mai' : ['Chủ nhật', 'thứ 2', 'thứ 3', 'thứ 4', 'thứ 5', 'thứ 6', 'thứ 7'][d.getDay()]}`; };
const subMain = r => [...new Set(r.exercises.flatMap(e => isCardio(e.name) ? [] : Object.entries(exSubs(e.name)).filter(([, v]) => v === 1).map(([k]) => k)))];
const gymHour = () => (hs => hs.length ? hs[hs.length >> 1] : 18)(S.workouts.slice(0, 15).map(w => { const d = new Date(w.startedAt); return d.getHours() + d.getMinutes() / 60; }).sort((a, b) => a - b));
// The next sessions of the plan at the hour this person usually trains, as workouts that are still to come
function planAhead(max = 5) {
  const st = schedState(); if (!st) return []; const now = Date.now(), h = gymHour();
  const at = (ws, d) => { const x = new Date(ws); x.setDate(x.getDate() + d - 1); x.setHours(Math.floor(h), Math.round(h % 1 * 60), 0, 0); return +x; }, ws = weekStart(), nx = weekStart(ws + 7.5 * 864e5);
  return [...Object.entries(st.plan).filter(([, r]) => r.id !== S.active?.routineId).map(([d, r]) => [Math.max(now, at(ws, +d)), r]), ...schedSeq().map(r => [at(nx, r.day), r]).filter(([t]) => !offDay(dayKey(t)))].sort((a, b) => a[0] - b[0]).slice(0, max)
    .map(([t, r]) => ({ startedAt: t, endedAt: t + 36e5, r, exercises: r.exercises.map(e => ({ name: e.name, sets: Array.from({ length: +e.sets || 0 }, () => ({ w: '1', r: '8', done: true })) })) }));
}
// how the body stands at the moment that is looked at
function recLook(of = subRecovery) { const t = recTime(); return of(t, recSim ? [...S.workouts, ...planAhead(9).filter(w => w.endedAt <= t)] : undefined); }
// Would the same sessions on the same days clash less in another order? The week is taken as repeating itself, 24 hours from one day to the next.
// Sessions of this week that are done or skipped keep their day. Returns null when nothing is clearly better
function weekFix() {
  const st = schedState(), seq = st?.seq || [], n = seq.length; if (S.active || weekPlan() || st.jumped || n < 3 || n > 7 || new Set(seq.map(r => r.day)).size < n) return null;
  const held = st.due ? seq.indexOf(st.due) : n, fix = held === n ? 0 : held, days = seq.map(r => r.day), hours = k => RECOVERY_H[SUBS[k][2]];
  const load = seq.map(r => { const o = {}; for (const e of r.exercises) if (!isCardio(e.name)) for (const [k, v] of Object.entries(exSubs(e.name))) o[k] = (o[k] || 0) + (+e.sets || 0) * v; return o; }), main = seq.map(subMain);
  const pct = (at, i) => main[i].map(k => { let f = 0; for (let j = 0; j < n; j++) { const l = load[j][k]; if (l) f += Math.max(0, Math.min(1, l / 6) - (((at[i] - at[j] + 6) % 7 + 1) * 24 - 1) / hours(k)); } return [k, Math.round((1 - Math.min(1, f)) * 100)]; });
  const cost = at => { let c = 0; for (let i = 0; i < n; i++) for (const [, p] of pct(at, i)) c += Math.max(0, 85 - p); return c; }, was = cost(days); if (was < 40) return null;
  const found = [], at = days.slice(), go = i => { if (i === n) { const c = cost(at) + 6 * at.filter((d, j) => d !== days[j]).length; if (cost(at) <= was * .75) found.push([c, at.slice()]); return; } for (let j = i; j < n; j++) { [at[i], at[j]] = [at[j], at[i]]; go(i + 1); [at[i], at[j]] = [at[j], at[i]]; } }; go(fix);
  const sum = a => { const l = seq.map((r, i) => pct(a, i).sort((x, y) => x[1] - y[1])[0]).filter(Boolean); return { bad: l.filter(x => x[1] < 85).length, low: Math.min(...l.map(x => x[1])) }; };
  // the sessions right ahead, with the tiredness of today, must not get worse either
  const near = recNear(), soon = ds => { seq.forEach((r, i) => { r.day = ds[i]; }); const l = planAhead(n), o = { bad: 0, low: 100 }; seq.forEach((r, i) => { r.day = days[i]; });
    l.forEach((w, i) => { const x = subRecovery(w.startedAt, [...near, ...l.slice(0, i)]), m = Math.min(100, ...subMain(w.r).map(k => x[k].pct)); if (m < 85) o.bad++; o.low = Math.min(o.low, m); }); return o; };
  const a = sum(days), now = soon(days), worse = (x, y) => x.bad > y.bad || x.low < y.low;
  for (const [, best] of found.sort((x, y) => x[0] - y[0]).slice(0, 12)) { const b = sum(best); if (!worse(b, a) && !worse(soon(best), now)) return { seq, days, best, a, b }; }
  return null;
}
function weekFixOpen() {
  const f = weekFix(); if (!f) return; const by = at => [...f.days].sort((a, b) => a - b).map(d => plainName(f.seq[at.indexOf(d)].name)), x = by(f.days), y = by(f.best), ds = [...f.days].sort((a, b) => a - b);
  openSheet(`<div class="sheet-h"><h3>Đổi ngày tập</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="wf">${ds.map((d, i) => `<div class="${x[i] === y[i] ? '' : 'on'}"><i>${d === 7 ? 'CN' : 'T' + (d + 1)}</i><span>${esc(x[i])}</span>${x[i] === y[i] ? '' : `${ic('chev')}<b>${esc(y[i])}</b>`}</div>`).join('')}</div>
    <div class="kv">${f.a.bad > f.b.bad ? `<div><span>Buổi gặp cơ chưa hồi</span><b>${f.a.bad} → ${f.b.bad}</b></div>` : ''}${f.b.low > f.a.low ? `<div><span>Cơ hồi ít nhất</span><b>${f.a.low}% → ${f.b.low}%</b></div>` : ''}</div>
    <button class="btn primary big mt" data-act="weekFixDo">Đổi lịch</button>`);
}
function weekFixDo() {
  const f = weekFix(); if (!f) { closeSheet(); return; } const was = f.seq.map(r => [r.id, r.day, r.name]), at0 = S.schedAt;
  f.seq.forEach((r, i) => { if (r.day === f.best[i]) return; r.day = f.best[i]; r.name = r.name.replace(/^(Thứ [2-7]|Chủ nhật)(?=\s*·)/, dowName(r.day)); });
  S.schedAt = Date.now(); recSim = null; recIn = 0; save(); closeSheet(); render();
  toast('Đã đổi lịch', 10000, () => { for (const [id, d, n] of was) { const r = S.routines.find(q => q.id === id); if (r) { r.day = d; r.name = n; } } if (at0) S.schedAt = at0; else delete S.schedAt; save(); render(); });
}
function planRows() { // which of the next sessions would meet muscles that have not recovered
  const l = planAhead(), near = recNear(); if (!l.length) return '';
  const rows = l.map((w, i) => { const x = subRecovery(w.startedAt, [...near, ...l.slice(0, i)]), low = subMain(w.r).filter(k => x[k].pct < 85).sort((a, b) => x[a].pct - x[b].pct), lv = low.length ? subRecLv(x[low[0]].pct) : 2, on = recSim?.n === w.r.name && Math.abs(recSim.t - w.startedAt) < 36e5;
    return `<button class="rc-pl${on ? ' on' : ''}" data-act="recSim" data-t="${w.startedAt}" data-n="${esc(w.r.name)}"><i>${['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(w.startedAt).getDay()]}</i>${figHtml(figOf(w.r.exercises))}<span><b>${esc(plainName(w.r.name))}</b>${low.length ? `<small>${low.slice(0, 2).map(k => `${x[k].pct}% ${SUBS[k][1].toLowerCase()}`).join(' · ')}${low.length > 2 ? ` · +${low.length - 2}` : ''}</small>` : ''}</span><em style="color:${REC_COL[lv]}">${['Chưa hồi', 'Gần hồi', 'Sẵn sàng'][lv]}</em></button>`; });
  const f = weekFix(); return `<div class="rc-th"><h2 class="rc-t">Các buổi tới</h2></div>${rows.join('')}${f ? `<button class="rk-b" data-act="weekFixOpen"><span class="grow">Đổi ngày cho đỡ đụng cơ<small>${f.a.bad > f.b.bad ? `${f.a.bad} buổi gặp cơ chưa hồi, đổi còn ${f.b.bad}` : f.b.low > f.a.low ? `Cơ hồi ít nhất: ${f.a.low}% lên ${f.b.low}%` : 'Các cơ có thêm giờ nghỉ'}</small></span>${ic('chev')}</button>` : ''}`;
}
// the next session of the plan: hours until its main muscles have recovered
function recNext() {
  const r = schedState()?.due; if (!r) return null; const ks = subMain(r); if (!ks.length) return null;
  const list = recNear(), ok = h => { const x = subRecovery(Date.now() + h * 36e5, list); return ks.every(k => x[k].pct >= 85); };
  let a = -1, b = 128; if (ok(0)) return { r, h: 0 }; while (b - a > 1) { const m = (a + b) >> 1; ok(m) ? b = m : a = m; } return { r, h: b };
}
// exercises that train this muscle directly, best one first, without those that load a sore spot
// the exercise chosen for this small muscle, then the others by their score for the muscle it belongs to
const subScore = (n, k) => (rankIn(n, k) || rankIn(n, SUBS[k][2]))?.score || 0;
const subExs = k => [...new Set([SUBS[k][4], ...DEFAULT_EX.filter(n => exSubs(n)[k] === 1).map(n => [n, subScore(n, k)]).sort((a, b) => b[1] - a[1]).map(x => x[0])])].filter(n => painHit(n)?.level !== 'p' && !noEx().includes(n));

/* ---------- screen ---------- */
let recMode = 'tier', recSide = 'front', recSel = null, recAll = false;
const subNum = n => fmtNum(Math.round(n * 10) / 10);
// One rule for both views: red = bad, yellow = halfway, blue = good
const REC_COL = ['#ff4d4f', '#ffc53d', '#3d82ff'];
const subSetLv = (n, min) => n >= min ? 2 : n > 0 ? 1 : 0, subRecLv = p => p >= 85 ? 2 : p >= 50 ? 1 : 0;
const subSetCol = (n, min) => REC_COL[subSetLv(n, min)], subRecCol = p => REC_COL[subRecLv(p)];
const subMir = d => `<path d="${d}"/><path d="${d}" transform="matrix(-1 0 0 1 200 0)"/>`;
function subBody(col, sel) {
  return `<svg viewBox="10 0 180 396" class="rc-svg"><g fill="#16191e">${subMir(SUB_OUT)}</g><g stroke="#08090b" stroke-width=".9" stroke-linejoin="round">${Object.entries(recSide === 'front' ? SUB_FRONT : SUB_BACK)
    .map(([k, d]) => `<g class="rc-m${k === sel ? ' on' : ''}" fill="${col(k)}" data-act="subPick" data-k="${k}" role="button" aria-label="${SUBS[k][1]}">${[d].flat().map(subMir).join('')}</g>`).join('')}</g></svg>`;
}
// both sides of the body; level(k) -> 1 trained, .5 helping, 0 not used
const exFig = (level, act = '') => `<div class="ex-body"${act}>${[[SUB_FRONT, 'Mặt trước'], [SUB_BACK, 'Mặt sau']].map(([map, label]) => `<svg viewBox="10 0 180 396" role="img" aria-label="${label}"><g fill="#16191e">${subMir(SUB_OUT)}</g><g stroke="#101216" stroke-width=".9" stroke-linejoin="round">${Object.entries(map)
  .map(([k, d]) => { const v = level(k); return `<g data-k="${k}" fill="${v === 1 ? '#3d82ff' : v ? '#234a8f' : '#2a2f38'}">${[d].flat().map(subMir).join('')}</g>`; }).join('')}</g></svg>`).join('')}</div>`;
const exRows = (main, help) => `<div class="kv ex-ms">${[['#3d82ff', 'Cơ chính', main], ['#234a8f', 'Cơ phụ', help]].filter(r => r[2]).map(([col, l, v]) => `<div><span><i style="background:${col}"></i>${l}</span><b>${v}</b></div>`).join('')}</div>`;
const musNames = l => capFirst(l.join(', ').toLowerCase());
// exercise sheet. The picture shows the helping small muscles, so only their groups are named
function exMuscles(name) {
  const on = exSubs(name);
  return exFig(k => on[k]) + exRows(musNames(SUB_KEYS.filter(k => on[k] === 1).map(k => SUBS[k][1].replace(',', ''))), musNames((getEx(name).s || []).map(m => MUSCLES[m])));
}
// small muscle under the finger, or the closest one within 16 px: some are only a few pixels wide
function subAt(x, y) {
  for (const r of [0, 5, 10, 16]) for (let a = 0; a < (r ? 8 : 1); a++) {
    const g = document.elementFromPoint(x + r * Math.cos(a * Math.PI / 4), y + r * Math.sin(a * Math.PI / 4))?.closest('.ex-body [data-k]'); if (g) return g.dataset.k;
  }
  return null;
}
const recHeader = () => dialHead('Cơ thể');
const recSeg = (act, v, opts) => `<div class="seg">${opts.map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-act="${act}" data-v="${k}">${l}</button>`).join('')}</div>`;
// the colour key doubles as the count of muscles in each state
const recLegend = (names, lv) => (n => `<div class="rc-lg"><div class="rc-lb" aria-hidden="true">${n.map((v, i) => v ? `<i style="flex:${v};background:${REC_COL[i]}"></i>` : '').join('')}${n.some(Boolean) ? '' : '<i style="flex:1;background:var(--off)"></i>'}</div>${names.map((l, i) => `<span><i style="background:${REC_COL[i]}"></i>${l} <b>${n[i]}</b></span>`).join('')}</div>`)(names.map((_, i) => SUB_KEYS.filter(k => lv(k) === i).length));
function recNeedRow(k, gap, col) {
  const n = subExs(k)[0];
  return `<div class="rc-r"><button class="grow" data-act="subPick" data-k="${k}" data-up="1">${SUBS[k][1]}<small>${n ? esc(exTitle(n)) : 'Đang đau'}</small></button><span style="color:${col}">${subNum(gap)} hiệp</span>
    ${n ? `<button class="rc-add ico" data-act="subAdd" data-k="${k}" data-name="${esc(n)}" aria-label="Thêm ${esc(exTitle(n))}">${ic('plus')}</button>` : ''}</div>`;
}
function recGroups(cell) { // cell(muscle) -> [percent, colour, text]
  return foldCard('subs', 'Cả 32 cơ', '', SUB_GROUPS.map(([g, ks]) => `<div class="rc-g"><b>${g}</b><div>${ks.map(k => { const [p, c, t] = cell(k);
    return `<button data-act="subPick" data-k="${k}" data-up="1"><i><u style="width:${p}%;background:${c}"></u></i><span>${SUBS[k][0]}</span><em>${t}</em></button>`; }).join('')}</div></div>`).join(''), 'bare');
}
function recFrame(title, tipKey, fig, legend, sel, info, num, strip = '') {
  return `<section class="rc"><h1>${title} ${tip(tipKey)}</h1>
    <div class="rc-bar">${recSeg('recMode', recMode, [['tier', 'Hạng'], ['set', 'Thiếu đủ'], ['rec', 'Phục hồi'], ['up', 'Tiến bộ']])}</div>
    <div class="rc-fig${strip ? ' s' : ''}">${fig}<button class="rc-3d" data-act="open3D" aria-label="Xem cơ thể 3D">${ic('cube')}3D</button><button class="rc-3d turn" data-act="recSide" data-v="${recSide === 'front' ? 'back' : 'front'}">${ic('refresh')}${recSide === 'front' ? 'Mặt sau' : 'Mặt trước'}</button></div>${legend}${strip}
    <button class="rc-tip" data-act="subOpen" data-k="${sel}"><span class="grow"><b>${SUBS[sel][1]}</b>${info ? `<small>${info}</small>` : ''}</span><span class="rc-n">${num}</span>${ic('chev')}</button></section>`;
}
// Is a muscle getting stronger? The lifts of the last 8 weeks that have it as main muscle, each as often as it was trained: { r: change, lv: 0 falls, 1 stands still, 2 rises, l: lifts }
function subTrends() {
  const out = {}; for (const x of liftTrends()) { if (!TREND[x.k]) continue; for (const [k, v] of Object.entries(exSubs(x.n) || {})) if (v === 1 && SUBS[k]) (out[k] ||= []).push(x); }
  for (const k in out) { const l = out[k], n = l.reduce((a, x) => a + x.p.length, 0), r = l.reduce((a, x) => a + x.r * x.p.length, 0) / n; out[k] = { r, lv: r >= .005 ? 2 : r < -.03 ? 0 : 1, l }; }
  return out;
}
const subTrendTxt = r => Math.abs(r) < .005 ? '0' : fmtSigned(Math.abs(r) < .0995 ? Math.round(r * 1000) / 10 : Math.round(r * 100));
function viewRecUp() {
  const t = subTrends(), of = i => SUB_KEYS.filter(k => t[k]?.lv === i).sort((a, b) => t[a].r - t[b].r), [dn, flat, up] = [of(0), of(1), of(2)], sel = recSel || recFirst(dn, flat, [...up].reverse()), x = t[sel], col = k => t[k] ? REC_COL[t[k].lv] : REC_GREY;
  const seen = new Set(), lifts = (recSel ? x?.l || [] : [...dn, ...flat].flatMap(k => t[k].l).filter(q => q.k !== 'up')).filter(q => !seen.has(q.n) && seen.add(q.n)).sort((a, b) => a.r - b.r).slice(0, 5);
  return `${recFrame(!Object.keys(t).length ? 'Chưa đủ buổi để so' : dn.length ? `<em>${dn.length} cơ</em> đang tụt` : up.length ? `<em>${up.length} cơ</em> đang mạnh lên` : 'Đang đứng yên', 'up',
      recBody(col, sel), recLegend(['Đang tụt', 'Đứng yên', 'Mạnh lên'], k => t[k]?.lv), sel, x ? esc(x.l.slice(0, 2).map(q => exTitle(q.n)).join(', ')) : 'Chưa đủ 4 buổi trong 8 tuần', x ? `<b style="color:${col(sel)}">${subTrendTxt(x.r)}</b><small>%</small>` : '')}
    ${lifts.length ? `<div class="rc-th"><h2 class="rc-t">${recSel ? 'Bài của cơ này' : 'Cần để ý'}</h2></div>${lifts.map(q => trendRow(q)).join('')}` : ''}
    ${recGroups(k => t[k] ? [Math.max(4, Math.min(100, 50 + t[k].r * 400)), col(k), subTrendTxt(t[k].r) + '%'] : [0, REC_GREY, '–'])}`;
}
const viewRecovery = () => (recMode === 'tier' ? viewRecTier() : recMode === 'set' ? viewRecSets() : recMode === 'up' ? viewRecUp() : viewRecReady()) + grp(painCard());
function viewRecSets() {
  const ws = setsWeek ?? weekStart(), isNow = ws === weekStart(), cur = weekSubs(ws), min = k => SUBS[k][3], ahead = isNow ? subsAhead() : subZero();
  const share = k => (cur[k].n + ahead[k]) / min(k), gap = k => min(k) - cur[k].n - ahead[k];
  const short = SUB_KEYS.filter(k => cur[k].n < min(k)), need = short.filter(k => gap(k) > 0).sort((a, b) => share(a) - share(b)); // need: still short once the whole week is done
  const sel = recSel || recFirst(need, short), from = Object.keys(cur[sel].from), big = weekSets(ws), over = Object.keys(SET_TARGET).filter(m => big[m].n > SET_TARGET[m][1]);
  const name = isNow ? 'Tuần này' : 'Tuần ' + twDay(ws);
  return `${recFrame(short.length === 32 && SUB_KEYS.every(k => !cur[k].n) ? name + ' chưa tập' : isNow && short.length && !need.length ? 'Tuần này đang đúng lịch' : short.length ? `${name} ${isNow ? Object.keys(schedState()?.plan || {}).length ? 'sẽ ' : 'còn ' : ''}thiếu <em>${(isNow ? need : short).length} cơ</em>` : name + ' đủ cả 32 cơ', 'sets',
      recBody(k => subSetCol(cur[k].n, min(k)), sel), recLegend(['Chưa tập', 'Còn thiếu', 'Đủ'], k => subSetLv(cur[k].n, min(k))), sel,
      esc(from.slice(0, 2).map(exTitle).join(', ')), `<b style="color:${subSetCol(cur[sel].n, min(sel))}">${subNum(cur[sel].n)}</b><small> / ${min(sel)} hiệp</small>`, weekStrip(ws))}
    ${isNow && need.length ? `<div class="rc-th"><h2 class="rc-t">Còn thiếu</h2>${schedSeq().length ? '<button class="link" data-act="planOpen">Soát lịch</button>' : ''}</div>${(recAll ? need : need.slice(0, 3)).map(k => recNeedRow(k, gap(k), subSetCol(cur[k].n, min(k)))).join('')}
      ${need.length > 3 ? `<button class="btn ghost big mt" data-act="recMore">${recAll ? 'Thu gọn' : `Xem cả ${need.length}`}</button>` : ''}` : ''}
    ${over.length ? `<div class="kv"><div><span>Tập quá nhiều</span><b>${over.slice(0, 3).map(m => `${MUSCLES[m]} ${subNum(big[m].n)}/${SET_TARGET[m][1]}`).join(', ')}</b></div></div>` : ''}
    ${recGroups(k => [Math.min(100, cur[k].n / min(k) * 100), subSetCol(cur[k].n, min(k)), `${subNum(cur[k].n)}/${min(k)}`])}`;
}
// what to show before a muscle is tapped: the first listed one that is visible on this side of the body
const recFirst = (...lists) => { const side = recSide === 'front' ? SUB_FRONT : SUB_BACK; return lists.flat().find(k => k in side) || Object.keys(side)[1]; };
const REC_SPLIT = [['ngực, vai', ['chest', 'frontDelt', 'triceps']], ['lưng', ['lats', 'midBack', 'biceps']], ['chân', ['quads', 'hamstrings', 'glutes']], ['bụng', ['abs', 'obliques']]];
function viewRecReady() {
  const rec = recLook(), big = recLook(recovery), sl = recIn || recSim ? null : lastNight(), nx = recNext(), tired = SUB_KEYS.filter(k => rec[k].pct < 50).sort((a, b) => rec[a].pct - rec[b].pct);
  const sel = recSel || recFirst(tired), r = rec[sel], go = REC_SPLIT.filter(([, ms]) => ms.every(m => big[m].pct >= 85)).map(([n]) => n);
  return `${recFrame(tired.length ? `<em>${tired.length} cơ</em> cần nghỉ` : 'Sẵn sàng tập', 'rec',
      recBody(k => subRecCol(rec[k].pct), sel), recLegend(['Cần nghỉ', 'Đang hồi', 'Sẵn sàng'], k => subRecLv(rec[k].pct)), sel,
      r.hoursLeft ? `Còn ${r.hoursLeft} giờ` : '', `<b style="color:${subRecCol(r.pct)}">${r.pct}</b><small>%</small>`, aheadStrip())}
    <div class="kv rc-kv">${nx ? `<div><span>Buổi ${esc(plainName(nx.r.name))}</span><b>${nx.h ? `Hồi đủ lúc ${recWhen(Date.now() + nx.h * 36e5)}` : 'Sẵn sàng'}</b></div>` : ''}<div><span>${recIn || recSim ? 'Lúc đó nên tập' : 'Nên tập'}</span><b>${go.length ? capFirst(go.slice(0, 2).join(', ')) : 'Nghỉ hoặc tập nhẹ'}</b></div>
      ${sl ? `<div><span>Ngủ đêm qua</span><b>${fmtNum(Math.round(sleepMin(sl) / 6) / 10)} giờ</b></div>` : ''}</div>
    <div class="rc-pls">${planRows()}</div>
    <div class="two"><button class="cta" data-act="stretch">Giãn cơ</button><button class="cta line" data-act="coachChat">Hỏi HLV AI</button></div>
    ${recGroups(k => [rec[k].pct, subRecCol(rec[k].pct), rec[k].pct + '%'])}`;
}
function pickSub(k, up) {
  recSel = k; if (!(k in (recSide === 'front' ? SUB_FRONT : SUB_BACK))) recSide = recSide === 'front' ? 'back' : 'front';
  render(); if (up) window.scrollTo({ top: 0, behavior: 'smooth' });
}
// a finger that lands between the thin arm muscles still picks the closest one
document.addEventListener('click', e => {
  if (!e.target.closest?.('.rc-svg') || e.target.closest('.rc-m')) return;
  for (const d of [6, 12, 18, 24]) for (let a = 0; a < 8; a++) {
    const g = document.elementFromPoint(e.clientX + Math.cos(a * Math.PI / 4) * d, e.clientY + Math.sin(a * Math.PI / 4) * d)?.closest('.rc-m');
    if (g) return pickSub(g.dataset.k);
  }
});
function openSub(k) {
  const [, full, big, min] = SUBS[k], ws = setsWeek ?? weekStart(), x = weekSubs(ws)[k], prev = weekSubs(ws - 7 * 864e5)[k].n, r = subRecovery()[k], list = Object.entries(x.from).sort((a, b) => b[1] - a[1]);
  openSheet(`<div class="sheet-h"><h3>${full}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="sb-t">${figHtml(figSpec([k]))}<div><span><b>${subNum(x.n)}<small>/${min}</small></b>hiệp ${ws === weekStart() ? 'tuần này' : 'tuần đó'}</span><span><b style="color:${subRecCol(r.pct)}">${r.pct}<small>%</small></b>${r.hoursLeft ? `hồi, còn ${r.hoursLeft} giờ` : 'đã hồi'}</span><span><b>${subNum(prev)}</b>hiệp tuần trước</span>${(t => t ? `<span><b>${subTrendTxt(t.r)}<small>%</small></b>sức, 8 tuần</span>` : '')(subTrends()[k])}</div></div>
    ${list.length ? `<h4>Đã tính từ</h4>${list.map(([n, v]) => `<div class="food" style="align-items:center"><span class="grow">${exTag(n)}</span><b>${subNum(v)} hiệp</b></div>`).join('')}` : ''}
    <h4>Bài tập trúng cơ này</h4>${subExs(k).slice(0, 6).map(n => `<div class="rc-r"><button class="grow sb-x" data-act="showEx" data-name="${esc(n)}"><i class="ph-s">${exThumbSm(n)}</i>${esc(exTitle(n))}</button><button class="rc-add ico" data-act="subAdd" data-k="${k}" data-name="${esc(n)}" aria-label="Thêm ${esc(exTitle(n))}">${ic('plus')}</button></div>`).join('') || '<div class="empty">Không còn bài nào hợp: chỗ đang đau hoặc phòng không có máy.</div>'}
    <button class="btn big mt" data-act="muscle" data-m="${big}">Lịch sử và mức tạ: ${MUSCLES[big].toLowerCase()}</button>`);
}

/* ---------- adding an exercise for a muscle that lacks sets ---------- */
const subAddN = k => Math.max(2, Math.min(4, Math.ceil(SUBS[k][3] - weekSubs(weekStart())[k].n - subsAhead()[k])));
function subAdd(k, name) {
  const n = subAddN(k);
  if (S.active) {
    const ex = S.active.exercises.find(e => e.name === name), p = ex?.sets[ex.sets.length - 1];
    if (ex) ex.sets.push(...newSets(n).map(s => ({ ...s, w: p?.w ?? '', r: p?.r ?? '' }))); else S.active.exercises.push({ name, sets: newSets(n) });
    save(); closeSheet(); render(); toast(`Đã thêm ${n} hiệp ${exTitle(name)} vào buổi đang tập`, 3000); return;
  }
  const left = Object.values(schedState()?.plan || {}).map(r => r.id), rs = [...S.routines].sort((a, b) => left.includes(b.id) - left.includes(a.id) || (a.day || 9) - (b.day || 9));
  const info = r => [r.day && !/^(Thứ|Chủ)/.test(r.name) ? (r.day === 7 ? 'Chủ nhật' : 'Thứ ' + (r.day + 1)) : '', (ex => ex ? `đang có ${ex.sets} hiệp` : `${r.exercises.length} bài`)(r.exercises.find(e => e.name === name)), r.day && !left.includes(r.id) ? 'tính từ tuần sau' : ''].filter(Boolean).join(', ');
  openSheet(`<div class="sheet-h"><h3>Thêm vào buổi nào?</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <p class="muted">${n} hiệp ${esc(exTitle(name))}</p>
    ${rs.map(r => `<div class="rc-r"><button class="grow" data-act="subAddTo" data-id="${r.id}" data-name="${esc(name)}" data-n="${n}">${esc(r.name)}<small>${info(r)}</small></button>${ic('plus')}</div>`).join('')}
    <button class="btn big mt" data-act="subStart" data-name="${esc(name)}" data-n="${n}">Tập riêng bài này ngay</button>`);
}
function subAddTo(id, name, n) {
  const r = S.routines.find(x => x.id === id); if (!r) return;
  const ex = r.exercises.find(e => e.name === name);
  if (ex) ex.sets = Math.min(8, (+ex.sets || 0) + n); else exPut(r.exercises, { name, sets: n, reps: repsFor(name) });
  save(); closeSheet(); render(); toast(`Đã thêm ${exTitle(name)} vào ${r.name}`, 3000);
}

/* ---------- the weekly schedule against the 32 muscles ---------- */
function planSubs(l = schedSeq()) {
  const out = subZero();
  for (const r of l) for (const e of r.exercises) if (!isCardio(e.name)) for (const [k, v] of Object.entries(exSubs(e.name))) out[k] += (+e.sets || 0) * v;
  return out;
}
const planShort = (n = planSubs()) => SUB_KEYS.filter(k => n[k] < SUBS[k][3]).sort((a, b) => n[a] / SUBS[a][3] - n[b] / SUBS[b][3]);
// The smallest change that fills the gap: a set or two more of an exercise already there, else a new one in the session that trains this part of the body the most
function planFix(k, n = planSubs()) {
  const l = schedSeq(), gap = Math.ceil(SUBS[k][3] - n[k]), ok = e => painHit(e.name)?.level !== 'p';
  if (gap <= 2) { const c = l.flatMap(r => r.exercises.filter(e => exSubs(e.name)[k] === 1 && +e.sets + gap <= 5 && ok(e)).map(e => ({ r, name: e.name, n: gap, more: true, sets: +e.sets }))).sort((a, b) => a.sets - b.sets); if (c.length) return c[0]; }
  const name = subExs(k).find(x => !l.some(r => r.exercises.some(e => e.name === x))); if (!name) return null;
  const big = SUBS[k][2], near = r => r.exercises.reduce((a, e) => { const x = getEx(e.name); return a + (x?.p.includes(big) ? +e.sets : x?.s?.includes(big) ? e.sets / 2 : 0); }, 0);
  const r = [...l].sort((a, b) => (a.exercises.length >= 10) - (b.exercises.length >= 10) || near(b) - near(a) || a.exercises.length - b.exercises.length)[0];
  return { r, name, n: Math.max(2, Math.min(4, gap)) };
}
// How often a week each big muscle is trained and with how many sets. A lot of sets in a single session are better split over two: the last ones are done tired
function planTimes(l = schedSeq()) {
  const out = {}; for (const r of l) { const day = {}; for (const e of r.exercises) { const x = getEx(e.name); if (!x || isCardio(e.name)) continue; x.p.forEach(m => day[m] = (day[m] || 0) + (+e.sets || 0)); } for (const m in day) { const o = out[m] ||= { days: 0, n: 0 }; o.days++; o.n += day[m]; } }
  return Object.entries(out).map(([m, o]) => ({ m, ...o, heap: o.days === 1 && o.n >= 9 })).sort((a, b) => b.heap - a.heap || b.n - a.n);
}
function planTimesCard() {
  const t = planTimes(), l = schedSeq(), min = l.reduce((a, r) => a + estMinutes(r.exercises), 0), heap = t.filter(x => x.heap).length; if (!t.length) return '';
  return foldCard('plFreq', 'Mỗi cơ mấy buổi', heap ? `${heap} cơ dồn một buổi` : `${l.length} buổi, ${fmtHM(min)}`, `<div class="kv">${t.map(x => `<div><span>${MUSCLES[x.m]}</span><b${x.heap ? ` style="color:${REC_COL[1]}"` : ''}>${x.days} buổi, ${subNum(x.n)} hiệp</b></div>`).join('')}</div>
    <p class="rk-tip">${heap ? 'Cơ màu vàng dồn hết vào một buổi, những hiệp cuối thường kém đi vì mệt. Chuyển bớt sang buổi khác, giữ nguyên tổng số hiệp. ' : ''}Ở đây chỉ đếm bài lấy cơ đó làm cơ chính. Tổng số hiệp mỗi tuần quan trọng hơn cách chia buổi.</p>${['splitfb', 'freq', 'fb5'].map(studyRow).join('')}`);
}
function openPlan() {
  const n = planSubs(), l = planShort(n), big = {};
  for (const r of schedSeq()) for (const e of r.exercises) { const x = getEx(e.name); if (!x || isCardio(e.name)) continue; x.p.forEach(m => big[m] = (big[m] || 0) + +e.sets); (x.s || []).forEach(m => big[m] = (big[m] || 0) + e.sets / 2); }
  const over = Object.keys(SET_TARGET).filter(m => big[m] > SET_TARGET[m][1]);
  if (!schedSeq().length) { toast('Chưa có lịch theo ngày'); return; }
  openSheet(`<div class="sheet-h"><h3>${l.length ? `Lịch thiếu ${l.length} cơ` : 'Lịch đủ cả 32 cơ'}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="plchk">${planBody(n)}</div>
    ${(b => b ? `<button class="rk-b" data-act="rankPlan"><span class="grow">${b} bài nên đổi<small>Theo điểm nghiên cứu</small></span>${ic('chev')}</button>` : '')(rankPlan().length)}
    <button class="rk-b" data-act="orderOpen"><span class="grow">Bài nào trước, bài nào sau?<small>${(k => k ? `${k} buổi nên xếp lại` : 'Đang ổn')(ordPlan().length)}</small></span>${ic('chev')}</button>
    ${l.map(k => { const f = planFix(k, n), c = subSetCol(n[k], SUBS[k][3]); return `<div class="pl-r">${figHtml(figSpec([k]))}<div class="grow"><b>${SUBS[k][1]}</b><em style="color:${c}">${subNum(n[k])}<small>/${SUBS[k][3]} hiệp</small></em><p>${f ? `${f.more ? `Thêm ${f.n} hiệp ` : ''}${esc(exTitle(f.name))}, buổi ${esc(plainName(f.r.name))}` : 'Chưa có bài hợp'}</p></div>${f ? `<button class="rc-add ico" data-act="planAdd" data-k="${k}" aria-label="Thêm vào lịch">${ic('plus')}</button>` : ''}</div>`; }).join('')}
    ${over.length ? `<h4>Nhiều quá</h4><div class="kv">${over.map(m => `<div><span>${MUSCLES[m]}</span><b>${subNum(big[m])} hiệp, nên tối đa ${SET_TARGET[m][1]}</b></div>`).join('')}</div>` : ''}
    ${planTimesCard()}
    ${foldCard('plWhy', 'Vì sao từng này hiệp', '', ['sets', 'sets20', 'sets10', 'rest'].map(studyRow).join(''))}
    ${foldCard('plMap', 'Vì sao bài này tính cho cơ kia', '', `<p class="rk-tip">Cơ chính tính trọn hiệp, cơ phụ nửa hiệp. Chỗ nào có nghiên cứu đo riêng từng cơ nhỏ thì theo số đo, còn lại là ước lượng.</p>` + ['legpress', 'depth', 'sqext', 'calf', 'overhead', 'order', 'curls2', 'hipext'].map(studyRow).join(''))}`);
  planPaint();
}
const planBody = n => recMaps ? ['front', 'back'].map(s => `<canvas data-side="${s}" width="${REC_W}" height="${REC_H}" role="img" aria-label="${s === 'front' ? 'Mặt trước' : 'Mặt sau'}"></canvas>`).join('') : exFig(k => n[k] >= SUBS[k][3] ? 1 : n[k] ? .5 : 0);
function planAdd(k) {
  const f = planFix(k); if (!f) return;
  const id = f.r.id, old = JSON.stringify(f.r.exercises), ex = f.r.exercises.find(e => e.name === f.name), again = () => { save(); render(); if (document.querySelector('#sheetPanel .plchk') && !$('#sheet').hidden) { const y = $('#sheetPanel').scrollTop; openPlan(); $('#sheetPanel').scrollTop = y; } };
  if (ex) ex.sets = +ex.sets + f.n; else { exPut(f.r.exercises, { name: f.name, sets: f.n, reps: repsFor(f.name), rest: 75 }); f.r.exercises = ordList(f.r.exercises).to; }
  again(); toast(`Đã thêm vào buổi ${plainName(f.r.name)}`, 6000, () => { const r = S.routines.find(x => x.id === id); if (r) { r.exercises = JSON.parse(old); again(); } });
}
