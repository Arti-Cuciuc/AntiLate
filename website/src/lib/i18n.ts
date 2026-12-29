import { en } from './en.ts';

/** Every page has one language, set in its HTML: "/" is Russian, "/en/" is English. */
export const language: 'ru' | 'en' =
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'ru';

/** Address of the same page part in the current language. */
export const homePath = language === 'en' ? '/en/' : '/';

export type TextKey = keyof typeof en;

/** The Russian text is the key, as in the app. */
export function t(key: TextKey, params?: Record<string, string | number>): string {
  const text = language === 'en' ? en[key] : key;
  return params ? text.replace(/\{(\w+)\}/g, (match, name) => String(params[name] ?? match)) : text;
}
