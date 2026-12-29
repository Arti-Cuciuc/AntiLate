import type { DisplayEvent } from '../types/display-event';
import type { PlannedEvent } from '../types/event';
import type { MeetingTemplate } from '../types/template';
import { getEventArrivalTimestamp, getEventDepartureTimestamp, getEventPreparationTimestamp, isFutureEvent } from './events';
import { parseTime } from './time';
import { t } from '../i18n/translate';

export function routeStatus(event: DisplayEvent, now: number, leftAt?: number) {
  const prep = getEventPreparationTimestamp(event);
  const exit = getEventDepartureTimestamp(event);
  const arrival = getEventArrivalTimestamp(event);
  if (leftAt !== undefined) {
    // Compare whole minutes, exactly as the clock shows them.
    const eta = leftAt + event.travelMinutes * 60000;
    const spare = Math.floor(arrival / 60000) - Math.floor(eta / 60000);
    return {
      stage: 2, prep, exit: leftAt, arrival: eta,
      label: spare < 0 ? t('В пути · опоздание {spare} мин', { spare: -spare }) : spare ? t('В пути · запас {spare} мин', { spare }) : t('В пути · вовремя'),
      color: spare < 0 ? '#EF4444' : '#22C55E',
    };
  }
  const stage = now < prep ? 0 : now < exit ? 1 : 2;
  const seconds = Math.max(1, Math.ceil(([prep, exit, arrival][stage] - now) / 1000));
  const minutes = Math.ceil(seconds / 60);
  const duration = seconds < 60 ? t('{seconds} сек', { seconds })
    : minutes < 60 ? t('{minutes} мин', { minutes })
    : minutes < 1440 ? t('{hours} ч {minutes} мин', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
    : t('{days} д {hours} ч', { days: Math.floor(minutes / 1440), hours: Math.floor(minutes / 60) % 24 });
  return {
    stage, prep, exit, arrival,
    label: stage === 2 ? t('Пора выходить') : t(stage ? '{time} до выхода' : '{time} до сборов', { time: duration }),
    color: ['#22C55E', '#FACC15', '#EF4444'][stage],
  };
}

// Keep only scheduling fields in Android's private widget cache.
// The widget only needs moments, so the buffer travels inside travelMinutes.
export function widgetSchedule(
  events: PlannedEvent[],
  templates: MeetingTemplate[],
  now = new Date(),
  buffer = 0,
  // Set only when chosen in the app; otherwise the widget follows the phone.
  language?: string,
) {
  const moves = (calendarMoves: MeetingTemplate['calendarMoves']) =>
    buffer && calendarMoves
      ? Object.fromEntries(Object.entries(calendarMoves).map(([day, move]) => [day,
          move.travelMinutes ? { ...move, travelMinutes: move.travelMinutes + buffer } : move]))
      : calendarMoves;
  return JSON.stringify({
    language,
    events: events.filter(e => e.kind !== 'reminder' && isFutureEvent(e, now))
      .map(({place, eventDate, arrivalTime, travelMinutes, preparationMinutes}) =>
        ({place, eventDate, arrivalTime, travelMinutes: travelMinutes + buffer, preparationMinutes})),
    templates: templates.filter(t => t.recurrence.isEnabled && t.recurrence.weekdays.length &&
      t.arrivalTime && parseTime(t.arrivalTime) !== null)
      .map(({place, recurrence, arrivalTime, travelMinutes, preparationMinutes, skippedDates, calendarMoves}) =>
        ({place, weekdays: recurrence.weekdays, arrivalTime, travelMinutes: travelMinutes + buffer, preparationMinutes, skippedDates, calendarMoves: moves(calendarMoves)})),
  });
}
