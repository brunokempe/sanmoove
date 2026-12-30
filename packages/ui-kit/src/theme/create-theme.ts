import type { Theme } from './tokens.ts';

export type ThemeOverrides = { [Group in keyof Theme]?: Partial<Theme[Group]> };

/** Deriva um tema de outro, trocando somente os tokens informados. */
export function createTheme(overrides: ThemeOverrides, base: Theme): Theme {
  const groups = Object.keys(base) as (keyof Theme)[];
  return Object.fromEntries(
    groups.map((group) => [group, { ...base[group], ...overrides[group] }]),
  ) as unknown as Theme;
}

const toKebabCase = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Converte o tema em variáveis CSS: `color.textMuted` vira `--sm-color-text-muted`. */
export function themeToCssVariables(theme: Theme): Record<`--sm-${string}`, string> {
  return Object.fromEntries(
    Object.entries(theme).flatMap(([group, tokens]) =>
      Object.entries(tokens as Record<string, string>).map(([name, value]) => [
        `--sm-${group}-${toKebabCase(name)}`,
        value,
      ]),
    ),
  );
}
