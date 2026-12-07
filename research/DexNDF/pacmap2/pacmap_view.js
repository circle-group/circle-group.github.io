// DexNDF PaCMAP review page (2026-12-05, user: "can you also show me hand for each point? it should be interactive"; built by
// robot_handf/viz/pacmap/website/make_pacmap_subpage.py): left the PaCMAP map of the camera's 40 grasps + 3,430 negatives (not
// clamped to the joint limits), right the hovered / clicked pose on the camera. As the DexNDF figure's pose_map.js; the camera, hand
// meshes, default view (view.json) and label wording (text.json formats) are read from ../pose-map/.
// Three views of the map (user: "build it for camera first, as a second view"; the third, "Field · contours", is described at its
// code below): Dots = the real points, coloured by real distance;
// Field = every position inside the dots' triangles is a pose: the barycentric blend of its triangle's 3 dots (their professor:
// "weighted interpolate the nearest 3"), shown in the 3-D view; the background colour = that pose's real distance (data/field.png).
import * as THREE from 'three';
import { OrbitControls } from '../pose-map/lib/OrbitControls.js';
const BASE = new URL('.', import.meta.url);
const VER = new URL(import.meta.url).searchParams.get('v');
const at = u => { const x = new URL(u, BASE); if (VER) x.searchParams.set('v', VER); return x; };
const get = async u => { const r = await fetch(at(u)); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => { if (!(k in v)) throw new Error(`text.json: {${k}} has no value in "${s}"`); return v[k]; });
const deg = r => r * 180 / Math.PI;

// mount(opt) puts the viewer into a page (2026-12-07: also the DexNDF main page's figure, user: "put the contour field to the main
// page now"; before, this file was the pacmap2 page's own top-level script):
//   opt.prefix   id prefix of the page's elements ('' on pacmap2, 'pm-' in the DexNDF figure)
//   opt.views    which of 'dots', 'field', 'style' the page offers (default all three)
//   opt.view     the view to open (default 'style', the contour map); opt.show: the entry key to open (default: the first)
//   opt.url      false: the page's address is left alone; otherwise ?show= / ?view= / ?lines= are read and show / view kept in it
//   opt.labels   wording overrides (the DexNDF figure passes its text.json "field" block)
//   opt.chooser  'select' (default: two dropdowns) or 'chips': one pill button per object and per hand, class opt.chipClass
//                (the DexNDF figure, user 2026-12-07: "put this to bottom, similar style as beta=1 beta=6 beta=20")
//   opt.beta     a function giving the posterior's beta when the page has its own beta control elsewhere (the DexNDF figure: the
//                torus panel's slider, as on the DexNDFcopy page); the page then has no #betarow and calls current().setBeta(b)
// The Distance / Posterior choice and beta are kept when the object / hand changes.
// Choosing another object / hand rebuilds the viewer in place (no page load): the old one is torn down first (WebGL context,
// listeners, render loop), then the new entry is loaded.
export async function mount(opt = {}) {
  const PFX = opt.prefix || '', useUrl = opt.url !== false;
  const params = () => new URL(location.href).searchParams;
  let live = null, busy = false;
  async function open(key, view) {
    if (busy) return;
    busy = true; window.pacmapReady = false;
    try {
      const keep = live ? live.state() : {};
      if (live) { live.destroy(); live = null; }
      live = await mountEntry(opt, key, view, open, keep);
      if (useUrl) { const u = new URL(location.href); u.searchParams.set('show', live.key); u.searchParams.set('view', live.view()); history.replaceState(null, '', u); }
      window.pacmapReady = true;
    } catch (e) { const x = document.getElementById(PFX + 'err'); if (x) x.textContent = String(e && e.stack || e); throw e; }
    finally { busy = false; }
  }
  await open(useUrl ? params().get('show') || opt.show : opt.show, (useUrl && params().get('view')) || opt.view || 'style');
  return { open, current: () => live };
}

async function mountEntry(opt, wantKey, wantView, open, init) {
  const PFX = opt.prefix || '', useUrl = opt.url !== false, VIEWS = opt.views || ['dots', 'field', 'style'];
  if (!VIEWS.length || VIEWS.some(v => !['dots', 'field', 'style'].includes(v))) throw new Error(`views ${JSON.stringify(VIEWS)}`);
  const $ = id => { const e = document.getElementById(PFX + id); if (!e) throw new Error(`#${PFX}${id} is missing in the page`); return e; };
  const $o = id => document.getElementById(PFX + id);
  const ac = new AbortController(), sig = { signal: ac.signal }, cleanup = [];
  let alive = true;
  const destroy = () => { if (!alive) return; alive = false; ac.abort(); for (const f of cleanup.reverse()) { try { f(); } catch (e) { console.error(e); } } };
  // wording: the pacmap2 page's own; a page may pass others (opt.labels)
  const LB = Object.assign({ object: 'Object', hand: 'Hand', key: 'Plausible grasps', badge_valid: 'Plausible grasp (0°)', badge_off: 'Off-manifold · {deg0}°',
    weights: 'Blend weights: {w}', pin: 'Click map to pin', pinned: 'Pinned · click to unpin', posterior_ticks: ['Low', '0.5', 'Peak'],
    status_valid: null, status_off: null,           // the line over the 3-D view in the contour view; null = text.json formats
    bar_distance: 'true distance of the blended pose to its nearest grasp (deg; slightly blurred); lines every 15 deg',
    bar_lines: ', of the field smoothed over {n} dot spacings', bar_posterior: 'relative posterior density exp(-beta x distance), distance in rad' }, opt.labels || {});
  try {
  // entries (2026-12-06, user: "can you have a object chooising bar, and add can object?"): data/index.json lists object x hand
  // entries; ?show=<key> picks one (default: the first); the dropdowns lead to the others
  const IX = await get('data/index.json');
  const E = IX.entries.find(e => e.key === wantKey) || IX.entries[0];
  if (!E) throw new Error('data/index.json: no entries');
  // two dropdowns (2026-12-07, user: "can we have two dropdown button, one is object and another is hand"; before: two rows of
  // buttons). Choosing an object keeps the hand when that pair exists, else takes the object's first hand; choosing a hand keeps
  // the object when that pair exists, else goes to the first object that hand has (user: "you should can choose allegro, just if you
  // choose, the object with auto switch the first available allegro object"). The chosen view (Dots / Field / Field · contours) is kept.
  const objs = [...new Set(IX.entries.map(e => e.object))], hands = [...new Set(IX.entries.map(e => e.hand))];
  const pair = (o, h) => IX.entries.find(x => x.object === o && x.hand === h);
  const go = e => { if (!e) throw new Error('no such object / hand entry'); for (const c of $('choose').querySelectorAll('select, button')) c.disabled = true; open(e.key, mode); };
  const toObject = o => go(pair(o, E.hand) || IX.entries.find(x => x.object === o)), toHand = h => go(pair(E.object, h) || IX.entries.find(x => x.hand === h));
  if (opt.chooser === 'chips') {
    const chip = (kind, v, on) => `<button type="button" class="${opt.chipClass || 'chip'}" data-${kind}="${v}" aria-pressed="${on}">${v}</button>`;
    $('choose').innerHTML =
      `<div class="${PFX}choose-row" role="group" aria-label="${LB.object}"><span class="${PFX}choose-label">${LB.object}</span>${objs.map(o => chip('obj', o, o === E.object)).join('')}</div>` +
      `<div class="${PFX}choose-row" role="group" aria-label="${LB.hand}"><span class="${PFX}choose-label">${LB.hand}</span>${hands.map(h => chip('hand', h, h === E.hand)).join('')}</div>`;
    for (const c of $('choose').querySelectorAll('button')) c.onclick = () => { if (c.getAttribute('aria-pressed') === 'true') return; if (c.dataset.obj) toObject(c.dataset.obj); else toHand(c.dataset.hand); };
  } else if (!opt.chooser || opt.chooser === 'select') {
    $('choose').innerHTML =
      `<label>${LB.object} <select id="${PFX}selobj">${objs.map(o => `<option value="${o}"${o === E.object ? ' selected' : ''}>${o}</option>`).join('')}</select></label>` +
      `<label>${LB.hand} <select id="${PFX}selhand">${hands.map(h => `<option value="${h}"${h === E.hand ? ' selected' : ''}>${h}</option>`).join('')}</select></label>`;
    $('selobj').onchange = ev => toObject(ev.target.value);
    $('selhand').onchange = ev => toHand(ev.target.value);
  } else throw new Error(`chooser "${opt.chooser}"`);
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
  const TURBO2 = [[0, '#081d75'], [0.14, '#4454c4'], [0.28, '#4490fe'], [0.40, '#1fc8de'], [0.45, '#29efa2'], [0.49, '#7eff55'], [0.53, '#c1f334'],
    [0.58, '#f1ca3a'], [0.68, '#fe922a'], [0.82, '#ea4f0d'], [1, '#7a0403']];
  const turbo = ramp(TURBO2);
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
    if ($o('barlabel')) $o('barlabel').textContent = label;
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
  cleanup.push(() => { svg.replaceChildren(); svg.setAttribute('viewBox', `0 0 1000 ${VH}`); });
  if (VIEWS.includes('field')) mk('image', { href: at(E.field_png).href, x: X({ x: ex0 }), y: Y({ y: ey1 }), width: (ex1 - ex0) * SC, height: (ey1 - ey0) * SC,
    preserveAspectRatio: 'none', 'pointer-events': 'none' }, gField);
  // only the grasps on the field's area (corners of its triangles; user 2026-12-06: "can you remove the out of field points?")
  const onArea = new Set(FD.tri);
  if (VIEWS.includes('field')) P.slice(0, NV).forEach((p, i) => { if (onArea.has(i)) mk('circle', { cx: X(p), cy: Y(p), r: 6, fill: '#1b1b1b', 'pointer-events': 'none' }, gField); });
  window.pacmapFieldGrasps = [NV, P.slice(0, NV).filter((_, i) => onArea.has(i)).length];
  const order = [...P.keys()].sort((a, b) => ((P[a].k === 0) - (P[b].k === 0)) || (P[a].d - P[b].d));
  for (const i of VIEWS.includes('dots') ? order : []) {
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
    best = Math.min(best, s / NJ); } return best; };
  // the page's distance must be the stored one for every dot (2026-12-07: it divided by 12 for every hand, so the Field view's
  // caption read 4/3 too large for the 16-joint Allegro; the colours, computed by the builder, were right)
  let distGap = 0; P.forEach((p, i) => { distGap = Math.max(distGap, Math.abs(realDist(FD.q[i]) - p.d)); });
  if (distGap > 1e-4) throw new Error(`the page's real distance differs from the stored one by ${distGap.toExponential(2)} rad`);
  window.pacmapDistGap = distGap;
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
  const ro = new ResizeObserver(resize); ro.observe(el); resize();
  cleanup.push(() => { ro.disconnect(); ctl.dispose();
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of o.material ? [].concat(o.material) : []) { if (m.map) m.map.dispose(); m.dispose(); } });
    r.dispose(); r.forceContextLoss(); r.domElement.remove(); });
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
  (function loop() { if (!alive) return; requestAnimationFrame(loop); ctl.update(); r.render(scene, cam); })();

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
  cleanup.push(() => { tip.style.display = 'none'; });
  svg.addEventListener('pointermove', ev => {
    if (mode === 'style') return styleMove(ev);
    const tg = target(ev), ps = tg && poseOf(tg); hovered = ps ? tg : null; place(hoverRing, hovered && xyOf(tg));
    if (!ps) { tip.style.display = 'none'; return; }
    const rc = $('map').getBoundingClientRect();
    tip.textContent = fill(ps.valid ? TX.formats.tip_valid : TX.formats.tip_negative, vals(ps.p, ps.d));
    tip.style.display = ''; tip.style.left = Math.max(0, Math.min(rc.width - tip.offsetWidth - 4, ev.clientX - rc.left + 14)) + 'px'; tip.style.top = (ev.clientY - rc.top + 14) + 'px';
    if (!pinned) show(tg);
  }, sig);
  svg.addEventListener('pointerleave', () => { hovered = null; tip.style.display = 'none'; place(hoverRing, null); }, sig);
  svg.addEventListener('click', ev => { if (mode === 'style') return styleClick(ev); const tg = hovered || target(ev); if (!tg || !poseOf(tg)) return;
    pinned = pinned && JSON.stringify(pinned) === JSON.stringify(tg) ? null : tg; place(pinRing, pinned && xyOf(pinned)); shown = null; show(tg); }, sig);
  // ---- third view "Field · contours" (2026-12-07, user: "you saw dexndf copy's way to do the visualization of the pca? can we use
  // similar style to try our current pacmap2?"; chose "Real distance, his look", every part of that style, "Only where points
  // exist", "New view in pacmap2, local"). The Field view's numbers (field_values.bin: the blended pose's true distance, as
  // field.png shows) drawn in the look of the authors' research/DexNDFcopy page: its blue-to-red scale in degrees, white contour
  // lines, ringed grasp dots; on hover the 3 blended dots with their weights, the level line through the pointer and an arrow to the
  // nearest plausible grasp; a Distance / Posterior switch; Project Pose.
  // Three things differ from that page, because this map is PaCMAP and the distance is the real one: the arrow is straight to the
  // grasp the distance is measured to (there: downhill on its 2-D field); Project Pose turns every joint the short way to that grasp
  // (there: the pointer walks downhill and the hand is re-blended); the scale tops at 90 deg (there 62): real distances reach further.
  if (!E.field_values || !FD.values) throw new Error(`entry ${E.key}: no field_values (rebuild with make_pacmap_subpage.py)`);
  const VG = FD.values, [GW, GH] = VG.size, [vx0, vx1, vy0, vy1] = VG.extent;
  // this view shows the field's own box, not the whole map as Dots and Field do (the values cover that box at full resolution);
  // Z = its zoom: every size below is given as on that page (a 1000-wide panel) times Z
  const fbx0 = X({ x: vx0 }), fbx1 = X({ x: vx1 }), fby0 = Y({ y: vy1 }), fby1 = Y({ y: vy0 });
  const VB = (() => { let w = (fbx1 - fbx0) * 1.08, h = (fby1 - fby0) * 1.08; if (w / h > 1000 / VH) h = w * VH / 1000; else w = h * 1000 / VH;
    return [(fbx0 + fbx1) / 2 - w / 2, (fby0 + fby1) / 2 - h / 2, w, h]; })(), Z = VB[2] / 1000;
  const VAL = new Float32Array(GW * GH), ALP = new Uint8Array(GW * GH);
  { const rs = await fetch(at(E.field_values)); if (!rs.ok) throw new Error(`${E.field_values}: ${rs.status}`);
    const u8 = new Uint8Array(await new Response(rs.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if (u8.length !== 3 * GW * GH) throw new Error(`${E.field_values}: ${u8.length} bytes, expected ${3 * GW * GH}`);
    const dv = new DataView(u8.buffer, u8.byteOffset); let vs = 0, as = 0;
    for (let j = 0; j < GH; j++) { let acc = 0; for (let i = 0; i < GW; i++) { const k = j * GW + i; acc = (acc + dv.getUint16(2 * k, true)) & 65535;
      VAL[k] = acc * VG.unit_rad; ALP[k] = u8[2 * GW * GH + k]; vs += acc; as += ALP[k]; } }
    if (vs !== VG.sum || as !== VG.alpha_sum) throw new Error(`${E.field_values} decoded to sums ${vs} / ${as}, not ${VG.sum} / ${VG.alpha_sum}`); }
  const rad = d => d * Math.PI / 180, clamp01 = t => Math.max(0, Math.min(1, t));
  const rampRGB = stops => t => { t = clamp01(t); let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const [p0, c0] = stops[i], [p1, c1] = stops[i + 1], f = (t - p0) / (p1 - p0); return c0.map((c, k) => c + f * (c1[k] - c)); };
  const turboRGB = rampRGB(TURBO2.map(([p, h]) => [p, hex3(h)]));
  const torusRGB = rampRGB([[0, [224, 235, 245]], [0.20, [140, 199, 235]], [0.45, [38, 133, 209]], [0.72, [245, 184, 46]], [0.88, [235, 92, 26]], [1, [194, 26, 36]]]);
  const HI = rad(90);                                                // top of the distance scale
  const tDist = d => { let t = d / HI; if (t > 0.82) t = 0.82 + 0.18 * Math.tanh((t - 0.82) / 0.24); return t; };   // that page's soft top
  const tPost = (d, beta) => Math.pow(Math.exp(-beta * d), 0.65);    // that page's posterior colour: relative density exp(-beta d)
  const lut = f => { const L = new Uint8Array(3 * 1024); for (let i = 0; i < 1024; i++) { const c = f(i / 1023); for (let k = 0; k < 3; k++) L[3 * i + k] = Math.round(c[k]); } return L; };
  const LUT = { distance: lut(turboRGB), posterior: lut(torusRGB) };
  const cv = $('fieldcv'), cctx = cv.getContext('2d'); cv.width = GW; cv.height = GH; const cimg = cctx.createImageData(GW, GH);
  Object.assign(cv.style, { left: `${100 * (fbx0 - VB[0]) / VB[2]}%`, top: `${100 * (fby0 - VB[1]) / VB[3]}%`, width: `${100 * (fbx1 - fbx0) / VB[2]}%`, height: `${100 * (fby1 - fby0) / VB[3]}%` });
  let colourMode = init.colour || 'distance', beta = opt.beta ? opt.beta() : init.beta || 6;
  const betaRow = $o('betarow');                                     // absent when the page drives beta itself (opt.beta)
  if (!betaRow !== !!opt.beta) throw new Error('give either the #betarow controls or opt.beta, not both / neither');
  function paint() {
    const px = cimg.data, L = LUT[colourMode], dist = colourMode === 'distance';
    for (let i = 0; i < GW * GH; i++) { const k = 3 * Math.round(1023 * clamp01(dist ? tDist(VAL[i]) : tPost(VAL[i], beta)));
      px[4 * i] = L[k]; px[4 * i + 1] = L[k + 1]; px[4 * i + 2] = L[k + 2]; px[4 * i + 3] = ALP[i]; }
    cctx.putImageData(cimg, 0, 0);
  }
  // contour lines: marching squares (as that page) on every 2nd value, only in cells wholly inside the area
  const ST = 2, CW = Math.floor((GW - 1) / ST) + 1, CH = Math.floor((GH - 1) / ST) + 1;
  const cval = new Float32Array(CW * CH), cin = new Uint8Array(CW * CH);
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const k = j * ST * GW + i * ST; cval[j * CW + i] = VAL[k]; cin[j * CW + i] = ALP[k] === 255 ? 1 : 0; }
  // The lines are drawn from a smoothed copy of the values (the colours are not): the real distance varies from dot to dot, so its
  // own level lines break into hundreds of small loops. Gaussian over the area, sigma = LINE_SMOOTH x the median spacing of the
  // dots (?lines=<number> tries another; 0 = the values as coloured).
  const LINE_SMOOTH = (() => { const v = useUrl ? new URL(location.href).searchParams.get('lines') : null; if (v === null) return 5; const n = Number(v);
    if (!(n >= 0 && n <= 20)) throw new Error(`?lines=${v}: a number of dot spacings, 0..20`); return n; })();
  const dotStep = (() => { const nn = P.map((p, i) => { let b = Infinity; for (let k = 0; k < P.length; k++) { if (k === i) continue; const dd = (P[k].x - p.x) ** 2 + (P[k].y - p.y) ** 2; if (dd < b) b = dd; } return Math.sqrt(b); }).sort((a, b) => a - b);
    return nn[Math.floor(nn.length / 2)]; })();
  if (LINE_SMOOTH > 0) {
    const sg = LINE_SMOOTH * dotStep / ((vx1 - vx0) / GW) / ST, R = Math.ceil(3 * sg), ker = Float32Array.from({ length: 2 * R + 1 }, (_, k) => Math.exp(-0.5 * ((k - R) / sg) ** 2));
    const pass = (src, w, h, horiz) => { const out = new Float32Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let a = 0; for (let k = -R; k <= R; k++) { const ii = horiz ? i + k : i, jj = horiz ? j : j + k; if (ii < 0 || jj < 0 || ii >= w || jj >= h) continue; a += ker[k + R] * src[jj * w + ii]; } out[j * w + i] = a; }
      return out; };
    const num = pass(pass(cval.map((v, k) => cin[k] ? v : 0), CW, CH, true), CW, CH, false), den = pass(pass(Float32Array.from(cin), CW, CH, true), CW, CH, false);
    for (let k = 0; k < CW * CH; k++) if (cin[k]) cval[k] = num[k] / den[k];
  }
  const gsx = i => X({ x: vx0 + (i * ST + 0.5) * (vx1 - vx0) / GW }), gsy = j => Y({ y: vy1 - (j * ST + 0.5) * (vy1 - vy0) / GH });
  function contour(level) {
    const seg = [];
    for (let j = 0; j < CH - 1; j++) for (let i = 0; i < CW - 1; i++) {
      const a = j * CW + i, b = a + 1, c = a + CW + 1, d = a + CW;
      if (!(cin[a] && cin[b] && cin[c] && cin[d])) continue;
      const v0 = cval[a], v1 = cval[b], v2 = cval[c], v3 = cval[d];
      const m = (v0 >= level ? 1 : 0) | (v1 >= level ? 2 : 0) | (v2 >= level ? 4 : 0) | (v3 >= level ? 8 : 0);
      if (m === 0 || m === 15) continue;
      const f = (va, vb) => { const dv = vb - va; return Math.abs(dv) < 1e-9 ? 0.5 : clamp01((level - va) / dv); };
      const pt = e => e === 0 ? [i + f(v0, v1), j] : e === 1 ? [i + 1, j + f(v1, v2)] : e === 2 ? [i + f(v3, v2), j + 1] : [i, j + f(v0, v3)];
      const add = (eA, eB) => { const p = pt(eA), q = pt(eB); seg.push(`M${gsx(p[0]).toFixed(2)},${gsy(p[1]).toFixed(2)}L${gsx(q[0]).toFixed(2)},${gsy(q[1]).toFixed(2)}`); };
      const mid = 0.25 * (v0 + v1 + v2 + v3) >= level;
      if (m === 1 || m === 14) add(3, 0); else if (m === 2 || m === 13) add(0, 1); else if (m === 3 || m === 12) add(3, 1);
      else if (m === 4 || m === 11) add(1, 2); else if (m === 6 || m === 9) add(0, 2); else if (m === 7 || m === 8) add(3, 2);
      else if (m === 5) { if (mid) { add(3, 2); add(0, 1); } else { add(3, 0); add(1, 2); } }
      else { if (mid) { add(3, 0); add(1, 2); } else { add(3, 2); add(0, 1); } }
    }
    return seg.join('');
  }
  const sample = (x, y) => {                                         // the lines' grid at a map position (bilinear); null off it / at the edge
    const fx = ((x - vx0) / (vx1 - vx0) * GW - 0.5) / ST, fy = ((vy1 - y) / (vy1 - vy0) * GH - 0.5) / ST;
    if (!(fx >= 0 && fy >= 0 && fx <= CW - 1 && fy <= CH - 1)) return null;
    const i = Math.min(CW - 2, Math.floor(fx)), j = Math.min(CH - 2, Math.floor(fy)), tx = fx - i, ty = fy - j, k = j * CW + i;
    if (!(cin[k] && cin[k + 1] && cin[k + CW] && cin[k + CW + 1])) return null;
    return (1 - ty) * ((1 - tx) * cval[k] + tx * cval[k + 1]) + ty * ((1 - tx) * cval[k + CW] + tx * cval[k + CW + 1]);
  };
  const TICKS_DEG = [0, 15, 30, 45, 60, 75, 90], LEVELS_DEG = [15, 30, 45, 60, 75];   // contour lines at the bar's ticks
  const gStyle = mk('g', { style: 'display:none', 'pointer-events': 'none' });
  { const defs = mk('defs', {}, gStyle);
    for (const [id, col] of [['pm-arrow-light', '#ffffff'], ['pm-arrow-dark', '#0f172a']]) {
      const m = mk('marker', { id, viewBox: '0 0 10 10', refX: 7, refY: 5, markerWidth: 5.5, markerHeight: 5.5, orient: 'auto-start-reverse' }, defs);
      mk('path', { d: 'M 0.6 1.5 L 8.5 5 L 0.6 8.5 z', fill: col, stroke: id.endsWith('light') ? '#13262c' : '#ffffff', 'stroke-width': 0.9, 'stroke-linejoin': 'round' }, m); } }
  const hid = { style: 'display:none' };
  const cPaths = LEVELS_DEG.map(l => mk('path', { d: contour(rad(l)), fill: 'none', 'stroke-width': 1.6 * Z, 'stroke-linecap': 'round' }, gStyle));
  const isoPath = mk('path', { d: '', fill: 'none', 'stroke-width': 2.4 * Z, 'stroke-dasharray': `${7 * Z} ${5 * Z}`, ...hid }, gStyle);
  const triPoly = mk('polygon', { points: '', fill: 'rgba(255,255,255,0.14)', 'stroke-width': 1.4 * Z, ...hid }, gStyle);
  const tethers = [0, 1, 2].map(() => mk('line', { 'stroke-width': 1.8 * Z, ...hid }, gStyle));
  const nnDots = [0, 1, 2].map(() => mk('circle', { r: 5.5 * Z, fill: '#ffffff', stroke: '#13262c', 'stroke-width': 1.8 * Z, ...hid }, gStyle));
  const arrowShadow = mk('path', { d: '', fill: 'none', 'stroke-width': 5 * Z, 'stroke-linecap': 'round', ...hid }, gStyle);
  const arrow = mk('path', { d: '', fill: 'none', 'stroke-width': 2.4 * Z, 'stroke-linecap': 'round', ...hid }, gStyle);
  const gMarks = mk('g', {}, gStyle), marks = [];
  P.slice(0, NV).forEach((p, i) => { if (!onArea.has(i)) return;
    mk('circle', { cx: X(p), cy: Y(p), r: 9.5 * Z, fill: 'none', stroke: 'rgba(19,38,44,0.55)', 'stroke-width': 1.8 * Z }, gMarks);
    marks.push(mk('circle', { cx: X(p), cy: Y(p), r: 7.2 * Z, 'stroke-width': 2.2 * Z }, gMarks)); });
  const offRing = mk('circle', { r: 9.5 * Z, fill: 'none', stroke: 'rgba(19,38,44,0.55)', 'stroke-width': 1.8 * Z, ...hid }, gStyle);
  const offDot = mk('circle', { r: 7.2 * Z, 'stroke-width': 2.2 * Z, ...hid }, gStyle); marks.push(offDot);
  const cursorDot = mk('circle', { r: 8.5 * Z, fill: 'rgba(255,255,255,0.22)', stroke: '#ffffff', 'stroke-width': 3 * Z, ...hid }, gStyle);
  const pinOuter = mk('circle', { r: 13.5 * Z, fill: 'none', stroke: '#f59e0b', 'stroke-width': 3.4 * Z, ...hid }, gStyle);
  const css = c => `rgb(${c.map(v => Math.round(v)).join(',')})`;
  function restyle() {                                               // colours of everything that depends on Distance / Posterior
    const dist = colourMode === 'distance', f = dist ? turboRGB : torusRGB, ink = dist ? '255,255,255' : '15,23,42';
    paint();
    $('bar').style.background = `linear-gradient(to right, ${Array.from({ length: 41 }, (_, i) => css(f(i / 40))).join(', ')})`;
    const ticks = dist ? TICKS_DEG.map(t => [`${t}&deg;`, tDist(rad(t))]) : [[LB.posterior_ticks[0], 0.04], [LB.posterior_ticks[1], Math.pow(0.5, 0.65)], [LB.posterior_ticks[2], 0.94]];
    $('ticks').innerHTML = ticks.map(([t, pos]) => `<span style="left:${(100 * pos).toFixed(3)}%${pos < 0.02 ? ';transform:none' : ''}">${t}</span>`).join('');
    $('key').innerHTML = `<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="${dist ? css(turboRGB(0)) : '#ffffff'}" stroke="${dist ? '#ffffff' : '#0f172a'}" stroke-width="1.6"/>`
      + (dist ? '<circle cx="7" cy="7" r="6" fill="none" stroke="#13262c" stroke-width="1.1"/>' : '') + `</svg><span>${LB.key}</span>`;
    if ($o('barlabel')) $o('barlabel').textContent = dist ? LB.bar_distance + (LINE_SMOOTH > 0 ? fill(LB.bar_lines, { n: LINE_SMOOTH }) : '') : LB.bar_posterior;
    cPaths.forEach(p => p.setAttribute('stroke', dist ? 'rgba(255,255,255,0.48)' : 'rgba(15,23,42,0.18)'));
    isoPath.setAttribute('stroke', dist ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.65)');
    triPoly.setAttribute('stroke', `rgba(${ink},0.62)`); tethers.forEach(l => l.setAttribute('stroke', `rgb(${ink})`));
    arrowShadow.setAttribute('stroke', dist ? 'rgba(19,38,44,0.85)' : 'rgba(255,255,255,0.9)');
    arrow.setAttribute('stroke', `rgb(${ink})`); arrow.setAttribute('marker-end', `url(#pm-arrow-${dist ? 'light' : 'dark'})`);
    cursorDot.setAttribute('stroke', dist ? '#ffffff' : '#0f172a');
    marks.forEach(c => { c.setAttribute('fill', dist ? '#081d75' : '#ffffff'); c.setAttribute('stroke', dist ? '#ffffff' : '#0f172a'); });
    if (betaRow) {
      betaRow.style.display = dist ? 'none' : 'flex';
      const bt = beta < 10 ? beta.toFixed(1) : String(Math.round(beta)); $('betaval').textContent = `β = ${bt}`;
      betaRow.querySelectorAll('button[data-beta]').forEach(b => b.setAttribute('aria-pressed', Math.abs(parseFloat(b.dataset.beta) - beta) < 0.25 ? 'true' : 'false'));
    }
  }
  // state of this view: the pose under the pointer / pin, or the one Project Pose is moving
  let cur = null, sPinned = false, anim = null;                      // cur: {x, y, q, g, W, d, cs, ws}; cs / ws = the 3 blended dots and weights
  const wrapA = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  function readout() {
    const valid = cur.d < 1e-9, zero = deg(cur.d) < 0.5, v = { ...vals(valid ? P[cur.g] : null, cur.d), deg0: Math.round(deg(cur.d)) };
    $('cap').textContent = LB.status_off ? fill(zero ? LB.status_valid : LB.status_off, v) : fill(valid ? TX.formats.valid : TX.formats.negative, v);
    $('badge').textContent = fill(zero ? LB.badge_valid : LB.badge_off, v);
    // the weights / pin line under the 3-D view is optional (the DexNDF figure has none: user 2026-12-07, "delete these")
    if ($o('weights')) $o('weights').textContent = cur.ws ? fill(LB.weights, { w: [...cur.ws].sort((a, b) => b - a).map(w => w.toFixed(2)).join(', ') }) : '';
    if ($o('pinstate')) $o('pinstate').textContent = sPinned ? LB.pinned : LB.pin;
  }
  function overlay() {
    const sx = X(cur), sy = Y(cur);
    place(cursorDot, [sx, sy]); place(pinOuter, sPinned ? [sx, sy] : null);
    const three = cur.cs && new Set(cur.cs).size === 3;                // a real blend (not a grasp itself, not Project Pose under way)
    triPoly.style.display = three ? '' : 'none';
    for (let m = 0; m < 3; m++) { tethers[m].style.display = nnDots[m].style.display = three ? '' : 'none'; if (!three) continue;
      const q = P[cur.cs[m]], w = cur.ws[m];
      for (const [k, v] of [['x1', sx], ['y1', sy], ['x2', X(q)], ['y2', Y(q)], ['stroke-opacity', (0.25 + 0.7 * w).toFixed(2)]]) tethers[m].setAttribute(k, v);
      nnDots[m].setAttribute('cx', X(q)); nnDots[m].setAttribute('cy', Y(q)); nnDots[m].setAttribute('r', ((3.5 + 3.5 * w) * Z).toFixed(2)); }
    if (three) triPoly.setAttribute('points', cur.cs.map(c => `${X(P[c]).toFixed(2)},${Y(P[c]).toFixed(2)}`).join(' '));
    const lv = three ? sample(cur.x, cur.y) : null;                    // the level line through the pointer
    if (lv != null && lv > 0.025) { isoPath.setAttribute('d', contour(lv)); isoPath.style.display = ''; } else isoPath.style.display = 'none';
    const g = P[cur.g], gx = X(g), gy = Y(g), len = Math.hypot(gx - sx, gy - sy);   // arrow to the nearest plausible grasp
    place(offRing, onArea.has(cur.g) ? null : [gx, gy]); place(offDot, onArea.has(cur.g) ? null : [gx, gy]);   // a grasp off the field has no dot of its own
    if (cur.d > 1e-9 && len > 26 * Z) { const k = (len - 14 * Z) / len, d = `M${sx.toFixed(2)},${sy.toFixed(2)}L${(sx + k * (gx - sx)).toFixed(2)},${(sy + k * (gy - sy)).toFixed(2)}`;
      arrowShadow.setAttribute('d', d); arrow.setAttribute('d', d); arrowShadow.style.display = arrow.style.display = ''; }
    else arrowShadow.style.display = arrow.style.display = 'none';
  }
  function evalAt(x, y) {
    const loc = locate(x, y); if (!loc) return false;
    const b = blend(...loc); cur = { x, y, q: b.q, g: b.g, W: b.W, d: b.d, cs: loc[0], ws: loc[1] };
    setHand(links(b.q, b.W)); shown = null; readout(); overlay(); return true;
  }
  function atGrasp(g) {
    cur = { x: P[g].x, y: P[g].y, q: FD.q[g], g, W: FD.wrists[FD.wrist_of[g]], d: 0, cs: [g, g, g], ws: [1, 0, 0] };
    setHand(P[g].L); shown = null; readout(); overlay();
  }
  const mapXY = ev => { const q = svgXY(ev); return [cx + (q.x - 500) / SC, cy - (q.y - VH / 2) / SC]; };
  function styleMove(ev) {
    if (anim) return;
    const [x, y] = mapXY(ev), loc = locate(x, y);
    if (!loc) { tip.style.display = 'none'; return; }
    if (!sPinned) evalAt(x, y);
    const rc = $('map').getBoundingClientRect();
    tip.textContent = `${deg(sPinned ? blend(...loc).d : cur.d).toFixed(1)}°`;
    tip.style.display = ''; tip.style.left = Math.max(0, Math.min(rc.width - tip.offsetWidth - 4, ev.clientX - rc.left + 14)) + 'px'; tip.style.top = (ev.clientY - rc.top + 14) + 'px';
  }
  function styleClick(ev) {
    if (anim) { cancelAnimationFrame(anim); anim = null; }
    const [x, y] = mapXY(ev); if (!locate(x, y)) return;
    sPinned = !(sPinned && cur && Math.hypot(X({ x }) - X(cur), Y({ y }) - Y(cur)) < 28 * Z);   // a click on the pin releases it
    evalAt(x, y);
  }
  // Project Pose starts from the pointer / pin; on a grasp it starts from a fixed negative instead (that page: a fixed place of its map)
  const startDot = (() => { const tx = x0 + 0.22 * (x1 - x0), ty = y0 + 0.72 * (y1 - y0); let best = -1, bd = Infinity;
    P.forEach((p, i) => { if (p.k === 0 || !onArea.has(i) || p.d < 0.35) return; const dd = (p.x - tx) ** 2 + (p.y - ty) ** 2; if (dd < bd) { bd = dd; best = i; } });
    if (best < 0) throw new Error('no negative on the field to start Project Pose from'); return best; })();
  $('project').onclick = () => {
    if (mode !== 'style') return;
    if (anim) { cancelAnimationFrame(anim); anim = null; }
    if (!cur || cur.d < 0.06) evalAt(P[startDot].x, P[startDot].y);
    sPinned = true;
    const from = cur, gq = FD.q[from.g], dq = from.q.map((v, k) => wrapA(gq[k] - v)), G0 = P[from.g], t0 = performance.now(), DUR = 700 + 1800 * Math.min(1, from.d);
    const step = now => {
      const u = Math.min(1, (now - t0) / DUR), sm = u * u * (3 - 2 * u);
      if (u >= 1) { anim = null; atGrasp(from.g); return; }
      const q = from.q.map((v, k) => v + sm * dq[k]);                  // every joint the short way round to the grasp
      cur = { x: from.x + sm * (G0.x - from.x), y: from.y + sm * (G0.y - from.y), q, g: from.g, W: from.W, d: realDist(q), cs: null, ws: null };
      setHand(links(q, from.W)); shown = null; readout(); overlay();
      anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };
  const segBtns = [...$('seg').querySelectorAll('button[data-colour]')];
  segBtns.forEach(x => x.setAttribute('aria-pressed', x.dataset.colour === colourMode ? 'true' : 'false'));
  for (const b of segBtns) b.onclick = () => { colourMode = b.dataset.colour; segBtns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); restyle(); };
  const BETA_MIN = 0.5, BETA_MAX = 30;                               // that page's slider: 0..100 -> 0.5..30, logarithmic
  const sliderToBeta = v => BETA_MIN * Math.pow(BETA_MAX / BETA_MIN, clamp01(v / 100)), betaToSlider = b => 100 * Math.log(b / BETA_MIN) / Math.log(BETA_MAX / BETA_MIN);
  cleanup.push(() => { if (anim) cancelAnimationFrame(anim); cv.style.display = 'none'; });
  const betaBtns = betaRow ? [...betaRow.querySelectorAll('button[data-beta]')] : [];
  if (betaRow) {
    $('beta').value = betaToSlider(beta).toFixed(2);
    $('beta').addEventListener('input', () => { beta = sliderToBeta(parseFloat($('beta').value)); restyle(); }, sig);
    for (const b of betaBtns) b.onclick = () => { beta = parseFloat(b.dataset.beta); $('beta').value = betaToSlider(beta).toFixed(2); restyle(); };
  }
  // test hook: over a grid of map positions, how many blended poses have their nearest grasp off the field (must be 0 after
  // make_pacmap_subpage.py --drop_off_field)
  window.pacmapOffArrow = (n = 60) => { let inside = 0, off = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const loc = locate(vx0 + (i + 0.5) * (vx1 - vx0) / n, vy0 + (j + 0.5) * (vy1 - vy0) / n); if (!loc) continue; inside++; if (!onArea.has(blend(...loc).g)) off++; } return [inside, off]; };
  window.pacmapStyle = () => ({ mode, colourMode, beta, pinned: sPinned, moving: !!anim, d: cur && cur.d, g: cur && cur.g, x: cur && cur.x, y: cur && cur.y, startDot, grid: [GW, GH], zoom: 1 / Z });

  // ---- the three views; ?view=dots|field|style opens one, and the object / hand dropdowns keep it
  const gStart = (() => { const a = P.findIndex((p, i) => p.k === 0 && p.i === VW.grasp && onArea.has(i)); return a >= 0 ? a : P.findIndex((p, i) => p.k === 0 && onArea.has(i)); })();
  const modeBtns = $o('modes') ? [...$o('modes').querySelectorAll('button[data-mode]')] : [];   // a page with one view needs no buttons
  function setMode(m) {
    if (!VIEWS.includes(m)) throw new Error(`view "${m}" is not one of ${VIEWS}`);
    mode = m;
    modeBtns.forEach(x => x.classList.toggle('on', x.dataset.mode === m));
    gDots.style.display = m === 'dots' ? '' : 'none'; gField.style.display = m === 'field' ? '' : 'none'; gStyle.style.display = m === 'style' ? '' : 'none';
    cv.style.display = m === 'style' ? 'block' : 'none';
    svg.setAttribute('viewBox', m === 'style' ? VB.join(' ') : `0 0 1000 ${VH}`);
    for (const [id, disp] of [['seg', 'inline-flex'], ['key', 'inline-flex'], ['badge', 'block'], ['project', 'block'], ['extra', 'flex']]) if (id !== 'extra' || $o(id)) $(id).style.display = m === 'style' ? disp : 'none';
    if (anim) { cancelAnimationFrame(anim); anim = null; }
    pinned = null; hovered = null; sPinned = false; place(pinRing, null); place(hoverRing, null); tip.style.display = 'none';
    if (m === 'style') { restyle(); if (gStart < 0) throw new Error('no grasp on the field'); atGrasp(gStart); }
    else { if (betaRow) betaRow.style.display = 'none'; setBar(m); }
    if (useUrl) { const u = new URL(location.href); u.searchParams.set('view', m); history.replaceState(null, '', u); }
  }
  for (const b of modeBtns) { b.style.display = VIEWS.includes(b.dataset.mode) ? '' : 'none'; b.onclick = () => setMode(b.dataset.mode); }
  setBar('field');
  const g0 = P.findIndex(p => p.k === 0 && p.i === VW.grasp);
  if (g0 < 0) throw new Error(`view.json grasp ${VW.grasp}: no such grasp`);
  show({ kind: 'dot', i: g0 });
  // the page opens on the contour map (2026-12-07, user: "push this to the website, use contour map"; before: Field); ?view= picks another
  setMode(VIEWS.includes(wantView) ? wantView : VIEWS.includes('style') ? 'style' : VIEWS[0]);
  cleanup.push(() => { for (const b of [$('project'), ...segBtns, ...modeBtns, ...betaBtns]) b.onclick = null; });   // no stale handlers while the next entry loads
  return { key: E.key, view: () => mode, destroy, state: () => ({ colour: colourMode, beta }),
    setBeta: b => { if (!(b > 0)) throw new Error(`beta ${b}`); beta = b; if (mode === 'style' && colourMode === 'posterior') restyle(); } };
  } catch (e) { destroy(); throw e; }
}
