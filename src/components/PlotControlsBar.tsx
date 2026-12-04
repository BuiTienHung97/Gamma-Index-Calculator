import React from 'react';
import { Eye, EyeOff, Maximize2, Crosshair, Palette } from 'lucide-react';
import type { PlotDisplaySettings, PlotThemeId } from '../types/gamma';
import { PLOT_THEMES } from '../utils/themes';

interface PlotControlsBarProps {
  settings: PlotDisplaySettings;
  onChange: (next: PlotDisplaySettings) => void;
  plotTheme: PlotThemeId;
  onPlotThemeChange: (id: PlotThemeId) => void;
  onGetFromView: () => void;
}

export const PlotControlsBar: React.FC<PlotControlsBarProps> = ({
  settings,
  onChange,
  plotTheme,
  onPlotThemeChange,
  onGetFromView,
}) => {
  const patch = (p: Partial<PlotDisplaySettings>) => onChange({ ...settings, ...p });

  return (
    <div
      className="rounded-lg border p-2.5 text-xs space-y-2"
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-color)',
      }}
    >
      {/* Row 1: Visibility & Labels */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className="font-semibold text-[11px] uppercase tracking-wider opacity-70">
          Curves &amp; Labels
        </span>

        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={settings.showRef}
            onChange={(e) => patch({ showRef: e.target.checked })}
            className="rounded accent-blue-600"
          />
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-blue-600" />
          <span>Ref Curve</span>
        </label>

        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={settings.showRefLabel}
            onChange={(e) => patch({ showRefLabel: e.target.checked })}
            className="rounded accent-blue-600"
          />
          {settings.showRefLabel ? <Eye className="w-3.5 h-3.5 opacity-70" /> : <EyeOff className="w-3.5 h-3.5 opacity-50" />}
          <span>Ref Label</span>
        </label>

        <span className="opacity-30">|</span>

        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={settings.showEval}
            onChange={(e) => patch({ showEval: e.target.checked })}
            className="rounded accent-red-600"
          />
          <span className="inline-block w-2.5 h-2.5 rounded-sm bg-red-600" />
          <span>Eval Curve</span>
        </label>

        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={settings.showEvalLabel}
            onChange={(e) => patch({ showEvalLabel: e.target.checked })}
            className="rounded accent-red-600"
          />
          {settings.showEvalLabel ? <Eye className="w-3.5 h-3.5 opacity-70" /> : <EyeOff className="w-3.5 h-3.5 opacity-50" />}
          <span>Eval Label</span>
        </label>

        <span className="opacity-30">|</span>

        <label className="inline-flex items-center gap-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={settings.showKeyMarks}
            onChange={(e) => patch({ showKeyMarks: e.target.checked })}
            className="rounded accent-sky-600"
          />
          <span>Key Marks</span>
        </label>

        <label className="inline-flex items-center gap-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={settings.showMarkers}
            onChange={(e) => patch({ showMarkers: e.target.checked })}
            className="rounded accent-sky-600"
          />
          <span>Markers</span>
        </label>

        <label className="inline-flex items-center gap-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={settings.showGrid}
            onChange={(e) => patch({ showGrid: e.target.checked })}
            className="rounded accent-sky-600"
          />
          <span>Grid</span>
        </label>
      </div>

      {/* Row 2: Axis Limits & Plot Theme */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border-color)' }}>
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer mr-1">
            <input
              type="checkbox"
              checked={settings.manualAxis}
              onChange={(e) => patch({ manualAxis: e.target.checked })}
              className="rounded accent-blue-600"
            />
            <span>Manual Axis:</span>
          </label>

          {([
            ['X min', 'xMin'],
            ['X max', 'xMax'],
            ['Y min', 'yMin'],
            ['Y max', 'yMax'],
          ] as const).map(([lbl, key]) => (
            <div key={key} className="inline-flex items-center gap-1">
              <span className="opacity-70">{lbl}</span>
              <input
                type="number"
                step="any"
                value={settings[key]}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (!Number.isNaN(val)) patch({ [key]: val, manualAxis: true });
                }}
                className="w-16 px-1.5 py-0.5 rounded border text-xs tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-color)',
                }}
              />
            </div>
          ))}

          <button
            type="button"
            onClick={onGetFromView}
            title="Copy current zoomed axis limits"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border hover:opacity-80 transition"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
          >
            <Crosshair className="w-3 h-3" />
            <span>From View</span>
          </button>

          <button
            type="button"
            onClick={() => patch({ manualAxis: false })}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border hover:opacity-80 transition"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
          >
            <Maximize2 className="w-3 h-3" />
            <span>Auto</span>
          </button>
        </div>

        {/* Plot Theme selector */}
        <div className="inline-flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 opacity-75" />
          <span className="font-medium">Plot Theme:</span>
          <select
            value={plotTheme}
            onChange={(e) => onPlotThemeChange(e.target.value as PlotThemeId)}
            className="px-2 py-0.5 rounded border text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-color)',
            }}
          >
            {Object.values(PLOT_THEMES).map((pt) => (
              <option key={pt.id} value={pt.id}>
                {pt.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};
