// The partner's diary: the week told as a comic, one panel a day, drawn from what the app has on record. Can be saved as one picture.
// Every line comes from real data (see niuRoast in roast.js); days marked sick or away are never scolded.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const ndHours = e => fmtNum(Math.round(sleepMin(e) / 6) / 10);
const ndDay = k => dowOf(dayStart(k)) === 7 ? 'Chủ nhật' : 'Thứ ' + (dowOf(dayStart(k)) + 1);
const ndDate = t => new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
const ndFirst = () => weekStart(dayStart(firstDataDay()));

// [{ k, cap, scene, mood, text, id?, end?, fix? }], the last one is the verdict on the week
function niuDiary(ws) {
  const today = dayKey(), first = firstDataDay(), now = ws === weekStart(), seedOf = k => Math.round(dayStart(k) / 864e5), cells = [];
  const days = Array.from({ length: 7 }, (_, i) => dayKey(ws + i * 864e5 + 12 * 36e5)).filter(k => k <= today && k >= first);
  const wos = days.flatMap(trainedOn), plan = weekGoal(ws), t = S.profile ? targets(S.profile) : null;
  // a day counts as planned only when a schedule was already in use by then
  const planned = k => plannedOn(dayStart(k) + 432e5) && (known => S.workouts.some(w => w.startedAt < dayStart(k) && (known ? w.routineId : weekSeq(dayStart(k) + 432e5).some(r => r.id === w.routineId && r.day === dowOf(dayStart(k))))))(S.planLog?.[weekStart(dayStart(k))] || schedOld(dayStart(k) + 432e5));
  const used = new Set(); let gyms = 0, dull = 0; // kinds of remarks told this week
  for (const k of days) {
    const pick = (...l) => l[seedOf(k) % l.length], w = trainedOn(k)[0], off = offDay(k), sl = S.sleep?.[k], p = (S.food[k] || []).length ? Math.round(dayTotals(k).p) : null;
    const put = (scene, mood, text, x) => cells.push({ k, cap: ndDay(k), scene, mood, text, ...x });
    if (w) { const c = niuRoast(w).cuts.find(x => !used.has(x[0])) || ['', ['Xong thêm một buổi.', 'Tập xong. Về ăn đi.', 'Được. Mai tiếp.', 'Mình ghi sổ rồi.'][dull++ % 4]], pr = c[0] === 'pr'; used.add(c[0]);
      put(pr ? 'win' : 'gym' + ['', 2, 3][gyms++ % 3], c[2] ? ptSay('mad', 'think') : pr ? 'go' : 'up', c[1], { id: w.id, cap: `${ndDay(k)} · ${plainName(w.name)}` }); }
    else if (off === 'sick') put('bed', 'zz', 'Ốm thì nằm yên. Không ai mắng.');
    else if (off) put('road', 'hi', 'Đi vắng. Nhớ về đấy.');
    else if (planned(k) && k === today) put('gym', 'hi', 'Hôm nay có lịch. Đi chưa?');
    else if (planned(k) && wos.length < plan) put('empty', ptSay('mad', 'think'), ptSay(pick('Có lịch mà không thấy đâu.', 'Mình đợi ở phòng tập. Một mình.', 'Tạ vẫn ở đó. Còn bạn thì không.'), 'Hôm nay lỡ buổi. Mai mình tập nhé.'));
    else if (sl && sleepMin(sl) < 360) put('night', 'tired', `Ngủ có ${ndHours(sl)} tiếng. ${ptSay('Cơ nào mọc nổi?', 'Tối nay ngủ sớm nhé.')}`);
    else if (t && p >= t.protein) put('food', 'eat', used.has('fed') ? `Lại ${p} g đạm. Ngoan.` : `${p} g đạm. Nghỉ vẫn biết ăn.`), used.add('fed');
    else if (t && p != null && p < t.protein * .7 && k < today) put('food', 'tired', used.has('thin') ? `Lại ${p} g đạm. Cơ đói rồi.` : `Ghi được ${p}/${t.protein} g đạm. ${ptSay('Vậy thôi à?', 'Ăn thêm chút nhé.')}`), used.add('thin');
    else if (sl && sleepMin(sl) >= 420) put('bed', 'zz', `Ngủ ${ndHours(sl)} tiếng. Cơ mọc lúc này đấy.`);
    else { // quiet days in a row share one panel
      const l = cells[cells.length - 1], n = l?.quiet ? l.quiet + 1 : 1;
      const text = n > 1 ? `${n} ngày im lặng. Mình đi dạo hết công viên rồi.` : pick('Ngày nghỉ. Mình đi dạo.', 'Không có gì để kể.');
      if (n > 1) Object.assign(l, { quiet: n, text, cap: `${ndDay(l.k)} – ${ndDay(k).toLowerCase()}`, mood: 'think' }); else put('field', 'idle', text, { quiet: 1 });
    }
  }
  if (!cells.length || (!S.workouts.length && cells.every(c => c.quiet))) return [];
  const n = wos.length, prs = wos.reduce((a, w) => a + (w.prs || []).length, 0), away = days.some(offDay), of = plan ? `${n}/${plan} buổi` : `${n} buổi`;
  const left = now ? plan - n : 0, short = plan ? n < plan : !n;
  const text = left > 0 ? `${of}. Còn ${left} buổi, mình đang đếm.` : !n ? (away ? 'Tuần này không tập. Khỏe rồi thì quay lại.' : ptSay('Cả tuần không một buổi. Mình tập một mình.', 'Tuần này chưa tập buổi nào. Tuần sau bắt đầu lại nhé.'))
    : short ? `${of}. ${away ? 'Có lý do, cho qua.' : ptSay('Thiếu là thiếu, đừng viện cớ.', 'Gần đủ rồi, tuần sau cố thêm nhé.')}` : `${of}. ${prs ? `Thêm ${prs} kỷ lục. ${ptSay('Khá đấy.', 'Giỏi quá!')}` : ptSay('Đủ. Tuần sau phải có kỷ lục.', 'Đủ cả tuần, tự hào về bạn.')}`;
  const rs = [...wos].sort((a, b) => b.startedAt - a.startedAt).map(niuRoast), fix = (rs.find(r => r.bad) || rs[0])?.fix;
  cells.push({ end: true, cap: now ? 'Tới giờ' : 'Chốt tuần', scene: short && !left ? 'empty' : 'win', mood: left > 0 ? 'hi' : short ? (away ? 'idle' : ptSay('mad', 'think')) : 'go', text, fix: fix || 'Tập buổi đầu tiên', fixCap: now ? 'Buổi sau' : 'Tuần sau' });
  return cells;
}
// rows of one wide panel or two narrow ones: long lines get a wide panel, and no narrow one is left alone
function ndRows(cells) {
  const rows = [];
  for (let i = 0; i < cells.length; i++) { const a = cells[i], b = cells[i + 1], s = c => c && !c.end && c.text.length <= 46; if (s(a) && s(b)) { rows.push([a, b]); i++; } else rows.push([a]); }
  return rows;
}

/* ---------- the places ---------- */
const ND_FLOOR = '<path d="M0 196h400v64H0z" fill="#0c1424"/><path d="M0 196h400" stroke="#2a4274" stroke-width="2"/>';
const ndRack = (a, b) => `<path d="M42 196V62M150 196V62M42 84h108M42 130h108" stroke="${a}" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M18 96h156" stroke="${b}" stroke-width="5" stroke-linecap="round"/>${[[26, 44], [38, 32], [154, 32], [166, 44]].map(([x, h]) => `<rect x="${x - 4}" y="${96 - h / 2}" width="8" height="${h}" rx="3" fill="${b}"/>`).join('')}`;
const ndBells = c => [[214, 20], [262, 24], [318, 28]].map(([x, h]) => `<path d="M${x} 182h30" stroke="${c}" stroke-width="5"/><rect x="${x - 5}" y="${182 - h / 2}" width="10" height="${h}" rx="3" fill="${c}"/><rect x="${x + 25}" y="${182 - h / 2}" width="10" height="${h}" rx="3" fill="${c}"/>`).join('');
const ndStars = [[30, 40], [84, 92], [128, 30], [190, 66], [236, 28], [372, 110], [352, 34], [60, 138]].map(([x, y], i) => `<circle class="nd-tw" style="animation-delay:${i * .3}s" cx="${x}" cy="${y}" r="${1.6 + i % 3 * .7}" fill="#cfe0ff"/>`).join('');
const ndMoon = '<circle cx="306" cy="58" r="26" fill="#ffe7ad"/><circle cx="317" cy="50" r="22" fill="#0f1a33"/>';
const ND_SCENE = {
  gym: () => `<path d="M0 0h400v260H0z" fill="#14213d"/><path d="M220 0h60l40 196H180z" fill="#1c2f57" opacity=".7"/><path d="M226 0h48v7h-48z" fill="#a9c8ff"/>${ndRack('#33518c', '#5c82c9')}${ndBells('#3b5c9e')}${ND_FLOOR}`,
  empty: () => `<path d="M0 0h400v260H0z" fill="#0c1323"/><path d="M78 0h40l56 196H22z" fill="#162341"/>${ndRack('#253a66', '#33508a')}${ndBells('#1c2c4e')}${ND_FLOOR}<path d="M400 0l-58 0M400 0l-44 34M400 0v56M366 0q4 22 34 32M350 0q6 38 50 50" stroke="#3a5287" stroke-width="1.6" fill="none"/>`,
  gym2: () => `<path d="M0 0h400v260H0z" fill="#162648"/><path d="M28 28h172v140H28z" fill="#233d75"/><path d="M60 28h44L56 168H28V120zM132 28h18l-48 140H84z" fill="#33559c" opacity=".55"/><path d="M28 28h172v140H28z" stroke="#4b70ba" stroke-width="4" fill="none"/><path d="M262 196V36h94v160M262 60h94" stroke="#3b5c9e" stroke-width="8" fill="none"/><path d="M309 62v56M294 118h30" stroke="#8fb0e8" stroke-width="4"/>${[0, 1, 2, 3, 4].map(i => `<path d="M286 ${138 + i * 12}h46" stroke="#5c82c9" stroke-width="8"/>`).join('')}${ND_FLOOR}`,
  gym3: () => `<path d="M0 0h400v260H0z" fill="#122044"/>${[26, 148, 270].map(x => `<path d="M${x} 22h104v78h-104z" fill="#ff9f6b" opacity=".85"/><path d="M${x} 66h104v34h-104z" fill="#c65b7a" opacity=".75"/><path d="M${x} 100V78h20v-14h18v22h24v-30h16v26h26v18z" fill="#1a2a55"/>`).join('')}<path d="M30 182h340M30 148h340M44 196v-58M356 196v-58" stroke="#33518c" stroke-width="6"/>${[56, 106, 156, 206, 256, 306].map((x, i) => [140, 174].map(y => `<path d="M${x} ${y}h28" stroke="#8fb0e8" stroke-width="4"/><rect x="${x - 3}" y="${y - 8 - i % 2}" width="9" height="${16 + i % 2 * 2}" rx="3" fill="#5c82c9"/><rect x="${x + 22}" y="${y - 8 - i % 2}" width="9" height="${16 + i % 2 * 2}" rx="3" fill="#5c82c9"/>`).join('')).join('')}${ND_FLOOR}`,
  win: () => `<path d="M0 0h400v260H0z" fill="#173a86"/><g class="nd-ray" fill="#2759c4">${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, p = d => `${(200 + Math.cos(a + d) * 420).toFixed(0)} ${(150 + Math.sin(a + d) * 420).toFixed(0)}`; return `<path d="M200 150L${p(-.13)}L${p(.13)}z"/>`; }).join('')}</g>${[[40, 60, '#ffd166'], [96, 28, '#fff'], [330, 44, '#ff8577'], [368, 96, '#ffd166'], [286, 22, '#fff'], [24, 120, '#ff8577']].map(([x, y, c], i) => `<rect class="nd-tw" style="animation-delay:${i * .2}s" x="${x}" y="${y}" width="9" height="5" rx="1.5" fill="${c}" transform="rotate(${i * 47} ${x} ${y})"/>`).join('')}`,
  night: () => `<path d="M0 0h400v260H0z" fill="#0f1a33"/>${ndMoon}${ndStars}<path d="M0 196V150h44v-34h52v48h38v-72h58v54h46v-28h50v44h40v-20h72v54z" fill="#1a2a4e"/><path d="M58 130h8M76 130h8M150 108h9M168 108h9M150 128h9M256 134h8M352 160h8" stroke="#ffe7ad" stroke-width="7"/>${ND_FLOOR}`,
  bed: () => `<path d="M0 0h400v260H0z" fill="#15203a"/><path d="M36 30h104v92H36z" fill="#0f1a33"/><circle cx="106" cy="62" r="17" fill="#ffe7ad"/><circle class="nd-tw" cx="60" cy="52" r="2.2" fill="#cfe0ff"/><circle class="nd-tw" cx="68" cy="94" r="1.8" fill="#cfe0ff"/><path d="M36 30h104v92H36zM88 30v92M36 76h104" stroke="#3d5ca0" stroke-width="5" fill="none"/>${ND_FLOOR}<path d="M190 196v-74h14v34h176v-18h12v58h-12v-12H204v12z" fill="#3d5ca0"/><path d="M204 156v-14q0 -10 12 -10h30q12 0 12 10v14z" fill="#c4d9ff"/><path d="M250 158q0 -14 20 -14h92q18 0 18 14v14H250z" fill="#2f6df0"/>`,
  road: () => `<path d="M0 0h400v260H0z" fill="#1a2c55"/><circle cx="292" cy="92" r="34" fill="#ffc27a"/><path d="M0 170l78 -84l60 58l54 -76l92 92l48 -42l68 60v30H0z" fill="#23407d"/><path d="M0 176h400v84H0z" fill="#101b33"/><path d="M176 176h48l90 84H86z" fill="#1d2a47"/><path d="M200 182v12M200 206v16M200 236v24" stroke="#f4f5f7" stroke-width="5"/>`,
  food: () => `<path d="M0 0h400v260H0z" fill="#182645"/><path d="M96 0v44" stroke="#3d5ca0" stroke-width="3"/><path d="M62 70q0 -28 34 -28t34 28z" fill="#ffc27a"/><path d="M62 70h68l54 126H8z" fill="#ffc27a" opacity=".1"/><path d="M0 168h400v92H0z" fill="#22355f"/><path d="M0 168h400" stroke="#3d5ca0" stroke-width="3"/><path d="M42 142h92q-4 34 -30 34H72q-26 0 -30 -34z" fill="#c4d9ff"/><path d="M50 142q8 -24 24 -16q10 -20 28 -4q18 -6 24 20z" fill="#7ad17f"/><circle cx="92" cy="132" r="9" fill="#ff8577"/><path class="nd-st" d="M74 108q-8 -10 0 -20M104 104q-8 -10 0 -20" stroke="#8fb0e8" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M336 176v-44h28v44z" fill="#8fd3ff" opacity=".75"/>`,
  field: () => `<path d="M0 0h400v260H0z" fill="#17294f"/><circle cx="86" cy="64" r="22" fill="#cfe0ff"/><path d="M214 58q4 -18 22 -14q12 -18 32 -4q20 -4 20 18z" fill="#2c4a8a"/><path d="M0 170q90 -52 200 -8t200 -20v118H0z" fill="#1f4a5c"/><path d="M0 204q120 -34 230 -8t170 -8v72H0z" fill="#17363f"/><path d="M40 212l-5 -15M42 212l1 -18M44 212l7 -14M330 210l-5 -15M332 210l1 -18M334 210l7 -14M188 226l-5 -13M190 226l1 -16M192 226l7 -12" stroke="#5fae7b" stroke-width="3.4" stroke-linecap="round"/>`,
};
const ndScene = (s, w, h) => `<svg xmlns="http://www.w3.org/2000/svg" class="nd-bg" viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true"${w ? ` width="${w}" height="${h}"` : ''}>${ND_SCENE[s]()}</svg>`;

/* ---------- the page ---------- */
let ndWeek = null, ndBusy = false;
function openDiary(ws) {
  const last = weekStart(), lo = Math.min(ndFirst(), last); // on Monday the week to read is the one that has just ended
  ndWeek = ws = weekStart(Math.max(lo, Math.min(last, ws ?? (dowOf(Date.now()) === 1 ? last - 3 * 864e5 : last))) + 36e5 * 12);
  const cells = niuDiary(ws), n = niuData(); if (cells.length && !(n.read >= ws)) { n.read = ws; save(); }
  let i = 0;
  const cell = (c, wide) => { const tag = c.end ? 'div' : 'button', at = c.end ? '' : c.id ? `data-act="reviewOpen" data-id="${esc(c.id)}"` : `data-act="openDay" data-k="${c.k}"`;
    return `<${tag} class="nd-p${wide ? ' w' : ''}${i % 2 ? ' r' : ''}" style="--i:${i++}" ${at}>${ndScene(c.scene)}<span class="nd-c">${esc(c.cap)}</span><span class="nd-b">${esc(c.text)}</span><span class="niu nd-n" data-m="${c.mood}" aria-hidden="true">${niuSvg()}</span></${tag}>`; };
  const end = cells[cells.length - 1];
  openSheet(`<div class="sheet-h"><h3>Nhật ký tuần</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="nd-nav"><button data-act="diaryNav" data-v="-1" aria-label="Tuần trước" ${ws <= lo ? 'disabled' : ''}>${ic('back')}</button><b>${ndDate(ws)} – ${ndDate(ws + 6.5 * 864e5)}</b><button data-act="diaryNav" data-v="1" aria-label="Tuần sau" ${ws >= last ? 'disabled' : ''}>${ic('chev')}</button></div>
    ${cells.length ? `<div class="nd">${ndRows(cells).map(r => r.map(c => cell(c, r.length < 2)).join('')).join('')}</div>${niuFix(end).replace('Buổi sau', end.fixCap)}
    <button class="cta nd-save" data-act="diarySave">${ic('download')} Lưu thành ảnh</button>` : `<div class="empty">${niu('zz', 'n-e')}<p>Chưa có gì để kể.</p></div>`}`);
  $('#sheetPanel').scrollTop = 0;
}

/* ---------- the week as one picture ---------- */
const ndImg = svg => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
// The partner in a pose, with the styles of the page written into the drawing: an SVG used as an image cannot see the style sheet
function ndPose(mood) {
  const box = document.createElement('div'); box.className = 'nd-pose'; box.innerHTML = `<span class="niu" data-m="${mood}">${niuSvg()}</span>`; document.body.append(box);
  const svg = box.querySelector('svg'), gone = [];
  for (const e of svg.querySelectorAll('g,path,ellipse,circle,rect,text')) {
    const c = getComputedStyle(e); if (c.display === 'none') { gone.push(e); continue; }
    if (e.matches('.n-al,.n-ar,.n-fl,.n-fr')) { if (c.transform !== 'none') e.setAttribute('transform', c.transform); e.style.transition = 'none'; } // these turn around the shoulder and the elbow, the origin of their group
    else if (c.transform !== 'none' && !e.hasAttribute('transform')) e.style.cssText += `;transform:${c.transform};transform-origin:${c.transformOrigin};transform-box:fill-box`;
    e.style.opacity = c.opacity;
  }
  gone.forEach(e => e.remove()); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('viewBox', '-30 -20 300 272'); svg.setAttribute('width', 600); svg.setAttribute('height', 544);
  const out = new XMLSerializer().serializeToString(svg); box.remove(); return out;
}
async function diaryImage(ws) {
  const cells = niuDiary(ws), rows = ndRows(cells), end = cells[cells.length - 1], W = 1080, M = 40, G = 16, c = document.createElement('canvas'), x = c.getContext('2d');
  try { await document.fonts?.ready; } catch (e) { /* system font */ }
  const F = (s, w = 500) => `${w} ${s}px Geist, -apple-system, system-ui, sans-serif`;
  const wrap = (s, max) => { const out = ['']; for (const w of s.split(' ')) { const t = out[out.length - 1] ? out[out.length - 1] + ' ' + w : w; if (x.measureText(t).width > max && out[out.length - 1]) out.push(w); else out[out.length - 1] = t; } return out; };
  let y = 210;
  const plan = rows.map(r => { const wide = r.length < 2, w = wide ? W - 2 * M : (W - 2 * M - G) / 2, fs = wide ? 42 : 36, lh = fs * 1.34, bw = wide ? w - 400 : w - 56; x.font = F(fs);
    const ls = r.map(q => wrap(q.text, bw - 64)), bh = Math.max(...ls.map(l => l.length * lh + 52)), h = wide ? Math.max(400, bh + 170) : bh + 400, o = { r, wide, w, h, fs, lh, bw, ls, y }; y += h + G; return o; });
  x.font = F(46); const fix = wrap(end.fix, W - 2 * M - 88), fh = 110 + fix.length * 60; c.width = W; c.height = Math.round(y + fh + 130);
  x.fillStyle = '#08090b'; x.fillRect(0, 0, W, c.height); x.fillStyle = '#f4f5f7'; x.font = F(68); x.fillText(`Nhật ký của ${ptName()}`, M, 112); x.fillStyle = '#8f949e'; x.font = F(38, 400); x.fillText(`${ndDate(ws)} – ${ndDate(ws + 6.5 * 864e5)}`, M, 168);
  const pose = {}; for (const m of new Set(cells.map(q => q.mood))) pose[m] = await ndImg(ndPose(m));
  let i = 0;
  for (const o of plan) for (let j = 0; j < o.r.length; j++) {
    const q = o.r[j], px = M + j * (o.w + G), right = i++ % 2, ls = o.ls[j], bg = await ndImg(ndScene(q.scene, Math.ceil(o.w), Math.ceil(o.h)));
    x.save(); x.beginPath(); x.roundRect(px, o.y, o.w, o.h, 36); x.clip(); x.drawImage(bg, px, o.y, o.w, o.h);
    const nw = o.wide ? 360 : 310, nh = nw * 272 / 300, nx = o.wide ? (right ? px + 14 : px + o.w - nw - 14) : px + (o.w - nw) / 2; x.drawImage(pose[q.mood], nx, o.y + o.h - nh - 14, nw, nh);
    x.font = F(30); let cap = q.cap; while (x.measureText(cap).width > o.w - 100 && cap.length > 4) cap = cap.replace(/.…?$/, '…');
    x.fillStyle = 'rgba(8,9,11,.62)'; x.beginPath(); x.roundRect(px + 24, o.y + 24, x.measureText(cap).width + 44, 54, 27); x.fill(); x.fillStyle = '#f4f5f7'; x.fillText(cap, px + 46, o.y + 61);
    x.font = F(o.fs); const bh = ls.length * o.lh + 44, bx = o.wide ? (right ? px + o.w - o.bw - 28 : px + 28) : px + 28, by = o.wide ? o.y + 78 + (o.h - 78 - bh) / 2 : o.y + 98;
    x.fillStyle = '#f4f5f7'; x.beginPath(); x.roundRect(bx, by, o.bw, bh, 32); x.fill(); x.beginPath();
    if (o.wide) { const tx = right ? bx : bx + o.bw, s = right ? -1 : 1, ty = by + bh / 2; x.moveTo(tx - s * 4, ty - 18); x.lineTo(tx + s * 24, ty + 8); x.lineTo(tx - s * 4, ty + 22); } else { const tx = px + o.w / 2; x.moveTo(tx - 20, by + bh - 3); x.lineTo(tx + 2, by + bh + 24); x.lineTo(tx + 20, by + bh - 3); }
    x.fill(); x.fillStyle = '#0a0b0d'; ls.forEach((l, n) => x.fillText(l, bx + 32, by + 22 + o.lh * (n + .74))); x.restore();
  }
  x.fillStyle = '#13213f'; x.beginPath(); x.roundRect(M, y, W - 2 * M, fh, 36); x.fill(); x.fillStyle = '#9cc0ff'; x.font = F(34, 400); x.fillText(end.fixCap, M + 44, y + 62); x.fillStyle = '#f4f5f7'; x.font = F(46); fix.forEach((l, n) => x.fillText(l, M + 44, y + 122 + n * 60));
  x.fillStyle = '#3d82ff'; x.font = F(38); x.fillText('Gym Log', M, y + fh + 82);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
const diaryActs = {
  diary: d => openDiary(d.w ? +d.w : undefined),
  diaryNav: d => openDiary(ndWeek + d.v * 7 * 864e5 + 36e5 * 12),
  diarySave: async (d, b) => {
    if (ndBusy) return; ndBusy = true; b.disabled = true;
    try { await shareFile(new File([await diaryImage(ndWeek)], `nhat-ky-tuan-${dayKey(ndWeek)}.png`, { type: 'image/png' })); } catch (e) { toast('Không tạo được ảnh, thử lại nhé'); }
    ndBusy = false; b.disabled = false;
  },
};
