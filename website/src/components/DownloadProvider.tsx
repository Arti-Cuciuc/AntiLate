import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { findLatestApk, RELEASES_URL, safeDownloadUrl } from '../lib/release';
import { Arrow } from './Icons';
import { t } from '../lib/i18n.ts';

const DownloadContext = createContext<{ busy: boolean; error: string; download: () => Promise<void> } | null>(null);

export function DownloadProvider({ children }: { children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const cachedUrl = useRef(safeDownloadUrl(import.meta.env.VITE_APK_URL) ?? safeDownloadUrl(import.meta.env.VITE_BUNDLED_APK_URL));

  async function download() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const url = cachedUrl.current ?? await findLatestApk(controller.signal);
      cachedUrl.current = url;
      window.location.assign(url);
    } catch (reason) {
      setError(reason instanceof Error && reason.name !== 'AbortError'
        ? reason.message : t('Сервер не ответил вовремя. Попробуйте ещё раз или откройте GitHub Releases.'));
    } finally {
      window.clearTimeout(timeout);
      lock.current = false;
      setBusy(false);
    }
  }
  return <DownloadContext.Provider value={{ busy, error, download }}>{children}</DownloadContext.Provider>;
}

export function DownloadButton({ compact = false }: { compact?: boolean }) {
  const context = useContext(DownloadContext)!;
  return <button className={`download-button ${compact ? 'download-button-compact' : ''}`}
    aria-label={compact ? t('Скачать APK') : undefined} onClick={() => void context.download()} disabled={context.busy} aria-busy={context.busy}>
    <span>{context.busy ? (compact ? t('Ищем…') : t('Ищем файл…')) : compact ? t('Скачать') : t('Скачать APK')}</span><Arrow direction="down" />
  </button>;
}

export function DownloadStatus() {
  const context = useContext(DownloadContext)!;
  useEffect(() => {
    if (!context.error) return;
    document.getElementById('download-status')?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'start',
    });
  }, [context.error]);
  return <div id="download-status" role="status" className="download-status" aria-live="polite">
    {context.error && <><p>{context.error}</p><a href={RELEASES_URL} target="_blank" rel="noreferrer">{t('Открыть список релизов ↗')}</a></>}
  </div>;
}
