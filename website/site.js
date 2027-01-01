'use strict';

// The spectrum: peaks come from spectrum.js and are drawn as Gaussians at
// resolution 12 000, so zooming in shows the isotopes.
{
  const svg = document.getElementById('plot'), readout = document.getElementById('readout');
  const ALL = [800, 2600], MIN_SPAN = 1.5, HINT = readout.textContent;
  const VIEWS = {all: ALL, peptide: [1319, 1337], dalton: [1325.3, 1327.3]};
  const peaks = PEPTIDES.flatMap(p => p.iso.map(([mz, h], n) => ({mz, h, n, p, s: mz / 12000 / 2.3548}))).sort((a, b) => a.mz - b.mz);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const pad = {l: 8, r: 8, t: 34, b: 42};
  let range = [...ALL], view = 'all', drag = null, run = 0, W = 0, H = 0;

  const px = mz => pad.l + (mz - range[0]) / (range[1] - range[0]) * (W - pad.l - pad.r);
  const mzAt = x => range[0] + (x - pad.l) / (W - pad.l - pad.r) * (range[1] - range[0]);

  function trace() {
    const step = (range[1] - range[0]) / (W - pad.l - pad.r), heights = [];
    let first = 0;
    for (let x = pad.l; x <= W - pad.r; x += .5) {
      const mz = mzAt(x);
      let y = 0;
      while (first < peaks.length && peaks[first].mz < mz - 1) first++;
      for (let i = first; i < peaks.length && peaks[i].mz < mz + 1; i++) {
        // the highest point within this half pixel, so narrow peaks are never lost
        const d = Math.max(0, Math.abs(mz - peaks[i].mz) - step / 4);
        y += peaks[i].h * Math.exp(-.5 * (d / peaks[i].s) ** 2);
      }
      heights.push([x, y]);
    }
    return heights;
  }

  function ticks() {
    const rough = (range[1] - range[0]) / Math.max(3, W / 130), e = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 5, 10].map(k => k * e).find(s => s >= rough), out = [];
    for (let t = Math.ceil(range[0] / step) * step; t <= range[1]; t += step) out.push([t, t.toFixed(Math.max(0, -Math.floor(Math.log10(step) + 1e-9)))]);
    return out;
  }

  function draw() {
    W = svg.clientWidth; H = svg.clientHeight;
    if (!W) return;
    const base = H - pad.b, heights = trace(), top = Math.max(12, ...heights.map(h => h[1]));
    const py = y => base - y / top * (base - pad.t);
    const line = heights.map(([x, y]) => x.toFixed(1) + ' ' + py(y).toFixed(1)).join('L');
    let s = '';
    for (const [t, label] of ticks()) {
      const x = px(t), anchor = x < 24 ? 'start' : x > W - 24 ? 'end' : 'middle';
      s += `<path d="M${x} ${base}v6" stroke="#b9a49d"/><text x="${x}" y="${base + 20}" text-anchor="${anchor}">${label}</text>`;
    }
    s += `<text x="${W - pad.r}" y="${H - 4}" text-anchor="end" font-style="italic">m/z</text>`;
    s += `<path d="M${pad.l} ${base}L${line}L${W - pad.r} ${base}Z" fill="#f0b93a" fill-opacity=".45"/><path d="M${line}" fill="none" stroke="#8c1f10" stroke-width="1.6" stroke-linejoin="round"/>`;
    // labels, highest peaks first, only where there is room
    const taken = [], near = range[1] - range[0] < 30;
    for (const k of peaks.filter(k => k.mz > range[0] && k.mz < range[1] && (near || !k.n)).sort((a, b) => b.h - a.h)) {
      const text = k.mz.toFixed(near ? 3 : 2), w = text.length * 7.6, x = Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, px(k.mz))), y = py(Math.max(...peaks.filter(o => Math.abs(px(o.mz) - px(k.mz)) < 5).map(o => o.h))) - 8;
      if (k.h / top < .03 || taken.some(t => Math.abs(t.x - x) < (t.w + w) / 2 + 4 && Math.abs(t.y - y) < 17)) continue;
      taken.push({x, y, w});
      s += `<text class="peak" x="${x}" y="${y}" text-anchor="middle">${text}</text>`;
    }
    if (view === 'dalton' && !run) {
      const [a, b] = peaks.filter(k => k.p.seq === 'GYSLGNWVCAAK'), y = base - 46, x1 = px(a.mz), x2 = px(b.mz), narrow = W < 560;
      s += `<path d="M${x1} ${y - 8}v16M${x2} ${y - 8}v16M${x1} ${y}H${x2}" stroke="#8c1f10" stroke-width="2"/>`
        + `<text class="note" x="${(x1 + x2) / 2}" y="${y - 14}" text-anchor="middle">${(b.mz - a.mz).toFixed(3)} Da${narrow ? '' : ', one extra neutron'}</text>`;
    }
    if (drag) s += `<rect x="${Math.min(drag.a, drag.b)}" y="${pad.t - 20}" width="${Math.abs(drag.a - drag.b)}" height="${base - pad.t + 20}" fill="#8c1f10" fill-opacity=".14"/>`;
    svg.innerHTML = s;
  }

  function go(to, name) {
    view = name;
    for (const v of Object.keys(VIEWS)) document.getElementById('view-' + v).setAttribute('aria-pressed', v === name);
    readout.textContent = name === 'all' ? HINT : name ? 'Peptide GYSLGNWVCAAK, residues 22 to 33' : 'Double-click to see the whole spectrum';
    cancelAnimationFrame(run); run = 0;
    if (still.matches) { range = [...to]; return draw(); }
    // zoom evenly on a log scale, toward a fixed end point
    const from = [...range], t0 = performance.now(), r = (to[1] - to[0]) / (from[1] - from[0]);
    const frame = now => {
      const t = Math.min(1, (now - t0) / 900), e = t * t * (3 - 2 * t), f = Math.abs(r - 1) < .01 ? e : (r ** e - 1) / (r - 1);
      range = from.map((v, i) => v + (to[i] - v) * f);
      run = t < 1 ? requestAnimationFrame(frame) : 0;
      draw();
    };
    run = requestAnimationFrame(frame);
  }

  for (const v of Object.keys(VIEWS)) document.getElementById('view-' + v).addEventListener('click', () => go(VIEWS[v], v));
  const at = e => Math.min(W - pad.r, Math.max(pad.l, e.clientX - svg.getBoundingClientRect().left));
  svg.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button || run) return;
    drag = {a: at(e), b: at(e)}; svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', e => {
    if (drag) { drag.b = at(e); draw(); }
    const mz = mzAt(at(e)), reach = (range[1] - range[0]) / W * 8;
    const hit = peaks.filter(k => Math.abs(k.mz - mz) < reach).sort((a, b) => b.h - a.h)[0];
    readout.textContent = hit ? `m/z ${hit.mz.toFixed(4)}, ${hit.p.seq}, residues ${hit.p.start} to ${hit.p.end}` : `m/z ${mz.toFixed(range[1] - range[0] < 30 ? 3 : 1)}`;
  });
  svg.addEventListener('pointerup', () => {
    if (!drag) return;
    let [a, b] = [drag.a, drag.b].sort((x, y) => x - y).map(mzAt);
    const moved = Math.abs(drag.a - drag.b) > 6;
    drag = null;
    if (!moved) return draw();
    if (b - a < MIN_SPAN) { const c = (a + b) / 2; a = c - MIN_SPAN / 2; b = c + MIN_SPAN / 2; }
    go([a, b], null);
  });
  svg.addEventListener('pointercancel', () => { drag = null; draw(); });
  svg.addEventListener('dblclick', () => go(ALL, 'all'));
  const size = new ResizeObserver(draw);
  size.observe(svg);
}

// The carousel: a row that scrolls sideways, one screenshot every 5 seconds
// until the visitor touches it
{
  const row = document.getElementById('slides'), dots = document.getElementById('dots'), pause = document.getElementById('slide-pause');
  const count = row.children.length, here = () => Math.round(row.scrollLeft / row.clientWidth);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !still.matches, held = false;
  dots.innerHTML = '<i></i>'.repeat(count);
  const mark = () => [...dots.children].forEach((dot, i) => dot.classList.toggle('on', i === here()));
  const show = i => row.scrollTo({left: (i + count) % count * row.clientWidth, behavior: still.matches ? 'auto' : 'smooth'});
  const play = on => { playing = on; pause.textContent = on ? 'Pause' : 'Play'; };
  play(playing); mark();
  row.addEventListener('scroll', mark, {passive: true});
  for (const [name, on] of [['pointerenter', true], ['pointerleave', false], ['focusin', true], ['focusout', false]]) row.addEventListener(name, () => held = on);
  row.addEventListener('pointerdown', () => play(false));
  row.addEventListener('keydown', e => {
    const step = {ArrowLeft: -1, ArrowRight: 1}[e.key];
    if (step) { e.preventDefault(); play(false); show(here() + step); }
  });
  document.getElementById('slide-back').addEventListener('click', () => { play(false); show(here() - 1); });
  document.getElementById('slide-next').addEventListener('click', () => { play(false); show(here() + 1); });
  pause.addEventListener('click', () => play(!playing));
  setInterval(() => { if (playing && !held && !document.hidden && !document.getElementById('viewer').open) show(here() + 1); }, 5000);
}

// Click a screenshot to enlarge it; arrows step through all of them.
// Without JavaScript, or with Ctrl+click, the links open the picture itself.
{
  const viewer = document.getElementById('viewer'), image = document.getElementById('viewer-image'), text = document.getElementById('viewer-text');
  const links = [...document.querySelectorAll('.carousel li a, .grid a')];
  let current = 0;
  const show = i => {
    current = (i + links.length) % links.length;
    const link = links[current], small = link.querySelector('img'), caption = link.parentElement.querySelector('figcaption');
    image.src = link.href;
    image.alt = small.alt;
    // small panels grow to at most one and a half times their size, to stay sharp
    image.style.width = small.getAttribute('width') * 1.5 + 'px';
    text.textContent = caption ? caption.textContent : small.alt;
  };
  links.forEach((link, i) => link.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    show(i);
    viewer.showModal();
  }));
  document.getElementById('viewer-close').addEventListener('click', () => viewer.close());
  document.getElementById('viewer-back').addEventListener('click', () => show(current - 1));
  document.getElementById('viewer-next').addEventListener('click', () => show(current + 1));
  viewer.addEventListener('click', e => { if (!e.target.closest('button, img')) viewer.close(); });
  viewer.addEventListener('keydown', e => {
    const step = {ArrowLeft: -1, ArrowRight: 1}[e.key];
    if (step) { e.preventDefault(); show(current + step); }
  });
}

// Libraries published at https://huggingface.co/SCIENCE-OPEN
{
  const LIBRARIES = [
    ['HMDB', 'hmdb', 217879, 'Human metabolites'],
    ['LOTUS', 'lotus', 148245, 'Natural products and their source organisms'],
    ['ChEBI', 'chebi', 143621, 'Small molecules of biological interest'],
    ['PubChemLite', 'pubchemlite', 71506, 'Drugs, foods, agrochemicals and contaminants'],
    ['LIPID MAPS', 'lipidmaps', 49883, 'Curated lipid structures'],
    ['Fungi', 'fungi', 26179, 'Mushrooms, molds and yeasts, with mycotoxins'],
    ['KEGG', 'kegg', 16863, 'Compounds of metabolic pathways'],
    ['SwissLipids', 'swisslipids', 10334, 'Lipid sum compositions such as PC(34:1)'],
  ];
  document.getElementById('bars').innerHTML = LIBRARIES.map(([name, id, n, what]) =>
    `<a href="https://huggingface.co/datasets/SCIENCE-OPEN/compound-library-${id}-validated-for-mmassx"><b>${name}</b><div><i style="width:${n / 2178.79}%"></i><span>${what}</span></div><em>${n.toLocaleString('en-US')}</em></a>`).join('');
}

// Copy buttons
for (const button of document.querySelectorAll('[data-copy]')) button.addEventListener('click', async () => {
  const label = button.textContent, source = document.getElementById(button.dataset.copy);
  try { await navigator.clipboard.writeText(source.textContent); button.textContent = 'Copied'; }
  catch { getSelection().selectAllChildren(source); button.textContent = 'Selected, press Ctrl+C'; }
  setTimeout(() => button.textContent = label, 2000);
});

// Point the download buttons at the newest release. Without an answer from
// GitHub the links written in index.html stay as they are.
fetch('https://api.github.com/repos/SCIENCE-OPEN/mmassx/releases/latest').then(r => r.ok ? r.json() : Promise.reject()).then(release => {
  const find = end => release.assets.find(a => a.name.endsWith(end)), el = id => document.getElementById(id);
  const exe = find('.exe'), app = find('.AppImage'), mb = a => Math.round(a.size / 1e6);
  if (exe) {
    el('version').textContent = release.tag_name.replace(/^v/, '');
    el('win').href = el('main-download').href = exe.browser_download_url;
    el('win-size').textContent = mb(exe);
  }
  if (app) {
    el('linux').href = app.browser_download_url;
    el('linux').textContent = `Download AppImage (${mb(app)} MB)`;
    el('linux-text').textContent = 'One file for 64-bit Linux from about 2022 or newer. Make it executable, then start it.';
  }
}).catch(() => {});

// The news bar: one line at a time, changing every 7 seconds until an arrow is used.
{
  const bar = document.getElementById('news'), items = [...bar.querySelectorAll('li')];
  let now = 0, timer = 0;
  const show = n => {
    items[now].classList.remove('on');
    now = (n + items.length) % items.length;
    items[now].classList.add('on');
  };
  document.getElementById('news-back').onclick = () => { clearInterval(timer); show(now - 1); };
  document.getElementById('news-next').onclick = () => { clearInterval(timer); show(now + 1); };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    timer = setInterval(() => { if (!bar.matches(':hover, :focus-within')) show(now + 1); }, 7000);
}
