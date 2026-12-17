import type { PlannedEvent } from '../types/event';
import type { MeetingTemplate } from '../types/template';
import { addDays, toLocalDateId } from './date';
import { isCalendarActive, normalizePlannedEvent } from './events';
import { recurringOnDay } from './templates';
import { parseTime } from './time';

const HISTORY_DAYS = 30;

export function historyStart(now: Date) {
  return toLocalDateId(addDays(now, -HISTORY_DAYS));
}

// Store completed occurrences as independent, read-only snapshots. Neither
// editing nor deleting the original series should rewrite the calendar.
export function maintainHistory(
  events: PlannedEvent[],
  templates: MeetingTemplate[],
  now = new Date(),
) {
  const cutoff = historyStart(now);
  const kept = events.filter(
    (event) => event.eventDate && event.eventDate >= cutoff,
  );
  const ids = new Set(kept.map((event) => event.id));
  for (const template of templates) {
    if (!template.recurrence.isEnabled) continue;
    const since = template.historySince ?? template.createdAt;
    for (let offset = 0; offset <= HISTORY_DAYS; offset++) {
      const day = addDays(now, -offset);
      if (addDays(day, 1).getTime() <= since) break;
      for (const occurrence of recurringOnDay(template, day)) {
        if (ids.has(occurrence.id) || isCalendarActive(occurrence, now))
          continue;
        const start = new Date(day);
        start.setMinutes(parseTime(occurrence.arrivalTime)!);
        if (start.getTime() < since) continue;
        const snapshot = normalizePlannedEvent({
          ...occurrence,
          archivedRepeat: true,
        });
        if (snapshot) {
          ids.add(snapshot.id);
          kept.push(snapshot);
        }
      }
    }
  }
  return kept.length === events.length &&
    kept.every((item, i) => item === events[i])
    ? events
    : kept;
}
