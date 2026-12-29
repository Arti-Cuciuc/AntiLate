import type { PlannedEvent } from '../types/event';
import type { MeetingTemplate } from '../types/template';
import { type CalendarItem, type CalendarSlot, localDay } from './calendar';
import { addDays, toLocalDateId } from './date';
import { isFutureEvent } from './events';
import { formatMinutes, parseTime } from './time';
import { pixels, STEP } from './calendar-grid';
import { t } from '../i18n/translate';

export function moveTarget(
  item: CalendarItem,
  dayDelta: number,
  dy: number,
  hourHeight?: number,
): CalendarSlot {
  const start = parseTime(item.arrivalTime)!;
  const steps = Math.round(dy / pixels(STEP, hourHeight));
  const minutes =
    steps === 0
      ? start
      : Math.min(1440 - STEP, Math.max(0, start + steps * STEP));
  return {
    eventDate: toLocalDateId(addDays(localDay(item.eventDate!), dayDelta)),
    arrivalTime: formatMinutes(minutes),
  };
}

export function moveError(item: CalendarItem, slot: CalendarSlot, now: Date) {
  const start = parseTime(slot.arrivalTime)!;
  const duration = item.durationMinutes ?? 60;
  if (slot.arrivalTime !== item.arrivalTime && start + duration > 1440)
    return t('Не помещается до полуночи');
  if (item.kind !== 'note' && !isFutureEvent({ ...item, ...slot }, now))
    return t('Выберите будущее время');
  return null;
}

export function moveEvent(
  event: PlannedEvent,
  slot: CalendarSlot,
): PlannedEvent {
  return {
    ...event,
    ...slot,
    leaveTime: formatMinutes(
      parseTime(slot.arrivalTime)! - event.travelMinutes,
    ),
  };
}

export function moveOccurrence(
  template: MeetingTemplate,
  original: string,
  slot: CalendarSlot,
): MeetingTemplate {
  const calendarMoves = { ...template.calendarMoves };
  const previous = calendarMoves[original];
  if (
    original === slot.eventDate &&
    template.arrivalTime === slot.arrivalTime &&
    !previous?.travelMinutes &&
    !previous?.preparationMinutes
  )
    delete calendarMoves[original];
  else calendarMoves[original] = { ...previous, ...slot };
  return {
    ...template,
    calendarMoves: Object.keys(calendarMoves).length
      ? calendarMoves
      : undefined,
  };
}
