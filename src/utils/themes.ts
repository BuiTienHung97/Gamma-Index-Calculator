import type { GuiThemeId, PlotThemeId } from '../types/gamma';

export interface GuiThemeMeta {
  id: GuiThemeId;
  name: string;
  description: string;
}

export const GUI_THEMES: GuiThemeMeta[] = [
  { id: 'light', name: 'Light', description: 'Clean clinical light interface' },
  { id: 'medical-blue', name: 'Medical Blue', description: 'Soft medical QA blue palette' },
  { id: 'dark', name: 'Dark', description: 'Low-glare dark room mode' },
  { id: 'high-contrast', name: 'High Contrast', description: 'Maximum legibility' },
];

export interface PlotThemeConfig {
  id: PlotThemeId;
  name: string;
  description: string;
  journal: boolean;
  bgColor: string;
  axisColor: string;
  textColor: string;
  gridColor: string;
  showGridDefault: boolean;
  fontFamily: string;
  fontSize: number;
  titleSize: number;
  labelSize: number;
  lineWidth: number;
  pointRadius: number;
  refColor: string;
  refDash: number[];
  refPointStyle: 'circle' | 'rect' | 'triangle';
  evalColor: string;
  evalDash: number[];
  evalPointStyle: 'circle' | 'rect' | 'triangle';
  evalHollow: boolean;
  passColor: string;
  failColor: string;
  limitColor: string;
  tickDirection: 'in' | 'out';
  boxBorder: boolean;
}

export const PLOT_THEMES: Record<PlotThemeId, PlotThemeConfig> = {
  default: {
    id: 'default',
    name: 'Default',
    description: 'Interactive screen view',
    journal: false,
    bgColor: '#ffffff',
    axisColor: '#475569',
    textColor: '#0f172a',
    gridColor: 'rgba(148, 163, 184, 0.25)',
    showGridDefault: true,
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: 12,
    titleSize: 15,
    labelSize: 13,
    lineWidth: 2,
    pointRadius: 3,
    refColor: '#2563eb',
    refDash: [],
    refPointStyle: 'circle',
    evalColor: '#dc2626',
    evalDash: [],
    evalPointStyle: 'rect',
    evalHollow: false,
    passColor: '#16a34a',
    failColor: '#dc2626',
    limitColor: '#ea580c',
    tickDirection: 'out',
    boxBorder: false,
  },
  'pub-color': {
    id: 'pub-color',
    name: 'Publication – Colour',
    description: 'Okabe-Ito colorblind-safe, Times serif, inward ticks',
    journal: true,
    bgColor: '#ffffff',
    axisColor: '#000000',
    textColor: '#000000',
    gridColor: 'rgba(0, 0, 0, 0.08)',
    showGridDefault: false,
    fontFamily: '"Times New Roman", Times, STIXGeneral, Georgia, serif',
    fontSize: 12,
    titleSize: 13,
    labelSize: 13,
    lineWidth: 1.8,
    pointRadius: 3.5,
    refColor: '#0072B2',
    refDash: [],
    refPointStyle: 'circle',
    evalColor: '#D55E00',
    evalDash: [6, 4],
    evalPointStyle: 'rect',
    evalHollow: true,
    passColor: '#009E73',
    failColor: '#D55E00',
    limitColor: '#000000',
    tickDirection: 'in',
    boxBorder: true,
  },
  'pub-bw': {
    id: 'pub-bw',
    name: 'Publication – Black & White',
    description: 'Print-ready monochrome with distinct dash & hollow markers',
    journal: true,
    bgColor: '#ffffff',
    axisColor: '#000000',
    textColor: '#000000',
    gridColor: 'rgba(0, 0, 0, 0.08)',
    showGridDefault: false,
    fontFamily: '"Times New Roman", Times, STIXGeneral, Georgia, serif',
    fontSize: 12,
    titleSize: 13,
    labelSize: 13,
    lineWidth: 1.6,
    pointRadius: 3.5,
    refColor: '#000000',
    refDash: [],
    refPointStyle: 'circle',
    evalColor: '#000000',
    evalDash: [6, 4],
    evalPointStyle: 'rect',
    evalHollow: true,
    passColor: '#737373',
    failColor: '#000000',
    limitColor: '#000000',
    tickDirection: 'in',
    boxBorder: true,
  },
  dark: {
    id: 'dark',
    name: 'Dark',
    description: 'High-clarity dark canvas',
    journal: false,
    bgColor: '#0f172a',
    axisColor: '#94a3b8',
    textColor: '#f1f5f9',
    gridColor: 'rgba(148, 163, 184, 0.18)',
    showGridDefault: true,
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: 12,
    titleSize: 15,
    labelSize: 13,
    lineWidth: 2,
    pointRadius: 3,
    refColor: '#38bdf8',
    refDash: [],
    refPointStyle: 'circle',
    evalColor: '#fb7185',
    evalDash: [],
    evalPointStyle: 'rect',
    evalHollow: false,
    passColor: '#4ade80',
    failColor: '#f87171',
    limitColor: '#fbbf24',
    tickDirection: 'out',
    boxBorder: false,
  },
  presentation: {
    id: 'presentation',
    name: 'Presentation',
    description: 'Bold strokes and large typography for slides',
    journal: false,
    bgColor: '#ffffff',
    axisColor: '#1e293b',
    textColor: '#0f172a',
    gridColor: 'rgba(100, 116, 139, 0.2)',
    showGridDefault: true,
    fontFamily: 'Inter, system-ui, sans-serif',
    fontSize: 15,
    titleSize: 18,
    labelSize: 16,
    lineWidth: 3.2,
    pointRadius: 5,
    refColor: '#1d4ed8',
    refDash: [],
    refPointStyle: 'circle',
    evalColor: '#b91c1c',
    evalDash: [],
    evalPointStyle: 'rect',
    evalHollow: false,
    passColor: '#15803d',
    failColor: '#b91c1c',
    limitColor: '#d97706',
    tickDirection: 'out',
    boxBorder: false,
  },
};
