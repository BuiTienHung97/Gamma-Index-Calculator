import React, { useMemo, useRef, useState } from 'react';
import { Layers, FolderPlus, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { CurveData, MonacoBeam } from '../../types/gamma';
import { extractMonacoBeamCurve, getDicomModality, getReferencedBeamNumber } from '../../utils/fileParsers';

export interface LoadedDicomFile {
  name: string;
  buffer: ArrayBuffer;
  modality: string;
  refBeamNumber: number | null;
}

interface MonacoDicomModalProps {
  open: boolean;
  planFilename: string;
  beams: MonacoBeam[];
  doseFiles: LoadedDicomFile[];
  onAddDoseFiles: (files: LoadedDicomFile[]) => void;
  onClose: () => void;
  onSelect: (curve: CurveData) => void;
}

export const MonacoDicomModal: React.FC<MonacoDicomModalProps> = ({
  open,
  planFilename,
  beams,
  doseFiles,
  onAddDoseFiles,
  onClose,
  onSelect,
}) => {
  const [selectedBeamNum, setSelectedBeamNum] = useState<number>(beams[0]?.number ?? 1);
  const [kind, setKind] = useState<'PDD' | 'Crossline' | 'Inline'>('PDD');
  const [depthMm, setDepthMm] = useState<number>(100);
  const [norm, setNorm] = useState<'dmax' | 'center' | 'abs'>('dmax');
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const findDoseForBeam = (beamNum: number): LoadedDicomFile | null => {
    // Prefer matching ReferencedBeamNumber, fallback to filename _Bm<N>.dcm
    const byTag = doseFiles.find((f) => f.refBeamNumber === beamNum);
    if (byTag) return byTag;
    const re = new RegExp(`_Bm${beamNum}\\.dcm$`, 'i');
    return doseFiles.find((f) => re.test(f.name)) || null;
  };

  const selectedBeam = useMemo(
    () => beams.find((b) => b.number === selectedBeamNum) || beams[0] || null,
    [beams, selectedBeamNum]
  );

  if (!open) return null;

  const handleAttachFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const added: LoadedDicomFile[] = [];
    for (const f of files) {
      const buf = await f.arrayBuffer();
      const mod = getDicomModality(buf);
      if (mod === 'RTDOSE') {
        added.push({
          name: f.name,
          buffer: buf,
          modality: mod,
          refBeamNumber: getReferencedBeamNumber(buf),
        });
      }
    }
    if (added.length > 0) {
      onAddDoseFiles(added);
      setError(null);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleConfirm = () => {
    if (!selectedBeam) return;
    const df = findDoseForBeam(selectedBeam.number);
    if (!df) {
      setError(`Dose file for Beam ${selectedBeam.number} (..._Bm${selectedBeam.number}.dcm) is not attached yet. Click "Attach _Bm*.dcm Files" above.`);
      return;
    }
    try {
      const curve = extractMonacoBeamCurve(df.buffer, df.name, selectedBeam, kind, depthMm, norm);
      onSelect(curve);
      onClose();
    } catch (err: any) {
      setError(err?.message || String(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-3xl rounded-xl border shadow-2xl flex flex-col max-h-[88vh]"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="font-bold text-base">Monaco DICOM Plan — {planFilename}</h2>
              <p className="text-xs opacity-70">
                Select a beam from RTPLAN ({beams.length} beams) and choose PDD or Profile extraction
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".dcm"
              onChange={handleAttachFiles}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:opacity-80"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <FolderPlus className="w-3.5 h-3.5" /> Attach _Bm*.dcm Files ({doseFiles.length})
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-500/10">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="px-5 py-2 text-xs bg-rose-500/10 text-rose-600 border-b flex items-center gap-1.5" style={{ borderColor: 'var(--border-color)' }}>
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Beam list */}
        <div className="flex-1 overflow-y-auto px-5 py-2">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0" style={{ backgroundColor: 'var(--bg-panel)' }}>
              <tr className="border-b" style={{ borderColor: 'var(--border-color)' }}>
                <th className="text-left py-2 px-2">Beam</th>
                <th className="text-left py-2 px-2">Name</th>
                <th className="text-right py-2 px-2">Energy</th>
                <th className="text-left py-2 px-2">Field</th>
                <th className="text-right py-2 px-2">SSD</th>
                <th className="text-right py-2 px-2">Gantry</th>
                <th className="text-left py-2 px-2">Dose File</th>
              </tr>
            </thead>
            <tbody>
              {beams.map((b) => {
                const df = findDoseForBeam(b.number);
                const fs = b.fy ? `${b.fx ?? b.fy}x${b.fy} mm` : b.name;
                return (
                  <tr
                    key={b.number}
                    onClick={() => {
                      setSelectedBeamNum(b.number);
                      setError(null);
                    }}
                    className={`cursor-pointer border-b ${
                      selectedBeam?.number === b.number ? 'bg-blue-500/15 font-semibold' : 'hover:bg-slate-500/5'
                    }`}
                    style={{ borderColor: 'var(--border-color)' }}
                  >
                    <td className="py-1.5 px-2">Beam {b.number}</td>
                    <td className="py-1.5 px-2">{b.name}</td>
                    <td className="py-1.5 px-2 text-right">{b.energy} MV</td>
                    <td className="py-1.5 px-2">{fs}</td>
                    <td className="py-1.5 px-2 text-right tabular-nums">{b.ssd.toFixed(1)} mm</td>
                    <td className="py-1.5 px-2 text-right">{b.gantry.toFixed(0)}°</td>
                    <td className="py-1.5 px-2">
                      {df ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {df.name}
                        </span>
                      ) : (
                        <span className="opacity-50 italic">Missing (_Bm{b.number}.dcm)</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Extraction parameters */}
        <div
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 px-5 py-3 border-t text-xs"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
        >
          <div>
            <label className="block opacity-70 mb-1 font-medium">Data Type</label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as any)}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
            >
              <option value="PDD">PDD (Central Axis)</option>
              <option value="Crossline">Profile — Crossline (X)</option>
              <option value="Inline">Profile — Inline (Z)</option>
            </select>
          </div>

          <div>
            <label className="block opacity-70 mb-1 font-medium">Profile Depth (mm)</label>
            <input
              type="number"
              min={0}
              max={400}
              step={1}
              disabled={kind === 'PDD'}
              value={depthMm}
              onChange={(e) => setDepthMm(parseFloat(e.target.value) || 0)}
              className="w-full px-2 py-1.5 rounded border disabled:opacity-40"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
            />
          </div>

          <div>
            <label className="block opacity-70 mb-1 font-medium">Normalisation</label>
            <select
              value={norm}
              onChange={(e) => setNorm(e.target.value as any)}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
            >
              <option value="dmax">% of Dmax (CAX)</option>
              <option value="center">% of Profile Center</option>
              <option value="abs">Absolute Dose (Gy)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t text-xs" style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border font-medium"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
          >
            Extract &amp; Load Curve
          </button>
        </div>
      </div>
    </div>
  );
};
