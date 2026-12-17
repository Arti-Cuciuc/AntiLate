import type { DisplayEvent } from '../types/display-event';
import type { MeetingTemplate } from '../types/template';
import { addDays, toLocalDateId } from './date';
import { isCalendarActive } from './events';
import { historyStart } from './calendar-history';
import { recurringOnDay } from './templates';

export type CalendarNote = {
  id: string;
  kind: 'note';
  durationMinutes?: number;
  eventDate: string;
  arrivalTime: string;
  place: string;
};

export type CalendarItem = CalendarNote | DisplayEvent;
export type CalendarSlot = { eventDate: string; arrivalTime: string };

export type CalendarSpan = 1 | 2 | 3 | 4 | 5 | 6 | 7;

// Keep the day under the fingers in the same part of the grid while zooming.
export function zoomWindow(
  first: Date,
  span: CalendarSpan,
  scale: number,
  anchor: number,
) {
  const fraction = Math.max(0, Math.min(0.99999, anchor));
  const count = Math.round(span / scale);
  const next = Math.max(1, Math.min(7, count)) as CalendarSpan;
  const offset = Math.floor(fraction * span) - Math.floor(fraction * next);
  return { first: addDays(first, offset), span: next };
}

export function calendarDays(
  first: Date,
  events: DisplayEvent[],
  templates: MeetingTemplate[],
  notes: CalendarNote[],
  now: Date,
  span: CalendarSpan,
) {
  const today = toLocalDateId(now);
  const cutoff = historyStart(now);
  const archived = new Set(
    events.filter((e) => e.archivedRepeat).map((e) => e.id),
  );
  const items: CalendarItem[] = [
    ...events.filter((event) => event.eventDate && event.eventDate >= cutoff),
    ...notes,
  ];
  return Array.from({ length: span }, (_, index) => {
    const date = addDays(first, index);
    const id = toLocalDateId(date);
    const recurring =
      id < today
        ? []
        : templates.flatMap((template) =>
            recurringOnDay(template, date).filter(
              (event) =>
                !archived.has(event.id) && isCalendarActive(event, now),
            ),
          );
    const entries = [...items, ...recurring]
      .filter((item) => item.eventDate === id)
      .sort((a, b) => a.arrivalTime.localeCompare(b.arrivalTime));
    return { date, id, entries };
  });
}

export function localDay(id: string) {
  const [year, month, day] = id.split('-').map(Number);
  return new Date(year, month - 1, day);
}
