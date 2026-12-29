import { useCallback, useEffect, useRef, useState } from 'react';
import { File } from 'expo-file-system';

import { canSaveTextFile, saveTextFile } from '../../modules/antilate-alarm/src';
import { loadBackupDate, saveBackupDate } from '../storage/backup-date-storage';
import {
  BackupError,
  parseBackup,
  serializeBackup,
  type BackupData,
  type ParsedBackup,
} from '../utils/backup';
import { formatResolvedDate, toLocalDateId } from '../utils/date';
import { t } from '../i18n/translate';

// Far above any real backup; protects from picking a video by mistake.
const MAX_FILE_BYTES = 10 * 1024 * 1024;

type Options = { data: BackupData; onRestore: (data: BackupData) => void };
export type BackupMessage = { text: string; isError?: boolean };

export function useBackup({ data, onRestore }: Options) {
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<BackupMessage | null>(null);
  const [candidate, setCandidate] = useState<ParsedBackup | null>(null);
  // Data replaced by the last restore. Kept only while its screen is open, so an
  // undo can never discard changes made later.
  const [previous, setPrevious] = useState<BackupData | null>(null);
  const lock = useRef(false);

  useEffect(() => {
    void loadBackupDate().then(setSavedAt).catch(() => {});
  }, []);

  async function run(action: () => Promise<void>, failure: string) {
    if (lock.current) return;
    lock.current = true;
    setIsBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setMessage({ text: error instanceof BackupError ? error.message : failure, isError: true });
    } finally {
      lock.current = false;
      setIsBusy(false);
    }
  }

  const save = () =>
    run(async () => {
      const now = new Date();
      const saved = await saveTextFile(`AntiLate-${toLocalDateId(now)}.json`, serializeBackup(data, now));
      if (!saved) return;
      setSavedAt(now);
      setMessage({ text: t('Копия сохранена.') });
      // The file is already written; a missing date only affects the hint.
      await saveBackupDate(now).catch(() => {});
    }, t('Не удалось сохранить копию. Выберите другую папку и попробуйте ещё раз.'));

  const choose = () =>
    run(async () => {
      // Messengers and cloud storage often lose the JSON type, so show every file.
      const picked = await File.pickFileAsync({ mimeTypes: ['*/*'] });
      if (picked.canceled) return;
      if (picked.result.size > MAX_FILE_BYTES)
        throw new BackupError(t('Это не резервная копия AntiLate. Выберите другой файл.'));
      setCandidate(parseBackup(await picked.result.text()));
    }, t('Не удалось прочитать файл. Попробуйте выбрать его ещё раз.'));

  function restore() {
    if (!candidate) return;
    setPrevious(data);
    onRestore(candidate.data);
    setCandidate(null);
    setMessage({ text: t('Данные восстановлены.') });
  }

  function undo() {
    if (!previous) return;
    onRestore(previous);
    setPrevious(null);
    setMessage({ text: t('Прежние данные возвращены.') });
  }

  const reset = useCallback(() => {
    setMessage(null);
    setCandidate(null);
    setPrevious(null);
  }, []);

  return {
    reset,
    data,
    isSupported: canSaveTextFile(),
    lastBackup: savedAt && formatResolvedDate(savedAt),
    isBusy,
    message,
    candidate,
    canUndo: previous !== null,
    save,
    choose,
    restore,
    cancel: () => setCandidate(null),
    undo,
  };
}
