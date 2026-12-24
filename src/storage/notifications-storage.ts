import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeNotificationState } from '../utils/notification-state';

import { withDeparture } from '../utils/departures';
import type {
  AlarmPayload,
  DepartureMarks,
  NotificationStorageState,
} from '../types/notification';

const NOTIFICATIONS_STORAGE_KEY = '@antilate/notifications/v1';

const EMPTY_STATE: NotificationStorageState = {
  departures: {},
  plans: {},
  activeAlarm: null,
  soundEnabled: false,
  bufferMinutes: 0,
};

let writeQueue: Promise<unknown> = Promise.resolve();
const activeAlarmListeners = new Set<(alarm: AlarmPayload | null) => void>();

export async function loadNotificationState(): Promise<NotificationStorageState> {
  try {
    const serialized = await AsyncStorage.getItem(NOTIFICATIONS_STORAGE_KEY);

    if (!serialized) {
      return EMPTY_STATE;
    }

    const value: unknown = JSON.parse(serialized);

    if (!value || typeof value !== 'object') {
      return EMPTY_STATE;
    }

    return normalizeNotificationState(value);
  } catch {
    return EMPTY_STATE;
  }
}

export async function updateNotificationState(
  updater: (
    currentState: NotificationStorageState,
  ) => NotificationStorageState | Promise<NotificationStorageState>,
) {
  let result = EMPTY_STATE;

  writeQueue = writeQueue.catch(() => undefined).then(async () => {
    const currentState = await loadNotificationState();
    result = await updater(currentState);

    await AsyncStorage.setItem(
      NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify(result),
    );
  });

  await writeQueue;
  return result;
}

export async function setStoredActiveAlarm(alarm: AlarmPayload | null) {
  await updateNotificationState((state) => ({ ...state, activeAlarm: alarm }));
  activeAlarmListeners.forEach((listener) => listener(alarm));
}

const departureListeners = new Set<(marks: DepartureMarks) => void>();

export async function setStoredDeparture(
  event: Parameters<typeof withDeparture>[1],
  leftAt: number | null,
) {
  const { departures } = await updateNotificationState((state) => ({
    ...state,
    departures: withDeparture(state.departures, event, leftAt),
  }));
  departureListeners.forEach((listener) => listener(departures));
}

export function subscribeToDepartures(listener: (marks: DepartureMarks) => void) {
  departureListeners.add(listener);
  return () => {
    departureListeners.delete(listener);
  };
}

export async function setNotificationSoundEnabled(soundEnabled: boolean) {
  await updateNotificationState((state) => ({ ...state, soundEnabled }));
}

export async function setStoredBuffer(bufferMinutes: number) {
  await updateNotificationState((state) => ({ ...state, bufferMinutes }));
}

export function subscribeToActiveAlarm(
  listener: (alarm: AlarmPayload | null) => void,
) {
  activeAlarmListeners.add(listener);

  return () => {
    activeAlarmListeners.delete(listener);
  };
}
