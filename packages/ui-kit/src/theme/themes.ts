import { createTheme } from './create-theme.ts';
import { brand, type Theme } from './tokens.ts';

export const lightTheme: Theme = {
  color: {
    canvas: '#F4F5FA',
    surface: '#FFFFFF',
    surfaceSunken: '#ECEEF6',
    line: '#DDE0EC',
    lineStrong: '#8388A6',
    text: '#24254A',
    textMuted: '#5C5E70',
    primary: brand.indigo,
    primaryHover: brand.navy,
    onPrimary: '#FFFFFF',
    primarySoft: '#E6E9F7',
    onPrimarySoft: brand.navy,
    accent: brand.magenta,
    accentText: brand.wine,
    accentSoft: '#FCE8EE',
    success: '#1C6B4A',
    successSoft: '#E2F3EB',
    warning: '#7A4B00',
    warningSoft: '#FDF1D8',
    danger: '#A3213C',
    dangerSoft: '#FCE8EC',
    focus: brand.indigo,
  },
  font: { family: "'Underscore Fix', 'Metropolis', 'Montserrat', 'Segoe UI', sans-serif" },
  text: {
    xs: '0.75rem',
    sm: '0.875rem',
    md: '1rem',
    lg: '1.1875rem',
    xl: '1.5rem',
    '2xl': '2rem',
    display: 'clamp(2.5rem, 7.2vw, 5.75rem)',
  },
  space: {
    1: '0.25rem',
    2: '0.5rem',
    3: '0.75rem',
    4: '1rem',
    5: '1.5rem',
    6: '2rem',
    8: '3rem',
    10: '4.5rem',
  },
  radius: { sm: '4px', md: '8px', pill: '999px', ribbon: '28px 6px 28px 6px' },
  control: { height: '2.875rem', paddingX: '1.125rem' },
  shadow: {
    raised: '0 1px 2px rgb(36 37 74 / 0.08)',
    overlay: '0 18px 48px rgb(36 37 74 / 0.22)',
  },
  motion: { fast: '160ms', ease: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
};

/** Áreas escuras da loja, como o rodapé e a chamada principal. */
export const nightTheme = createTheme(
  {
    color: {
      canvas: brand.navy,
      surface: '#44457A',
      surfaceSunken: '#2C2D54',
      line: '#5A5C92',
      lineStrong: '#A3A6CF',
      text: '#FFFFFF',
      textMuted: '#D3D5EA',
      primary: '#FFFFFF',
      primaryHover: '#E6E9F7',
      onPrimary: brand.navy,
      primarySoft: '#4F5189',
      onPrimarySoft: '#FFFFFF',
      accentText: '#FFC2D3',
      focus: '#FFFFFF',
    },
  },
  lightTheme,
);

/** Painel administrativo: mesma marca, controles mais compactos. */
export const adminTheme = createTheme(
  { control: { height: '2.5rem', paddingX: '0.875rem' } },
  lightTheme,
);
