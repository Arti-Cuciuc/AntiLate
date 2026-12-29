import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, View } from 'react-native';
import { syncRouteWidget } from '../modules/antilate-alarm/src';
import { widgetSchedule } from './utils/route';

import { ScreenTransition } from './components/motion/screen-transition';
import { StorageErrorModal } from './components/storage-error-modal';
import { moveEvent, moveOccurrence } from './utils/calendar-move';
import { isFutureEvent } from './utils/events';
import { initialCalendarScroll } from './utils/calendar-grid';
import { CalendarScreen } from './screens/calendar-screen';
import { usePersistedCollection } from './hooks/use-persisted-collection';
import { loadNotes, saveNotes } from './storage/calendar-notes';
import { addDays, toLocalDateId } from './utils/date';
import {
  localDay,
  type CalendarSpan,
  type CalendarSlot,
  type CalendarItem,
} from './utils/calendar';
import type { DisplayEvent } from './types/display-event';
import { useEvents } from './hooks/useEvents';
import { useGroups } from './hooks/use-groups';
import { useNotifications } from './hooks/use-notifications';
import { useTemplates } from './hooks/use-templates';
import { useBackup } from './hooks/use-backup';
import { useTimeZoneReload } from './hooks/use-time-zone-reload';
import { AppearanceScreen } from './screens/appearance-screen';
import { BufferScreen } from './screens/buffer-screen';
import { BackupScreen } from './screens/backup-screen';
import { useLanguage } from './components/language-provider';
import { AboutScreen } from './screens/about-screen';
import { LanguageScreen } from './screens/language-screen';
import { WelcomeScreen } from './screens/welcome-screen';
import { AlarmScreen } from './screens/alarm-screen';
import { EventFormScreen } from './screens/EventFormScreen';
import { GroupsScreen } from './screens/groups-screen';
import { HomeScreen } from './screens/HomeScreen';
import { NotificationsScreen } from './screens/notifications-screen';
import { SettingsScreen } from './screens/settings-screen';
import {
  TemplateFormScreen,
  type TemplateFormDraft,
} from './screens/template-form-screen';
import { TemplatesScreen } from './screens/templates-screen';
import { ScheduleChangesScreen } from './screens/schedule-changes-screen';
import type { PlannedEvent } from './types/event';
import type { Group } from './types/group';
import { t } from './i18n/translate';

const DEFAULT_CALENDAR_SPAN: CalendarSpan = 5;

type AppScreen =
  | 'calendar'
  | 'home'
  | 'add'
  | 'edit'
  | 'settings'
  | 'groups'
  | 'templates'
  | 'notifications'
  | 'template-add'
  | 'template-edit'
  | 'schedule-changes'
  | 'appearance'
  | 'buffer'
  | 'backup'
  | 'language'
  | 'about';

export function AntiLateApp() {
  // Reading the language here redraws every screen when it changes.
  const { language, needsChoice: needsLanguage, preference: languagePreference } = useLanguage();
  const templateState = useTemplates();
  const {
    groups,
    isHydrated: areGroupsHydrated,
    setGroups,
    storage: groupStorage,
  } = useGroups();
  const {
    addEvent,
    deleteEvent,
    events,
    isHydrated: areEventsHydrated,
    unassignDeletedGroups,
    updateEvent,
    storage: eventStorage,
  } = useEvents(templateState.templates, templateState.isHydrated);
  const {
    addTemplate,
    deleteTemplate,
    isHydrated: areTemplatesHydrated,
    templates,
    unassignDeletedGroups: unassignDeletedTemplateGroups,
    updateTemplate,
    storage: templateStorage,
  } = templateState;
  const [screen, setScreen] = useState<AppScreen>('home');
  const notes = usePersistedCollection(loadNotes, saveNotes);
  const [calendarSpan, setCalendarSpan] = useState<CalendarSpan>(DEFAULT_CALENDAR_SPAN);
  const calendarScroll = useRef(initialCalendarScroll());
  const [calendarDay, setCalendarDay] = useState(() => new Date());
  const [origin, setOrigin] = useState<'home' | 'calendar'>('home');
  const [addForm, setAddForm] = useState<{
    initialKind: 'meeting' | 'reminder';
    revision: number;
    slot?: CalendarSlot;
  }>({ initialKind: 'meeting', revision: 0 });
  const [remindersExpanded, setRemindersExpanded] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [originalDate, setOriginalDate] = useState<string>();
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    null,
  );
  const [templateReturnScreen, setTemplateReturnScreen] = useState<
    'home' | 'calendar' | 'templates'
  >('templates');
  const [notificationsReturnScreen, setNotificationsReturnScreen] = useState<
    'home' | 'calendar' | 'settings' | 'templates'
  >('settings');
  const notificationController = useNotifications({
    language,
    events,
    templates,
    isHydrated: areEventsHydrated && areGroupsHydrated && areTemplatesHydrated,
  });
  const { bufferMinutes } = notificationController;
  const backup = useBackup({
    data: { events, groups, templates, notes: notes.items, bufferMinutes },
    onRestore: (data) => {
      // One synchronous batch: history never sees new templates with old events.
      setGroups(data.groups);
      templateStorage.setItems(data.templates);
      eventStorage.setItems(data.events);
      notes.setItems(data.notes);
      notificationController.updateBuffer(data.bufferMinutes);
    },
  });
  useEffect(() => {
    if (!areEventsHydrated || !areTemplatesHydrated) return;
    const refresh = () => syncRouteWidget(() =>
      widgetSchedule(events, templates, new Date(), bufferMinutes,
        languagePreference === 'system' ? undefined : languagePreference));
    refresh();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => listener.remove();
  }, [areEventsHydrated, areTemplatesHydrated, bufferMinutes, events, languagePreference, templates]);
  const notificationsReady =
    notificationController.capabilities.supported &&
    notificationController.capabilities.notificationsEnabled &&
    notificationController.capabilities.exactAlarmsEnabled &&
    notificationController.capabilities.fullScreenEnabled &&
    notificationController.capabilities.overAppsEnabled &&
    notificationController.capabilities.channelEnabled;

  useEffect(() => {
    let receivedLiveLink = false;
    let mounted = true;

    const openReminder = (url: string | null) => {
      if (url !== 'antilate://new-reminder') return;

      setOrigin('home');
      setAddForm(({ revision }) => ({
        initialKind: 'reminder',
        revision: revision + 1,
      }));
      setSelectedEventId(null);
      setSelectedTemplateId(null);
      setScreen('add');
    };

    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (url !== 'antilate://new-reminder') return;
      receivedLiveLink = true;
      openReminder(url ?? null);
    });
    void Linking.getInitialURL()
      .then((url) => {
        if (mounted && !receivedLiveLink) openReminder(url ?? null);
      })
      .catch(() => {
        // An unavailable launch URL leaves the app on its normal entry screen.
      });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (screen === 'home') {
      return undefined;
    }

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        setSelectedEventId(null);
        setSelectedTemplateId(null);
        setScreen(
          screen === 'groups' ||
            screen === 'templates' ||
            screen === 'appearance' ||
            screen === 'buffer' ||
            screen === 'backup' ||
            screen === 'language' ||
            screen === 'about'
            ? 'settings'
            : screen === 'notifications'
              ? notificationsReturnScreen
              : screen === 'template-add'
                ? 'templates'
                : screen === 'template-edit' || screen === 'schedule-changes'
                  ? templateReturnScreen
                  : screen === 'add' || screen === 'edit'
                    ? origin
                    : 'home',
        );
        return true;
      },
    );

    return () => subscription.remove();
  }, [origin, notificationsReturnScreen, screen, templateReturnScreen]);

  const returnHome = () => {
    setSelectedEventId(null);
    setSelectedTemplateId(null);
    setScreen('home');
  };

  function showCalendarDate(day: string) {
    const first = calendarDay;
    if (
      day < toLocalDateId(first) ||
      day >= toLocalDateId(addDays(first, calendarSpan))
    ) {
      setCalendarDay(localDay(day));
    }
  }

  function moveItem(item: CalendarItem, slot: CalendarSlot) {
    if (item.kind === 'note') {
      notes.setItems((items) =>
        items.map((n) => (n.id === item.id ? { ...n, ...slot } : n)),
      );
    } else if (item.recurringTemplateId && item.originalDate) {
      const template = templates.find((t) => t.id === item.recurringTemplateId);
      if (template)
        updateTemplate(moveOccurrence(template, item.originalDate, slot));
    } else {
      updateEvent(moveEvent(item, slot));
    }
  }

  function resizeItem(item: CalendarItem, durationMinutes: number) {
    if (item.kind === 'note') {
      notes.setItems((items) =>
        items.map((n) => (n.id === item.id ? { ...n, durationMinutes } : n)),
      );
    } else if (item.recurringTemplateId && item.eventDate) {
      const template = templates.find((t) => t.id === item.recurringTemplateId);
      if (template) {
        updateTemplate({
          ...template,
          calendarDurations: {
            ...template.calendarDurations,
            [item.originalDate ?? item.eventDate]: durationMinutes,
          },
        });
      }
    } else {
      updateEvent({ ...item, durationMinutes });
    }
  }

  const finishEvent = (event?: PlannedEvent) => {
    setSelectedEventId(null);
    if (origin === 'calendar' && event?.eventDate)
      showCalendarDate(event.eventDate);
    setScreen(origin);
  };

  function editEvent(event: DisplayEvent) {
    setOrigin(screen === 'calendar' ? 'calendar' : 'home');
    if (event.recurringTemplateId) {
      setSelectedTemplateId(event.recurringTemplateId);
      setOriginalDate(event.originalDate);
      setTemplateReturnScreen(screen === 'calendar' ? 'calendar' : 'home');
      setScreen(isFutureEvent(event) ? 'schedule-changes' : 'template-edit');
    } else {
      setSelectedEventId(event.id);
      setScreen('edit');
    }
  }

  const handleAddEvent = (event: PlannedEvent) => {
    addEvent(event);

    if (notificationController.capabilities.supported && !notificationsReady) {
      setSelectedEventId(null);
      setSelectedTemplateId(null);
      if (origin === 'calendar' && event.eventDate)
        showCalendarDate(event.eventDate);
      setNotificationsReturnScreen(origin);
      setScreen('notifications');
      return;
    }

    finishEvent(event);
  };

  const handleEditEvent = (event: PlannedEvent) => {
    updateEvent(event);
    finishEvent(event);
  };

  const handleDeleteEvent = () => {
    if (selectedEventId) {
      deleteEvent(selectedEventId);
    }

    finishEvent();
  };

  const handleSaveGroups = (nextGroups: Group[]) => {
    const nextGroupIds = new Set(nextGroups.map((group) => group.id));
    const deletedGroupIds = groups
      .filter((group) => !nextGroupIds.has(group.id))
      .map((group) => group.id);

    unassignDeletedGroups(nextGroups.map((group) => group.id));
    unassignDeletedTemplateGroups(deletedGroupIds);
    setGroups(nextGroups);
    setScreen('settings');
  };

  const handleAddTemplate = (draft: TemplateFormDraft) => {
    const createdAt = Date.now();

    addTemplate({
      ...draft,
      id: `template-${createdAt}`,
      createdAt,
    });
    setSelectedTemplateId(null);
    // Without access the repeats would stay silent, same as after a new meeting.
    if (notificationController.capabilities.supported && !notificationsReady) {
      setNotificationsReturnScreen('templates');
      setScreen('notifications');
      return;
    }
    setScreen('templates');
  };

  const handleEditTemplate = (draft: TemplateFormDraft) => {
    const selectedTemplate = templates.find(
      (template) => template.id === selectedTemplateId,
    );

    if (!selectedTemplate) {
      setScreen(templateReturnScreen);
      return;
    }

    updateTemplate({ ...selectedTemplate, ...draft, historySince: Date.now() });
    setSelectedTemplateId(null);
    setScreen(templateReturnScreen);
  };

  const handleDeleteTemplate = () => {
    if (selectedTemplateId) {
      deleteTemplate(selectedTemplateId);
    }

    setSelectedTemplateId(null);
    setScreen(templateReturnScreen);
  };

  const selectedEvent = events.find((event) => event.id === selectedEventId);
  const selectedTemplate = templates.find(
    (template) => template.id === selectedTemplateId,
  );

  const alarm = notificationController.activeAlarm;
  const stores = [eventStorage, groupStorage, templateStorage, notes];
  const loadError = stores.some((store) => store.loadError);
  const saveError = stores.some((store) => store.saveError);
  useTimeZoneReload(
    screen === 'home' &&
      !alarm &&
      stores.every((store) => store.isHydrated && !store.isSaving && !store.saveError),
  );
  const storageFeedback = (
    <StorageErrorModal
      loadError={loadError}
      saveError={saveError}
      suspended={Boolean(alarm)}
      onRetry={() => {
        for (const store of stores) {
          if (store.loadError) void store.retryLoad();
          else if (store.saveError) void store.retrySave();
        }
      }}
    />
  );

  if (
    (!notes.isHydrated ||
      !areEventsHydrated ||
      !areGroupsHydrated ||
      !areTemplatesHydrated) &&
    !alarm
  ) {
    return <View className="flex-1 bg-paper">{storageFeedback}</View>;
  }

  let activeScreen;

  if (alarm) {
    activeScreen = (
      <AlarmScreen alarm={alarm} onAction={notificationController.actOnAlarm} />
    );
  } else if (needsLanguage) {
    // After the alarm: a signal must never wait for this answer.
    activeScreen = <WelcomeScreen />;
  } else if (screen === 'calendar') {
    activeScreen = (
      <CalendarScreen
        selected={calendarDay}
        span={calendarSpan}
        bufferMinutes={bufferMinutes}
        onSpan={setCalendarSpan}
        onMove={moveItem}
        onResize={resizeItem}
        scrollState={calendarScroll}
        onSelect={setCalendarDay}
        groups={groups}
        events={events}
        templates={templates}
        notes={notes.items}
        onBack={returnHome}
        onEdit={editEvent}
        onCreate={(slot, initialKind) => {
          setOrigin('calendar');
          setAddForm(({ revision }) => ({
            revision: revision + 1,
            slot,
            initialKind,
          }));
          setScreen('add');
        }}
        onSaveNote={(note) =>
          notes.setItems((items) => [
            ...items.filter((n) => n.id !== note.id),
            note,
          ])
        }
        onDeleteNote={(id) =>
          notes.setItems((items) => items.filter((n) => n.id !== id))
        }
      />
    );
  } else if (screen === 'add') {
    activeScreen = (
      <EventFormScreen
        events={events}
        key={addForm.revision}
        slot={addForm.slot}
        initialKind={addForm.initialKind}
        groups={groups}
        onBack={() => finishEvent()}
        onSubmit={handleAddEvent}
        templates={templates}
      />
    );
  } else if (screen === 'edit' && selectedEvent) {
    activeScreen = (
      <EventFormScreen
        events={events}
        event={selectedEvent}
        groups={groups}
        templates={templates}
        onBack={() => finishEvent()}
        onDelete={handleDeleteEvent}
        onSubmit={handleEditEvent}
      />
    );
  } else if (screen === 'settings') {
    activeScreen = (
      <SettingsScreen
        groupCount={groups.length}
        templateCount={templates.length}
        onBack={returnHome}
        bufferMinutes={bufferMinutes}
        onBufferPress={() => setScreen('buffer')}
        onBackupPress={() => setScreen('backup')}
        lastBackup={backup.lastBackup ?? t('Пока нет')}
        onAppearancePress={() => setScreen('appearance')}
        onLanguagePress={() => setScreen('language')}
        onAboutPress={() => setScreen('about')}
        onGroupsPress={() => setScreen('groups')}
        onNotificationsPress={() => {
          setNotificationsReturnScreen('settings');
          setScreen('notifications');
        }}
        onTemplatesPress={() => setScreen('templates')}
        notificationStatus={
          notificationController.isRefreshing ? t('Проверка…')
          : !notificationController.capabilities.supported ? t('Недоступны')
          : notificationsReady ? t('Настроены') : t('Нужны разрешения')
        }
      />
    );
  } else if (screen === 'groups') {
    activeScreen = (
      <GroupsScreen
        groups={groups}
        onBack={() => setScreen('settings')}
        onSave={handleSaveGroups}
      />
    );
  } else if (screen === 'appearance') {
    activeScreen = <AppearanceScreen onBack={() => setScreen('settings')} />;
  } else if (screen === 'buffer') {
    activeScreen = (
      <BufferScreen
        value={bufferMinutes}
        onChange={notificationController.updateBuffer}
        onBack={() => setScreen('settings')}
      />
    );
  } else if (screen === 'backup') {
    activeScreen = <BackupScreen {...backup} onBack={() => setScreen('settings')} />;
  } else if (screen === 'about') {
    activeScreen = <AboutScreen onBack={() => setScreen('settings')} />;
  } else if (screen === 'language') {
    activeScreen = <LanguageScreen onBack={() => setScreen('settings')} />;
  } else if (screen === 'notifications') {
    activeScreen = (
      <NotificationsScreen
        capabilities={notificationController.capabilities}
        isRefreshing={notificationController.isRefreshing}
        onBack={() => setScreen(notificationsReturnScreen)}
        onOpenBackgroundSettings={
          notificationController.openBackgroundActivitySettings
        }
        onOpenChannelSettings={notificationController.openAlarmChannelSettings}
        onOpenExactAlarmSettings={notificationController.openExactAlarmSettings}
        onOpenFullScreenSettings={
          notificationController.openFullScreenAlarmSettings
        }
        onOpenOverAppsSettings={
          notificationController.openOverAppsAlarmSettings
        }
        onRefresh={notificationController.refresh}
        onRequestPermission={notificationController.requestPermission}
        onSoundEnabledChange={notificationController.updateSoundEnabled}
        onTest={notificationController.runTest}
        soundEnabled={notificationController.soundEnabled}
      />
    );
  } else if (screen === 'templates') {
    activeScreen = (
      <TemplatesScreen
        groups={groups}
        onBack={() => setScreen('settings')}
        onCreate={() => {
          setSelectedTemplateId(null);
          setTemplateReturnScreen('templates');
          setScreen('template-add');
        }}
        onEdit={(templateId) => {
          setSelectedTemplateId(templateId);
          setTemplateReturnScreen('templates');
          setScreen('template-edit');
        }}
        templates={templates}
      />
    );
  } else if (screen === 'schedule-changes' && selectedTemplate) {
    activeScreen = (
      <ScheduleChangesScreen
        template={selectedTemplate}
        original={originalDate}
        bufferMinutes={bufferMinutes}
        onBack={() => setScreen(templateReturnScreen)}
        onEdit={() => setScreen('template-edit')}
        onSave={(next) => {
          updateTemplate(next);
          setSelectedTemplateId(null);
          setScreen(templateReturnScreen);
        }}
      />
    );
  } else if (screen === 'template-add') {
    activeScreen = (
      <TemplateFormScreen
        groups={groups}
        mode="add"
        bufferMinutes={bufferMinutes}
        onBack={() => setScreen('templates')}
        onSave={handleAddTemplate}
        templates={templates}
      />
    );
  } else if (screen === 'template-edit' && selectedTemplate) {
    activeScreen = (
      <TemplateFormScreen
        groups={groups}
        mode="edit"
        bufferMinutes={bufferMinutes}
        onBack={() => {
          setSelectedTemplateId(null);
          setScreen(templateReturnScreen);
        }}
        onDelete={handleDeleteTemplate}
        onSave={handleEditTemplate}
        template={selectedTemplate}
        templates={templates}
      />
    );
  } else {
    activeScreen = (
      <HomeScreen
        events={events}
        groups={groups}
        remindersExpanded={remindersExpanded}
        bufferMinutes={bufferMinutes}
        departures={notificationController.departures}
        onDepartedChange={notificationController.setDeparted}
        onToggleReminders={() => setRemindersExpanded((expanded) => !expanded)}
        templates={templates}
        onCalendarPress={() => {
          calendarScroll.current = initialCalendarScroll();
          setCalendarSpan(DEFAULT_CALENDAR_SPAN);
          setCalendarDay(new Date());
          setScreen('calendar');
        }}
        onAddPress={() => {
          setOrigin('home');
          setAddForm(({ revision }) => ({ initialKind: 'meeting', revision }));
          setSelectedEventId(null);
          setSelectedTemplateId(null);
          setScreen('add');
        }}
        onEventPress={editEvent}
        onSettingsPress={() => {
          setSelectedEventId(null);
          setSelectedTemplateId(null);
          setScreen('settings');
        }}
      />
    );
  }

  const depth =
    screen === 'home'
      ? 0
      : screen === 'calendar' ||
          ((screen === 'add' || screen === 'edit') && origin === 'home') ||
          screen === 'settings'
        ? 1
        : screen === 'template-add' || screen === 'template-edit' || screen === 'schedule-changes'
          ? 3
          : 2;

  return (
    <View className="flex-1 bg-paper">
      <ScreenTransition
        screenKey={alarm ? `alarm-${alarm.notificationId}` : needsLanguage ? 'welcome' : screen}
        depth={alarm ? 4 : needsLanguage ? 0 : depth}
        urgent={Boolean(alarm)}
      >
        {activeScreen}
      </ScreenTransition>
      {storageFeedback}
    </View>
  );
}
