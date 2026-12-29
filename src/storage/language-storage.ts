import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import {
  getLanguage,
  parsePreference,
  resolveLanguage,
  setLanguage,
  type LanguagePreference,
} from '../i18n/translate';

const LANGUAGE_KEY = '@antilate/language/v1';

let preference: LanguagePreference = 'system';
let chosen = false;
let loading: Promise<void> | null = null;
let pendingWrite: Promise<void> = Promise.resolve();

function apply() {
  setLanguage(
    resolveLanguage(preference, getLocales().map((locale) => locale.languageCode)),
  );
}

/** Background work calls this too: it may run before the interface or without it. */
export function ensureLanguage() {
  loading ??= AsyncStorage.getItem(LANGUAGE_KEY)
    .then((value) => {
      preference = parsePreference(value);
      chosen = value !== null;
    })
    // Without the saved choice the language of the phone is still right for most people.
    .catch(() => {
      chosen = true;
    })
    .then(apply);
  return loading;
}

export function getLanguagePreference() {
  return preference;
}

/** False until the first launch screen is answered. */
export function isLanguageChosen() {
  return chosen;
}

/** The phone's language can change while the app is in the background. */
export function refreshDeviceLanguage() {
  if (preference === 'system') apply();
  return getLanguage();
}

export function saveLanguagePreference(value: LanguagePreference) {
  preference = value;
  apply();
  const write = pendingWrite
    .catch(() => {})
    .then(() => AsyncStorage.setItem(LANGUAGE_KEY, value));
  pendingWrite = write;
  return write;
}
