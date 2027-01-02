import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Three colour palettes, each with a light and a dark version. Forest is the default (and the app icon);
// Clay was the original.
// rose is the accent and deep the strong colour, whatever their hue; fill is for filled buttons
// (dark enough for white text to pass contrast checks); undo is for text on the dark Undo bar.
// areas: eight colours that stay distinguishable from each other in a chart. An area saves its
// place in this list, not the colour, so changing palette recolours the areas too.
export const PALETTES = {
  forest: {
    name: 'Forest',
    light: {
      bg: '#f8f9f5', card: '#f8f9f5', ink: '#232922', mute: '#626b5f', line: '#e1e6db',
      rose: '#6f9673', deep: '#33553f', cell: '#e8ece3', danger: '#b03a2e', onRose: '#fbfdf9',
      fill: '#33553f', thumb: '#ffffff', track: '#ccd4c6', undo: '#b6d6b6',
    },
    dark: {
      bg: '#131814', card: '#131814', ink: '#e7ede4', mute: '#98a396', line: '#252c25',
      rose: '#93b995', deep: '#b6d6b6', cell: '#1f2620', danger: '#ef8a76', onRose: '#131814',
      fill: '#93b995', thumb: '#e7ede4', track: '#384238', undo: '#33553f',
    },
    areas: ['#33553f', '#6f9673', '#d4b878', '#6d8ea6', '#a8703f', '#a3a05c', '#7c7396', '#3f8583'],
  },
  clay: {
    name: 'Clay',
    light: {
      bg: '#fbf8f5', card: '#fbf8f5', ink: '#2d2420', mute: '#76685f', line: '#ebe3dc',
      rose: '#c4826f', deep: '#7c4434', cell: '#efe8e2', danger: '#b3412e', onRose: '#fffcf9',
      fill: '#7c4434', thumb: '#ffffff', track: '#d9cec6', undo: '#f1c3b4',
    },
    dark: {
      bg: '#1a1513', card: '#1a1513', ink: '#f2e9e3', mute: '#a8988f', line: '#2f2722',
      rose: '#d99b87', deep: '#efb9a6', cell: '#2a221e', danger: '#ef8a76', onRose: '#1a1513',
      fill: '#d99b87', thumb: '#f2e9e3', track: '#4a3d36', undo: '#7c4434',
    },
    areas: ['#7c4434', '#c4826f', '#d8b48c', '#8d9a82', '#6f8796', '#b48aa0', '#a39462', '#4f6f68'],
  },
  ocean: {
    name: 'Ocean',
    light: {
      bg: '#f7f9fa', card: '#f7f9fa', ink: '#1f2830', mute: '#5f6b75', line: '#dfe5e9',
      rose: '#5f8bb0', deep: '#2b4a68', cell: '#e6ebef', danger: '#b03a2e', onRose: '#fbfdff',
      fill: '#2b4a68', thumb: '#ffffff', track: '#c9d2d9', undo: '#abcdea',
    },
    dark: {
      bg: '#12171b', card: '#12171b', ink: '#e6ecf1', mute: '#93a0aa', line: '#232b32',
      rose: '#86b0d3', deep: '#abcdea', cell: '#1e262c', danger: '#ef8a76', onRose: '#12171b',
      fill: '#86b0d3', thumb: '#e6ecf1', track: '#36424b', undo: '#2b4a68',
    },
    areas: ['#2b4a68', '#5f8bb0', '#d2b784', '#86a08a', '#8a7ba6', '#3f8a8c', '#a5713f', '#7d8790'],
  },
};
Object.values(PALETTES).forEach((p) => {
  // edge: outlines of things you tap (circles, chips, boxes), 3:1 against the page. line is only for dividers.
  // water: the glasses on Today.
  p.light = { ...p.light, dark: false, areas: p.areas, edge: mix(p.light.mute, p.light.bg, 0.25), water: '#568ea7' };
  p.dark = { ...p.dark, dark: true, areas: p.areas, edge: mix(p.dark.mute, p.dark.bg, 0.4), water: '#8fb3c4' };
});

// The chosen palette belongs to this phone, like reminders: it isn't part of the planner or the
// backup, and it also colours the sign-in page.
const PALETTE_KEY = 'plumo.palette';
export const DEFAULT_PALETTE = 'forest';
const listeners = new Set();
let palette = null; // null until read from the phone
const show = (id) => {
  palette = PALETTES[id] ? id : DEFAULT_PALETTE;
  listeners.forEach((f) => f());
};
const subscribe = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
AsyncStorage.getItem(PALETTE_KEY).then((v) => palette || show(v)).catch(() => palette || show(DEFAULT_PALETTE));

export function setPalette(id) {
  show(id);
  AsyncStorage.setItem(PALETTE_KEY, palette).catch(() => {});
}

// The palette's id, or null while it's still being read.
export const usePalette = () => useSyncExternalStore(subscribe, () => palette, () => palette);

export const F = {
  serif: 'CormorantGaramond_600SemiBold',
  serifItalic: 'CormorantGaramond_500Medium_Italic',
  sans: 'DMSans_400Regular',
  sansMed: 'DMSans_500Medium',
  sansBold: 'DMSans_600SemiBold',
};

export function useTheme() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return PALETTES[usePalette() || DEFAULT_PALETTE][scheme];
}

// Area colour, lightened a little in dark mode so the deep brown stays visible.
// Colour of a habit's or goal's area; a quiet grey when it has none.
export function areaColorOf(set, id, theme) {
  // With no area (or life areas turned off) things use the palette's accent.
  const a = set.areasOn === false ? null : set.areas.find((x) => x.id === id);
  return a ? areaColor(a.c, theme) : theme.rose;
}

export function areaColor(c, theme) {
  const base = theme.areas[c % theme.areas.length];
  return theme.dark ? mix(base, '#ffffff', 0.18) : base;
}

function hex(h) {
  const s = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
}

// Black or white, whichever reads better on a colour.
export function onColor(c) {
  const [r, g, b] = hex(c).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (l + 0.05) >= 4.5 ? '#ffffff' : '#1b201a';
}

// Five colour levels for the year view, from empty (the track colour) to strongest.
export function ramp(th, base = th.rose) {
  return th.dark
    ? [th.track, mix(th.track, base, 0.4), mix(th.track, base, 0.75), base, mix(base, th.ink, 0.65)]
    : [th.track, mix(th.track, base, 0.5), base, mix(base, '#000000', 0.2), mix(base, '#000000', 0.4)];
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
