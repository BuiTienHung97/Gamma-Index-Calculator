import * as XLSX from 'xlsx';
import dicomParser from 'dicom-parser';
import type {
  AglEntry,
  CurveData,
  DataKind,
  IbaMeasurement,
  MonacoBeam,
} from '../types/gamma';

// ============================================================
// 1. Plain Text (.txt / .csv)
// ============================================================
export function parseTxtFile(content: string, filename: string): CurveData {
  const meta: Record<string, string> = {};
  const pos: number[] = [];
  const dose: number[] = [];

  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      const text = line.replace(/^#+/, '').trim();
      const idx = text.indexOf(':');
      if (idx > 0) {
        meta[text.slice(0, idx).trim()] = text.slice(idx + 1).trim();
      }
      continue;
    }
    const parts = line.split(/[\s,;]+/);
    if (parts.length >= 2) {
      const x = Number(parts[0]);
      const y = Number(parts[1]);
      if (!Number.isNaN(x) && !Number.isNaN(y)) {
        pos.push(x);
        dose.push(y);
      }
    }
  }
  if (pos.length < 2) {
    throw new Error(`No valid numeric data points found in "${filename}".`);
  }

  return {
    pos,
    dose,
    meta: {
      source: 'TXT',
      file: filename,
      type: meta['Type'] || meta['Data Type'] || (Math.min(...pos) >= 0 ? 'PDD' : 'Profile'),
      energy: meta['Energy'],
      fieldSize: meta['Field Size'] || meta['Field'],
      ssd: meta['SSD'],
    },
  };
}

// ============================================================
// 2. IBA Exported ASCII (.asc)
// ============================================================
export function parseIbaAsc(content: string): IbaMeasurement[] {
  interface RawMeas {
    index: number;
    hdr: Record<string, string[]>;
    pts: [number, number, number, number][];
  }
  const measList: RawMeas[] = [];
  let cur: RawMeas | null = null;

  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('# Measurement number')) {
      cur = { index: measList.length + 1, hdr: {}, pts: [] };
      measList.push(cur);
    } else if (!cur) {
      continue;
    } else if (line.startsWith('%')) {
      const clean = line.slice(1).split('#')[0].trim();
      const parts = clean.split(/\s+/);
      if (parts.length > 0 && parts[0]) {
        cur.hdr[parts[0]] = parts.slice(1);
      }
    } else if (line.startsWith('=')) {
      const parts = line.slice(1).trim().split(/\s+/);
      if (parts.length >= 4) {
        const nums = parts.slice(0, 4).map(Number);
        if (nums.every((n) => !Number.isNaN(n))) {
          cur.pts.push([nums[0], nums[1], nums[2], nums[3]]);
        }
      }
    }
  }

  const out: IbaMeasurement[] = [];
  for (const m of measList) {
    if (m.pts.length < 2) continue;
    const scn = (m.hdr['SCN'] || ['?'])[0];
    let axis = 2;
    let type: DataKind = 'PDD';
    if (scn !== 'DPT') {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of m.pts) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
      }
      axis = maxX - minX >= maxY - minY ? 0 : 1;
      type = axis === 0 ? 'Crossline' : 'Inline';
    }
    const sorted = [...m.pts].sort((a, b) => a[axis] - b[axis]);
    out.push({
      index: m.index,
      type,
      depthMm: type === 'PDD' ? null : m.pts[0][2],
      energy: (m.hdr['BMT'] || []).join(' '),
      fieldSize: (m.hdr['FSZ'] || []).join('x'),
      ssd: (m.hdr['SSD'] || []).join(' '),
      wedge: (m.hdr['WEG'] || []).join(' '),
      pos: sorted.map((p) => p[axis]),
      dose: sorted.map((p) => p[3]),
    });
  }

  if (out.length === 0) {
    throw new Error('No measurement blocks found in IBA .asc file.');
  }
  return out;
}

// ============================================================
// 3. Excel (.xlsx / .xls) — Generic + AGL Data Book Auto-Parser
// ============================================================
export interface GenericExcelSheet {
  name: string;
  headers: string[];
  rows: (string | number | null)[][];
}

export interface ExcelParseResult {
  isAglBook: boolean;
  aglEntries: AglEntry[];
  sheets: GenericExcelSheet[];
}

export function parseExcelWorkbook(buffer: ArrayBuffer): ExcelParseResult {
  const wb = XLSX.read(buffer, { type: 'array' });
  const aglEntries: AglEntry[] = [];
  const sheets: GenericExcelSheet[] = [];

  for (const title of wb.SheetNames) {
    const ws = wb.Sheets[title];
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(ws, {
      header: 1,
      defval: null,
    });
    const t = title.trim();

    // Generic sheet info
    let firstHeaderRow = 0;
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      const r = rows[i];
      if (r && r.filter((c) => c !== null && String(c).trim() !== '').length >= 2) {
        firstHeaderRow = i;
        break;
      }
    }
    const genHeaders = (rows[firstHeaderRow] || []).map((c, idx) =>
      c !== null && String(c).trim() !== '' ? String(c).trim() : `Col ${idx + 1}`
    );
    sheets.push({
      name: title,
      headers: genHeaders,
      rows: rows.slice(firstHeaderRow + 1),
    });

    // Try AGL Data Book parsing
    if (
      t.includes('Output Factors') ||
      t.includes('Applicator') ||
      t.includes('characterization') ||
      t.startsWith('Table')
    ) {
      continue;
    }

    if (t.includes('PDD')) {
      const isElectron = t.includes('MeV');
      const modality: 'Photon' | 'Electron' = isElectron ? 'Electron' : 'Photon';
      const wedge = t.includes('Wedge') ? 'Wedge 60°' : 'Open';
      const mEn = t.match(/^(\d+\s*MV(?:\s*FFF)?|\d+\s*MeV)/i);
      let energy = mEn ? mEn[1].replace(/\s+/g, ' ') : t;
      if (energy.endsWith('MeV') && !energy.includes(' ')) {
        energy = energy.replace('MeV', ' MeV');
      }
      const ssdCm = isElectron ? 100 : 90;

      let hIdx = -1;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (r && r[0] !== null && String(r[0]).trim().toLowerCase().startsWith('depth')) {
          hIdx = i;
          break;
        }
      }
      if (hIdx < 0) continue;
      const headers = rows[hIdx];
      for (let c = 1; c < headers.length; c++) {
        const colName = headers[c];
        if (!colName || !/\d/.test(String(colName))) continue;
        const pos: number[] = [];
        const dose: number[] = [];
        for (let r = hIdx + 1; r < rows.length; r++) {
          const row = rows[r];
          if (!row || row[0] === null || row[c] === null) continue;
          const dCm = Number(row[0]);
          const val = Number(row[c]);
          if (!Number.isNaN(dCm) && !Number.isNaN(val)) {
            pos.push(Math.round(dCm * 10 * 1000) / 1000);
            dose.push(val);
          }
        }
        if (pos.length >= 2) {
          const label = String(colName).trim();
          aglEntries.push({
            id: `${energy}|${wedge}|PDD|${label}`.replace(/\s+/g, '_'),
            energy,
            modality,
            wedge,
            dataType: 'PDD',
            label,
            ssdCm,
            pos,
            dose,
            unit: '%',
            custom: true,
          });
        }
      }
    } else if (t.includes('OAR')) {
      const wedge = t.includes('Wedge') ? 'Wedge 60°' : 'Open';
      const mEn = t.match(/^(\d+\s*MV(?:\s*FFF)?)/i);
      const energy = mEn ? mEn[1].replace(/\s+/g, ' ') : t;

      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        const row = rows[rIdx] || [];
        for (let cIdx = 0; cIdx < row.length; cIdx++) {
          const cell = row[cIdx];
          if (cell !== null && String(cell).toLowerCase().includes('off-axis')) {
            let orient: 'Inline' | 'Crossline' | 'Profile' = 'Profile';
            for (const back of [1, 2]) {
              if (rIdx - back >= 0) {
                const prev = rows[rIdx - back] || [];
                for (let cc = Math.max(0, cIdx - 1); cc < Math.min(prev.length, cIdx + 4); cc++) {
                  const txt = String(prev[cc] || '').toUpperCase();
                  if (txt.includes('INLINE')) orient = 'Inline';
                  else if (txt.includes('CROSSLINE')) orient = 'Crossline';
                }
              }
            }
            const depthCols: { col: number; depthCm: number }[] = [];
            for (let cc = cIdx + 1; cc < row.length; cc++) {
              if (row[cc] === null) break;
              const dCm = Number(row[cc]);
              if (Number.isNaN(dCm)) break;
              depthCols.push({ col: cc, depthCm: dCm });
            }
            for (const { col, depthCm } of depthCols) {
              const pos: number[] = [];
              const dose: number[] = [];
              for (let rr = rIdx + 1; rr < rows.length; rr++) {
                const rVals = rows[rr];
                if (!rVals || rVals[cIdx] === null || rVals[col] === null) break;
                const oaCm = Number(rVals[cIdx]);
                const v = Number(rVals[col]);
                if (Number.isNaN(oaCm) || Number.isNaN(v)) break;
                pos.push(Math.round(oaCm * 10 * 1000) / 1000);
                dose.push(Math.round(v * 100 * 10000) / 10000);
              }
              if (pos.length >= 2) {
                const label = `Depth ${depthCm} cm`;
                aglEntries.push({
                  id: `${energy}|${wedge}|${orient}|${label}`.replace(/\s+/g, '_'),
                  energy,
                  modality: 'Photon',
                  wedge,
                  dataType: orient,
                  label,
                  ssdCm: 90,
                  pos,
                  dose,
                  unit: '%',
                  depthCm,
                  fieldSize: '40 x 40 cm (OAR)',
                  custom: true,
                });
              }
            }
          }
        }
      }
    }
  }

  return {
    isAglBook: aglEntries.length >= 10,
    aglEntries,
    sheets,
  };
}

export function extractGenericExcelColumn(
  sheet: GenericExcelSheet,
  depthColIdx: number,
  doseColIdx: number,
  filename: string
): CurveData {
  const pos: number[] = [];
  const dose: number[] = [];
  for (const r of sheet.rows) {
    if (!r) continue;
    const x = Number(r[depthColIdx]);
    const y = Number(r[doseColIdx]);
    if (!Number.isNaN(x) && !Number.isNaN(y) && r[depthColIdx] !== null && r[doseColIdx] !== null) {
      pos.push(x);
      dose.push(y);
    }
  }
  if (pos.length < 2) {
    throw new Error(`No valid numeric pairs found in sheet "${sheet.name}".`);
  }
  // Heuristic: if max pos < 30 assume cm -> mm
  const maxP = Math.max(...pos);
  const posMm = maxP < 30 ? pos.map((v) => v * 10) : pos;

  return {
    pos: posMm,
    dose,
    meta: {
      source: 'Excel',
      file: filename,
      type: `${sheet.name} (${sheet.headers[doseColIdx]})`,
    },
  };
}

// ============================================================
// 4. Monaco DICOM (RTPLAN + RTDOSE)
// ============================================================
function parseDicomSafe(buffer: ArrayBuffer): dicomParser.DataSet {
  const byteArray = new Uint8Array(buffer);
  try {
    return dicomParser.parseDicom(byteArray);
  } catch {
    // Handle raw DICOM without 128-byte preamble + DICM (Monaco uses Implicit VR Little Endian)
    try {
      return dicomParser.parseDicom(byteArray, { TransferSyntaxUID: '1.2.840.10008.1.2' });
    } catch {
      return dicomParser.parseDicom(byteArray, { TransferSyntaxUID: '1.2.840.10008.1.2.1' });
    }
  }
}

function getFloatList(ds: dicomParser.DataSet, tag: string): number[] {
  const s = ds.string(tag);
  if (!s) return [];
  return s.split('\\').map(Number).filter((n) => !Number.isNaN(n));
}

export function getDicomModality(buffer: ArrayBuffer): string {
  const ds = parseDicomSafe(buffer);
  return (ds.string('x00080060') || '').trim();
}

export function getReferencedBeamNumber(buffer: ArrayBuffer): number | null {
  const ds = parseDicomSafe(buffer);
  const refPlanSeq = ds.elements['x300c0002'];
  if (!refPlanSeq?.items?.length) return null;
  const fgSeq = refPlanSeq.items[0].dataSet?.elements['x300c0020'];
  if (!fgSeq?.items?.length) return null;
  const bmSeq = fgSeq.items[0].dataSet?.elements['x300c0004'];
  if (!bmSeq?.items?.length) return null;
  const val = bmSeq.items[0].dataSet?.string('x300c0006');
  return val ? parseInt(val, 10) : null;
}

export function parseMonacoPlan(buffer: ArrayBuffer): MonacoBeam[] {
  const ds = parseDicomSafe(buffer);
  const modality = (ds.string('x00080060') || '').trim();
  if (modality !== 'RTPLAN') {
    throw new Error(`Expected RTPLAN header, got modality "${modality || 'unknown'}".`);
  }
  const beamSeq = ds.elements['x300a00b0'];
  if (!beamSeq?.items?.length) {
    throw new Error('No BeamSequence found in RTPLAN.');
  }

  const beams: MonacoBeam[] = [];
  for (const item of beamSeq.items) {
    const b = item.dataSet;
    if (!b) continue;
    const number = parseInt(b.string('x300a00c0') || '0', 10);
    const name = (b.string('x300a00c2') || `Beam ${number}`).trim();
    const sad = parseFloat(b.string('x300a00b4') || '1000') || 1000;
    const cpSeq = b.elements['x300a0111'];
    const cp = cpSeq?.items?.[0]?.dataSet;

    const energy = cp ? parseFloat(cp.string('x300a0114') || '0') || 0 : 0;
    const ssd = cp ? parseFloat(cp.string('x300a0130') || '0') || 0 : 0;
    const gantry = cp ? parseFloat(cp.string('x300a011e') || '0') || 0 : 0;
    const isoRaw = cp ? getFloatList(cp, 'x300a012c') : [0, 0, 0];
    const iso: [number, number, number] = [
      isoRaw[0] ?? 0,
      isoRaw[1] ?? 0,
      isoRaw[2] ?? 0,
    ];

    let fx: number | null = null;
    let fy: number | null = null;
    const bldSeq = cp?.elements['x300a011a'];
    if (bldSeq?.items) {
      for (const bldItem of bldSeq.items) {
        const bld = bldItem.dataSet;
        if (!bld) continue;
        const devType = (bld.string('x300a00b8') || '').trim();
        const jaws = getFloatList(bld, 'x300a011c');
        if (jaws.length === 2) {
          if (devType === 'ASYMX' || devType === 'X') fx = jaws[1] - jaws[0];
          if (devType === 'ASYMY' || devType === 'Y') fy = jaws[1] - jaws[0];
        }
      }
    }

    beams.push({ number, name, energy, ssd, sad, iso, gantry, fx, fy });
  }
  return beams;
}

export function extractMonacoBeamCurve(
  doseBuffer: ArrayBuffer,
  doseFilename: string,
  beam: MonacoBeam,
  kind: 'PDD' | 'Crossline' | 'Inline',
  depthMm = 100,
  norm: 'dmax' | 'center' | 'abs' = 'dmax'
): CurveData {
  const ds = parseDicomSafe(doseBuffer);
  const rows = ds.uint16('x00280010') || 0;      // Y
  const cols = ds.uint16('x00280011') || 0;      // X
  const frames = parseInt(ds.string('x00280008') || '1', 10) || 1; // Z
  const bits = ds.uint16('x00280100') || 16;
  const scaling = parseFloat(ds.string('x3004000e') || '1') || 1;
  const ipp = getFloatList(ds, 'x00200032');      // [x0, y0, z0]
  const spacing = getFloatList(ds, 'x00280030');  // [dy, dx]
  const gfov = getFloatList(ds, 'x3004000c');     // frame z offsets

  const pixelElem = ds.elements['x7fe00010'];
  if (!pixelElem || rows === 0 || cols === 0) {
    throw new Error('DICOM RTDOSE does not contain valid pixel data.');
  }

  const rawBytes = ds.byteArray.buffer.slice(
    ds.byteArray.byteOffset + pixelElem.dataOffset,
    ds.byteArray.byteOffset + pixelElem.dataOffset + pixelElem.length
  );
  const rawArr = bits === 32 ? new Uint32Array(rawBytes) : new Uint16Array(rawBytes);

  const dy = spacing[0] || 3;
  const dx = spacing[1] || 3;
  const x0 = ipp[0] ?? 0;
  const y0 = ipp[1] ?? 0;
  const z0 = ipp[2] ?? 0;

  const zs = gfov.length === frames
    ? gfov.map((off) => z0 + off)
    : Array.from({ length: frames }, (_, k) => z0 + k * dy);
  const ys = Array.from({ length: rows }, (_, r) => y0 + r * dy);
  const xs = Array.from({ length: cols }, (_, c) => x0 + c * dx);

  // Trilinear interpolator over (z, y, x)
  const at = (z: number, y: number, x: number): number => {
    const kz = zs.length > 1 ? Math.max(0, Math.min(frames - 2, Math.floor((z - zs[0]) / (zs[1] - zs[0])))) : 0;
    const iy = Math.max(0, Math.min(rows - 2, Math.floor((y - y0) / dy)));
    const ix = Math.max(0, Math.min(cols - 2, Math.floor((x - x0) / dx)));

    const tz = zs.length > 1 ? Math.max(0, Math.min(1, (z - zs[kz]) / (zs[kz + 1] - zs[kz]))) : 0;
    const ty = Math.max(0, Math.min(1, (y - ys[iy]) / dy));
    const tx = Math.max(0, Math.min(1, (x - xs[ix]) / dx));

    const val = (k: number, r: number, c: number) => rawArr[k * rows * cols + r * cols + c] * scaling;
    const kz1 = Math.min(frames - 1, kz + 1);

    const c000 = val(kz, iy, ix),     c001 = val(kz, iy, ix + 1);
    const c010 = val(kz, iy + 1, ix), c011 = val(kz, iy + 1, ix + 1);
    const c100 = val(kz1, iy, ix),    c101 = val(kz1, iy, ix + 1);
    const c110 = val(kz1, iy + 1, ix),c111 = val(kz1, iy + 1, ix + 1);

    const c00 = c000 * (1 - tx) + c001 * tx;
    const c01 = c010 * (1 - tx) + c011 * tx;
    const c10 = c100 * (1 - tx) + c101 * tx;
    const c11 = c110 * (1 - tx) + c111 * tx;

    const c0 = c00 * (1 - ty) + c01 * ty;
    const c1 = c10 * (1 - ty) + c11 * ty;

    return c0 * (1 - tz) + c1 * tz;
  };

  const [isoX, isoY, isoZ] = beam.iso;
  const surfY = isoY - (beam.sad - beam.ssd);

  const pddRaw = ys.map((y) => at(isoZ, y, isoX));
  const dmax = Math.max(...pddRaw) || 1;

  let pos: number[] = [];
  let doseRaw: number[] = [];
  let typeLabel = '';
  let normFactor = 1;

  if (kind === 'PDD') {
    ys.forEach((y, idx) => {
      const depth = y - surfY;
      if (depth >= 0) {
        pos.push(Math.round(depth * 1000) / 1000);
        doseRaw.push(pddRaw[idx]);
      }
    });
    typeLabel = `PDD Beam ${beam.number} (${beam.name})`;
    normFactor = norm === 'abs' ? 1 : dmax / 100.0;
  } else {
    const yTarget = surfY + depthMm;
    const centerVal = at(isoZ, yTarget, isoX) || 1;
    if (kind === 'Crossline') {
      pos = xs.map((x) => Math.round((x - isoX) * 1000) / 1000);
      doseRaw = xs.map((x) => at(isoZ, yTarget, x));
    } else {
      pos = zs.map((z) => Math.round((z - isoZ) * 1000) / 1000);
      doseRaw = zs.map((z) => at(z, yTarget, isoX));
    }
    typeLabel = `${kind} Beam ${beam.number} @ ${depthMm.toFixed(1)} mm`;
    normFactor = norm === 'abs' ? 1 : (norm === 'center' ? centerVal : dmax) / 100.0;
  }

  return {
    pos,
    dose: doseRaw.map((d) => d / normFactor),
    meta: {
      source: 'DICOM_RTDOSE',
      file: doseFilename,
      type: typeLabel,
      energy: `${beam.energy} MV`,
      fieldSize: beam.fy ? `${beam.fx ?? beam.fy}x${beam.fy} mm` : beam.name,
      ssd: `${beam.ssd} mm`,
    },
  };
}
