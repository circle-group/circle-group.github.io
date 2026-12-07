// DexNDF PaCMAP review page (2026-12-05, user: "can you also show me hand for each point? it should be interactive"; built by
// robot_handf/viz/pacmap/website/make_pacmap_subpage.py): left the PaCMAP map of the camera's 40 grasps + 3,430 negatives (not
// clamped to the joint limits), right the hovered / clicked pose on the camera. As the DexNDF figure's pose_map.js; the camera, hand
// meshes, default view (view.json) and label wording (text.json formats) are read from ../pose-map/.
// Two views of the map (user: "build it for camera first, as a second view"): Dots = the real points, coloured by real distance;
// Field = every position inside the dots' triangles is a pose: the barycentric blend of its triangle's 3 dots (their professor:
// "weighted interpolate the nearest 3"), shown in the 3-D view; the background colour = that pose's real distance (data/field.png).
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
  // entries (2026-12-06, user: "can you have a object chooising bar, and add can object?"): data/index.json lists object x hand
  // entries; ?show=<key> picks one (default: the first); the bar links to the others
  const IX = await get('data/index.json');
  const want = new URL(location.href).searchParams.get('show');
  const E = IX.entries.find(e => e.key === want) || IX.entries[0];
  if (!E) throw new Error('data/index.json: no entries');
  const linkTo = k => { const u = new URL(location.href); u.searchParams.set('show', k); return u.pathname + u.search; };
  const objs = [...new Set(IX.entries.map(e => e.object))], hands = [...new Set(IX.entries.map(e => e.hand))];
  $('choose').innerHTML =
    `<div class="group">${objs.map(o => { const e = IX.entries.find(x => x.object === o && x.hand === E.hand) || IX.entries.find(x => x.object === o);
      return `<a href="${linkTo(e.key)}" class="${o === E.object ? 'on' : ''}">${o}</a>`; }).join('')}</div>` +
    `<div class="group">${hands.map(h => { const e = IX.entries.find(x => x.object === E.object && x.hand === h);
      return e ? `<a href="${linkTo(e.key)}" class="${h === E.hand ? 'on' : ''}">${h}</a>` : `<a class="off">${h}</a>`; }).join('')}</div>`;
  const [D, FD, TX, VW, HM] = await Promise.all([E.points, E.field, '../pose-map/text.json', E.view, E.hand_manifest].map(get));
  const P = D.points, NV = D.n_valid, J = D.visuals.length;
  const NJ = FD.q[0].length;                                          // joint count of the hand (12 Inspire, 16 Allegro)
  if (P.length !== D.n || JSON.stringify(FD.visuals) !== JSON.stringify(D.visuals) || D.visuals.some(l => !HM.links[l]))
    throw new Error('points.json / field.json do not match the figure (count or links)');
  P.forEach((p, i) => { if ((p.k === 0) !== (i < NV) || p.L.length !== 12 * J) throw new Error(`point ${i}: kind ${p.k}, ${p.L.length} matrix numbers`); });
  if (FD.q.length !== P.length || FD.wrist_of.length !== P.length || FD.tri.length % 3) throw new Error('field.json sizes');
  for (const k of ['valid', 'negative', 'tip_valid', 'tip_negative']) if (!(k in TX.formats)) throw new Error(`text.json formats: no "${k}"`);
  const SIGMA = { 1: 0.8, 2: 2.4 };

  // ---- colour ramps: dots = the figure's turbo2, field = red near -> white far; both over 0 .. the largest real distance of the dots
  const hex3 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const ramp = stops => { const R = stops.map(([p, h]) => [p, hex3(h)]);
    return t => { t = Math.max(0, Math.min(1, t)); let i = 0; while (i < R.length - 2 && t > R[i + 1][0]) i++;
      const [p0, c0] = R[i], [p1, c1] = R[i + 1], f = (t - p0) / (p1 - p0);
      return `rgb(${c0.map((c, k) => Math.round(c + f * (c1[k] - c))).join(',')})`; }; };
  const turbo = ramp([[0, '#081d75'], [0.14, '#4454c4'], [0.28, '#4490fe'], [0.40, '#1fc8de'], [0.45, '#29efa2'], [0.49, '#7eff55'], [0.53, '#c1f334'],
    [0.58, '#f1ca3a'], [0.68, '#fe922a'], [0.82, '#ea4f0d'], [1, '#7a0403']]);
  const glow = ramp(FD.glow);
  const hi = D.dist_max;
  // the field's ramp (the illustration's look, user: "can you make it looks like this now the color transition looks very ugly") runs
  // to its own top value (field.json vmax); the blended pose's true distance is the colour, unsmoothed (user: "maybe we blend, but
  // make sure the blended point has true distance to its nearest neighbor (i mean dnn)")
  // field colours are by rank (user: "can you make the transition more obvious?"): its bar is the ramp, with degree ticks at their ranks
  const linTicks = [0, 20, 40, 60, 80, 100, 120].filter(t => t <= deg(hi)).map(t => [t, t / deg(hi)]);
  const BAR = { dots: [turbo, linTicks, 'real distance to the nearest grasp (deg); grasps ringed'],
                field: [glow, FD.ticks_deg_pos.filter(([t]) => t % 20 === 0 || t === 10), 'true distance of the blended pose to its nearest grasp (deg; slightly blurred, colour by rank); grasps black'] };
  function setBar(mode) {
    const [f, ticks, label] = BAR[mode];
    $('bar').style.background = `linear-gradient(to right, ${Array.from({ length: 41 }, (_, i) => f(i / 40)).join(', ')})`;
    const kept = []; for (const tk of ticks) if (!kept.length || tk[1] - kept[kept.length - 1][1] >= 0.08) kept.push(tk);   // no crowded labels
    $('ticks').innerHTML = kept.map(([t, pos]) => `<span style="left:${(100 * pos).toFixed(3)}%${pos < 0.02 ? ';transform:none' : ''}">${t}&deg;</span>`).join('');
    $('barlabel').textContent = label;
  }

  // ---- left: the map (equal scale, padded, 4:3)
  const VH = 750, PAD = 40;
  const xs = P.map(p => p.x), ys = P.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const SC = Math.min((1000 - 2 * PAD) / (x1 - x0), (VH - 2 * PAD) / (y1 - y0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const X = p => 500 + (p.x - cx) * SC, Y = p => VH / 2 - (p.y - cy) * SC;
  const svg = $('svg'), NS = 'http://www.w3.org/2000/svg'; svg.setAttribute('viewBox', `0 0 1000 ${VH}`);
  const mk = (tag, attrs, parent = svg) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); parent.appendChild(e); return e; };
  const gField = mk('g', {}), gDots = mk('g', { style: 'display:none' });   // Field is the default view (user 2026-12-06)
  const [ex0, ex1, ey0, ey1] = FD.extent;
  mk('image', { href: at(E.field_png).href, x: X({ x: ex0 }), y: Y({ y: ey1 }), width: (ex1 - ex0) * SC, height: (ey1 - ey0) * SC,
    preserveAspectRatio: 'none', 'pointer-events': 'none' }, gField);
  // only the grasps on the field's area (corners of its triangles; user 2026-12-06: "can you remove the out of field points?")
  const onArea = new Set(FD.tri);
  P.slice(0, NV).forEach((p, i) => { if (onArea.has(i)) mk('circle', { cx: X(p), cy: Y(p), r: 6, fill: '#1b1b1b', 'pointer-events': 'none' }, gField); });
  window.pacmapFieldGrasps = [NV, P.slice(0, NV).filter((_, i) => onArea.has(i)).length];
  const order = [...P.keys()].sort((a, b) => ((P[a].k === 0) - (P[b].k === 0)) || (P[a].d - P[b].d));
  for (const i of order) {
    const p = P[i];
    if (p.k === 0) mk('circle', { cx: X(p), cy: Y(p), r: 11, fill: 'none', stroke: '#172c32', 'stroke-width': 2, 'pointer-events': 'none' }, gDots);
    mk('circle', { cx: X(p), cy: Y(p), r: p.k === 0 ? 8.5 : 5, fill: turbo(p.d / hi), stroke: '#ffffff', 'stroke-width': p.k === 0 ? 2.5 : 1.2 }, gDots);
  }
  const ring = stroke => mk('circle', { r: 15, fill: 'none', stroke, 'stroke-width': 4, 'pointer-events': 'none', style: 'display:none' });
  const hoverRing = ring('#172c32'), pinRing = ring('#b95b23');

  // ---- forward kinematics from the exported chain (checked below against every stored hand)
  const mul = (A, B) => { const C = new Array(16).fill(0);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { let s = 0; for (let k = 0; k < 4; k++) s += A[4 * r + k] * B[4 * k + c]; C[4 * r + c] = s; } return C; };
  const rot = (axis, th) => { const n = Math.hypot(...axis), [x, y, z] = axis.map(v => v / n), c = Math.cos(th), s = Math.sin(th), t = 1 - c;
    return [c + t * x * x, t * x * y - s * z, t * x * z + s * y, 0, t * x * y + s * z, c + t * y * y, t * y * z - s * x, 0,
            t * x * z - s * y, t * y * z + s * x, c + t * z * z, 0, 0, 0, 0, 1]; };
  function links(q, W) {                                              // q: 12 angles, W: 4x4 row-major wrist -> 12 numbers per visual link
    const T = {};
    for (const j of FD.chain) { let M = j.offset; if (j.dof >= 0) M = mul(M, rot(j.axis, q[j.dof])); T[j.link] = j.parent === null ? M : mul(T[j.parent], M); }
    const out = [];
    for (const ln of D.visuals) { const M = mul(W, T[ln] || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); out.push(...M.slice(0, 12)); }
    return out;
  }
  let fkGap = 0;
  P.forEach((p, i) => { const L = links(FD.q[i], FD.wrists[FD.wrist_of[i]]); for (let k = 0; k < L.length; k++) fkGap = Math.max(fkGap, Math.abs(L[k] - p.L[k])); });
  if (fkGap > 2e-4) throw new Error(`the page's forward kinematics differs from the stored hands by ${fkGap.toExponential(2)}`);
  window.pacmapFkGap = fkGap;

  // ---- field: barycentric blend of the triangle's 3 dots
  const G = FD.q.slice(0, NV);
  const realDist = q => { let best = Infinity; for (const g of G) { let s = 0; for (let k = 0; k < NJ; k++) { const d = Math.abs((((q[k] - g[k] + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI); s += d; }
    best = Math.min(best, s / 12); } return best; };
  const NT = FD.tri.length / 3;
  function locate(x, y) {                                             // -> [corners, weights] or null outside the kept triangles
    for (let t = 0; t < NT; t++) {
      const a = P[FD.tri[3 * t]], b = P[FD.tri[3 * t + 1]], c = P[FD.tri[3 * t + 2]];
      const det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
      const w0 = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / det, w1 = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / det, w2 = 1 - w0 - w1;
      if (w0 >= -1e-9 && w1 >= -1e-9 && w2 >= -1e-9) return [[FD.tri[3 * t], FD.tri[3 * t + 1], FD.tri[3 * t + 2]], [w0, w1, w2]];
    }
    return null;
  }
  // the hand is placed at the wrist of the grasp nearest to the blended pose (user 2026-12-05 chose "Nearest grasp's wrist": averaging
  // the 3 corners' wrists, typically 3 cm and 19 deg apart, put the hand between real placements, often inside the camera)
  function nearestGrasp(q) { let bi = 0, bd = Infinity; G.forEach((g, i) => { let s = 0; for (let k = 0; k < NJ; k++) s += Math.abs((((q[k] - g[k] + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI); if (s < bd) { bd = s; bi = i; } }); return bi; }
  function blend(cs, ws) {
    const q = Array.from({ length: NJ }, (_, k) => Math.atan2(cs.reduce((s, c, m) => s + ws[m] * Math.sin(FD.q[c][k]), 0), cs.reduce((s, c, m) => s + ws[m] * Math.cos(FD.q[c][k]), 0)));
    const g = nearestGrasp(q);
    return { q, g, W: FD.wrists[FD.wrist_of[g]], d: realDist(q) };
  }
  let blendGap = 0;                                                   // on a grasp, the Field view must give its stored hand
  for (let i = 0; i < NV; i++) { const b = blend([i, i, i], [1, 0, 0]), L = links(b.q, b.W); if (b.g !== i) throw new Error(`grasp ${i}: nearest grasp ${b.g}`);
    for (let k = 0; k < L.length; k++) blendGap = Math.max(blendGap, Math.abs(L[k] - P[i].L[k])); }
  if (blendGap > 2e-4) throw new Error(`the Field view's hand on a grasp differs from the stored one by ${blendGap.toExponential(2)}`);
  window.pacmapBlendGap = blendGap;

  // ---- right: the coloured camera and the dex-urdf Inspire hand (as pose_map.js)
  const el = $('view');
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(window.devicePixelRatio); r.setClearColor(0x000000, 0);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; el.prepend(r.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(VW.fov, 4 / 3, 0.001, 50); cam.up.set(...(VW.up || [0, 0, 1]));
  scene.add(new THREE.HemisphereLight(0xf4f6fb, 0x5b5f66, 1.6));
  for (const [x, y, z, i] of [[0.4, 0.7, 0.5, 2.4], [-0.6, 0.2, 0.3, 0.8], [0.0, -0.8, -0.4, 0.9]]) { const l = new THREE.DirectionalLight(0xffffff, i); l.position.set(x, y, z); cam.add(l); }
  scene.add(cam);
  const ctl = new OrbitControls(cam, r.domElement);
  const resize = () => { const w = el.clientWidth, h = el.clientHeight; if (!(w > 0 && h > 0)) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(el); resize();
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  // the object: vertex-coloured (the figure's camera) or textured (e.g. the HOT3D Can)
  const O = await get(E.mesh), nv = O.vertices;
  if (!['indexed', 'indexed_uv'].includes(O.format) || O.positions.length !== 3 * nv || O.normals.length !== 3 * nv || O.indices.length !== 3 * O.faces
      || (O.format === 'indexed' ? O.colors_srgb.length !== 3 * nv : O.uvs.length !== 2 * nv))
    throw new Error(`${E.mesh}: format ${O.format}, sizes do not match`);
  const nrm = Float32Array.from(O.normals, v => v / O.normal_scale);
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]); if (!(l > 0)) throw new Error('zero object normal'); nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(O.positions, v => v * O.unit_m), 3));
  og.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); og.setIndex(O.indices);
  let omat;
  if (O.format === 'indexed') {
    og.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(O.colors_srgb, lin), 3));
    omat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
  } else {
    og.setAttribute('uv', new THREE.Float32BufferAttribute(O.uvs, 2));
    const tex = await new THREE.TextureLoader().loadAsync(at(E.mesh.replace(/[^/]*$/, '') + O.texture).href);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    omat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  }
  scene.add(new THREE.Mesh(og, omat));
  const files = {}, geo = {};
  for (const f of new Set(Object.values(HM.links))) files[f] = get(E.hand_dir + f);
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

  // ---- hover / click -> the 3-D view
  let mode = 'field', shown = null, pinned = null, hovered = null;
  const vals = (p, d) => ({ i: p ? p.i : '', n: NV, d: d.toFixed(3), deg: deg(d).toFixed(1), sigma: p ? SIGMA[p.k] : '' });
  const setHand = L => parts.forEach((m, j) => { const a = L.slice(12 * j, 12 * j + 12); m.matrix.set(...a, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; });
  // target: {kind: 'dot', i} or {kind: 'pos', x, y} (map data coordinates)
  function poseOf(tg) {
    if (tg.kind === 'dot') { const p = P[tg.i]; return { L: p.L, d: p.d, valid: p.k === 0, p }; }
    const loc = locate(tg.x, tg.y); if (!loc) return null;
    const b = blend(...loc), valid = b.d < 1e-9;
    return { L: links(b.q, b.W), d: b.d, valid, p: valid ? P[b.g] : null };
  }
  function show(tg) {
    const key = JSON.stringify(tg); if (key === shown) return; const ps = poseOf(tg); if (!ps) return; shown = key;
    setHand(ps.L);
    $('cap').textContent = fill(ps.valid ? TX.formats.valid : TX.formats.negative, vals(ps.p, ps.d));
    return ps;
  }
  const place = (c, xy) => { if (!xy) { c.style.display = 'none'; return; } c.setAttribute('cx', xy[0]); c.setAttribute('cy', xy[1]); c.style.display = ''; };
  const svgXY = ev => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  function nearest(q) {
    const lim = 12 / (svg.getBoundingClientRect().width / 1000); let best = -1, bd = lim * lim;
    P.forEach((p, i) => { const dx = X(p) - q.x, dy = Y(p) - q.y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } });
    return best;
  }
  function target(ev) {
    const q = svgXY(ev);
    if (mode === 'dots') { const i = nearest(q); return i < 0 ? null : { kind: 'dot', i }; }
    return { kind: 'pos', x: cx + (q.x - 500) / SC, y: cy - (q.y - VH / 2) / SC };
  }
  const xyOf = tg => tg.kind === 'dot' ? [X(P[tg.i]), Y(P[tg.i])] : [X({ x: tg.x }), Y({ y: tg.y })];
  const tip = $('tip');
  svg.addEventListener('pointermove', ev => {
    const tg = target(ev), ps = tg && poseOf(tg); hovered = ps ? tg : null; place(hoverRing, hovered && xyOf(tg));
    if (!ps) { tip.style.display = 'none'; return; }
    const rc = $('map').getBoundingClientRect();
    tip.textContent = fill(ps.valid ? TX.formats.tip_valid : TX.formats.tip_negative, vals(ps.p, ps.d));
    tip.style.display = ''; tip.style.left = Math.max(0, Math.min(rc.width - tip.offsetWidth - 4, ev.clientX - rc.left + 14)) + 'px'; tip.style.top = (ev.clientY - rc.top + 14) + 'px';
    if (!pinned) show(tg);
  });
  svg.addEventListener('pointerleave', () => { hovered = null; tip.style.display = 'none'; place(hoverRing, null); });
  svg.addEventListener('click', ev => { const tg = hovered || target(ev); if (!tg || !poseOf(tg)) return;
    pinned = pinned && JSON.stringify(pinned) === JSON.stringify(tg) ? null : tg; place(pinRing, pinned && xyOf(pinned)); shown = null; show(tg); });
  for (const b of document.querySelectorAll('.modes button[data-mode]')) b.onclick = () => {
    mode = b.dataset.mode;
    document.querySelectorAll('.modes button[data-mode]').forEach(x => x.classList.toggle('on', x === b));
    gDots.style.display = mode === 'dots' ? '' : 'none'; gField.style.display = mode === 'field' ? '' : 'none';
    pinned = null; hovered = null; place(pinRing, null); place(hoverRing, null); tip.style.display = 'none'; setBar(mode);
  };
  setBar('field');
  const g0 = P.findIndex(p => p.k === 0 && p.i === VW.grasp);
  if (g0 < 0) throw new Error(`view.json grasp ${VW.grasp}: no such grasp`);
  show({ kind: 'dot', i: g0 });
  window.pacmapReady = true;
} catch (e) { const el = document.getElementById('err'); if (el) el.textContent = String(e && e.stack || e); throw e; }
