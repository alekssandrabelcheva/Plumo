import { useColorScheme } from 'react-native';

export const LIGHT = {
  dark: false,
  bg: '#fbf8f5', card: '#fbf8f5', ink: '#2d2420', mute: '#8f8079', line: '#ebe3dc',
  rose: '#c4826f', deep: '#7c4434', cell: '#efe8e2', danger: '#b3412e', onRose: '#fffcf9',
};

export const DARK = {
  dark: true,
  bg: '#1a1513', card: '#1a1513', ink: '#f2e9e3', mute: '#a8988f', line: '#2f2722',
  rose: '#d99b87', deep: '#efb9a6', cell: '#2a221e', danger: '#ef8a76', onRose: '#1a1513',
};

export const AREA_COLORS = ['#7c4434', '#c4826f', '#d8b48c', '#8d9a82', '#a9796b', '#7d8ca3', '#b39bb5', '#a39462'];

export const F = {
  serif: 'CormorantGaramond_600SemiBold',
  serifItalic: 'CormorantGaramond_500Medium_Italic',
  sans: 'DMSans_400Regular',
  sansMed: 'DMSans_500Medium',
  sansBold: 'DMSans_600SemiBold',
};

export function useTheme() {
  return useColorScheme() === 'dark' ? DARK : LIGHT;
}

// Area colour, lightened a little in dark mode so the deep brown stays visible.
// Colour of a habit's or goal's area; a quiet grey when it has none.
export function areaColorOf(set, id, theme) {
  const a = set.areas.find((x) => x.id === id);
  return a ? areaColor(a.c, theme) : theme.line;
}

export function areaColor(c, theme) {
  const base = AREA_COLORS[c % AREA_COLORS.length];
  return theme && theme.dark ? mix(base, '#ffffff', 0.18) : base;
}

function hex(h) {
  const s = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
}

// Linear blend of two hex colours: t = 0 → a, t = 1 → b.
export function mix(a, b, t) {
  const x = hex(a);
  const y = hex(b);
  const k = Math.max(0, Math.min(1, t));
  return (
    '#' +
    x
      .map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0'))
      .join('')
  );
}
