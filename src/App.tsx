import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Database,
  Upload,
  Play,
  Download,
  Trash2,
  ArrowLeftRight,
  Wand2,
  RotateCcw,
  BarChart3,
  FileImage,
  Copy,
  Check,
  Sparkles,
  Sun,
  Monitor,
  Activity,
  Target,
  TrendingDown,
  BarChart2,
  FlaskConical,
  X,
  LogIn,
  LogOut,
  History,
  CloudUpload,
  UserCheck,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './utils/supabaseClient';
import { AuthModal } from './components/modals/AuthModal';
import { QaHistoryModal } from './components/modals/QaHistoryModal';
import aglBuiltinRaw from './data/aglBuiltin.json';
import type {
  AglEntry,
  CurveData,
  GammaResult,
  GuiThemeId,
  IbaMeasurement,
  MonacoBeam,
  PlotDisplaySettings,
  PlotThemeId,
  PublicationExportOptions,
} from './types/gamma';
import {
  analyzePDD,
  analyzeProfile,
  autoAlignShift,
  computeDoseDiffStats,
  computeGamma1D,
  computeMultiCriteria,
  detectDataKind,
  type MultiCriteriaRow,
} from './utils/gammaEngine';
import {
  getDicomModality,
  getReferencedBeamNumber,
  parseExcelWorkbook,
  parseIbaAsc,
  parseMonacoPlan,
  parseTxtFile,
  type GenericExcelSheet,
} from './utils/fileParsers';
import { GUI_THEMES, PLOT_THEMES } from './utils/themes';
import { downloadTextFile, isTauriRuntime } from './utils/platformBridge';
import { BrandLogo } from './components/InlineDiagrams';
import { ChartPanel, type ChartPanelHandle, type ChartTabKind } from './components/ChartPanel';
import { PlotControlsBar } from './components/PlotControlsBar';
import { AnalysisTab } from './components/AnalysisTab';
import { AglLibraryModal } from './components/modals/AglLibraryModal';
import { IbaSelectorModal } from './components/modals/IbaSelectorModal';
import { MonacoDicomModal, type LoadedDicomFile } from './components/modals/MonacoDicomModal';
import { ExcelSelectorModal } from './components/modals/ExcelSelectorModal';
import { MultiCriteriaModal } from './components/modals/MultiCriteriaModal';
import { PublicationExportModal } from './components/modals/PublicationExportModal';

const BUILTIN_AGL: AglEntry[] = (aglBuiltinRaw as { entries: AglEntry[] }).entries;

type ActiveTab = ChartTabKind | 'analysis';

export function App() {
  // ---------------- Themes ----------------
  const [guiTheme, setGuiTheme] = useState<GuiThemeId>(
    () => (localStorage.getItem('gi_gui_theme') as GuiThemeId) || 'light'
  );
  const [plotTheme, setPlotTheme] = useState<PlotThemeId>(
    () => (localStorage.getItem('gi_plot_theme') as PlotThemeId) || 'default'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', guiTheme);
    localStorage.setItem('gi_gui_theme', guiTheme);
  }, [guiTheme]);

  useEffect(() => {
    localStorage.setItem('gi_plot_theme', plotTheme);
  }, [plotTheme]);

  // ---------------- Data State ----------------
  const [refData, setRefData] = useState<CurveData | null>(null);
  const [evalData, setEvalData] = useState<CurveData | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>(
    'Ready — Load Reference & Evaluation data, or open the AGL Reference Library.'
  );

  // Custom imported AGL entries stored in localStorage
  const [customAgl, setCustomAgl] = useState<AglEntry[]>(() => {
    try {
      const raw = localStorage.getItem('gi_custom_agl');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const allAglEntries = useMemo(() => {
    const map = new Map<string, AglEntry>();
    for (const e of BUILTIN_AGL) map.set(e.id, e);
    for (const e of customAgl) map.set(e.id, e);
    return Array.from(map.values());
  }, [customAgl]);

  // ---------------- Gamma & Processing Params ----------------
  const [ddTol, setDdTol] = useState(3.0);
  const [dtaTol, setDtaTol] = useState(3.0);
  const [threshold, setThreshold] = useState(10.0);
  const [useGlobal, setUseGlobal] = useState(true);
  const [interpFactor, setInterpFactor] = useState(10);
  const [normaliseMax, setNormaliseMax] = useState(false);
  const [evalShift, setEvalShift] = useState(0.0);
  const [restrictRange, setRestrictRange] = useState(false);
  const [rangeFrom, setRangeFrom] = useState(0.0);
  const [rangeTo, setRangeTo] = useState(300.0);
  const [analysisMode, setAnalysisMode] = useState<'Auto' | 'PDD' | 'Profile'>('Auto');

  // ---------------- Plot Display & Tabs ----------------
  const [activeTab, setActiveTab] = useState<ActiveTab>('input');
  const [plotDisplay, setPlotDisplay] = useState<PlotDisplaySettings>({
    showRef: true,
    showEval: true,
    showRefLabel: true,
    showEvalLabel: true,
    showKeyMarks: true,
    showGrid: true,
    showMarkers: true,
    manualAxis: false,
    xMin: 0,
    xMax: 300,
    yMin: 0,
    yMax: 110,
  });

  // ---------------- Results ----------------
  const [gammaResult, setGammaResult] = useState<GammaResult | null>(null);
  const [copiedRes, setCopiedRes] = useState(false);

  // ---------------- Modals ----------------
  const [aglModalOpen, setAglModalOpen] = useState(false);
  const [aglDefaultRole, setAglDefaultRole] = useState<'ref' | 'eval'>('ref');

  const [ibaModal, setIbaModal] = useState<{
    open: boolean;
    role: 'ref' | 'eval';
    filename: string;
    measurements: IbaMeasurement[];
  }>({ open: false, role: 'ref', filename: '', measurements: [] });

  const [excelModal, setExcelModal] = useState<{
    open: boolean;
    role: 'ref' | 'eval';
    filename: string;
    sheets: GenericExcelSheet[];
  }>({ open: false, role: 'ref', filename: '', sheets: [] });

  const [dicomModal, setDicomModal] = useState<{
    open: boolean;
    role: 'ref' | 'eval';
    planFilename: string;
    beams: MonacoBeam[];
    doseFiles: LoadedDicomFile[];
  }>({ open: false, role: 'ref', planFilename: '', beams: [], doseFiles: [] });

  const [multiModal, setMultiModal] = useState<{
    open: boolean;
    rows: MultiCriteriaRow[];
  }>({ open: false, rows: [] });

  const [pubModalOpen, setPubModalOpen] = useState(false);

  // ---------------- Auth State (Supabase) ----------------
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setAuthUser(data.session?.user ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleSaveCloud = async () => {
    if (!supabase || !authUser) {
      setAuthModalOpen(true);
      return;
    }
    if (!gammaResult) return;
    setSavingCloud(true);
    const { error } = await supabase.from('gamma_history').insert({
      user_id: authUser.id,
      ref_label: `${refData?.meta.file || ''} (${refData?.meta.type || ''})`,
      eval_label: `${evalData?.meta.file || ''} (${evalData?.meta.type || ''})`,
      criteria: `${ddTol.toFixed(1)}% / ${dtaTol.toFixed(1)}mm (${useGlobal ? 'Global' : 'Local'})`,
      pass_rate: gammaResult.passRate,
      gamma_mean: gammaResult.stats.mean,
      gamma_max: gammaResult.stats.max,
      n_total: gammaResult.stats.nTotal,
      n_pass: gammaResult.stats.nPass,
      notes: evalShift !== 0 ? `Shift ${evalShift.toFixed(2)} mm` : null,
    });
    setSavingCloud(false);
    if (error) {
      setStatusMsg(`Cloud save failed: ${error.message}`);
    } else {
      setStatusMsg('QA result saved to your Cloud History!');
    }
  };

  // Refs for file inputs & charts
  const refInputRef = useRef<HTMLInputElement | null>(null);
  const evalInputRef = useRef<HTMLInputElement | null>(null);
  const chartRefs = {
    input: useRef<ChartPanelHandle | null>(null),
    gamma: useRef<ChartPanelHandle | null>(null),
    diff: useRef<ChartPanelHandle | null>(null),
    hist: useRef<ChartPanelHandle | null>(null),
  };

  // ---------------- Processed Curves ----------------
  const processed = useMemo(() => {
    const norm = (dose: number[]) => {
      if (!normaliseMax) return dose;
      const mx = Math.max(...dose);
      return mx > 0 ? dose.map((v) => (v / mx) * 100.0) : dose;
    };
    const rp = refData ? refData.pos : null;
    const rd = refData ? norm(refData.dose) : null;
    const ep = evalData ? evalData.pos.map((x) => x + evalShift) : null;
    const ed = evalData ? norm(evalData.dose) : null;
    return { rp, rd, ep, ed };
  }, [refData, evalData, normaliseMax, evalShift]);

  // ---------------- Beam Analysis ----------------
  const analysis = useMemo(() => {
    let refAn = null;
    let evalAn = null;
    let refErr: string | null = null;
    let evalErr: string | null = null;

    if (processed.rp && processed.rd && refData) {
      const kind = analysisMode === 'Auto' ? detectDataKind(refData.meta, processed.rp) : analysisMode;
      try {
        refAn = kind === 'PDD' ? analyzePDD(processed.rp, processed.rd) : analyzeProfile(processed.rp, processed.rd);
      } catch (e: any) {
        refErr = e?.message || String(e);
      }
    }
    if (processed.ep && processed.ed && evalData) {
      const kind = analysisMode === 'Auto' ? detectDataKind(evalData.meta, processed.ep) : analysisMode;
      try {
        evalAn = kind === 'PDD' ? analyzePDD(processed.ep, processed.ed) : analyzeProfile(processed.ep, processed.ed);
      } catch (e: any) {
        evalErr = e?.message || String(e);
      }
    }
    const diffStats =
      processed.rp && processed.rd && processed.ep && processed.ed
        ? computeDoseDiffStats(processed.rp, processed.rd, processed.ep, processed.ed)
        : null;

    return { refAn, evalAn, refErr, evalErr, diffStats };
  }, [processed, refData, evalData, analysisMode]);

  const xLabel = useMemo(() => {
    const t = `${refData?.meta.type || ''} ${evalData?.meta.type || ''}`;
    if (t.trim()) return t.includes('PDD') ? 'Depth (mm)' : 'Position (mm)';
    return 'Depth / Position (mm)';
  }, [refData, evalData]);

  const yLabel = normaliseMax ? 'Relative Dose (%)' : 'Dose (%)';
  const activeRange: [number, number] | null =
    restrictRange && rangeFrom < rangeTo ? [rangeFrom, rangeTo] : null;

  // ---------------- Load Curve Helper ----------------
  const assignCurve = (role: 'ref' | 'eval', curve: CurveData) => {
    if (role === 'ref') {
      setRefData(curve);
      const minP = Math.min(...curve.pos);
      const maxP = Math.max(...curve.pos);
      setRangeFrom(Math.round(minP * 10) / 10);
      setRangeTo(Math.round(maxP * 10) / 10);
    } else {
      setEvalData(curve);
    }
    setGammaResult(null);
    setActiveTab('input');
    setStatusMsg(
      `${role === 'ref' ? 'Reference' : 'Evaluation'} loaded: ${curve.meta.file} — ${curve.meta.type} (${curve.pos.length} pts)`
    );
  };

  // ---------------- File Ingestion ----------------
  const handleFilesSelected = async (files: File[], role: 'ref' | 'eval') => {
    if (!files.length) return;
    const dcmFiles = files.filter((f) => f.name.toLowerCase().endsWith('.dcm'));
    if (dcmFiles.length > 0) {
      try {
        let planFile: { name: string; beams: MonacoBeam[] } | null = null;
        const doseFiles: LoadedDicomFile[] = [];
        for (const f of dcmFiles) {
          const buf = await f.arrayBuffer();
          const mod = getDicomModality(buf);
          if (mod === 'RTPLAN') {
            planFile = { name: f.name, beams: parseMonacoPlan(buf) };
          } else if (mod === 'RTDOSE') {
            doseFiles.push({
              name: f.name,
              buffer: buf,
              modality: mod,
              refBeamNumber: getReferencedBeamNumber(buf),
            });
          }
        }
        if (planFile) {
          setDicomModal({
            open: true,
            role,
            planFilename: planFile.name,
            beams: planFile.beams,
            doseFiles,
          });
          return;
        } else if (doseFiles.length > 0) {
          setStatusMsg(
            'Selected RTDOSE file(s) without RTPLAN header. Please select the RTPLAN header (.dcm) together with _Bm*.dcm files.'
          );
          return;
        }
      } catch (e: any) {
        setStatusMsg(`DICOM error: ${e?.message || e}`);
        return;
      }
    }

    const file = files[0];
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    try {
      if (ext === 'txt' || ext === 'csv') {
        const text = await file.text();
        assignCurve(role, parseTxtFile(text, file.name));
      } else if (ext === 'asc') {
        const text = await file.text();
        const meas = parseIbaAsc(text);
        setIbaModal({ open: true, role, filename: file.name, measurements: meas });
      } else if (ext === 'xlsx' || ext === 'xls') {
        const buf = await file.arrayBuffer();
        const parsed = parseExcelWorkbook(buf);
        if (parsed.isAglBook) {
          // Import into AGL library and open AGL selector
          handleImportAglEntries(parsed.aglEntries);
          setAglDefaultRole(role);
          setAglModalOpen(true);
          setStatusMsg(`Detected AGL Data Book (${parsed.aglEntries.length} curves) — opened AGL Library.`);
        } else {
          setExcelModal({ open: true, role, filename: file.name, sheets: parsed.sheets });
        }
      } else {
        setStatusMsg(`Unsupported file format: .${ext}`);
      }
    } catch (e: any) {
      setStatusMsg(`Failed to load ${file.name}: ${e?.message || e}`);
    }
  };

  const handleImportAglEntries = (newEntries: AglEntry[]) => {
    setCustomAgl((prev) => {
      const map = new Map<string, AglEntry>();
      for (const e of prev) map.set(e.id, e);
      for (const e of newEntries) map.set(e.id, e);
      const next = Array.from(map.values());
      try {
        localStorage.setItem('gi_custom_agl', JSON.stringify(next));
      } catch {
        // Ignore storage quota if huge
      }
      return next;
    });
  };

  // ---------------- Actions ----------------
  const handleComputeGamma = () => {
    if (!processed.rp || !processed.rd || !processed.ep || !processed.ed) {
      setStatusMsg('Load both Reference and Evaluation curves first.');
      return;
    }
    if (restrictRange && rangeFrom >= rangeTo) {
      setStatusMsg("Range 'From' must be smaller than 'To'.");
      return;
    }
    const res = computeGamma1D(processed.rp, processed.rd, processed.ep, processed.ed, {
      doseTolerance: ddTol,
      dtaTolerance: dtaTol,
      threshold,
      useGlobal,
      interpFactor,
      posRange: activeRange,
    });
    setGammaResult(res);
    setActiveTab('gamma');
    setStatusMsg(`Gamma complete (${ddTol}%/${dtaTol}mm) — Pass Rate: ${res.passRate.toFixed(2)}%`);
  };

  const handleAutoAlign = () => {
    if (!processed.rp || !processed.rd || !evalData) return;
    const ed = normaliseMax
      ? (() => {
          const mx = Math.max(...evalData.dose);
          return mx > 0 ? evalData.dose.map((v) => (v / mx) * 100) : evalData.dose;
        })()
      : evalData.dose;
    const best = autoAlignShift(processed.rp, processed.rd, evalData.pos, ed);
    setEvalShift(best);
    setStatusMsg(`Auto-align found optimal Evaluation shift: ${best.toFixed(2)} mm`);
  };

  const handleSwap = () => {
    setRefData(evalData);
    setEvalData(refData);
    setGammaResult(null);
    setStatusMsg('Swapped Reference and Evaluation curves.');
  };

  const handleClearAll = () => {
    setRefData(null);
    setEvalData(null);
    setGammaResult(null);
    setEvalShift(0);
    setStatusMsg('All data cleared.');
  };

  const handleLoadSamples = (kind: 'PDD' | 'Profile') => {
    if (kind === 'PDD') {
      const pos = Array.from({ length: 61 }, (_, i) => i * 5);
      const refD = pos.map((d) =>
        d < 15
          ? 45 + 55 * Math.sin((d / 15) * (Math.PI / 2))
          : 100 * Math.exp(-0.0042 * (d - 15))
      );
      const evalD = pos.map((d) =>
        d < 15
          ? 46 + 54 * Math.sin((d / 15) * (Math.PI / 2))
          : 100.8 * Math.exp(-0.00425 * (d - 15.6))
      );
      assignCurve('ref', { pos, dose: refD, meta: { source: 'Sample', file: 'sample_6MV_PDD_ref.txt', type: 'PDD 10x10' } });
      assignCurve('eval', { pos, dose: evalD, meta: { source: 'Sample', file: 'sample_6MV_PDD_eval.txt', type: 'PDD 10x10' } });
    } else {
      const pos = Array.from({ length: 121 }, (_, i) => -120 + i * 2);
      const erfApprox = (x: number) => {
        const s = Math.sign(x);
        const a = Math.abs(x);
        const t = 1 / (1 + 0.3275911 * a);
        const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-a * a);
        return s * y;
      };
      const prof = (x: number, shift: number, horn: number) =>
        (0.5 * (erfApprox((x - shift + 50) / 4.2) - erfApprox((x - shift - 50) / 4.2))) *
        (100 + horn * (x / 50) * (x / 50));
      assignCurve('ref', { pos, dose: pos.map((x) => prof(x, 0, 2.0)), meta: { source: 'Sample', file: 'sample_profile_ref.txt', type: 'Crossline 10x10' } });
      assignCurve('eval', { pos, dose: pos.map((x) => prof(x, 0.8, 2.8) * 1.01), meta: { source: 'Sample', file: 'sample_profile_eval.txt', type: 'Crossline 10x10' } });
    }
  };

  const handleMultiCriteria = () => {
    if (!processed.rp || !processed.rd || !processed.ep || !processed.ed) {
      setStatusMsg('Load both Reference and Evaluation curves first.');
      return;
    }
    const rows = computeMultiCriteria(
      processed.rp,
      processed.rd,
      processed.ep,
      processed.ed,
      threshold,
      interpFactor,
      activeRange
    );
    setMultiModal({ open: true, rows });
  };

  const handleExportResults = (csv: boolean) => {
    if (!gammaResult) return;
    const sep = csv ? ',' : '\t';
    const lines = [
      `# Gamma Index Results`,
      `# Reference: ${refData?.meta.file || ''} (${refData?.meta.type || ''})`,
      `# Evaluation: ${evalData?.meta.file || ''} (${evalData?.meta.type || ''}) shift=${evalShift.toFixed(2)}mm`,
      `# Criteria: ${ddTol}% / ${dtaTol}mm (${useGlobal ? 'Global' : 'Local'}), Threshold: ${threshold}%`,
      `# Pass Rate: ${gammaResult.passRate.toFixed(2)}%`,
      `# Position(mm)${sep}Ref_Dose${sep}Gamma${sep}Dose_Diff`,
      ...gammaResult.refPos.map((p, i) => {
        const g = gammaResult.gammaValues[i];
        return `${p.toFixed(3)}${sep}${gammaResult.refDose[i].toFixed(4)}${sep}${g !== null ? g.toFixed(6) : 'NaN'}${sep}${gammaResult.doseDiff[i].toFixed(4)}`;
      }),
    ];
    downloadTextFile(
      csv ? 'gamma_results.csv' : 'gamma_results.txt',
      lines.join('\n'),
      csv ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8'
    );
  };

  const handlePublicationExport = (opts: PublicationExportOptions) => {
    if (opts.scope === 'current') {
      if (activeTab === 'analysis') {
        setStatusMsg('Switch to a plot tab to export a figure.');
        return;
      }
      chartRefs[activeTab].current?.exportPublication(opts, `figure_${activeTab}`);
      setStatusMsg(`Exported publication figure: figure_${activeTab}.${opts.format}`);
    } else {
      (['input', 'gamma', 'diff', 'hist'] as ChartTabKind[]).forEach((k) => {
        if (k === 'input' || gammaResult) {
          chartRefs[k].current?.exportPublication(opts, `figure_${k}`);
        }
      });
      setStatusMsg(`Exported all available publication figures (.${opts.format}).`);
    }
  };

  // ---------------- Drag & Drop on whole window ----------------
  const [dragging, setDragging] = useState(false);

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) {
          handleFilesSelected(files, refData === null ? 'ref' : 'eval');
        }
      }}
    >
      {/* Drag overlay */}
      {dragging && (
        <div className="fixed inset-0 z-50 bg-blue-600/20 backdrop-blur-[2px] border-4 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
          <div className="px-6 py-4 rounded-xl bg-white dark:bg-slate-900 shadow-xl text-sm font-bold">
            Drop .txt, .asc, .xlsx or .dcm files to load into {refData === null ? 'Reference' : 'Evaluation'}
          </div>
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={refInputRef}
        type="file"
        multiple
        accept=".txt,.csv,.asc,.xlsx,.xls,.dcm"
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(Array.from(e.target.files || []), 'ref');
          e.target.value = '';
        }}
      />
      <input
        ref={evalInputRef}
        type="file"
        multiple
        accept=".txt,.csv,.asc,.xlsx,.xls,.dcm"
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(Array.from(e.target.files || []), 'eval');
          e.target.value = '';
        }}
      />

      {/* TOP HEADER / TOOLBAR */}
      <header
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b shrink-0"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center gap-2.5">
          <BrandLogo className="w-8 h-8" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-sm tracking-tight">Gamma Index Calculator</h1>
              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-blue-500/15 text-blue-600">
                v2.0 • {isTauriRuntime() ? 'Tauri Desktop' : 'Web / Tauri-Ready'}
              </span>
            </div>
            <p className="text-[11px] opacity-65">1-D Dosimetry QA • IBA ASC • Elekta AGL • Monaco DICOM</p>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setAglDefaultRole('ref');
              setAglModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 shadow-sm transition"
          >
            <Database className="w-3.5 h-3.5" /> AGL Library ({allAglEntries.length})
          </button>

          <button
            type="button"
            onClick={() => handleLoadSamples('PDD')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Sample PDD
          </button>

          <button
            type="button"
            onClick={() => handleLoadSamples('Profile')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-500" /> Sample Profile
          </button>

          <button
            type="button"
            onClick={() => setPubModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            <FileImage className="w-3.5 h-3.5 text-emerald-600" /> Publication Export
          </button>

          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-rose-600 hover:bg-rose-500/10"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear All
          </button>

          {/* Account / Auth */}
          {authUser ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setHistoryModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium hover:opacity-80"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                title="View saved QA History"
              >
                <History className="w-3.5 h-3.5 text-blue-600" />
                <span className="hidden xl:inline">QA History</span>
              </button>
              <span
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium max-w-[140px] truncate"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                title={authUser.email || ''}
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">{authUser.user_metadata?.full_name || authUser.email}</span>
              </span>
              <button
                type="button"
                onClick={() => supabase?.auth.signOut()}
                title="Sign Out"
                className="p-1.5 rounded-lg border hover:bg-rose-500/10 text-rose-600"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium hover:opacity-80"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <LogIn className="w-3.5 h-3.5 text-blue-600" /> Sign In / Register
            </button>
          )}

          {/* GUI Theme Picker */}
          <div
            className="inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-lg border ml-1"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            <Sun className="w-3.5 h-3.5 opacity-70" />
            <select
              value={guiTheme}
              onChange={(e) => setGuiTheme(e.target.value as GuiThemeId)}
              title="GUI Theme"
              className="bg-transparent text-xs font-medium outline-none cursor-pointer"
            >
              {GUI_THEMES.map((t) => (
                <option key={t.id} value={t.id} className="text-slate-900">
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT SIDEBAR */}
        <aside
          className="w-full lg:w-[370px] xl:w-[400px] shrink-0 border-r overflow-y-auto p-3 space-y-3"
          style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-color)' }}
        >
          {/* 1. Data Files */}
          <section
            className="rounded-xl border p-3 space-y-2.5 text-xs"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-xs uppercase tracking-wider opacity-75">Data Files</h2>
              <button
                type="button"
                onClick={handleSwap}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border hover:opacity-80"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
              >
                <ArrowLeftRight className="w-3 h-3" /> Swap
              </button>
            </div>

            {/* Reference row */}
            <div
              className="p-2 rounded-lg border space-y-1.5"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-blue-600">Reference</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => refInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border font-medium hover:opacity-80"
                    style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
                  >
                    <Upload className="w-3 h-3" /> Browse…
                  </button>
                  {refData && (
                    <button
                      type="button"
                      onClick={() => {
                        setRefData(null);
                        setGammaResult(null);
                      }}
                      title="Clear Reference"
                      className="p-1 rounded border text-rose-500 hover:bg-rose-500/10"
                      style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
              {refData ? (
                <div className="text-[11px] leading-tight">
                  <div className="font-semibold truncate">{refData.meta.file}</div>
                  <div className="opacity-70 truncate">
                    {refData.meta.source} • {refData.meta.type} ({refData.pos.length} pts)
                  </div>
                </div>
              ) : (
                <div className="text-[11px] opacity-55 italic">No file loaded (.txt, .asc, .xlsx, .dcm)</div>
              )}
            </div>

            {/* Evaluation row */}
            <div
              className="p-2 rounded-lg border space-y-1.5"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-rose-600">Evaluation</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => evalInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border font-medium hover:opacity-80"
                    style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
                  >
                    <Upload className="w-3 h-3" /> Browse…
                  </button>
                  {evalData && (
                    <button
                      type="button"
                      onClick={() => {
                        setEvalData(null);
                        setGammaResult(null);
                      }}
                      title="Clear Evaluation"
                      className="p-1 rounded border text-rose-500 hover:bg-rose-500/10"
                      style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
              {evalData ? (
                <div className="text-[11px] leading-tight">
                  <div className="font-semibold truncate">{evalData.meta.file}</div>
                  <div className="opacity-70 truncate">
                    {evalData.meta.source} • {evalData.meta.type} ({evalData.pos.length} pts)
                  </div>
                </div>
              ) : (
                <div className="text-[11px] opacity-55 italic">No file loaded (.txt, .asc, .xlsx, .dcm)</div>
              )}
            </div>
          </section>

          {/* 2. Gamma Parameters */}
          <section
            className="rounded-xl border p-3 space-y-2.5 text-xs"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-xs uppercase tracking-wider opacity-75">Gamma Parameters</h2>
              <button
                type="button"
                onClick={() => {
                  setDdTol(3);
                  setDtaTol(3);
                  setThreshold(10);
                  setUseGlobal(true);
                  setInterpFactor(10);
                  setNormaliseMax(false);
                  setEvalShift(0);
                }}
                className="inline-flex items-center gap-1 opacity-70 hover:opacity-100"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Presets */}
            <div className="flex flex-wrap gap-1">
              {[
                [1, 1],
                [2, 2],
                [3, 2],
                [3, 3],
                [5, 3],
              ].map(([d, t]) => {
                const active = ddTol === d && dtaTol === t;
                return (
                  <button
                    key={`${d}/${t}`}
                    type="button"
                    onClick={() => {
                      setDdTol(d);
                      setDtaTol(t);
                    }}
                    className={`px-2 py-0.5 rounded border text-[11px] font-medium ${
                      active ? 'bg-blue-600 text-white border-blue-600' : ''
                    }`}
                    style={!active ? { backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' } : undefined}
                  >
                    {d}%/{t}mm
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block opacity-75 mb-0.5">Dose Tol (%)</label>
                <input
                  type="number"
                  step={0.5}
                  min={0.1}
                  max={20}
                  value={ddTol}
                  onChange={(e) => setDdTol(parseFloat(e.target.value) || 3)}
                  className="w-full px-2 py-1 rounded border tabular-nums"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                />
              </div>
              <div>
                <label className="block opacity-75 mb-0.5">DTA (mm)</label>
                <input
                  type="number"
                  step={0.5}
                  min={0.1}
                  max={20}
                  value={dtaTol}
                  onChange={(e) => setDtaTol(parseFloat(e.target.value) || 3)}
                  className="w-full px-2 py-1 rounded border tabular-nums"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                />
              </div>
              <div>
                <label className="block opacity-75 mb-0.5">Threshold (%)</label>
                <input
                  type="number"
                  step={5}
                  min={0}
                  max={50}
                  value={threshold}
                  onChange={(e) => setThreshold(parseFloat(e.target.value) || 0)}
                  className="w-full px-2 py-1 rounded border tabular-nums"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                />
              </div>
              <div>
                <label className="block opacity-75 mb-0.5">Interpolation ×</label>
                <input
                  type="number"
                  step={1}
                  min={1}
                  max={50}
                  value={interpFactor}
                  onChange={(e) => setInterpFactor(parseInt(e.target.value, 10) || 10)}
                  className="w-full px-2 py-1 rounded border tabular-nums"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={useGlobal} onChange={(e) => setUseGlobal(e.target.checked)} />
                <span>Global normalisation</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={normaliseMax} onChange={(e) => setNormaliseMax(e.target.checked)} />
                <span>Normalise each curve to max (=100%)</span>
              </label>
            </div>

            <div className="flex items-end gap-2 pt-1">
              <div className="flex-1">
                <label className="block opacity-75 mb-0.5">Shift Evaluation (mm)</label>
                <input
                  type="number"
                  step={0.1}
                  min={-50}
                  max={50}
                  value={evalShift}
                  onChange={(e) => setEvalShift(parseFloat(e.target.value) || 0)}
                  className="w-full px-2 py-1 rounded border tabular-nums"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                />
              </div>
              <button
                type="button"
                onClick={handleAutoAlign}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border font-medium hover:opacity-80"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
              >
                <Wand2 className="w-3.5 h-3.5 text-purple-500" /> Auto-Align
              </button>
            </div>
          </section>

          {/* 3. Range & Analysis Options */}
          <section
            className="rounded-xl border p-3 space-y-2 text-xs"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
          >
            <h2 className="font-bold text-xs uppercase tracking-wider opacity-75">Range &amp; Analysis</h2>

            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={restrictRange} onChange={(e) => setRestrictRange(e.target.checked)} />
              <span>Restrict Gamma calculation range (mm)</span>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block opacity-75 mb-0.5">From (mm)</label>
                <input
                  type="number"
                  step={1}
                  value={rangeFrom}
                  onChange={(e) => setRangeFrom(parseFloat(e.target.value) || 0)}
                  className="w-full px-2 py-1 rounded border tabular-nums"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                />
              </div>
              <div>
                <label className="block opacity-75 mb-0.5">To (mm)</label>
                <input
                  type="number"
                  step={1}
                  value={rangeTo}
                  onChange={(e) => setRangeTo(parseFloat(e.target.value) || 0)}
                  className="w-full px-2 py-1 rounded border tabular-nums"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                />
              </div>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const p = processed.rp || processed.ep;
                  if (p) {
                    setRangeFrom(Math.round(Math.min(...p) * 10) / 10);
                    setRangeTo(Math.round(Math.max(...p) * 10) / 10);
                  }
                }}
                className="flex-1 py-1 rounded border hover:opacity-80"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
              >
                Full Range
              </button>
              <button
                type="button"
                onClick={() => {
                  const lim = chartRefs.input.current?.getAxisLimits();
                  if (lim) {
                    setRangeFrom(lim.xMin);
                    setRangeTo(lim.xMax);
                    setRestrictRange(true);
                  }
                }}
                className="flex-1 py-1 rounded border hover:opacity-80"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
              >
                From View
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="opacity-75">Analysis mode:</span>
              <select
                value={analysisMode}
                onChange={(e) => setAnalysisMode(e.target.value as any)}
                className="px-2 py-1 rounded border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
              >
                <option value="Auto">Auto Detect</option>
                <option value="PDD">Force PDD</option>
                <option value="Profile">Force Profile</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleMultiCriteria}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border font-medium hover:opacity-80"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <BarChart3 className="w-3.5 h-3.5 text-blue-600" /> Multi-Criteria Pass Rates
            </button>
          </section>

          {/* 4. Compute Button & Results */}
          <button
            type="button"
            onClick={handleComputeGamma}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition"
          >
            <Play className="w-4 h-4 fill-current" /> Compute Gamma Index
          </button>

          {gammaResult && (
            <section
              className="rounded-xl border p-3 space-y-2.5 text-xs"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold uppercase tracking-wider opacity-75">Gamma Results</h2>
                <span
                  className={`px-2 py-0.5 rounded-full font-bold text-xs ${
                    gammaResult.passRate >= 95
                      ? 'bg-emerald-500/15 text-emerald-600'
                      : gammaResult.passRate >= 90
                      ? 'bg-amber-500/15 text-amber-600'
                      : 'bg-rose-500/15 text-rose-600'
                  }`}
                >
                  Pass Rate: {gammaResult.passRate.toFixed(2)}%
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular-nums">
                <div>Analysed: <strong>{gammaResult.stats.nTotal}</strong></div>
                <div>Passed: <strong className="text-emerald-600">{gammaResult.stats.nPass}</strong></div>
                <div>Failed: <strong className="text-rose-600">{gammaResult.stats.nFail}</strong></div>
                <div>γ mean: <strong>{gammaResult.stats.mean.toFixed(4)}</strong></div>
                <div>γ max: <strong>{gammaResult.stats.max.toFixed(4)}</strong></div>
                <div>@ {gammaResult.stats.maxPosMm.toFixed(1)} mm</div>
              </div>

              {gammaResult.failingRegions.length > 0 ? (
                <div className="text-[11px] border-t pt-1.5" style={{ borderColor: 'var(--border-color)' }}>
                  <div className="font-semibold text-rose-600 mb-0.5">Failing Regions:</div>
                  <div className="max-h-20 overflow-y-auto space-y-0.5 opacity-85">
                    {gammaResult.failingRegions.slice(0, 8).map((r, idx) => (
                      <div key={idx}>
                        • {r.fromMm.toFixed(1)} → {r.toMm.toFixed(1)} mm (γmax {r.maxGamma.toFixed(2)})
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-emerald-600 font-medium">All analysed points passed (γ ≤ 1.0)</div>
              )}

              <div className="flex gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const txt = `Gamma (${ddTol}%/${dtaTol}mm ${useGlobal ? 'Global' : 'Local'}) | Pass Rate: ${gammaResult.passRate.toFixed(2)}% | mean=${gammaResult.stats.mean.toFixed(4)} | max=${gammaResult.stats.max.toFixed(4)} @ ${gammaResult.stats.maxPosMm.toFixed(1)}mm`;
                    navigator.clipboard.writeText(txt);
                    setCopiedRes(true);
                    setTimeout(() => setCopiedRes(false), 1500);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded border"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                >
                  {copiedRes ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copiedRes ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => handleExportResults(false)}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded border"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                >
                  <Download className="w-3 h-3" /> .TXT
                </button>
                <button
                  type="button"
                  onClick={() => handleExportResults(true)}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded border"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                >
                  <Download className="w-3 h-3" /> .CSV
                </button>
                <button
                  type="button"
                  disabled={savingCloud}
                  onClick={handleSaveCloud}
                  title="Save QA verification record to Cloud"
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded border text-blue-600 font-medium hover:bg-blue-500/10 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                >
                  <CloudUpload className="w-3 h-3" /> {savingCloud ? 'Saving…' : 'Cloud'}
                </button>
              </div>
            </section>
          )}
        </aside>

        {/* RIGHT PLOT & ANALYSIS AREA */}
        <main className="flex-1 flex flex-col overflow-hidden p-3 gap-2.5">
          {/* Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap gap-1.5">
              {([
                ['input', 'Input Data', Activity],
                ['gamma', 'Gamma Index', Target],
                ['diff', 'Dose Difference', TrendingDown],
                ['hist', 'Gamma Histogram', BarChart2],
                ['analysis', 'Beam Analysis & Math', FlaskConical],
              ] as const).map(([id, label, Icon]) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'hover:opacity-85'
                    }`}
                    style={
                      !active
                        ? { backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }
                        : undefined
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Plot Display Bar on Input Tab */}
          {activeTab === 'input' && (
            <PlotControlsBar
              settings={plotDisplay}
              onChange={setPlotDisplay}
              plotTheme={plotTheme}
              onPlotThemeChange={(id) => {
                setPlotTheme(id);
                setPlotDisplay((prev) => ({ ...prev, showGrid: PLOT_THEMES[id].showGridDefault }));
              }}
              onGetFromView={() => {
                const lim = chartRefs.input.current?.getAxisLimits();
                if (lim) {
                  setPlotDisplay((prev) => ({ ...prev, ...lim, manualAxis: true }));
                }
              }}
            />
          )}

          {/* Active Tab Content */}
          <div className="flex-1 min-h-0">
            {activeTab === 'analysis' ? (
              <AnalysisTab
                refAnalysis={analysis.refAn}
                evalAnalysis={analysis.evalAn}
                diffStats={analysis.diffStats}
                refError={analysis.refErr}
                evalError={analysis.evalErr}
              />
            ) : (
              <ChartPanel
                ref={chartRefs[activeTab]}
                kind={activeTab}
                refPos={processed.rp}
                refDose={processed.rd}
                evalPos={processed.ep}
                evalDose={processed.ed}
                gammaResult={gammaResult}
                xLabel={xLabel}
                yLabel={yLabel}
                criteriaLabel={`${ddTol.toFixed(1)}%/${dtaTol.toFixed(1)}mm ${useGlobal ? 'Global' : 'Local'}`}
                posRange={activeRange}
                refMarks={analysis.refAn?.marks || []}
                evalMarks={analysis.evalAn?.marks || []}
                display={plotDisplay}
                plotTheme={plotTheme}
                onDisplayChange={setPlotDisplay}
              />
            )}
          </div>
        </main>
      </div>

      {/* STATUS BAR */}
      <footer
        className="px-4 py-1.5 border-t text-[11px] flex items-center justify-between shrink-0"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <span className="truncate">{statusMsg}</span>
        <span className="opacity-60 hidden sm:inline items-center gap-1">
          <Monitor className="w-3 h-3 inline mr-1" />
          React 18 • TypeScript • Chart.js • KaTeX
        </span>
      </footer>

      {/* MODALS */}
      <AglLibraryModal
        open={aglModalOpen}
        onClose={() => setAglModalOpen(false)}
        entries={allAglEntries}
        onImportEntries={handleImportAglEntries}
        onSelectCurve={(curve, role) => assignCurve(role, curve)}
        defaultRole={aglDefaultRole}
      />

      <IbaSelectorModal
        open={ibaModal.open}
        filename={ibaModal.filename}
        measurements={ibaModal.measurements}
        onClose={() => setIbaModal((p) => ({ ...p, open: false }))}
        onSelect={(curve) => assignCurve(ibaModal.role, curve)}
      />

      <ExcelSelectorModal
        open={excelModal.open}
        filename={excelModal.filename}
        sheets={excelModal.sheets}
        onClose={() => setExcelModal((p) => ({ ...p, open: false }))}
        onSelect={(curve) => assignCurve(excelModal.role, curve)}
      />

      <MonacoDicomModal
        open={dicomModal.open}
        planFilename={dicomModal.planFilename}
        beams={dicomModal.beams}
        doseFiles={dicomModal.doseFiles}
        onAddDoseFiles={(added) =>
          setDicomModal((p) => ({ ...p, doseFiles: [...p.doseFiles, ...added] }))
        }
        onClose={() => setDicomModal((p) => ({ ...p, open: false }))}
        onSelect={(curve) => assignCurve(dicomModal.role, curve)}
      />

      <MultiCriteriaModal
        open={multiModal.open}
        onClose={() => setMultiModal((p) => ({ ...p, open: false }))}
        rows={multiModal.rows}
        threshold={threshold}
        posRange={activeRange}
      />

      <PublicationExportModal
        open={pubModalOpen}
        onClose={() => setPubModalOpen(false)}
        onExport={handlePublicationExport}
      />

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <QaHistoryModal
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        userId={authUser?.id ?? null}
      />
    </div>
  );
}

export default App;
