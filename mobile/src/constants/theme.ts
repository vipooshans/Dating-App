/**
 * LoveMap design system — single source of truth for colours, spacing, radii and type.
 * The app is dark-only by design.
 */

export const Colors = {
  background: '#080B16',
  backgroundSecondary: '#141B2D',
  surface: 'rgba(20, 27, 45, 0.72)',
  surfaceBorder: 'rgba(168, 85, 247, 0.22)',
  surfaceBorderMuted: 'rgba(255, 255, 255, 0.08)',

  purple: '#A855F7',
  cyan: '#22D3EE',
  pink: '#EC4899',

  text: '#FFFFFF',
  textSecondary: '#9CA3AF',
  textMuted: '#6B7280',

  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
} as const;

export const Gradients = {
  /** Primary brand gradient — buttons, highlights. */
  primary: ['#A855F7', '#EC4899'] as const,
  /** Neon accent — map, discovery accents. */
  neon: ['#A855F7', '#22D3EE'] as const,
  /** Full-screen backdrop. */
  backdrop: ['#0E0A24', '#080B16', '#06131C'] as const,
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

export const Typography = {
  display: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  heading: { fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '500' },
  overline: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6, textTransform: 'uppercase' },
} as const;

/** Height of the floating tab bar (excluding safe-area inset). */
export const TabBarHeight = 64;
