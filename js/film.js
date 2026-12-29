// A short video of a finished workout: the lit 3D body turns once while the numbers come in, made for a story (9:16).
// The pictures are drawn on a canvas and recorded by the phone itself (MediaRecorder); nothing is sent anywhere.
// Sharing needs a fresh tap, so the finished video is shown first. Classic script: shares the global scope with the other js/*.js files.
const FILM_W = 720, FILM_H = 1280, FILM_LEN = 7;
const filmType = () => typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported ? '' : ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
const filmOk = () => liveCan() && !!HTMLCanvasElement.prototype.captureStream && !!filmType();

function filmText(w) { // what stands still in every picture, measured once
  const d = summaryData(w), rows = sumRows(w).filter(r => workSets(r.e.sets).length), n = rows.length > 4 ? 4 : rows.length;
  const best = r => { const l = workSets(r.e.sets); return r.k >= 0 ? r.e.sets[r.k] : l.reduce((a, s) => num(s.w) > num(a.w) || num(s.w) === num(a.w) && num(s.r) > num(a.r) ? s : a, l[0]); };
  return { title: sumTitle(w), date: `${sumDate(w)}, ${d.min} phút`, nums: sumNums(w, d), rows: [...rows].sort((a, b) => b.rec - a.rec).slice(0, n).map(r => ({ n: exTitle(r.e.name), s: fmtSet(best(r), r.e.name), rec: r.rec })), more: rows.length - n };
}
function filmPen(x, q) { // q: seconds
  const F = (s, wt = 500) => `${wt} ${s}px Geist, -apple-system, "SF Pro Display", sans-serif`, ease = (a, b) => { const k = Math.max(0, Math.min(1, (q - a) / b)); return 1 - (1 - k) ** 3; };
  const T = (s, X, Y, f, col, al = 'left', max = 0) => { x.font = f; x.fillStyle = col; x.textAlign = al; if (max && x.measureText(s).width > max) { while (s.length > 3 && x.measureText(s + '…').width > max) s = s.slice(0, -1); s = s.trimEnd() + '…'; } x.fillText(s, X, Y); return x.measureText(s).width; };
  const part = (a, fn) => { const k = ease(a, .7); if (k <= 0) return; x.save(); x.globalAlpha = k; x.translate(0, 26 * (1 - k)); fn(); x.restore(); };
  return { F, T, part };
}
function filmBack(x, body, q) { // the light and the body
  x.globalAlpha = 1; x.fillStyle = '#08090b'; x.fillRect(0, 0, FILM_W, FILM_H);
  const g = x.createRadialGradient(360, 380, 0, 360, 380, 470); g.addColorStop(0, `rgba(61,130,255,${.16 + .22 * Math.exp(-q * 1.1)})`); g.addColorStop(1, 'rgba(61,130,255,0)'); x.fillStyle = g; x.fillRect(0, 0, FILM_W, 860);
  if (body) x.drawImage(body, 0, 0, FILM_W, 820); const s = x.createLinearGradient(0, 560, 0, 822); s.addColorStop(0, 'rgba(8,9,11,0)'); s.addColorStop(1, '#08090b'); x.fillStyle = s; x.fillRect(0, 560, FILM_W, 264);
}
function filmPaint(x, body, t, q) { // t: texts. The title is there from the first picture: phones show that one as the cover
  const { F, T, part } = filmPen(x, q); filmBack(x, body, q);
  part(-1, () => { T(t.title, 44, 806, F(80), '#f4f5f7', 'left', 632); T(t.date, 46, 852, F(27, 400), '#8f949e'); });
  t.nums.forEach(([v, u, l, col], i) => part(.7 + i * .22, () => { const X = 44 + i * 217, nw = T(v, X, 948, F(v.length > 6 ? 38 : 62, 400), col || '#f4f5f7'); if (u) T(u, X + nw + 7, 948, F(27, 400), '#8f949e'); T(l, X, 984, F(24, 400), '#8f949e'); }));
  t.rows.forEach((r, i) => part(1.5 + i * .22, () => { const Y = 1052 + i * 46; x.fillStyle = 'rgba(255,255,255,.09)'; x.fillRect(44, Y - 34, 632, 1.5); T(r.s, 676, Y, F(26, 400), r.rec ? '#f2b544' : '#c9ced8', 'right'); T(r.n, 44, Y, F(26, 400), r.rec ? '#f2b544' : '#f4f5f7', 'left', 420); }));
  part(-1, () => { T('Gym Log', 44, 1246, F(28), '#6ba0ff'); if (t.more > 0) T(`và ${t.more} bài nữa`, 676, 1246, F(24, 400), '#8f949e', 'right'); });
}

let filmJob = null;
function filmStart(id) {
  const w = S.workouts.find(x => x.id === id); if (!w) return; const text = filmText(w);
  filmRun({ on: w, len: FILM_LEN, name: 'gym-log-buoi-tap', label: 'Quay video buổi tập', paint: (x, body, q) => filmPaint(x, body, text, q) });
}
async function filmRun(o) { // on: what the body shows, paint: one picture
  if (filmJob) return;
  if (lvState !== 'on' || !lv) { toast('Cơ thể 3D chưa sẵn sàng, thử lại sau vài giây'); return; }
  await document.fonts?.ready; const el = document.createElement('div'), cv = document.createElement('canvas'), x = cv.getContext('2d'), eng = lv; cv.width = FILM_W; cv.height = FILM_H; el.className = 'film'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', o.label);
  el.innerHTML = `<p>Đang quay, ${o.len} giây</p><div class="film-p"><i></i></div><button class="btn" data-film="x">Hủy</button>`; el.prepend(cv); document.body.append(el);
  const job = filmJob = { el, url: '', stop: null, name: o.name }, bar = el.querySelector('i'), type = filmType(), chunks = []; let rec = null, raf = 0, over = false;
  const tidy = () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hide); if (lv === eng) eng.film.off(); };
  const shut = msg => { if (over) return; over = true; tidy(); try { if (rec?.state === 'recording') { rec.onstop = null; rec.stop(); } } catch (e) { /* already stopped */ } filmClose(); if (msg) toast(msg); };
  const hide = () => { if (document.hidden) shut('Video dừng vì app bị ẩn'); }; job.stop = shut;
  document.addEventListener('visibilitychange', hide); el.addEventListener('click', e => { const k = e.target.closest('[data-film]')?.dataset.film; if (k === 'x') over ? filmClose() : shut(); else if (k === 'go') shareFile(job.file); });
  try {
    eng.film.on(o.on, FILM_W, 820); o.paint(x, eng.film.draw(0, o.len), 0);
    const st = cv.captureStream(30); rec = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 7e6 }); rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); }; rec.onerror = () => shut('Không quay được video trên máy này');
    rec.onstop = () => { if (over) return; over = true; tidy(); st.getTracks().forEach(t => t.stop()); const blob = new Blob(chunks, { type: type.split(';')[0] }); if (blob.size < 2e4) { filmClose(); toast('Không quay được video trên máy này'); return; } filmShow(job, blob); };
    rec.start(500); const t0 = performance.now();
    const step = now => { if (over) return; if (lv !== eng) return shut('Máy vừa ngắt 3D, thử quay lại nhé'); const q = Math.max(0, (now - t0) / 1000), k = Math.min(o.len, q); o.paint(x, eng.film.draw(k, o.len), k); bar.style.transform = `scaleX(${k / o.len})`; if (q >= o.len + .15) { if (rec.state === 'recording') rec.stop(); return; } raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  } catch (e) { shut('Không quay được video trên máy này'); }
}
function filmShow(job, blob) {
  job.file = new File([blob], `${job.name}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type }); job.url = URL.createObjectURL(blob);
  job.el.innerHTML = '<div class="row"><button class="cta line" data-film="x">Đóng</button><button class="cta" data-film="go">Chia sẻ</button></div>'; const v = document.createElement('video'); Object.assign(v, { src: job.url, muted: true, loop: true, autoplay: true, playsInline: true }); v.setAttribute('playsinline', ''); job.el.prepend(v); v.play().catch(() => {});
}
function filmClose() { const j = filmJob; if (!j) return; filmJob = null; j.el.remove(); if (j.url) setTimeout(() => URL.revokeObjectURL(j.url), 4000); }
