// State, storage, formatting helpers, icons, shared UI bits (sheets, charts, exercise tags), dates.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

'use strict';
const KEY = 'gymlog.v1';
const WOW_OFF = /[?&]test\b/.test(location.search); // smoke tests drive the app; no overlays there
const APP_VERSION = '2028.33.0';
const DEFAULT_EX = EX_DB.map(e => e[0]);

const $ = s => document.querySelector(s);
const main = $('#main');
const ICONS = {
  barbell: '<path d="M8.5 12h7M2 12h1.5M20.5 12H22"/><rect x="3.5" y="8.5" width="2.5" height="7" rx="1"/><rect x="18" y="8.5" width="2.5" height="7" rx="1"/><rect x="6" y="6" width="2.5" height="12" rx="1"/><rect x="15.5" y="6" width="2.5" height="12" rx="1"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  apple: '<path d="M12 7.5c-1.6-1.8-6.2-1.6-7 2.4-.9 4.6 2 10.1 4.8 10.1.9 0 1.4-.5 2.2-.5s1.3.5 2.2.5c2.8 0 5.7-5.5 4.8-10.1-.8-4-5.4-4.2-7-2.4z"/><path d="M12 7.5c0-2 1-3.8 3-4.5"/>',
  book: '<path d="M4 4.5h5.5A2.5 2.5 0 0 1 12 7v13a2 2 0 0 0-2-2H4z"/><path d="M20 4.5h-5.5A2.5 2.5 0 0 0 12 7v13a2 2 0 0 1 2-2h6z"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>',
  chev: '<path d="M9.5 6l6 6-6 6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  trophy: '<path d="M8 21h8M12 16.5V21M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5.5h3V7a3 3 0 0 1-3 3M7 5.5H4V7a3 3 0 0 0 3 3"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  edit: '<path d="M4 20h4L19.5 8.5a2.8 2.8 0 0 0-4-4L4 16z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  chart: '<path d="M4 20V11M10 20V5M16 20v-6M3 20h18"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flame: '<path d="M12 21c3.9 0 7-2.9 7-6.8 0-4.6-4.5-6.6-4.5-11.2-2.9 1.9-4.8 4.6-4.8 7.6-1-.8-1.9-1.9-2.1-3.6C5.8 9 5 10.9 5 14.2 5 18.1 8.1 21 12 21z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
  bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  sunrise: '<path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 4v5M4.9 11.9l1.4 1.4M19.1 11.9l-1.4 1.4M9.5 6.5 12 4l2.5 2.5"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  bowl: '<path d="M3.5 11h17a8.5 8.5 0 0 1-5.5 7.9V20H9v-1.1A8.5 8.5 0 0 1 3.5 11z"/><path d="M9 7.5c0-1.4 1.2-1.4 1.2-3M13.5 7.5c0-1.4 1.2-1.4 1.2-3"/>',
  pot: '<path d="M5 10h14v6.5A2.5 2.5 0 0 1 16.500 19h-9A2.500 2.500 0 0 1 5 16.500zM2.500 12.500H5M19 12.500h2.500M4 10h16M10 7h4"/>',
  foot: '<path d="M8 4c2 0 3 2 3 4.500S10 13 8 13s-3-2-3-4.500S6 4 8 4zM6 15.500h4c0 2-.600 3.500-2 3.500s-2-1.500-2-3.500zM16 7c2 0 3 2 3 4.500S18 16 16 16s-3-2-3-4.500S14 7 16 7zM14 18.500h4c0 1.600-.600 2.500-2 2.500s-2-.900-2-2.500z"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17l4.5-4 3 2.5 3.5-4 4 4"/>',
  camera: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.5-2h5L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 10a5 5 0 0 1 7 0M12 10l1.5-2"/>',
  drop: '<path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  barcode: '<path d="M4 6v12M7 6v12M10.5 6v12M13 6v12M16.5 6v12M20 6v12"/>',
};
Object.assign(ICONS, {
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 21h4"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>',
  phone: '<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><path d="M11 18h2"/>',
  steps: '<path d="M4 19h4.5v-4.5H13V10h4.5V5.5H21"/>',
  tape: '<rect x="3" y="8" width="18" height="8.5" rx="2"/><path d="M7 8v3.5M11 8v4.5M15 8v3.5M19 8v4.5"/>',
});
const li = n => ic(n, 'li'); // the icon in front of a row's name
const grp = h => (h = h.trim()) ? `<div class="gp">${h}</div>` : ''; // rows that belong together, on one card
const addRow = (act, t, sub = '') => `<button class="ad" data-act="${act}"><i>${ic('plus')}</i><span>${t}${sub ? `<small>${sub}</small>` : ''}</span></button>`;
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
// A slip of the finger (100000 kg, −5 rep) must never reach the drawing code: such a number once froze the app at every start
const SET_MAX = { w: 1000, r: 9999 };
const setOk = (f, v) => { const n = num(v); return n < 0 ? typeof v === 'number' ? 0 : '0' : n > SET_MAX[f] ? typeof v === 'number' ? SET_MAX[f] : String(SET_MAX[f]) : v; };
const setsClean = l => { for (const w of l) for (const e of w?.exercises || []) for (const s of Array.isArray(e?.sets) ? e.sets : []) if (s) { s.w = setOk('w', s.w); s.r = setOk('r', s.r); } };
// One dish: no negative numbers, nothing beyond what a person can eat in one go
const FOOD_MAX = { kcal: 10000, g: 10000, p: 1000, c: 2000, f: 1000 };
const foodClean = f => { for (const k in FOOD_MAX) if (f[k] != null) { const n = num(f[k]); if (typeof f[k] !== 'number' || n < 0 || n > FOOD_MAX[k] || !isFinite(f[k])) f[k] = Math.max(0, Math.min(FOOD_MAX[k], n)); } return f; };
const fmtNum = n => (Math.round(n * 100) / 100).toLocaleString('vi-VN');
const fmtIn = n => fmtNum(n).replace(/\./g, ''); // for input values: num() would read "1.050" as 1,05
const numK = v => num(typeof v === 'string' && /^\s*[1-9]\d{0,2}(\.\d{3})+\s*$/.test(v) ? v.replace(/\./g, '') : v); // kcal and grams typed as "1.200"
const fmtDur = ms => { const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
  return h ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${m}:${String(s).padStart(2,'0')}`; };
const fmtDate = ts => new Date(ts).toLocaleDateString('vi-VN', {weekday:'short', day:'2-digit', month:'2-digit', year:'numeric'});
const e1rm = (w, r) => (w > 0 && r > 0) ? (r === 1 ? w : w * (1 + r / 30)) : 0;
const isCardio = name => getEx(name)?.g === 'cardio';
const TIMED_EX = new Set(['Plank', 'Side Plank', "Farmer's Walk"]);
const isTimed = name => TIMED_EX.has(name) || !!getEx(name)?.timed;
// Weights are always stored in kg. An exercise can be switched to lb (imported machines) and then
// only what is shown and typed changes, so PRs, 1RM and volume stay comparable.
const LB = 0.45359237;
const isLb = name => !isCardio(name) && S.exUnit?.[name] === 'lb';
const wUnit = name => isCardio(name) ? 'km' : isLb(name) ? 'lb' : 'kg';
const kgShow = (name, kg) => isLb(name) ? Math.round(num(kg) / LB * 10) / 10 : num(kg); // stored kg -> number shown
const kgIn = (name, v) => isLb(name) ? Math.round(num(v) * LB * 1000) / 1000 : num(v);  // number typed -> kg
const wField = (name, w) => w === '' || w == null ? '' : String(isLb(name) ? kgShow(name, w) : w).replace('.', ','); // input value, num() reads the comma back
const SET_TYPES = { '': ['', 'Thường'], w: ['W', 'Khởi động'], d: ['D', 'Drop set'], f: ['F', 'Kiệt sức'] };
const workSets = sets => (sets || []).filter(s => s.type !== 'w');
const volume = w => w.exercises.reduce((a, e) => a + (isCardio(e.name) || isTimed(e.name) ? 0 : workSets(e.sets).reduce((b, s) => b + num(s.w) * s.r, 0)), 0);
const fmtRest = s => s >= 60 ? (s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : s / 60) + ' phút' : s + ' giây';
// Search: case/diacritic-insensitive over English name, Vietnamese name, muscles and group; every word must match.
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const MUSCLE_ALIAS = { frontDelt: 'vai', sideDelt: 'vai', rearDelt: 'vai', biceps: 'bắp tay', triceps: 'bắp tay', forearms: 'cổ tay', lats: 'lưng', midBack: 'lưng', lowerBack: 'lưng', traps: 'vai', obliques: 'eo', abs: 'core', quads: 'chân', hamstrings: 'chân', glutes: 'chân', calves: 'chân', adductors: 'đùi trong' };
function exMatch(n, q) {
  if (!q) return true;
  const x = getEx(n), hay = fold([n, EX_VI[n] || '', ...(x?.p || []).map(m => MUSCLES[m] + ' ' + (MUSCLE_ALIAS[m] || '')), GROUPS[x?.g] || ''].join(' '));
  return q.split(/\s+/).every(w => hay.includes(w));
}
const sortedRoutines = () => [...S.routines].sort((a, b) => (a.day || 99) - (b.day || 99));

function defaults() { return { routines: [], workouts: [], active: null, customEx: [], exMeta: {}, exNotes: {}, customFoods: [], food: {}, body: [], profile: null, menuIdx: 0, settings: { rest: 90, ai: 'gemini', sound: true, countdownBeep: true } }; }
// One damaged entry (a cut-off or hand-edited backup) must not stop the app from opening: what cannot be read is left out.
function cleanState(s) {
  const arr = v => Array.isArray(v) ? v.filter(x => x != null) : [], obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const exs = l => arr(l).filter(e => e.name);
  s.workouts = arr(s.workouts).filter(w => Number.isFinite(w.startedAt) && Array.isArray(w.exercises));
  for (const w of s.workouts) {
    w.id = w.id || 'w' + w.startedAt; w.name = String(w.name || 'Buổi tập'); w.prs = arr(w.prs); if (!(w.endedAt >= w.startedAt)) w.endedAt = w.startedAt;
    w.exercises = exs(w.exercises); for (const e of w.exercises) { e.sets = arr(e.sets).filter(x => typeof x === 'object'); for (const x of e.sets) { x.w = num(x.w); x.r = num(x.r); } }
  }
  s.workouts.sort((a, b) => b.startedAt - a.startedAt);
  s.routines = arr(s.routines).filter(r => r.id && Array.isArray(r.exercises)); for (const r of s.routines) { r.name = String(r.name || 'Buổi tập'); r.exercises = exs(r.exercises); for (const e of r.exercises) e.sets = num(e.sets) || 3; }
  if (s.active && !Array.isArray(s.active.exercises)) s.active = null;
  if (s.active) { s.active.name = String(s.active.name || 'Buổi tập'); s.active.startedAt = s.active.startedAt || Date.now(); s.active.exercises = exs(s.active.exercises); for (const e of s.active.exercises) if (!(e.sets = arr(e.sets).filter(x => typeof x === 'object')).length) e.sets = [{ w: '', r: '', done: false }]; }
  if (s.profile && (typeof s.profile !== 'object' || Array.isArray(s.profile))) s.profile = null; if (s.profile && !['bulk', 'cut', 'keep'].includes(s.profile.goal)) s.profile.goal = 'keep'; s.menuIdx = Math.max(0, Math.floor(num(s.menuIdx))) || 0;
  if (s.goals) s.goals = arr(s.goals).filter(g => ['weight', 'waist', 'bf', 'lift'].includes(g.kind) && isFinite(g.target) && (g.kind !== 'lift' || g.ex));
  s.food = obj(s.food); for (const k of Object.keys(s.food)) s.food[k] = arr(s.food[k]).filter(f => typeof f === 'object').map(foodClean);
  s.body = arr(s.body).filter(b => Number.isFinite(b.t)); s.customEx = arr(s.customEx); s.customFoods = arr(s.customFoods); s.exMeta = obj(s.exMeta); s.exNotes = obj(s.exNotes);
  if (s.todos) s.todos = arr(s.todos).filter(x => x.id && x.n); if (s.spend) s.spend = arr(s.spend).filter(x => x.id && x.k && x.v > 0 && x.n); if (s.income) s.income = arr(s.income).filter(x => x.id && x.n && typeof x.k === 'string' && x.v > 0); if (s.saves) { s.saves = arr(s.saves).filter(x => x.id && x.n); for (const x of s.saves) { x.v = num(x.v); if (!/^\d{4}-\d\d-\d\d$/.test(x.d)) delete x.d; x.h = arr(x.h).filter(y => typeof y.k === 'string' && Number.isFinite(y.v)); } }
  if (s.debts) s.debts = arr(s.debts).filter(x => x.id && x.n && x.k && x.v > 0); if (s.bills) { s.bills = arr(s.bills).filter(x => x.id && x.n && x.v > 0); for (const b of s.bills) if (!(b.dom >= 1 && b.dom <= 31)) b.dom = 1; } if (s.notes) s.notes = arr(s.notes).filter(x => x.id && typeof x.x === 'string');
  if (s.focus && !(s.focus.end > 0 && s.focus.min > 0)) delete s.focus; if (s.calmLog) s.calmLog = obj(s.calmLog); if (s.focusLog) { s.focusLog = obj(s.focusLog); for (const k of Object.keys(s.focusLog)) s.focusLog[k] = arr(s.focusLog[k]).filter(x => x.min > 0); }
  if (s.weekPlan) { const p = s.weekPlan; if (!(p.ws > 0 && p.t > 0 && Array.isArray(p.l))) delete s.weekPlan; else { p.done = arr(p.done); p.d0 = num(p.d0); p.l = p.l.filter(x => x && x.id && x.day >= 1 && x.day <= 7); for (const x of p.l) if (x.exercises) { x.name = String(x.name || 'Buổi tập'); x.exercises = exs(x.exercises); for (const e of x.exercises) e.sets = num(e.sets) || 3; } } }
  if (s.weekNeed) { s.weekNeed = obj(s.weekNeed); for (const k of Object.keys(s.weekNeed)) if (!(s.weekNeed[k] >= 1)) delete s.weekNeed[k]; }
  if (s.planLog) { s.planLog = obj(s.planLog); for (const k of Object.keys(s.planLog)) if (!/^[01]{7}$/.test(s.planLog[k]?.d) || !(s.planLog[k].n >= 0)) delete s.planLog[k]; }
  if (s.oldSched) s.oldSched = arr(s.oldSched).filter(x => x.t && Array.isArray(x.l) && x.l.length && x.l.every(r => r && r.id && Array.isArray(r.exercises)));
  if (s.noEx) s.noEx = arr(s.noEx).filter(n => typeof n === 'string');
  if (s.steps) { s.steps = obj(s.steps); for (const k of Object.keys(s.steps)) if (!(s.steps[k] > 0)) delete s.steps[k]; }
  if (s.vitals) s.vitals = arr(s.vitals).filter(v => (v.k === 'hr' || v.k === 'bp' && v.d > 0) && v.v > 0 && v.t); if (s.meds) { s.meds = arr(s.meds).filter(m => m.id && m.n && Array.isArray(m.times) && m.from); for (const m of s.meds) m.dw = arr(m.dw); } if (s.labs) s.labs = arr(s.labs).filter(x => x.n && x.d && isFinite(x.v));
  if (s.medLog) { s.medLog = obj(s.medLog); for (const k of Object.keys(s.medLog)) s.medLog[k] = arr(s.medLog[k]); }
  if (s.habits) { s.habits = arr(s.habits).filter(h => h.id && h.n); for (const h of s.habits) if (h.w && !(h.w >= 1 && h.w <= 6)) delete h.w; } if (s.mood) { s.mood = obj(s.mood); for (const k of Object.keys(s.mood)) if (!s.mood[k] || typeof s.mood[k] !== 'object') delete s.mood[k]; }
  if (s.water) { s.water = obj(s.water); for (const k of Object.keys(s.water)) if (!(s.water[k] > 0)) delete s.water[k]; }
  const hm = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v), hmTo = (o, f) => { for (const k of Object.keys(o)) if (!f(o[k])) delete o[k]; return o; };
  if (s.sleep) s.sleep = hmTo(obj(s.sleep), e => { if (!e || !hm(e.bed) || !hm(e.wake)) return false; if (e.more) { e.more = arr(e.more).filter(x => hm(x.s) && hm(x.e)); if (!e.more.length) delete e.more; } return true; });
  if (s.naps) s.naps = hmTo(Object.fromEntries(Object.entries(obj(s.naps)).map(([k, l]) => [k, arr(l).filter(x => hm(x.s) && hm(x.e))])), l => l.length);
  if (s.habitLog) { s.habitLog = obj(s.habitLog); for (const k of Object.keys(s.habitLog)) s.habitLog[k] = arr(s.habitLog[k]); }
  setsClean([...(s.workouts || []), ...(s.active ? [s.active] : [])]);
  return s;
}
function hydrate(d) {
  const s = cleanState(Object.assign(defaults(), Object.fromEntries(Object.entries(d).filter(([, v]) => v !== null)))); s.settings = Object.assign(defaults().settings, d.settings);
  for (const m of Object.values(s.exMeta || {})) for (const k of ['p', 's']) if ((m[k] || []).includes('shoulders')) m[k] = [...new Set(m[k].flatMap(x => x === 'shoulders' ? ['frontDelt', 'sideDelt'] : [x]))];
  return s;
}
function load() {
  if (window.RESCUE) return defaults(); // js/rescue.js: nothing is read or written until the person has chosen
  const raw = localStorage.getItem(KEY);
  try { const d = JSON.parse(raw); if (d) return hydrate(d); } catch (e) { try { localStorage.setItem(KEY + '.bad', raw); } catch (e2) { /* full */ } } // unreadable: keep a copy, the next save writes over it
  return defaults();
}
let S = load();
function prunePhotos(photos) {
  if (!photos) return photos;
  const cut = Date.now() - 60 * 864e5;
  for (const [id, p] of Object.entries(photos)) if (p.t < cut) delete photos[id];
  return photos;
}
prunePhotos(S.photos);

// Offload heavy base64 meal thumbnails and offline queue images into IndexedDB so localStorage (~5 MB on iOS) never overflows.
const TEST = location.search === '?test' ? '-test' : ''; // the smoke tests must not touch the real photos
const MEDIA_DB = 'gymlog-media' + TEST;
function mediaOpen() {
  return new Promise((ok, bad) => {
    if (!window.indexedDB) return bad(new Error('no idb'));
    const r = indexedDB.open(MEDIA_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => bad(r.error);
  });
}
async function kvPut(key, val) {
  try {
    const db = await mediaOpen();
    await new Promise((ok, bad) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(val, key); t.oncomplete = ok; t.onerror = t.onabort = () => bad(t.error); });
    db.close(); return true;
  } catch (e) { return false; }
}
async function kvGet(key) {
  const db = await mediaOpen();
  const v = await new Promise((ok, bad) => { const t = db.transaction('kv', 'readonly'), r = t.objectStore('kv').get(key); t.oncomplete = () => ok(r.result); t.onerror = () => bad(t.error); });
  db.close(); return v;
}
let mediaLoaded = Promise.resolve(); // set at startup; export waits for it so photos are never missing from a backup
let mediaReady = !window.indexedDB;  // until the stored photos are read, saving must not write the (still empty) list over them
async function mediaLoad() {
  try {
    await mediaJob; const d = await kvGet('media'); mediaReady = true;
    if (!d) { mediaSave(); return; } mediaSig = mediaSigOf(d);
    let changed = false;
    if (d.photos && Object.keys(d.photos).length) { S.photos = prunePhotos({ ...d.photos, ...(S.photos || {}) }); changed = true; }
    if (d.mealQueue?.length) {
      const have = new Set((S.mealQueue || []).map(q => q.id));
      S.mealQueue = [...(S.mealQueue || []), ...d.mealQueue.filter(q => !have.has(q.id))].slice(-8);
      changed = true;
    }
    mediaSave(); if (changed && typeof render === 'function') render();
  } catch (e) {}
}
// written only when a picture or the queue changed, one write after the other
let mediaSig = null, mediaJob = Promise.resolve();
const mediaSigOf = d => JSON.stringify([d.photos || {}, d.mealQueue || []], (k, v) => typeof v === 'string' && v.length > 200 ? v.length : v);
function mediaSave() {
  if (!window.indexedDB || !mediaReady) return;
  const d = { photos: { ...S.photos }, mealQueue: [...(S.mealQueue || [])] }, sig = mediaSigOf(d); if (sig === mediaSig) return; mediaSig = sig;
  mediaJob = mediaJob.then(() => kvPut('media', d)).then(ok => { if (!ok && mediaSig === sig) mediaSig = null; }); // failed: the next save tries again
}

// The log itself lives in localStorage. Before it fills that (about 5 MB on iOS, two bytes a letter) it moves to IndexedDB;
// BIG_KEY marks that, so the next start reads the full copy. localStorage then keeps only a small copy without the food log:
// room is needed there for the sign-in, the AI key and an edit in progress.
const BIG_KEY = 'gymlog.big' + TEST, BIG_AT = 2e6;
let bigState = localStorage.getItem(BIG_KEY) === '1', stateReady = !bigState && !window.RESCUE, stateTxt = null, stateBusy = false, stateBad = 0, bigSlim = false;
function bigMark() {
  try { localStorage.setItem(BIG_KEY, '1'); } catch (e) { localStorage.removeItem(KEY); localStorage.setItem(BIG_KEY, '1'); }
  if (bigSlim) return; bigSlim = true; // once per start
  const txt = JSON.stringify({ workouts: S.workouts, routines: S.routines, body: S.body, profile: S.profile, settings: S.settings, customEx: S.customEx, exMeta: S.exMeta });
  try { if (txt.length > BIG_AT / 2) throw 0; localStorage.setItem(KEY, txt); } catch (e) { localStorage.removeItem(KEY); }
}
async function stateFlush() { // one write at a time, the latest text wins. '' clears the big copy
  if (stateBusy) return; stateBusy = true;
  try {
    while (stateTxt != null) {
      const txt = stateTxt; stateTxt = null;
      if (!await kvPut('state', txt || null)) { if (txt) toast('⚠️ Không lưu được dữ liệu'); continue; }
      if (bigState && txt) { bigMark(); revMark(); }
    }
  } finally { stateBusy = false; }
}
// The app open in two tabs: every save leaves a mark, and the other tab takes the new data over before it can write its old one
const REV_KEY = 'gymlog.rev' + TEST;
let revMine = localStorage.getItem(REV_KEY) || '', revBusy = false, revDraw = false; // revDraw: showing what the other tab wrote. Drawing can save by itself (the partner grows), and that would put this copy over a newer one
function revMark() { revMine = uid() + Date.now().toString(36); try { localStorage.setItem(REV_KEY, revMine); } catch (e) { /* full */ } }
async function revTake() {
  const r = localStorage.getItem(REV_KEY) || ''; if (!r || r === revMine || revBusy || !stateReady || stateBusy || window.RESCUE) return false;
  revBusy = true;
  try {
    const big = localStorage.getItem(BIG_KEY) === '1', txt = big ? await kvGet('state') : localStorage.getItem(KEY); if (!txt) return false;
    const { photos, mealQueue } = S; S = { ...hydrate(JSON.parse(txt)), photos: photos || {}, mealQueue: mealQueue || [] }; bigState = big; revMine = r;
    restEnd = S.active?.restEnd || 0; restTotal = S.active?.restTotal || S.settings.rest; if (!TEST) cloudReload(); revDraw = true; try { render(); } finally { revDraw = false; }
    const m = await kvGet('media').catch(() => null), more = m?.photos && Object.keys(m.photos).some(k => !S.photos[k]); if (more) { S.photos = prunePhotos({ ...m.photos, ...S.photos }); revDraw = true; try { render(); } finally { revDraw = false; } } return true; // meal pictures taken in the other tab
  } catch (e) { return false; } finally { revBusy = false; }
}
window.addEventListener('storage', e => { if (e.key === REV_KEY) revTake(); else if (!TEST && e.key === 'gymlog.account') cloudReload(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') revTake(); });
async function stateLoad() {
  if (stateReady || window.RESCUE) return;
  for (let i = 0; ; i++) try {
    const txt = await kvGet('state');
    if (txt) S = hydrate(JSON.parse(txt));
    else if (typeof cloud === 'object' && cloud.token) { cloud.seq = 0; cloud.snap = {}; cloudSave(); } // the full copy is gone: take everything from the account again, never report the missing records as deleted
    if (txt) { restEnd = S.active?.restEnd || 0; restTotal = S.active?.restTotal || S.settings.rest; } else toast('⚠️ Mất một phần dữ liệu trong máy. Lấy lại ở Cài đặt, mục Sao lưu.', 9000);
    stateReady = true; stateBad = 0; render(); return;
  } catch (e) { if (i < 3) { await new Promise(r => setTimeout(r, 300 * (i + 1))); continue; } stateBad = 1; stateWarn(); return; } // keep stateReady off: nothing may overwrite the full copy
}
function stateWarn() { if (Date.now() - stateBad < 15e3) return; stateBad = Date.now(); toast('⚠️ Chưa đọc được dữ liệu nên chưa lưu được gì. Đóng app rồi mở lại.', 8000); }
function writeState() {
  if (revDraw) return;
  if (stateReady && document.hidden && (localStorage.getItem(REV_KEY) || revMine) !== revMine) { revTake(); return; } // out of sight and behind: nobody is typing here, take the newer data instead
  if (!stateReady) { if (stateBad) stateWarn(); return; }
  const { photos, mealQueue, ...slim } = S, txt = JSON.stringify(window.indexedDB ? slim : S);
  try {
    if (window.indexedDB && txt.length > (bigState ? BIG_AT * .8 : BIG_AT)) throw 0; // no going back and forth at the edge
    localStorage.setItem(KEY, txt); revMark();
    if (bigState) { bigState = bigSlim = false; localStorage.removeItem(BIG_KEY); stateTxt = ''; stateFlush(); } // fits again, e.g. after deleting everything
  } catch (e) {
    if (window.indexedDB) { bigState = true; stateTxt = txt; stateFlush(); } else toast('⚠️ Không lưu được dữ liệu');
  }
}
function save() {
  if (typeof planNote === 'function') planNote();
  prunePhotos(S.photos); mediaSave(); writeState();
  if (typeof queueBadges === 'function') queueBadges();
  if (typeof syncSoon === 'function') syncSoon();
}
// Copies kept on this phone: one a day for a week, plus one right before an import or a return to an older copy.
// They help against a wrong tap or a wrong file, not against deleting the app. Meal photos are left out
const SNAPS = 'snaps', hasLog = s => !!(s.workouts?.length || s.routines?.length || s.body?.length || Object.keys(s.food || {}).length || ['vitals', 'meds', 'labs', 'todos', 'spend', 'notes', 'habits'].some(q => s[q]?.length) || Object.keys(s.mood || {}).length);
let snapJob = Promise.resolve();
const snapList = async () => { try { return await kvGet(SNAPS) || []; } catch (e) { return []; } };
function snapTake(why = '') { // why: '' the daily one
  if (!window.indexedDB || !stateReady || !hasLog(S)) return Promise.resolve(false);
  const { photos, mealQueue, ...slim } = S, x = { t: Date.now(), why, n: S.workouts.length, txt: JSON.stringify(slim) };
  return snapJob = snapJob.catch(() => {}).then(async () => {
    const l = await kvGet(SNAPS) || []; if (!why && l.some(q => !q.why && dayKey(q.t) === dayKey(x.t))) return false; // an unreadable list throws: it is never written over
    const all = [x, ...l]; return kvPut(SNAPS, [...all.filter(q => !q.why).slice(0, 7), ...all.filter(q => q.why).slice(0, 2)].sort((a, b) => b.t - a.t));
  }).catch(() => false);
}
async function snapBack(t) {
  const x = (await snapList()).find(q => q.t === t); if (!x) { toast('Không còn bản lưu này'); return false; }
  let d; try { d = hydrate(JSON.parse(x.txt)); } catch (e) { toast('Bản lưu bị hỏng'); return false; }
  if (hasLog(S) && !await snapTake('Trước khi quay lại')) { toast('Chưa giữ được bản hiện tại nên chưa quay lại', 4000); return false; }
  const { photos, mealQueue } = S; S = { ...d, photos: photos || {}, mealQueue: mealQueue || [], active: null }; restEnd = 0; save(); return true;
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

let tab = 'workout', openId = null, progEx = null, draft = null, sheetOnClose = null, pickCb = null;
let restEnd = S.active?.restEnd || 0, restTotal = S.active?.restTotal || S.settings.rest;

function lastSets(name, skip) { // skip(workout): sessions to pass over
  for (const w of S.workouts) {
    if (skip?.(w)) continue;
    // While editing a saved workout, "last time" means the session before it.
    if (tab === 'edit' && editW && (w.id === editW.id || w.startedAt >= editW.startedAt)) continue;
    const ex = w.exercises.find(e => e.name === name);
    if (ex && ex.sets.length) { const ws = workSets(ex.sets); return ws.length ? ws : ex.sets; }
  }
  return null;
}
// PR = heavier than every earlier session of that exercise. Recomputed after edits/deletes/imports.
function recomputePRs() {
  const best = {};
  for (const w of [...S.workouts].sort((a, b) => a.startedAt - b.startedAt)) {
    w.prs = [];
    for (const e of w.exercises) {
      if (isCardio(e.name) || isTimed(e.name)) continue;
      const ws = workSets(e.sets); if (!ws.length) continue;
      const m = Math.max(...ws.map(s => num(s.w)));
      if (best[e.name] > 0 && m > best[e.name]) w.prs.push(e.name);
      best[e.name] = Math.max(best[e.name] || 0, m);
    }
  }
}
let editW = null, editOrig = '', pendingImport = null, routineOffer = null;
const target = () => tab === 'edit' ? editW : S.active; // workout the set editor is working on
function bestOf(name) {
  let maxW = 0, best = 0;
  for (const w of S.workouts) for (const e of w.exercises) if (e.name === name) for (const s of workSets(e.sets)) { maxW = Math.max(maxW, s.w); best = Math.max(best, e1rm(s.w, s.r)); }
  return { maxW, best };
}
function allExercises() {
  const set = new Set([...DEFAULT_EX, ...S.customEx]);
  S.workouts.forEach(w => w.exercises.forEach(e => set.add(e.name)));
  S.routines.forEach(r => r.exercises.forEach(e => set.add(e.name)));
  return [...set].sort((a, b) => a.localeCompare(b));
}
const getEx = name => EX_MAP[name] || (S.exMeta[name] ? { name, steps: [], tips: [], s: [], ...S.exMeta[name] } : null);

const exImg = (name, k) => EX_MAP[name] && !NO_IMG.includes(name) ? `img/ex/${exSlug(name)}-${k}.jpg` : null;
function exThumb(name) {
  const src = exImg(name, 0);
  return `<div class="thumb">${src ? `<img src="${src}" alt="" loading="lazy">` : `<span class="thumb-ph">${ic('barbell')}</span>`}</div>`;
}
function lastDoneH(name) { const w = S.workouts.find(w => w.exercises.some(e => e.name === name)); return w ? (Date.now() - w.endedAt) / 36e5 : null; }
const fmtSet = (s, name) => name && isCardio(name) ? `${s.r} phút${s.w ? ' · ' + fmtNum(s.w) + ' km' : ''}` : name && isTimed(name) ? `${s.r} giây${s.w ? ' · ' + fmtNum(kgShow(name, s.w)) + ' ' + wUnit(name) : ''}` : s.w ? `${fmtNum(name ? kgShow(name, s.w) : s.w)}${name && isLb(name) ? ' lb' : ''}×${s.r}` : `${s.r} reps`;
const agoText = h => h == null ? 'Chưa tập' : h < 1 ? 'Vừa tập' : h < 24 ? `${Math.round(h)} giờ trước` : `${Math.floor(h / 24)} ngày trước`;

/* ---------- recovery model ----------
   Each set loads its primary muscles by 1 and secondary by 0.5.
   ~6 hard sets fully fatigue a muscle; fatigue decays linearly over RECOVERY_H. */
// keys: muscles to report; parts(exercise) -> { muscle: share of a set }; hours(muscle) -> time to recover fully
function recoveryOf(keys, parts, hours, now = Date.now(), list = S.workouts) {
  const fat = Object.fromEntries(keys.map(m => [m, 0])), last = {}, far = Math.max(...keys.map(hours)), seen = {}; // past the longest recovery a workout only tells when a muscle was last trained
  for (const w of list) {
    const h = (now - (w.endedAt || w.startedAt)) / 36e5, load = {};
    for (const e of w.exercises) {
      if (h > far && seen[e.name] <= h) continue;
      const n = workSets(e.sets).length; if (!n) continue; if (!(seen[e.name] <= h)) seen[e.name] = h;
      for (const [m, v] of Object.entries(parts(e.name))) load[m] = (load[m] || 0) + n * v;
    }
    for (const m in load) {
      // heavier session -> longer recovery: fatigue recovers at 1/hours per hour
      const left = Math.min(1, load[m] / 6) - h / hours(m);
      if (left > 0) fat[m] += left;
      if (last[m] == null || h < last[m]) last[m] = h;
    }
  }
  return Object.fromEntries(keys.map(m => { const f = Math.min(1, fat[m]); return [m, { pct: Math.round((1 - f) * 100), hoursLeft: f > 0 ? Math.ceil(f * hours(m)) : 0, lastH: last[m] }]; }));
}
const bigParts = name => { const x = getEx(name), o = {}; (x?.s || []).forEach(m => o[m] = .5); (x?.p || []).forEach(m => o[m] = 1); return o; };
const recovery = (now, list) => recoveryOf(Object.keys(MUSCLES), bigParts, m => RECOVERY_H[m], now, list);
const recColor = p => p >= 85 ? '#3d82ff' : p >= 50 ? '#ffc53d' : '#ff4d4f';

let toastT;
let toastUndo = null;
// undo: function that puts back what was just deleted; shows a button in the toast
function toast(msg, ms = 2400, undo = null) { const t = $('#toast'); t.textContent = msg; toastUndo = undo; t.classList.toggle('act', !!undo);
  if (undo) t.insertAdjacentHTML('beforeend', '<button data-act="undo">Hoàn tác</button>'); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('show', 'act'); toastUndo = null; }, undo ? 6000 : ms); }
// take one record out of a list in S, with a way back. list() is read again on undo because a sync may replace it.
function dropUndo(list, i, msg, after = () => {}) {
  if (i < 0) return; const [x] = list().splice(i, 1), done = () => { after(); save(); render(); };
  done(); toast(msg, 6000, () => { const l = list(); l.splice(Math.min(i, l.length), 0, x); done(); });
}

const TIPS = {
  tier: ['Hạng', '<b>Sắt → Đồng → Bạc → Vàng → Bạch kim → Kim cương</b>, mỗi hạng 3 bậc.<br><br>Tính từ mức tạ tốt nhất 6 tháng qua so với cân nặng của bạn, theo mốc của người tập cùng giới (nguồn: strengthlevel.com). Mỗi cơ lấy bài mạnh nhất. Hạng cả người là trung bình các cơ đã có hạng. Máy mỗi phòng nặng nhẹ khác nhau nên chỉ để tham khảo.'],
  level: ['Cấp', 'Mỗi buổi tập được 100 điểm, mỗi kỷ lục 50 điểm, mỗi huy hiệu 100 điểm.'],
  sets: ['Số hiệp mỗi tuần', 'Mỗi hiệp tính cho <b>cơ chính</b> 1 hiệp, cho <b>cơ phụ</b> ½ hiệp (VD đẩy ngực: ngực 1, vai trước và tay sau ½).<br><br>Khoảng khuyến nghị để tăng cơ: dưới mức thấp thì cơ lớn chậm, trên mức cao thì dễ quá tải.<br><br>Cơ thể chia thành 32 cơ nhỏ. App đoán bài đánh vào cơ nhỏ nào theo góc và kiểu động tác, nên đây là ước tính.<br><br>Số của từng cơ nhỏ là ước tính theo góc và kiểu động tác: bài trúng cơ tính 1 hiệp, bài chỉ hỗ trợ tính ít hơn.'],
  up: ['Cơ mạnh lên', 'So 1RM ước tính của 3 buổi gần nhất với các buổi trước đó trong 8 tuần, theo những bài lấy cơ này làm cơ chính. Buổi nhẹ và tuần giảm tải không tính. Đây là sức, không phải số đo cơ to lên.'],
  rec: ['Bản đồ cơ', '% hồi phục là ước tính từ số hiệp đã tập: cơ lớn hồi khoảng 72 giờ, cơ nhỏ khoảng 48 giờ. Không phải số đo thật, hãy nghe thêm cảm giác cơ thể.'],
  comp: ['Khối nạc và % mỡ', '% mỡ tính bằng thước dây theo công thức Hải quân Mỹ (chiều cao, vòng cổ, vòng bụng; nữ thêm vòng hông). AI cũng ước lượng % mỡ từ ảnh body hằng tuần để đối chiếu.<br><br>Khối nạc = cân nặng × (1 − % mỡ). Giảm cân mà khối nạc giữ nguyên là đang mất mỡ, không mất cơ.'],
  big3: ['Big 3', 'Mức sức mạnh = 1RM ước tính (từ các hiệp đã tập) chia cho cân nặng, so với bảng chuẩn phổ biến: Mới tập → Cơ bản → Trung bình → Khá → Giỏi.'],
  ai: ['AI', 'Dùng để chụp bữa ăn tính calo, nhận món trên mâm, chấm buổi tập, chấm ngày và chấm ảnh body.<br><br><b>Gemini</b> (miễn phí): vào <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:var(--accent)">aistudio.google.com</a> → Get API key → Create API key. Key bắt đầu bằng AQ. hoặc AIza. Gói miễn phí giới hạn số lượt mỗi phút và mỗi ngày.<br><br><b>Claude</b>: tạo key tại <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener" style="color:var(--accent)">console.anthropic.com</a> (cần nạp trước).<br><br>Key chỉ lưu trên máy này, không nằm trong file sao lưu.'],
  sleep: ['Giấc ngủ', 'Mỗi sáng trang chủ có nút ghi giờ ngủ, giờ dậy. Giấc ngủ chiếm 15/100 điểm ngày; ngủ dưới 6 tiếng thì màn hình tập cảnh báo giữ mức tạ.<br><br>Ngủ trưa: bấm Ngủ trưa ở mục Giấc ngủ (trang Cơ thể). Tối đa 90 phút mỗi ngày được cộng vào giờ ngủ; ngủ 20–30 phút trước 15 giờ là tốt nhất.<br><br>Muốn được nhắc đi ngủ: tạo một tự động hóa trong app Phím tắt (xem mục Nhắc ghi chép), đặt trước giờ ngủ 30 phút.'],
  backup: ['Sao lưu', 'Dữ liệu chỉ nằm trên iPhone này. <b style="color:var(--warn)">Xóa app khỏi màn hình chính là mất toàn bộ dữ liệu.</b> Sao lưu mỗi tuần: Xuất dữ liệu → Lưu vào Tệp → iCloud Drive.'],
  body: ['Cách đo', 'Cân buổi sáng sau khi đi vệ sinh, trước khi ăn.<br>Vòng bụng: ngang rốn, thở ra bình thường, 2 tuần một lần.<br>Vòng cổ: ngay dưới yết hầu. Có vòng cổ thì app tính được % mỡ (Thêm → Hồ sơ).'],
  photo: ['Ảnh body', 'Chụp 3 tư thế (trước, nghiêng, sau) mỗi tuần, cùng chỗ, cùng ánh sáng, cùng giờ (sáng, trước khi ăn).<br><br>Chọn ảnh xong được xem lại trước khi lưu. Mỗi ảnh lưu xong là AI chấm ngay, khắt khe, so với ảnh đầu tiên và ảnh gần nhất cùng tư thế; ảnh xấu thì bắt chụp lại.<br><br>Ảnh được mã hóa bằng mật khẩu kho. Kho ảnh không nằm trong file sao lưu thường: dùng nút Xuất kho ảnh.'],
  menu: ['Thực đơn mẫu', 'Định lượng tính theo đồ đã nấu chín, chỉ để tham khảo. Đổi món tương đương được: ức gà ↔ cá ↔ thịt bò nạc, cơm ↔ bún ↔ khoai. Có bệnh lý thì hỏi chuyên gia dinh dưỡng.'],
};
const tip = k => `<button class="tip" data-act="tip" data-k="${k}" aria-label="Giải thích">${ic('info')}</button>`;
const exVi = name => EX_VI[name] || (getEx(name)?.p || []).map(m => MUSCLES[m]).join(', ');
const exPic = name => { const src = exImg(name, 0); return src ? `<img src="${src}" alt="" loading="lazy">` : `<span class="exm-ph">${esc((exVi(name).split(',')[0] || name).slice(0, 14))}</span>`; };
function exTag(name, extra = '') {
  return `<span class="exm">${exPic(name)}
    <span class="exm-t"><b>${esc(exTitle(name))}</b>${exVi(name) ? `<small>${esc(name)}</small>` : ''}${extra}</span></span>`;
}
const exLoad = n => EX_LOAD[n] || S.exMeta?.[n]?.load;
const isBodyEx = n => exLoad(n) === 'body';
const exTitle = n => EX_VI[n] || n;
function exThumbSm(name) { const src = exImg(name, 0); return src ? `<img src="${src}" alt="" loading="lazy">` : `<span class="ph">${ic('barbell')}</span>`; }
const scoreCol = s => s >= 70 ? 'var(--ok)' : s >= 50 ? 'var(--warn)' : 'var(--danger)';
let chartN = 0;
// Smooth curve through the points that never rises or dips between two of them (monotone cubic)
function smoothPath(p) {
  const f = v => v.toFixed(1), n = p.length;
  if (n < 3) return p.map(([x, y], i) => (i ? 'L' : 'M') + f(x) + ',' + f(y)).join('');
  const dx = i => p[i + 1][0] - p[i][0] || 1e-6, k = i => (p[i + 1][1] - p[i][1]) / dx(i);
  const m = p.map((_, i) => { if (!i) return k(0); if (i === n - 1) return k(n - 2); const a = k(i - 1), b = k(i), u = dx(i - 1), v = dx(i); return a * b <= 0 ? 0 : 3 * (u + v) / ((2 * v + u) / a + (v + 2 * u) / b); });
  return 'M' + f(p[0][0]) + ',' + f(p[0][1]) + p.slice(1).map(([x, y], i) => { const h = dx(i) / 3; return `C${f(p[i][0] + h)},${f(p[i][1] + m[i] * h)} ${f(x - h)},${f(y - m[i + 1] * h)} ${f(x)},${f(y)}`; }).join('');
}
const parseReps = s => { const m = String(s || '').match(/(\d+)\s*[–-]\s*(\d+)/) || String(s || '').match(/(\d+)/); return m ? [+m[1], +(m[2] || m[1])] : null; };
const LOWER = ['quads', 'hamstrings', 'glutes', 'adductors', 'lowerBack'];
const weightStep = name => (getEx(name)?.p || []).some(m => LOWER.includes(m)) ? 5 : 2.5;
function prevSession(name, before) {
  const w = S.workouts.find(w => w.startedAt < before && w.exercises.some(e => e.name === name));
  return w && w.exercises.find(e => e.name === name);
}
const obj = (props, req = Object.keys(props)) => ({ type: 'object', properties: props, required: req, additionalProperties: false });
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hhmm = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
const TET = '2027-02-06'; // default goal date
const goalDeadline = () => ({ date: S.settings?.goalDate || TET, label: (S.settings?.goalLabel || 'Tết').trim() || 'Tết' });
// a jump of 8% or more within a month is most likely a typo
function oddBody(k, v, t = Date.now()) {
  const p = bodyLog().filter(b => b[k] && Math.abs(b.t - t) < 30 * 864e5 && dayKey(b.t) !== dayKey(t)).pop(), u = k === 'w' ? 'kg' : 'cm';
  return !!p && Math.abs(v - p[k]) / p[k] >= .08 && !confirm(`${fmtNum(v)} ${u}, lần trước ${fmtNum(p[k])} ${u}. Có đúng không?`);
}
const bodyLog = () => [...(S.body || [])].sort((a, b) => a.t - b.t);
const daysAgo = t => t ? Math.floor((Date.now() - t) / 864e5) : null;
const fmtSigned = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + fmtNum(Math.abs(Math.round(v * 100) / 100));
const dowOf = t => (new Date(t).getDay() + 6) % 7 + 1; // 1 = Monday … 7 = Sunday
const weekStart = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
const DOW_VI = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const dayStart = k => new Date(k + 'T00:00').getTime();
// The day that food, water, habits and pills belong to: until 4 in the morning it is still the evening before, unless the night's sleep is already logged
const logDay = () => { const k = dayKey(); return new Date().getHours() < 4 && !S.sleep?.[k] ? addDays(k, -1) : k; };
const addDays = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return dayKey(d); };
const dayLabel = k => k === dayKey() ? 'Hôm nay' : k === addDays(dayKey(), -1) ? 'Hôm qua' : new Date(k + 'T12:00').toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' });
function openSheet(html, onClose) { $('#sheetPanel').innerHTML = html; $('#sheet').hidden = false; sheetOnClose = onClose || null; heroFill(); aftPaint(); }
// Hands a file to the share sheet; if that is missing or refused (too long after the tap), it is saved as a download.
// Returns false when the user closed the share sheet.
async function shareFile(file, title) {
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], ...(title ? { title } : {}) }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); return true;
}
function closeSheet() { $('#sheet').hidden = true; const f = sheetOnClose; sheetOnClose = null; if (f) f(); }
