// DexNDF pose map, website copy (2026-12-02; built by robot_handf/viz/pacmap/website/build_pose_map_site.py from the PCA page
// viz/pacmap/pacmap.js): one map = a valid-grasp set + exponential-noise negatives on the true-distance PCA layout (a negative's map
// distance to the nearest grasp dot = its real distance), turbo2 colours, the Blender-coloured camera (vertex colours) and the
// dex-urdf Inspire hand. All sentences come from text.json; the default 3-D view from view.json (press V over the 3-D view to print
// the current one for pasting there).
import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
const $ = id => document.getElementById(id);
const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r; };
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => { if (!(k in v)) throw new Error(`text.json: {${k}} has no value in "${s}"`); return v[k]; });
try {
  const [D, TX, VW] = await Promise.all(['data/data.json', 'text.json', 'view.json'].map(async u => (await get(u)).json()));
  const P = D.points, N = P.length, NV = D.n_valid, J = D.visuals.length;
  if (N !== D.n || !(NV > 0)) throw new Error(`data.json: ${N} points, n ${D.n}, n_valid ${NV}`);
  P.forEach((p, i) => { if (!(p.k in D.kinds) || (p.k === 0) !== (i < NV) || p.L.length !== 12 * J) throw new Error(`point ${i}: kind ${p.k}, ${p.L.length} matrix numbers`); });
  for (const k of ['title', 'intro', 'back_link', 'legend_title', 'view_hint', 'reset_button', 'credits', 'kinds', 'formats'])
    if (!(k in TX)) throw new Error(`text.json: no "${k}"`);
  $('title').textContent = TX.title; $('intro').textContent = TX.intro; $('back').textContent = TX.back_link;
  $('lgtitle').textContent = TX.legend_title; $('hint').textContent = TX.view_hint; $('reset').textContent = TX.reset_button; $('credits').textContent = TX.credits;
  const deg = r => r * 180 / Math.PI;

  // ---- colour: turbo2 (deep blue = real distance 0, deep red = the largest; the cyan-green-yellow band squeezed into 0.40-0.58)
  const hex3 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const RAMP = [[0, '#30123b'], [0.14, '#4454c4'], [0.28, '#4490fe'], [0.40, '#1fc8de'], [0.45, '#29efa2'], [0.49, '#7eff55'], [0.53, '#c1f334'],
    [0.58, '#f1ca3a'], [0.68, '#fe922a'], [0.82, '#ea4f0d'], [1, '#7a0403']].map(([p, h]) => [p, hex3(h)]);
  const rgb = t => { t = Math.max(0, Math.min(1, t)); let i = 0; while (i < RAMP.length - 2 && t > RAMP[i + 1][0]) i++;
    const [p0, c0] = RAMP[i], [p1, c1] = RAMP[i + 1], f = (t - p0) / (p1 - p0);
    return `rgb(${c0.map((c, k) => Math.round(c + f * (c1[k] - c))).join(',')})`; };
  const hi = D.dist_max;
  $('bar').style.background = `linear-gradient(to right, ${Array.from({ length: 21 }, (_, i) => rgb(i / 20)).join(', ')})`;
  $('ticks').innerHTML = Array.from({ length: 5 }, (_, i) => { const v = hi * i / 4; return `<span>${v.toFixed(2)} rad (${deg(v).toFixed(0)}&deg;)</span>`; }).join('');

  // ---- map: equal scale, padded square; PCA axes labelled, a scale bar in rad
  const xs = P.map(p => p.x), ys = P.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const span = Math.max(x1 - x0, y1 - y0), PAD = 50, S = (1000 - 2 * PAD) / span, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const X = p => 500 + (p.x - cx) * S, Y = p => 500 - (p.y - cy) * S;
  const svg = $('svg'), NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs, text, parent = svg) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    if (text != null) e.textContent = text; parent.appendChild(e); return e; };
  const ax = { fill: '#50646b', 'font-size': 22, 'font-family': 'Inter, Segoe UI, Arial, sans-serif', 'pointer-events': 'none' };
  mk('text', { ...ax, x: 976, y: 972, 'text-anchor': 'end' }, 'PC 1 →'); mk('text', { ...ax, x: 26, y: 44 }, '↑ PC 2');
  const L = [2, 1, 0.5, 0.2, 0.1, 0.05].find(v => v * S <= 0.2 * (1000 - 2 * PAD));
  if (L == null) throw new Error(`no scale-bar length for a span of ${span}`);
  const xb = 40, yb = 950;
  mk('line', { x1: xb, y1: yb, x2: xb + L * S, y2: yb, stroke: '#50646b', 'stroke-width': 3 });
  for (const x of [xb, xb + L * S]) mk('line', { x1: x, y1: yb - 8, x2: x, y2: yb + 8, stroke: '#50646b', 'stroke-width': 3 });
  mk('text', { ...ax, x: xb + L * S / 2, y: yb - 14, 'text-anchor': 'middle' }, `${L} rad`);
  const order = [...P.keys()].sort((a, b) => ((P[a].k === 0) - (P[b].k === 0)) || (P[a].d - P[b].d));
  const dots = [], rings = [];
  for (const i of order) {
    const p = P[i];
    if (p.k === 0) rings.push(mk('circle', { cx: X(p), cy: Y(p), r: 11, fill: 'none', stroke: '#172c32', 'stroke-width': 2, 'pointer-events': 'none' }));
    const c = mk('circle', { cx: X(p), cy: Y(p), r: p.k === 0 ? 8.5 : 5, fill: rgb(p.d / hi), stroke: '#ffffff', 'stroke-width': p.k === 0 ? 2.5 : 1.2 });
    c.dataset.i = i; dots.push(c);
  }
  const ring = stroke => mk('circle', { r: 15, fill: 'none', stroke, 'stroke-width': 4, 'pointer-events': 'none', style: 'display:none' });
  const hoverRing = ring('#172c32'), pinRing = ring('#b95b23');

  // ---- one checkbox per kind
  const visible = {}, counts = {};
  for (const p of P) counts[p.k] = (counts[p.k] || 0) + 1;
  $('kinds').innerHTML = Object.keys(D.kinds).filter(k => counts[k]).map(k => {
    const kd = D.kinds[k], lab = TX.kinds[kd.key]; if (lab == null) throw new Error(`text.json kinds: no label for ${kd.key}`);
    const sw = +k === 0 ? `<svg width="18" height="18"><circle cx="9" cy="9" r="7.5" fill="none" stroke="#172c32" stroke-width="1.5"/><circle cx="9" cy="9" r="5.5" fill="${rgb(0)}" stroke="#fff" stroke-width="1.5"/></svg>`
      : `<svg width="16" height="16"><circle cx="8" cy="8" r="4" fill="${rgb(+k === 1 ? 0.25 : 0.7)}"/></svg>`;
    visible[k] = true;
    return `<label><input type="checkbox" data-k="${k}" checked>${sw}${fill(lab, { sigma: kd.sigma ?? '' })} <span class="n">${counts[k].toLocaleString('en')}</span></label>`;
  }).join('');
  for (const cb of $('kinds').querySelectorAll('input')) cb.onchange = () => {
    visible[cb.dataset.k] = cb.checked;
    for (const c of dots) c.style.display = visible[P[+c.dataset.i].k] ? '' : 'none';
    for (const r of rings) r.style.display = visible[0] ? '' : 'none';
    if (pinned >= 0 && !visible[P[pinned].k]) { pinned = -1; place(pinRing, -1); }
  };

  // ---- 3-D view: the coloured camera and the dex-urdf Inspire hand
  const view = $('view3d');
  const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(window.devicePixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; view.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xffffff);
  const camera = new THREE.PerspectiveCamera(VW.fov, 1, 0.001, 50); camera.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight(0xf4f6fb, 0x5b5f66, 1.6));
  for (const [x, y, z, i] of [[0.4, 0.7, 0.5, 2.4], [-0.6, 0.2, 0.3, 0.8], [0.0, -0.8, -0.4, 0.9]]) { const l = new THREE.DirectionalLight(0xffffff, i); l.position.set(x, y, z); camera.add(l); }
  scene.add(camera);
  const controls = new OrbitControls(camera, renderer.domElement);
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const O = await (await get(`data/${D.object}`)).json(), nC = O.faces * 3;
  if (O.positions.length !== 3 * nC || O.normals.length !== 3 * nC || O.colors_srgb.length !== 3 * nC) throw new Error(`${D.object}: sizes`);
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(O.positions, 3));
  og.setAttribute('normal', new THREE.Float32BufferAttribute(O.normals, 3)); og.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(O.colors_srgb, lin), 3));
  scene.add(new THREE.Mesh(og, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, side: THREE.DoubleSide })));
  const HM = await (await get(`data/${D.hand}`)).json(), files = {};
  for (const f of new Set(Object.values(HM.links))) files[f] = (await get(`data/hand/${f}`)).json();
  const geo = {};
  const parts = await Promise.all(D.visuals.map(async link => {
    const f = HM.links[link]; if (!f) throw new Error(`hand manifest: no file for ${link}`);
    const Jf = await files[f];
    geo[f] = geo[f] || Jf.parts.map(pt => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pt.positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(pt.normals, 3)); g.setIndex(pt.faces); g.computeBoundingSphere();
      return [g, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...pt.srgb.map(x => x / 255), THREE.SRGBColorSpace), metalness: pt.metalness, roughness: pt.roughness })]; });
    const m = new THREE.Group(); for (const [g, mat] of geo[f]) m.add(new THREE.Mesh(g, mat));
    m.matrixAutoUpdate = false; scene.add(m); return m; }));
  // framing: the camera's bounding box and the valid grasps' link origins
  const box = new THREE.Box3().setFromBufferAttribute(og.attributes.position);
  for (const p of P.slice(0, NV)) for (let j = 0; j < J; j++) box.expandByPoint(new THREE.Vector3(p.L[12 * j + 3], p.L[12 * j + 7], p.L[12 * j + 11]));
  const centre = box.getCenter(new THREE.Vector3()), radius = box.getSize(new THREE.Vector3()).length() / 2;
  const fit = () => radius / Math.sin(camera.fov * Math.PI / 360);
  function resetView() {
    const dir = new THREE.Vector3(...VW.direction).normalize(), tgt = centre.clone().addScaledVector(new THREE.Vector3(...VW.target_offset), radius);
    camera.position.copy(tgt).addScaledVector(dir, VW.distance * fit()); controls.target.copy(tgt); controls.update();
  }
  function resize() { const w = view.clientWidth, h = Math.max(380, view.clientHeight); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  window.addEventListener('resize', resize); resize(); resetView(); $('reset').onclick = resetView;
  (function loop() { requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); })();
  // V over the 3-D view: the current view in view.json's terms
  view.addEventListener('keydown', ev => {
    if (ev.key !== 'v' && ev.key !== 'V') return;
    const off = camera.position.clone().sub(controls.target), dir = off.clone().normalize(), t = controls.target.clone().sub(centre).divideScalar(radius);
    const r4 = v => +v.toFixed(4);
    const txt = JSON.stringify({ direction: dir.toArray().map(r4), distance: r4(off.length() / fit()), target_offset: t.toArray().map(r4), fov: camera.fov, grasp: shown >= 0 && P[shown].k === 0 ? P[shown].i : VW.grasp })
      .replace(/,"/g, ', "').replace(/:/g, ': ');
    const box2 = $('viewdump'); box2.textContent = txt; box2.style.display = 'block';
    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    setTimeout(() => { box2.style.display = 'none'; }, 12000);
  });
  view.addEventListener('pointerdown', () => view.focus());

  // ---- hover / click
  let shown = -1, pinned = -1, hovered = -1;
  const sigmaOf = p => D.kinds[p.k].sigma;
  function show(i) {
    if (i === shown) return; shown = i; const p = P[i];
    parts.forEach((m, j) => { const a = p.L.slice(12 * j, 12 * j + 12); m.matrix.set(...a, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; });
    $('cap').textContent = p.k === 0 ? fill(TX.formats.valid, { i: p.i, n: NV })
      : fill(TX.formats.negative, { i: p.i, sigma: sigmaOf(p), h: p.h.toFixed(2), d: p.d.toFixed(3), deg: deg(p.d).toFixed(1) });
  }
  const place = (c, i) => { if (i < 0) { c.style.display = 'none'; return; } c.setAttribute('cx', X(P[i])); c.setAttribute('cy', Y(P[i])); c.style.display = ''; };
  function nearest(ev) {
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    const lim = 12 / (svg.getBoundingClientRect().width / 1000); let best = -1, bd = lim * lim;
    P.forEach((p, i) => { if (!visible[p.k]) return; const dx = X(p) - q.x, dy = Y(p) - q.y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } });
    return best;
  }
  const tip = $('tip');
  svg.addEventListener('pointermove', ev => {
    const i = nearest(ev); hovered = i; place(hoverRing, i);
    if (i < 0) { tip.style.display = 'none'; return; }
    const r = $('plot').getBoundingClientRect(), p = P[i];
    tip.textContent = p.k === 0 ? fill(TX.formats.tip_valid, { i: p.i }) : fill(TX.formats.tip_negative, { i: p.i, d: p.d.toFixed(3), deg: deg(p.d).toFixed(1) });
    tip.style.display = ''; tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth - 4, ev.clientX - r.left + 14)) + 'px'; tip.style.top = (ev.clientY - r.top + 14) + 'px';
    if (pinned < 0) show(i);
  });
  svg.addEventListener('pointerleave', () => { hovered = -1; tip.style.display = 'none'; place(hoverRing, -1); });
  svg.addEventListener('click', ev => { const i = hovered >= 0 ? hovered : nearest(ev); if (i < 0) return; pinned = pinned === i ? -1 : i; place(pinRing, pinned); shown = -1; show(i); });
  const g0 = P.findIndex(p => p.k === 0 && p.i === VW.grasp);
  if (g0 < 0) throw new Error(`view.json grasp ${VW.grasp}: no such valid grasp`);
  show(g0);
  window.poseMapReady = true;
} catch (e) { $('err').textContent = String(e && e.stack || e); throw e; }
