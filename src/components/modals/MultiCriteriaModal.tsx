import React, { useState } from 'react';
import { BarChart3, Copy, Check, X } from 'lucide-react';
import type { MultiCriteriaRow } from '../../utils/gammaEngine';

interface MultiCriteriaModalProps {
  open: boolean;
  onClose: () => void;
  rows: MultiCriteriaRow[];
  threshold: number;
  posRange: [number, number] | null;
}

export const MultiCriteriaModal: React.FC<MultiCriteriaModalProps> = ({
  open,
  onClose,
  rows,
  threshold,
  posRange,
}) => {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const copyTable = () => {
    const lines = [
      'Criteria\tGlobal (%)\tLocal (%)',
      ...rows.map((r) => `${r.label}\t${r.globalPassRate.toFixed(2)}\t${r.localPassRate.toFixed(2)}`),
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-md rounded-xl border shadow-2xl p-5 space-y-4 text-xs"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-sm">Multi-Criteria Gamma Pass Rates</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-500/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border-color)' }}>
              <th className="text-left py-2 px-2">Criteria (DD / DTA)</th>
              <th className="text-right py-2 px-2">Global (%)</th>
              <th className="text-right py-2 px-2">Local (%)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b last:border-0" style={{ borderColor: 'var(--border-color)' }}>
                <td className="py-1.5 px-2 font-medium">{r.label}</td>
                <td
                  className={`py-1.5 px-2 text-right tabular-nums font-semibold ${
                    r.globalPassRate >= 95 ? 'text-emerald-600' : r.globalPassRate >= 90 ? 'text-amber-600' : 'text-rose-600'
                  }`}
                >
                  {r.globalPassRate.toFixed(2)}%
                </td>
                <td
                  className={`py-1.5 px-2 text-right tabular-nums font-semibold ${
                    r.localPassRate >= 95 ? 'text-emerald-600' : r.localPassRate >= 90 ? 'text-amber-600' : 'text-rose-600'
                  }`}
                >
                  {r.localPassRate.toFixed(2)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="opacity-70">
          Threshold: {threshold.toFixed(0)}%
          {posRange ? ` | Range: ${posRange[0].toFixed(1)} to ${posRange[1].toFixed(1)} mm` : ''}
        </p>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={copyTable}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy TSV'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
