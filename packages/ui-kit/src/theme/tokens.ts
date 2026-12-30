/** Paleta oficial do manual da marca. Nenhum componente usa estes valores direto: eles passam pelo tema. */
export const brand = {
  wine: '#953048',
  magenta: '#DE3167',
  graphite: '#727376',
  navy: '#383966',
  indigo: '#3D4A98',
} as const;

export interface Theme {
  color: {
    canvas: string;
    surface: string;
    surfaceSunken: string;
    line: string;
    lineStrong: string;
    text: string;
    textMuted: string;
    primary: string;
    primaryHover: string;
    onPrimary: string;
    primarySoft: string;
    onPrimarySoft: string;
    /** Decorativo e textos grandes. Para texto pequeno, use `accentText`. */
    accent: string;
    accentText: string;
    accentSoft: string;
    success: string;
    successSoft: string;
    warning: string;
    warningSoft: string;
    danger: string;
    dangerSoft: string;
    focus: string;
  };
  font: { family: string };
  text: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
    '2xl': string;
    display: string;
  };
  space: {
    1: string;
    2: string;
    3: string;
    4: string;
    5: string;
    6: string;
    8: string;
    10: string;
  };
  /** `ribbon` repete os cantos alternados da fita do símbolo "S". */
  radius: { sm: string; md: string; pill: string; ribbon: string };
  control: { height: string; paddingX: string };
  shadow: { raised: string; overlay: string };
  motion: { fast: string; ease: string };
}
