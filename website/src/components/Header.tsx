import { useEffect, useState } from 'react';
import { Wordmark } from './Wordmark';
import { DownloadButton } from './DownloadProvider';
import { ThemeSwitch } from './ThemeSwitch';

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
      <ThemeSwitch />
      <a className="wordmark" href="#top" aria-label="AntiLate, в начало"><Wordmark /></a>
      <DownloadButton compact />
    </div>
  </header>;
}
