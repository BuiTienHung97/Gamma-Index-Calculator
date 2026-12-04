import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Search, X } from 'lucide-react';
import type { CurveData, IbaMeasurement } from '../../types/gamma';

interface IbaSelectorModalProps {
  open: boolean;
  filename: string;
  measurements: IbaMeasurement[];
  onClose: () => void;
  onSelect: (curve: CurveData) => void;
}

export const IbaSelectorModal: React.FC<IbaSelectorModalProps> = ({
  open,
  filename,
  measurements,
  onClose,
  onSelect,
}) => {
  const [filterType, setFilterType] = useState<'All' | 'PDD' | 'Profile'>('All');
  const [search, setSearch] = useState('');
  const [selectedIdx, setSelectedIdx] = useState<number>(measurements[0]?.index ?? 1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return measurements.filter((m) => {
      if (filterType === 'PDD' && m.type !== 'PDD') return false;
      if (filterType === 'Profile' && m.type === 'PDD') return false;
      if (q) {
        const hay = `#${m.index} ${m.type} ${m.energy} ${m.fieldSize} ${m.depthMm ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [measurements, filterType, search]);

  const current = filtered.find((m) => m.index === selectedIdx) || filtered[0] || null;

  if (!open) return null;

  const confirm = (m: IbaMeasurement) => {
    onSelect({
      pos: m.pos,
      dose: m.dose,
      meta: {
        source: 'IBA_ASC',
        file: filename,
        type: `${m.type} #${m.index}`,
        energy: m.energy,
        fieldSize: `${m.fieldSize} mm`,
        ssd: `${m.ssd} mm`,
        wedge: m.wedge,
        depthMm: m.depthMm ?? undefined,
      },
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-3xl rounded-xl border shadow-2xl flex flex-col max-h-[85vh]"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="font-bold text-base">Select IBA Measurement — {filename}</h2>
              <p className="text-xs opacity-70">File contains {measurements.length} measurement blocks. Double-click or select to load.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-500/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-5 py-2.5 border-b text-xs" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}>
          {(['All', 'PDD', 'Profile'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-2.5 py-1 rounded-md border font-medium ${
                filterType === t ? 'bg-blue-600 text-white border-blue-600' : ''
              }`}
              style={filterType !== t ? { backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' } : undefined}
            >
              {t}
            </button>
          ))}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 opacity-50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by depth, field size, energy..."
              className="w-full pl-8 pr-2.5 py-1 rounded border"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-2">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0" style={{ backgroundColor: 'var(--bg-panel)' }}>
              <tr className="border-b" style={{ borderColor: 'var(--border-color)' }}>
                <th className="text-left py-2 px-2">#</th>
                <th className="text-left py-2 px-2">Type</th>
                <th className="text-right py-2 px-2">Depth</th>
                <th className="text-left py-2 px-2">Energy</th>
                <th className="text-left py-2 px-2">Field (mm)</th>
                <th className="text-right py-2 px-2">SSD</th>
                <th className="text-right py-2 px-2">Wedge</th>
                <th className="text-right py-2 px-2">Pts</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr
                  key={m.index}
                  onClick={() => setSelectedIdx(m.index)}
                  onDoubleClick={() => confirm(m)}
                  className={`cursor-pointer border-b ${
                    current?.index === m.index ? 'bg-blue-500/15 font-semibold' : 'hover:bg-slate-500/5'
                  }`}
                  style={{ borderColor: 'var(--border-color)' }}
                >
                  <td className="py-1.5 px-2 tabular-nums">#{m.index}</td>
                  <td className="py-1.5 px-2">{m.type}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">
                    {m.depthMm !== null ? `${m.depthMm.toFixed(1)} mm` : '–'}
                  </td>
                  <td className="py-1.5 px-2">{m.energy}</td>
                  <td className="py-1.5 px-2">{m.fieldSize}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{m.ssd}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{m.wedge}°</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{m.pos.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t text-xs" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border font-medium"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!current}
            onClick={() => current && confirm(current)}
            className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-40"
          >
            Load Measurement
          </button>
        </div>
      </div>
    </div>
  );
};
