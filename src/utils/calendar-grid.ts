import type { CalendarItem } from './calendar';
import { parseTime } from './time';

export const HOUR_HEIGHT = 44;
const hourly = Array.from({ length: 24 }, (_, hour) => hour);
const twoHourly = hourly.filter((hour) => hour % 2 === 0);

export function gridTicks(hourHeight: number) {
  // Fade intermediate hours in with the pinch, without changing the time scale.
  const opacity = Math.min(1, Math.max(0, (hourHeight - 52) / 12));
  return { hours: opacity > 0 ? hourly : twoHourly, opacity };
}
export const GRID_TOP = 8;
export const GUTTER = 40;
export const STEP = 15;
export const pixels = (minutes: number, hourHeight = HOUR_HEIGHT) =>
  (minutes * hourHeight) / 60;

export function initialCalendarScroll() {
  // Leave just GRID_TOP for the upper half of the first visible label.
  return { hourHeight: HOUR_HEIGHT, offset: pixels(6 * 60) };
}

export type CalendarScroll = ReturnType<typeof initialCalendarScroll>;

export function maxScroll(hourHeight: number, viewportHeight: number) {
  return Math.max(0, GRID_TOP + 24 * hourHeight - viewportHeight);
}

export function zoomTime(
  start: CalendarScroll,
  scale: number,
  anchorY: number,
  viewportHeight: number,
): CalendarScroll {
  const hourHeight = Math.max(36, Math.min(224, start.hourHeight * scale));
  // Keep the same minute under the midpoint, including the top label inset.
  const hour = (start.offset + anchorY - GRID_TOP) / start.hourHeight;
  const offset = GRID_TOP + hour * hourHeight - anchorY;
  return {
    hourHeight,
    offset: Math.max(
      0,
      Math.min(offset, maxScroll(hourHeight, viewportHeight)),
    ),
  };
}

export function slotAt(y: number, hourHeight = HOUR_HEIGHT) {
  return Math.max(
    0,
    Math.min(1440 - STEP, Math.floor(y / pixels(STEP, hourHeight) + 1e-8) * STEP),
  );
}

export function resizeDuration(
  start: number,
  initial: number,
  dy: number,
  hourHeight = HOUR_HEIGHT,
) {
  const steps = Math.round(dy / pixels(STEP, hourHeight));
  return Math.min(1440 - start, Math.max(30, initial + steps * STEP));
}

/** Travel and preparation before a meeting, clipped at midnight. */
export function leadBefore(
  item: CalendarItem,
  start: number,
  bufferMinutes: number,
) {
  if (item.kind === 'note' || item.kind === 'reminder') return null;
  const exit = start - item.travelMinutes - bufferMinutes;
  const from = Math.max(0, exit - item.preparationMinutes);
  return { from, exit: Math.max(0, exit) };
}

export type CalendarBlock = {
  item: CalendarItem;
  start: number;
  duration: number;
  lane: number;
  lanes: number;
};

// Split connected overlaps into columns. Adjacent blocks can reuse a lane.
export function layoutDay(entries: CalendarItem[]) {
  const result: CalendarBlock[] = [];
  let ends: number[] = [];
  let groupStart = 0;
  function finishGroup() {
    for (let i = groupStart; i < result.length; i++)
      result[i].lanes = ends.length;
    groupStart = result.length;
    ends = [];
  }
  for (const item of entries) {
    const start = parseTime(item.arrivalTime);
    if (start === null) continue;
    const duration = Math.min(item.durationMinutes ?? 60, 1440 - start);
    if (ends.every((end) => end <= start)) finishGroup();
    let lane = ends.findIndex((end) => end <= start);
    if (lane < 0) lane = ends.length;
    ends[lane] = start + duration;
    result.push({ item, start, duration, lane, lanes: 1 });
  }
  finishGroup();
  return result;
}
