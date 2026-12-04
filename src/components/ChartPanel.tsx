import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import type { ChartConfiguration, Plugin } from 'chart.js';
import { ZoomIn, ZoomOut, RotateCcw, Download } from 'lucide-react';
import type {
  GammaResult,
  KeyMark,
  PlotDisplaySettings,
  PlotThemeId,
  PublicationExportOptions,
} from '../types/gamma';
import { PLOT_THEMES } from '../utils/themes';
import { downloadDataUrl, downloadTextFile } from '../utils/platformBridge';

export type ChartTabKind = 'input' | 'gamma' | 'diff' | 'hist';

export interface ChartPanelHandle {
  getAxisLimits: () => { xMin: number; xMax: number; yMin: number; yMax: number } | null;
  exportPublication: (opts: PublicationExportOptions, filenameBase: string) => void;
  quickSavePng: (filename: string) => void;
}

interface ChartPanelProps {
  kind: ChartTabKind;
  refPos: number[] | null;
  refDose: number[] | null;
  evalPos: number[] | null;
  evalDose: number[] | null;
  gammaResult: GammaResult | null;
  xLabel: string;
  yLabel: string;
  criteriaLabel: string;
  posRange: [number, number] | null;
  refMarks: KeyMark[];
  evalMarks: KeyMark[];
  display: PlotDisplaySettings;
  plotTheme: PlotThemeId;
  onDisplayChange?: (next: PlotDisplaySettings) => void;
}

export const ChartPanel = React.forwardRef<ChartPanelHandle, ChartPanelProps>(
  (
    {
      kind,
      refPos,
      refDose,
      evalPos,
      evalDose,
      gammaResult,
      xLabel,
      yLabel,
      criteriaLabel,
      posRange,
      refMarks,
      evalMarks,
      display,
      plotTheme,
      onDisplayChange,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const chartRef = useRef<Chart | null>(null);
    const [zoomRange, setZoomRange] = useState<[number, number] | null>(null);
    const [dragStartX, setDragStartX] = useState<number | null>(null);
    const [dragCurX, setDragCurX] = useState<number | null>(null);

    const pt = PLOT_THEMES[plotTheme];

    const buildConfig = (
      overrideTheme?: PlotThemeId,
      options?: { hideTitle?: boolean; transparent?: boolean; hideMarks?: boolean; exporting?: boolean; panelLabel?: string }
    ): ChartConfiguration => {
      const theme = PLOT_THEMES[overrideTheme ?? plotTheme];
      const isExp = Boolean(options?.exporting);
      const showGrid = isExp ? theme.showGridDefault : display.showGrid;
      const fontSpec = { family: theme.fontFamily, size: isExp ? 11 : theme.fontSize };

      // Custom plugin for publication box border, range shading, key marks, gamma=1 line
      const overlayPlugin: Plugin = {
        id: 'gammaOverlay',
        beforeDraw: (chart) => {
          const { ctx, chartArea } = chart;
          ctx.save();
          if (!options?.transparent) {
            ctx.fillStyle = theme.bgColor;
            ctx.fillRect(0, 0, chart.width, chart.height);
          }
          if (
            (kind === 'input' || kind === 'gamma') &&
            posRange &&
            posRange[0] < posRange[1] &&
            chartArea
          ) {
            const xScale = chart.scales.x;
            const x0 = Math.max(chartArea.left, xScale.getPixelForValue(posRange[0]));
            const x1 = Math.min(chartArea.right, xScale.getPixelForValue(posRange[1]));
            if (x1 > x0) {
              ctx.fillStyle = 'rgba(34, 197, 94, 0.08)';
              ctx.fillRect(x0, chartArea.top, x1 - x0, chartArea.bottom - chartArea.top);
            }
          }
          ctx.restore();
        },
        afterDatasetsDraw: (chart) => {
          const { ctx, chartArea } = chart;
          if (!chartArea) return;
          ctx.save();

          // Box border for journal publication
          if (theme.boxBorder) {
            ctx.strokeStyle = theme.axisColor;
            ctx.lineWidth = isExp ? 1.1 : 1.0;
            ctx.strokeRect(
              chartArea.left,
              chartArea.top,
              chartArea.right - chartArea.left,
              chartArea.bottom - chartArea.top
            );
          }

          // Panel label e.g. (a)
          if (options?.panelLabel) {
            ctx.fillStyle = theme.textColor;
            ctx.font = `bold ${isExp ? 13 : 14}px ${theme.fontFamily}`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(options.panelLabel, 8, 8);
          }

          // Input key-point marks
          if (kind === 'input' && display.showKeyMarks && !options?.hideMarks) {
            const xScale = chart.scales.x;
            const drawMarks = (marks: KeyMark[], color: string, showLab: boolean) => {
              for (const m of marks) {
                if (Number.isNaN(m.x)) continue;
                const px = xScale.getPixelForValue(m.x);
                if (px < chartArea.left || px > chartArea.right) continue;
                ctx.save();
                ctx.strokeStyle = color;
                ctx.globalAlpha = 0.65;
                ctx.setLineDash([3, 3]);
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(px, chartArea.top);
                ctx.lineTo(px, chartArea.bottom);
                ctx.stroke();
                if (showLab) {
                  ctx.globalAlpha = 0.9;
                  ctx.fillStyle = color;
                  ctx.font = `600 10px ${theme.fontFamily}`;
                  ctx.translate(px + 3, chartArea.top + 6);
                  ctx.rotate(Math.PI / 2);
                  ctx.fillText(`${m.label} (${m.x.toFixed(1)})`, 0, 0);
                }
                ctx.restore();
              }
            };
            if (display.showRef) drawMarks(refMarks, theme.refColor, display.showRefLabel);
            if (display.showEval) drawMarks(evalMarks, theme.evalColor, display.showEvalLabel);
          }

          // Gamma = 1 line & gamma max annotation
          if (kind === 'gamma' && gammaResult) {
            const yScale = chart.scales.y;
            const xScale = chart.scales.x;
            const y1 = yScale.getPixelForValue(1.0);
            if (y1 >= chartArea.top && y1 <= chartArea.bottom) {
              ctx.save();
              ctx.strokeStyle = theme.limitColor;
              ctx.lineWidth = 1.8;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              ctx.moveTo(chartArea.left, y1);
              ctx.lineTo(chartArea.right, y1);
              ctx.stroke();
              ctx.fillStyle = theme.limitColor;
              ctx.font = `bold 11px ${theme.fontFamily}`;
              ctx.textAlign = 'right';
              ctx.fillText('γ = 1.0', chartArea.right - 6, y1 - 5);
              ctx.restore();
            }

            // Annotate gamma max
            const pxMax = xScale.getPixelForValue(gammaResult.stats.maxPosMm);
            const pyMax = yScale.getPixelForValue(gammaResult.stats.max);
            if (
              pxMax >= chartArea.left &&
              pxMax <= chartArea.right &&
              pyMax >= chartArea.top &&
              pyMax <= chartArea.bottom
            ) {
              ctx.save();
              ctx.fillStyle = theme.textColor;
              ctx.font = `600 11px ${theme.fontFamily}`;
              const alignRight = pxMax > (chartArea.left + chartArea.right) / 2;
              ctx.textAlign = alignRight ? 'right' : 'left';
              const dx = alignRight ? -8 : 8;
              ctx.fillText(
                `γmax ${gammaResult.stats.max.toFixed(2)} @ ${gammaResult.stats.maxPosMm.toFixed(1)} mm`,
                pxMax + dx,
                Math.max(chartArea.top + 14, pyMax - 6)
              );
              ctx.restore();
            }
          }

          // Dose diff 0 line
          if (kind === 'diff') {
            const yScale = chart.scales.y;
            const y0 = yScale.getPixelForValue(0);
            if (y0 >= chartArea.top && y0 <= chartArea.bottom) {
              ctx.save();
              ctx.strokeStyle = theme.axisColor;
              ctx.lineWidth = 1;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.moveTo(chartArea.left, y0);
              ctx.lineTo(chartArea.right, y0);
              ctx.stroke();
              ctx.restore();
            }
          }

          ctx.restore();
        },
      };

      const commonScales = (xTitle: string, yTitle: string, xMin?: number, xMax?: number, yMin?: number, yMax?: number) => ({
        x: {
          type: 'linear' as const,
          min: xMin,
          max: xMax,
          title: {
            display: true,
            text: xTitle,
            color: theme.textColor,
            font: { family: theme.fontFamily, size: theme.labelSize, weight: theme.journal ? 'normal' as const : 'bold' as const },
          },
          ticks: {
            color: theme.textColor,
            font: fontSpec,
            padding: theme.tickDirection === 'in' ? 6 : 4,
          },
          grid: {
            display: showGrid,
            color: theme.gridColor,
            tickLength: theme.tickDirection === 'in' ? -5 : 5,
            tickColor: theme.axisColor,
          },
          border: { color: theme.axisColor },
        },
        y: {
          min: yMin,
          max: yMax,
          title: {
            display: true,
            text: yTitle,
            color: theme.textColor,
            font: { family: theme.fontFamily, size: theme.labelSize, weight: theme.journal ? 'normal' as const : 'bold' as const },
          },
          ticks: {
            color: theme.textColor,
            font: fontSpec,
            padding: theme.tickDirection === 'in' ? 6 : 4,
          },
          grid: {
            display: showGrid,
            color: theme.gridColor,
            tickLength: theme.tickDirection === 'in' ? -5 : 5,
            tickColor: theme.axisColor,
          },
          border: { color: theme.axisColor },
        },
      });

      // 1. INPUT DATA CHART
      if (kind === 'input') {
        const datasets: any[] = [];
        const ptRad = display.showMarkers ? theme.pointRadius : 0;
        const markEvery = (len: number) => (isExp && len > 60 ? Math.max(1, Math.floor(len / 40)) : 1);

        if (refPos && refDose && display.showRef) {
          const step = markEvery(refPos.length);
          datasets.push({
            label: display.showRefLabel ? 'Reference' : '',
            data: refPos.map((x, i) => ({ x, y: refDose[i] })),
            borderColor: theme.refColor,
            backgroundColor: theme.refColor,
            borderWidth: theme.lineWidth,
            borderDash: theme.refDash,
            pointStyle: theme.refPointStyle,
            pointRadius: refPos.map((_, i) => (i % step === 0 ? ptRad : 0)),
            pointHoverRadius: 5,
            tension: 0.1,
            showLine: true,
          });
        }
        if (evalPos && evalDose && display.showEval) {
          const step = markEvery(evalPos.length);
          datasets.push({
            label: display.showEvalLabel ? 'Evaluation' : '',
            data: evalPos.map((x, i) => ({ x, y: evalDose[i] })),
            borderColor: theme.evalColor,
            backgroundColor: theme.evalHollow ? '#ffffff' : theme.evalColor,
            borderWidth: theme.lineWidth,
            borderDash: theme.evalDash,
            pointStyle: theme.evalPointStyle,
            pointRadius: evalPos.map((_, i) => (i % step === 0 ? ptRad : 0)),
            pointBorderColor: theme.evalColor,
            pointBorderWidth: 1.5,
            pointHoverRadius: 5,
            tension: 0.1,
            showLine: true,
          });
        }

        const xMin = zoomRange ? zoomRange[0] : display.manualAxis && display.xMin < display.xMax ? display.xMin : undefined;
        const xMax = zoomRange ? zoomRange[1] : display.manualAxis && display.xMin < display.xMax ? display.xMax : undefined;
        const yMin = display.manualAxis && display.yMin < display.yMax ? display.yMin : undefined;
        const yMax = display.manualAxis && display.yMin < display.yMax ? display.yMax : undefined;

        const hasLegend =
          (display.showRef && display.showRefLabel && !!refPos) ||
          (display.showEval && display.showEvalLabel && !!evalPos);

        return {
          type: 'scatter',
          data: { datasets },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: {
              title: {
                display: !options?.hideTitle,
                text: 'Input Beam Data Comparison',
                color: theme.textColor,
                font: { family: theme.fontFamily, size: theme.titleSize, weight: theme.journal ? 'normal' : 'bold' },
              },
              legend: {
                display: hasLegend,
                labels: {
                  color: theme.textColor,
                  font: fontSpec,
                  usePointStyle: true,
                  filter: (item) => Boolean(item.text),
                },
              },
              tooltip: {
                mode: 'nearest',
                intersect: false,
              },
            },
            scales: commonScales(xLabel, yLabel, xMin, xMax, yMin, yMax),
          },
          plugins: [overlayPlugin],
        };
      }

      // 2. GAMMA INDEX CHART
      if (kind === 'gamma') {
        const pts: { x: number; y: number }[] = [];
        const ptColors: string[] = [];
        const refOverlay: { x: number; y: number }[] = [];

        if (gammaResult) {
          gammaResult.refPos.forEach((x, i) => {
            refOverlay.push({ x, y: gammaResult.refDose[i] });
            const g = gammaResult.gammaValues[i];
            if (g !== null && !Number.isNaN(g)) {
              pts.push({ x, y: g });
              ptColors.push(g <= 1.0 ? theme.passColor : theme.failColor);
            }
          });
        }

        const xMin = zoomRange ? zoomRange[0] : undefined;
        const xMax = zoomRange ? zoomRange[1] : undefined;

        return {
          type: 'scatter',
          data: {
            datasets: [
              {
                label: 'Gamma Index (γ)',
                data: pts,
                borderColor: theme.textColor,
                borderWidth: 1.0,
                backgroundColor: ptColors,
                pointBackgroundColor: ptColors,
                pointBorderColor: ptColors,
                pointRadius: isExp ? 2.5 : 3.5,
                showLine: true,
                yAxisID: 'y',
              },
              {
                label: 'Reference Dose (context)',
                data: refOverlay,
                borderColor: theme.refColor,
                backgroundColor: 'transparent',
                borderWidth: 1.2,
                pointRadius: 0,
                showLine: true,
                yAxisID: 'y2',
                borderDash: [2, 2],
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: {
              title: {
                display: !options?.hideTitle,
                text: gammaResult
                  ? `Gamma Index (${criteriaLabel}) — Pass Rate: ${gammaResult.passRate.toFixed(2)}%`
                  : 'Gamma Index',
                color: theme.textColor,
                font: { family: theme.fontFamily, size: theme.titleSize, weight: theme.journal ? 'normal' : 'bold' },
              },
              legend: {
                labels: { color: theme.textColor, font: fontSpec, usePointStyle: true },
              },
            },
            scales: {
              ...commonScales(xLabel, 'Gamma Index (γ)', xMin, xMax, 0, undefined),
              y2: {
                position: 'right' as const,
                title: {
                  display: true,
                  text: 'Reference Dose',
                  color: theme.refColor,
                  font: { family: theme.fontFamily, size: theme.labelSize - 1 },
                },
                ticks: { color: theme.refColor, font: fontSpec },
                grid: { drawOnChartArea: false },
              },
            },
          },
          plugins: [overlayPlugin],
        };
      }

      // 3. DOSE DIFFERENCE CHART
      if (kind === 'diff') {
        const pts = gammaResult
          ? gammaResult.refPos.map((x, i) => ({ x, y: gammaResult.doseDiff[i] }))
          : [];
        const xMin = zoomRange ? zoomRange[0] : undefined;
        const xMax = zoomRange ? zoomRange[1] : undefined;

        return {
          type: 'scatter',
          data: {
            datasets: [
              {
                label: 'Dose Difference (Eval − Ref)',
                data: pts,
                borderColor: theme.refColor,
                backgroundColor: theme.refColor,
                borderWidth: theme.lineWidth,
                pointRadius: 0,
                showLine: true,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: {
              title: {
                display: !options?.hideTitle,
                text: 'Dose Difference (Evaluation − Reference)',
                color: theme.textColor,
                font: { family: theme.fontFamily, size: theme.titleSize, weight: theme.journal ? 'normal' : 'bold' },
              },
              legend: { labels: { color: theme.textColor, font: fontSpec } },
            },
            scales: commonScales(xLabel, 'Dose Difference', xMin, xMax),
          },
          plugins: [overlayPlugin],
        };
      }

      // 4. GAMMA HISTOGRAM
      const validG = gammaResult
        ? (gammaResult.gammaValues.filter((v) => v !== null && !Number.isNaN(v)) as number[])
        : [];
      const maxG = validG.length > 0 ? Math.max(2.2, Math.ceil(Math.max(...validG) * 10) / 10 + 0.1) : 2.0;
      const step = 0.1;
      const numBins = Math.min(60, Math.ceil(maxG / step));
      const labels: string[] = [];
      const counts = new Array<number>(numBins).fill(0);
      const barColors: string[] = [];

      for (let b = 0; b < numBins; b++) {
        const lo = b * step;
        labels.push(`${lo.toFixed(1)}`);
        barColors.push(lo < 1.0 ? theme.passColor : theme.failColor);
      }
      for (const g of validG) {
        const idx = Math.min(numBins - 1, Math.max(0, Math.floor(g / step)));
        counts[idx]++;
      }

      return {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Point Count',
              data: counts,
              backgroundColor: barColors,
              borderColor: theme.bgColor,
              borderWidth: 1,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: {
            title: {
              display: !options?.hideTitle,
              text: gammaResult
                ? `Gamma Distribution — Pass Rate: ${gammaResult.passRate.toFixed(1)}%`
                : 'Gamma Histogram',
              color: theme.textColor,
              font: { family: theme.fontFamily, size: theme.titleSize, weight: theme.journal ? 'normal' : 'bold' },
            },
            legend: { display: false },
          },
          scales: {
            x: {
              title: {
                display: true,
                text: 'Gamma Index (γ) bin lower bound',
                color: theme.textColor,
                font: { family: theme.fontFamily, size: theme.labelSize },
              },
              ticks: { color: theme.textColor, font: fontSpec },
              grid: { display: false },
              border: { color: theme.axisColor },
            },
            y: {
              beginAtZero: true,
              title: {
                display: true,
                text: 'Count',
                color: theme.textColor,
                font: { family: theme.fontFamily, size: theme.labelSize },
              },
              ticks: { color: theme.textColor, font: fontSpec },
              grid: { display: showGrid, color: theme.gridColor },
              border: { color: theme.axisColor },
            },
          },
        },
        plugins: [overlayPlugin],
      };
    };

    useEffect(() => {
      if (!canvasRef.current) return;
      if (chartRef.current) {
        chartRef.current.destroy();
      }
      const cfg = buildConfig();
      chartRef.current = new Chart(canvasRef.current, cfg);
      return () => {
        chartRef.current?.destroy();
        chartRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      kind,
      refPos,
      refDose,
      evalPos,
      evalDose,
      gammaResult,
      xLabel,
      yLabel,
      criteriaLabel,
      posRange,
      refMarks,
      evalMarks,
      display,
      plotTheme,
      zoomRange,
    ]);

    useImperativeHandle(ref, () => ({
      getAxisLimits: () => {
        const ch = chartRef.current;
        if (!ch || !ch.scales?.x || !ch.scales?.y) return null;
        return {
          xMin: Math.round(ch.scales.x.min * 100) / 100,
          xMax: Math.round(ch.scales.x.max * 100) / 100,
          yMin: Math.round(ch.scales.y.min * 100) / 100,
          yMax: Math.round(ch.scales.y.max * 100) / 100,
        };
      },
      quickSavePng: (filename: string) => {
        if (!chartRef.current) return;
        downloadDataUrl(filename, chartRef.current.toBase64Image('image/png', 1.0));
      },
      exportPublication: (opts: PublicationExportOptions, filenameBase: string) => {
        const widthMm =
          opts.widthPreset === 'custom' ? opts.customWidthMm : parseFloat(opts.widthPreset);
        const wIn = widthMm / 25.4;
        const hIn = wIn * opts.aspectRatio;
        const pxW = Math.round(wIn * opts.dpi);
        const pxH = Math.round(hIn * opts.dpi);

        const offCanvas = document.createElement('canvas');
        offCanvas.width = pxW;
        offCanvas.height = pxH;
        const ctx = offCanvas.getContext('2d');
        if (!ctx) return;

        // Scale font sizes appropriately for DPI (base 96 dpi -> opts.dpi)
        const scale = opts.dpi / 150;
        ctx.save();
        const themeToUse = opts.themeId === 'current' ? plotTheme : opts.themeId;
        const cfg = buildConfig(themeToUse, {
          hideTitle: !opts.includeTitle,
          transparent: opts.transparentBg,
          hideMarks: !opts.includeMarks,
          exporting: true,
          panelLabel: opts.panelLabel.trim() || undefined,
        });

        // Render Chart.js onto offscreen canvas at logical size scaled for crispness
        const logicalW = Math.round(wIn * 150);
        const logicalH = Math.round(hIn * 150);
        offCanvas.width = logicalW * scale;
        offCanvas.height = logicalH * scale;

        const tmp = new Chart(offCanvas, {
          ...cfg,
          options: {
            ...cfg.options,
            responsive: false,
            devicePixelRatio: scale,
          },
        });
        tmp.resize(logicalW, logicalH);
        tmp.update('none');

        if (opts.format === 'svg') {
          // Wrap high-res raster inside scalable SVG container with physical mm dimensions
          const pngData = offCanvas.toDataURL('image/png', 1.0);
          const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${widthMm}mm" height="${(widthMm * opts.aspectRatio).toFixed(2)}mm" viewBox="0 0 ${logicalW} ${logicalH}">
  <image href="${pngData}" x="0" y="0" width="${logicalW}" height="${logicalH}" />
</svg>`;
          downloadTextFile(`${filenameBase}.svg`, svg, 'image/svg+xml;charset=utf-8');
        } else {
          downloadDataUrl(`${filenameBase}.png`, offCanvas.toDataURL('image/png', 1.0));
        }
        tmp.destroy();
      },
    }));

    // Mouse drag-to-zoom on X axis (scatter charts)
    const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (kind === 'hist') return;
      const rect = e.currentTarget.getBoundingClientRect();
      setDragStartX(e.clientX - rect.left);
      setDragCurX(e.clientX - rect.left);
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (dragStartX === null) return;
      const rect = e.currentTarget.getBoundingClientRect();
      setDragCurX(e.clientX - rect.left);
    };

    const handleMouseUp = () => {
      if (dragStartX !== null && dragCurX !== null && chartRef.current) {
        const diff = Math.abs(dragCurX - dragStartX);
        if (diff > 12) {
          const xScale = chartRef.current.scales.x;
          const v1 = xScale.getValueForPixel(Math.min(dragStartX, dragCurX));
          const v2 = xScale.getValueForPixel(Math.max(dragStartX, dragCurX));
          if (v1 !== undefined && v2 !== undefined && v2 > v1) {
            setZoomRange([v1, v2]);
            if (kind === 'input' && onDisplayChange && display.manualAxis) {
              onDisplayChange({ ...display, xMin: Math.round(v1 * 10) / 10, xMax: Math.round(v2 * 10) / 10 });
            }
          }
        }
      }
      setDragStartX(null);
      setDragCurX(null);
    };

    const handleZoomBtn = (factor: number) => {
      const ch = chartRef.current;
      if (!ch || !ch.scales?.x || kind === 'hist') return;
      const min = ch.scales.x.min;
      const max = ch.scales.x.max;
      const center = 0.5 * (min + max);
      const half = 0.5 * (max - min) * factor;
      setZoomRange([center - half, center + half]);
    };

    return (
      <div className="flex flex-col h-full gap-2">
        {/* Mini chart toolbar */}
        <div className="flex items-center justify-between text-xs px-1">
          <div className="flex items-center gap-1.5">
            {kind !== 'hist' && (
              <>
                <button
                  type="button"
                  onClick={() => handleZoomBtn(0.7)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border hover:opacity-80"
                  style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
                >
                  <ZoomIn className="w-3.5 h-3.5" /> Zoom In
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomBtn(1.4)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border hover:opacity-80"
                  style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
                >
                  <ZoomOut className="w-3.5 h-3.5" /> Zoom Out
                </button>
                <button
                  type="button"
                  onClick={() => setZoomRange(null)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border hover:opacity-80"
                  style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset View
                </button>
                <span className="text-[11px] opacity-60 ml-2 hidden sm:inline">
                  Tip: Drag horizontally on plot to zoom
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (chartRef.current) {
                downloadDataUrl(`${kind}_plot.png`, chartRef.current.toBase64Image('image/png', 1.0));
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border font-medium hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
          >
            <Download className="w-3.5 h-3.5" /> Save PNG
          </button>
        </div>

        {/* Canvas container */}
        <div
          className="relative flex-1 min-h-[340px] rounded-lg border p-2 overflow-hidden"
          style={{
            backgroundColor: pt.bgColor,
            borderColor: 'var(--border-color)',
          }}
        >
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => {
              setDragStartX(null);
              setDragCurX(null);
            }}
            className="w-full h-full cursor-crosshair"
          />
          {dragStartX !== null && dragCurX !== null && Math.abs(dragCurX - dragStartX) > 4 && (
            <div
              className="absolute top-2 bottom-2 bg-sky-500/15 border-x border-sky-500 pointer-events-none"
              style={{
                left: Math.min(dragStartX, dragCurX),
                width: Math.abs(dragCurX - dragStartX),
              }}
            />
          )}
        </div>
      </div>
    );
  }
);

ChartPanel.displayName = 'ChartPanel';
