import type {
  AnalysisMetric,
  BeamAnalysisResult,
  CurveMetadata,
  DoseDiffStats,
  FailingRegion,
  GammaParams,
  GammaResult,
  KeyMark,
} from '../types/gamma';

/**
 * Linear 1D interpolation with clamping/linear extrapolation at boundaries.
 */
export function linearInterp(x: number, xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n === 0) return NaN;
  if (n === 1) return ys[0];
  if (x <= xs[0]) {
    const dx = xs[1] - xs[0];
    return dx === 0 ? ys[0] : ys[0] + ((x - xs[0]) * (ys[1] - ys[0])) / dx;
  }
  if (x >= xs[n - 1]) {
    const dx = xs[n - 1] - xs[n - 2];
    return dx === 0 ? ys[n - 1] : ys[n - 1] + ((x - xs[n - 1]) * (ys[n - 1] - ys[n - 2])) / dx;
  }
  // Binary search
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid;
    else hi = mid;
  }
  const dx = xs[hi] - xs[lo];
  if (dx === 0) return ys[lo];
  return ys[lo] + ((x - xs[lo]) * (ys[hi] - ys[lo])) / dx;
}

/**
 * Monotone Piecewise Cubic Hermite Interpolating Polynomial (PCHIP) — matches scipy.interpolate.PchipInterpolator.
 */
export function buildPchip(xsRaw: number[], ysRaw: number[]): (x: number) => number {
  const paired = xsRaw
    .map((x, i) => ({ x, y: ysRaw[i] }))
    .sort((a, b) => a.x - b.x);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of paired) {
    if (xs.length === 0 || Math.abs(p.x - xs[xs.length - 1]) > 1e-9) {
      xs.push(p.x);
      ys.push(p.y);
    }
  }
  const n = xs.length;
  if (n < 2) return () => (n === 1 ? ys[0] : NaN);
  if (n === 2) return (x: number) => linearInterp(x, xs, ys);

  const h = new Array<number>(n - 1);
  const delta = new Array<number>(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    delta[i] = (ys[i + 1] - ys[i]) / h[i];
  }

  const d = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] > 0) {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      d[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }

  // Endpoint slopes
  const edgeSlope = (h0: number, h1: number, m0: number, m1: number) => {
    let val = ((2 * h0 + h1) * m0 - h0 * m1) / (h0 + h1);
    if (Math.sign(val) !== Math.sign(m0)) val = 0;
    else if (Math.sign(m0) !== Math.sign(m1) && Math.abs(val) > Math.abs(3 * m0)) val = 3 * m0;
    return val;
  };
  d[0] = edgeSlope(h[0], h[1], delta[0], delta[1]);
  d[n - 1] = edgeSlope(h[n - 2], h[n - 3], delta[n - 2], delta[n - 3]);

  return (x: number) => {
    if (x <= xs[0]) return ys[0] + d[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + d[n - 1] * (x - xs[n - 1]);
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x) lo = mid;
      else hi = mid;
    }
    const t = (x - xs[lo]) / h[lo];
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * ys[lo] + h10 * h[lo] * d[lo] + h01 * ys[hi] + h11 * h[lo] * d[hi];
  };
}

/**
 * Compute 1-D Gamma Index between Reference and Evaluation curves.
 */
export function computeGamma1D(
  refPos: number[],
  refDose: number[],
  evalPos: number[],
  evalDose: number[],
  params: GammaParams
): GammaResult {
  const nRef = refPos.length;
  const evalInterpFn = buildPchip(evalPos, evalDose);

  // Build interpolated evaluation grid
  let evalPosInterp: number[];
  let evalDoseInterp: number[];
  if (params.interpFactor > 1 && evalPos.length > 3) {
    const eMin = Math.min(...evalPos);
    const eMax = Math.max(...evalPos);
    const nInterp = evalPos.length * params.interpFactor;
    evalPosInterp = new Array<number>(nInterp);
    evalDoseInterp = new Array<number>(nInterp);
    const step = (eMax - eMin) / (nInterp - 1);
    for (let j = 0; j < nInterp; j++) {
      const x = eMin + j * step;
      evalPosInterp[j] = x;
      evalDoseInterp[j] = evalInterpFn(x);
    }
  } else {
    evalPosInterp = [...evalPos];
    evalDoseInterp = [...evalDose];
  }

  const globalMax = Math.max(...refDose);
  const lowDoseCutoff = (params.threshold / 100.0) * globalMax;
  const gammaValues: (number | null)[] = new Array(nRef).fill(null);
  const doseDiff: number[] = new Array(nRef);

  const deltaDGlobal = (params.doseTolerance / 100.0) * globalMax;
  const deltaDta = params.dtaTolerance;

  for (let i = 0; i < nRef; i++) {
    const rr = refPos[i];
    const dr = refDose[i];
    doseDiff[i] = evalInterpFn(rr) - dr;

    if (dr < lowDoseCutoff) continue;
    if (params.posRange && (rr < params.posRange[0] || rr > params.posRange[1])) continue;

    const deltaD = params.useGlobal ? deltaDGlobal : (params.doseTolerance / 100.0) * dr;
    if (deltaD <= 0) continue;

    let minSq = Infinity;
    for (let j = 0; j < evalPosInterp.length; j++) {
      const ds = (evalPosInterp[j] - rr) / deltaDta;
      const dd = (evalDoseInterp[j] - dr) / deltaD;
      const g2 = ds * ds + dd * dd;
      if (g2 < minSq) minSq = g2;
    }
    gammaValues[i] = Math.sqrt(minSq);
  }

  // Stats & Failing regions
  const validGammas: number[] = [];
  let maxVal = -Infinity;
  let maxPosMm = refPos[0] ?? 0;
  let nPass = 0;

  for (let i = 0; i < nRef; i++) {
    const g = gammaValues[i];
    if (g !== null && !Number.isNaN(g)) {
      validGammas.push(g);
      if (g <= 1.0) nPass++;
      if (g > maxVal) {
        maxVal = g;
        maxPosMm = refPos[i];
      }
    }
  }

  const failingRegions: FailingRegion[] = [];
  let i = 0;
  while (i < nRef) {
    const g = gammaValues[i];
    if (g !== null && g > 1.0) {
      let j = i;
      let regMax = g;
      while (j + 1 < nRef && gammaValues[j + 1] !== null && (gammaValues[j + 1] as number) > 1.0) {
        j++;
        regMax = Math.max(regMax, gammaValues[j] as number);
      }
      failingRegions.push({
        fromMm: refPos[i],
        toMm: refPos[j],
        maxGamma: regMax,
        count: j - i + 1,
      });
      i = j + 1;
    } else {
      i++;
    }
  }

  const nTotal = validGammas.length;
  const passRate = nTotal > 0 ? (nPass / nTotal) * 100.0 : 0;
  const mean = nTotal > 0 ? validGammas.reduce((a, b) => a + b, 0) / nTotal : 0;
  const min = nTotal > 0 ? Math.min(...validGammas) : 0;
  const max = nTotal > 0 ? maxVal : 0;
  const variance =
    nTotal > 0
      ? validGammas.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / nTotal
      : 0;

  return {
    gammaValues,
    passRate,
    stats: {
      mean,
      max,
      min,
      std: Math.sqrt(variance),
      nTotal,
      nPass,
      nFail: nTotal - nPass,
      maxPosMm,
    },
    failingRegions,
    refPos: [...refPos],
    refDose: [...refDose],
    evalPos: [...evalPos],
    evalDose: [...evalDose],
    doseDiff,
  };
}

export interface MultiCriteriaRow {
  label: string;
  dd: number;
  dta: number;
  globalPassRate: number;
  localPassRate: number;
}

export function computeMultiCriteria(
  refPos: number[],
  refDose: number[],
  evalPos: number[],
  evalDose: number[],
  threshold: number,
  interpFactor: number,
  posRange: [number, number] | null
): MultiCriteriaRow[] {
  const pairs: [number, number][] = [
    [1, 1],
    [2, 1],
    [2, 2],
    [3, 1],
    [3, 2],
    [3, 3],
    [5, 2],
    [5, 3],
    [5, 5],
  ];
  return pairs.map(([dd, dta]) => {
    const gRes = computeGamma1D(refPos, refDose, evalPos, evalDose, {
      doseTolerance: dd,
      dtaTolerance: dta,
      threshold,
      useGlobal: true,
      interpFactor,
      posRange,
    });
    const lRes = computeGamma1D(refPos, refDose, evalPos, evalDose, {
      doseTolerance: dd,
      dtaTolerance: dta,
      threshold,
      useGlobal: false,
      interpFactor,
      posRange,
    });
    return {
      label: `${dd}% / ${dta} mm`,
      dd,
      dta,
      globalPassRate: gRes.passRate,
      localPassRate: lRes.passRate,
    };
  });
}

/**
 * Find optimal spatial shift (mm) for Evaluation to minimize MSE against Reference.
 */
export function autoAlignShift(
  refPos: number[],
  refDose: number[],
  evalPos: number[],
  evalDose: number[]
): number {
  const lo = Math.max(Math.min(...refPos), Math.min(...evalPos));
  const hi = Math.min(Math.max(...refPos), Math.max(...evalPos));
  let indices = refPos
    .map((p, idx) => (p >= lo + 5 && p <= hi - 5 ? idx : -1))
    .filter((idx) => idx >= 0);
  if (indices.length < 3) {
    indices = refPos
      .map((p, idx) => (p >= lo && p <= hi ? idx : -1))
      .filter((idx) => idx >= 0);
  }
  if (indices.length === 0) return 0;

  // Ensure sorted eval
  const ePaired = evalPos.map((x, i) => ({ x, y: evalDose[i] })).sort((a, b) => a.x - b.x);
  const ex = ePaired.map((p) => p.x);
  const ey = ePaired.map((p) => p.y);

  let bestShift = 0;
  let bestErr = Infinity;
  for (let s = -10.0; s <= 10.0001; s += 0.05) {
    let err = 0;
    for (const idx of indices) {
      const v = linearInterp(refPos[idx] - s, ex, ey);
      const diff = v - refDose[idx];
      err += diff * diff;
    }
    if (err < bestErr) {
      bestErr = err;
      bestShift = s;
    }
  }
  return Math.round(bestShift * 100) / 100;
}

// ---------------- Beam Analysis (PDD & Profile) ----------------
function fineGrid(pos: number[], dose: number[], step = 0.05) {
  const fn = buildPchip(pos, dose);
  const xMin = Math.min(...pos);
  const xMax = Math.max(...pos);
  const xf: number[] = [];
  const yf: number[] = [];
  for (let x = xMin; x <= xMax + step * 0.5; x += step) {
    xf.push(x);
    yf.push(fn(x));
  }
  return { xf, yf };
}

function findCrossing(x: number[], y: number[], level: number, i0: number, step: number): number {
  let i = i0;
  const n = x.length;
  while (i + step >= 0 && i + step < n) {
    const a = y[i];
    const b = y[i + step];
    if ((a - level) * (b - level) <= 0 && a !== b) {
      return x[i] + ((level - a) * (x[i + step] - x[i])) / (b - a);
    }
    i += step;
  }
  return NaN;
}

function trapz(y: number[], x: number[]): number {
  let sum = 0;
  for (let i = 1; i < x.length; i++) {
    sum += 0.5 * (y[i] + y[i - 1]) * (x[i] - x[i - 1]);
  }
  return sum;
}

export function detectDataKind(meta: CurveMetadata | undefined, pos: number[]): 'PDD' | 'Profile' {
  const t = meta?.type ?? '';
  if (t.includes('PDD')) return 'PDD';
  if (t.includes('Profile') || t.includes('Crossline') || t.includes('Inline')) return 'Profile';
  return Math.min(...pos) >= -1e-6 ? 'PDD' : 'Profile';
}

export function analyzePDD(pos: number[], dose: number[]): BeamAnalysisResult {
  const { xf, yf } = fineGrid(pos, dose, 0.05);
  let im = 0;
  let ymax = -Infinity;
  for (let i = 0; i < yf.length; i++) {
    if (yf[i] > ymax) {
      ymax = yf[i];
      im = i;
    }
  }

  // Quadratic fit around peak (>=97% ymax) for noise-robust dmax
  let lo = im;
  let hi = im;
  while (lo - 1 >= 0 && yf[lo - 1] >= 0.97 * ymax) lo--;
  while (hi + 1 < yf.length && yf[hi + 1] >= 0.97 * ymax) hi++;

  let dmax = xf[im];
  if (hi - lo >= 6) {
    // Fit y = a x^2 + b x + c via normal equations
    const xs = xf.slice(lo, hi + 1);
    const ys = yf.slice(lo, hi + 1);
    const xMean = xs.reduce((a, b) => a + b, 0) / xs.length;
    let s20 = 0, s30 = 0, s40 = 0, s01 = 0, s11 = 0, s21 = 0;
    for (let i = 0; i < xs.length; i++) {
      const dx = xs[i] - xMean;
      const dx2 = dx * dx;
      s20 += dx2;
      s30 += dx2 * dx;
      s40 += dx2 * dx2;
      s01 += ys[i];
      s11 += dx * ys[i];
      s21 += dx2 * ys[i];
    }
    const n = xs.length;
    const det = n * (s20 * s40 - s30 * s30) - s20 * (s20 * s20 - 0); // simplified if centered? use full 3x3
    const A = [
      [n, 0, s20],
      [0, s20, s30],
      [s20, s30, s40],
    ];
    const B = [s01, s11, s21];
    // Gaussian elimination 3x3
    const M = A.map((r, rIdx) => [...r, B[rIdx]]);
    for (let col = 0; col < 3; col++) {
      let piv = col;
      for (let row = col + 1; row < 3; row++) {
        if (Math.abs(M[row][col]) > Math.abs(M[piv][col])) piv = row;
      }
      [M[col], M[piv]] = [M[piv], M[col]];
      if (Math.abs(M[col][col]) > 1e-12) {
        for (let row = col + 1; row < 3; row++) {
          const f = M[row][col] / M[col][col];
          for (let k = col; k < 4; k++) M[row][k] -= f * M[col][k];
        }
      }
    }
    const a2 = Math.abs(M[2][2]) > 1e-12 ? M[2][3] / M[2][2] : 0;
    const a1 = Math.abs(M[1][1]) > 1e-12 ? (M[1][3] - M[1][2] * a2) / M[1][1] : 0;
    if (a2 < 0) {
      const xPeak = xMean - a1 / (2 * a2);
      if (xPeak >= xf[lo] && xPeak <= xf[hi]) dmax = xPeak;
    }
    void det;
  }

  const r = yf.map((v) => (v / ymax) * 100.0);
  const metrics: AnalysisMetric[] = [
    { label: 'dmax', value: dmax, unit: 'mm' },
    { label: `Dose @ ${xf[0].toFixed(1)} mm (surface)`, value: r[0], unit: '%' },
  ];
  const marks: KeyMark[] = [{ x: dmax, label: 'dmax' }];

  for (const d of [50, 100, 150, 200, 250]) {
    if (d >= xf[0] && d <= xf[xf.length - 1]) {
      metrics.push({ label: `D${d / 10} cm`, value: linearInterp(d, xf, r), unit: '%' });
    }
  }
  for (const lev of [90, 80, 50]) {
    const rx = findCrossing(xf, r, lev, im, +1);
    metrics.push({ label: `R${lev}`, value: rx, unit: 'mm' });
    if ((lev === 80 || lev === 50) && !Number.isNaN(rx)) {
      marks.push({ x: rx, label: `R${lev}` });
    }
  }

  const d10 = 100 >= xf[0] && 100 <= xf[xf.length - 1] ? linearInterp(100, xf, r) : NaN;
  const d20 = 200 >= xf[0] && 200 <= xf[xf.length - 1] ? linearInterp(200, xf, r) : NaN;
  metrics.push({
    label: 'D20 / D10 ratio',
    value: d10 && !Number.isNaN(d10) && !Number.isNaN(d20) ? d20 / d10 : NaN,
    unit: '',
  });

  return { kind: 'PDD', metrics, marks };
}

export function analyzeProfile(pos: number[], dose: number[]): BeamAnalysisResult {
  const { xf, yf } = fineGrid(pos, dose, 0.05);
  let im = 0;
  let ym = -Infinity;
  for (let i = 0; i < yf.length; i++) {
    if (yf[i] > ym) {
      ym = yf[i];
      im = i;
    }
  }

  const xl0 = findCrossing(xf, yf, 0.5 * ym, im, -1);
  const xr0 = findCrossing(xf, yf, 0.5 * ym, im, +1);
  if (Number.isNaN(xl0) || Number.isNaN(xr0)) {
    throw new Error('Cannot find the 50% field edges for this profile.');
  }

  const c0 = 0.5 * (xl0 + xr0);
  let ic = 0;
  let minDiff = Infinity;
  for (let i = 0; i < xf.length; i++) {
    const diff = Math.abs(xf[i] - c0);
    if (diff < minDiff) {
      minDiff = diff;
      ic = i;
    }
  }

  const cax = yf[ic];
  const r = yf.map((v) => (v / cax) * 100.0);
  const xl = findCrossing(xf, r, 50.0, ic, -1);
  const xr = findCrossing(xf, r, 50.0, ic, +1);
  const fw = xr - xl;
  const c = 0.5 * (xl + xr);

  const l80 = findCrossing(xf, r, 80.0, ic, -1);
  const l20 = findCrossing(xf, r, 20.0, ic, -1);
  const r80 = findCrossing(xf, r, 80.0, ic, +1);
  const r20 = findCrossing(xf, r, 20.0, ic, +1);

  let mx = -Infinity;
  let mn = Infinity;
  for (let i = 0; i < xf.length; i++) {
    if (xf[i] >= c - 0.4 * fw && xf[i] <= c + 0.4 * fw) {
      if (r[i] > mx) mx = r[i];
      if (r[i] < mn) mn = r[i];
    }
  }

  const dArr: number[] = [];
  const leftArr: number[] = [];
  const rightArr: number[] = [];
  let symPt = 0;
  for (let d = 0; d < 0.4 * fw; d += 0.1) {
    const a = linearInterp(c + d, xf, r);
    const b = linearInterp(c - d, xf, r);
    dArr.push(d);
    rightArr.push(a);
    leftArr.push(b);
    if (a > 0 && b > 0) {
      symPt = Math.max(symPt, Math.max(a / b, b / a) * 100.0);
    }
  }

  const al = trapz(leftArr, dArr);
  const ar = trapz(rightArr, dArr);
  const symArea = al + ar > 0 ? (Math.abs(al - ar) / (al + ar)) * 100.0 : NaN;

  const metrics: AnalysisMetric[] = [
    { label: 'Field size (FWHM)', value: fw, unit: 'mm' },
    { label: 'Field centre offset', value: c, unit: 'mm' },
    { label: 'Left edge (50%)', value: xl, unit: 'mm' },
    { label: 'Right edge (50%)', value: xr, unit: 'mm' },
    { label: 'Penumbra left (80–20%)', value: Math.abs(l20 - l80), unit: 'mm' },
    { label: 'Penumbra right (80–20%)', value: Math.abs(r20 - r80), unit: 'mm' },
    { label: 'Flatness (Max−Min)/(Max+Min)', value: ((mx - mn) / (mx + mn)) * 100.0, unit: '%' },
    { label: 'Flatness Max/Min', value: (mx / mn) * 100.0, unit: '%' },
    { label: 'Max / CAX in 80% field', value: mx, unit: '%' },
    { label: 'Symmetry – point (max ratio)', value: symPt, unit: '%' },
    { label: 'Symmetry – area', value: symArea, unit: '%' },
  ];

  const marks: KeyMark[] = [
    { x: xl, label: 'L50' },
    { x: xr, label: 'R50' },
    { x: c, label: 'Centre' },
  ];

  return { kind: 'Profile', metrics, marks };
}

export function computeDoseDiffStats(
  rp: number[],
  rd: number[],
  ep: number[],
  ed: number[]
): DoseDiffStats | null {
  const lo = Math.max(Math.min(...rp), Math.min(...ep));
  const hi = Math.min(Math.max(...rp), Math.max(...ep));
  const fn = buildPchip(ep, ed);
  const rMax = Math.max(...rd);
  if (rMax <= 0) return null;

  const pcts: number[] = [];
  const positions: number[] = [];
  for (let i = 0; i < rp.length; i++) {
    if (rp[i] >= lo && rp[i] <= hi) {
      pcts.push(((fn(rp[i]) - rd[i]) / rMax) * 100.0);
      positions.push(rp[i]);
    }
  }
  if (pcts.length < 2) return null;

  let sum = 0, sumAbs = 0, sumSq = 0, maxAbs = -1, maxPos = positions[0];
  for (let i = 0; i < pcts.length; i++) {
    const v = pcts[i];
    const av = Math.abs(v);
    sum += v;
    sumAbs += av;
    sumSq += v * v;
    if (av > maxAbs) {
      maxAbs = av;
      maxPos = positions[i];
    }
  }
  return {
    meanPct: sum / pcts.length,
    meanAbsPct: sumAbs / pcts.length,
    maxAbsPct: maxAbs,
    maxAbsPosMm: maxPos,
    rmsPct: Math.sqrt(sumSq / pcts.length),
  };
}
