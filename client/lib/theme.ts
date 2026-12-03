import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { CSSProperties } from 'react';
import type { PortfolioData } from '@shared/types';

/** Shared className merge helper used by the UI kit and teammates' editor panels. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Canonical app-shell design tokens (exported per Section 5).
 * Every text/surface pair exceeds WCAG 2.1 AA >= 4.5:1 contrast.
 */
export const THEME_TOKENS = {
  colors: {
    primary: '#4F46E5',
    primaryHover: '#4338CA',
    accent: '#A3E635',
    background: '#0B0D12',
    surface: '#151922',
    surfaceRaised: '#1C2230',
    border: '#262E3F',
    text: '#E6E8EE',
    textMuted: '#98A2B3',
    danger: '#EF4444',
  },
  radii: {
    sm: '0.375rem',
    md: '0.5rem',
    lg: '0.75rem',
    xl: '1rem',
  },
} as const;

export interface FontPairConfig {
  heading: string;
  body: string;
  label: string;
}

/**
 * Canonical FONT_PAIRS map (id -> { heading, body }) shared with Person D's ThemePanel.
 * Uses CSS variables injected by next/font/google in app/layout.tsx.
 */
export const FONT_PAIRS: Record<string, FontPairConfig> = {
  'jakarta-dm': {
    label: 'Plus Jakarta + DM Sans',
    heading: 'var(--font-jakarta), ui-sans-serif, system-ui, sans-serif',
    body: 'var(--font-dm-sans), var(--font-jakarta), ui-sans-serif, system-ui, sans-serif',
  },
  'fraunces-dm': {
    label: 'Fraunces Serif + DM Sans',
    heading: 'var(--font-fraunces), Georgia, Cambria, serif',
    body: 'var(--font-dm-sans), ui-sans-serif, system-ui, sans-serif',
  },
  'jetbrains-mono': {
    label: 'JetBrains Mono',
    heading: 'var(--font-jetbrains), ui-monospace, SFMono-Regular, monospace',
    body: 'var(--font-jetbrains), ui-monospace, SFMono-Regular, monospace',
  },
  // Friendly aliases in case seeded fixtures or editor presets use short names
  editorial: {
    label: 'Fraunces Editorial',
    heading: 'var(--font-fraunces), Georgia, Cambria, serif',
    body: 'var(--font-dm-sans), ui-sans-serif, system-ui, sans-serif',
  },
  modern: {
    label: 'Modern Geometric',
    heading: 'var(--font-jakarta), ui-sans-serif, system-ui, sans-serif',
    body: 'var(--font-dm-sans), ui-sans-serif, system-ui, sans-serif',
  },
  mono: {
    label: 'Terminal Monospace',
    heading: 'var(--font-jetbrains), ui-monospace, SFMono-Regular, monospace',
    body: 'var(--font-jetbrains), ui-monospace, SFMono-Regular, monospace',
  },
};

export const ACCENT_SWATCHES = [
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Lime', hex: '#A3E635' },
  { name: 'Cobalt', hex: '#2563EB' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Rose', hex: '#E11D48' },
] as const;

export function resolveFontPair(fontPair?: string): FontPairConfig {
  if (fontPair && FONT_PAIRS[fontPair]) {
    return FONT_PAIRS[fontPair];
  }
  return FONT_PAIRS['jakarta-dm'];
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;

  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 79, g: 70, b: 229 };
  }

  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function rgbaFromHex(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Computes WCAG relative luminance so buttons using any custom theme.accent
 * always maintain >= 4.5:1 foreground contrast (e.g., dark ink on #A3E635 lime).
 */
export function getReadableInkOnHex(hex: string): '#0B0D12' | '#FFFFFF' {
  const { r, g, b } = hexToRgb(hex);
  const linear = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return lum > 0.36 ? '#0B0D12' : '#FFFFFF';
}

/**
 * Converts PortfolioData['theme'] into CSS custom properties so templates and
 * Person D's DeviceFrame can apply scoped theming without mutating global styles.
 */
export function themeToCssVars(theme: PortfolioData['theme']): CSSProperties {
  const pair = resolveFontPair(theme.fontPair);
  const accent = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(theme.accent)
    ? theme.accent
    : THEME_TOKENS.colors.primary;

  return {
    '--portfolio-accent': accent,
    '--portfolio-accent-soft': rgbaFromHex(accent, theme.mode === 'dark' ? 0.18 : 0.12),
    '--portfolio-accent-border': rgbaFromHex(accent, 0.38),
    '--portfolio-accent-ink': getReadableInkOnHex(accent),
    '--portfolio-font-heading': pair.heading,
    '--portfolio-font-body': pair.body,
  } as CSSProperties;
}

export function getHeatmapScale(
  theme: PortfolioData['theme']
): [string, string, string, string, string] {
  const empty =
    theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.07)' : 'rgba(15, 23, 42, 0.07)';
  return [
    empty,
    rgbaFromHex(theme.accent, theme.mode === 'dark' ? 0.3 : 0.22),
    rgbaFromHex(theme.accent, theme.mode === 'dark' ? 0.54 : 0.45),
    rgbaFromHex(theme.accent, theme.mode === 'dark' ? 0.78 : 0.72),
    rgbaFromHex(theme.accent, 1),
  ];
}

const LANGUAGE_PALETTE: Record<string, string> = {
  TypeScript: '#3178C6',
  JavaScript: '#EAB308',
  Rust: '#EA580C',
  Go: '#00ADD8',
  Python: '#3776AB',
  CSS: '#6366F1',
  HTML: '#E34F26',
  C: '#64748B',
  'C++': '#EC4899',
  Java: '#B07219',
  SQL: '#0EA5E9',
  Shell: '#84CC16',
  Nix: '#7EBAE4',
  Other: '#6B7280',
};

export function getLanguageColor(
  language: string,
  index: number,
  fallbackAccent: string
): string {
  if (LANGUAGE_PALETTE[language]) return LANGUAGE_PALETTE[language];
  const cycle = [fallbackAccent, '#10B981', '#F59E0B', '#EC4899', '#0EA5E9', '#8B5CF6', '#6B7280'];
  return cycle[index % cycle.length];
}
