import type { CSSProperties } from 'react';

export type EvoDomainId =
  | 'public'
  | 'campus'
  | 'education'
  | 'hardware'
  | 'windows'
  | 'repair'
  | 'mobile'
  | 'network'
  | 'security'
  | 'performance'
  | 'firmware'
  | 'code'
  | 'ai'
  | 'embedded'
  | 'game'
  | 'observability'
  | 'tools';

export interface EvoDomainTheme {
  id: EvoDomainId;
  label: string;
  accent: string;
  accentRgb: string;
  secondary: string;
  surface: string;
}

export const EVO_DOMAIN_THEMES: Record<EvoDomainId, EvoDomainTheme> = {
  public: { id: 'public', label: 'EVO Labs', accent: '#ffc82e', accentRgb: '255, 200, 46', secondary: '#2997ff', surface: '#080b10' },
  campus: { id: 'campus', label: 'Campus', accent: '#ffc82e', accentRgb: '255, 200, 46', secondary: '#2997ff', surface: '#080c12' },
  education: { id: 'education', label: 'Education', accent: '#ffc82e', accentRgb: '255, 200, 46', secondary: '#3b9eff', surface: '#080d14' },
  hardware: { id: 'hardware', label: 'Hardware & Silicio', accent: '#ffc82e', accentRgb: '255, 200, 46', secondary: '#2997ff', surface: '#0b0d10' },
  windows: { id: 'windows', label: 'Windows NT', accent: '#4aa8ff', accentRgb: '74, 168, 255', secondary: '#ffc82e', surface: '#070d17' },
  repair: { id: 'repair', label: 'Reparación de PC', accent: '#3ddc97', accentRgb: '61, 220, 151', secondary: '#ffc82e', surface: '#07110e' },
  mobile: { id: 'mobile', label: 'Notebooks', accent: '#bd8cff', accentRgb: '189, 140, 255', secondary: '#ffc82e', surface: '#0d0914' },
  network: { id: 'network', label: 'Redes & Tráfico', accent: '#38bdf8', accentRgb: '56, 189, 248', secondary: '#ffc82e', surface: '#061019' },
  security: { id: 'security', label: 'Defensive Security', accent: '#fb7185', accentRgb: '251, 113, 133', secondary: '#ffc82e', surface: '#12090d' },
  performance: { id: 'performance', label: 'Performance Metrology', accent: '#ffc82e', accentRgb: '255, 200, 46', secondary: '#2997ff', surface: '#090c11' },
  firmware: { id: 'firmware', label: 'Boot & Firmware', accent: '#67e8f9', accentRgb: '103, 232, 249', secondary: '#ffc82e', surface: '#071014' },
  code: { id: 'code', label: 'Code Engineering', accent: '#818cf8', accentRgb: '129, 140, 248', secondary: '#38bdf8', surface: '#090b16' },
  ai: { id: 'ai', label: 'AI Systems', accent: '#c084fc', accentRgb: '192, 132, 252', secondary: '#2997ff', surface: '#0e0915' },
  embedded: { id: 'embedded', label: 'Embedded Electronics', accent: '#a3e635', accentRgb: '163, 230, 53', secondary: '#ffc82e', surface: '#0b1008' },
  game: { id: 'game', label: 'Game Forge', accent: '#60a5fa', accentRgb: '96, 165, 250', secondary: '#c084fc', surface: '#080b17' },
  observability: { id: 'observability', label: 'Observability', accent: '#34d399', accentRgb: '52, 211, 153', secondary: '#38bdf8', surface: '#07110f' },
  tools: { id: 'tools', label: 'Instrumental EVO', accent: '#34d399', accentRgb: '52, 211, 153', secondary: '#ffc82e', surface: '#08100e' },
};

const TOME_DOMAINS: Record<string, EvoDomainId> = {
  '01': 'hardware', '02': 'windows', '03': 'repair', '04': 'mobile',
  '05': 'network', '06': 'security', '07': 'performance', '08': 'firmware',
  '09': 'code', '10': 'ai', '11': 'embedded', '12': 'game',
};

export function domainForTome(tomeNumber: string | number): EvoDomainTheme {
  const key = String(tomeNumber).replace(/\D/g, '').padStart(2, '0');
  return EVO_DOMAIN_THEMES[TOME_DOMAINS[key] || 'hardware'];
}

export function domainForView(view: string, campusSection?: string, labPanel?: string): EvoDomainTheme {
  const tome = view.match(/tomo-?(\d{1,2})/i)?.[1];
  if (tome) return domainForTome(tome);
  if (/^chapter-0[1-7]$/.test(view) || ['magazine', 'cover', 'index', 'tomo01-quiz', 'tomo01-completion'].includes(view)) return EVO_DOMAIN_THEMES.hardware;
  if (view === 'learning') return EVO_DOMAIN_THEMES.education;
  if (view === 'boot-lab') return EVO_DOMAIN_THEMES.firmware;
  if (view === 'lab-core') return EVO_DOMAIN_THEMES.hardware;
  if (view === 'windows-matrix-lab' || view === 'windows-xray-lab' || view.endsWith('-view')) return EVO_DOMAIN_THEMES.windows;
  if (view === 'hotswap-lab') return labPanel === 'software' ? EVO_DOMAIN_THEMES.windows : labPanel === 'telemetry' ? EVO_DOMAIN_THEMES.performance : EVO_DOMAIN_THEMES.hardware;
  if (view === 'world-map') {
    if (campusSection === 'herramientas') return EVO_DOMAIN_THEMES.tools;
    if (campusSection === 'diagnosticar') return EVO_DOMAIN_THEMES.observability;
    if (campusSection === 'escuela' || campusSection === 'biblioteca') return EVO_DOMAIN_THEMES.education;
  }
  return EVO_DOMAIN_THEMES.campus;
}

export function domainCssVariables(theme: EvoDomainTheme): CSSProperties {
  return {
    '--evo-domain': theme.accent,
    '--evo-domain-rgb': theme.accentRgb,
    '--evo-domain-secondary': theme.secondary,
    '--evo-domain-surface': theme.surface,
  } as CSSProperties;
}
