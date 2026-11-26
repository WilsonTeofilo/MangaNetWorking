import { DEFAULT_PROSE_SETTINGS, ProseSettings, ProseTheme } from './readerTypes';

export const PROSE_SETTINGS_STORAGE_KEY = 'mn-prose-settings';
export const PROSE_THEME_STORAGE_KEY = 'mn:prose-theme';
export const VALID_PROSE_THEMES: ProseTheme[] = ['dark', 'sepia', 'light', 'amoled'];

function isValidProseTheme(value: unknown): value is ProseTheme {
  return typeof value === 'string' && VALID_PROSE_THEMES.includes(value as ProseTheme);
}

/**
 * Carrega as preferências tipográficas e tema de leitura de prosa do localStorage.
 */
export function loadProseSettings(): ProseSettings {
  try {
    const savedTheme = window.localStorage.getItem(PROSE_THEME_STORAGE_KEY);
    const raw = window.localStorage.getItem(PROSE_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const rawTheme = isValidProseTheme(savedTheme) ? savedTheme : parsed.theme;
      return {
        fontSize: Number(parsed.fontSize) || DEFAULT_PROSE_SETTINGS.fontSize,
        lineHeight: Number(parsed.lineHeight) || DEFAULT_PROSE_SETTINGS.lineHeight,
        maxWidth: Number(parsed.maxWidth) || DEFAULT_PROSE_SETTINGS.maxWidth,
        serif: parsed.serif !== false,
        theme: isValidProseTheme(rawTheme) ? rawTheme : DEFAULT_PROSE_SETTINGS.theme,
      };
    }
    if (isValidProseTheme(savedTheme)) {
      return { ...DEFAULT_PROSE_SETTINGS, theme: savedTheme };
    }
  } catch {
    // localStorage indisponível
  }
  return DEFAULT_PROSE_SETTINGS;
}

/**
 * Persiste apenas o tema ativo de prosa em `mn:prose-theme`.
 */
export function saveProseTheme(theme: ProseTheme): void {
  try {
    window.localStorage.setItem(PROSE_THEME_STORAGE_KEY, theme);
  } catch {
    // localStorage indisponível
  }
}

/**
 * Persiste o objeto completo de configurações de leitura e sincroniza `mn:prose-theme`.
 */
export function saveProseSettings(settings: ProseSettings): void {
  try {
    window.localStorage.setItem(PROSE_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    window.localStorage.setItem(PROSE_THEME_STORAGE_KEY, settings.theme);
  } catch {
    // localStorage indisponível
  }
}
