// DexNDF pose map (2026-12-02; built by robot_handf/viz/pacmap/website/build_pose_map_site.py from the PCA page viz/pacmap/pacmap.js).
// Embeddable: it fills the element #pose-map of the page that loads it (the DexNDF project page above "Applications", or the
// standalone pose-map/index.html) and reads its files next to this script (data/, text.json, view.json). Three panels, no card
// (user: "no white bubble, like teasor video and teasor image ... three box, left one is the pca, middle is the changing robot hand,
// right side leave a placeholder with a torus (like beta=0 torus)"):
//   left    the PCA map: valid grasps + exponential-noise negatives on the true-distance layout (a negative's map distance to the
//           nearest grasp dot = its real distance), turbo2 colours; caption above, compact legend (plausible-pose dot + colour bar) under it
//   middle  the hovered / clicked pose: the dex-urdf Inspire hand on the Blender-coloured camera; caption above (no Reset button since
//           2026-12-02, user: "delete reset view button")
//   right   a placeholder: the beta = 1 torus of the page's tempered-torus figure (title removed, transparent background)
// All sentences come from text.json; the default hand view from view.json (press V over the hand view to print the current one).
import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
const BASE = new URL('.', import.meta.url);
// every file is fetched with this script's own ?v= (the build hashes all pose-map files into it), so older cached data never meets
// a newer script (2026-12-02)
const VER = new URL(import.meta.url).searchParams.get('v');
const at = u => { const x = new URL(u, BASE); if (VER) x.searchParams.set('v', VER); return x; };
const ROOT = document.getElementById('pose-map');
const $ = id => { const e = document.getElementById('pm-' + id); if (!e) throw new Error(`#pm-${id} is missing in the page`); return e; };
const get = async u => { const r = await fetch(at(u)); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r; };
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => { if (!(k in v)) throw new Error(`text.json: {${k}} has no value in "${s}"`); return v[k]; });
const setText = (id, s) => { const e = document.getElementById('pm-' + id); if (e) e.textContent = s; };     // optional elements
try {
  if (!ROOT) throw new Error('no #pose-map element');
  const [D, TX, VW] = await Promise.all(['data/data.json', 'text.json', 'view.json'].map(async u => (await get(u)).json()));
  const P = D.points, N = P.length, NV = D.n_valid, J = D.visuals.length;
  if (N !== D.n || !(NV > 0)) throw new Error(`data.json: ${N} points, n ${D.n}, n_valid ${NV}`);
  P.forEach((p, i) => { if (!(p.k in D.kinds) || (p.k === 0) !== (i < NV) || p.L.length !== 12 * J) throw new Error(`point ${i}: kind ${p.k}, ${p.L.length} matrix numbers`); });
  for (const k of ['caption', 'legend_title', 'kinds', 'formats']) if (!(k in TX)) throw new Error(`text.json: no "${k}"`);
  setText('title', TX.title); setText('intro', TX.intro); setText('back', TX.back_link); setText('credits', TX.credits);
  $('caption').textContent = TX.caption; $('lgtitle').textContent = TX.legend_title;
  const deg = r => r * 180 / Math.PI;

  // ---- colour: turbo2 (deep blue = real distance 0, deep red = the largest; the cyan-green-yellow band squeezed into 0.40-0.58)
  const hex3 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const RAMP = [[0, '#081d75'], [0.14, '#4454c4'], [0.28, '#4490fe'], [0.40, '#1fc8de'], [0.45, '#29efa2'], [0.49, '#7eff55'], [0.53, '#c1f334'],
    [0.58, '#f1ca3a'], [0.68, '#fe922a'], [0.82, '#ea4f0d'], [1, '#7a0403']].map(([p, h]) => [p, hex3(h)]);
  const rgb = t => { t = Math.max(0, Math.min(1, t)); let i = 0; while (i < RAMP.length - 2 && t > RAMP[i + 1][0]) i++;
    const [p0, c0] = RAMP[i], [p1, c1] = RAMP[i + 1], f = (t - p0) / (p1 - p0);
    return `rgb(${c0.map((c, k) => Math.round(c + f * (c1[k] - c))).join(',')})`; };
  const hi = D.dist_max;
  $('bar').style.background = `linear-gradient(to right, ${Array.from({ length: 21 }, (_, i) => rgb(i / 20)).join(', ')})`;
  // colour bar in degrees only (2026-12-02, user: "color only has degree unit, not radian"); ticks at 10, 30, 50 degrees (user asked
  // for 20/40/60, then "10 30 50" once told that the bar ends at the largest distance, 58.7 deg, which it still does)
  const TICKS = [10, 30, 50];
  if (!(deg(hi) > Math.max(...TICKS))) throw new Error(`the colour bar ends at ${deg(hi).toFixed(1)}°, below its ${Math.max(...TICKS)}° tick`);
  $('ticks').innerHTML = TICKS.map(t => `<span style="left:${(100 * t / deg(hi)).toFixed(3)}%">${t}&deg;</span>`).join('');

  // ---- left: the map (equal scale, padded; the viewBox takes the panel's aspect ratio from pose_map.css: 4 / 3 since 2026-12-02,
  // user: "too many blank space between above caption and figure")
  const ar = getComputedStyle($('map')).aspectRatio, AR = ar.match(/^([\d.]+) \/ ([\d.]+)$/);
  if (!AR) throw new Error(`#pm-map: aspect-ratio "${ar}" is not "w / h"`);
  const VH = 1000 * AR[2] / AR[1];
  const xs = P.map(p => p.x), ys = P.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const PAD = 40, S = Math.min((1000 - 2 * PAD) / (x1 - x0), (VH - 2 * PAD) / (y1 - y0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const X = p => 500 + (p.x - cx) * S, Y = p => VH / 2 - (p.y - cy) * S;
  const svg = $('svg'), NS = 'http://www.w3.org/2000/svg'; svg.setAttribute('viewBox', `0 0 1000 ${VH}`);
  const mk = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    if (text != null) e.textContent = text; svg.appendChild(e); return e; };
  // view.json switches: map_axes = the PC axis labels + scale bar on the map (off since 2026-12-02, user: "remove all legend in the
  // leftmost figure"); map_legend = the compact legend under the map (back on 2026-12-02, user: "keep color bar on left side")
  for (const k of ['map_legend', 'map_axes']) if (typeof VW[k] !== 'boolean') throw new Error(`view.json: "${k}" must be true or false`);
  if (!VW.map_legend) $('legend').style.display = 'none';
  if (VW.map_axes) {
    const ax = { fill: '#50646b', 'font-size': 24, 'font-family': 'Inter, Segoe UI, Arial, sans-serif', 'pointer-events': 'none' };
    mk('text', { ...ax, x: 976, y: VH - 28, 'text-anchor': 'end' }, 'PC 1 →'); mk('text', { ...ax, x: 26, y: 44 }, '↑ PC 2');
    const L = [2, 1, 0.5, 0.2, 0.1, 0.05].find(v => v * S <= 0.2 * (1000 - 2 * PAD));
    if (L == null) throw new Error(`no scale-bar length for a map ${(x1 - x0).toFixed(3)} rad wide`);
    const xb = 40, yb = VH - 50;
    mk('line', { x1: xb, y1: yb, x2: xb + L * S, y2: yb, stroke: '#50646b', 'stroke-width': 3 });
    for (const x of [xb, xb + L * S]) mk('line', { x1: x, y1: yb - 8, x2: x, y2: yb + 8, stroke: '#50646b', 'stroke-width': 3 });
    mk('text', { ...ax, x: xb + L * S / 2, y: yb - 14, 'text-anchor': 'middle' }, `${L} rad`);
  }
  const order = [...P.keys()].sort((a, b) => ((P[a].k === 0) - (P[b].k === 0)) || (P[a].d - P[b].d));
  for (const i of order) {
    const p = P[i];
    if (p.k === 0) mk('circle', { cx: X(p), cy: Y(p), r: 11, fill: 'none', stroke: '#172c32', 'stroke-width': 2, 'pointer-events': 'none' });
    mk('circle', { cx: X(p), cy: Y(p), r: p.k === 0 ? 8.5 : 5, fill: rgb(p.d / hi), stroke: '#ffffff', 'stroke-width': p.k === 0 ? 2.5 : 1.2 });
  }
  const ring = stroke => mk('circle', { r: 15, fill: 'none', stroke, 'stroke-width': 4, 'pointer-events': 'none', style: 'display:none' });
  const hoverRing = ring('#172c32'), pinRing = ring('#b95b23');
  // the legend's plausible-pose dot: drawn like the map's valid grasps, in their fixed colour (user 2026-12-02: "have a fix color point
  // legend to show plausible poses"); a negative's colour is read off the bar. No checkboxes, no counts (user: "should be compact")
  if (typeof TX.kinds.valid !== 'string') throw new Error('text.json kinds: no label for valid');
  $('key').innerHTML = `<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="none" stroke="#172c32" stroke-width="1.2"/><circle cx="7" cy="7" r="4.6" fill="${rgb(0)}" stroke="#fff" stroke-width="1.2"/></svg>`;
  $('key').append(TX.kinds.valid);

  // ---- shared 3-D set-up: transparent canvas (the page background shows), filmic tone mapping, key / fill / rim lights on the camera
  function viewer(el, fov) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(window.devicePixelRatio); r.setClearColor(0x000000, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; el.prepend(r.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 0.001, 50); cam.up.set(0, 0, 1);
    scene.add(new THREE.HemisphereLight(0xf4f6fb, 0x5b5f66, 1.6));
    for (const [x, y, z, i] of [[0.4, 0.7, 0.5, 2.4], [-0.6, 0.2, 0.3, 0.8], [0.0, -0.8, -0.4, 0.9]]) { const l = new THREE.DirectionalLight(0xffffff, i); l.position.set(x, y, z); cam.add(l); }
    scene.add(cam);
    const ctl = new OrbitControls(cam, r.domElement);
    // drawing-buffer size only (updateStyle false): CSS sizes the canvas to its square panel, so the canvas never widens the grid
    const resize = () => { const w = el.clientWidth, h = el.clientHeight; if (!(w > 0 && h > 0)) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    new ResizeObserver(resize).observe(el); resize();
    return { r, scene, cam, ctl, draw: () => { ctl.update(); r.render(scene, cam); } };
  }

  // ---- middle: the coloured camera and the dex-urdf Inspire hand
  const H = viewer($('view'), VW.fov);
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  // the camera as indexed vertices (2026-12-02, refined mesh): integer positions in unit_m, normals * normal_scale, sRGB 0-255
  const O = await (await get(`data/${D.object}`)).json(), nv = O.vertices;
  if (O.format !== 'indexed' || O.positions.length !== 3 * nv || O.normals.length !== 3 * nv || O.colors_srgb.length !== 3 * nv || O.indices.length !== 3 * O.faces)
    throw new Error(`${D.object}: format ${O.format}, ${nv} vertices, ${O.faces} faces: sizes do not match`);
  const nrm = Float32Array.from(O.normals, v => v / O.normal_scale);
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]); if (!(l > 0)) throw new Error(`${D.object}: zero normal`); nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(O.positions, v => v * O.unit_m), 3));
  og.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); og.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(O.colors_srgb, lin), 3));
  og.setIndex(O.indices);
  H.scene.add(new THREE.Mesh(og, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, side: THREE.DoubleSide })));
  const HM = await (await get(`data/${D.hand}`)).json(), files = {}, geo = {};
  for (const f of new Set(Object.values(HM.links))) files[f] = (await get(`data/hand/${f}`)).json();
  const parts = await Promise.all(D.visuals.map(async link => {
    const f = HM.links[link]; if (!f) throw new Error(`hand manifest: no file for ${link}`);
    const Jf = await files[f];
    geo[f] = geo[f] || Jf.parts.map(pt => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pt.positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(pt.normals, 3)); g.setIndex(pt.faces); g.computeBoundingSphere();
      return [g, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...pt.srgb.map(x => x / 255), THREE.SRGBColorSpace), metalness: pt.metalness, roughness: pt.roughness })]; });
    const m = new THREE.Group(); for (const [g, mat] of geo[f]) m.add(new THREE.Mesh(g, mat));
    m.matrixAutoUpdate = false; H.scene.add(m); return m; }));
  const box = new THREE.Box3().setFromBufferAttribute(og.attributes.position);
  for (const p of P.slice(0, NV)) for (let j = 0; j < J; j++) box.expandByPoint(new THREE.Vector3(p.L[12 * j + 3], p.L[12 * j + 7], p.L[12 * j + 11]));
  const centre = box.getCenter(new THREE.Vector3()), radius = box.getSize(new THREE.Vector3()).length() / 2;
  const fit = () => radius / Math.sin(H.cam.fov * Math.PI / 360);
  function resetView() {
    const dir = new THREE.Vector3(...VW.direction).normalize(), tgt = centre.clone().addScaledVector(new THREE.Vector3(...VW.target_offset), radius);
    H.cam.position.copy(tgt).addScaledVector(dir, VW.distance * fit()); H.ctl.target.copy(tgt); H.ctl.update();
  }
  resetView();
  $('view').addEventListener('keydown', ev => {                    // V: the current view in view.json's terms
    if (ev.key !== 'v' && ev.key !== 'V') return;
    const off = H.cam.position.clone().sub(H.ctl.target), dir = off.clone().normalize(), t = H.ctl.target.clone().sub(centre).divideScalar(radius), r4 = v => +v.toFixed(4);
    const txt = JSON.stringify({ direction: dir.toArray().map(r4), distance: r4(off.length() / fit()), target_offset: t.toArray().map(r4), fov: H.cam.fov,
      grasp: shown >= 0 && P[shown].k === 0 ? P[shown].i : VW.grasp }).replace(/,"/g, ', "').replace(/:/g, ': ');
    const b = $('viewdump'); b.textContent = txt; b.style.display = 'block';
    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    setTimeout(() => { b.style.display = 'none'; }, 12000);
  });
  $('view').addEventListener('pointerdown', () => $('view').focus());

  // ---- right: placeholder (user: "sorry beta=1", "just put one torus on right hand side"): the beta = 1 torus of the page's
  // tempered-torus figure, title removed, transparent background (website/make_torus_placeholder.py -> torus_placeholder.png)
  $('torus-img').src = at('torus_placeholder.png').href;
  (function loop() { requestAnimationFrame(loop); H.draw(); })();

  // ---- hover / click on the map -> the middle panel
  let shown = -1, pinned = -1, hovered = -1;
  function show(i) {
    if (i === shown) return; shown = i; const p = P[i];
    parts.forEach((m, j) => { const a = p.L.slice(12 * j, 12 * j + 12); m.matrix.set(...a, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; });
    $('cap').textContent = p.k === 0 ? fill(TX.formats.valid, { i: p.i, n: NV })
      : fill(TX.formats.negative, { i: p.i, sigma: D.kinds[p.k].sigma, h: p.h.toFixed(2), d: p.d.toFixed(3), deg: deg(p.d).toFixed(1) });
  }
  const place = (c, i) => { if (i < 0) { c.style.display = 'none'; return; } c.setAttribute('cx', X(P[i])); c.setAttribute('cy', Y(P[i])); c.style.display = ''; };
  function nearest(ev) {
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    const lim = 12 / (svg.getBoundingClientRect().width / 1000); let best = -1, bd = lim * lim;
    P.forEach((p, i) => { const dx = X(p) - q.x, dy = Y(p) - q.y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } });
    return best;
  }
  const tip = $('tip');
  svg.addEventListener('pointermove', ev => {
    const i = nearest(ev); hovered = i; place(hoverRing, i);
    if (i < 0) { tip.style.display = 'none'; return; }
    const r = $('map').getBoundingClientRect(), p = P[i];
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
} catch (e) { const el = document.getElementById('pm-err'); if (el) el.textContent = String(e && e.stack || e); throw e; }
