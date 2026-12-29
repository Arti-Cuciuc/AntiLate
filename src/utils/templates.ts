import type { MeetingTemplate, TemplateWeekday } from '../types/template';
import type {
  DisplayEvent,
  RecurringDisplayEvent,
} from '../types/display-event';
import { withBuffer } from './buffer';
import { addDays, toLocalDateId } from './date';
import { getEventDepartureTimestamp } from './events';
import { formatMinutes, parseTime } from './time';
import { t } from '../i18n/translate';

const TEMPLATE_WEEKDAY_SHORT_LABELS = {
  1: 'Пн',
  2: 'Вт',
  3: 'Ср',
  4: 'Чт',
  5: 'Пт',
  6: 'Сб',
  7: 'Вс',
} as const satisfies Record<TemplateWeekday, string>;

const TEMPLATE_WEEKDAY_FULL_LABELS = {
  1: 'Понедельник',
  2: 'Вторник',
  3: 'Среда',
  4: 'Четверг',
  5: 'Пятница',
  6: 'Суббота',
  7: 'Воскресенье',
} as const satisfies Record<TemplateWeekday, string>;

export function getWeekdayShort(weekday: TemplateWeekday) {
  return t(TEMPLATE_WEEKDAY_SHORT_LABELS[weekday]);
}

export function getWeekdayFull(weekday: TemplateWeekday) {
  return t(TEMPLATE_WEEKDAY_FULL_LABELS[weekday]);
}

export const TEMPLATE_WEEKDAYS: TemplateWeekday[] = [1, 2, 3, 4, 5, 6, 7];
const WORKDAYS: TemplateWeekday[] = [1, 2, 3, 4, 5];
const WEEKEND: TemplateWeekday[] = [6, 7];

function isTemplateWeekday(value: unknown): value is TemplateWeekday {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 7
  );
}

function getNormalizedWeekdays(values: readonly TemplateWeekday[]) {
  return TEMPLATE_WEEKDAYS.filter((weekday) => values.includes(weekday));
}

function hasExactWeekdays(
  weekdays: readonly TemplateWeekday[],
  expected: readonly TemplateWeekday[],
) {
  return (
    weekdays.length === expected.length &&
    weekdays.every((weekday, index) => weekday === expected[index])
  );
}

function getLocalWeekday(date: Date): TemplateWeekday {
  const weekday = date.getDay();

  return (weekday === 0 ? 7 : weekday) as TemplateWeekday;
}

function hasValidDuration(value: number) {
  return Number.isInteger(value) && value > 0 && value <= 720;
}

export function getRecurringWeekdaysLabel(
  weekdays: readonly TemplateWeekday[],
) {
  const normalizedWeekdays = getNormalizedWeekdays(weekdays);

  if (hasExactWeekdays(normalizedWeekdays, WORKDAYS)) {
    return t('Пн–Пт');
  }

  if (hasExactWeekdays(normalizedWeekdays, WEEKEND)) {
    return t('Сб–Вс');
  }

  return normalizedWeekdays
    .map(getWeekdayShort)
    .join(', ');
}

// A moved occurrence keeps its original date as its key, even if another
// occurrence already exists on the destination day.
export function recurringOnDay(
  template: MeetingTemplate,
  day: Date,
): RecurringDisplayEvent[] {
  const { arrivalTime, recurrence, calendarMoves = {} } = template;
  if (
    !recurrence?.isEnabled ||
    !arrivalTime ||
    parseTime(arrivalTime) === null ||
    !Array.isArray(recurrence.weekdays) ||
    !recurrence.weekdays.length ||
    !recurrence.weekdays.every(isTemplateWeekday) ||
    !hasValidDuration(template.travelMinutes) ||
    !hasValidDuration(template.preparationMinutes)
  )
    return [];

  const weekdays = getNormalizedWeekdays(recurrence.weekdays);
  const eventDate = toLocalDateId(day);
  const occurrences: RecurringDisplayEvent[] = [];
  function append(originalDate: string, time: string) {
    if (template.skippedDates?.[originalDate]) return;
    const minutes = parseTime(time);
    if (minutes === null) return;
    const durationMinutes = template.calendarDurations?.[originalDate];
    const override = calendarMoves[originalDate];
    const travelMinutes = override?.travelMinutes ?? template.travelMinutes;
    occurrences.push({
      ...(durationMinutes ? { durationMinutes } : {}),
      id: `recurring:${template.id}:${originalDate}`,
      place: template.place,
      detail: template.detail,
      originalDate,
      eventDate,
      arrivalTime: time,
      leaveTime: formatMinutes(minutes - travelMinutes),
      travelMinutes,
      preparationMinutes: override?.preparationMinutes ?? template.preparationMinutes,
      state: 'planned',
      groupId: template.groupId,
      recurringTemplateId: template.id,
      recurrenceWeekdays: weekdays,
    });
  }
  if (weekdays.includes(getLocalWeekday(day)) && !calendarMoves[eventDate]) {
    append(eventDate, arrivalTime);
  }
  for (const [original, slot] of Object.entries(calendarMoves)) {
    if (slot.eventDate !== eventDate) continue;
    const [year, month, date] = original.split('-').map(Number);
    if (weekdays.includes(getLocalWeekday(new Date(year, month - 1, date))))
      append(original, slot.arrivalTime);
  }
  return occurrences.sort((a, b) => a.arrivalTime.localeCompare(b.arrivalTime));
}

export function getNextRecurringEvent(
  template: MeetingTemplate,
  now = new Date(),
  byDeparture = false,
): RecurringDisplayEvent | null {
  if (!template.recurrence?.isEnabled || !template.recurrence.weekdays?.length)
    return null;
  // Each exception can skip at most one more occurrence of a weekly series.
  const today = toLocalDateId(now);
  const horizon =
    7 *
    (1 +
      Object.keys(template.skippedDates ?? {}).filter((day) => day >= today).length +
      Object.keys(template.calendarMoves ?? {}).filter((day) => day >= today)
        .length);
  for (let offset = 0; offset <= horizon; offset++) {
    const day = addDays(now, offset);
    for (const occurrence of recurringOnDay(template, day)) {
      const minutes = parseTime(occurrence.arrivalTime)!;
      const arrival = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        0,
        minutes,
      );
      const cutoff = byDeparture ? occurrence.travelMinutes * 60_000 : 0;
      if (arrival.getTime() - cutoff > now.getTime()) return occurrence;
    }
  }
  return null;
}

// Several occurrences are armed ahead, so one missed background delivery cannot
// silence the rest of a series. A rarer series still gets its next occurrence.
export function getUpcomingDepartures(
  template: MeetingTemplate,
  now: Date,
  bufferMinutes = 0,
  days = 14,
): RecurringDisplayEvent[] {
  const upcoming: RecurringDisplayEvent[] = [];
  for (let offset = 0; offset <= days; offset++) {
    for (const occurrence of recurringOnDay(template, addDays(now, offset))) {
      const event = withBuffer(occurrence, bufferMinutes);
      if (getEventDepartureTimestamp(event) > now.getTime()) upcoming.push(event);
    }
  }
  if (upcoming.length) return upcoming;
  const next = getNextRecurringEvent(
    template, new Date(now.getTime() + bufferMinutes * 60_000), true);
  return next ? [withBuffer(next, bufferMinutes)] : [];
}

export function getNextRecurringEvents(
  templates: readonly MeetingTemplate[],
  now = new Date(),
): DisplayEvent[] {
  return templates.reduce<DisplayEvent[]>((events, template) => {
    const event = getNextRecurringEvent(template, now);

    if (event) {
      events.push(event);
    }

    return events;
  }, []);
}
