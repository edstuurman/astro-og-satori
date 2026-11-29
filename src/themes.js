/**
 * Built-in color themes for Open Graph social cards.
 */
export const OG_THEMES = {
  amber: {
    primary: '#f59e0b',
    light: '#fbbf24',
    dark: '#d97706',
    glow1: 'rgba(245, 158, 11, 0.28)',
    glow2: 'rgba(234, 88, 12, 0.12)',
    badgeBg: 'rgba(245, 158, 11, 0.12)',
    badgeBorder: 'rgba(245, 158, 11, 0.35)',
    buttonText: '#0f172a',
  },
  indigo: {
    primary: '#6366f1',
    light: '#818cf8',
    dark: '#4f46e5',
    glow1: 'rgba(99, 102, 241, 0.28)',
    glow2: 'rgba(129, 140, 248, 0.12)',
    badgeBg: 'rgba(99, 102, 241, 0.12)',
    badgeBorder: 'rgba(99, 102, 241, 0.35)',
    buttonText: '#ffffff',
  },
  emerald: {
    primary: '#10b981',
    light: '#34d399',
    dark: '#059669',
    glow1: 'rgba(16, 185, 129, 0.28)',
    glow2: 'rgba(5, 150, 105, 0.12)',
    badgeBg: 'rgba(16, 185, 129, 0.12)',
    badgeBorder: 'rgba(16, 185, 129, 0.35)',
    buttonText: '#06281e',
  },
  cyan: {
    primary: '#06b6d4',
    light: '#22d3ee',
    dark: '#0891b2',
    glow1: 'rgba(6, 182, 212, 0.28)',
    glow2: 'rgba(8, 145, 178, 0.12)',
    badgeBg: 'rgba(6, 182, 212, 0.12)',
    badgeBorder: 'rgba(6, 182, 212, 0.35)',
    buttonText: '#082f49',
  },
  fuchsia: {
    primary: '#d946ef',
    light: '#e879f9',
    dark: '#a21caf',
    glow1: 'rgba(217, 70, 239, 0.28)',
    glow2: 'rgba(162, 28, 175, 0.12)',
    badgeBg: 'rgba(217, 70, 239, 0.12)',
    badgeBorder: 'rgba(217, 70, 239, 0.35)',
    buttonText: '#ffffff',
  },
  blue: {
    primary: '#3b82f6',
    light: '#60a5fa',
    dark: '#1d4ed8',
    glow1: 'rgba(59, 130, 246, 0.28)',
    glow2: 'rgba(29, 78, 216, 0.12)',
    badgeBg: 'rgba(59, 130, 246, 0.12)',
    badgeBorder: 'rgba(59, 130, 246, 0.35)',
    buttonText: '#ffffff',
  },
  violet: {
    primary: '#8b5cf6',
    light: '#a78bfa',
    dark: '#6d28d9',
    glow1: 'rgba(139, 92, 246, 0.28)',
    glow2: 'rgba(109, 40, 217, 0.12)',
    badgeBg: 'rgba(139, 92, 246, 0.12)',
    badgeBorder: 'rgba(139, 92, 246, 0.35)',
    buttonText: '#ffffff',
  },
};

/**
 * Resolve an Open Graph theme name from an explicit theme, custom theme map,
 * or badge/title heuristics.
 *
 * @param {string} [theme]
 * @param {string} [badge]
 * @param {string} [title]
 * @param {Record<string, object>} [customThemes]
 * @returns {string}
 */
export function resolveOgTheme(theme, badge, title, customThemes) {
  if (theme && (customThemes?.[theme] || OG_THEMES[theme])) {
    return theme;
  }

  const b = (badge || '').toLowerCase();
  const t = (title || '').toLowerCase();

  if (b.includes('photograph') || b.includes('gallery')) return 'fuchsia';
  if (b.includes('engineering article') || b.includes('article') || b.includes('blog') || t.includes('blog')) {
    return 'cyan';
  }
  if (b.includes('living snapshot') || b.includes('doing now') || t.includes('doing now')) return 'emerald';
  if (b.includes('profile') || b.includes('about')) return 'indigo';
  if (b.includes('contact') || b.includes('direct connect')) return 'blue';
  if (b.includes('topic') || b.includes('taxonomy')) return 'violet';
  if (b.includes('status-update') || b.includes('changelog') || b.includes('stream')) return 'amber';

  return 'amber';
}

/**
 * Return the color palette for a resolved theme name.
 *
 * @param {string} themeName
 * @param {Record<string, object>} [customThemes]
 * @returns {typeof OG_THEMES.amber}
 */
export function getOgThemeColors(themeName, customThemes) {
  return customThemes?.[themeName] || OG_THEMES[themeName] || OG_THEMES.amber;
}
