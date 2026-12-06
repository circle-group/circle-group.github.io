// DexNDF PaCMAP review page (2026-12-05, user: "can you also show me hand for each point? it should be interactive"; built by
// robot_handf/viz/pacmap/website/make_pacmap_subpage.py): left the PaCMAP map of the camera's 40 grasps + 3,430 negatives (not
// clamped to the joint limits), coloured by real distance; right the hovered / clicked pose on the camera. As the DexNDF figure's
// pose_map.js; the camera, hand meshes, default view (view.json) and label wording (text.json formats) are read from ../pose-map/.
import * as THREE from 'three';
import { OrbitControls } from '../pose-map/lib/OrbitControls.js';
const BASE = new URL('.', import.meta.url);
const VER = new URL(import.meta.url).searchParams.get('v');
const at = u => { const x = new URL(u, BASE); if (VER) x.searchParams.set('v', VER); return x; };
const $ = id => { const e = document.getElementById(id); if (!e) throw new Error(`#${id} is missing in the page`); return e; };
const get = async u => { const r = await fetch(at(u)); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => { if (!(k in v)) throw new Error(`text.json: {${k}} has no value in "${s}"`); return v[k]; });
const deg = r => r * 180 / Math.PI;
try {
  const [D, TX, VW, S] = await Promise.all(['data/points.json', '../pose-map/text.json', '../pose-map/view.json', '../pose-map/data/data.json'].map(get));
  const P = D.points, NV = D.n_valid, J = D.visuals.length;
  if (P.length !== D.n || JSON.stringify(D.visuals) !== JSON.stringify(S.visuals)) throw new Error('points.json does not match the figure (count or links)');
  P.forEach((p, i) => { if ((p.k === 0) !== (i < NV) || p.L.length !== 12 * J) throw new Error(`point ${i}: kind ${p.k}, ${p.L.length} matrix numbers`); });
  for (const k of ['valid', 'negative', 'tip_valid', 'tip_negative']) if (!(k in TX.formats)) throw new Error(`text.json formats: no "${k}"`);
  const SIGMA = { 1: 0.8, 2: 2.4 };

  // ---- colour: the figure's turbo2 over 0 .. the largest real distance of these points
  const hex3 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const RAMP = [[0, '#081d75'], [0.14, '#4454c4'], [0.28, '#4490fe'], [0.40, '#1fc8de'], [0.45, '#29efa2'], [0.49, '#7eff55'], [0.53, '#c1f334'],
    [0.58, '#f1ca3a'], [0.68, '#fe922a'], [0.82, '#ea4f0d'], [1, '#7a0403']].map(([p, h]) => [p, hex3(h)]);
  const rgb = t => { t = Math.max(0, Math.min(1, t)); let i = 0; while (i < RAMP.length - 2 && t > RAMP[i + 1][0]) i++;
    const [p0, c0] = RAMP[i], [p1, c1] = RAMP[i + 1], f = (t - p0) / (p1 - p0);
    return `rgb(${c0.map((c, k) => Math.round(c + f * (c1[k] - c))).join(',')})`; };
  const hi = D.dist_max;
  $('bar').style.background = `linear-gradient(to right, ${Array.from({ length: 21 }, (_, i) => rgb(i / 20)).join(', ')})`;
  $('ticks').innerHTML = [0, 20, 40, 60, 80, 100, 120].filter(t => t <= deg(hi)).map(t => `<span style="left:${(100 * t / deg(hi)).toFixed(3)}%">${t}&deg;</span>`).join('');

  // ---- left: the map (equal scale, padded, 4:3)
  const VH = 750, PAD = 40;
  const xs = P.map(p => p.x), ys = P.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const SC = Math.min((1000 - 2 * PAD) / (x1 - x0), (VH - 2 * PAD) / (y1 - y0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const X = p => 500 + (p.x - cx) * SC, Y = p => VH / 2 - (p.y - cy) * SC;
  const svg = $('svg'), NS = 'http://www.w3.org/2000/svg'; svg.setAttribute('viewBox', `0 0 1000 ${VH}`);
  const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); svg.appendChild(e); return e; };
  const order = [...P.keys()].sort((a, b) => ((P[a].k === 0) - (P[b].k === 0)) || (P[a].d - P[b].d));
  for (const i of order) {
    const p = P[i];
    if (p.k === 0) mk('circle', { cx: X(p), cy: Y(p), r: 11, fill: 'none', stroke: '#172c32', 'stroke-width': 2, 'pointer-events': 'none' });
    mk('circle', { cx: X(p), cy: Y(p), r: p.k === 0 ? 8.5 : 5, fill: rgb(p.d / hi), stroke: '#ffffff', 'stroke-width': p.k === 0 ? 2.5 : 1.2 });
  }
  const ring = stroke => mk('circle', { r: 15, fill: 'none', stroke, 'stroke-width': 4, 'pointer-events': 'none', style: 'display:none' });
  const hoverRing = ring('#172c32'), pinRing = ring('#b95b23');

  // ---- right: the coloured camera and the dex-urdf Inspire hand (as pose_map.js)
  const el = $('view');
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(window.devicePixelRatio); r.setClearColor(0x000000, 0);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; el.prepend(r.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(VW.fov, 4 / 3, 0.001, 50); cam.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight(0xf4f6fb, 0x5b5f66, 1.6));
  for (const [x, y, z, i] of [[0.4, 0.7, 0.5, 2.4], [-0.6, 0.2, 0.3, 0.8], [0.0, -0.8, -0.4, 0.9]]) { const l = new THREE.DirectionalLight(0xffffff, i); l.position.set(x, y, z); cam.add(l); }
  scene.add(cam);
  const ctl = new OrbitControls(cam, r.domElement);
  const resize = () => { const w = el.clientWidth, h = el.clientHeight; if (!(w > 0 && h > 0)) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(el); resize();
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const O = await get(`../pose-map/data/${S.object}`), nv = O.vertices;
  if (O.format !== 'indexed' || O.positions.length !== 3 * nv || O.normals.length !== 3 * nv || O.colors_srgb.length !== 3 * nv || O.indices.length !== 3 * O.faces)
    throw new Error(`${S.object}: format ${O.format}, sizes do not match`);
  const nrm = Float32Array.from(O.normals, v => v / O.normal_scale);
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]); if (!(l > 0)) throw new Error('zero camera normal'); nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(O.positions, v => v * O.unit_m), 3));
  og.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); og.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(O.colors_srgb, lin), 3));
  og.setIndex(O.indices);
  scene.add(new THREE.Mesh(og, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, side: THREE.DoubleSide })));
  const HM = await get(`../pose-map/data/${S.hand}`), files = {}, geo = {};
  for (const f of new Set(Object.values(HM.links))) files[f] = get(`../pose-map/data/hand/${f}`);
  const parts = await Promise.all(D.visuals.map(async link => {
    const f = HM.links[link]; if (!f) throw new Error(`hand manifest: no file for ${link}`);
    const Jf = await files[f];
    geo[f] = geo[f] || Jf.parts.map(pt => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pt.positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(pt.normals, 3)); g.setIndex(pt.faces); g.computeBoundingSphere();
      return [g, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...pt.srgb.map(x => x / 255), THREE.SRGBColorSpace), metalness: pt.metalness, roughness: pt.roughness })]; });
    const m = new THREE.Group(); for (const [g, mat] of geo[f]) m.add(new THREE.Mesh(g, mat));
    m.matrixAutoUpdate = false; scene.add(m); return m; }));
  // framing exactly as the figure: bounding sphere of the camera + the grasps' link origins, view.json's direction / distance / offset
  const box = new THREE.Box3().setFromBufferAttribute(og.attributes.position);
  for (const p of P.slice(0, NV)) for (let j = 0; j < J; j++) box.expandByPoint(new THREE.Vector3(p.L[12 * j + 3], p.L[12 * j + 7], p.L[12 * j + 11]));
  const centre = box.getCenter(new THREE.Vector3()), radius = box.getSize(new THREE.Vector3()).length() / 2;
  const dir = new THREE.Vector3(...VW.direction).normalize(), tgt = centre.clone().addScaledVector(new THREE.Vector3(...VW.target_offset), radius);
  cam.position.copy(tgt).addScaledVector(dir, VW.distance * radius / Math.sin(VW.fov * Math.PI / 360)); ctl.target.copy(tgt); ctl.update();
  (function loop() { requestAnimationFrame(loop); ctl.update(); r.render(scene, cam); })();

  // ---- hover / click on the map -> the 3-D view
  let shown = -1, pinned = -1, hovered = -1;
  const vals = p => ({ i: p.i, n: NV, d: p.d.toFixed(3), deg: deg(p.d).toFixed(1), sigma: SIGMA[p.k] });
  function show(i) {
    if (i === shown) return; shown = i; const p = P[i];
    parts.forEach((m, j) => { const a = p.L.slice(12 * j, 12 * j + 12); m.matrix.set(...a, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; });
    $('cap').textContent = fill(p.k === 0 ? TX.formats.valid : TX.formats.negative, vals(p));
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
    const rc = $('map').getBoundingClientRect(), p = P[i];
    tip.textContent = fill(p.k === 0 ? TX.formats.tip_valid : TX.formats.tip_negative, vals(p));
    tip.style.display = ''; tip.style.left = Math.max(0, Math.min(rc.width - tip.offsetWidth - 4, ev.clientX - rc.left + 14)) + 'px'; tip.style.top = (ev.clientY - rc.top + 14) + 'px';
    if (pinned < 0) show(i);
  });
  svg.addEventListener('pointerleave', () => { hovered = -1; tip.style.display = 'none'; place(hoverRing, -1); });
  svg.addEventListener('click', ev => { const i = hovered >= 0 ? hovered : nearest(ev); if (i < 0) return; pinned = pinned === i ? -1 : i; place(pinRing, pinned); shown = -1; show(i); });
  const g0 = P.findIndex(p => p.k === 0 && p.i === VW.grasp);
  if (g0 < 0) throw new Error(`view.json grasp ${VW.grasp}: no such grasp`);
  show(g0);
  window.pacmapReady = true;
} catch (e) { const el = document.getElementById('err'); if (el) el.textContent = String(e && e.stack || e); throw e; }
