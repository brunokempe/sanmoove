import type { CSSProperties, ReactNode } from 'react';
import { themeToCssVariables } from './create-theme.ts';
import { lightTheme } from './themes.ts';
import type { Theme } from './tokens.ts';
import styles from './ThemeProvider.module.css';

export interface ThemeProviderProps {
  theme?: Theme;
  className?: string;
  children: ReactNode;
}

/** Aplica um tema a tudo o que estiver dentro dele. Pode ser aninhado para trocar o tema de uma região. */
export function ThemeProvider({
  theme = lightTheme,
  className = '',
  children,
}: ThemeProviderProps) {
  return (
    <div
      className={`${styles.scope} ${className}`}
      style={themeToCssVariables(theme) as CSSProperties}
    >
      {children}
    </div>
  );
}
