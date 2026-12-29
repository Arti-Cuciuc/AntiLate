import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import { getLanguage, t, type Language, type LanguagePreference } from '../i18n/translate';
import {
  ensureLanguage,
  getLanguagePreference,
  isLanguageChosen,
  refreshDeviceLanguage,
  saveLanguagePreference,
} from '../storage/language-storage';

type LanguageContextValue = {
  language: Language;
  preference: LanguagePreference;
  setPreference: (preference: LanguagePreference) => void;
  storageError: string | null;
  /** The first launch screen is still waiting for an answer. */
  needsChoice: boolean;
  confirm: () => void;
};
const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<Pick<LanguageContextValue, 'language' | 'preference'> | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [needsChoice, setNeedsChoice] = useState(false);
  const revision = useRef(0);

  useEffect(() => {
    let active = true;
    const sync = () => {
      if (active) setState({ language: getLanguage(), preference: getLanguagePreference() });
    };
    void ensureLanguage().then(() => {
      if (active) setNeedsChoice(!isLanguageChosen());
      sync();
    });
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState !== 'active') return;
      void ensureLanguage().then(() => {
        refreshDeviceLanguage();
        sync();
      });
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const setPreference = useCallback((preference: LanguagePreference) => {
    const currentRevision = ++revision.current;
    const saved = saveLanguagePreference(preference);
    setStorageError(null);
    setState({ language: getLanguage(), preference });
    void saved.catch(() => {
      if (revision.current === currentRevision)
        setStorageError(t('Язык применён, но не сохранён. Нажмите на него ещё раз.'));
    });
  }, []);

  // Continuing without a tap keeps the shown language, even if the phone's changes later.
  const confirm = useCallback(() => {
    setPreference(getLanguage());
    setNeedsChoice(false);
  }, [setPreference]);

  // The first frame must already be in the right language.
  if (!state) return null;
  return (
    <LanguageContext.Provider value={{ ...state, setPreference, storageError, needsChoice, confirm }}>
      {children}
    </LanguageContext.Provider>
  );
}

/** Screens call t() directly; the root uses this hook so a new language redraws them all. */
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}
