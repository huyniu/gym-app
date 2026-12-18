// Motion: screen enter animation, rings and numbers that count up, iOS-style collapsing title, finger-scrub on charts.
// Classic script loaded last: wraps the global render() from views.js.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const main = document.getElementById('main');
  let lastView = null, enterT = 0;
  const parseNum = t => { const m = /^-?[\d.]+(,\d+)?/.exec(t); return m ? { v: parseFloat(m[0].replace(/\./g, '').replace(',', '.')), dec: m[1] ? m[1].length - 1 : 0, rest: t.slice(m[0].length) } : null; };
  function countUp(root) {
    const els = root.querySelectorAll('.rings-list b, .stat b, .eat b, .nring-k b, .rc-big');
    const t0 = performance.now(), D = 750, items = [];
    els.forEach(el => { const n = el.firstChild; if (!n || n.nodeType !== 3) return; const p = parseNum(n.textContent); if (!p || !p.v) return; items.push([n, p]); });
    if (!items.length) return;
    const step = now => {
      const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      for (const [n, p] of items) { if (!n.isConnected) continue; const v = p.v * e; n.textContent = (p.dec ? v.toLocaleString('vi-VN', { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec }) : Math.round(v).toLocaleString('vi-VN')) + p.rest; }
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const base = render;
  render = function () {
    const view = tab + (tab === 'workout' && S.active ? ':active' : '');
    const entered = view !== lastView; lastView = view;
    base.apply(this, arguments);
    if (!entered || still.matches) return;
    main.classList.remove('enter'); document.body.classList.remove('entering'); void main.offsetWidth; main.classList.add('enter'); document.body.classList.add('entering');
    clearTimeout(enterT); enterT = setTimeout(() => { main.classList.remove('enter'); document.body.classList.remove('entering'); }, 1300); // later re-renders must not replay it
    countUp(main);
  };
  // Large title shrinks once the page scrolls, like iOS
  let compact = false;
  addEventListener('scroll', () => { const c = scrollY > 28; if (c !== compact) { compact = c; document.body.classList.toggle('scrolled', c); } }, { passive: true });

  // Finger scrub on line charts: a guide line and a bubble follow the finger to the nearest point
  function scrub(e) {
    const svg = e.target.closest?.('svg.chart'); if (!svg || !svg.dataset.pts) return;
    const pts = JSON.parse(svg.dataset.pts), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    const x = (e.clientX - r.left) / r.width * vb.width;
    let best = 0; pts.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(pts[best][0] - x)) best = i; });
    const [px, py, label, val] = pts[best], g = svg.querySelector('.ch-scrub');
    g.removeAttribute('display');
    g.querySelector('line').setAttribute('x1', px); g.querySelector('line').setAttribute('x2', px);
    g.querySelector('circle').setAttribute('cx', px); g.querySelector('circle').setAttribute('cy', py);
    const tip = svg.closest('.chart-wrap').querySelector('.chart-tip');
    tip.innerHTML = `<b>${val}</b> · ${label}`; tip.classList.add('on');
    if (best !== svg._last && navigator.vibrate && e.pointerType === 'touch') { try { navigator.vibrate(4); } catch (er) {} }
    svg._last = best;
  }
  document.addEventListener('pointerdown', e => { const svg = e.target.closest?.('svg.chart'); if (svg?.dataset.pts) { try { svg.setPointerCapture(e.pointerId); } catch (er) { /* pointer already gone */ } scrub(e); } });
  document.addEventListener('pointermove', e => { const svg = e.target.closest?.('svg.chart'); if (svg?.dataset.pts && (e.pointerType === 'mouse' || svg.hasPointerCapture?.(e.pointerId))) scrub(e); });
})();
