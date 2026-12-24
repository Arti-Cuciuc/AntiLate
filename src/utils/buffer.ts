import type { PlannedEvent } from '../types/event';
import { formatMinutes, parseTime } from './time';

export const BUFFER_OPTIONS = [0, 5, 10, 15] as const;

export function normalizeBuffer(value: unknown): number {
  return BUFFER_OPTIONS.find((option) => option === value) ?? 0;
}

/** Leave earlier without changing the meeting time or the real travel time. */
export function withBuffer<T extends PlannedEvent>(event: T, bufferMinutes: number) {
  const minutes = parseTime(event.arrivalTime);
  if (!bufferMinutes || event.kind === 'reminder' || minutes === null) return event;
  return {
    ...event,
    bufferMinutes,
    leaveTime: formatMinutes(minutes - event.travelMinutes - bufferMinutes),
  };
}
