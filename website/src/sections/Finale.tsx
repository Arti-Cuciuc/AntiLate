import { DownloadButton } from '../components/DownloadProvider';
import { clockTime } from '../lib/demo-route';
import { t } from '../lib/i18n';
import { useMinutesNow } from './Calculator';

/** The last call to download, with the visitor's real time. */
export function Finale() {
  const now = clockTime(useMinutesNow());
  return <section className="finale page-container" aria-labelledby="finale-title">
    <h2 id="finale-title">{t('Сейчас {time}.', { time: now })}<br />{t('Ещё не поздно.')}</h2>
    <DownloadButton />
    <p className="hero-note">{t('Для Android, без регистрации')}</p>
  </section>;
}
