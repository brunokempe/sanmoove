import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast.ts';
import { createTheme, themeToCssVariables } from './create-theme.ts';
import { adminTheme, lightTheme, nightTheme } from './themes.ts';

describe('motor de temas', () => {
  it('troca só os tokens informados', () => {
    const theme = createTheme({ color: { primary: '#000000' } }, lightTheme);
    expect(theme.color.primary).toBe('#000000');
    expect(theme.color.text).toBe(lightTheme.color.text);
    expect(theme.space).toEqual(lightTheme.space);
  });

  it('gera variáveis CSS em kebab-case', () => {
    const variables = themeToCssVariables(lightTheme);
    expect(variables['--sm-color-text-muted']).toBe(lightTheme.color.textMuted);
    expect(variables['--sm-control-padding-x']).toBe(lightTheme.control.paddingX);
  });
});

describe.each(Object.entries({ lightTheme, nightTheme, adminTheme }))(
  'contraste de %s',
  (_, { color }) => {
    it.each([
      ['texto / fundo', color.text, color.canvas],
      ['texto / superfície', color.text, color.surface],
      ['texto secundário / fundo', color.textMuted, color.canvas],
      ['texto secundário / superfície', color.textMuted, color.surface],
      ['botão principal', color.onPrimary, color.primary],
      ['botão principal ativo', color.onPrimary, color.primaryHover],
      ['botão secundário', color.onPrimarySoft, color.primarySoft],
      ['destaque / fundo', color.accentText, color.canvas],
      ['sucesso', color.success, color.successSoft],
      ['aviso', color.warning, color.warningSoft],
      ['erro', color.danger, color.dangerSoft],
    ])('%s atende AA', (_label, foreground, background) => {
      expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
    });
  },
);
