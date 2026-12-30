// The partner's verdict on a finished workout: blunt or gentle as chosen, always built on the numbers of the diary, always with one order for next time.
// Nothing is made up: a remark needs data that proves it. A light day, a deload week, a painful area or a short session is never scolded.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const niuKg = (n, w) => `${fmtNum(kgShow(n, w))} ${wUnit(n)}`;
const niuLow = n => { const t = exTitle(n); return t.charAt(0).toLowerCase() + t.slice(1); };
const niuNames = l => l.slice(0, 2).map(niuLow).join(' và ') + (l.length > 2 ? ` cùng ${l.length - 2} bài nữa` : '');
const niuTop1 = sets => Math.max(...sets.map(s => e1rm(s.w, s.r)));

// { bad, mood, say: the headline, more: [other remarks], fix: the order for next time, cuts: [[kind, very short version for the diary, is it bad]] }
function niuRoast(w) {
  const id = String(w.id), seed = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), pick = (...l) => l[seed % l.length]; // the same workout always gets the same words
  const bad = [], good = [], t = w.startedAt, plan = w.plan || [], add = (p, say, fix, kind, cut, kind2) => bad.push({ p, say: ptSay(say, kind2[0]), fix, cut: [kind, ptSay(cut, kind2[1]), true] }); // kind2: the same remark said gently, long and short
  const phase = cycleNow(t)?.ph; // the build-up weeks of a cycle ask for 2–3 reps left, the easy weeks for less of everything
  const deload = !!(S.deload && t < S.deload.until && t >= (S.deload.from || S.deload.until - 7 * 864e5)) || ['dl', 'fin'].includes(phase), tired = w.ready?.level > 0, soft = deload || tired;
  const lifts = w.exercises.filter(e => !isCardio(e.name) && !isTimed(e.name)).map(e => ({ n: e.name, s: workSets(e.sets), r: parseReps(plan.find(p => p.name === e.name)?.reps) })).filter(e => e.s.length);
  const judged = soft ? [] : lifts.filter(e => e.s.some(s => s.w > 0) && !painHit(e.n)); // weights are only judged on a normal day, away from a painful area
  const before = S.workouts.filter(x => x.startedAt < t), nSets = w.exercises.reduce((n, e) => n + workSets(e.sets).length, 0), min = Math.round((w.endedAt - t) / 6e4);

  // exercises left out, sets left out
  const skipped = plan.filter(p => !painHit(p.name) && !w.exercises.some(e => e.name === p.name)).map(p => p.name);
  const need = plan.filter(p => !painHit(p.name)).reduce((n, p) => n + p.sets, 0), got = plan.filter(p => !painHit(p.name)).reduce((n, p) => n + Math.min(p.sets, workSets(w.exercises.find(e => e.name === p.name)?.sets).length), 0), miss = need - got;
  if (!deload && skipped.length) add(90 + skipped.length, pick(`Bỏ hẳn ${niuNames(skipped)}. Hết giờ hay hết lì?`, `Còn ${niuNames(skipped)} đâu? Tập thế này là trốn.`, `${capFirst(niuNames(skipped))}: không một hiệp nào. Đừng ghi vào lịch cho đẹp.`), `Tập ${niuLow(skipped[0])} đầu tiên`, 'skip', skipped.length > 1 ? `Trốn ${skipped.length} bài. Mình đếm hết.` : `Trốn ${niuLow(skipped[0])}.`, [`Hôm nay chưa kịp ${niuNames(skipped)}. Buổi sau mình tập bài đó trước nhé.`, `Còn ${skipped.length} bài chưa kịp tập.`]);
  else if (!deload && miss >= 2) add(70 + miss, pick(`Thiếu ${miss} hiệp trên ${need}. Bỏ dở thì đừng hỏi sao chưa to.`, `${got}/${need} hiệp. Kế hoạch là để làm hết, không phải để tham khảo.`), `Làm đủ ${need} hiệp rồi mới về`, 'miss', `${got}/${need} hiệp. Phần còn lại ai tập?`, [`Hôm nay thiếu ${miss} hiệp, buổi sau mình làm bù nhé.`, `${got}/${need} hiệp. Buổi sau làm bù nhé.`]);

  // reps done at this weight last time already, and still the same weight
  const scared = judged.map(e => { const p = prevSession(e.n, t), ps = p ? workSets(p.sets) : []; if (!e.r || !ps.length) return null;
    const pt = Math.max(...ps.map(s => s.w)), top = Math.max(...e.s.map(s => s.w)); if (!(pt > 0) || top > pt + .01 || top < pt - .01) return null;
    const u = upPlan(e.n, pt, e.r); return ps.every(s => s.r >= u.reps) && e.s.every(s => s.r >= u.reps) ? { ...e, top, to: u.w, reps: u.reps } : null; }).filter(Boolean)[0];
  if (scared) add(85, pick(`${exTitle(scared.n)}: hai buổi liền đủ ${scared.reps} rep mà vẫn ${niuKg(scared.n, scared.top)}. Sợ tạ à?`, `${niuKg(scared.n, scared.top)} ở ${niuLow(scared.n)} quá dễ rồi. Ôm mãi làm gì?`), `${exTitle(scared.n)}: lên ${niuKg(scared.n, scared.to)}`, 'scared', `Vẫn ${niuKg(scared.n, scared.top)}? Sợ tạ à?`, [`${exTitle(scared.n)}: hai buổi liền đủ ${scared.reps} rep ở ${niuKg(scared.n, scared.top)}. Bạn sẵn sàng lên tạ rồi.`, `${niuKg(scared.n, scared.top)} nhẹ rồi, lên thôi.`]);

  // stopped with plenty left
  const rated = judged.flatMap(e => e.s.filter(s => s.rir != null)), lazy = rated.filter(s => s.rir >= 3).length;
  if (phase !== 'acc' && rated.length >= 4 && lazy >= rated.length / 2) add(80, pick(`${lazy} hiệp dừng khi còn từ 3 rep. Để dành cho ai?`, `${lazy}/${rated.length} hiệp chưa thấm mệt. Đó là khởi động, chưa phải tập.`), 'Hiệp cuối mỗi bài đẩy tới khi chỉ còn 1 rep', 'lazy', `${lazy} hiệp chưa thấm mệt.`, [`${lazy}/${rated.length} hiệp vẫn còn từ 3 rep. Bạn khỏe hơn mình nghĩ, đẩy thêm chút nữa nhé.`, `${lazy} hiệp vẫn còn sức.`]);

  // weaker than last time
  const cut = repCuts(t), worse = judged.map(e => { if (cut[e.n] === t) return null; const p = prevSession(e.n, t), ps = p ? workSets(p.sets).filter(s => s.w > 0) : []; if (!ps.length) return null; const a = niuTop1(ps), b = niuTop1(e.s), best = l => l.reduce((m, s) => e1rm(s.w, s.r) > e1rm(m.w, m.r) ? s : m); return b > 0 && b < a * .95 ? { ...e, d: 1 - b / a, from: best(ps), to: best(e.s) } : null; }).filter(Boolean).sort((a, b) => b.d - a.d);
  if (worse.length) { const x = worse[0], f = s => `${fmtNum(kgShow(x.n, s.w))}×${s.r}`, sl = S.sleep?.[dayKey(t)], h = sl ? sleepMin(sl) / 60 : null;
    add(60 + Math.min(20, x.d * 100) + worse.length, worse.length >= 3 ? `${worse.length} bài tụt cùng lúc. ${h != null && h < 6.5 ? `Ngủ có ${fmtNum(Math.round(h * 10) / 10)} tiếng thì đúng rồi.` : 'Ăn ngủ kiểu gì vậy?'}` : `${exTitle(x.n)}: tụt từ ${f(x.from)} xuống ${f(x.to)}. ${h != null && h < 6.5 ? `Ngủ ${fmtNum(Math.round(h * 10) / 10)} tiếng mà đòi khỏe?` : pick('Giải thích đi.', 'Đi lùi là giỏi.')}`, h != null && h < 6.5 ? 'Ngủ đủ 7 tiếng trước buổi sau' : `${exTitle(x.n)}: lấy lại ${f(x.from)}`, 'worse', worse.length >= 3 ? `${worse.length} bài tụt cùng lúc.` : `${f(x.from)} còn ${f(x.to)}. Đi lùi à?`, [`${worse.length >= 3 ? `${worse.length} bài thấp hơn lần trước` : `${exTitle(x.n)} từ ${f(x.from)} xuống ${f(x.to)}`}. ${h != null && h < 6.5 ? `Đêm qua ngủ ${fmtNum(Math.round(h * 10) / 10)} tiếng, mệt là phải.` : 'Hôm nào cũng có lúc xuống sức, không sao.'}`, worse.length >= 3 ? `${worse.length} bài xuống sức. Nghỉ thêm nhé.` : `${f(x.from)} còn ${f(x.to)}. Không sao.`]); }

  // six sessions without getting stronger
  const stuck = judged.map(e => { const v = S.workouts.filter(x => x.startedAt <= t && x.startedAt >= (cut[e.n] || 0)).flatMap(x => x.exercises.filter(y => y.name === e.n)).map(y => workSets(y.sets)).filter(s => s.length).slice(0, 6).map(niuTop1); return v.length === 6 && v[0] > 0 && Math.max(...v.slice(0, 3)) <= Math.max(...v.slice(3)) * 1.005 ? { ...e, top: Math.max(...e.s.map(s => s.w)) } : null; }).filter(Boolean).filter(e => !w.prs?.includes(e.n) && e.n !== scared?.n && !worse.some(x => x.n === e.n))[0];
  if (stuck) { const down = nextLoad(stuck.n, stuck.top * .92, -1); add(72, pick(`${exTitle(stuck.n)}: 6 buổi đứng yên. ${niuKg(stuck.n, stuck.top)} thành bạn thân rồi à?`, `6 buổi ${niuLow(stuck.n)}, không nhích nổi một chút. Làm y cũ thì ra y cũ.`), down > 0 ? `${exTitle(stuck.n)}: giảm còn ${niuKg(stuck.n, down)}, lên lại từng nấc` : `Thay ${niuLow(stuck.n)} bằng bài tương tự`, 'stuck', `${niuKg(stuck.n, stuck.top)}, 6 buổi không nhích.`, [`${exTitle(stuck.n)} đứng ở ${niuKg(stuck.n, stuck.top)} 6 buổi rồi. Mình thử cách khác nhé.`, `${niuKg(stuck.n, stuck.top)}, 6 buổi rồi. Thử cách khác nhé.`]); }

  // dawdling, and long gaps between workouts
  if (nSets >= 6 && min >= 60 && min < 240 && min / nSets > 5.5) add(55, `${min} phút cho ${nSets} hiệp. ${pick('Tập hay lướt điện thoại?', 'Ngồi nghỉ cũng không ra cơ đâu.')}`, 'Nghỉ tối đa 2 phút giữa hiệp', 'slow', `${min} phút, ${nSets} hiệp. Đi dạo à?`, [`${min} phút cho ${nSets} hiệp. Nghỉ ngắn lại một chút là về sớm hơn đấy.`, `${min} phút, ${nSets} hiệp. Hơi thong thả.`]);
  if (before.length) { const last = Math.max(...before.map(x => x.startedAt)), gap = Math.round((dayStart(dayKey(t)) - dayStart(dayKey(last))) / 864e5); let off = false; for (let i = 1; i < gap && i < 60; i++) if (offDay(addDays(dayKey(t), -i))) off = true;
    if (gap >= 6 && !off) add(50 + Math.min(30, gap), `${gap} ngày không tập buổi nào. ${pick('Tưởng bỏ luôn rồi.', 'Cơ không chờ ai đâu.')}`, 'Tập lại trong 3 ngày tới', 'gap', `${gap} ngày mới gặp lại.`, [`${gap} ngày rồi mới gặp, vui quá. Mình tập đều lại nhé.`, `${gap} ngày mới gặp lại. Vui quá.`]); }

  // what went well: only with numbers to show for it
  const up = judged.map(e => { const p = prevSession(e.n, t), ps = p ? workSets(p.sets).filter(s => s.w > 0) : []; return ps.length && niuTop1(e.s) > niuTop1(ps) * 1.01 ? e.n : null; }).filter(Boolean);
  if (w.prs?.length) good.push(ptSay(pick(`Kỷ lục ${niuNames(w.prs)}. Đấy, làm được mà cứ kêu.`, `Phá kỷ lục ${niuNames(w.prs)}. Giờ đó là mức thấp nhất, đừng tụt.`), `Kỷ lục ${niuNames(w.prs)}! Giỏi quá.`));
  if (up.length >= 2) good.push(`${up.length} bài mạnh hơn lần trước. ${ptSay(pick('Cứ thế mà làm.', 'Tạm được.'), 'Tuyệt vời!')}`);
  if (need && !miss && !soft) good.push(`Đủ ${need}/${need} hiệp. ${ptSay(pick('Đúng việc phải làm, chưa có gì để khoe.', 'Thế mới gọi là tập.'), 'Trọn vẹn, tự hào về bạn.')}`);

  bad.sort((a, b) => b.p - a.p);
  const main = bad[0], cuts = bad.map(x => x.cut);
  if (!main && deload) cuts.push(['easy', 'Tuần nhẹ. Đừng ngứa tay.']); else if (!main && tired) cuts.push(['tired', 'Mệt mà vẫn tới. Được.']);
  if (w.prs?.length) cuts.push(['pr', w.prs.length > 1 ? `${w.prs.length} kỷ lục!` : `Kỷ lục ${niuLow(w.prs[0])}!`]); if (up.length >= 2) cuts.push(['up', `${up.length} bài mạnh hơn lần trước.`]); if (need && !miss && !soft) cuts.push(['full', `Đủ ${need}/${need} hiệp.`]); if (nSets && !main) cuts.push(['sets', `${nSets} hiệp, xong việc.`]);
  if (!main) {
    const say = deload ? 'Tuần giảm tải, tập nhẹ là đúng. Đừng ngứa tay.' : tired ? ptSay('Mệt mà vẫn tới. Được, hôm nay không mắng.', 'Mệt mà bạn vẫn tới. Giỏi lắm.') : good.shift() || ptSay(pick('Không có gì để chê. Lần sau khó hơn đấy.', 'Ổn. Đừng tự hài lòng sớm.'), 'Buổi tập đẹp. Nghỉ ngơi thôi.');
    const next = judged.map(e => e.r && [e.n, upPlan(e.n, Math.max(...e.s.map(s => s.w)), e.r), e.s]).find(x => x && x[2].every(s => s.r >= x[1].reps));
    return { bad: false, mood: 'go', say, more: good.slice(0, 1), fix: next ? `${exTitle(next[0])}: lên ${niuKg(next[0], next[1].w)}` : soft ? 'Ăn đủ, ngủ đủ, buổi sau tập thật' : 'Mỗi bài thêm ít nhất 1 rep', cuts };
  }
  return { bad: true, mood: ptSay('mad', 'think'), say: main.say, more: [...bad.slice(1, good.length ? 2 : 3).map(x => x.say), ...good.slice(0, 1)], fix: main.fix, cuts };
}

/* ---------- on screen ---------- */
// the words come out one by one
const niuFix = r => r.fix ? `<div class="rq-f"><small>Buổi sau</small><b>${esc(r.fix)}</b></div>` : '';
// what the partner ordered after the last session of this routine, shown again before it starts
function niuOrder(routineId, name) {
  const w = S.workouts.find(x => routineId ? x.routineId === routineId : x.name === name), f = w && niuRoast(w).fix; return f ? `<div class="rq-o">${niuHead()}<span><small>Dặn từ lần trước</small><b>${esc(f)}</b></span></div>` : '';
}
