import { reloadAppAsync } from 'expo';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const getTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const startupTimeZone = getTimeZone();

/**
 * Hermes caches the zone offset and React Native does not reset it, so Date
 * keeps the old zone until JS restarts. Wait until nothing unsaved can be lost.
 */
export function useTimeZoneReload(canReload: boolean) {
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setChanged(getTimeZone() !== startupTimeZone);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (changed && canReload) {
      void reloadAppAsync('Time zone changed').catch(() => undefined);
    }
  }, [changed, canReload]);
}
