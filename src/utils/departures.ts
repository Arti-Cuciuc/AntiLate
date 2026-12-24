import type { DepartureMark, DepartureMarks } from '../types/notification';
import { addDays, isValidLocalDateId, toLocalDateId } from './date';

type Slot = { eventDate?: string; arrivalTime: string };

export function departureSlot({ eventDate, arrivalTime }: Slot) {
  return `${eventDate ?? ''}T${arrivalTime}`;
}

export function getDeparture(
  marks: DepartureMarks,
  event: Slot & { id: string },
): DepartureMark | undefined {
  const mark = Object.hasOwn(marks, event.id) ? marks[event.id] : undefined;
  return mark?.slot === departureSlot(event) ? mark : undefined;
}

export function withDeparture(
  marks: DepartureMarks,
  event: Slot & { id: string },
  leftAt: number | null,
): DepartureMarks {
  // Finished meetings no longer need a mark; keep yesterday for late arrivals.
  const cutoff = toLocalDateId(addDays(new Date(), -1));
  const next = Object.fromEntries(
    Object.entries(marks).filter(
      ([id, mark]) => id !== event.id && mark.slot.slice(0, 10) >= cutoff,
    ),
  );
  if (leftAt !== null) next[event.id] = { slot: departureSlot(event), leftAt };
  return next;
}

export function normalizeDepartures(value: unknown): DepartureMarks {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, Partial<DepartureMark> | null>).filter(
      (entry): entry is [string, DepartureMark] => {
        const mark = entry[1];
        return entry[0] !== '__proto__' && typeof mark?.slot === 'string' &&
          isValidLocalDateId(mark.slot.slice(0, 10)) && Number.isFinite(mark.leftAt);
      },
    ),
  );
}
