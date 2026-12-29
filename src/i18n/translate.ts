import { de } from './de';
import { en } from './en';
import { es } from './es';
import { ro } from './ro';

export const LANGUAGES = ['ru', 'en', 'ro', 'es', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];
export type LanguagePreference = Language | 'system';

/** The Russian text is the key; every other dictionary must have the same keys. */
export type TextKey = keyof typeof en;
export type Dictionary = Record<TextKey, string>;

const DICTIONARIES: Record<Exclude<Language, 'ru'>, Dictionary> = { en, ro, es, de };

// One value for the interface and for background work, which runs without React.
let language: Language = 'ru';

export function getLanguage() {
  return language;
}

export function setLanguage(next: Language) {
  language = next;
}

function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((item) => item === value);
}

export function parsePreference(value: unknown): LanguagePreference {
  return isLanguage(value) ? value : 'system';
}

/** The first supported language of the phone, in the user's order. English is the fallback. */
export function resolveLanguage(
  preference: LanguagePreference,
  deviceLanguages: readonly (string | null | undefined)[],
): Language {
  if (preference !== 'system') return preference;
  return deviceLanguages.find(isLanguage) ?? 'en';
}

type Params = Record<string, string | number>;

export function t(key: TextKey, params?: Params): string {
  const text = language === 'ru' ? key : DICTIONARIES[language][key];
  // One pass, so braces typed by the user inside a value stay as they are.
  return params
    ? text.replace(/\{(\w+)\}/g, (match, name) => String(params[name] ?? match))
    : text;
}

function pluralForm(count: number) {
  const [ten, hundred] = [count % 10, count % 100];
  switch (language) {
    case 'ru':
      if (ten === 1 && hundred !== 11) return 0;
      return ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? 1 : 2;
    case 'ro':
      if (count === 1) return 0;
      return count === 0 || (hundred >= 1 && hundred <= 19) ? 1 : 2;
    default:
      return count === 1 ? 0 : 1;
  }
}

/** The key holds every form, separated by "|". */
export function plural(count: number, key: Extract<TextKey, `${string}|${string}`>) {
  return `${count} ${t(key).split('|')[pluralForm(count)]}`;
}
