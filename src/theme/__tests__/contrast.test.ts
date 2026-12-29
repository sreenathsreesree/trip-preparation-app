import { colors } from '../colors';

type Rgba = [number, number, number, number];
const parse = (hex: string): Rgba => [1, 3, 5, 7].map((i) => (i === 7 && hex.length < 9 ? 1 : parseInt(hex.slice(i, i + 2), 16) / 255)) as Rgba;
const over = ([r, g, b, a]: Rgba, [R, G, B]: Rgba): Rgba => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a), 1];
const luminance = ([r, g, b]: Rgba) => {
  const f = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (text: string, surface: string) => {
  const bg = parse(surface);
  const [a, b] = [luminance(over(parse(text), bg)), luminance(bg)].sort((x, y) => y - x) as [number, number];
  return (a + 0.05) / (b + 0.05);
};

describe('text contrast (WCAG AA, 4.5:1)', () => {
  const surfaces = ['background', 'backgroundElevated', 'surface', 'surfaceRaised'] as const;
  const texts = ['textPrimary', 'textSecondary', 'textMuted', 'accent', 'info', 'warning', 'danger', 'neutral'] as const;
  it.each(texts.flatMap((t) => surfaces.map((s) => [t, s] as const)))('%s on %s is readable', (t, s) => {
    expect(contrast(colors[t], colors[s])).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps the levels of emphasis apart', () => {
    expect(contrast(colors.textPrimary, colors.surface)).toBeGreaterThan(contrast(colors.textSecondary, colors.surface) + 1);
    expect(contrast(colors.textSecondary, colors.surface)).toBeGreaterThan(contrast(colors.textMuted, colors.surface) + 1);
  });
});
