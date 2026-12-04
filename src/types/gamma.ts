export type DataKind = 'PDD' | 'Profile' | 'Crossline' | 'Inline';

export interface CurveMetadata {
  source: string;
  file: string;
  type: string;
  energy?: string;
  fieldSize?: string;
  ssd?: string;
  wedge?: string;
  depthMm?: number;
  extra?: string;
}

export interface CurveData {
  pos: number[];
  dose: number[];
  meta: CurveMetadata;
}

export interface GammaParams {
  doseTolerance: number;   // %
  dtaTolerance: number;    // mm
  threshold: number;       // % of max ref dose
  useGlobal: boolean;
  interpFactor: number;
  posRange: [number, number] | null;
}

export interface FailingRegion {
  fromMm: number;
  toMm: number;
  maxGamma: number;
  count: number;
}

export interface GammaStats {
  mean: number;
  max: number;
  min: number;
  std: number;
  nTotal: number;
  nPass: number;
  nFail: number;
  maxPosMm: number;
}

export interface GammaResult {
  gammaValues: (number | null)[];
  passRate: number;
  stats: GammaStats;
  failingRegions: FailingRegion[];
  refPos: number[];
  refDose: number[];
  evalPos: number[];
  evalDose: number[];
  doseDiff: number[]; // eval_interp(refPos) - refDose
}

export interface KeyMark {
  x: number;
  label: string;
}

export interface AnalysisMetric {
  label: string;
  value: number;
  unit: string;
}

export interface DoseDiffStats {
  meanPct: number;
  meanAbsPct: number;
  maxAbsPct: number;
  maxAbsPosMm: number;
  rmsPct: number;
}

export interface BeamAnalysisResult {
  kind: 'PDD' | 'Profile';
  metrics: AnalysisMetric[];
  marks: KeyMark[];
}

export interface AglEntry {
  id: string;
  energy: string;
  modality: 'Photon' | 'Electron';
  wedge: string;
  dataType: 'PDD' | 'Crossline' | 'Inline' | 'Profile';
  label: string;
  ssdCm: number;
  pos: number[];
  dose: number[];
  unit: string;
  depthCm?: number;
  fieldSize?: string;
  custom?: boolean;
}

export interface IbaMeasurement {
  index: number;
  type: DataKind;
  depthMm: number | null;
  energy: string;
  fieldSize: string;
  ssd: string;
  wedge: string;
  pos: number[];
  dose: number[];
}

export interface MonacoBeam {
  number: number;
  name: string;
  energy: number;
  ssd: number;
  sad: number;
  iso: [number, number, number];
  gantry: number;
  fx: number | null;
  fy: number | null;
}

export type GuiThemeId = 'light' | 'medical-blue' | 'dark' | 'high-contrast';

export type PlotThemeId = 'default' | 'pub-color' | 'pub-bw' | 'dark' | 'presentation';

export interface PlotDisplaySettings {
  showRef: boolean;
  showEval: boolean;
  showRefLabel: boolean;
  showEvalLabel: boolean;
  showKeyMarks: boolean;
  showGrid: boolean;
  showMarkers: boolean;
  manualAxis: boolean;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface PublicationExportOptions {
  scope: 'current' | 'all';
  format: 'png' | 'svg';
  widthPreset: '85' | '114' | '178' | 'custom';
  customWidthMm: number;
  aspectRatio: number;
  dpi: 300 | 600 | 1200;
  themeId: PlotThemeId | 'current';
  includeTitle: boolean;
  includeMarks: boolean;
  transparentBg: boolean;
  panelLabel: string;
}
