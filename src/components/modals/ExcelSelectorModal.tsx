import React, { useState } from 'react';
import { Table2, X } from 'lucide-react';
import type { CurveData } from '../../types/gamma';
import { extractGenericExcelColumn, type GenericExcelSheet } from '../../utils/fileParsers';

interface ExcelSelectorModalProps {
  open: boolean;
  filename: string;
  sheets: GenericExcelSheet[];
  onClose: () => void;
  onSelect: (curve: CurveData) => void;
}

export const ExcelSelectorModal: React.FC<ExcelSelectorModalProps> = ({
  open,
  filename,
  sheets,
  onClose,
  onSelect,
}) => {
  const [sheetIdx, setSheetIdx] = useState(0);
  const currentSheet = sheets[sheetIdx] || sheets[0];
  const [posCol, setPosCol] = useState(0);
  const [doseCol, setDoseCol] = useState(1);
  const [error, setError] = useState<string | null>(null);

  if (!open || !currentSheet) return null;

  const handleConfirm = () => {
    try {
      const curve = extractGenericExcelColumn(currentSheet, posCol, doseCol, filename);
      onSelect(curve);
      onClose();
    } catch (err: any) {
      setError(err?.message || String(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-md rounded-xl border shadow-2xl p-5 space-y-4 text-xs"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Table2 className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-sm">Select Excel Sheet &amp; Columns</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-500/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <p className="text-rose-600">{error}</p>}

        <div className="space-y-3">
          <div>
            <label className="block opacity-75 mb-1 font-medium">Worksheet</label>
            <select
              value={sheetIdx}
              onChange={(e) => {
                setSheetIdx(Number(e.target.value));
                setPosCol(0);
                setDoseCol(1);
              }}
              className="w-full px-2.5 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              {sheets.map((s, idx) => (
                <option key={s.name} value={idx}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block opacity-75 mb-1 font-medium">Position / Depth Column</label>
            <select
              value={posCol}
              onChange={(e) => setPosCol(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              {currentSheet.headers.map((h, idx) => (
                <option key={idx} value={idx}>
                  {h}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block opacity-75 mb-1 font-medium">Dose Column</label>
            <select
              value={doseCol}
              onChange={(e) => setDoseCol(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              {currentSheet.headers.map((h, idx) => (
                <option key={idx} value={idx}>
                  {h}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
          >
            Load Data
          </button>
        </div>
      </div>
    </div>
  );
};
