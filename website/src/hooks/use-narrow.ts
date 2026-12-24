import { useSyncExternalStore } from 'react';

const query = matchMedia('(max-width: 767px)');
const subscribe = (listener: () => void) => {
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};

/** Phones get their own layout: parts of the app inline instead of a whole pinned phone. */
export function useNarrow() {
  return useSyncExternalStore(subscribe, () => query.matches);
}
