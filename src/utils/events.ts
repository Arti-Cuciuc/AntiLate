import type { PlannedEvent } from '../types/event';
import { isValidLocalDateId, toLocalDateId } from './date';
import { formatMinutes, parseTime } from './time';

export const DEFAULT_PREPARATION_MINUTES = 30;

export function durationFields(minutes: unknown) {
  return typeof minutes === 'number' && Number.isInteger(minutes) && minutes > 0 && minutes <= 1440
    ? { durationMinutes: minutes } : {};
}

// Calendar blocks remain visible until their end. Alarms and home use the start.
export function isCalendarActive(event: PlannedEvent, now = new Date()) {
  if (event.archivedRepeat) return false;
  if (event.kind === 'reminder') return isFutureEvent(event, now);
  if (!isValidLocalDateId(event.eventDate)) return false;
  const start = parseTime(event.arrivalTime);
  if (start === null) return false;
  const day = toLocalDateId(now);
  return event.eventDate > day || (event.eventDate === day &&
    start + (event.durationMinutes ?? 60) > now.getHours() * 60 + now.getMinutes());
}

export function normalizePlannedEvent(value: unknown): PlannedEvent | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const event = value as Partial<PlannedEvent> & {
    categoryId?: unknown;
    cardTheme?: unknown;
  };
  const isReminder = event.kind === 'reminder';
  const hasValidPreparationMinutes = isReminder
    ? event.preparationMinutes === 0
    : event.preparationMinutes === undefined ||
      (Number.isInteger(event.preparationMinutes) &&
        event.preparationMinutes > 0 &&
        event.preparationMinutes <= 720);

  const isValidEvent =
    (event.kind === undefined || event.kind === 'meeting' || isReminder) &&
    typeof event.id === 'string' &&
    event.id.trim().length > 0 &&
    typeof event.place === 'string' &&
    event.place.trim().length > 0 &&
    isValidLocalDateId(event.eventDate) &&
    typeof event.arrivalTime === 'string' &&
    parseTime(event.arrivalTime) !== null &&
    typeof event.leaveTime === 'string' &&
    typeof event.travelMinutes === 'number' &&
    Number.isInteger(event.travelMinutes) &&
    (isReminder ? event.travelMinutes === 0 : event.travelMinutes > 0) &&
    event.travelMinutes <= 720 &&
    hasValidPreparationMinutes &&
    (event.state === 'active' || event.state === 'planned') &&
    (event.groupId === undefined ||
      event.groupId === null ||
      typeof event.groupId === 'string');

  if (!isValidEvent) {
    return null;
  }

  const legacyGroupId =
    typeof event.categoryId === 'string' && event.categoryId !== 'uncategorized'
      ? event.categoryId
      : typeof event.cardTheme === 'string' &&
          event.cardTheme !== 'uncategorized'
        ? event.cardTheme
        : null;
  const storedGroupId =
    event.groupId === undefined
      ? legacyGroupId
      : event.groupId;
  const groupId = storedGroupId || null;

  return {
    ...durationFields(event.durationMinutes),
    ...(event.archivedRepeat === true ? { archivedRepeat: true } : {}),
    ...(event.kind ? { kind: event.kind } : {}),
    id: event.id!,
    place: event.place!,
    detail: typeof event.detail === 'string' ? event.detail : undefined,
    eventDate: event.eventDate,
    arrivalTime: event.arrivalTime!,
    leaveTime: formatMinutes(parseTime(event.arrivalTime!)! - event.travelMinutes!),
    travelMinutes: event.travelMinutes!,
    preparationMinutes:
      event.preparationMinutes ?? DEFAULT_PREPARATION_MINUTES,
    state: event.state!,
    groupId,
  };
}

export function isFutureEvent(event: PlannedEvent, now = new Date()) {
  if (event.archivedRepeat) return false;
  if (!isValidLocalDateId(event.eventDate)) {
    return false;
  }

  const todayId = toLocalDateId(now);

  if (event.eventDate > todayId) {
    return true;
  }

  if (event.eventDate < todayId) {
    return false;
  }

  const arrivalMinutes = parseTime(event.arrivalTime);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  return arrivalMinutes !== null && arrivalMinutes > currentMinutes;
}

type TimedEvent = PlannedEvent & { bufferMinutes?: number };

export function getEventArrivalTimestamp(event: TimedEvent) {
  return getEventDepartureTimestamp(event) +
    (event.travelMinutes + (event.bufferMinutes ?? 0)) * 60_000;
}

export function getEventDepartureTimestamp(event: TimedEvent) {
  if (!isValidLocalDateId(event.eventDate) || !Number.isFinite(event.travelMinutes) || event.travelMinutes < 0) {
    return Number.POSITIVE_INFINITY;
  }

  const [year, month, day] = event.eventDate.split('-').map(Number);
  const arrivalMinutes = parseTime(event.arrivalTime);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    arrivalMinutes === null
  ) {
    return Number.POSITIVE_INFINITY;
  }

  const arrivalDate = new Date(
    year,
    month - 1,
    day,
    Math.floor(arrivalMinutes / 60),
    arrivalMinutes % 60,
  );

  return arrivalDate.getTime() -
    (event.travelMinutes + (event.bufferMinutes ?? 0)) * 60_000;
}

export function getEventPreparationTimestamp(event: TimedEvent) {
  return (
    getEventDepartureTimestamp(event) - event.preparationMinutes * 60_000
  );
}

export function sortEventsByDeparture<T extends PlannedEvent>(
  events: readonly T[],
) {
  return [...events].sort(
    (firstEvent, secondEvent) =>
      getEventDepartureTimestamp(firstEvent) -
      getEventDepartureTimestamp(secondEvent),
  );
}
