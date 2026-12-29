import { language } from '../lib/i18n.ts';

/** Leads to the same page in the other language and is written in that language. */
export function LanguageLink({ full = false }: { full?: boolean }) {
  const [href, lang, name] = language === 'en' ? ['/', 'ru', 'Русский'] : ['/en/', 'en', 'English'];
  return <a className={full ? undefined : 'language-link'} href={href} hrefLang={lang} lang={lang} aria-label={full ? undefined : name}>
    {full ? name : lang.toUpperCase()}
  </a>;
}
