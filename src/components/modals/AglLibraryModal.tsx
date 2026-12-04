import React, { useMemo, useRef, useState } from 'react';
import { Database, Upload, Search, X, CheckCircle2 } from 'lucide-react';
import type { AglEntry, CurveData } from '../../types/gamma';
import { parseExcelWorkbook } from '../../utils/fileParsers';

interface AglLibraryModalProps {
  open: boolean;
  onClose: () => void;
  entries: AglEntry[];
  onImportEntries: (newEntries: AglEntry[]) => void;
  onSelectCurve: (curve: CurveData, targetRole: 'ref' | 'eval') => void;
  defaultRole: 'ref' | 'eval';
}

export const AglLibraryModal: React.FC<AglLibraryModalProps> = ({
  open,
  onClose,
  entries,
  onImportEntries,
  onSelectCurve,
  defaultRole,
}) => {
  const [energyFilter, setEnergyFilter] = useState<string>('All');
  const [wedgeFilter, setWedgeFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [query, setQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [role, setRole] = useState<'ref' | 'eval'>(defaultRole);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const energies = useMemo(
    () => ['All', ...Array.from(new Set(entries.map((e) => e.energy)))],
    [entries]
  );
  const wedges = useMemo(
    () => ['All', ...Array.from(new Set(entries.map((e) => e.wedge)))],
    [entries]
  );
  const types = useMemo(
    () => ['All', ...Array.from(new Set(entries.map((e) => e.dataType)))],
    [entries]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (energyFilter !== 'All' && e.energy !== energyFilter) return false;
      if (wedgeFilter !== 'All' && e.wedge !== wedgeFilter) return false;
      if (typeFilter !== 'All' && e.dataType !== typeFilter) return false;
      if (q) {
        const hay = `${e.energy} ${e.wedge} ${e.dataType} ${e.label} ${e.fieldSize || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, energyFilter, wedgeFilter, typeFilter, query]);

  const selectedEntry = useMemo(
    () => filtered.find((e) => e.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  if (!open) return null;

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseExcelWorkbook(buf);
      if (parsed.aglEntries.length === 0) {
        setImportMsg('No AGL PDD/OAR tables detected in this workbook.');
      } else {
        onImportEntries(parsed.aglEntries);
        setImportMsg(`Imported ${parsed.aglEntries.length} curves from ${file.name} into AGL library.`);
      }
    } catch (err: any) {
      setImportMsg(`Import error: ${err?.message || err}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleLoad = (entry: AglEntry) => {
    onSelectCurve(
      {
        pos: entry.pos,
        dose: entry.dose,
        meta: {
          source: 'AGL_Library',
          file: `AGL ${entry.energy} ${entry.wedge}`,
          type: `${entry.dataType} ${entry.label}`,
          energy: entry.energy,
          fieldSize: entry.fieldSize || entry.label,
          ssd: `${entry.ssdCm * 10} mm`,
          wedge: entry.wedge,
        },
      },
      role
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-4xl rounded-xl border shadow-2xl flex flex-col max-h-[88vh]"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="font-bold text-base">AGL Reference Data Library (Elekta Agility)</h2>
              <p className="text-xs opacity-70">
                {entries.length} reference curves available — filter by energy, wedge, data type, field size or depth
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:opacity-80"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <Upload className="w-3.5 h-3.5" /> Import AGL .xlsx
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-500/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {importMsg && (
          <div className="px-5 py-2 text-xs bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-b flex items-center gap-1.5" style={{ borderColor: 'var(--border-color)' }}>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{importMsg}</span>
          </div>
        )}

        {/* Filters */}
        <div
          className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 px-5 py-3 border-b text-xs"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
        >
          <div>
            <label className="block opacity-70 mb-1 font-medium">Energy</label>
            <select
              value={energyFilter}
              onChange={(e) => setEnergyFilter(e.target.value)}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
            >
              {energies.map((en) => (
                <option key={en} value={en}>
                  {en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block opacity-70 mb-1 font-medium">Wedge</label>
            <select
              value={wedgeFilter}
              onChange={(e) => setWedgeFilter(e.target.value)}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
            >
              {wedges.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block opacity-70 mb-1 font-medium">Data Type</label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
            >
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block opacity-70 mb-1 font-medium">Search Field Size / Depth</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 opacity-50" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. 10 x 10, Depth 10..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded border"
                style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
              />
            </div>
          </div>
        </div>

        {/* Table list */}
        <div className="flex-1 overflow-y-auto px-5 py-2">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0" style={{ backgroundColor: 'var(--bg-panel)' }}>
              <tr className="border-b" style={{ borderColor: 'var(--border-color)' }}>
                <th className="text-left py-2 px-2">Energy</th>
                <th className="text-left py-2 px-2">Wedge</th>
                <th className="text-left py-2 px-2">Type</th>
                <th className="text-left py-2 px-2">Field Size / Depth</th>
                <th className="text-right py-2 px-2">SSD</th>
                <th className="text-right py-2 px-2">Points</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry) => {
                const isSel = selectedEntry?.id === entry.id;
                return (
                  <tr
                    key={entry.id}
                    onClick={() => setSelectedId(entry.id)}
                    onDoubleClick={() => handleLoad(entry)}
                    className={`cursor-pointer border-b transition ${
                      isSel ? 'bg-blue-500/15 font-semibold' : 'hover:bg-slate-500/5'
                    }`}
                    style={{ borderColor: 'var(--border-color)' }}
                  >
                    <td className="py-1.5 px-2">{entry.energy}</td>
                    <td className="py-1.5 px-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          entry.wedge === 'Open'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {entry.wedge}
                      </span>
                    </td>
                    <td className="py-1.5 px-2">{entry.dataType}</td>
                    <td className="py-1.5 px-2">{entry.label}</td>
                    <td className="py-1.5 px-2 text-right tabular-nums">{entry.ssdCm} cm</td>
                    <td className="py-1.5 px-2 text-right tabular-nums">{entry.pos.length}</td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center opacity-60">
                    No matching AGL curves found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t text-xs"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-center gap-3">
            <span className="font-medium">Load into:</span>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="radio"
                name="aglRole"
                checked={role === 'ref'}
                onChange={() => setRole('ref')}
              />
              <span>Reference</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="radio"
                name="aglRole"
                checked={role === 'eval'}
                onChange={() => setRole('eval')}
              />
              <span>Evaluation</span>
            </label>
            <span className="opacity-60 hidden sm:inline">
              ({filtered.length} matching items)
            </span>
          </div>

          <div className="flex items-center gap-2">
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
              disabled={!selectedEntry}
              onClick={() => selectedEntry && handleLoad(selectedEntry)}
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-40"
            >
              Load Selected Curve
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
