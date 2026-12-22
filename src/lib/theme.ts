export interface WebsiteThemeOption {
  id: 'default' | 'charcoal-orange';
  name: string;
  subtitle: string;
  swatches: {
    bg: string;
    card: string;
    input: string;
    accent: string;
    text: string;
    border: string;
  };
}

export const WEBSITE_THEME_OPTIONS: WebsiteThemeOption[] = [
  {
    id: 'default',
    name: 'YouthSMM Classic (Default)',
    subtitle: 'Original warm cream homepage & signature bold red dashboard accents.',
    swatches: {
      bg: '#FAF7EE',
      card: '#FFFDF9',
      input: '#141414',
      accent: '#FF3030',
      text: '#1C1917',
      border: '#EAE3D2',
    },
  },
  {
    id: 'charcoal-orange',
    name: 'Dark Charcoal & Orange',
    subtitle: 'Dark charcoal surfaces (#242424 / #2F2E31), dark black inputs (#222222) & deep burnt orange (#C84918) accents.',
    swatches: {
      bg: '#242424',
      card: '#2F2E31',
      input: '#222222',
      accent: '#C84918',
      text: '#F1F1F3',
      border: '#3A393D',
    },
  },
];

export const themeDefinitions: Record<string, Record<string, string>> = {
  default: {
    '--theme-bg': '#101010',
    '--theme-card-bg': '#1C1C1C',
    '--theme-input-bg': '#141414',
    '--theme-primary': '#FF3030',
    '--theme-accent': '#FF4D4D',
    '--theme-text': '#FFFFFF',
    '--theme-text-secondary': '#D1D5DB',
    '--theme-text-muted': '#9CA3AF',
    '--theme-border': '#292929',
    '--theme-glow-color': 'rgba(255, 48, 48, 0.15)',
  },
  'charcoal-orange': {
    '--theme-bg': '#242424',
    '--theme-card-bg': '#2F2E31',
    '--theme-input-bg': '#222222',
    '--theme-primary': '#C84918',
    '--theme-accent': '#E05A26',
    '--theme-text': '#F1F1F3',
    '--theme-text-secondary': '#D4D4D8',
    '--theme-text-muted': '#B8B8C0',
    '--theme-border': '#3A393D',
    '--theme-glow-color': 'rgba(200, 73, 24, 0.16)',
  },
  eternal: {
    '--theme-bg': '#090314',
    '--theme-card-bg': 'rgba(24, 12, 45, 0.75)',
    '--theme-primary': '#a855f7',
    '--theme-accent': '#ec4899',
    '--theme-text': '#f8fafc',
    '--theme-border': 'rgba(168, 85, 247, 0.15)',
    '--theme-glow-color': 'rgba(168, 85, 247, 0.2)',
  },
  grace: {
    '--theme-bg': '#110208',
    '--theme-card-bg': 'rgba(38, 8, 18, 0.75)',
    '--theme-primary': '#f43f5e',
    '--theme-accent': '#fda4af',
    '--theme-text': '#fff1f2',
    '--theme-border': 'rgba(244, 63, 94, 0.15)',
    '--theme-glow-color': 'rgba(244, 63, 94, 0.2)',
  },
  candid: {
    '--theme-bg': '#020a06',
    '--theme-card-bg': 'rgba(10, 26, 18, 0.75)',
    '--theme-primary': '#10b981',
    '--theme-accent': '#f59e0b',
    '--theme-text': '#ecfdf5',
    '--theme-border': 'rgba(16, 185, 129, 0.15)',
    '--theme-glow-color': 'rgba(16, 185, 129, 0.2)',
  },
  light: {
    '--theme-bg': '#f8fafc',
    '--theme-card-bg': 'rgba(255, 255, 255, 0.9)',
    '--theme-primary': '#4f46e5',
    '--theme-accent': '#7c3aed',
    '--theme-text': '#1e293b',
    '--theme-border': 'rgba(15, 23, 42, 0.08)',
    '--theme-glow-color': 'rgba(79, 70, 229, 0.05)',
  },
};

export function normalizeWebsiteThemeId(themeId?: string | null): string {
  if (!themeId || themeId === 'candid' || themeId === 'default') return 'default';
  if (themeId === 'charcoal-orange') return 'charcoal-orange';
  return themeId === 'eteral' ? 'eternal' : themeId;
}

export function applyThemeVariables(themeId: string) {
  if (typeof document === 'undefined') return;
  const normalizedId = normalizeWebsiteThemeId(themeId);
  const active = themeDefinitions[normalizedId] || themeDefinitions.default;
  Object.entries(active).forEach(([key, val]) => {
    document.documentElement.style.setProperty(key, val);
  });
  document.documentElement.setAttribute('data-theme', normalizedId);

  if (normalizedId === 'charcoal-orange') {
    document.documentElement.style.backgroundColor = '#242424';
    document.documentElement.style.color = '#F1F1F3';
    if (document.body) {
      document.body.style.backgroundColor = '#242424';
      document.body.style.color = '#F1F1F3';
    }
  } else {
    document.documentElement.style.removeProperty('background-color');
    document.documentElement.style.removeProperty('color');
    if (document.body) {
      document.body.style.removeProperty('background-color');
      document.body.style.removeProperty('color');
    }
  }

  try {
    localStorage.setItem('youthsmm_active_theme', normalizedId);
  } catch {
    // ignore storage errors
  }

  const themeColorMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (themeColorMeta) {
    themeColorMeta.content = normalizedId === 'charcoal-orange' ? '#242424' : '#FF3030';
  }
}
