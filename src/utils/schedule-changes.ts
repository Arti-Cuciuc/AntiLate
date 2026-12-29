import type { MeetingTemplate } from '../types/template';
import { addDays, toLocalDateId } from './date';
import { localDay } from './calendar';
import { isFutureEvent } from './events';
import { recurringOnDay } from './templates';
import { parseTime } from './time';
import { t } from '../i18n/translate';

export type ChangeScope = 'once' | 'count' | 'until';
export type ScheduleAction = 'time' | 'skip' | 'reset';

// Include skipped slots so they can be restored even when absent from the grid.
export function scheduleSlots(
  template: MeetingTemplate,
  now: Date,
  from: Date,
  until: Date,
) {
  const visible = { ...template, skippedDates: undefined };
  const result = [];
  for (
    let day = localDay(toLocalDateId(from));
    day <= until;
    day = addDays(day, 1)
  ) {
    for (const item of recurringOnDay(visible, day)) {
      if (!isFutureEvent(item, now)) continue;
      const key = item.originalDate!;
      result.push({
        key,
        date: item.eventDate!,
        time: item.arrivalTime,
        travelMinutes: item.travelMinutes,
        preparationMinutes: item.preparationMinutes,
        skipped: !!template.skippedDates?.[key],
        moved: !!template.calendarMoves?.[key],
      });
    }
  }
  return result;
}
export type ScheduleSlot = ReturnType<typeof scheduleSlots>[number];

export function selectSlots(
  slots: ScheduleSlot[],
  key: string,
  scope: ChangeScope,
  count: number,
  until: string,
  sameWeekday: boolean,
  action: ScheduleAction,
) {
  const start = slots.findIndex((s) => s.key === key);
  if (start < 0) return [];
  if (scope === 'once') return [slots[start]];
  const weekday = localDay(slots[start].date).getDay();
  const matches = slots
    .slice(start)
    .filter(
      (s) =>
        (!sameWeekday || localDay(s.date).getDay() === weekday) &&
        (action === 'reset'
          ? s.skipped || s.moved
          : !s.skipped || s.key === key),
    );
  return scope === 'count'
    ? matches.slice(0, count)
    : matches.filter((s) => s.date <= until);
}

export function applyScheduleChange(
  template: MeetingTemplate,
  slots: ScheduleSlot[],
  action: ScheduleAction,
  time: string,
  now: Date,
  timing?: Pick<MeetingTemplate, 'travelMinutes' | 'preparationMinutes'>,
): MeetingTemplate {
  const calendarMoves = { ...template.calendarMoves };
  const skippedDates = { ...template.skippedDates };
  for (const slot of slots) {
    const { key, date } = slot;
    if (action === 'skip') {
      skippedDates[key] = true;
      continue;
    }
    const target = action === 'reset' ? key : date;
    const arrivalTime = action === 'reset' ? template.arrivalTime! : time;
    const minutes = parseTime(arrivalTime);
    const start = localDay(target);
    if (minutes === null || start.setMinutes(minutes) <= now.getTime())
      throw new Error(t('Это время уже прошло. Выберите другое время.'));
    delete skippedDates[key];
    const values = action === 'reset' ? template : (timing ?? slot);
    const { travelMinutes, preparationMinutes } = values;
    if (
      ![travelMinutes, preparationMinutes].every(
        (n) => Number.isInteger(n) && n > 0 && n <= 720,
      )
    )
      throw new Error(t('Дорога и сборы — от 1 до 720 минут.'));
    if (
      target === key &&
      arrivalTime === template.arrivalTime &&
      travelMinutes === template.travelMinutes &&
      preparationMinutes === template.preparationMinutes
    )
      delete calendarMoves[key];
    else
      calendarMoves[key] = {
        eventDate: target,
        arrivalTime,
        ...(travelMinutes !== template.travelMinutes ? { travelMinutes } : {}),
        ...(preparationMinutes !== template.preparationMinutes
          ? { preparationMinutes }
          : {}),
      };
  }
  return {
    ...template,
    calendarMoves: Object.keys(calendarMoves).length
      ? calendarMoves
      : undefined,
    skippedDates: Object.keys(skippedDates).length ? skippedDates : undefined,
  };
}
