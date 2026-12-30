// A rank for each of the 32 muscles: iron, bronze, silver, gold, platinum, diamond, each in three steps.
// It comes from the best estimated one-rep max of the last half year divided by body weight, set against how strong other lifters of the same sex are.
// The marks (beginner, novice, intermediate, advanced, elite) are the body weight ratios published by strengthlevel.com in 2026; for lifts without weight, reps.
// Shown on the body (recovery page), on home (what to lift for the next step) and after a workout. Classic script: shares the global scope.
const TIERS = [['Sắt', '#8b93a3', '#3a404b'], ['Đồng', '#d98a52', '#6b3a1c'], ['Bạc', '#dbe4f2', '#7c889c'], ['Vàng', '#ffd25e', '#a8690c'], ['Bạch kim', '#6ff0dc', '#127c78'], ['Kim cương', '#b7a6ff', '#4b3bd6']];
const TIER_COL = ['#69707e', '#c0713a', '#b4c0d4', '#f2b544', '#35cdb9', '#8a78ff'];
const TIER_STD = (rows => { // exercise: [men, women]; r: counted in reps
  const o = {}; for (const [names, m, f, r] of rows) for (const n of names.split('|')) o[n] = { m, f, r }; return o;
})([
  ['Bench Press', [.5, 1, 1.25, 1.5, 2], [.3, .5, .75, 1.1, 1.45]], ['Smith Machine Bench Press', [.5, .75, 1.25, 1.5, 2], [.25, .45, .7, 1, 1.4]], ['Incline Bench Press|Smith Machine Incline Press', [.5, .75, 1, 1.5, 1.75], [.25, .4, .65, .95, 1.25]], ['Decline Bench Press', [.75, 1, 1.25, 1.75, 2.25], [.25, .5, .75, 1.25, 1.5]], ['Close-Grip Bench Press', [.5, .75, 1.25, 1.5, 2], [.3, .5, .75, 1.05, 1.35]],
  ['Dumbbell Bench Press|Neutral-Grip Dumbbell Press', [.2, .35, .5, .7, .9], [.1, .2, .3, .45, .6]], ['Incline Dumbbell Press', [.25, .35, .5, .65, .85], [.1, .2, .3, .45, .55]], ['Machine Chest Press|Incline Machine Chest Press', [.5, .75, 1, 1.5, 2], [.15, .35, .55, .85, 1.2]], ['Pec Deck', [.5, .75, 1, 1.5, 2], [.2, .35, .6, .9, 1.2]], ['Dumbbell Fly|Incline Dumbbell Fly', [.1, .2, .3, .45, .6], [.05, .1, .2, .25, .35]], ['Cable Crossover|Low Cable Fly|Incline Cable Fly', [.1, .25, .45, .75, 1.1], [.05, .15, .3, .45, .7]],
  ['Overhead Press|Seated Barbell Press', [.35, .55, .8, 1.05, 1.35], [.2, .35, .5, .7, .95]], ['Dumbbell Shoulder Press', [.15, .25, .4, .55, .7], [.1, .15, .25, .35, .45]], ['Machine Shoulder Press', [.25, .5, 1, 1.5, 2], [.1, .25, .5, .75, 1.05]], ['Lateral Raise|Seated Lateral Raise', [.05, .1, .2, .3, .45], [.05, .1, .15, .2, .3]], ['Cable Lateral Raise', [.05, .1, .2, .35, .5], [.05, .1, .15, .25, .4]],
  ['Reverse Pec Deck', [.25, .5, .75, 1.25, 1.5], [.15, .3, .45, .65, .9]], ['Rear Delt Fly|Seated Rear Delt Raise', [.05, .1, .2, .35, .55], [.05, .1, .15, .25, .35]], ['Cable Rear Delt Fly', [.05, .1, .3, .5, .8], [.05, .1, .2, .35, .5]], ['Face Pull', [.2, .35, .6, .9, 1.25], [.15, .3, .5, .75, 1.05]],
  ['Lat Pulldown', [.5, .75, 1, 1.5, 1.75], [.35, .5, .75, .95, 1.25]], ['Close-Grip Lat Pulldown', [.75, 1, 1.25, 1.5, 1.75], [.4, .6, .8, 1.05, 1.3]], ['Underhand Lat Pulldown', [.5, .75, 1.25, 1.5, 2], [.4, .6, .8, 1.1, 1.35]], ['Straight-Arm Pulldown|Rope Straight-Arm Pulldown', [.25, .4, .65, 1, 1.35], [.15, .3, .45, .7, .95]],
  ['Barbell Row', [.5, .75, 1, 1.5, 1.75], [.3, .45, .7, .95, 1.25]], ['Dumbbell Row', [.2, .35, .55, .75, 1], [.15, .25, .35, .45, .6]], ['Seated Cable Row', [.5, .75, 1, 1.5, 1.75], [.35, .5, .75, 1, 1.3]], ['T-Bar Row', [.5, .75, 1, 1.5, 2], [.25, .4, .7, 1, 1.35]], ['Machine Row', [.5, .75, 1.25, 1.75, 2.5], [.25, .5, .75, 1.25, 1.5]], ['Chest-Supported Dumbbell Row', [.15, .3, .45, .7, .95], [.1, .2, .35, .5, .65]],
  ['Barbell Curl', [.25, .4, .6, .8, 1.05], [.1, .25, .4, .55, .75]], ['EZ Bar Curl', [.3, .4, .6, .8, 1], [.2, .3, .4, .55, .75]], ['Preacher Curl', [.25, .4, .55, .8, 1.05], [.15, .25, .4, .55, .75]], ['Hammer Curl', [.1, .2, .3, .4, .55], [.1, .15, .2, .25, .35]], ['Incline Dumbbell Curl', [.1, .15, .25, .35, .45], [.05, .1, .2, .25, .3]], ['Concentration Curl', [.1, .2, .25, .4, .5], [.1, .15, .2, .25, .35]], ['Cable Curl', [.25, .4, .65, .95, 1.3], [.1, .25, .4, .6, .85]], ['Machine Bicep Curl', [.3, .5, .7, 1, 1.35], [.15, .25, .4, .6, .8]],
  ['Tricep Pushdown|V-Bar Pushdown', [.25, .45, .7, 1.05, 1.4], [.15, .25, .45, .7, .95]], ['Rope Pushdown', [.2, .35, .6, .85, 1.15], [.15, .25, .4, .6, .8]], ['Skull Crusher', [.2, .35, .55, .75, 1], [.1, .2, .3, .5, .65]], ['Cable Overhead Tricep Extension', [.15, .3, .55, .8, 1.15], [.1, .2, .35, .5, .7]], ['Reverse-Grip Pushdown', [.15, .35, .6, .95, 1.35], [.1, .25, .45, .7, 1]], ['Tricep Dip Machine', [.75, 1, 1.5, 2, 2.5], [.25, .5, 1, 1.25, 1.5]],
  ['Wrist Curl', [.1, .25, .55, .95, 1.45], [.05, .15, .35, .7, 1.15]], ['Reverse Wrist Curl', [.1, .25, .5, 1, 1.5], [.05, .15, .35, .65, 1.05]], ['Reverse Curl', [.15, .3, .5, .75, 1], [.1, .2, .35, .5, .65]],
  ['Squat', [.75, 1.25, 1.75, 2.25, 2.75], [.5, .75, 1.25, 1.75, 2.25]], ['Front Squat', [.75, 1, 1.25, 1.75, 2.25], [.5, .75, 1, 1.25, 1.5]], ['Smith Machine Squat', [.75, 1, 1.5, 2, 2.75], [.25, .5, 1, 1.5, 2]], ['Hack Squat', [.75, 1.25, 2, 2.75, 3.75], [.5, .75, 1.5, 2.25, 3]], ['Goblet Squat', [.2, .35, .55, .75, 1.05], [.15, .25, .4, .6, .8]], ['Leg Press', [1.25, 2, 2.75, 4, 5.25], [.75, 1.5, 2.25, 3.25, 4.5]], ['Bulgarian Split Squat', [.15, .25, .4, .6, .85], [.1, .2, .35, .5, .65]], ['Lunge|Walking Lunge|Reverse Lunge', [.1, .2, .4, .6, .8], [.1, .2, .3, .45, .65]],
  ['Leg Extension', [.5, 1, 1.25, 1.75, 2.5], [.25, .5, 1, 1.25, 1.75]], ['Leg Curl', [.25, .5, .75, 1.25, 1.5], [.25, .4, .6, .85, 1.1]], ['Seated Leg Curl', [.5, .75, 1, 1.5, 2], [.3, .5, .75, 1.05, 1.4]], ['Deadlift', [1, 1.5, 2, 2.5, 3.25], [.75, 1, 1.5, 2, 2.5]], ['Sumo Deadlift', [1.25, 1.75, 2.25, 2.75, 3.5], [.75, 1, 1.5, 2, 2.5]], ['Romanian Deadlift|Stiff-Leg Deadlift', [.75, 1, 1.5, 2, 2.75], [.5, .75, 1, 1.5, 2]],
  ['Hip Thrust', [.5, 1.25, 1.75, 2.75, 3.75], [.5, 1, 1.75, 2.5, 3.25]], ['Hip Abduction', [.5, .75, 1.25, 1.75, 2.25], [.5, .75, 1, 1.5, 2]], ['Hip Adduction', [.5, .75, 1.25, 2, 2.5], [.25, .75, 1, 1.5, 2]], ['Calf Raise', [.5, 1, 1.75, 2.75, 3.75], [.25, .75, 1.25, 2.25, 3]], ['Seated Calf Raise', [.25, .75, 1.25, 1.75, 2.5], [.25, .5, 1, 1.75, 2.25]], ['Leg Press Calf Raise', [1, 1.5, 2.5, 3.75, 5], [.5, 1.25, 2, 3, 4.25]],
  ['Shrug', [.5, 1, 1.5, 2.25, 3], [.25, .5, 1, 1.5, 2.25]], ['Cable Crunch', [.25, .5, .75, 1.25, 1.75], [.25, .5, .75, 1.25, 1.5]], ['Ab Crunch Machine', [.25, .5, 1, 1.5, 2], [.2, .4, .65, .95, 1.35]], ['Cable Woodchopper', [.1, .25, .45, .75, 1.1], [.1, .2, .3, .5, .65]], ['Dumbbell Side Bend', [.1, .25, .45, .7, 1.05], [.1, .2, .3, .45, .6]],
  ['Pull-up', [1, 7, 13, 21, 30], [.5, 1, 6, 12, 19], 1], ['Chin-up', [1, 7, 13, 21, 30], [.5, 1, 6, 11, 17], 1], ['Chest Dip', [3, 10, 20, 31, 43], [.5, 1, 9, 18, 29], 1], ['Push-up', [5, 19, 39, 62, 87], [1, 7, 18, 31, 47], 1], ['Hanging Leg Raise', [1, 8, 17, 28, 39], [1, 6, 14, 23, 33], 1], ['Lying Leg Raise', [1, 11, 30, 52, 78], [1, 9, 26, 46, 69], 1], ['Crunch', [1, 22, 50, 85, 126], [1, 14, 41, 75, 116], 1], ['Sit-up', [5, 25, 54, 90, 133], [1, 15, 41, 76, 117], 1], ['Russian Twist', [1, 17, 41, 72, 108], [1, 12, 32, 57, 85], 1], ['Back Extension', [4, 15, 29, 45, 63], [5, 13, 24, 36, 49], 1],
]);
// lifts logged under one name for a bar or for dumbbells: the marks of one dumbbell. Up to the third mark the set may be a dumbbell, above that it is surely a bar
const TIER_DB = { 'Shrug': [[.2, .35, .55, .8, 1.1], [.1, .2, .4, .6, .85]], 'Romanian Deadlift': [[.2, .35, .55, .8, 1.05], [.15, .3, .45, .65, .85]], 'Skull Crusher': [[.05, .15, .25, .45, .6], [.05, .1, .2, .3, .4]], 'Bicep Curl': [[.1, .15, .3, .4, .55], [.05, .1, .2, .3, .4]], 'Preacher Curl': [[.1, .15, .3, .4, .55], [.05, .1, .2, .3, .4]] };
TIER_STD['Bicep Curl'] = TIER_STD['Barbell Curl'];
const TIER_ADD = ['Pull-up', 'Chin-up', 'Chest Dip']; // extra weight on the belt counts here
const TIER_DAYS = 182, TIER_MAX = 17; // 18 steps, 0–17

// 0–6 on the scale of the marks: 1 is the first mark, 5 the last
function tierScore(x, s) {
  if (!(x > 0)) return 0; if (x < s[0]) return x / s[0];
  for (let i = 0; i < 4; i++) if (x < s[i + 1]) return i + 1 + (x - s[i]) / (s[i + 1] - s[i]);
  return Math.min(5.999, 5 + (x - s[4]) / (s[4] - s[3]));
}
const tierX = (v, s) => v < 1 ? v * s[0] : v < 5 ? s[Math.floor(v) - 1] + (v % 1) * (s[Math.floor(v)] - s[Math.floor(v) - 1]) : s[4] + (v - 5) * (s[4] - s[3]); // the other way round
const tierStep = v => Math.min(TIER_MAX, Math.floor(v * 3 + 1e-6));
const tierSex = () => S.profile?.sex === 'f' ? 'f' : 'm', tierBw = () => num(bodyComp()?.w) || num(S.profile?.weight) || 0;
function tierSet(name, w, r, bw) { // the score of one set, and the marks it was held against
  const d = TIER_STD[name]; if (!d || !(r > 0)) return null; const s = d[tierSex()];
  if (d.r) { const n = w > 0 && bw && TIER_ADD.includes(name) ? 30 * ((bw + w) / bw * (1 + r / 30) - 1) : r; return { v: tierScore(n, s), s, reps: 1 }; }
  if (!bw || !(w > 0)) return null; const x = e1rm(w, Math.min(15, r)) / bw, db = exLoad(name) === 'mix' && TIER_DB[name], a = { v: tierScore(x, s), s };
  if (db) { const q = db[tierSex() === 'f' ? 1 : 0], b = tierScore(x, q); if (b < 3 && b > a.v) return { v: b, s: q }; }
  return a;
}
// best set of every lift: { name: { v, s, w, r, t } }. skip: a workout to leave out
function tierLifts(skip, now = Date.now()) {
  const out = {}, bw = tierBw();
  for (const w of S.workouts) if (w !== skip && w.startedAt > now - TIER_DAYS * 864e5) for (const e of w.exercises) if (TIER_STD[e.name]) for (const s of workSets(e.sets)) { const q = tierSet(e.name, num(s.w), num(s.r), bw); if (q && q.v > (out[e.name]?.v || 0)) out[e.name] = { ...q, n: e.name, w: num(s.w), r: num(s.r), t: w.startedAt }; }
  return out;
}
// { muscle: { v, step, lift } } for the muscles that have one: the strongest lift that has it as main muscle
function tierMus(lifts = tierLifts()) {
  const out = {}; for (const x of Object.values(lifts)) for (const [k, p] of Object.entries(exSubs(x.n))) if (p === 1 && x.v > (out[k]?.v || 0)) out[k] = { v: x.v, step: tierStep(x.v), lift: x }; return out;
}
const tierAll = m => { const l = Object.values(m); return l.length ? tierStep(l.reduce((a, x) => a + x.v, 0) / l.length) : null; }; // the whole body: the middle of the ranked muscles
const tierName = st => `${TIERS[Math.floor(st / 3)][0]} ${st % 3 + 1}`, tierCol = st => TIER_COL[Math.floor(st / 3)];
// what this lift has to do for the muscle to go up a step: { w, r }, with a weight the gym has
function tierNext(x, step) {
  if (step >= TIER_MAX || !x) return null; const need = tierX((step + 1) / 3, x.s), bw = tierBw();
  if (x.reps) { if (!(x.w > 0) || !TIER_ADD.includes(x.n)) return { w: x.w, r: Math.max(x.r + 1, Math.ceil(need - 1e-6)) }; return { w: x.w, r: Math.max(x.r + 1, Math.ceil(30 * ((1 + need / 30) * bw / (bw + x.w) - 1) - 1e-6)) }; }
  const one = need * bw, more = Math.ceil(30 * (one / x.w - 1) - 1e-6), r = Math.min(12, x.r); if (more <= Math.min(12, x.r + 2)) return { w: x.w, r: Math.max(more, 1) };
  let w = nextLoad(x.n, Math.max(0, one / (1 + r / 30) - .02), 1); if (!(w > 0)) return null; return { w, r: Math.min(r, Math.max(1, Math.ceil(30 * (one / w - 1) - 1e-6))) };
}
// the steps that are closest, one per lift. names: only these exercises
function tierNear(names, m = tierMus(), max = 3) {
  const seen = new Set(), l = Object.entries(m).filter(([, x]) => x.step < TIER_MAX && (!names || names.includes(x.lift.n))).map(([k, x]) => ({ k, step: x.step, p: x.v * 3 - x.step, x: x.lift, to: tierNext(x.lift, x.step) })).filter(q => q.to).sort((a, b) => b.p - a.p);
  return l.filter(q => !seen.has(q.x.n) && seen.add(q.x.n)).slice(0, max);
}
const tierTxt = q => q.to.w > 0 ? `${fmtNum(kgShow(q.x.n, q.to.w))}<small> ${wUnit(q.x.n)}</small> × ${q.to.r}` : `${q.to.r}<small> rep</small>`;

/* ---------- the badge: a metal hexagon, one to three chevrons for the step, wings from gold on ---------- */
let tierId = 0;
function tierBadge(st, size = 48) {
  const none = st == null, t = none ? 0 : Math.floor(st / 3), n = none ? 0 : st % 3 + 1, [, a, b] = none ? ['', '#3a404b', '#23272f'] : TIERS[t], id = 'tb' + ++tierId, wing = Math.max(0, t - 2);
  const chev = Array.from({ length: n }, (_, i) => `<path d="M36 ${56 + (n - 1) * 5.5 - i * 11}l14-9 14 9" />`).join('');
  return `<svg class="tb" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${none ? .25 : .95}"/><stop offset=".28" stop-color="${a}"/><stop offset=".62" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient><linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="#0b0d12"/></linearGradient></defs>
    ${Array.from({ length: wing }, (_, i) => { const y = 34 + i * 13, w = 13 - i * 3; return `<path d="M17 ${y}l-${w} -7v9l${w} 9z" fill="url(#${id})"/><path d="M83 ${y}l${w} -7v9l-${w} 9z" fill="url(#${id})"/>`; }).join('')}
    <path d="M50 5 82 23v40L50 95 18 63V23z" fill="url(#${id})"/><path d="M50 14 75 28v31L50 84 25 59V28z" fill="url(#${id}i)"/><path d="M50 14 75 28 50 40 25 28z" fill="${a}" opacity="${none ? .12 : .28}"/>
    ${none ? '<path d="M40 50h20" stroke="#6b7280" stroke-width="6" stroke-linecap="round"/>' : `<g fill="none" stroke="${a}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${chev}</g>`}</svg>`;
}

/* ---------- home: the lift of today that is closest to a new step ---------- */
function tierHome(exs) {
  const q = tierNear(exs.map(e => e.name), undefined, 1)[0]; if (!q) return '';
  return `<button class="th" data-act="tierOpen" data-k="${q.k}" aria-label="${esc(`${exTitle(q.x.n)} ${tierTxt(q).replace(/<[^>]+>/g, '')} để ${SUBS[q.k][1]} lên ${tierName(q.step + 1)}`)}"><span class="th-p">${exPic(q.x.n)}</span>
    <span class="grow"><b>${tierTxt(q)}</b><i><u style="width:${Math.round(q.p * 100)}%;background:${tierCol(q.step + 1)}"></u></i></span>${tierBadge(q.step + 1, 50)}</button>`;
}

/* ---------- the body in the colours of its ranks (a view of the recovery page) ---------- */
function viewRecTier() {
  const m = tierMus(), all = tierAll(m), near = tierNear(null, m, 4), col = k => m[k] ? tierCol(m[k].step) : REC_GREY, sel = recSel || near[0]?.k || recFirst(SUB_KEYS), x = m[sel], q = x && { x: x.lift, to: tierNext(x.lift, x.step) }, n = TIERS.map((_, t) => Object.values(m).filter(y => Math.floor(y.step / 3) === t).length);
  if (!tierBw()) return recFrame('Cần cân nặng', 'tier', recBody(() => REC_GREY, sel), '<button class="btn primary big mt" data-act="weighOpen">Nhập cân nặng</button>', sel, '', tierBadge(null, 44));
  const leg = `<div class="tr-lg">${TIERS.map(([t], i) => `<span class="${n[i] ? '' : 'no'}" aria-label="${t}: ${n[i]} cơ">${tierBadge(i * 3 + 2, 34)}<b>${n[i]}</b></span>`).join('')}</div>`;
  const row = z => `<button class="tr-r" data-act="showEx" data-name="${esc(z.x.n)}" aria-label="${esc(`${exTitle(z.x.n)} ${tierTxt(z).replace(/<[^>]+>/g, '')}, ${SUBS[z.k][1]} lên ${tierName(z.step + 1)}`)}"><span class="th-p">${exPic(z.x.n)}</span><span class="grow"><b>${tierTxt(z)}</b><small>${SUBS[z.k][1]}</small><i><u style="width:${Math.round(z.p * 100)}%;background:${tierCol(z.step + 1)}"></u></i></span>${tierBadge(z.step + 1, 46)}</button>`;
  return `${recFrame(`<span class="tr-h">${tierBadge(all, 54)}<span>${all == null ? 'Chưa có hạng' : tierName(all)}</span></span>`, 'tier', recBody(col, sel), leg, sel, x ? esc(exTitle(x.lift.n)) : '', x ? (q.to ? `<b class="tr-n">${tierTxt(q)}</b>` : '') + tierBadge(x.step, 44) : tierBadge(null, 44))}
    ${near.length ? `<div class="rc-th"><h2 class="rc-t">Sắp lên hạng</h2></div>${near.map(row).join('')}<button class="btn big mt" data-act="tierShare">${ic('download')} Khoe hạng</button>` : ''}
    ${recGroups(k => m[k] ? [Math.max(4, (m[k].step + 1) / 18 * 100), col(k), tierName(m[k].step)] : [0, REC_GREY, '–'])}`;
}
const tierCo = keys => { const m = tierMus(); return k => ({ k, num: tierName(m[k].step), of: '', col: tierCol(m[k].step), pic: tierBadge(m[k].step, 36) }); };
function tierItems(keys, sel, max) { // labels on the body: the highest ones, one per group
  const m = tierMus(), one = tierCo(), l = keys.filter(k => m[k] && (!sel || k === sel)).sort((a, b) => m[b].v - m[a].v), seen = new Set(), first = l.filter(k => !seen.has(SUBS[k][2]) && seen.add(SUBS[k][2])); return (sel ? l : first).slice(0, max).map(one);
}

/* ---------- after a workout: what went up ---------- */
function tierUps(w) {
  const now = tierMus(), was = tierMus(tierLifts(w)); return Object.keys(now).filter(k => now[k].step > (was[k]?.step ?? -1)).map(k => ({ k, from: was[k]?.step ?? null, to: now[k].step, x: now[k].lift })).sort((a, b) => b.to - a.to);
}
function tierMoment(w) {
  if (!tierBw()) return; const l = tierUps(w); if (!l.length) return; const a = l.find(q => q.from != null) || l[0], same = l.filter(q => q.to === a.to), rest = l.filter(q => q !== a);
  wowShow(`<div class="tu"><div class="tu-f">${figHtml(figSpec(same.map(q => q.k)))}</div><div class="tu-b">${tierBadge(a.from, 72)}${ic('chev')}<span class="tu-n">${tierBadge(a.to, 150)}</span></div>
    <div class="tu-t" style="color:${TIERS[Math.floor(a.to / 3)][1]}">${tierName(a.to)}</div><div class="wow-sub">${SUBS[a.k][1]}</div>
    ${rest.length ? `<div class="tu-l">${rest.slice(0, 4).map(q => `<span>${tierBadge(q.to, 40)}<small>${SUBS[q.k][1]}</small></span>`).join('')}${rest.length > 4 ? `<span class="m">+${rest.length - 4}</span>` : ''}</div>` : ''}</div>`, { cls: 'wow-tier', burst: true, onOpen: () => { buzz([40, 60, 40, 60, 160]); heroFill(); } });
}

/* ---------- the week: three rings, and a star when all three are full ----------
   Counted from what is logged, nothing is stored; only the week that was already celebrated is remembered on this phone. */
const WQ_KEY = 'gymlog.wq', WQ_DAYS = 5;
function weekQuest(ws = weekStart()) {
  const d0 = dayKey(ws), days = Array.from({ length: 7 }, (_, i) => addDays(d0, i)), t = S.profile ? targets(S.profile) : null, end = dayStart(addDays(d0, 7));
  const l = [['nW', S.workouts.filter(w => w.startedAt >= ws && w.startedAt < end).length, weekGoal(ws) || 3, 'buổi tập'],
    ['protein', t ? days.filter(k => dayTotals(k).p >= t.protein * .9).length : 0, WQ_DAYS, 'ngày đủ đạm'],
    ['sleep', days.filter(k => S.sleep?.[k] && sleepMin(S.sleep[k]) + Math.min(napMin(k), NAP_CAP) >= 420).length, WQ_DAYS, 'đêm ngủ đủ 7 tiếng']];
  return { ws, l, full: l.every(x => x[1] >= x[2]) };
}
const weekStars = (n = 26) => Array.from({ length: n }, (_, i) => weekQuest(weekStart(dayStart(addDays(dayKey(weekStart()), -7 * (n - 1 - i))) + 432e5)));
const starSvg = (on, size = 58) => `<svg class="wq-s${on ? ' on' : ''}" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><path d="M50 9l12.500 26.500 29 3.800-21.300 20 5.400 28.700L50 74 24.400 88l5.400-28.700L8.500 39.300l29-3.800z"/></svg>`;
const wqRings = q => q.l.map(([k, n, g, w], i) => `<button ${['data-act="tab" data-tab="history"', 'data-act="tab" data-tab="nutrition"', `data-act="sleepLog" data-k="${dayKey()}"`][i]} aria-label="${n} trên ${g} ${w}">${medal(k, Math.min(1, n / g), n >= g)}<b>${n}<small>/${g}</small></b></button>`).join('');
function questRow() {
  if (isNewUser()) return ''; const q = weekQuest(), n = weekStars().filter(x => x.full).length;
  if (q.full && !WOW_OFF) setTimeout(wqParty, 700);
  return `<div class="wq">${wqRings(q)}<button data-act="starOpen" aria-label="${n} sao tuần">${starSvg(q.full)}<b>${n}<small> sao</small></b></button></div>`;
}
function wqParty() {
  if (tab !== 'workout' || S.active || !$('#sheet').hidden) return; const q = weekQuest(); if (!q.full) return;
  try { if (localStorage.getItem(WQ_KEY) === String(q.ws)) return; localStorage.setItem(WQ_KEY, q.ws); } catch (e) { return; }
  wowShow(`<div class="wq-p">${starSvg(true, 190)}<div class="tu-t" style="color:#f2b544">Tuần trọn vẹn</div><div class="wq">${q.l.map(x => `<span>${medal(x[0], 1, true)}</span>`).join('')}</div></div>`, { cls: 'wow-tier', burst: true, onOpen: () => buzz([40, 60, 40, 60, 160]) });
}
function openStars() {
  const l = weekStars(), q = l[l.length - 1];
  openSheet(`<div class="sheet-h"><h3>Sao tuần</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="wq-l">${q.l.map(([k, n, g, w]) => `<div>${medal(k, Math.min(1, n / g), n >= g)}<span><b>${n}<small>/${g}</small></b>${w}</span></div>`).join('')}</div>
    <p class="wq-t">Đầy cả ba vòng trong tuần là được một sao</p>
    <div class="wq-g">${l.map((x, i) => `<span class="${i === l.length - 1 ? 'now' : ''}" aria-label="Tuần ${dMon(x.ws)}${x.full ? ', có sao' : ''}">${starSvg(x.full, 34)}</span>`).join('')}</div>`);
}

/* ---------- a picture to send to friends ---------- */
async function tierImage() {
  if (!recMaps) { recMapsJob ||= recLoad().then(m => { recMaps = m; }).catch(() => { recMapsJob = null; }); await recMapsJob; }
  const m = tierMus(), all = tierAll(m), c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = 1080, H = c.height = 1350; await document.fonts?.ready;
  const g = x.createRadialGradient(W / 2, 620, 60, W / 2, 620, 820); g.addColorStop(0, '#1a2336'); g.addColorStop(1, '#08090b'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const put = async (st, at, y, s) => { const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(tierBadge(st, s).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); await im.decode(); x.drawImage(im, at, y, s, s); };
  await put(all, 70, 54, 170); x.fillStyle = '#f4f5f7'; x.textBaseline = 'middle'; x.font = '500 84px Geist, -apple-system, sans-serif'; x.fillText(tierName(all), 268, 128); x.fillStyle = '#8f949e'; x.font = '400 36px Geist, -apple-system, sans-serif'; x.fillText(meName() || 'Gym Log', 272, 196);
  if (recMaps) for (const [i, side] of ['front', 'back'].entries()) { const t = document.createElement('canvas'); t.width = REC_W; t.height = REC_H; t.getContext('2d').putImageData(recFill(k => recLut(m[k] ? tierCol(m[k].step) : REC_GREY), null, side), 0, 0); x.drawImage(t, 60 + i * 480, 250, 480, 960); }
  const n = TIERS.map((_, t) => Object.values(m).filter(y => Math.floor(y.step / 3) === t).length); x.textAlign = 'left'; x.font = '500 40px Geist, -apple-system, sans-serif'; x.fillStyle = '#f4f5f7';
  for (let i = 0; i < 6; i++) { await put(i * 3 + 2, 60 + i * 164, 1226, 80); x.globalAlpha = n[i] ? 1 : .35; x.fillText(n[i], 148 + i * 164, 1268); x.globalAlpha = 1; }
  return c;
}
const tierActs = {
  starOpen: () => openStars(),
  tierOpen: d => { closeSheet(); recMode = 'tier'; recSel = d.k || null; if (recSel && !(recSel in (recSide === 'front' ? SUB_FRONT : SUB_BACK))) recSide = recSide === 'front' ? 'back' : 'front'; A.tab({ tab: 'recovery' }); },
  tierShare: async (d, b) => {
    b.disabled = true; try { const cv = await tierImage(), blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], 'gym-log-hang.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { toast('Chưa tạo được ảnh, thử lại sau'); } finally { b.disabled = false; }
  },
};
