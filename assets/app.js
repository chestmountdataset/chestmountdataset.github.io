/* ChestNav dataset site: map, histogram, walk table. Vanilla JS, no dependencies. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs = {}, parent) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* tooltip */
  const tip = $('#tip');
  const showTip = (html, x, y) => {
    tip.innerHTML = html; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - r.width - 8)) + 'px';
    tip.style.top = Math.max(8, y - r.height - 12 < 8 ? y + 18 : y - r.height - 12) + 'px';
  };
  const hideTip = () => { tip.hidden = true; };
  const describe = w => `<b>${esc(w.id)}</b> · ${esc(w.env === 'outdoor' ? 'outdoor' : 'indoor and mixed')}<br>` +
    `${w.min.toFixed(1)} min · ${w.km.toFixed(2)} km · ${w.speed.toFixed(2)} m/s` +
    (w.site ? `<br>${esc(w.site)}: ${w.entries} ${w.entries === 1 ? 'entry' : 'entries'}, ${w.floor_changes} floor changes` : '') +
    (w.motion !== 'normal' ? `<br>${esc(w.motion)}` : '');

  /* navigation */
  const nav = $('#nav'), toggle = $('.navtoggle');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', open);
  });
  nav.addEventListener('click', e => { if (e.target.tagName === 'A') { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', false); } });
  const links = [...nav.querySelectorAll('a')];
  const spy = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id));
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(a => { const s = $(a.hash); if (s) spy.observe(s); });

  /* copy citation */
  document.querySelectorAll('.copy').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#' + b.dataset.target).textContent); b.textContent = 'Copied'; }
    catch { b.textContent = 'Select and copy'; }
    setTimeout(() => { b.textContent = 'Copy'; }, 1600);
  }));

  /* keep chart text readable when a fixed viewBox is drawn small */
  const fitText = (host, svg, W) => {
    const set = () => svg.style.setProperty('--fs', Math.min(16, Math.max(11, 11 * W / (host.clientWidth || W))).toFixed(1) + 'px');
    set(); addEventListener('resize', set);
  };

  /* map of the reference trajectories */
  function drawMap(tracks, byId) {
    const host = $('#map');
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const t of tracks) for (const s of t.segs) for (let i = 0; i < s.length; i += 2) {
      x0 = Math.min(x0, s[i]); x1 = Math.max(x1, s[i]); y0 = Math.min(y0, s[i + 1]); y1 = Math.max(y1, s[i + 1]);
    }
    const pad = 40, w = x1 - x0 + 2 * pad, h = y1 - y0 + 2 * pad;
    const svg = el('svg', { viewBox: `${x0 - pad} ${-(y1 + pad)} ${w} ${h}`, preserveAspectRatio: 'xMidYMid meet' }, host);
    const g = el('g', {}, svg);
    const order = [...tracks].sort((a, b) => (a.env === 'i') - (b.env === 'i'));   // indoor walks on top
    for (const t of order) {
      const d = t.segs.map(s => { let p = ''; for (let i = 0; i < s.length; i += 2) p += (i ? 'L' : 'M') + s[i] + ' ' + (-s[i + 1]); return p; }).join('');
      const line = el('path', { d, class: 'track ' + t.env }, g);
      const hit = el('path', { d, class: 'hit', tabindex: -1 }, g);
      const on = e => { g.classList.add('dim'); line.classList.add('hot'); showTip(describe(byId[t.id]), e.clientX, e.clientY); };
      hit.addEventListener('pointermove', on);
      hit.addEventListener('pointerleave', () => { g.classList.remove('dim'); line.classList.remove('hot'); hideTip(); });
    }
    /* scale bar: 200 m */
    const sc = el('g', { class: 'scale' }, svg), sx = x0 - pad + 30, sy = -(y0 - pad) - 34;
    el('line', { x1: sx, y1: sy, x2: sx + 200, y2: sy, 'vector-effect': 'non-scaling-stroke' }, sc);
    const tx = el('text', { x: sx + 100, y: sy - 14, 'text-anchor': 'middle' }, sc); tx.textContent = '200 m';
    tx.style.fontSize = (w / host.clientWidth * 11) + 'px';
    addEventListener('resize', () => { tx.style.fontSize = (w / host.clientWidth * 11) + 'px'; });
  }

  /* one walk: top view and height profile, linked by the pointer */
  function drawExample(ex, walk) {
    const top = $('#ex-top'), hh = $('#ex-height');
    const pts = [];                                    // [x, y, t, inside]
    for (const s of ex.segs) for (let i = 0; i < s.xyt.length; i += 3) pts.push([s.xyt[i], s.xyt[i + 1], s.xyt[i + 2], s.inside]);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = 14;
    const vw = x1 - x0 + 2 * pad, vh = y1 - y0 + 2 * pad;
    const svg = el('svg', { viewBox: `${x0 - pad} ${-(y1 + pad)} ${vw} ${vh}`, preserveAspectRatio: 'xMidYMid meet' }, top);
    const px = () => Math.max(vw / top.clientWidth, vh / top.clientHeight);          // metres per screen pixel
    for (const s of ex.segs) {
      let d = ''; for (let i = 0; i < s.xyt.length; i += 3) d += (i ? 'L' : 'M') + s.xyt[i] + ' ' + (-s.xyt[i + 1]);
      el('path', { d, class: 'ex ' + (s.inside ? 'i' : 'o') }, svg);
    }
    const marks = el('g', {}, svg);
    const dot = el('circle', { class: 'dot', r: 0, visibility: 'hidden' }, svg);
    function layoutMarks() {
      marks.replaceChildren(); const u = px(), r = 5 * u;
      const label = (x, y, text, dx, dy, anchor) => { const t = el('text', { x: x + dx * u, y: -y + dy * u, class: 'lbl', 'text-anchor': anchor }, marks); t.textContent = text; t.style.fontSize = 11 * u + 'px'; };
      const [sx, sy] = pts[0];
      el('path', { class: 'mark start', d: `M${sx} ${-sy - 1.2 * r}L${sx + 1.1 * r} ${-sy + 0.8 * r}L${sx - 1.1 * r} ${-sy + 0.8 * r}Z` }, marks);
      label(sx, sy, 'Start', 10, 14, 'start');
      for (const e of ex.events) {
        if (e.kind === 'entry') { el('circle', { class: 'mark', cx: e.x, cy: -e.y, r }, marks); label(e.x, e.y, 'Entry', -9, -8, 'end'); }
        if (e.kind === 'exit') { el('rect', { class: 'mark', x: e.x - r, y: -e.y - r, width: 2 * r, height: 2 * r }, marks); label(e.x, e.y, 'Exit', 10, 14, 'start'); }
      }
      const bx = x0 - pad + 6 * u, by = -(y0 - pad) - 8 * u;
      el('line', { x1: bx, y1: by, x2: bx + 20, y2: by, stroke: 'var(--ink-2)', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }, marks);
      label(bx + 10, -by, '20 m', 0, -6, 'middle');
      dot.setAttribute('r', 5 * u);
    }
    layoutMarks(); addEventListener('resize', layoutMarks);
    const posAt = t => {
      let k = 1; while (k < pts.length - 1 && pts[k][2] < t) k++;
      const a = pts[k - 1], b = pts[k], f = b[2] > a[2] ? Math.min(1, Math.max(0, (t - a[2]) / (b[2] - a[2]))) : 0;
      return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
    };

    /* height against time */
    const W = 560, H = 315, m = { l: 44, r: 12, t: 14, b: 40 }, T = ex.height.t, Z = ex.height.h;
    const tin = ex.events.find(e => e.kind === 'entry').t, tout = ex.events.find(e => e.kind === 'exit').t;
    const zmin = Math.floor(Math.min(...Z) / 5) * 5, zmax = Math.ceil(Math.max(...Z) / 5) * 5, tmax = Math.ceil(ex.dur / 60) * 60;
    const X = t => m.l + (W - m.l - m.r) * t / tmax, Y = z => m.t + (H - m.t - m.b) * (1 - (z - zmin) / (zmax - zmin));
    const g = el('svg', { viewBox: `0 0 ${W} ${H}` }, hh);
    fitText(hh, g, W);
    el('rect', { class: 'band', x: X(tin), y: m.t, width: X(tout) - X(tin), height: H - m.t - m.b }, g);
    const grid = el('g', { class: 'grid' }, g);
    for (let z = zmin; z <= zmax; z += 5) { el('line', { x1: m.l, x2: W - m.r, y1: Y(z), y2: Y(z) }, grid); el('text', { x: m.l - 8, y: Y(z) + 4, 'text-anchor': 'end' }, g).textContent = z; }
    for (let t = 0; t <= tmax; t += 60) el('text', { x: X(t), y: H - m.b + 16, 'text-anchor': 'middle' }, g).textContent = t / 60;
    el('text', { x: m.l + (W - m.l - m.r) / 2, y: H - 6, 'text-anchor': 'middle' }, g).textContent = 'Time [min]';
    el('text', { transform: `translate(11 ${m.t + (H - m.t - m.b) / 2}) rotate(-90)`, 'text-anchor': 'middle' }, g).textContent = 'Height above the start [m]';
    const part = (a, b, cls) => { let d = ''; T.forEach((t, i) => { if (t >= a && t <= b) d += (d ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(Z[i]).toFixed(1); }); el('path', { d, class: 'ex ' + cls }, g); };
    part(0, tin, 'o'); part(tin, tout, 'i'); part(tout, Infinity, 'o');
    const cross = el('line', { class: 'cross', y1: m.t, y2: H - m.b, visibility: 'hidden' }, g);
    const hdot = el('circle', { class: 'dot', r: 5, visibility: 'hidden' }, g);
    const hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }, g);
    const mmss = t => Math.floor(t / 60) + ':' + String(Math.round(t % 60)).padStart(2, '0');
    hit.addEventListener('pointermove', e => {
      const r = hit.getBoundingClientRect(), t = Math.min(ex.dur, Math.max(0, (e.clientX - r.left) / r.width * tmax));
      let i = 0; while (i < T.length - 1 && T[i] < t) i++;
      const f = ex.events.find(v => v.kind === 'floor' && Math.abs(v.t - t) <= Math.max(6, v.dur));
      const [x, y] = posAt(t);
      cross.setAttribute('x1', X(t)); cross.setAttribute('x2', X(t)); cross.setAttribute('visibility', 'visible');
      hdot.setAttribute('cx', X(t)); hdot.setAttribute('cy', Y(Z[i])); hdot.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', x); dot.setAttribute('cy', -y); dot.setAttribute('visibility', 'visible');
      showTip(`<b>${mmss(t)}</b> · ${t >= tin && t < tout ? 'inside the building' : 'outdoors'}<br>${Z[i] >= 0 ? '+' : '−'}${Math.abs(Z[i]).toFixed(1)} m` +
        (f ? `<br>${f.by}, floor ${f.a} to ${f.b}` : ''), e.clientX, e.clientY);
    });
    hit.addEventListener('pointerleave', () => { for (const n of [cross, hdot, dot]) n.setAttribute('visibility', 'hidden'); hideTip(); });
    if (walk) $('#ex-cap').textContent = `Walk ${walk.id} (${walk.min.toFixed(1)} min, ${walk.km.toFixed(2)} km): ` + $('#ex-cap').textContent.replace(/^One indoor and mixed walk: /, '');
  }

  /* histogram of recording durations, stacked by environment */
  function drawHist(walks) {
    const host = $('#hist'), W = 420, H = 270, m = { l: 36, r: 8, t: 10, b: 40 };
    const bins = Array.from({ length: 9 }, (_, i) => ({ lo: i * 5, o: 0, i: 0 }));
    for (const w of walks) { const b = bins[Math.min(8, Math.floor(w.min / 5))]; w.env === 'outdoor' ? b.o++ : b.i++; }
    const ymax = Math.ceil(Math.max(...bins.map(b => b.o + b.i)) / 10) * 10;
    const pw = W - m.l - m.r, ph = H - m.t - m.b, bw = pw / bins.length;
    const y = v => m.t + ph * (1 - v / ymax);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}` }, host);
    fitText(host, svg, W);
    const grid = el('g', { class: 'grid' }, svg);
    for (let v = 0; v <= ymax; v += 10) {
      el('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, grid);
      el('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, svg).textContent = v;
    }
    const round = (x, yy, w, h, r) => h <= 0 ? '' : `M${x} ${yy + h}V${yy + Math.min(r, h)}Q${x} ${yy} ${x + r} ${yy}H${x + w - r}Q${x + w} ${yy} ${x + w} ${yy + Math.min(r, h)}V${yy + h}Z`;
    bins.forEach((b, k) => {
      const x = m.l + k * bw + 3, w = bw - 6, gap = b.o && b.i ? 2 : 0;
      const ho = ph * b.o / ymax, hi = ph * b.i / ymax;
      if (b.o) el('path', { class: 'bar1', d: b.i ? `M${x} ${y(0)}V${y(b.o)}H${x + w}V${y(0)}Z` : round(x, y(b.o), w, ho, 4) }, svg);
      if (b.i) el('path', { class: 'bar2', d: round(x, y(b.o + b.i), w, hi - gap, 4) }, svg);
      el('text', { x: m.l + k * bw, y: H - m.b + 16, 'text-anchor': 'middle' }, svg).textContent = b.lo;
      const hit = el('rect', { class: 'barhit', x: m.l + k * bw, y: m.t, width: bw, height: ph }, svg);
      const html = `<b>${b.lo} to ${b.lo + 5} min</b><br>${b.o} outdoor<br>${b.i} indoor and mixed<br>${b.o + b.i} recordings`;
      hit.addEventListener('pointermove', e => showTip(html, e.clientX, e.clientY));
      hit.addEventListener('pointerleave', hideTip);
    });
    el('text', { x: m.l + 9 * bw, y: H - m.b + 16, 'text-anchor': 'middle' }, svg).textContent = 45;
    el('text', { x: m.l + pw / 2, y: H - 6, 'text-anchor': 'middle' }, svg).textContent = 'Duration of a recording [min]';
    const yl = el('text', { transform: `translate(11 ${m.t + ph / 2}) rotate(-90)`, 'text-anchor': 'middle' }, svg); yl.textContent = 'Recordings';
  }

  /* table of the walks */
  function walkTable(walks) {
    const body = $('#walktable tbody'), count = $('#f-count');
    const f = { env: $('#f-env'), split: $('#f-split'), motion: $('#f-motion') };
    const SET = { test: 'Test', unseen: 'Test unseen', train: 'Training only' };
    let key = 'id', dir = 1;
    const cell = v => v === null || v === '' ? '<span class="muted">–</span>' : esc(v);
    function render() {
      const rows = walks.filter(w => (!f.env.value || w.env === f.env.value) && (!f.split.value || w.split === f.split.value) &&
        (!f.motion.value || (f.motion.value === 'normal') === (w.motion === 'normal')));
      rows.sort((a, b) => {
        const x = a[key], y = b[key];
        if (x === y) return a.id < b.id ? -1 : 1;
        if (x === null || x === '') return 1; if (y === null || y === '') return -1;
        return (x < y ? -1 : 1) * dir;
      });
      body.innerHTML = rows.map(w => `<tr><td>${w.id}</td><td>${w.month}</td>` +
        `<td><span class="envdot" style="background:var(--series-${w.env === 'outdoor' ? 1 : 2})"></span>${w.env === 'outdoor' ? 'Outdoor' : 'Indoor and mixed'}</td>` +
        `<td>${esc(w.motion)}</td><td>${SET[w.split]}</td><td class="num">${w.units}</td>` +
        `<td class="num">${w.min.toFixed(1)}</td><td class="num">${w.km.toFixed(2)}</td><td class="num">${w.speed.toFixed(2)}</td>` +
        `<td>${cell(w.site)}</td><td class="num">${cell(w.entries)}</td><td class="num">${cell(w.floor_changes)}</td></tr>`).join('');
      const h = rows.reduce((s, w) => s + w.min, 0) / 60, km = rows.reduce((s, w) => s + w.km, 0);
      count.textContent = `${h.toFixed(1)} h · ${km.toFixed(1)} km`;
    }
    Object.values(f).forEach(s => s.addEventListener('change', render));
    document.querySelectorAll('#walktable th button').forEach(b => b.addEventListener('click', () => {
      dir = key === b.dataset.k ? -dir : 1; key = b.dataset.k;
      document.querySelectorAll('#walktable th button').forEach(o => o.removeAttribute('aria-sort'));
      b.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending');
      render();
    }));
    render();
  }

  Promise.all(['assets/data/walks.json', 'assets/data/tracks.json', 'assets/data/example.json', 'assets/data/recordings.json'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); })))
    .then(([walks, tracks, ex, recs]) => {
      const byId = Object.fromEntries(walks.map(w => [w.id, w]));
      drawMap(tracks, byId); drawExample(ex, byId[ex.id]); drawHist(recs); walkTable(walks);
    })
    .catch(() => {
      for (const id of ['#map', '#ex-top', '#hist']) $(id).innerHTML = '<p class="muted" style="padding:16px">The figure needs the data files in assets/data. Open the page through a web server.</p>';
    });
})();
