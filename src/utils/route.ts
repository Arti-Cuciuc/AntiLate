import type { PlannedEvent } from '../types/event';
import type { MeetingTemplate } from '../types/template';
import { getEventDepartureTimestamp, getEventPreparationTimestamp, isFutureEvent } from './events';
import { parseTime } from './time';

export function routeStatus(event: PlannedEvent, now: number) {
  const prep = getEventPreparationTimestamp(event);
  const exit = getEventDepartureTimestamp(event);
  const arrival = exit + event.travelMinutes * 60000;
  const stage = now < prep ? 0 : now < exit ? 1 : 2;
  const seconds = Math.max(1, Math.ceil(([prep, exit, arrival][stage] - now) / 1000));
  const minutes = Math.ceil(seconds / 60);
  const duration = seconds < 60 ? `${seconds} сек`
    : minutes < 60 ? `${minutes} мин`
    : minutes < 1440 ? `${Math.floor(minutes / 60)} ч ${minutes % 60} мин`
    : `${Math.floor(minutes / 1440)} д ${Math.floor(minutes / 60) % 24} ч`;
  return {
    stage, prep, exit, arrival,
    label: stage === 2 ? 'Пора выходить' : `${duration} до ${stage ? 'выхода' : 'сборов'}`,
    color: ['#22C55E', '#FACC15', '#EF4444'][stage],
  };
}

// Keep only scheduling fields in Android's private widget cache.
export function widgetSchedule(events: PlannedEvent[], templates: MeetingTemplate[], now = new Date()) {
  return JSON.stringify({
    events: events.filter(e => e.kind !== 'reminder' && isFutureEvent(e, now))
      .map(({place, eventDate, arrivalTime, travelMinutes, preparationMinutes}) =>
        ({place, eventDate, arrivalTime, travelMinutes, preparationMinutes})),
    templates: templates.filter(t => t.recurrence.isEnabled && t.recurrence.weekdays.length &&
      t.arrivalTime && parseTime(t.arrivalTime) !== null)
      .map(({place, recurrence, arrivalTime, travelMinutes, preparationMinutes, skippedDates, calendarMoves}) =>
        ({place, weekdays: recurrence.weekdays, arrivalTime, travelMinutes, preparationMinutes, skippedDates, calendarMoves})),
  });
}
