// Design tokens: the only place colours, spacing, radii and type are defined.
const light = {
  peach: '#FFE1CA',
  lilac: '#E9DFF9',
  mint: '#D9EDE1',
  butter: '#F7E8B5',
  primary: '#644588',
  onPrimary: '#FFFFFF',
  background: '#F8F5F2',
  glass: 'rgba(255,255,255,0.84)',
  mist: 'rgba(201,173,219,0.19)',
  banner: '#29203F',
  bannerText: '#FFF9F3',
  bannerMuted: '#F5E7E9',
  bubble: 'rgba(190,248,214,0.09)',
  bubbleEdge: 'rgba(208,255,231,0.22)',
  surface: '#FFFFFF',
  surfaceMuted: '#F1EDF4',
  border: '#E3DDE7',
  text: '#262034',
  textMuted: '#675F70',
  success: '#15803D',
  danger: '#B91C1C',
  warning: '#B45309',
  info: '#0369A1',
  successSoft: '#DCFCE7',
  dangerSoft: '#FEE2E2',
  warningSoft: '#FEF3C7',
  infoSoft: '#E0F2FE',
  overlay: 'rgba(15, 23, 42, 0.45)',
}

const dark: typeof light = {
  peach: '#493429',
  lilac: '#3C304F',
  mint: '#273E34',
  butter: '#433C28',
  primary: '#D9B8FC',
  onPrimary: '#0B1220',
  background: '#171421',
  glass: 'rgba(43,36,54,0.93)',
  mist: 'rgba(177,142,201,0.10)',
  banner: '#29203F',
  bannerText: '#FBFFFA',
  bannerMuted: '#F5E7E9',
  bubble: 'rgba(190,248,214,0.09)',
  bubbleEdge: 'rgba(208,255,231,0.22)',
  surface: '#241E2C',
  surfaceMuted: '#302737',
  border: '#473B51',
  text: '#F1F5F9',
  textMuted: '#C2B6CA',
  success: '#4ADE80',
  danger: '#F87171',
  warning: '#FBBF24',
  info: '#38BDF8',
  successSoft: '#14532D',
  dangerSoft: '#7F1D1D',
  warningSoft: '#78350F',
  infoSoft: '#0C4A6E',
  overlay: 'rgba(0, 0, 0, 0.6)',
}

export const palettes = { light, dark }
export type Colors = typeof light

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const

// Line heights scale with the font so text never clips at large accessibility sizes
export const typography = {
  caption: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 15, lineHeight: 22 },
  subtitle: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  title: { fontSize: 22, lineHeight: 30, fontWeight: '700' },
  display: { fontSize: 34, lineHeight: 42, fontWeight: '700' },
} as const
export type TypographyVariant = keyof typeof typography

// Urdu glyphs are tall (Nastaliq), so these languages get more line height or the text clips
const tallScriptLineScale: Record<string, number> = { ur: 1.35 }
export const typographyFor = (variant: TypographyVariant, language?: string) => {
  const scale = (language && tallScriptLineScale[language]) || 1
  return { ...typography[variant], lineHeight: Math.round(typography[variant].lineHeight * scale) }
}

export const touch = { min: 44 } as const // minimum touch target (pt/dp)
export const breakpoints = { small: 380, tablet: 768 } as const
export const layout = { maxContentWidth: 960, iconSize: 22, skeletonLine: 14 } as const
export const motion = { toastMs: 3500 } as const

export type Theme = {
  dark: boolean
  colors: Colors
  spacing: typeof spacing
  radius: typeof radius
  typography: typeof typography
  touch: typeof touch
  layout: typeof layout
}

export const buildTheme = (dark: boolean, brand?: string | null): Theme => ({
  dark,
  colors: brand ? { ...palettes[dark ? 'dark' : 'light'], primary: brand } : palettes[dark ? 'dark' : 'light'],
  spacing,
  radius,
  typography,
  touch,
  layout,
})
