import type { ProseTheme } from '../../types';

export type { ProseTheme };

export interface ProseBlock {
  type: 'text' | 'illustration' | 'image' | 'separator' | 'system_box';
  src?: string;
  altText?: string;
  content?: {
    text?: string;
    title?: string;
    fileId?: string;
    src?: string;
    altText?: string;
    width?: number;
    height?: number;
    style?: string;
  };
}

export interface ProseSettings {
  fontSize: number;
  lineHeight: number;
  maxWidth: number;
  serif: boolean;
  theme: ProseTheme;
}

/** Trecho (parágrafo) salvo localmente pelo leitor. Máximo de 5 por capítulo. */
export interface ProseMark {
  id: string;
  blockIndex: number;
  excerpt: string;
  createdAt: string;
}

export type ReadingMode = 'paginated' | 'vertical';
export type MangaReadingDirection = 'rtl' | 'ltr';
export type MangaFitMode = 'fit-height' | 'fit-width' | 'original';
export type MangaSpreadMode = 'single' | 'double';

export const DEFAULT_PROSE_SETTINGS: ProseSettings = {
  fontSize: 18,
  lineHeight: 1.9,
  maxWidth: 720,
  serif: true,
  theme: 'dark',
};

export interface ProseThemePalette {
  label: string;
  swatchBg: string;
  swatchBorder: string;
  pageBg: string;
  text: string;
  muted: string;
  surface: string;
  border: string;
  systemBoxBg: string;
  systemBoxBorder: string;
  systemBoxTitle: string;
}

export const PROSE_THEME_STYLES: Record<ProseTheme, ProseThemePalette> = {
  dark: {
    label: 'Escuro',
    swatchBg: '#0B0B0C',
    swatchBorder: '#3A3A40',
    pageBg: 'var(--mn-ink)',
    text: 'var(--mn-paper)',
    muted: 'var(--mn-mute)',
    surface: 'var(--mn-ink-2)',
    border: 'var(--mn-line)',
    systemBoxBg: '#151518',
    systemBoxBorder: 'var(--mn-yellow)',
    systemBoxTitle: 'var(--mn-yellow)',
  },
  sepia: {
    label: 'Sépia',
    swatchBg: '#F4ECD8',
    swatchBorder: '#C7B697',
    pageBg: '#F4ECD8',
    text: '#3B2F23',
    muted: '#6E5A44',
    surface: '#EAE0C8',
    border: '#C7B697',
    systemBoxBg: '#E6D9BD',
    systemBoxBorder: '#8B5E2B',
    systemBoxTitle: '#7A4E1D',
  },
  light: {
    label: 'Claro',
    swatchBg: '#FAF9F6',
    swatchBorder: '#D4D0C8',
    pageBg: '#FAF9F6',
    text: '#1A1A1A',
    muted: '#575550',
    surface: '#EFECE6',
    border: '#D4D0C8',
    systemBoxBg: '#F0EDE5',
    systemBoxBorder: '#1A1A1A',
    systemBoxTitle: '#1A1A1A',
  },
  amoled: {
    label: 'AMOLED',
    swatchBg: '#000000',
    swatchBorder: '#2A2A2E',
    pageBg: '#000000',
    text: '#EAEAEA',
    muted: '#9A9AA0',
    surface: '#0C0C0E',
    border: '#27272A',
    systemBoxBg: '#08080A',
    systemBoxBorder: 'var(--mn-yellow)',
    systemBoxTitle: 'var(--mn-yellow)',
  },
};
