import { useEffect } from 'react';
import { AppState } from 'react-native';

import { loadStoredEvents, saveStoredEvents } from '../storage/eventsStorage';
import type { PlannedEvent } from '../types/event';
import type { MeetingTemplate } from '../types/template';
import { maintainHistory } from '../utils/calendar-history';
import { usePersistedCollection } from './use-persisted-collection';

export function useEvents(templates: MeetingTemplate[], templatesReady: boolean) {
  const storage = usePersistedCollection(loadStoredEvents, saveStoredEvents);
  const { items: events, setItems: setEvents, isHydrated } = storage;

  useEffect(() => {
    if (!isHydrated || !templatesReady) {
      return undefined;
    }

    const refreshHistory = () => {
      setEvents((current) => maintainHistory(current, templates));
    };

    refreshHistory();
    const interval = setInterval(refreshHistory, 60_000);
    const appStateSubscription = AppState.addEventListener(
      'change',
      (state) => {
        if (state === 'active') {
          refreshHistory();
        }
      },
    );

    return () => {
      clearInterval(interval);
      appStateSubscription.remove();
    };
  }, [isHydrated, setEvents, templates, templatesReady]);

  const addEvent = (event: PlannedEvent) => {
    setEvents((currentEvents) => [event, ...currentEvents]);
  };

  const updateEvent = (event: PlannedEvent) => {
    setEvents((currentEvents) =>
      currentEvents.map((currentEvent) =>
        currentEvent.id === event.id ? event : currentEvent,
      ),
    );
  };

  const deleteEvent = (eventId: string) => {
    setEvents((currentEvents) =>
      currentEvents.filter((event) => event.id !== eventId),
    );
  };

  const unassignDeletedGroups = (validGroupIds: string[]) => {
    const validIds = new Set(validGroupIds);

    setEvents((currentEvents) =>
      currentEvents.map((event) =>
        event.groupId === null || validIds.has(event.groupId)
          ? event
          : { ...event, groupId: null },
      ),
    );
  };

  return {
    storage,
    addEvent,
    deleteEvent,
    events,
    isHydrated,
    unassignDeletedGroups,
    updateEvent,
  };
}
