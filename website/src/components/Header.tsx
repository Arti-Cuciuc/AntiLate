import { useEffect, useState } from 'react';
import { Wordmark } from './Wordmark';
import { DownloadButton } from './DownloadProvider';
import { LanguageLink } from './LanguageLink';
import { ThemeSwitch } from './ThemeSwitch';
import { t } from '../lib/i18n.ts';

/** The app's navigation island: control, wordmark, main action. It narrows on scroll the same way. */
export function Header() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const update = () => setCollapsed(current => window.scrollY > 12 || (current && window.scrollY > 0));
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return <header className="site-header">
    <div className={'header-island ' + (collapsed ? 'collapsed' : '')}>
      <div className="header-controls"><ThemeSwitch /><LanguageLink /></div>
      <a className="wordmark" href="#top" aria-label={t('AntiLate, в начало')}><Wordmark /></a>
      <DownloadButton compact />
    </div>
  </header>;
}
