import { Wordmark } from './components/Wordmark';
import { Header } from './components/Header';
import { DownloadProvider } from './components/DownloadProvider';
import { Morning } from './sections/Morning';
import { Features } from './sections/Features';
import { Questions } from './sections/Questions';
import { REPOSITORY, RELEASES_URL } from './lib/release';

export function App() {
  return <DownloadProvider>
    <a href="#main" className="skip-link">Перейти к содержимому</a>
    <div id="top" />
    <Header />
    <main id="main"><Morning /><Features /><Questions /></main>
    <footer className="page-container site-footer">
      <a href="#top" className="wordmark" aria-label="AntiLate, в начало"><Wordmark /></a>
      <nav aria-label="Ссылки проекта">
        <a href={REPOSITORY} target="_blank" rel="noreferrer">Исходный код</a>
        <a href={RELEASES_URL} target="_blank" rel="noreferrer">Все версии</a>
      </nav>
    </footer>
  </DownloadProvider>;
}
