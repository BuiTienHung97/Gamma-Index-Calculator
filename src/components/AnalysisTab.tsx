import React from 'react';
import type { BeamAnalysisResult, DoseDiffStats } from '../types/gamma';
import { KatexFormula } from './KatexFormula';
import { BeamMetricsSvg, GammaGeometrySvg } from './InlineDiagrams';

interface AnalysisTabProps {
  refAnalysis: BeamAnalysisResult | null;
  evalAnalysis: BeamAnalysisResult | null;
  diffStats: DoseDiffStats | null;
  refError: string | null;
  evalError: string | null;
}

export const AnalysisTab: React.FC<AnalysisTabProps> = ({
  refAnalysis,
  evalAnalysis,
  diffStats,
  refError,
  evalError,
}) => {
  const sameKind =
    refAnalysis && evalAnalysis && refAnalysis.kind === evalAnalysis.kind;
  const activeKind = refAnalysis?.kind || evalAnalysis?.kind || 'PDD';

  return (
    <div className="h-full overflow-y-auto space-y-4 pr-1 text-sm">
      {/* Main Comparison Table */}
      <div
        className="rounded-lg border p-4"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-base">Beam Data Characterization</h3>
          <div className="flex gap-2 text-xs">
            {refAnalysis && (
              <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-600 font-semibold">
                Ref: {refAnalysis.kind}
              </span>
            )}
            {evalAnalysis && (
              <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 font-semibold">
                Eval: {evalAnalysis.kind}
              </span>
            )}
          </div>
        </div>

        {refError && <p className="text-xs text-rose-500 mb-2">Reference: {refError}</p>}
        {evalError && <p className="text-xs text-rose-500 mb-2">Evaluation: {evalError}</p>}

        {!refAnalysis && !evalAnalysis ? (
          <p className="text-xs opacity-60 italic">
            Load Reference or Evaluation data to inspect PDD (dmax, R50, D10) or Profile (FWHM, Flatness, Symmetry, Penumbra) metrics.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-color)' }}>
                  <th className="text-left py-2 px-2 font-semibold">Parameter</th>
                  {refAnalysis && <th className="text-right py-2 px-2 font-semibold text-blue-600">Reference</th>}
                  {evalAnalysis && (sameKind || !refAnalysis) && (
                    <th className="text-right py-2 px-2 font-semibold text-rose-600">Evaluation</th>
                  )}
                  {sameKind && <th className="text-right py-2 px-2 font-semibold">Eval − Ref</th>}
                  <th className="text-left py-2 px-2 font-semibold opacity-70">Unit</th>
                </tr>
              </thead>
              <tbody>
                {(refAnalysis || evalAnalysis)!.metrics.map((m, i) => {
                  const rv = refAnalysis?.metrics[i]?.value;
                  const ev = sameKind
                    ? evalAnalysis?.metrics[i]?.value
                    : !refAnalysis
                    ? evalAnalysis?.metrics[i]?.value
                    : undefined;
                  const delta =
                    rv !== undefined && ev !== undefined && !Number.isNaN(rv) && !Number.isNaN(ev)
                      ? ev - rv
                      : null;

                  return (
                    <tr
                      key={m.label}
                      className="border-b last:border-0 hover:bg-slate-500/5"
                      style={{ borderColor: 'var(--border-color)' }}
                    >
                      <td className="py-1.5 px-2 font-medium">{m.label}</td>
                      {refAnalysis && (
                        <td className="py-1.5 px-2 text-right tabular-nums">
                          {rv === undefined || Number.isNaN(rv) ? '–' : rv.toFixed(3)}
                        </td>
                      )}
                      {evalAnalysis && (sameKind || !refAnalysis) && (
                        <td className="py-1.5 px-2 text-right tabular-nums">
                          {ev === undefined || Number.isNaN(ev) ? '–' : ev.toFixed(3)}
                        </td>
                      )}
                      {sameKind && (
                        <td className="py-1.5 px-2 text-right tabular-nums font-semibold">
                          {delta === null ? '–' : `${delta >= 0 ? '+' : ''}${delta.toFixed(3)}`}
                        </td>
                      )}
                      <td className="py-1.5 px-2 opacity-70">{m.unit}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {refAnalysis && evalAnalysis && !sameKind && (
          <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
            <h4 className="font-semibold text-xs mb-2 text-rose-600">
              Evaluation ({evalAnalysis.kind}) — Separate Table
            </h4>
            <table className="w-full text-xs border-collapse">
              <tbody>
                {evalAnalysis.metrics.map((m) => (
                  <tr key={m.label} className="border-b" style={{ borderColor: 'var(--border-color)' }}>
                    <td className="py-1 px-2">{m.label}</td>
                    <td className="py-1 px-2 text-right tabular-nums">
                      {Number.isNaN(m.value) ? '–' : m.value.toFixed(3)}
                    </td>
                    <td className="py-1 px-2 opacity-70">{m.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dose Difference Summary */}
      {diffStats && (
        <div
          className="rounded-lg border p-4"
          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
        >
          <h4 className="font-bold text-sm mb-2">Dose Difference Summary (Eval − Ref, % of Ref max)</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-2.5 rounded border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}>
              <div className="opacity-70">Mean Δ</div>
              <div className="text-base font-bold tabular-nums">
                {diffStats.meanPct >= 0 ? '+' : ''}
                {diffStats.meanPct.toFixed(3)}%
              </div>
            </div>
            <div className="p-2.5 rounded border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}>
              <div className="opacity-70">Mean |Δ|</div>
              <div className="text-base font-bold tabular-nums">{diffStats.meanAbsPct.toFixed(3)}%</div>
            </div>
            <div className="p-2.5 rounded border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}>
              <div className="opacity-70">Max |Δ|</div>
              <div className="text-base font-bold tabular-nums">
                {diffStats.maxAbsPct.toFixed(3)}%{' '}
                <span className="text-[11px] font-normal opacity-75">@ {diffStats.maxAbsPosMm.toFixed(1)} mm</span>
              </div>
            </div>
            <div className="p-2.5 rounded border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}>
              <div className="opacity-70">RMS Error</div>
              <div className="text-base font-bold tabular-nums">{diffStats.rmsPct.toFixed(3)}%</div>
            </div>
          </div>
        </div>
      )}

      {/* Mathematical Models (KaTeX) & Inline SVG Diagrams */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          className="rounded-lg border p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
        >
          <h4 className="font-bold text-sm">Gamma Index Formulation (Low et al., 1998)</h4>
          <div className="p-2.5 rounded border overflow-x-auto" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}>
            <KatexFormula
              displayMode
              tex="\gamma(\mathbf{r}_r) = \min_{\mathbf{r}_e} \sqrt{ \left(\frac{|\mathbf{r}_e - \mathbf{r}_r|}{\Delta d}\right)^2 + \left(\frac{D_e(\mathbf{r}_e) - D_r(\mathbf{r}_r)}{\Delta D}\right)^2 }"
            />
          </div>
          <div className="text-xs space-y-1 opacity-85">
            <div>
              <strong>Global:</strong>{' '}
              <KatexFormula tex="\Delta D = \frac{\text{DD\%}}{100} \cdot D_{r,\max}" />
              {'  |  '}
              <strong>Local:</strong>{' '}
              <KatexFormula tex="\Delta D = \frac{\text{DD\%}}{100} \cdot D_r(\mathbf{r}_r)" />
            </div>
            <div>
              <strong>Flatness:</strong>{' '}
              <KatexFormula tex="F = \frac{D_{\max} - D_{\min}}{D_{\max} + D_{\min}} \times 100\%" />
              {'  |  '}
              <strong>Symmetry (Area):</strong>{' '}
              <KatexFormula tex="S = \frac{|A_L - A_R|}{A_L + A_R} \times 100\%" />
            </div>
          </div>
          <GammaGeometrySvg />
        </div>

        <div
          className="rounded-lg border p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
        >
          <h4 className="font-bold text-sm">
            {activeKind === 'PDD' ? 'PDD Dosimetric Parameters' : 'Beam Profile Parameters'}
          </h4>
          <BeamMetricsSvg kind={activeKind} />
          <p className="text-xs opacity-75 leading-relaxed">
            {activeKind === 'PDD'
              ? 'dmax is determined via local quadratic regression around the 97% peak region on a PCHIP-interpolated 0.05 mm grid for noise resilience. R90, R80, and R50 mark downstream depths.'
              : 'Field edges are located at 50% of CAX dose. Flatness and Symmetry are evaluated within the central 80% of the nominal FWHM; Penumbra measures the lateral 80%–20% falloff.'}
          </p>
        </div>
      </div>
    </div>
  );
};
