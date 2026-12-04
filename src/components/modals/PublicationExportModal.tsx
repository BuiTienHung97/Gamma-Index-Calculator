import React, { useState } from 'react';
import { FileImage, X } from 'lucide-react';
import type { PublicationExportOptions } from '../../types/gamma';

interface PublicationExportModalProps {
  open: boolean;
  onClose: () => void;
  onExport: (opts: PublicationExportOptions) => void;
}

export const PublicationExportModal: React.FC<PublicationExportModalProps> = ({
  open,
  onClose,
  onExport,
}) => {
  const [opts, setOpts] = useState<PublicationExportOptions>({
    scope: 'current',
    format: 'png',
    widthPreset: '85',
    customWidthMm: 120,
    aspectRatio: 0.75,
    dpi: 600,
    themeId: 'pub-color',
    includeTitle: false,
    includeMarks: false,
    transparentBg: false,
    panelLabel: '',
  });

  if (!open) return null;

  const patch = (p: Partial<PublicationExportOptions>) => setOpts({ ...opts, ...p });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-md rounded-xl border shadow-2xl p-5 space-y-4 text-xs"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileImage className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="font-bold text-sm">Publication Figure Export</h2>
              <p className="opacity-70 text-[11px]">Journal-ready sizing, serif typography &amp; high-DPI output</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-500/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block opacity-75 mb-1 font-medium">Scope</label>
            <select
              value={opts.scope}
              onChange={(e) => patch({ scope: e.target.value as any })}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <option value="current">Current plot tab</option>
              <option value="all">All 4 plots</option>
            </select>
          </div>

          <div>
            <label className="block opacity-75 mb-1 font-medium">Format</label>
            <select
              value={opts.format}
              onChange={(e) => patch({ format: e.target.value as any })}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <option value="png">PNG (High-DPI Raster)</option>
              <option value="svg">SVG (Physical mm Wrapper)</option>
            </select>
          </div>

          <div>
            <label className="block opacity-75 mb-1 font-medium">Journal Column Width</label>
            <select
              value={opts.widthPreset}
              onChange={(e) => patch({ widthPreset: e.target.value as any })}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <option value="85">Single column (85 mm)</option>
              <option value="114">1.5 column (114 mm)</option>
              <option value="178">Double column (178 mm)</option>
              <option value="custom">Custom width</option>
            </select>
          </div>

          <div>
            <label className="block opacity-75 mb-1 font-medium">Custom Width (mm)</label>
            <input
              type="number"
              disabled={opts.widthPreset !== 'custom'}
              value={opts.customWidthMm}
              onChange={(e) => patch({ customWidthMm: parseFloat(e.target.value) || 120 })}
              className="w-full px-2 py-1.5 rounded border disabled:opacity-40"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            />
          </div>

          <div>
            <label className="block opacity-75 mb-1 font-medium">Height / Width Ratio</label>
            <input
              type="number"
              step={0.05}
              min={0.3}
              max={1.5}
              value={opts.aspectRatio}
              onChange={(e) => patch({ aspectRatio: parseFloat(e.target.value) || 0.75 })}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            />
          </div>

          <div>
            <label className="block opacity-75 mb-1 font-medium">Resolution (DPI)</label>
            <select
              value={opts.dpi}
              onChange={(e) => patch({ dpi: Number(e.target.value) as any })}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <option value={300}>300 DPI</option>
              <option value={600}>600 DPI (Recommended)</option>
              <option value={1200}>1200 DPI (Line art)</option>
            </select>
          </div>

          <div className="col-span-2">
            <label className="block opacity-75 mb-1 font-medium">Plot Theme</label>
            <select
              value={opts.themeId}
              onChange={(e) => patch({ themeId: e.target.value as any })}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <option value="pub-color">Publication – Colour (Okabe-Ito + Times)</option>
              <option value="pub-bw">Publication – Black &amp; White</option>
              <option value="current">Keep Current Plot Theme</option>
            </select>
          </div>

          <div className="col-span-2">
            <label className="block opacity-75 mb-1 font-medium">Panel Label (optional)</label>
            <input
              type="text"
              placeholder="e.g. (a)"
              value={opts.panelLabel}
              onChange={(e) => patch({ panelLabel: e.target.value })}
              className="w-full px-2 py-1.5 rounded border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            />
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={opts.includeTitle}
              onChange={(e) => patch({ includeTitle: e.target.checked })}
            />
            <span>Include figure title (journals usually use captions)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={opts.includeMarks}
              onChange={(e) => patch({ includeMarks: e.target.checked })}
            />
            <span>Include key-point marks (dmax, R50, edges)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={opts.transparentBg}
              onChange={(e) => patch({ transparentBg: e.target.checked })}
            />
            <span>Transparent background</span>
          </label>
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
            onClick={() => {
              onExport(opts);
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
          >
            Export Figure
          </button>
        </div>
      </div>
    </div>
  );
};
