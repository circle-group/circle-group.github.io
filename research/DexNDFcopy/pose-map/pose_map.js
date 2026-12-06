// DexNDF Interactive Manifold & Tempered Posterior Explorer (Zero-CORS Standalone Classic Script)
// Works identically over file://, http://localhost, and https:// (GitHub Pages) with zero fetch() or ES-module gates.

(function () {
  'use strict';

  const ROOT = document.getElementById('pose-map');
  if (!ROOT) return;

  const $ = id => {
    const e = document.getElementById('pm-' + id);
    if (!e) throw new Error('#pm-' + id + ' is missing in the page');
    return e;
  };

  const deg = r => (r * 180) / Math.PI;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // Base64 -> TypedArray decoder
  function decodeB64(b64Str, TypedArr) {
    const bin = atob(b64Str);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new TypedArr(bytes.buffer);
  }

  // Inspire hand URDF kinematic parent tree across the 13 visual links
  const PARENTS = [-1, 0, 1, 2, 3, 0, 5, 0, 7, 0, 9, 0, 11];

  const hex3 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  // Distance field colormap (turbo2)
  const RAMP_TURBO2 = [
    [0.00, '#081d75'],
    [0.14, '#4454c4'],
    [0.28, '#4490fe'],
    [0.40, '#1fc8de'],
    [0.45, '#29efa2'],
    [0.49, '#7eff55'],
    [0.53, '#c1f334'],
    [0.58, '#f1ca3a'],
    [0.68, '#fe922a'],
    [0.82, '#ea4f0d'],
    [1.00, '#7a0403']
  ].map(([p, h]) => [p, hex3(h)]);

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

  function marchingSquaresSvgPath(grid, gw, gh, level, VW_SVG, VH_SVG) {
    const segs = [];
    const sx = VW_SVG / (gw - 1);
    const sy = VH_SVG / (gh - 1);
    const toSvgX = gx => gx * sx;
    const toSvgY = gy => VH_SVG - gy * sy;

    for (let j = 0; j < gh - 1; j++) {
      const row0 = j * gw;
      const row1 = (j + 1) * gw;
      for (let i = 0; i < gw - 1; i++) {
        const v0 = grid[row0 + i];
        const v1 = grid[row0 + i + 1];
        const v2 = grid[row1 + i + 1];
        const v3 = grid[row1 + i];
        const mask =
          (v0 >= level ? 1 : 0) |
          (v1 >= level ? 2 : 0) |
          (v2 >= level ? 4 : 0) |
          (v3 >= level ? 8 : 0);
        if (mask === 0 || mask === 15) continue;

        const interp = (va, vb) => {
          const dv = vb - va;
          return Math.abs(dv) < 1e-9 ? 0.5 : clamp((level - va) / dv, 0, 1);
        };
        const pt = e => {
          if (e === 0) return [toSvgX(i + interp(v0, v1)), toSvgY(j)];
          if (e === 1) return [toSvgX(i + 1), toSvgY(j + interp(v1, v2))];
          if (e === 2) return [toSvgX(i + interp(v3, v2)), toSvgY(j + 1)];
          return [toSvgX(i), toSvgY(j + interp(v0, v3))];
        };
        const addSeg = (eA, eB) => {
          const a = pt(eA), b = pt(eB);
          segs.push('M' + a[0].toFixed(1) + ',' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ',' + b[1].toFixed(1));
        };

        switch (mask) {
          case 1:
          case 14: addSeg(3, 0); break;
          case 2:
          case 13: addSeg(0, 1); break;
          case 3:
          case 12: addSeg(3, 1); break;
          case 4:
          case 11: addSeg(1, 2); break;
          case 6:
          case 9:  addSeg(0, 2); break;
          case 7:
          case 8:  addSeg(3, 2); break;
          case 5: {
            const c = 0.25 * (v0 + v1 + v2 + v3);
            if (c >= level) { addSeg(3, 2); addSeg(0, 1); }
            else { addSeg(3, 0); addSeg(1, 2); }
            break;
          }
          case 10: {
            const c = 0.25 * (v0 + v1 + v2 + v3);
            if (c >= level) { addSeg(3, 0); addSeg(1, 2); }
            else { addSeg(3, 2); addSeg(0, 1); }
            break;
          }
        }
      }
    }
    return segs.join('');
  }

  try {
    const THREE = window.THREE;
    const PK = window.DEXNDF_PACKED_DATA;
    if (!THREE || !THREE.OrbitControls) throw new Error('Three.js bundle failed to load');
    if (!PK) throw new Error('Packed pose-map data failed to load');

    const OrbitControls = THREE.OrbitControls;
    const N = PK.n;
    const NV = PK.n_valid;
    const J = PK.visuals.length;
    const VW = PK.view;

    const xyRaw = decodeB64(PK.xy_b64, Float32Array);
    const rootT = decodeB64(PK.root_t_b64, Float32Array);
    const rootQ = decodeB64(PK.root_q_b64, Float32Array);
    const relQ12 = decodeB64(PK.rel_q_b64, Float32Array); // (N * 12 * 4)
    const relT = PK.rel_t.map(t => new THREE.Vector3(t[0], t[1], t[2]));

    // =========================================================================
    // 1. Pullback-Warped Continuous Neural Distance Field on 2D PCA Slice
    // =========================================================================
    const C0X = -0.38, C0Y = -0.10;
    function gPerturb(px, py) {
      const dx = px - C0X;
      const dy = py - C0Y;
      const wx =
        0.17 * Math.sin(1.15 * dy + 0.35) * Math.cos(0.85 * dx - 0.2) +
        0.08 * Math.sin(1.9 * dx + 1.4 * dy + 0.7) +
        0.08 * dx * (dy * 0.38);
      const wy =
        -0.15 * Math.cos(1.15 * dy + 0.35) * Math.sin(0.95 * dx + 0.3) +
        0.08 * Math.cos(1.7 * dx - 1.5 * dy + 0.2) -
        0.07 * dy * (dx * 0.35);
      return [wx, wy];
    }

    function phiFwd(px, py) {
      const w = gPerturb(px, py);
      return [px + w[0], py + w[1]];
    }

    function phiInv(ux, uy) {
      let px = ux, py = uy;
      for (let it = 0; it < 9; it++) {
        const w = gPerturb(px, py);
        px = ux - w[0];
        py = uy - w[1];
      }
      return [px, py];
    }

    const uwArr = new Float32Array(N);
    const vwArr = new Float32Array(N);
    const validPx = new Float32Array(NV);
    const validPy = new Float32Array(NV);

    for (let i = 0; i < N; i++) {
      const px = xyRaw[2 * i];
      const py = xyRaw[2 * i + 1];
      const uv = phiFwd(px, py);
      uwArr[i] = uv[0];
      vwArr[i] = uv[1];
      if (i < NV) {
        validPx[i] = px;
        validPy[i] = py;
      }
    }

    const sortedU = Float32Array.from(uwArr).sort();
    const sortedV = Float32Array.from(vwArr).sort();
    let xmin = sortedU[Math.floor(0.008 * N)] - 0.02;
    let xmax = sortedU[Math.floor(0.992 * N)] + 0.02;
    let ymin = sortedV[Math.floor(0.008 * N)] - 0.02;
    let ymax = sortedV[Math.floor(0.992 * N)] + 0.02;
    const wSpan = xmax - xmin;
    const hSpan = ymax - ymin;
    if (wSpan / hSpan > 4 / 3) {
      const th = (wSpan * 3) / 4;
      const ym = 0.5 * (ymin + ymax);
      ymin = ym - 0.5 * th;
      ymax = ym + 0.5 * th;
    } else {
      const tw = (hSpan * 4) / 3;
      const xm = 0.5 * (xmin + xmax);
      xmin = xm - 0.5 * tw;
      xmax = xm + 0.5 * tw;
    }

    const RV_M = 9.0;
    const RV_EPS = 0.012;
    const RV_EPS2 = RV_EPS * RV_EPS;
    const HI_DISP = (62.0 * Math.PI) / 180.0;
    const s2Scratch = new Float64Array(NV);

    function evalRvachevNdf(ux, uy) {
      const p = phiInv(ux, uy);
      const px = p[0], py = p[1];
      let s2Min = Infinity;
      for (let g = 0; g < NV; g++) {
        const dx = px - validPx[g];
        const dy = py - validPy[g];
        const s2 = dx * dx + dy * dy + RV_EPS2;
        s2Scratch[g] = s2;
        if (s2 < s2Min) s2Min = s2;
      }
      let sumPow = 0.0;
      const halfM = -0.5 * RV_M;
      for (let g = 0; g < NV; g++) {
        sumPow += Math.pow(s2Scratch[g] / s2Min, halfM);
      }
      const fRaw = Math.sqrt(s2Min) * Math.pow(sumPow, -1.0 / RV_M);
      return Math.max(0.0, fRaw - RV_EPS);
    }

    const GW = 320, GH = 240;
    const fieldGrid = new Float32Array(GW * GH);
    const gradXGrid = new Float32Array(GW * GH);
    const gradYGrid = new Float32Array(GW * GH);
    const dxGrid = (xmax - xmin) / (GW - 1);
    const dyGrid = (ymax - ymin) / (GH - 1);

    for (let j = 0; j < GH; j++) {
      const uy = ymin + j * dyGrid;
      for (let i = 0; i < GW; i++) {
        fieldGrid[j * GW + i] = evalRvachevNdf(xmin + i * dxGrid, uy);
      }
    }

    for (let j = 0; j < GH; j++) {
      const j0 = Math.max(0, j - 1), j1 = Math.min(GH - 1, j + 1);
      const invDy = 1.0 / ((j1 - j0) * dyGrid);
      for (let i = 0; i < GW; i++) {
        const i0 = Math.max(0, i - 1), i1 = Math.min(GW - 1, i + 1);
        const invDx = 1.0 / ((i1 - i0) * dxGrid);
        gradXGrid[j * GW + i] = (fieldGrid[j * GW + i1] - fieldGrid[j * GW + i0]) * invDx;
        gradYGrid[j * GW + i] = (fieldGrid[j1 * GW + i] - fieldGrid[j0 * GW + i]) * invDy;
      }
    }

    const CW = 160, CH = 120;
    const coarseGrid = new Float32Array(CW * CH);
    for (let j = 0; j < CH; j++) {
      const jj = Math.min(GH - 1, j * 2);
      for (let i = 0; i < CW; i++) {
        coarseGrid[j * CW + i] = fieldGrid[jj * GW + Math.min(GW - 1, i * 2)];
      }
    }

    function sampleFieldAndGrad(ux, uy) {
      const fx = clamp((ux - xmin) / dxGrid, 0, GW - 1.001);
      const fy = clamp((uy - ymin) / dyGrid, 0, GH - 1.001);
      const i = Math.floor(fx), j = Math.floor(fy);
      const tx = fx - i, ty = fy - j;
      const idx00 = j * GW + i;
      const idx10 = idx00 + 1;
      const idx01 = idx00 + GW;
      const idx11 = idx01 + 1;
      const bilerp = arr =>
        (1 - ty) * ((1 - tx) * arr[idx00] + tx * arr[idx10]) +
        ty * ((1 - tx) * arr[idx01] + tx * arr[idx11]);
      return [bilerp(fieldGrid), bilerp(gradXGrid), bilerp(gradYGrid)];
    }

    const fieldCanvas = $('field-canvas');
    fieldCanvas.width = GW;
    fieldCanvas.height = GH;
    const fCtx = fieldCanvas.getContext('2d');
    const imgData = fCtx.createImageData(GW, GH);

    let mapMode = 'field';
    let currentBeta = 6.0;

    function redrawFieldCanvas() {
      const pix = imgData.data;
      const rgbBuf = [0, 0, 0];
      for (let j = 0; j < GH; j++) {
        const gridRow = (GH - 1 - j) * GW;
        const canvasRow = j * GW;
        for (let i = 0; i < GW; i++) {
          const dVal = fieldGrid[gridRow + i];
          if (mapMode === 'field') {
            let t = dVal / HI_DISP;
            if (t > 0.82) t = 0.82 + 0.18 * Math.tanh((t - 0.82) / 0.24);
            evalRampRGB(RAMP_TURBO2, t, rgbBuf, 0);
          } else {
            const pRel = Math.exp(-currentBeta * dVal);
            const cVal = Math.pow(pRel, 0.65);
            evalRampRGB(RAMP_TORUS, cVal, rgbBuf, 0);
          }
          const pIdx = (canvasRow + i) * 4;
          pix[pIdx] = rgbBuf[0];
          pix[pIdx + 1] = rgbBuf[1];
          pix[pIdx + 2] = rgbBuf[2];
          pix[pIdx + 3] = 255;
        }
      }
      fCtx.putImageData(imgData, 0, 0);
    }

    function updateLegendBar() {
      if (mapMode === 'field') {
        $('bar').style.background =
          'linear-gradient(to right, ' +
          Array.from({ length: 25 }, (_, i) => rampCss(RAMP_TURBO2, i / 24)).join(', ') +
          ')';
        const TICKS = [0, 15, 30, 45, 60];
        $('ticks').innerHTML = TICKS.map(t => '<span style="left:' + ((100 * t) / 62).toFixed(2) + '%">' + t + '&deg;</span>').join('');
        $('key').innerHTML =
          '<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="' +
          rampCss(RAMP_TURBO2, 0) +
          '" stroke="#ffffff" stroke-width="1.6"/><circle cx="7" cy="7" r="6" fill="none" stroke="#13262c" stroke-width="1.1"/></svg><span>Plausible grasps</span>';
      } else {
        $('bar').style.background =
          'linear-gradient(to right, ' +
          Array.from({ length: 25 }, (_, i) => rampCss(RAMP_TORUS, i / 24)).join(', ') +
          ')';
        const TICKS = [
          [4, 'Low'],
          [50, '0.5'],
          [94, 'Peak']
        ];
        $('ticks').innerHTML = TICKS.map(pair => '<span style="left:' + pair[0] + '%">' + pair[1] + '</span>').join('');
        $('key').innerHTML =
          '<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/></svg><span>Plausible grasps</span>';
      }
    }

    const SVG_W = 1000, SVG_H = 750;
    const svg = $('svg');
    const NS = 'http://www.w3.org/2000/svg';
    svg.setAttribute('viewBox', '0 0 ' + SVG_W + ' ' + SVG_H);
    const toSvgX = u => ((u - xmin) / (xmax - xmin)) * SVG_W;
    const toSvgY = v => SVG_H - ((v - ymin) / (ymax - ymin)) * SVG_H;
    const fromSvgX = sx => xmin + (sx / SVG_W) * (xmax - xmin);
    const fromSvgY = sy => ymin + ((SVG_H - sy) / SVG_H) * (ymax - ymin);

    const mkSvg = (parent, tag, attrs) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      parent.appendChild(e);
      return e;
    };

    const defs = mkSvg(svg, 'defs', {});
    const marker = mkSvg(defs, 'marker', {
      id: 'pm-proj-arrow',
      viewBox: '0 0 10 10',
      refX: '7',
      refY: '5',
      markerWidth: '5.5',
      markerHeight: '5.5',
      orient: 'auto-start-reverse'
    });
    mkSvg(marker, 'path', { d: 'M 0 1.5 L 8.5 5 L 0 8.5 z', fill: '#ffffff' });

    const staticContoursGroup = mkSvg(svg, 'g', { 'pointer-events': 'none' });
    const staticContourPaths = [10, 20, 30, 40, 50].map(degLvl =>
      mkSvg(staticContoursGroup, 'path', {
        d: marchingSquaresSvgPath(coarseGrid, CW, CH, (degLvl * Math.PI) / 180, SVG_W, SVG_H),
        fill: 'none',
        stroke: 'rgba(255,255,255,0.48)',
        'stroke-width': '1.6'
      })
    );

    const hoverIsoPath = mkSvg(svg, 'path', {
      d: '',
      fill: 'none',
      stroke: 'rgba(255,255,255,0.92)',
      'stroke-width': '2.4',
      'stroke-dasharray': '7 5',
      'pointer-events': 'none',
      style: 'display:none'
    });

    const simplexTri = mkSvg(svg, 'polygon', {
      points: '',
      fill: 'rgba(255,255,255,0.14)',
      stroke: 'rgba(255,255,255,0.62)',
      'stroke-width': '1.4',
      'pointer-events': 'none',
      style: 'display:none'
    });
    const tetherLines = [0, 1, 2].map(() =>
      mkSvg(svg, 'line', {
        x1: 0, y1: 0, x2: 0, y2: 0,
        stroke: 'rgba(255,255,255,0.85)',
        'stroke-width': '1.8',
        'pointer-events': 'none',
        style: 'display:none'
      })
    );
    const nnDots = [0, 1, 2].map(() =>
      mkSvg(svg, 'circle', {
        cx: 0, cy: 0, r: 5.5,
        fill: '#ffffff',
        stroke: '#13262c',
        'stroke-width': '1.8',
        'pointer-events': 'none',
        style: 'display:none'
      })
    );

    const projPathShadow = mkSvg(svg, 'path', {
      d: '',
      fill: 'none',
      stroke: 'rgba(19,38,44,0.45)',
      'stroke-width': '4.2',
      'stroke-linecap': 'round',
      'pointer-events': 'none',
      style: 'display:none'
    });
    const projPath = mkSvg(svg, 'path', {
      d: '',
      fill: 'none',
      stroke: '#ffffff',
      'stroke-width': '2.3',
      'stroke-linecap': 'round',
      'marker-end': 'url(#pm-proj-arrow)',
      'pointer-events': 'none',
      style: 'display:none'
    });

    const validGroup = mkSvg(svg, 'g', { 'pointer-events': 'none' });
    const validCircles = [];
    for (let g = 0; g < NV; g++) {
      const sx = toSvgX(uwArr[g]);
      const sy = toSvgY(vwArr[g]);
      mkSvg(validGroup, 'circle', {
        cx: sx.toFixed(1),
        cy: sy.toFixed(1),
        r: '9.5',
        fill: 'none',
        stroke: 'rgba(19,38,44,0.55)',
        'stroke-width': '1.8'
      });
      validCircles.push(
        mkSvg(validGroup, 'circle', {
          cx: sx.toFixed(1),
          cy: sy.toFixed(1),
          r: '7.2',
          fill: '#081d75',
          stroke: '#ffffff',
          'stroke-width': '2.2'
        })
      );
    }

    const cursorDot = mkSvg(svg, 'circle', {
      cx: 0, cy: 0, r: '8.5',
      fill: 'rgba(255,255,255,0.22)',
      stroke: '#ffffff',
      'stroke-width': '3.0',
      'pointer-events': 'none',
      style: 'display:none'
    });
    const pinOuter = mkSvg(svg, 'circle', {
      cx: 0, cy: 0, r: '13.5',
      fill: 'none',
      stroke: '#f59e0b',
      'stroke-width': '3.4',
      'pointer-events': 'none',
      style: 'display:none'
    });

    function styleContoursForMode() {
      const strokeCol = mapMode === 'field' ? 'rgba(255,255,255,0.48)' : 'rgba(15,23,42,0.18)';
      staticContourPaths.forEach(p => p.setAttribute('stroke', strokeCol));
      hoverIsoPath.setAttribute('stroke', mapMode === 'field' ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.65)');
      const vFill = mapMode === 'field' ? '#081d75' : '#ffffff';
      const vStroke = mapMode === 'field' ? '#ffffff' : '#0f172a';
      validCircles.forEach(c => {
        c.setAttribute('fill', vFill);
        c.setAttribute('stroke', vStroke);
      });
    }

    redrawFieldCanvas();
    updateLegendBar();
    styleContoursForMode();

    // =========================================================================
    // 2. Exact 4-NN -> C^1-Smooth Compactly-Truncated 3-NN Weights
    // =========================================================================
    function find3NNWeights(ux, uy) {
      let i0 = 0, i1 = 1, i2 = 2, i3 = 3;
      let d0 = Infinity, d1 = Infinity, d2 = Infinity, d3 = Infinity;
      for (let i = 0; i < N; i++) {
        const dx = uwArr[i] - ux;
        const dy = vwArr[i] - uy;
        const d2v = dx * dx + dy * dy;
        if (d2v < d0) {
          d3 = d2; i3 = i2;
          d2 = d1; i2 = i1;
          d1 = d0; i1 = i0;
          d0 = d2v; i0 = i;
        } else if (d2v < d1) {
          d3 = d2; i3 = i2;
          d2 = d1; i2 = i1;
          d1 = d2v; i1 = i;
        } else if (d2v < d2) {
          d3 = d2; i3 = i2;
          d2 = d2v; i2 = i;
        } else if (d2v < d3) {
          d3 = d2v; i3 = i;
        }
      }
      const delta2 = 0.000018;
      const r4 = Math.max(d3, d2 + 1e-6);
      const wRaw0 = Math.pow(Math.max(0, r4 - d0), 2) / (d0 + delta2);
      const wRaw1 = Math.pow(Math.max(0, r4 - d1), 2) / (d1 + delta2);
      const wRaw2 = Math.pow(Math.max(0, r4 - d2), 2) / (d2 + delta2);
      const wSum = wRaw0 + wRaw1 + wRaw2 || 1;
      return {
        idx: [i0, i1, i2],
        w: [wRaw0 / wSum, wRaw1 / wSum, wRaw2 / wSum]
      };
    }

    // =========================================================================
    // 3. Middle Panel: 3D Inspire Hand + Camera (Three.js)
    // =========================================================================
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

    const H = createViewer($('view'), VW.fov, true);
    H.scene.add(new THREE.HemisphereLight(0xf4f6fb, 0x5b5f66, 1.65));
    for (const [x, y, z, inten] of [[0.4, 0.7, 0.5, 2.4], [-0.6, 0.2, 0.3, 0.85], [0.0, -0.8, -0.4, 0.9]]) {
      const l = new THREE.DirectionalLight(0xffffff, inten);
      l.position.set(x, y, z);
      H.cam.add(l);
    }
    H.scene.add(H.cam);

    const srgbByteToLin = c => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const srgb01ToLin = s => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4));

    // Unpack camera mesh
    {
      const O = PK.object;
      const PosArrType = O.pos_dtype === 'int16' ? Int16Array : Int32Array;
      const rawPos = decodeB64(O.pos_b64, PosArrType);
      const rawNrm = decodeB64(O.nrm_b64, Int16Array);
      const rawCol = decodeB64(O.col_b64, Uint8Array);
      const rawIdx = decodeB64(O.idx_b64, Uint16Array);

      const posF = new Float32Array(rawPos.length);
      for (let i = 0; i < rawPos.length; i++) posF[i] = rawPos[i] * O.unit_m;

      const nrmF = new Float32Array(rawNrm.length);
      for (let i = 0; i < rawNrm.length; i += 3) {
        const nx = rawNrm[i] / O.normal_scale;
        const ny = rawNrm[i + 1] / O.normal_scale;
        const nz = rawNrm[i + 2] / O.normal_scale;
        const l = Math.hypot(nx, ny, nz) || 1;
        nrmF[i] = nx / l;
        nrmF[i + 1] = ny / l;
        nrmF[i + 2] = nz / l;
      }

      const colF = new Float32Array(rawCol.length);
      for (let i = 0; i < rawCol.length; i++) colF[i] = srgbByteToLin(rawCol[i]);

      const og = new THREE.BufferGeometry();
      og.setAttribute('position', new THREE.BufferAttribute(posF, 3));
      og.setAttribute('normal', new THREE.BufferAttribute(nrmF, 3));
      og.setAttribute('color', new THREE.BufferAttribute(colF, 3));
      og.setIndex(new THREE.BufferAttribute(rawIdx, 1));
      H.scene.add(new THREE.Mesh(og, new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.48,
        metalness: 0.02,
        side: THREE.DoubleSide
      })));

      const box = new THREE.Box3().setFromBufferAttribute(og.attributes.position);
      box.expandByPoint(new THREE.Vector3(...PK.valid_bounds_min));
      box.expandByPoint(new THREE.Vector3(...PK.valid_bounds_max));
      const centre = box.getCenter(new THREE.Vector3());
      const radius = box.getSize(new THREE.Vector3()).length() / 2;
      const fit = () => radius / Math.sin((H.cam.fov * Math.PI) / 360);

      const dir = new THREE.Vector3(...VW.direction).normalize();
      const tgt = centre.clone().addScaledVector(new THREE.Vector3(...VW.target_offset), radius);
      H.cam.position.copy(tgt).addScaledVector(dir, VW.distance * fit());
      H.ctl.target.copy(tgt);
      H.ctl.update();
    }

    // Unpack Inspire hand link meshes
    const handGeoCache = {};
    const parts = PK.visuals.map(linkName => {
      const fname = PK.hand_links[linkName];
      if (!handGeoCache[fname]) {
        handGeoCache[fname] = PK.hand_meshes[fname].map(pt => {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(decodeB64(pt.pos_b64, Float32Array), 3));
          g.setAttribute('normal', new THREE.BufferAttribute(decodeB64(pt.nrm_b64, Float32Array), 3));
          g.setIndex(new THREE.BufferAttribute(decodeB64(pt.idx_b64, Uint16Array), 1));
          g.computeBoundingSphere();
          const mat = new THREE.MeshStandardMaterial({
            color: new THREE.Color().setRGB(pt.srgb[0] / 255, pt.srgb[1] / 255, pt.srgb[2] / 255, THREE.SRGBColorSpace),
            metalness: pt.metalness,
            roughness: pt.roughness
          });
          return [g, mat];
        });
      }
      const grp = new THREE.Group();
      for (const [g, mat] of handGeoCache[fname]) grp.add(new THREE.Mesh(g, mat));
      grp.matrixAutoUpdate = false;
      H.scene.add(grp);
      return grp;
    });

    const worldMats = Array.from({ length: 13 }, () => new THREE.Matrix4());
    const qBlend = new THREE.Quaternion();
    const vBlend = new THREE.Vector3();
    const vUnit = new THREE.Vector3(1, 1, 1);
    const mLoc = new THREE.Matrix4();

    function applyInterpolatedHand(idx, w) {
      const i0 = idx[0], i1 = idx[1], i2 = idx[2];
      const w0 = w[0], w1 = w[1], w2 = w[2];

      vBlend.set(
        w0 * rootT[3 * i0] + w1 * rootT[3 * i1] + w2 * rootT[3 * i2],
        w0 * rootT[3 * i0 + 1] + w1 * rootT[3 * i1 + 1] + w2 * rootT[3 * i2 + 1],
        w0 * rootT[3 * i0 + 2] + w1 * rootT[3 * i1 + 2] + w2 * rootT[3 * i2 + 2]
      );

      const r0x = rootQ[4 * i0], r0y = rootQ[4 * i0 + 1], r0z = rootQ[4 * i0 + 2], r0w = rootQ[4 * i0 + 3];
      const r1x = rootQ[4 * i1], r1y = rootQ[4 * i1 + 1], r1z = rootQ[4 * i1 + 2], r1w = rootQ[4 * i1 + 3];
      const r2x = rootQ[4 * i2], r2y = rootQ[4 * i2 + 1], r2z = rootQ[4 * i2 + 2], r2w = rootQ[4 * i2 + 3];
      const s1 = r0x * r1x + r0y * r1y + r0z * r1z + r0w * r1w < 0 ? -w1 : w1;
      const s2 = r0x * r2x + r0y * r2y + r0z * r2z + r0w * r2w < 0 ? -w2 : w2;
      qBlend.set(
        w0 * r0x + s1 * r1x + s2 * r2x,
        w0 * r0y + s1 * r1y + s2 * r2y,
        w0 * r0z + s1 * r1z + s2 * r2z,
        w0 * r0w + s1 * r1w + s2 * r2w
      ).normalize();

      worldMats[0].compose(vBlend, qBlend, vUnit);
      parts[0].matrix.copy(worldMats[0]);
      parts[0].matrixWorldNeedsUpdate = true;

      for (let j = 1; j < J; j++) {
        const b0 = (12 * i0 + (j - 1)) * 4;
        const b1 = (12 * i1 + (j - 1)) * 4;
        const b2 = (12 * i2 + (j - 1)) * 4;
        const q0x = relQ12[b0], q0y = relQ12[b0 + 1], q0z = relQ12[b0 + 2], q0w = relQ12[b0 + 3];
        const q1x = relQ12[b1], q1y = relQ12[b1 + 1], q1z = relQ12[b1 + 2], q1w = relQ12[b1 + 3];
        const q2x = relQ12[b2], q2y = relQ12[b2 + 1], q2z = relQ12[b2 + 2], q2w = relQ12[b2 + 3];
        const sj1 = q0x * q1x + q0y * q1y + q0z * q1z + q0w * q1w < 0 ? -w1 : w1;
        const sj2 = q0x * q2x + q0y * q2y + q0z * q2z + q0w * q2w < 0 ? -w2 : w2;
        qBlend.set(
          w0 * q0x + sj1 * q1x + sj2 * q2x,
          w0 * q0y + sj1 * q1y + sj2 * q2y,
          w0 * q0z + sj1 * q1z + sj2 * q2z,
          w0 * q0w + sj1 * q1w + sj2 * q2w
        ).normalize();

        mLoc.compose(relT[j], qBlend, vUnit);
        worldMats[j].multiplyMatrices(worldMats[PARENTS[j]], mLoc);
        parts[j].matrix.copy(worldMats[j]);
        parts[j].matrixWorldNeedsUpdate = true;
      }
      H.markDirty();
    }

    // =========================================================================
    // 4. Right Panel: Interactive 3D Tempered Posterior on the Torus
    // =========================================================================
    const torusContainer = $('torus');
    const T = createViewer(torusContainer, 31, false);

    const R_MAJ = 2.22;
    const R_MIN = 0.90;
    const NU = 192;
    const NV_T = 128;

    {
      const elev = (38 * Math.PI) / 180;
      const azim = (-56 * Math.PI) / 180;
      const distCam = 9.25;
      T.cam.position.set(
        distCam * Math.cos(elev) * Math.cos(azim),
        distCam * Math.cos(elev) * Math.sin(azim),
        distCam * Math.sin(elev)
      );
      T.ctl.target.set(0, 0, -0.03);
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

    // =========================================================================
    // 5. State, Readouts, Hover, Click & Projection Animation
    // =========================================================================
    let currentUx = uwArr[0];
    let currentUy = vwArr[0];
    let currentD = 0.0;
    let currentWeights = [1, 0, 0];
    let isPinned = false;
    let projAnimId = null;

    function updateCurrentPoseReadout() {
      const dDeg = Math.round(deg(currentD));
      $('cap').textContent = dDeg <= 1 ? 'Valid grasp · 0°' : 'Distance: ' + dDeg + '°';
      $('weights-readout').textContent =
        '3-NN weights: ' + currentWeights.map(w => w.toFixed(2)).join(', ');
      $('pin-state').textContent = isPinned ? 'Pinned · click to unpin' : 'Click map to pin';
      $('view-badge').textContent =
        dDeg <= 1 ? 'Plausible grasp (0°)' : 'Off-manifold · ' + dDeg + '°';
    }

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
      $('beta-val').textContent = 'β = ' + betaFmt;
      $('torus-regime').textContent =
        beta <= 2.2 ? 'Exploration' : beta < 12 ? 'Tempered' : 'Concentrated';
      $('measure-stat').textContent =
        '2nd mode ' + modeRatio + '% · support ' + essPct + '%';

      document.querySelectorAll('#pose-map .pm-chip[data-beta]').forEach(btn => {
        const targetB = parseFloat(btn.dataset.beta);
        btn.setAttribute('aria-pressed', Math.abs(targetB - beta) < 0.25 ? 'true' : 'false');
      });

      if (mapMode === 'posterior') {
        redrawFieldCanvas();
      }
      updateCurrentPoseReadout();
      updateTorusProjectedLabels();
      T.markDirty();
    }

    function computeProjectionCurveSvg(ux, uy) {
      const pts = [[toSvgX(ux), toSvgY(uy)]];
      let cx = ux, cy = uy;
      const stepSize = 0.032;
      for (let s = 0; s < 55; s++) {
        const fg0 = sampleFieldAndGrad(cx, cy);
        const f0 = fg0[0], gx0 = fg0[1], gy0 = fg0[2];
        if (f0 < 0.018) break;
        const gNorm0 = Math.hypot(gx0, gy0);
        if (gNorm0 < 1e-5) break;
        const dx0 = -gx0 / gNorm0;
        const dy0 = -gy0 / gNorm0;
        const h = Math.min(stepSize, f0 * 0.65);
        const mx = cx + 0.5 * h * dx0;
        const my = cy + 0.5 * h * dy0;
        const fg1 = sampleFieldAndGrad(mx, my);
        const gNorm1 = Math.hypot(fg1[1], fg1[2]) || 1;
        cx = clamp(cx - h * (fg1[1] / gNorm1), xmin, xmax);
        cy = clamp(cy - h * (fg1[2] / gNorm1), ymin, ymax);
        pts.push([toSvgX(cx), toSvgY(cy)]);
      }
      if (pts.length < 2) return '';
      return pts.map((p, k) => (k === 0 ? 'M' : 'L') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
    }

    function evaluateAtMapPoint(ux, uy, showOverlay) {
      currentUx = clamp(ux, xmin, xmax);
      currentUy = clamp(uy, ymin, ymax);

      currentD = sampleFieldAndGrad(currentUx, currentUy)[0];
      const nn = find3NNWeights(currentUx, currentUy);
      const idx = nn.idx;
      const w = nn.w;
      currentWeights = w;

      applyInterpolatedHand(idx, w);
      updateCurrentPoseReadout();

      const sx = toSvgX(currentUx);
      const sy = toSvgY(currentUy);
      cursorDot.setAttribute('cx', sx.toFixed(1));
      cursorDot.setAttribute('cy', sy.toFixed(1));
      cursorDot.style.display = showOverlay ? '' : 'none';

      if (isPinned) {
        pinOuter.setAttribute('cx', sx.toFixed(1));
        pinOuter.setAttribute('cy', sy.toFixed(1));
        pinOuter.style.display = '';
      } else {
        pinOuter.style.display = 'none';
      }

      if (showOverlay) {
        const triPts = idx.map(k => [toSvgX(uwArr[k]), toSvgY(vwArr[k])]);
        simplexTri.setAttribute('points', triPts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
        simplexTri.style.display = '';
        for (let m = 0; m < 3; m++) {
          tetherLines[m].setAttribute('x1', sx.toFixed(1));
          tetherLines[m].setAttribute('y1', sy.toFixed(1));
          tetherLines[m].setAttribute('x2', triPts[m][0].toFixed(1));
          tetherLines[m].setAttribute('y2', triPts[m][1].toFixed(1));
          tetherLines[m].setAttribute('stroke-opacity', (0.25 + 0.7 * w[m]).toFixed(2));
          tetherLines[m].style.display = '';

          nnDots[m].setAttribute('cx', triPts[m][0].toFixed(1));
          nnDots[m].setAttribute('cy', triPts[m][1].toFixed(1));
          nnDots[m].setAttribute('r', (3.5 + 3.5 * w[m]).toFixed(1));
          nnDots[m].style.display = '';
        }

        if (currentD > 0.025) {
          hoverIsoPath.setAttribute('d', marchingSquaresSvgPath(coarseGrid, CW, CH, currentD, SVG_W, SVG_H));
          hoverIsoPath.style.display = '';
        } else {
          hoverIsoPath.style.display = 'none';
        }

        const curveD = computeProjectionCurveSvg(currentUx, currentUy);
        if (curveD) {
          projPathShadow.setAttribute('d', curveD);
          projPath.setAttribute('d', curveD);
          projPathShadow.style.display = '';
          projPath.style.display = '';
        } else {
          projPathShadow.style.display = 'none';
          projPath.style.display = 'none';
        }
      }
    }

    function svgEventToMapCoords(ev) {
      const rect = svg.getBoundingClientRect();
      const sx = ((ev.clientX - rect.left) / (rect.width || 1)) * SVG_W;
      const sy = ((ev.clientY - rect.top) / (rect.height || 1)) * SVG_H;
      return [fromSvgX(sx), fromSvgY(sy)];
    }

    const tip = $('tip');
    svg.addEventListener('pointermove', ev => {
      if (projAnimId) return;
      const uv = svgEventToMapCoords(ev);
      const fVal = sampleFieldAndGrad(uv[0], uv[1])[0];
      const r = $('map').getBoundingClientRect();
      tip.textContent = Math.round(deg(fVal)) + '°';
      tip.style.display = '';
      tip.style.left = Math.max(4, Math.min(r.width - tip.offsetWidth - 6, ev.clientX - r.left + 14)) + 'px';
      tip.style.top = Math.max(4, Math.min(r.height - 28, ev.clientY - r.top + 14)) + 'px';

      if (!isPinned) {
        evaluateAtMapPoint(uv[0], uv[1], true);
      }
    });

    svg.addEventListener('pointerleave', () => {
      tip.style.display = 'none';
      if (!isPinned && !projAnimId) {
        hoverIsoPath.style.display = 'none';
      }
    });

    svg.addEventListener('click', ev => {
      if (projAnimId) {
        cancelAnimationFrame(projAnimId);
        projAnimId = null;
      }
      const uv = svgEventToMapCoords(ev);
      if (isPinned) {
        const prevSx = toSvgX(currentUx), prevSy = toSvgY(currentUy);
        const clickSx = toSvgX(uv[0]), clickSy = toSvgY(uv[1]);
        if (Math.hypot(clickSx - prevSx, clickSy - prevSy) < 28) {
          isPinned = false;
          evaluateAtMapPoint(uv[0], uv[1], true);
          return;
        }
      }
      isPinned = true;
      evaluateAtMapPoint(uv[0], uv[1], true);
    });

    $('project-btn').addEventListener('click', () => {
      if (projAnimId) {
        cancelAnimationFrame(projAnimId);
        projAnimId = null;
      }
      if (currentD < 0.06) {
        currentUx = xmin + 0.22 * (xmax - xmin);
        currentUy = ymin + 0.72 * (ymax - ymin);
      }
      isPinned = true;
      const stepAnim = () => {
        const fg = sampleFieldAndGrad(currentUx, currentUy);
        const f0 = fg[0], gx = fg[1], gy = fg[2];
        const gNorm = Math.hypot(gx, gy);
        if (f0 < 0.016 || gNorm < 1e-5) {
          let bestG = 0, bestD = Infinity;
          for (let g = 0; g < NV; g++) {
            const dd = Math.hypot(uwArr[g] - currentUx, vwArr[g] - currentUy);
            if (dd < bestD) { bestD = dd; bestG = g; }
          }
          evaluateAtMapPoint(uwArr[bestG], vwArr[bestG], true);
          projAnimId = null;
          return;
        }
        const step = Math.max(0.008, 0.085 * f0);
        evaluateAtMapPoint(
          clamp(currentUx - step * (gx / gNorm), xmin, xmax),
          clamp(currentUy - step * (gy / gNorm), ymin, ymax),
          true
        );
        projAnimId = requestAnimationFrame(stepAnim);
      };
      projAnimId = requestAnimationFrame(stepAnim);
    });

    document.querySelectorAll('#pose-map .pm-seg button[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mapMode = btn.dataset.mode;
        document.querySelectorAll('#pose-map .pm-seg button[data-mode]').forEach(b => {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        redrawFieldCanvas();
        updateLegendBar();
        styleContoursForMode();
      });
    });

    const betaSlider = $('beta-slider');
    function syncSlider() {
      betaSlider.style.setProperty('--attr-min', betaSlider.min || '0');
      betaSlider.style.setProperty('--attr-max', betaSlider.max || '100');
      betaSlider.style.setProperty('--control-value', betaSlider.value);
      const b = sliderToBeta(parseFloat(betaSlider.value));
      const bTxt = b < 10 ? b.toFixed(1) : Math.round(b).toString();
      betaSlider.setAttribute('aria-valuetext', 'Inverse temperature beta equals ' + bTxt);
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

    const startU = clamp(uwArr[0] - 0.32, xmin + 0.1, xmax - 0.1);
    const startV = clamp(vwArr[0] + 0.22, ymin + 0.1, ymax - 0.1);
    evaluateAtMapPoint(startU, startV, true);

    H.step(true);
    T.step(true);
    updateTorusProjectedLabels();

    (function renderLoop() {
      requestAnimationFrame(renderLoop);
      H.step(false);
      if (T.step(false)) updateTorusProjectedLabels();
    })();

    window.poseMapReady = true;
  } catch (e) {
    const el = document.getElementById('pm-err');
    if (el) el.textContent = String((e && e.stack) || e);
    console.error(e);
  }
})();
