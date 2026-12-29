import { Wordmark } from './components/Wordmark';
import { Header } from './components/Header';
import { LanguageLink } from './components/LanguageLink';
import { DownloadProvider } from './components/DownloadProvider';
import { Morning } from './sections/Morning';
import { Calculator } from './sections/Calculator';
import { Features } from './sections/Features';
import { Finale } from './sections/Finale';
import { Questions } from './sections/Questions';
import { REPOSITORY, RELEASES_URL } from './lib/release';
import { homePath, t } from './lib/i18n.ts';

export function App() {
  return <DownloadProvider>
    <a href="#main" className="skip-link">{t('Перейти к содержимому')}</a>
    <div id="top" />
    <Header />
    <main id="main"><Morning /><Calculator /><Features /><Questions /><Finale /></main>
    <footer className="page-container site-footer">
      <a href="#top" className="wordmark" aria-label={t('AntiLate, в начало')}><Wordmark /></a>
      <nav aria-label={t('Ссылки проекта')}>
        <a href={homePath + 'privacy/'}>{t('Конфиденциальность')}</a>
        <LanguageLink full />
        <a href={REPOSITORY} target="_blank" rel="noreferrer">{t('Исходный код')}</a>
        <a href={RELEASES_URL} target="_blank" rel="noreferrer">{t('Все версии')}</a>
      </nav>
    </footer>
  </DownloadProvider>;
}
