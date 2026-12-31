import { useColorScheme } from 'react-native';
import { useApp } from '../state/AppContext';

/**
 * Aturan warna aksen (kontras WCAG AA):
 * - accent (#5267E8): tombol utama, latar terpilih, permukaan aksen, elemen besar.
 *   Teks putih di atasnya = 4.7:1.
 * - accentText (#3F52D6): teks/link/label aksen kecil di latar terang (≥6:1 di #FFFFFF, ≥5.6:1 di #F8FAFC).
 */
const light = {
  dark: false,
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F4F9',
  text: '#172033',
  textSecondary: '#5B6577', // 5.9:1 di #F8FAFC (lebih aman dari #64748B pada permukaan abu)
  textDisabled: '#6B7487', // 4.7:1 — tetap terbaca walau nonaktif
  border: '#E3E7EF',
  divider: '#EEF1F6',
  accent: '#5267E8',
  onAccent: '#FFFFFF',
  accentText: '#3F52D6',
  accentSoft: '#ECEFFD',
  hero: '#172033',
  onHero: '#FFFFFF',
  onHeroMuted: '#B9C1D9',
  heroInner: '#222C44',
  nowLine: '#E5484D',
  success: '#166534',
  successSoft: '#E4F5EB',
  warning: '#8A3B07',
  warningSoft: '#FDF1DF',
  danger: '#B42318',
  dangerSoft: '#FDECEC',
  dashed: '#8A93A6',
};

const dark: typeof light = {
  dark: true,
  bg: '#0E121B',
  surface: '#171C27',
  surfaceMuted: '#1E2431',
  text: '#E9ECF3',
  textSecondary: '#A3ACBF',
  textDisabled: '#8A93A6',
  border: '#2A3141',
  divider: '#222836',
  accent: '#5267E8',
  onAccent: '#FFFFFF',
  accentText: '#9DABFF',
  accentSoft: '#1F2550',
  hero: '#1F2A4A',
  onHero: '#FFFFFF',
  onHeroMuted: '#C3CAE0',
  heroInner: '#2A3760',
  nowLine: '#FF6369',
  success: '#86EFAC',
  successSoft: '#14301F',
  warning: '#FCD34D',
  warningSoft: '#3A2710',
  danger: '#FCA5A5',
  dangerSoft: '#3B1717',
  dashed: '#8A93A6',
};

export type Theme = typeof light;

export const radius = { sm: 10, md: 12, lg: 16, xl: 20, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const font = {
  h1: { fontSize: 26, fontWeight: '700' as const, letterSpacing: -0.4 },
  h2: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 15 },
  label: { fontSize: 13, fontWeight: '600' as const },
  caption: { fontSize: 12 },
  tabular: { fontVariant: ['tabular-nums' as const] },
};

export function useTheme(): Theme {
  const system = useColorScheme();
  const { settings } = useApp();
  const mode = settings.theme === 'system' ? (system === 'dark' ? 'dark' : 'light') : settings.theme;
  return mode === 'dark' ? dark : light;
}
