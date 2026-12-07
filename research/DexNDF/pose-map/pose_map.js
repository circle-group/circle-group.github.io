// DexNDF project-page figure (built by robot_handf/viz/pacmap/website/build_pose_map_site.py). It fills the element #pose-map of the
// page that loads it and reads its files next to this script. Three panels, no card:
//   left    the contour field: a PaCMAP map of plausible grasps and negatives, every position a blended pose coloured by its real
//           distance to the nearest plausible grasp, in the look of the authors' research/DexNDFcopy page (2026-12-07, user: "put the
//           contour field to the main page now"; chose "Replace the PCA dot map", "All four, with dropdowns", "Everything"). Before:
//           the PCA dot map of the camera's 40 grasps (backup_20261207_before_mainpage_field/src)
//   middle  the pose under the pointer / pin on its object, with Project Pose
//   right   the interactive tempered posterior on the torus (from the authors' research/DexNDFcopy page, 2026-12-07)
// Left and middle are the PaCMAP review page's viewer, ../pacmap2/pacmap_view.js (mount: contour view only, this page's address left
// alone), with that page's data (../pacmap2/data: object x hand entries, chosen with the two dropdowns). All wording comes from
// text.json: "field" (labels, as on the DexNDFcopy page), "caption_html", "torus".
import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
const BASE = new URL('.', import.meta.url);
// every file is fetched with this script's own ?v= (the build hashes all pose-map and pacmap2 files into it), so older cached data
// never meets a newer script (2026-12-02)
const VER = new URL(import.meta.url).searchParams.get('v');
const at = u => { const x = new URL(u, BASE); if (VER) x.searchParams.set('v', VER); return x; };
const ROOT = document.getElementById('pose-map');
const $ = id => { const e = document.getElementById('pm-' + id); if (!e) throw new Error(`#pm-${id} is missing in the page`); return e; };
const get = async u => { const r = await fetch(at(u)); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r; };
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => { if (!(k in v)) throw new Error(`text.json: {${k}} has no value in "${s}"`); return v[k]; });
try {
  if (!ROOT) throw new Error('no #pose-map element');
  const TX = await (await get('text.json')).json();
  for (const k of ['caption_html', 'field', 'torus', 'formats']) if (!(k in TX)) throw new Error(`text.json: no "${k}"`);
  const FT = TX.field;
  for (const k of ['title', 'distance', 'posterior', 'pose_title', 'status_valid', 'status_off', 'badge_valid', 'badge_off', 'project',
    'key', 'posterior_ticks', 'object', 'hand']) if (!(k in FT)) throw new Error(`text.json field: no "${k}"`);
  $('caption').innerHTML = TX.caption_html;                        // the page's own text.json: bold lead, italic Left / Middle / Right
  $('field-title').textContent = FT.title; $('pose-title').textContent = FT.pose_title; $('project').textContent = FT.project;
  for (const b of $('seg').querySelectorAll('button[data-colour]')) b.textContent = FT[b.dataset.colour];

  // ---- right: the interactive tempered posterior on the torus (2026-12-07, user: "include the interactivative torus from
  // https://circle-group.github.io/research/DexNDFcopy to our .../research/DexNDF to replace that torus placeholder"). The code between
  // the BEGIN / END marks is the authors' research/DexNDFcopy/pose-map/pose_map.js (its viewer, section 4, updateTemperedPosterior and
  // slider wiring: constants, energy, colour ramp, samples and readouts unchanged), re-indented; only the labels come from text.json
  // (torus) and the two calls into that page's own left / middle panels are dropped.
  const TT = TX.torus;
  for (const k of ['title', 'beta', 'presets', 'regimes', 'stat', 'aria', 'aria_beta', 'aria_presets']) if (!TT || !(k in TT)) throw new Error(`text.json torus: no "${k}"`);
  $('torus').setAttribute('aria-label', TT.aria); $('torus-title').textContent = TT.title; $('beta-chips').setAttribute('aria-label', TT.aria_presets);
  $('beta-chips').innerHTML = TT.presets.map(b => `<button type="button" class="pm-chip" data-beta="${b}" aria-pressed="false">${fill(TT.beta, { beta: b })}</button>`).join('');
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const srgb01ToLin = s => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4));
  let currentBeta = 6.0;
  let onBeta = null;                                               // set below: the contour field's Posterior follows this slider
  // BEGIN DexNDFcopy torus
  // Tempered posterior colormap matching Figure 3 (betas_torus.pdf)
  const RAMP_TORUS = [
    [0.00, [224, 235, 245]],
    [0.20, [140, 199, 235]],
    [0.45, [38, 133, 209]],
    [0.72, [245, 184, 46]],
    [0.88, [235, 92, 26]],
    [1.00, [194, 26, 36]]
  ];

  function evalRampRGB(ramp, t, out, offset) {
    const x = clamp(t, 0, 1);
    let i = 0;
    while (i < ramp.length - 2 && x > ramp[i + 1][0]) i++;
    const p0 = ramp[i][0], c0 = ramp[i][1];
    const p1 = ramp[i + 1][0], c1 = ramp[i + 1][1];
    const f = (x - p0) / (p1 - p0 || 1);
    out[offset] = c0[0] + f * (c1[0] - c0[0]);
    out[offset + 1] = c0[1] + f * (c1[1] - c0[1]);
    out[offset + 2] = c0[2] + f * (c1[2] - c0[2]);
  }

  function rampCss(ramp, t) {
    const buf = [0, 0, 0];
    evalRampRGB(ramp, t, buf, 0);
    return 'rgb(' + Math.round(buf[0]) + ',' + Math.round(buf[1]) + ',' + Math.round(buf[2]) + ')';
  }

  function halton(index, base) {
    let result = 0;
    let f = 1 / base;
    let i = index;
    while (i > 0) {
      result += f * (i % base);
      i = Math.floor(i / base);
      f /= base;
    }
    return result;
  }

  const BETA_MIN = 0.5;
  const BETA_MAX = 30.0;
  const sliderToBeta = s => BETA_MIN * Math.pow(BETA_MAX / BETA_MIN, clamp(s, 0, 100) / 100);
  const betaToSlider = b => 100 * (Math.log(clamp(b, BETA_MIN, BETA_MAX) / BETA_MIN) / Math.log(BETA_MAX / BETA_MIN));

  function createViewer(el, fov, useToneMapping) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setClearColor(0x000000, 0);
    if (useToneMapping) {
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.06;
    }
    r.domElement.classList.add('pm-gl');
    el.prepend(r.domElement);

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(fov, 4 / 3, 0.001, 50);
    cam.up.set(0, 0, 1);

    const ctl = new OrbitControls(cam, r.domElement);
    ctl.enableDamping = true;
    ctl.dampingFactor = 0.08;

    let dirty = true;
    let lastW = 0, lastH = 0;
    ctl.addEventListener('change', () => { dirty = true; });

    r.domElement.addEventListener('webglcontextlost', ev => {
      ev.preventDefault();
    });
    r.domElement.addEventListener('webglcontextrestored', () => {
      lastW = 0;
      lastH = 0;
      dirty = true;
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) dirty = true;
    });

    const syncSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0 && (w !== lastW || h !== lastH)) {
        lastW = w;
        lastH = h;
        r.setSize(w, h, false);
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
        dirty = true;
      }
    };
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(syncSize).observe(el);
    }
    syncSize();

    return {
      r, scene, cam, ctl,
      markDirty: () => { dirty = true; },
      step: (force) => {
        syncSize();
        const moved = ctl.update();
        if ((dirty || moved || force) && lastW > 0 && lastH > 0) {
          r.render(scene, cam);
          dirty = false;
          return true;
        }
        return false;
      }
    };
  }

  const torusContainer = $('torus');
  const T = createViewer(torusContainer, 31, false);

  const R_MAJ = 2.22;
  const R_MIN = 0.90;
  const NU = 192;
  const NV_T = 128;

  {
    const elev = (38 * Math.PI) / 180;
    const azim = (-56 * Math.PI) / 180;
    // Framing changed from the DexNDFcopy page (there: distance 9.25 from the origin, target z -0.03, which cuts the torus's lower
    // 10% at the edge of that page's framed box). This panel has no frame, so the whole torus is shown: same direction and same
    // on-screen width, the target lowered along the torus's axis (so orbiting stays centred) and the camera placed from the target.
    const distCam = 9.6;
    const targetZ = -0.55;
    T.cam.position.set(
      distCam * Math.cos(elev) * Math.cos(azim),
      distCam * Math.cos(elev) * Math.sin(azim),
      targetZ + distCam * Math.sin(elev)
    );
    T.ctl.target.set(0, 0, targetZ);
    T.ctl.enableZoom = false;
    T.ctl.update();
  }

  const U_M1 = 4.82, V_M1 = 0.56;
  const U_M2 = 5.82, V_M2 = 0.44;
  const SIG1 = 0.58, SIG2 = 0.50, TAU_S = 0.04;
  const LX = -0.4924, LY = 0.4132, LZ = 0.7660;

  const vCount = (NU + 1) * (NV_T + 1);
  const tPos = new Float32Array(vCount * 3);
  const tCol = new Float32Array(vCount * 3);
  const tEnergy = new Float32Array(vCount);
  const tShade = new Float32Array(vCount);
  const tIndices = [];

  function rawTorusEnergy(u, v) {
    const du1 = Math.acos(clamp(Math.cos(u - U_M1), -1, 1));
    const dv1 = Math.acos(clamp(Math.cos(v - V_M1), -1, 1));
    const d1Sq = du1 * du1 + dv1 * dv1;

    const du2 = Math.acos(clamp(Math.cos(u - U_M2), -1, 1));
    const dv2 = Math.acos(clamp(Math.cos(v - V_M2), -1, 1));
    const d2Sq = du2 * du2 + dv2 * dv2;

    const E1 = (d1Sq / (SIG1 * SIG1)) * 0.28;
    const E2 = 0.14 + (d2Sq / (SIG2 * SIG2)) * 0.28;
    const mE = Math.min(E1, E2);
    return mE - TAU_S * Math.log(Math.exp(-(E1 - mE) / TAU_S) + Math.exp(-(E2 - mE) / TAU_S));
  }

  let eMin = Infinity;
  for (let j = 0; j <= NV_T; j++) {
    const v = (2 * Math.PI * j) / NV_T;
    const cv = Math.cos(v), sv = Math.sin(v);
    for (let i = 0; i <= NU; i++) {
      const u = (2 * Math.PI * i) / NU;
      const cu = Math.cos(u), su = Math.sin(u);
      const idx = j * (NU + 1) + i;

      tPos[3 * idx] = (R_MAJ + R_MIN * cv) * cu;
      tPos[3 * idx + 1] = (R_MAJ + R_MIN * cv) * su;
      tPos[3 * idx + 2] = R_MIN * sv;

      const nx = cv * cu, ny = cv * su, nz = sv;
      const illum = clamp(0.5 + 0.5 * (nx * LX + ny * LY + nz * LZ), 0, 1);
      tShade[idx] = 0.82 + 0.18 * illum;

      const eVal = rawTorusEnergy(u, v);
      tEnergy[idx] = eVal;
      if (eVal < eMin) eMin = eVal;
    }
  }
  for (let idx = 0; idx < vCount; idx++) tEnergy[idx] -= eMin;

  for (let j = 0; j < NV_T; j++) {
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i;
      const b = a + 1;
      const c = a + (NU + 1);
      const d = c + 1;
      tIndices.push(a, b, d, a, d, c);
    }
  }

  const torusGeo = new THREE.BufferGeometry();
  torusGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  const torusColorAttr = new THREE.BufferAttribute(tCol, 3);
  torusGeo.setAttribute('color', torusColorAttr);
  torusGeo.setIndex(tIndices);
  T.scene.add(new THREE.Mesh(torusGeo, new THREE.MeshBasicMaterial({ vertexColors: true })));

  {
    const lineMat = new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.16 });
    const lift = 1.004;
    for (let k = 0; k < 18; k++) {
      const u = (2 * Math.PI * k) / 18;
      const pts = [];
      for (let s = 0; s <= 96; s++) {
        const v = (2 * Math.PI * s) / 96;
        pts.push(new THREE.Vector3(
          (R_MAJ + R_MIN * lift * Math.cos(v)) * Math.cos(u),
          (R_MAJ + R_MIN * lift * Math.cos(v)) * Math.sin(u),
          R_MIN * lift * Math.sin(v)
        ));
      }
      T.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    }
    for (let k = 0; k < 12; k++) {
      const v = (2 * Math.PI * k) / 12;
      const pts = [];
      for (let s = 0; s <= 128; s++) {
        const u = (2 * Math.PI * s) / 128;
        pts.push(new THREE.Vector3(
          (R_MAJ + R_MIN * lift * Math.cos(v)) * Math.cos(u),
          (R_MAJ + R_MIN * lift * Math.cos(v)) * Math.sin(u),
          R_MIN * lift * Math.sin(v)
        ));
      }
      T.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    }
  }

  function torusPointAndNormal(u, v, lift) {
    const cu = Math.cos(u), su = Math.sin(u);
    const cv = Math.cos(v), sv = Math.sin(v);
    return {
      pos: new THREE.Vector3((R_MAJ + R_MIN * lift * cv) * cu, (R_MAJ + R_MIN * lift * cv) * su, R_MIN * lift * sv),
      nrm: new THREE.Vector3(cv * cu, cv * su, sv)
    };
  }

  const m1Info = torusPointAndNormal(U_M1, V_M1, 1.012);
  const m2Info = torusPointAndNormal(U_M2, V_M2, 1.012);

  const N_PARTICLES = 44;
  const haltonSeeds = Array.from({ length: N_PARTICLES }, (_, k) => [halton(k + 1, 2), halton(k + 1, 3)]);
  const particleMeshes = haltonSeeds.map(() => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
    );
    T.scene.add(m);
    return m;
  });

  const rowWeights = new Float64Array(NU * NV_T);
  const uMarg = new Float64Array(NU + 1);
  const vCond = new Float64Array(NV_T + 1);

  const lblM1 = $('lbl-m1');
  const lblM2 = $('lbl-m2');

  function updateTorusProjectedLabels() {
    const w = torusContainer.clientWidth;
    const h = torusContainer.clientHeight;
    if (!(w > 0 && h > 0)) return;
    const camDir = new THREE.Vector3();

    const placeLabel = (info, el, baseAlpha) => {
      camDir.copy(T.cam.position).sub(info.pos).normalize();
      const facing = info.nrm.dot(camDir);
      if (facing < 0.05 || baseAlpha < 0.04) {
        el.style.opacity = '0';
        return;
      }
      const p = info.pos.clone().project(T.cam);
      const sx = (p.x * 0.5 + 0.5) * w;
      const sy = (-p.y * 0.5 + 0.5) * h;
      el.style.left = sx.toFixed(1) + 'px';
      el.style.top = sy.toFixed(1) + 'px';
      el.style.opacity = (baseAlpha * clamp((facing - 0.05) / 0.25, 0, 1)).toFixed(3);
    };

    const m2Alpha = clamp(Math.exp(-0.12 * (currentBeta - 1.0)), 0, 1);
    placeLabel(m1Info, lblM1, 1.0);
    placeLabel(m2Info, lblM2, m2Alpha);
  }

  T.ctl.addEventListener('change', updateTorusProjectedLabels);

  function updateTemperedPosterior(beta) {
    currentBeta = beta;
    const rgbBuf = [0, 0, 0];

    for (let idx = 0; idx < vCount; idx++) {
      const pRel = Math.exp(-beta * tEnergy[idx]);
      const cVal = Math.pow(pRel, 0.65);
      evalRampRGB(RAMP_TORUS, cVal, rgbBuf, 0);
      const sh = tShade[idx] / 255.0;
      tCol[3 * idx] = srgb01ToLin(clamp(rgbBuf[0] * sh, 0, 1));
      tCol[3 * idx + 1] = srgb01ToLin(clamp(rgbBuf[1] * sh, 0, 1));
      tCol[3 * idx + 2] = srgb01ToLin(clamp(rgbBuf[2] * sh, 0, 1));
    }
    torusColorAttr.needsUpdate = true;

    let sumW = 0.0;
    let sumW2 = 0.0;
    uMarg[0] = 0.0;
    for (let i = 0; i < NU; i++) {
      let colSum = 0.0;
      for (let j = 0; j < NV_T; j++) {
        const eVal = tEnergy[j * (NU + 1) + i];
        const w = Math.exp(-beta * eVal);
        rowWeights[i * NV_T + j] = w;
        colSum += w;
        sumW2 += w * w;
      }
      sumW += colSum;
      uMarg[i + 1] = sumW;
    }

    for (let k = 0; k < N_PARTICLES; k++) {
      const su = haltonSeeds[k][0];
      const sv = haltonSeeds[k][1];
      const targetU = su * sumW;
      let lo = 0, hiIdx = NU;
      while (lo + 1 < hiIdx) {
        const mid = (lo + hiIdx) >> 1;
        if (uMarg[mid] <= targetU) lo = mid;
        else hiIdx = mid;
      }
      const du = (targetU - uMarg[lo]) / (uMarg[lo + 1] - uMarg[lo] || 1);
      const uAngle = (2 * Math.PI * (lo + du)) / NU;

      vCond[0] = 0.0;
      const baseRow = lo * NV_T;
      for (let j = 0; j < NV_T; j++) {
        vCond[j + 1] = vCond[j] + rowWeights[baseRow + j];
      }
      const targetV = sv * vCond[NV_T];
      let vlo = 0, vhi = NV_T;
      while (vlo + 1 < vhi) {
        const mid = (vlo + vhi) >> 1;
        if (vCond[mid] <= targetV) vlo = mid;
        else vhi = mid;
      }
      const dv = (targetV - vCond[vlo]) / (vCond[vlo + 1] - vCond[vlo] || 1);
      const vAngle = (2 * Math.PI * (vlo + dv)) / NV_T;

      const cu = Math.cos(uAngle), sU = Math.sin(uAngle);
      const cv = Math.cos(vAngle), sV = Math.sin(vAngle);
      const liftP = 1.015;
      particleMeshes[k].position.set(
        (R_MAJ + R_MIN * liftP * cv) * cu,
        (R_MAJ + R_MIN * liftP * cv) * sU,
        R_MIN * liftP * sV
      );
    }

    const essPct = Math.max(1, Math.round((100 * (sumW * sumW)) / (NU * NV_T * (sumW2 || 1))));
    const modeRatio = Math.round(100 * Math.exp(-0.14 * beta));

    const betaFmt = beta < 10 ? beta.toFixed(1) : Math.round(beta).toString();
    $('beta-val').textContent = fill(TT.beta, { beta: betaFmt });
    $('torus-regime').textContent =
      beta <= 2.2 ? TT.regimes.exploration : beta < 12 ? TT.regimes.tempered : TT.regimes.concentrated;
    $('measure-stat').textContent = fill(TT.stat, { mode: modeRatio, support: essPct });

    document.querySelectorAll('#pose-map .pm-chip[data-beta]').forEach(btn => {
      const targetB = parseFloat(btn.dataset.beta);
      btn.setAttribute('aria-pressed', Math.abs(targetB - beta) < 0.25 ? 'true' : 'false');
    });

    updateTorusProjectedLabels();
    T.markDirty();
    if (onBeta) onBeta(beta);      // (that page redraws its own field here: redrawFieldCanvas)
  }

  const betaSlider = $('beta-slider');
  function syncSlider() {
    betaSlider.style.setProperty('--attr-min', betaSlider.min || '0');
    betaSlider.style.setProperty('--attr-max', betaSlider.max || '100');
    betaSlider.style.setProperty('--control-value', betaSlider.value);
    const b = sliderToBeta(parseFloat(betaSlider.value));
    const bTxt = b < 10 ? b.toFixed(1) : Math.round(b).toString();
    betaSlider.setAttribute('aria-valuetext', fill(TT.aria_beta, { beta: bTxt }));
    updateTemperedPosterior(b);
  }
  betaSlider.value = betaToSlider(6.0).toFixed(2);
  syncSlider();
  betaSlider.addEventListener('input', syncSlider);
  betaSlider.addEventListener('change', syncSlider);

  document.querySelectorAll('#pose-map .pm-chip[data-beta]').forEach(chip => {
    chip.addEventListener('click', () => {
      betaSlider.value = betaToSlider(parseFloat(chip.dataset.beta)).toFixed(2);
      syncSlider();
    });
  });
  // END DexNDFcopy torus
  T.step(true);
  updateTorusProjectedLabels();
  (function loop() { requestAnimationFrame(loop); if (T.step(false)) updateTorusProjectedLabels(); })();

  // ---- left + middle: the contour field and the pose it shows (the PaCMAP review page's viewer; the torus above is already live
  // while this loads its data)
  // The field's Posterior colours use the torus panel's beta (one slider for both, as on that page)
  const { mount } = await import(new URL('../pacmap2/pacmap_view.js' + (VER ? `?v=${VER}` : ''), BASE).href);
  const field = await mount({ prefix: 'pm-', views: ['style'], url: false, labels: FT, beta: () => currentBeta, chooser: 'chips', chipClass: 'pm-chip' });
  onBeta = b => { const v = field.current(); if (v) v.setBeta(b); };
  window.poseMapField = field;
  window.poseMapReady = true;
} catch (e) { const el = document.getElementById('pm-err'); if (el) el.textContent = String(e && e.stack || e); throw e; }
