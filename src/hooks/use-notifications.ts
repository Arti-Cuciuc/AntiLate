import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { showMessage } from '../components/message-modal';

import {
  getNotificationCapabilities,
  openAlarmChannelSettings,
  openBackgroundActivitySettings,
  openExactAlarmSettings,
  openFullScreenAlarmSettings,
  openOverAppsAlarmSettings,
  performAlarmAction,
  requestNotificationPermission,
  restoreActiveAlarmFromLaunch,
  scheduleTestAlarm,
  subscribeToForegroundNotificationEvents,
  syncMeetingNotifications,
  updateNotificationSoundEnabled,
} from '../notifications/notification-service';
import {
  loadNotificationState,
  setStoredBuffer,
  setStoredDeparture,
  subscribeToActiveAlarm,
  subscribeToDepartures,
} from '../storage/notifications-storage';
import type { DisplayEvent } from '../types/display-event';
import type { PlannedEvent } from '../types/event';
import type {
  AlarmAction,
  AlarmPayload,
  DepartureMarks,
  NotificationCapabilities,
} from '../types/notification';
import type { MeetingTemplate } from '../types/template';
import { t } from '../i18n/translate';

const INITIAL_CAPABILITIES: NotificationCapabilities = {
  supported: false,
  notificationsEnabled: false,
  exactAlarmsEnabled: false,
  fullScreenEnabled: false,
  overAppsEnabled: false,
  batteryOptimizationEnabled: true,
  channelEnabled: false,
  hasVibrator: false,
};

type UseNotificationsOptions = {
  language: string;
  events: readonly PlannedEvent[];
  templates: readonly MeetingTemplate[];
  isHydrated: boolean;
};

export function useNotifications({
  language,
  events,
  templates,
  isHydrated,
}: UseNotificationsOptions) {
  const [activeAlarm, setActiveAlarm] = useState<AlarmPayload | null>(null);
  const [bufferMinutes, setBufferMinutes] = useState(0);
  const [departures, setDepartures] = useState<DepartureMarks>({});
  const [capabilities, setCapabilities] =
    useState<NotificationCapabilities>(INITIAL_CAPABILITIES);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [resumeCount, setResumeCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const errorReported = useRef(false);
  const reportError = useCallback(() => {
    setIsRefreshing(false);
    if (!errorReported.current) {
      errorReported.current = true;
      showMessage(t('Не удалось настроить напоминания'),
        t('Откройте настройки уведомлений и проверьте разрешения. Затем перезапустите приложение.'));
    }
  }, []);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);

    try {
      const state = await loadNotificationState();
      const nextCapabilities = await getNotificationCapabilities(
        state.soundEnabled,
      );
      setSoundEnabled(state.soundEnabled);
      setCapabilities(nextCapabilities);
      return nextCapabilities;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    void Promise.all([
      restoreActiveAlarmFromLaunch(),
      loadNotificationState(),
    ]).then(async ([launchedAlarm, storedState]) => {
      const nextCapabilities = await getNotificationCapabilities(
        storedState.soundEnabled,
      );

      if (!isMounted) {
        return;
      }

      setActiveAlarm(launchedAlarm);
      setDepartures(storedState.departures);
      setBufferMinutes(storedState.bufferMinutes);
      setSoundEnabled(storedState.soundEnabled);
      setCapabilities(nextCapabilities);
      setIsRefreshing(false);
    }).catch(reportError);

    const unsubscribeAlarm = subscribeToActiveAlarm(setActiveAlarm);
    const unsubscribeDepartures = subscribeToDepartures(setDepartures);
    const unsubscribeNotifee = subscribeToForegroundNotificationEvents(reportError);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setResumeCount(count => count + 1);
        void refresh().catch(reportError);
        void loadNotificationState().then((storedState) => {
          if (isMounted) {
            setActiveAlarm(storedState.activeAlarm);
          }
        });
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAlarm();
      unsubscribeDepartures();
      unsubscribeNotifee();
      appStateSubscription.remove();
    };
  }, [refresh, reportError]);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    let isCancelled = false;

    void syncMeetingNotifications(events, templates).then(
      (nextCapabilities) => {
        if (!isCancelled) {
          setCapabilities(nextCapabilities);
        }
      },
    ).catch(reportError);

    return () => {
      isCancelled = true;
    };
  }, [
    capabilities.channelEnabled,
    capabilities.exactAlarmsEnabled,
    capabilities.notificationsEnabled,
    departures,
    bufferMinutes,
    resumeCount,
    events,
    isHydrated,
    language,
    soundEnabled,
    templates,
  ]);

  const requestPermission = useCallback(async () => {
    await requestNotificationPermission();
    await refresh();
  }, [refresh]);

  const runTest = useCallback(async () => {
    const didSchedule = await scheduleTestAlarm();
    await refresh();
    return didSchedule;
  }, [refresh]);

  const updateSoundEnabled = useCallback(
    async (nextSoundEnabled: boolean) => {
      setIsRefreshing(true);

      try {
        await updateNotificationSoundEnabled(nextSoundEnabled);
        setSoundEnabled(nextSoundEnabled);
        const nextCapabilities = await getNotificationCapabilities(nextSoundEnabled);
        setCapabilities(nextCapabilities);
      } finally {
        setIsRefreshing(false);
      }
    },
    [events, templates],
  );

  const actOnAlarm = useCallback(
    async (alarm: AlarmPayload, action: AlarmAction) => {
      await performAlarmAction(alarm, action);
    },
    [],
  );

  const setDeparted = useCallback(
    (event: DisplayEvent, left: boolean) => {
      void setStoredDeparture(event, left ? Date.now() : null).catch(() => {
        showMessage(t('Не удалось сохранить отметку'), t('Попробуйте ещё раз.'));
      });
    },
    [],
  );

  const updateBuffer = useCallback((minutes: number) => {
    void setStoredBuffer(minutes)
      .then(() => setBufferMinutes(minutes))
      .catch(() => showMessage(t('Не удалось сохранить запас'), t('Попробуйте ещё раз.')));
  }, []);

  return {
    bufferMinutes,
    updateBuffer,
    departures,
    setDeparted,
    activeAlarm,
    capabilities,
    isRefreshing,
    soundEnabled,
    actOnAlarm,
    openAlarmChannelSettings: () => openAlarmChannelSettings(soundEnabled),
    openBackgroundActivitySettings,
    openExactAlarmSettings,
    openFullScreenAlarmSettings,
    openOverAppsAlarmSettings,
    refresh,
    requestPermission,
    runTest,
    updateSoundEnabled,
  };
}
