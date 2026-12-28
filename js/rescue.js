// Runs first and stands on its own. When the app could not start, it offers a way to the data instead of a black screen.
// Two starts in a row that never got through (frozen), or a start that threw an error, bring it up.
(() => {
  const TEST_ = location.search === '?test' ? '-test' : '', KEY_ = 'gymlog.v1', BOOT = 'gymlog.boot' + TEST_, BIG_ = 'gymlog.big' + TEST_;
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const tries = +get(BOOT) || 0; let up = false, shown = false; put(BOOT, tries + 1);
  window.RESCUE = tries >= 2; // js/core.js then opens empty and saves nothing
  const calm = () => put(BOOT, null);
  window.gymOk = () => { up = true; if (!window.RESCUE) setTimeout(calm, 1500); }; // js/main.js, after the first screen is drawn
  addEventListener('pagehide', () => { if (!shown) calm(); }); // closed by hand, not frozen
  document.addEventListener('visibilitychange', () => { if (document.hidden && !shown) calm(); });

  const db = () => new Promise((ok, bad) => { const r = indexedDB.open('gymlog-media' + TEST_, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
  const kv = async (mode, f) => { const d = await db(); try { return await new Promise((ok, bad) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => bad(t.error); }); } finally { d.close(); } };
  const read = async () => (get(BIG_) === '1' && await kv('readonly', s => s.get('state')).catch(() => null)) || get(KEY_) || '';
  const write = async txt => { // the mark tells another open tab to take this over (revTake in js/core.js)
    if (get(BIG_) === '1') await kv('readwrite', s => s.put(txt, 'state')); else if (!put(KEY_, txt)) return false; put('gymlog.rev' + TEST_, 'cuu-ho' + Date.now()); return true;
  };
  const keep = async () => { // what was there stays in the phone before anything is changed: in the list of saved copies, or as it is when it cannot be read
    const t = await read(); if (!t) return; let d = null; try { d = JSON.parse(t); } catch (e) { /* unreadable */ }
    if (!d) { await kv('readwrite', s => s.put({ t: Date.now(), txt: t }, 'rescue')); return; }
    const l = await kv('readonly', s => s.get('snaps')) || []; await kv('readwrite', s => s.put([{ t: Date.now(), why: 'Trước khi cứu hộ', n: d.workouts?.length || 0, txt: t }, ...l], 'snaps'));
  };
  // an older copy lacks the newest records: the account must give them back, not be told they were deleted
  const resync = () => { if (TEST_) return; try { const c = JSON.parse(get('gymlog.account')); if (c) { c.seq = 0; c.snap = {}; if (!put('gymlog.account', JSON.stringify(c))) throw 0; } } catch (e) { put('gymlog.account', null); } };
  const again = async () => { calm(); try { await Promise.race([(await navigator.serviceWorker?.getRegistration())?.update(), new Promise(r => setTimeout(r, 4000))]); } catch (e) { /* offline */ } location.reload(); };

  async function show() {
    if (shown) return; shown = true; try { stateReady = false; } catch (e) { /* core.js did not load */ } // nothing half started may write over the data
    const say = t => { box.querySelector('.rq-m').textContent = t; }, box = document.createElement('div'); box.id = 'rescue';
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#08090b;color:#f2f4f8;font:17px/1.45 -apple-system,system-ui,sans-serif;overflow:auto;padding:max(60px,env(safe-area-inset-top)) 22px 40px';
    box.innerHTML = '<h1 style="font-size:28px;margin:0 0 8px">App chưa mở được</h1><p style="margin:0 0 24px;color:#9aa3b2">Dữ liệu vẫn nằm trong máy. Đừng xóa app.</p><div class="rq-b"></div><p class="rq-m" role="status" style="color:#9aa3b2;font-size:15px"></p>';
    const btn = (t, f, main) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'display:block;width:100%;min-height:52px;margin:0 0 10px;border:0;border-radius:26px;font:600 17px -apple-system,system-ui,sans-serif;color:#fff;background:' + (main ? '#3d82ff' : '#1b1e25'); b.onclick = async () => { b.disabled = true; try { await f(); } catch (e) { say('Chưa làm được. Thử lại hoặc chọn cách khác.'); } b.disabled = false; }; box.querySelector('.rq-b').append(b); };
    document.body.append(box);
    btn('Thử mở lại', again, true);
    btn('Lưu dữ liệu ra file', async () => { const t = await read(); if (!t) { say('Không thấy dữ liệu nào.'); return; } const f = new File([t], 'gymlog-cuu-ho.json', { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); say('Đã lưu file.'); } catch (e) { if (e.name !== 'AbortError') throw e; } return; } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); say('Đã lưu file.'); });
    let d = null; try { d = JSON.parse(await read()); } catch (e) { /* unreadable */ }
    if (d?.active) btn('Bỏ buổi đang tập rồi mở', async () => { await keep(); d.active = null; if (!await write(JSON.stringify(d))) throw 0; await again(); });
    const l = await kv('readonly', s => s.get('snaps')).catch(() => null) || [];
    for (const x of l.filter(q => q.txt).slice(0, 3)) btn('Dùng bản lưu ' + new Date(x.t).toLocaleString('vi-VN', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) + ', ' + (x.n || 0) + ' buổi' + (x.why ? ' (' + x.why.toLowerCase() + ')' : ''), async () => { if (!confirm('Thay dữ liệu hiện tại bằng bản lưu này? Những gì ghi sau lúc đó sẽ không có.')) return; await keep(); resync(); if (!await write(x.txt)) throw 0; await again(); });
  }
  window.gymRescue = show;
  addEventListener('load', () => { if (window.RESCUE || !up) show(); });
})();
