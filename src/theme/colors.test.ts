import { darkColors, lightColors, type ColorRoles } from './colors';
import { contrastRatio } from './contrast';

const AA_TEXT = 4.5;
const AA_LARGE = 3;

const pairs: [keyof ColorRoles, keyof ColorRoles, number][] = [
  ['text', 'background', AA_TEXT],
  ['text', 'surface', AA_TEXT],
  ['textMuted', 'background', AA_TEXT],
  ['textMuted', 'surface', AA_TEXT],
  ['textSubtle', 'surface', AA_TEXT],
  ['textSubtle', 'background', AA_TEXT],
  ['onPrimary', 'primary', AA_TEXT],
  ['onPrimary', 'primaryHighlight', AA_TEXT],
  ['onAccent', 'accentHighlight', AA_TEXT],
  ['onPrimarySoft', 'primarySoft', AA_TEXT],
  ['primary', 'surface', AA_LARGE],
  ['primary', 'background', AA_TEXT],
  ['onAccent', 'accent', AA_TEXT],
  ['success', 'successSoft', AA_TEXT],
  ['warning', 'warningSoft', AA_TEXT],
  ['danger', 'dangerSoft', AA_TEXT],
  ['info', 'infoSoft', AA_TEXT],
  ['danger', 'surface', AA_TEXT],
  ['onHero', 'hero', AA_TEXT],
  ['onHeroMuted', 'hero', AA_TEXT],
  ['onHero', 'heroGlow', AA_TEXT],
  ['onHeroMuted', 'heroGlow', AA_TEXT],
  ['primary', 'primarySoft', AA_TEXT],
  ['borderStrong', 'surface', AA_LARGE],
  ['textMuted', 'surfaceSunken', AA_LARGE],
  ['warning', 'background', AA_TEXT],
  ['danger', 'background', AA_TEXT],
];

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
])('%s theme contrast', (_name, colors) => {
  it.each(pairs)('%s on %s meets %d:1', (fg, bg, min) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(min);
  });
});
