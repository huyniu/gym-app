// AI coach chat, AI meal ideas and weekly meal plan, forecast to the goal date, HIIT timer, post-workout stretches,
// voice set logging, 3D muscle recovery map.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const say = (t, rate = 1.1) => { if (S.settings.sound === false || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'vi-VN'; u.rate = rate; speechSynthesis.speak(u); } catch (e) {} };
const nl2br = s => esc(s).replace(/\n/g, '<br>');
const round1 = v => Math.round(v * 10) / 10;

/* ===================== AI coach chat: answers from the person's own data ===================== */
function coachContext() {
  const p = S.profile, t = p ? targets(p) : null, now = Date.now(), W = 7 * 864e5;
  const ws8 = S.workouts.filter(w => w.startedAt > now - 8 * W);
  const perWeek = Array.from({ length: 8 }, (_, i) => ws8.filter(w => w.startedAt > now - (i + 1) * W && w.startedAt <= now - i * W).length).reverse();
  const lifts = {};
  for (const w of [...ws8].reverse()) for (const e of w.exercises) if (!isCardio(e.name) && !isTimed(e.name)) {
    const b = Math.max(0, ...workSets(e.sets).map(s => e1rm(num(s.w), num(s.r)))); if (!b) continue;
    (lifts[e.name] = lifts[e.name] || []).push([dayKey(w.startedAt), round1(b)]);
  }
  const days7 = [1, 2, 3, 4, 5, 6, 7].map(i => addDays(dayKey(), -i)), fed = days7.filter(k => (S.food[k] || []).length);
  const nights = days7.filter(k => S.sleep?.[k]);
  const rec = recovery(), pj = tetProjection(), cw = cycleNow();
  return {
    today: dayKey(), goalDate: goalDeadline().date, goalLabel: goalDeadline().label,
    profile: p ? { sex: p.sex, age: p.age, heightCm: p.height, weightKg: p.weight, goal: GOALS[p.goal][0], kcalTarget: t.kcal, proteinTarget: t.protein } : null,
    workoutsPerWeekLast8: perWeek, plannedPerWeek: schedSeq().length,
    lifts: Object.fromEntries(Object.entries(lifts).sort((a, b) => b[1].length - a[1].length).slice(0, 10).map(([n, v]) => [n, v.slice(-8)])),
    lastWorkouts: S.workouts.slice(0, 5).map(w => ({ day: dayKey(w.startedAt), name: w.name, minutes: Math.round((w.endedAt - w.startedAt) / 6e4),
      exercises: w.exercises.map(e => `${e.name}: ${workSets(e.sets).map(s => isCardio(e.name) ? `${s.r} phút` : `${num(s.w) ? num(s.w) + 'kg×' : ''}${s.r}${s.rir != null ? ` (dư ${s.rir})` : ''}`).join(', ')}`) })),
    setsPerMuscleLast7: weeklySets(now), recoveryPct: Object.fromEntries(Object.entries(rec).filter(([, r]) => r.lastH != null).map(([m, r]) => [MUSCLES[m], r.pct])),
    weight: { trend7d: weightTrend(), projectionAtGoal: pj ? { kg: round1(pj.at), perWeek: round1(pj.perWeek) } : null, last: bodyLog().filter(b => b.w).slice(-5).map(b => [dayKey(b.t), b.w]) },
    food7d: fed.length ? { daysLogged: fed.length, avgKcal: Math.round(fed.reduce((a, k) => a + dayTotals(k).kcal, 0) / fed.length), avgProtein: Math.round(fed.reduce((a, k) => a + dayTotals(k).p, 0) / fed.length) } : 'không ghi',
    sleep7d: nights.length ? { nights: nights.length, avgHours: round1(nights.reduce((a, k) => a + sleepMin(S.sleep[k]), 0) / nights.length / 60) } : 'không ghi',
    pain: painNow(), cycle: cw ? `${cw.p[0]}, tuần ${cw.i + 1}/${cw.n}` : null, deload: deloadOn(),
  };
}
const COACH_Q = ['Sao bài chính của mình chững lại?', 'Tuần này tập đủ chưa, thiếu nhóm cơ nào?', 'Với nhịp này có kịp mục tiêu Tết không?', 'Hôm nay nên tập gì?'];
let coachBusy = false;
function openCoach() {
  const msgs = S.chat || [];
  openSheet(`<div class="sheet-h"><h3>HLV AI</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="chat" id="chatBox">${msgs.length ? msgs.map(m => `<div class="msg ${m.r}">${nl2br(m.x)}</div>`).join('')
      : '<div class="muted small" style="margin-bottom:8px">Hỏi bất cứ điều gì về tập luyện, ăn uống, ngủ. HLV đọc nhật ký của bạn (8 tuần tập, 7 ngày ăn và ngủ, cân nặng) để trả lời bằng số liệu thật.</div>'}</div>
    <div class="chips wrap" style="margin:8px 0">${COACH_Q.map((q, i) => `<button class="chip" data-act="coachAsk" data-i="${i}">${esc(q)}</button>`).join('')}</div>
    <div class="chat-in"><textarea id="chatQ" rows="2" placeholder="Hỏi HLV…"></textarea><button class="btn primary" data-act="coachSend" aria-label="Gửi">${ic('up')}</button></div>
    ${msgs.length ? '<button class="text-btn" data-act="coachClear">Xóa cuộc trò chuyện</button>' : ''}`);
  const b = $('#chatBox'); if (b) b.scrollTop = b.scrollHeight;
}
async function coachSend(q) {
  q = (q || '').trim(); if (!q || coachBusy) return;
  if (!hasKey()) { toast('Cần nhập key AI trong Cài đặt trước'); return; }
  coachBusy = true; S.chat = [...(S.chat || []), { r: 'u', x: q, t: Date.now() }].slice(-30); save(); openCoach();
  const box = $('#chatBox'), out = document.createElement('div'); out.className = 'msg a'; out.innerHTML = `<span class="muted">${ic('refresh')} Đang đọc nhật ký của bạn…</span>`; box?.appendChild(out); if (box) box.scrollTop = box.scrollHeight;
  try {
    const hist = (S.chat || []).slice(-9, -1).map(m => `${m.r === 'u' ? 'Người tập' : 'HLV'}: ${m.x}`).join('\n');
    const r = await askAI({
      system: 'Bạn là huấn luyện viên thể hình riêng, nói tiếng Việt, thẳng thắn và ngắn gọn. Trả lời DỰA TRÊN dữ liệu JSON của người tập kèm theo: nêu số liệu cụ thể (mức tạ, số buổi, số hiệp, cân nặng, calo) làm căn cứ. ' +
        'Nếu dữ liệu không đủ để kết luận thì nói rõ thiếu gì. Tối đa khoảng 150 từ, có thể xuống dòng và gạch đầu dòng bằng "- ". Không chẩn đoán y tế; đau nhói hoặc chấn thương thì khuyên đi khám. ' +
        'Không khuyên thuốc, chất cấm, nhịn ăn hay ăn dưới mức calo mục tiêu.',
      content: [{ text: `Dữ liệu: ${JSON.stringify(coachContext())}` }, ...(hist ? [{ text: 'Trò chuyện trước:\n' + hist }] : []), { text: 'Câu hỏi: ' + q }],
      schema: obj({ answer: { type: 'string' } }), think: 'LOW', maxTokens: 3000,
      onPartial: txt => { const p = partialJSON(txt); if (p?.answer) { out.innerHTML = nl2br(p.answer); if (box) box.scrollTop = box.scrollHeight; } },
    });
    S.chat = [...S.chat, { r: 'a', x: String(r.answer || '').trim() || 'Không có câu trả lời', t: Date.now() }].slice(-30); save();
  } catch (e) { out.innerHTML = `<span style="color:var(--danger)">${esc(e.message)}</span>`; coachBusy = false; return; }
  coachBusy = false; if ($('#chatBox')) openCoach();
}

/* ===================== AI meal ideas from what is in the fridge ===================== */
const IDEA_SCHEMA = obj({ dishes: { type: 'array', items: obj({ name: { type: 'string' }, why: { type: 'string' }, minutes: { type: 'integer' },
  ingredients: { type: 'array', items: obj({ name: { type: 'string' }, g: { type: 'integer' } }) }, steps: { type: 'array', items: { type: 'string' } },
  kcal: { type: 'integer' }, p: { type: 'integer' }, c: { type: 'integer' }, f: { type: 'integer' } }) } });
let ideas = { q: '', img: null, res: null, busy: false };
function leftToday() { const p = S.profile; if (!p) return null; const t = targets(p), d = dayTotals(dayKey()); return { kcal: Math.max(0, Math.round(t.kcal - d.kcal)), p: Math.max(0, Math.round(t.protein - d.p)) }; }
function openIdeas() {
  const l = leftToday();
  openSheet(`<div class="sheet-h"><h3>Nấu gì từ đồ có sẵn?</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small" style="margin-bottom:8px">${l ? `Hôm nay còn <b style="color:var(--text)">${fmtNum(l.kcal)} kcal</b> và <b style="color:var(--text)">${l.p} g đạm</b>. AI gợi ý món vừa khoảng này.` : 'Nhập thông tin ở tab Thực đơn để AI tính đúng phần còn lại trong ngày.'}</div>
    <textarea id="ideaQ" rows="2" placeholder="trứng, ức gà, cơm nguội, cà chua, hành">${esc(ideas.q)}</textarea>
    <div class="row gap mt"><label class="btn grow" style="justify-content:center">${ic('camera')} ${ideas.img ? 'Đã có ảnh tủ lạnh' : 'Chụp tủ lạnh'}<input type="file" accept="image/*" capture="environment" id="ideaPh" hidden></label>
      <button class="btn primary grow" data-act="ideaRun" ${ideas.busy ? 'disabled' : ''}>${ic('bolt')} Gợi ý món</button></div>
    <div id="ideaBox">${ideas.res ? ideasHtml(ideas.res) : ''}</div>`);
  $('#ideaPh')?.addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f);
    try { ideas.img = b64(await (await resizeJpeg(u, 768, .8)).arrayBuffer()); } catch (err) { toast(err.message); } URL.revokeObjectURL(u); ideas.q = $('#ideaQ')?.value || ideas.q; openIdeas(); });
}
const ideasHtml = r => (r.dishes || []).map((d, i) => `<div class="card idea"><div class="row gap"><b class="grow">${esc(d.name)}</b><span class="muted small">${d.minutes || '?'} phút</span></div>
    <div class="small" style="margin:4px 0">${fmtNum(d.kcal)} kcal · <b>${d.p} g đạm</b> · ${d.c} g bột · ${d.f} g béo</div>
    <div class="muted small">${esc(d.why)}</div>
    <div class="small mt">${(d.ingredients || []).map(x => `${esc(x.name)} ${x.g}g`).join(' · ')}</div>
    <ol class="steps small" style="font-size:13px;margin:6px 0 8px">${(d.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <button class="btn" data-act="ideaEat" data-i="${i}">${ic('check')} Đã ăn món này</button></div>`).join('') + aiStamp();
async function ideaRun() {
  if (!hasKey()) { toast('Cần nhập key AI trong Cài đặt trước'); return; }
  ideas.q = ($('#ideaQ')?.value || '').trim();
  if (!ideas.q && !ideas.img) { toast('Gõ vài nguyên liệu hoặc chụp tủ lạnh'); return; }
  ideas.busy = true; const box = $('#ideaBox'); if (box) box.innerHTML = `<div class="empty">${ic('refresh')} AI đang nghĩ món… <span class="ai-sec" data-t0="${Date.now()}"></span></div>`;
  const l = leftToday(), p = S.profile;
  try {
    const r = await askAI({
      system: 'Bạn là đầu bếp kiêm chuyên gia dinh dưỡng cho người tập gym, viết tiếng Việt. Gợi ý đúng 3 món nấu được từ nguyên liệu người dùng có (ảnh tủ lạnh và/hoặc danh sách), ưu tiên món Việt quen thuộc, ' +
        'được thêm gia vị cơ bản (muối, nước mắm, dầu, hành tỏi). Mỗi món là 1 phần ăn cho 1 người, gần với phần calo và đạm còn lại trong ngày (remaining) nếu có, ưu tiên nhiều đạm. ' +
        'ingredients: gam sống từng thứ; kcal, p, c, f là của cả phần ăn, tính thực tế. steps: 3–5 bước ngắn. why: 1 câu vì sao hợp mục tiêu. Không dùng nguyên liệu người dùng không có, trừ gia vị cơ bản.',
      content: [...(ideas.img ? [{ image: ideas.img }] : []), { text: JSON.stringify({ have: ideas.q || '(xem ảnh)', remaining: l, goal: p ? GOALS[p.goal][0] : null }) }],
      schema: IDEA_SCHEMA, think: 'LOW', maxTokens: 4000, media: 'MEDIA_RESOLUTION_MEDIUM',
    });
    ideas.res = r; if ($('#ideaBox')) $('#ideaBox').innerHTML = ideasHtml(r);
  } catch (e) { if ($('#ideaBox')) $('#ideaBox').innerHTML = `<div class="muted small" style="color:var(--danger);margin:10px 0">${esc(e.message)}</div>`; }
  ideas.busy = false;
}
function ideaEat(i) {
  const d = ideas.res?.dishes?.[i]; if (!d) return;
  slot = newSlot(dayKey()); foodDay = dayKey();
  addFood([{ name: d.name, g: (d.ingredients || []).reduce((a, x) => a + (x.g || 0), 0), kcal: d.kcal, p: d.p, c: d.c, f: d.f, src: 'ai' }]);
  slot = null; closeSheet(); render(); toast(`Đã ghi ${d.name} · ${fmtNum(d.kcal)} kcal`);
}

/* ===================== AI weekly meal plan with its own shopping list ===================== */
const PLAN_STYLES = [['viet', 'Cơm nhà kiểu Việt'], ['quick', 'Ít nấu, nhanh gọn'], ['cheap', 'Tiết kiệm']];
const MP_MEAL = obj({ meal: { type: 'string' }, name: { type: 'string' }, items: { type: 'array', items: obj({ name: { type: 'string' }, g: { type: 'integer' } }) },
  kcal: { type: 'integer' }, p: { type: 'integer' }, c: { type: 'integer' }, f: { type: 'integer' } });
const MEALPLAN_SCHEMA = obj({
  days: { type: 'array', items: obj({ day: { type: 'string' }, meals: { type: 'array', items: MP_MEAL } }) },
  grocery: { type: 'array', items: obj({ name: { type: 'string' }, qty: { type: 'string' } }) }, note: { type: 'string' },
});
let mpDraft = { style: 'viet', meals: 4, day: 0, busy: false };
function openMealPlan() {
  const mp = S.mealPlan, p = S.profile;
  if (!p) { toast('Nhập thông tin ở tab Thực đơn trước'); return; }
  const t = targets(p);
  const head = `<div class="sheet-h"><h3>Thực đơn tuần AI</h3><button class="link" data-act="closeSheet">Đóng</button></div>`;
  const form = `<div class="muted small" style="margin-bottom:8px">Theo mục tiêu ${fmtNum(t.kcal)} kcal, ${t.protein} g đạm mỗi ngày.</div>
    <div class="seg">${PLAN_STYLES.map(([k, l]) => `<button class="${mpDraft.style === k ? 'on' : ''}" data-act="mpStyle" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="seg mt">${[3, 4, 5].map(n => `<button class="${mpDraft.meals === n ? 'on' : ''}" data-act="mpMeals" data-v="${n}">${n} bữa/ngày</button>`).join('')}</div>
    <button class="btn primary big mt" data-act="mpRun" ${mpDraft.busy ? 'disabled' : ''}>${ic('bolt')} ${mp ? 'Soạn lại thực đơn tuần' : 'Soạn thực đơn tuần'}</button>`;
  if (!mp) { openSheet(head + form + '<div id="mpBox"></div>'); return; }
  const d = mp.days[mpDraft.day] || mp.days[0], done = new Set(S.mealPlanDone || []);
  const tot = d.meals.reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p }), { kcal: 0, p: 0 });
  openSheet(head + `<div class="chips" style="overflow-x:auto;flex-wrap:nowrap;margin-bottom:8px">${mp.days.map((x, i) => `<button class="chip${i === mpDraft.day ? ' on' : ''}" data-act="mpDay" data-v="${i}">${esc(x.day)}</button>`).join('')}</div>
    <div class="small muted" style="margin-bottom:6px">${fmtNum(tot.kcal)} kcal · ${tot.p} g đạm</div>
    ${d.meals.map((m, i) => `<div class="card idea"><div class="row gap"><span class="muted small" style="min-width:52px">${esc(m.meal)}</span><b class="grow">${esc(m.name)}</b><button class="link" data-act="mpEat" data-i="${i}">Đã ăn</button></div>
      <div class="small muted">${(m.items || []).map(x => `${esc(x.name)} ${x.g}g`).join(' · ')}</div><div class="small">${fmtNum(m.kcal)} kcal · ${m.p} g đạm</div></div>`).join('')}
    ${mp.note ? `<div class="muted small">${esc(mp.note)}</div>` : ''}
    <h4 style="margin:14px 0 6px">Đi chợ cho cả tuần</h4>
    ${(mp.grocery || []).map(g => `<label class="rep-i"><input type="checkbox" data-mpg="${esc(g.name)}" ${done.has(g.name) ? 'checked' : ''}><span class="grow">${esc(g.name)}</span><b>${esc(g.qty)}</b></label>`).join('')}
    <details class="mt"><summary class="muted small">Soạn lại thực đơn khác</summary>${form}</details><div id="mpBox"></div>`);
  $('#sheetPanel').querySelectorAll('[data-mpg]').forEach(c => c.addEventListener('change', () => { const s = new Set(S.mealPlanDone || []); c.checked ? s.add(c.dataset.mpg) : s.delete(c.dataset.mpg); S.mealPlanDone = [...s]; save(); }));
}
async function mpRun() {
  if (!hasKey()) { toast('Cần nhập key AI trong Cài đặt trước'); return; }
  const p = S.profile, t = targets(p); mpDraft.busy = true;
  const box = $('#mpBox'); if (box) box.innerHTML = `<div class="empty">${ic('refresh')} AI đang soạn 7 ngày… <span class="ai-sec" data-t0="${Date.now()}"></span></div>`;
  const liked = [...new Set(Object.values(S.food || {}).flat().slice(-120).map(f => f.name))].slice(-40);
  try {
    const r = await askAI({
      system: 'Bạn là chuyên gia dinh dưỡng cho người tập gym ở Việt Nam, viết tiếng Việt. Soạn thực đơn 7 ngày (day: "Thứ 2" … "Chủ nhật"), mỗi ngày đúng số bữa mealsPerDay (meal: Sáng, Trưa, Chiều, Tối, Phụ). ' +
        'Tổng mỗi ngày sát kcal (±5%) và đủ protein mục tiêu. Dùng món Việt dễ mua, ưu tiên món người này hay ăn (likedFoods), đa dạng, không lặp một món chính quá 2 lần/tuần. ' +
        'items: gam từng thực phẩm (sống hoặc đã nấu, ghi rõ trong tên nếu cần). grocery: gộp cả tuần theo nguyên liệu, qty dạng "1,2 kg", "14 quả", "2 bó". note: 1 câu mẹo chuẩn bị (nấu sẵn, chia hộp). ' +
        'style: viet = cơm nhà; quick = ít nấu, món nhanh; cheap = rẻ, nguyên liệu bình dân.',
      content: [{ text: JSON.stringify({ kcal: t.kcal, protein: t.protein, goal: GOALS[p.goal][0], mealsPerDay: mpDraft.meals, style: mpDraft.style, likedFoods: liked }) }],
      schema: MEALPLAN_SCHEMA, think: 'LOW', maxTokens: 12000,
    });
    if (!r.days?.length) throw new Error('AI chưa trả về thực đơn, thử lại nhé');
    S.mealPlan = { t: Date.now(), ...r }; S.mealPlanDone = []; mpDraft.day = Math.max(0, Math.min(6, (new Date().getDay() + 6) % 7)); save(); mpDraft.busy = false; openMealPlan();
  } catch (e) { mpDraft.busy = false; if ($('#mpBox')) $('#mpBox').innerHTML = `<div class="muted small" style="color:var(--danger);margin:10px 0">${esc(e.message)}</div>`; }
}
function mpEat(i) {
  const m = S.mealPlan?.days?.[mpDraft.day]?.meals?.[i]; if (!m) return;
  slot = newSlot(dayKey()); foodDay = dayKey();
  addFood([{ name: m.name, g: (m.items || []).reduce((a, x) => a + (x.g || 0), 0) || 1, kcal: m.kcal, p: m.p, c: m.c, f: m.f, src: 'plan' }]);
  slot = null; render(); toast(`Đã ghi ${m.name}`);
}

/* ===================== Forecast to the goal date: weight band and strength ===================== */
// Linear fit with an 80% prediction interval at time T (Student-t approximated by 1.28 for n ≥ 8, wider for fewer points).
function fitLine(pts) {
  const n = pts.length; if (n < 4) return null;
  const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
  const sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0); if (!sxx) return null;
  const k = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / sxx, b = my - k * mx;
  const s = Math.sqrt(pts.reduce((a, p) => a + (p[1] - (k * p[0] + b)) ** 2, 0) / Math.max(1, n - 2));
  const z = n >= 8 ? 1.28 : n >= 6 ? 1.44 : 1.64;
  return { k, b, at: x => k * x + b, band: x => z * s * Math.sqrt(1 + 1 / n + (x - mx) ** 2 / sxx), n };
}
function forecast() {
  const gd = goalDeadline(), T = new Date(gd.date + 'T12:00').getTime(), now = Date.now(); if (T <= now) return null;
  const W = 7 * 864e5, wpts = bodyLog().filter(b => b.w && b.t > now - 42 * 864e5).map(b => [(b.t - now) / W, b.w]);
  const wf = wpts.length >= 4 && wpts[wpts.length - 1][0] - wpts[0][0] >= 1.4 ? fitLine(wpts) : null, tw = (T - now) / W;
  const weight = wf ? { now: round1(wf.at(0)), at: round1(wf.at(tw)), pm: round1(Math.max(.3, wf.band(tw))), perWeek: round1(wf.k), pts: wpts, fit: wf, tw } : null;
  // strength: best estimated 1RM per session over 10 weeks for the most-trained lifts; growth capped at 2%/week
  const by = {};
  for (const w of S.workouts) if (w.startedAt > now - 70 * 864e5) for (const e of w.exercises) if (!isCardio(e.name) && !isTimed(e.name)) {
    const b = Math.max(0, ...workSets(e.sets).map(s => e1rm(num(s.w), num(s.r)))); if (b) (by[e.name] = by[e.name] || []).push([(w.startedAt - now) / W, b]);
  }
  const lifts = Object.entries(by).filter(([, v]) => v.length >= 4).sort((a, b) => b[1].length - a[1].length).slice(0, 5).map(([n, v]) => {
    const f = fitLine(v), cur = Math.max(...v.slice(0, 3).map(p => p[1])), k = Math.max(-.02 * cur, Math.min(.02 * cur, f.k));
    return { n, now: Math.round(cur), at: Math.round(cur + k * tw), pm: Math.round(Math.max(cur * .03, Math.min(cur * .15, f.band(tw)))), perWeek: round1(k) };
  });
  return { label: gd.label, days: Math.ceil((T - now) / 864e5), weight, lifts };
}
function forecastSvg(w) {
  const W = 320, H = 130, pad = 6, xs = [...w.pts.map(p => p[0]), w.tw], x0 = Math.min(...xs), x1 = w.tw;
  const ys = [...w.pts.map(p => p[1]), w.at + w.pm, w.at - w.pm], y0 = Math.min(...ys) - .3, y1 = Math.max(...ys) + .3;
  const X = x => pad + (x - x0) / (x1 - x0) * (W - 2 * pad), Y = y => H - pad - (y - y0) / (y1 - y0) * (H - 2 * pad);
  const steps = 24, band = Array.from({ length: steps + 1 }, (_, i) => 0 + (w.tw * i) / steps);
  const up = band.map(x => `${X(x)},${Y(w.fit.at(x) + w.fit.band(x))}`), dn = band.map(x => `${X(x)},${Y(w.fit.at(x) - w.fit.band(x))}`).reverse();
  return `<svg viewBox="0 0 ${W} ${H}" class="fc-svg"><polygon points="${[...up, ...dn].join(' ')}" fill="var(--accent)" opacity=".14"/>
    <line x1="${X(x0)}" y1="${Y(w.fit.at(x0))}" x2="${X(0)}" y2="${Y(w.fit.at(0))}" stroke="var(--muted)" stroke-width="1.5"/>
    <line x1="${X(0)}" y1="${Y(w.fit.at(0))}" x2="${X(w.tw)}" y2="${Y(w.at)}" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 4"/>
    ${w.pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.5" fill="#fff"/>`).join('')}
    <circle cx="${X(w.tw)}" cy="${Y(w.at)}" r="4" fill="var(--accent)"/><line x1="${X(0)}" y1="${pad}" x2="${X(0)}" y2="${H - pad}" stroke="var(--line)" stroke-dasharray="2 3"/></svg>`;
}
function forecastCard() {
  const f = forecast(); if (!f || (!f.weight && !f.lifts.length)) return '';
  return `<div class="card fc"><div class="row gap"><div class="grow"><div class="title">Dự báo đến ${esc(f.label)}</div><div class="muted small">Còn ${f.days} ngày · nếu giữ nhịp hiện tại</div></div>${ic('chart')}</div>
    ${f.weight ? `<div class="fc-big"><b>${fmtNum(f.weight.at)}</b><span>± ${fmtNum(f.weight.pm)} kg</span></div>
      <div class="muted small">Hiện ~${fmtNum(f.weight.now)} kg, ${f.weight.perWeek > 0 ? '+' : ''}${fmtNum(f.weight.perWeek)} kg/tuần. Vùng mờ là khoảng 80% khả năng.</div>${forecastSvg(f.weight)}`
      : '<div class="muted small mt">Cân ít nhất 4 lần trong 10 ngày để có dự báo cân nặng.</div>'}
    ${f.lifts.length ? `<h4 style="margin:12px 0 4px">Sức mạnh (1RM ước tính)</h4>${f.lifts.map(l => `<div class="fc-l"><span class="grow">${esc(exTitle(l.n))}</span><span class="muted">${l.now}</span><b>→ ${l.at} kg</b><em>± ${l.pm}</em></div>`).join('')}` : ''}
  </div>`;
}

/* ===================== HIIT / Tabata timer ===================== */
const HIIT_PRESETS = [['Tabata', 20, 10, 8], ['30/30', 30, 30, 10], ['40/20', 40, 20, 8], ['45/15', 45, 15, 6]];
let hiit = null;
function hiitCfg() { return S.settings.hiit || { work: 20, rest: 10, rounds: 8 }; }
function openHiit() {
  const c = hiitCfg(), tot = c.work * c.rounds + c.rest * (c.rounds - 1);
  openSheet(`<div class="sheet-h"><h3>Hẹn giờ HIIT</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="chips wrap" style="margin-bottom:10px">${HIIT_PRESETS.map(([n, w, r, k], i) => `<button class="chip${c.work === w && c.rest === r && c.rounds === k ? ' on' : ''}" data-act="hiitPreset" data-i="${i}">${n} · ${k} hiệp</button>`).join('')}</div>
    ${[['work', 'Tập', 's', 5], ['rest', 'Nghỉ', 's', 5], ['rounds', 'Số hiệp', '', 1]].map(([k, l, u, st]) => `<div class="hi-row"><span class="grow">${l}</span>
      <button class="btn" data-act="hiitStep" data-k="${k}" data-d="-${st}">${ic('minus')}</button><b>${c[k]}${u}</b><button class="btn" data-act="hiitStep" data-k="${k}" data-d="${st}">${ic('plus')}</button></div>`).join('')}
    <div class="muted small mt">Tổng ${Math.floor(tot / 60)} phút ${tot % 60} giây, có 10 giây chuẩn bị. Có tiếng bíp và giọng đọc; màn hình luôn sáng.</div>
    <button class="btn primary big mt" data-act="hiitStart">${ic('play')} Bắt đầu</button>`);
}
function hiitStep(k, d) { const c = { ...hiitCfg() }, lim = { work: [5, 300], rest: [0, 300], rounds: [1, 50] }[k]; c[k] = Math.max(lim[0], Math.min(lim[1], c[k] + d)); S.settings.hiit = c; save(); openHiit(); }
function hiitStart() {
  const c = hiitCfg(); closeSheet(); unlockAudio();
  const phases = [['prep', 10]]; for (let i = 0; i < c.rounds; i++) { phases.push(['work', c.work, i + 1]); if (i < c.rounds - 1 && c.rest) phases.push(['rest', c.rest, i + 1]); }
  const el = document.createElement('div'); el.id = 'hiit'; el.className = 'hiit';
  el.innerHTML = `<div class="hi-top"><button class="cam-b" data-hi="stop" aria-label="Dừng">${ic('x')}</button><span class="grow"></span><span class="hi-tot"></span></div>
    <div class="hi-mid"><div class="hi-ph"></div><div class="hi-n"></div><div class="hi-r"></div></div>
    <div class="hi-bar"><i></i></div><div class="cam-bot"><button class="btn primary grow" data-hi="pause">${ic('pause')} Tạm dừng</button></div>`;
  document.body.appendChild(el);
  hiit = { el, c, phases, i: 0, end: Date.now() + phases[0][1] * 1000, paused: 0, lastSec: null, startedAt: Date.now(), workDone: 0 };
  el.addEventListener('click', e => { const b = e.target.closest('[data-hi]'); if (b) hiitAct(b.dataset.hi); });
  try { navigator.wakeLock?.request('screen').then(w => hiit && (hiit.wake = w)).catch(() => {}); } catch (e) {}
  say('Chuẩn bị'); hiitTick(); hiit.t = setInterval(hiitTick, 200);
}
function hiitTick() {
  const h = hiit; if (!h || h.paused) return;
  let left = (h.end - Date.now()) / 1000;
  if (left <= 0) {
    if (h.phases[h.i][0] === 'work') h.workDone += h.phases[h.i][1];
    h.i++;
    if (h.i >= h.phases.length) { hiitDone(); return; }
    h.end = Date.now() + h.phases[h.i][1] * 1000; left = h.phases[h.i][1]; beep();
    say(h.phases[h.i][0] === 'work' ? (h.phases[h.i][2] === h.c.rounds ? 'Hiệp cuối, tập!' : 'Tập') : 'Nghỉ');
  }
  const [ph, len, r] = h.phases[h.i], sec = Math.ceil(left);
  if (sec !== h.lastSec) { h.lastSec = sec; if (sec <= 3 && sec > 0) pip(); }
  const rest = h.phases.slice(h.i + 1).reduce((a, p) => a + p[1], 0) + left;
  h.el.className = `hiit ${ph}`;
  h.el.querySelector('.hi-ph').textContent = ph === 'prep' ? 'Chuẩn bị' : ph === 'work' ? 'Tập' : 'Nghỉ';
  h.el.querySelector('.hi-n').textContent = sec;
  h.el.querySelector('.hi-r').textContent = ph === 'prep' ? `${h.c.rounds} hiệp · ${h.c.work}s / ${h.c.rest}s` : `Hiệp ${r}/${h.c.rounds}`;
  h.el.querySelector('.hi-tot').textContent = `Còn ${Math.floor(rest / 60)}:${String(Math.floor(rest % 60)).padStart(2, '0')}`;
  h.el.querySelector('.hi-bar i').style.width = `${(1 - left / len) * 100}%`;
}
function hiitAct(a) {
  const h = hiit; if (!h) return;
  if (a === 'stop') { if (h.workDone >= 60 && confirm('Dừng và ghi phần đã tập?')) hiitDone(); else hiitClose(); }
  else if (a === 'pause') {
    if (h.paused) { h.end += Date.now() - h.paused; h.paused = 0; } else h.paused = Date.now();
    h.el.querySelector('[data-hi="pause"]').innerHTML = h.paused ? `${ic('play')} Tiếp tục` : `${ic('pause')} Tạm dừng`;
  }
}
function hiitClose() { if (!hiit) return; clearInterval(hiit.t); try { hiit.wake?.release(); } catch (e) {} hiit.el.remove(); hiit = null; }
function hiitDone() {
  const h = hiit, min = Math.max(1, Math.round((Date.now() - h.startedAt) / 6e4)), work = h.workDone; hiitClose(); beep(); say('Xong, làm tốt lắm');
  if (S.active) {
    S.exMeta = S.exMeta || {}; if (!getEx('HIIT')) S.exMeta.HIIT = { g: 'cardio', p: [], s: [] };
    S.active.exercises.push({ name: 'HIIT', sets: [{ w: '', r: String(min), done: true }], planSets: 1 }); save(); render();
    toast(`Đã thêm HIIT ${min} phút vào buổi tập (${Math.round(work / 60 * 10) / 10} phút tập thật)`, 3500);
  } else toast(`Xong ${min} phút HIIT`);
}

/* ===================== Post-workout stretches ===================== */
// [name, muscles, seconds, per side?, how]
const STRETCHES = [
  ['Giãn ngực ở khung cửa', ['chest', 'frontDelt'], 30, true, 'Đặt cẳng tay vào khung cửa, khuỷu ngang vai. Bước chân trước lên, xoay người ra ngoài đến khi căng ngực.'],
  ['Kéo tay ngang ngực', ['rearDelt', 'sideDelt'], 30, true, 'Đưa một tay ngang qua ngực, tay kia ôm khuỷu kéo sát vào người. Vai hạ thấp.'],
  ['Giãn tay sau qua đầu', ['triceps', 'lats'], 30, true, 'Giơ tay lên, gập khuỷu để bàn tay chạm lưng. Tay kia đẩy nhẹ khuỷu ra sau.'],
  ['Giãn tay trước trên tường', ['biceps', 'forearms'], 30, true, 'Áp lòng bàn tay vào tường sau lưng, ngón chỉ ra sau, tay duỗi thẳng. Xoay người ra xa tường.'],
  ['Giãn cổ tay', ['forearms'], 20, true, 'Duỗi thẳng tay ra trước, lòng bàn tay hướng xuống. Tay kia kéo nhẹ các ngón về phía người.'],
  ['Tư thế em bé, với tay', ['lats', 'lowerBack'], 40, false, 'Quỳ, ngồi lên gót, cúi người, hai tay với xa về trước. Thở sâu vào lưng.'],
  ['Ôm gối xoay lưng trên', ['midBack', 'traps'], 30, false, 'Hai tay ôm vai đối diện, cúi đầu, cong lưng trên ra sau như con mèo.'],
  ['Nghiêng cổ', ['traps'], 20, true, 'Ngồi thẳng, nghiêng tai về một vai, tay cùng bên kéo rất nhẹ. Vai bên kia hạ xuống.'],
  ['Mèo – bò', ['lowerBack', 'abs'], 40, false, 'Chống tay và gối. Hít vào võng lưng, ngẩng đầu; thở ra cong lưng, cúi đầu. Làm chậm.'],
  ['Rắn hổ mang', ['abs', 'obliques'], 30, false, 'Nằm sấp, chống tay dưới vai, đẩy ngực lên, hông vẫn chạm sàn.'],
  ['Hình số 4 nằm', ['glutes'], 40, true, 'Nằm ngửa, gác cổ chân lên gối bên kia, kéo đùi dưới về phía ngực.'],
  ['Kéo gót chạm mông', ['quads'], 30, true, 'Đứng, vịn tường, cầm cổ chân kéo gót về mông. Hai gối sát nhau, siết mông.'],
  ['Gập người giãn đùi sau', ['hamstrings', 'lowerBack'], 40, false, 'Đứng hoặc ngồi duỗi chân, gập ở hông, lưng thẳng, với tay về mũi chân.'],
  ['Bướm', ['adductors'], 30, false, 'Ngồi, hai lòng bàn chân áp vào nhau, kéo gót gần người, khuỷu ấn nhẹ gối xuống.'],
  ['Lunge giãn hông', ['quads', 'glutes'], 30, true, 'Quỳ một gối, chân kia bước trước. Đẩy hông về trước, siết mông bên chân quỳ.'],
  ['Giãn bắp chân trên tường', ['calves'], 30, true, 'Hai tay chống tường, một chân lùi sau thẳng, gót ép sàn, gối chân trước khuỵu.'],
];
let st = null;
function stretchesFor(muscles) {
  const set = new Set(muscles); let picked = STRETCHES.filter(s => s[1].some(m => set.has(m)));
  if (!picked.length) picked = STRETCHES.filter((_, i) => [0, 5, 10, 11, 12, 15].includes(i));
  // keep under ~6 minutes
  const out = []; let t = 0; for (const s of picked) { const d = s[2] * (s[3] ? 2 : 1); if (t + d > 360) break; out.push(s); t += d; }
  return out;
}
function musclesOf(w) { return [...new Set((w?.exercises || []).flatMap(e => getEx(e.name)?.p || []))]; }
function openStretch(ms) {
  const list = stretchesFor(ms), tot = list.reduce((a, s) => a + s[2] * (s[3] ? 2 : 1), 0);
  stDraft = list;
  openSheet(`<div class="sheet-h"><h3>Giãn cơ ${Math.round(tot / 60)} phút</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small" style="margin-bottom:8px">${ms.length ? `Cho các cơ vừa tập: ${ms.slice(0, 6).map(m => MUSCLES[m].toLowerCase()).join(', ')}.` : 'Bài giãn toàn thân.'} Giãn nhẹ đến khi thấy căng, không đau, thở đều.</div>
    ${list.map((s, i) => `<div class="st-i"><b>${i + 1}</b><div class="grow"><div>${s[0]}</div><div class="muted small">${s[2]} giây${s[3] ? ' mỗi bên' : ''} · ${s[1].map(m => MUSCLES[m]).join(', ')}</div></div></div>`).join('')}
    <button class="btn primary big mt" data-act="stretchGo">${ic('play')} Bắt đầu</button>`);
}
let stDraft = [];
function stretchGo() {
  closeSheet(); unlockAudio();
  const seq = stDraft.flatMap(s => s[3] ? [[...s, 'Bên trái'], [...s, 'Bên phải']] : [[...s, '']]);
  const el = document.createElement('div'); el.id = 'stretch'; el.className = 'hiit strp';
  el.innerHTML = `<div class="hi-top"><button class="cam-b" data-st="stop" aria-label="Dừng">${ic('x')}</button><span class="grow"></span><span class="hi-tot"></span></div>
    <div class="hi-mid st-mid"><div class="hi-ph"></div><h2 class="st-name"></h2><div class="st-side"></div><div class="hi-n"></div><p class="st-how"></p><div class="st-next muted small"></div></div>
    <div class="hi-bar"><i></i></div><div class="cam-bot"><button class="btn" data-st="prev">Lùi</button><button class="btn primary grow" data-st="pause">${ic('pause')} Tạm dừng</button><button class="btn" data-st="next">Bỏ qua</button></div>`;
  document.body.appendChild(el);
  st = { el, seq, i: -1, end: 0, paused: 0, lastSec: null };
  el.addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (b) stAct(b.dataset.st); });
  try { navigator.wakeLock?.request('screen').then(w => st && (st.wake = w)).catch(() => {}); } catch (e) {}
  stGo(0); st.t = setInterval(stTick, 200);
}
function stGo(i) {
  if (!st) return; if (i >= st.seq.length) { stClose(); beep(); say('Xong giãn cơ'); toast('Xong giãn cơ'); return; }
  st.i = Math.max(0, i); const s = st.seq[st.i]; st.end = Date.now() + s[2] * 1000; st.paused = 0;
  st.el.querySelector('.hi-ph').textContent = `Động tác ${st.i + 1}/${st.seq.length}`;
  st.el.querySelector('.st-name').textContent = s[0]; st.el.querySelector('.st-side').textContent = s[5];
  st.el.querySelector('.st-how').textContent = s[4];
  const nx = st.seq[st.i + 1]; st.el.querySelector('.st-next').textContent = nx ? `Tiếp theo: ${nx[0]}${nx[5] ? ' · ' + nx[5].toLowerCase() : ''}` : 'Động tác cuối';
  st.el.querySelector('[data-st="pause"]').innerHTML = `${ic('pause')} Tạm dừng`;
  say(`${s[0]}${s[5] ? ', ' + s[5].toLowerCase() : ''}`, 1.05); stTick();
}
function stTick() {
  if (!st || st.paused) return;
  const left = (st.end - Date.now()) / 1000, s = st.seq[st.i];
  if (left <= 0) { pip(); stGo(st.i + 1); return; }
  const sec = Math.ceil(left); if (sec !== st.lastSec) { st.lastSec = sec; if (sec <= 3) pip(); }
  st.el.querySelector('.hi-n').textContent = sec;
  st.el.querySelector('.hi-bar i').style.width = `${(1 - left / s[2]) * 100}%`;
  const rest = st.seq.slice(st.i + 1).reduce((a, x) => a + x[2], 0) + left;
  st.el.querySelector('.hi-tot').textContent = `Còn ${Math.floor(rest / 60)}:${String(Math.floor(rest % 60)).padStart(2, '0')}`;
}
function stAct(a) {
  if (!st) return;
  if (a === 'stop') stClose();
  else if (a === 'next') stGo(st.i + 1);
  else if (a === 'prev') stGo(st.i - 1);
  else if (a === 'pause') { if (st.paused) { st.end += Date.now() - st.paused; st.paused = 0; } else st.paused = Date.now();
    st.el.querySelector('[data-st="pause"]').innerHTML = st.paused ? `${ic('play')} Tiếp tục` : `${ic('pause')} Tạm dừng`; }
}
function stClose() { if (!st) return; clearInterval(st.t); try { st.wake?.release(); speechSynthesis.cancel(); } catch (e) {} st.el.remove(); st = null; }

/* ===================== Voice set logging: "tám mươi ký tám cái" → 80 kg × 8 ===================== */
const VN_NUM = { 'không': 0, 'một': 1, 'mốt': 1, 'hai': 2, 'ba': 3, 'bốn': 4, 'tư': 4, 'năm': 5, 'lăm': 5, 'nhăm': 5, 'sáu': 6, 'bảy': 7, 'bẩy': 7, 'tám': 8, 'chín': 9, 'mười': 10, 'mươi': 10, 'trăm': 100, 'rưỡi': .5, 'lẻ': 0, 'linh': 0 };
// Turns runs of Vietnamese number words into digits: "tám mươi lăm" → 85, "một trăm hai mươi" → 120, "sáu mươi rưỡi" → 65 (six and a half tens)
function vnWordsToNum(text) {
  const toks = text.toLowerCase().replace(/,/g, '.').split(/\s+/), out = [];
  let cur = null;
  const flush = () => { if (cur) { out.push(String(cur.total + cur.part)); cur = null; } };
  for (const w of toks) {
    if (!(w in VN_NUM)) { flush(); out.push(w); continue; }
    const v = VN_NUM[w]; cur = cur || { total: 0, part: 0 };
    if (w === 'trăm') { cur.total += (cur.part || 1) * 100; cur.part = 0; }
    else if (w === 'mươi') cur.part = (cur.part || 1) * 10;
    else if (w === 'mười') cur.part += 10;
    else if (w === 'rưỡi') { cur.part += cur.part >= 10 && cur.part % 10 === 0 && cur.total === 0 ? 5 : .5; flush(); } // 'half' ends the number
    else cur.part += v;
  }
  flush(); return out.join(' ');
}
function parseVoiceSet(text) {
  const t = vnWordsToNum(text).replace(/(\d+(?:\.\d+)?)\s*(kg|ký|kí|ki|kilo|cân)\s+0\.5\b/g, (_, n, u) => `${+n + .5} ${u}`).replace(/(\d)\s*[x×*]\s*(\d)/g, '$1 nhân $2').replace(/(\d),(\d)/g, '$1.$2');
  const nums = [...t.matchAll(/\d+(?:\.\d+)?/g)].map(m => ({ v: +m[0], i: m.index, after: t.slice(m.index + m[0].length, m.index + m[0].length + 8) }));
  if (!nums.length) return null;
  const isW = n => /^\s*(kg|ký|kí|ki|cân|kilo|lb|pound|cân)/.test(n.after), isR = n => /^\s*(cái|rep|lần|reps|nhịp|phát)/.test(n.after);
  let w = nums.find(isW)?.v ?? null, r = nums.find(isR)?.v ?? null;
  const rest = nums.filter(n => n.v !== w && n.v !== r);
  if (w == null && r == null) { if (nums.length >= 2) { w = nums[0].v; r = nums[1].v; } else r = nums[0].v; }
  else if (w == null && rest.length) w = rest[0].v;
  else if (r == null && rest.length) r = rest[0].v;
  if (r != null && (r <= 0 || r > 200 || r % 1)) r = null;
  return w == null && r == null ? null : { w, r, lb: /lb|pound/.test(t) };
}
let voiceRec = null;
function voiceSet(i) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Máy này chưa nhận giọng nói trong app. Chạm ô số rồi dùng nút micro trên bàn phím iPhone.', 4500); return; }
  const ex = S.active?.exercises[i]; if (!ex) return;
  try { voiceRec?.abort(); } catch (e) {}
  const rec = voiceRec = new SR(); rec.lang = 'vi-VN'; rec.interimResults = false; rec.maxAlternatives = 3;
  toast('Đang nghe… nói ví dụ "tám mươi ký tám cái"', 4000);
  rec.onresult = e => {
    const alts = [...e.results[0]].map(a => a.transcript), got = alts.map(parseVoiceSet).find(Boolean);
    if (!got) { toast(`Chưa hiểu "${alts[0]}". Nói số ký và số cái, ví dụ "80 ký 8 cái".`, 4000); return; }
    let j = ex.sets.findIndex(s => !s.done); if (j < 0) { ex.sets.push({ w: ex.sets[ex.sets.length - 1]?.w ?? '', r: '', done: false }); j = ex.sets.length - 1; }
    const s = ex.sets[j];
    if (got.w != null && !isBodyEx(ex.name) && !isCardio(ex.name)) s.w = String(got.lb && !isLb(ex.name) ? Math.round(got.w * LB * 10) / 10 : kgIn(ex.name, got.w));
    if (got.r != null) s.r = String(got.r);
    if (s.r === '') { save(); render(); toast(`Đã điền ${got.w} kg, chưa nghe số cái`); return; }
    focusEx = i; A.toggleSet({ i: String(i), j: String(j) });
    say(`Đã ghi ${got.w != null ? got.w + ' ký ' : ''}${got.r} cái`);
    toast(`Hiệp ${j + 1}: ${got.w != null ? fmtNum(got.w) + (got.lb ? ' lb' : ' kg') + ' × ' : ''}${got.r} 🎙️`);
  };
  rec.onerror = e => toast(e.error === 'not-allowed' ? 'Chưa được phép dùng micro' : e.error === 'no-speech' ? 'Không nghe thấy gì' : 'Không nhận được giọng nói, thử lại');
  try { rec.start(); } catch (e) { toast('Không bật được micro'); }
}

/* ===================== 3D muscle recovery map (three.js, cached after the first load) ===================== */
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
// [muscle, x, y, z, rx, ry, rz] ellipsoid radii; mirrored left/right when x ≠ 0. Units: body ≈ 1.8 tall, facing +z.
const M3D = [
  ['chest', .1, 1.36, .1, .1, .075, .045], ['abs', 0, 1.13, .095, .085, .14, .04], ['obliques', .13, 1.13, .05, .045, .12, .06],
  ['frontDelt', .2, 1.44, .045, .05, .06, .045], ['sideDelt', .235, 1.44, 0, .045, .06, .05], ['rearDelt', .2, 1.44, -.045, .05, .06, .045],
  ['traps', .07, 1.5, -.04, .08, .05, .05], ['lats', .13, 1.28, -.06, .075, .13, .05], ['midBack', 0, 1.35, -.085, .08, .08, .035], ['lowerBack', 0, 1.1, -.075, .07, .09, .04],
  ['biceps', .26, 1.27, .03, .04, .1, .04], ['triceps', .26, 1.27, -.03, .042, .11, .04], ['forearms', .27, 1.02, 0, .038, .12, .04],
  ['glutes', .08, .93, -.07, .09, .08, .07], ['quads', .1, .7, .035, .075, .17, .06], ['hamstrings', .1, .7, -.04, .07, .16, .055], ['adductors', .045, .74, 0, .04, .12, .05],
  ['calves', .1, .32, -.035, .05, .11, .05],
];
let m3 = null;
async function open3D() {
  const el = document.createElement('div'); el.id = 'm3d'; el.className = 'hiit m3';
  el.innerHTML = `<div class="hi-top"><button class="cam-b" data-m3="close" aria-label="Đóng">${ic('x')}</button><div class="cam-t"><b>Bản đồ phục hồi 3D</b><small>Vuốt để xoay · chạm vào cơ để xem chi tiết</small></div></div>
    <canvas class="m3-cv"></canvas><div class="m3-tip"></div>
    <div class="legend m3-leg"><span><i style="background:#22c55e"></i>Sẵn sàng</span><span><i style="background:#eab308"></i>Đang hồi</span><span><i style="background:#ef4444"></i>Cần nghỉ</span><span><i style="background:#4a4f5a"></i>Chưa tập</span></div>
    <div class="cam-load">${ic('refresh')} Đang tải bộ dựng 3D…<small>Lần đầu tải khoảng 700 KB.</small></div>`;
  document.body.appendChild(el);
  el.addEventListener('click', e => { if (e.target.closest('[data-m3="close"], [data-act="muscle"]')) close3D(); }); // the muscle sheet opens under this screen, so close it first
  m3 = { el, run: true };
  try {
    const T = await import(THREE_URL); if (!m3 || m3.el !== el) return;
    build3D(T, el); el.querySelector('.cam-load').hidden = true;
  } catch (e) { el.querySelector('.cam-load').innerHTML = `${ic('info')} Không tải được bộ dựng 3D. Lần đầu cần có mạng.`; }
}
function build3D(T, el) {
  const cv = el.querySelector('canvas'), W = innerWidth, H = innerHeight, r = recovery();
  const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.setSize(W, H);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, W / H, .1, 20); cam.position.set(0, 1.05, 4.1); cam.lookAt(0, .95, 0);
  scene.add(new T.HemisphereLight(0xffffff, 0x222233, 1.6)); const dl = new T.DirectionalLight(0xffffff, 1.6); dl.position.set(2, 3, 3); scene.add(dl);
  const body = new T.Group(); scene.add(body);
  const skin = new T.MeshStandardMaterial({ color: 0x2a2d34, roughness: .8 });
  const cap = (rad, len, x, y, z, rz = 0) => { const m = new T.Mesh(new T.CapsuleGeometry(rad, len, 6, 16), skin); m.position.set(x, y, z); m.rotation.z = rz; body.add(m); };
  const sph = (rx, ry, rz, x, y, z, mat = skin) => { const m = new T.Mesh(new T.SphereGeometry(1, 28, 20), mat); m.scale.set(rx, ry, rz); m.position.set(x, y, z); body.add(m); return m; };
  sph(.1, .12, .11, 0, 1.7, 0); cap(.05, .06, 0, 1.56, 0); sph(.19, .3, .11, 0, 1.25, 0); sph(.16, .1, .1, 0, .95, 0);
  for (const s of [-1, 1]) { cap(.045, .25, s * .26, 1.27, 0); cap(.04, .24, s * .27, 1.0, 0); sph(.035, .05, .03, s * .27, .83, 0); cap(.07, .36, s * .1, .7, 0); cap(.055, .36, s * .1, .32, 0); sph(.05, .03, .1, s * .1, .05, .04); }
  const hit = [];
  for (const [m, x, y, z, rx, ry, rz] of M3D) {
    const x0 = r[m], col = !x0 || x0.lastH == null ? '#4a4f5a' : recColor(x0.pct);
    const mat = new T.MeshStandardMaterial({ color: col, roughness: .45, emissive: col, emissiveIntensity: .18 });
    for (const s of x ? [-1, 1] : [1]) { const mesh = sph(rx, ry, rz, s * x, y, z, mat); mesh.userData.m = m; hit.push(mesh); }
  }
  // drag to rotate, gentle auto-spin until touched
  let rotY = .5, vel = 0, drag = null, auto = true, moved = 0;
  cv.addEventListener('pointerdown', e => { drag = e.clientX; moved = 0; auto = false; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (drag == null) return; const d = e.clientX - drag; drag = e.clientX; moved += Math.abs(d); vel = d * .012; rotY += vel; });
  cv.addEventListener('pointerup', e => {
    drag = null; if (moved > 6) return;
    const ray = new T.Raycaster(), p = new T.Vector2(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); ray.setFromCamera(p, cam);
    const h = ray.intersectObjects(hit)[0]; if (!h) return;
    const m = h.object.userData.m, x = r[m], tip = el.querySelector('.m3-tip');
    tip.innerHTML = `<b>${MUSCLES[m]}</b> ${x.lastH == null ? 'chưa tập' : `${x.pct}% · ${x.hoursLeft ? `còn ~${x.hoursLeft} giờ` : 'sẵn sàng'}`}<button class="link" data-act="muscle" data-m="${m}">Chi tiết</button>`;
    tip.classList.add('on');
  });
  const loop = () => { if (!m3?.run) return; if (auto) rotY += .006; else if (drag == null) { rotY += vel; vel *= .93; } body.rotation.y = rotY; ren.render(scene, cam); m3.raf = requestAnimationFrame(loop); };
  m3.ren = ren; loop();
}
function close3D() { if (!m3) return; m3.run = false; cancelAnimationFrame(m3.raf); try { m3.ren?.dispose(); } catch (e) {} m3.el.remove(); m3 = null; }
