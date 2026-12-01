import { THEMES, type ThemePalette } from '../../context/DisplaySettingsProvider';
import type { ThemeName } from '../../lib/api';

export const DEFAULT_VOCABULARY_THEME: ThemePalette = THEMES.cream;

export function resolveVocabularyTheme(themeName: ThemeName): ThemePalette {
  return THEMES[themeName];
}
