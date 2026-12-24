import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CalendarNote } from '../utils/calendar';
import { isValidLocalDateId } from '../utils/date';
import { durationFields } from '../utils/events';
import { parseTime } from '../utils/time';

const key = '@antilate/calendar-notes/v1';

export function isNote(value: unknown): value is CalendarNote {
  const note = value as Partial<CalendarNote> | null;
  return (
    note?.kind === 'note' &&
    (note.durationMinutes === undefined || durationFields(note.durationMinutes).durationMinutes !== undefined) &&
    typeof note.id === 'string' &&
    !!note.id &&
    typeof note.place === 'string' &&
    !!note.place.trim() &&
    isValidLocalDateId(note.eventDate) &&
    typeof note.arrivalTime === 'string' &&
    parseTime(note.arrivalTime) !== null
  );
}

export async function loadNotes(): Promise<CalendarNote[]> {
  const raw = await AsyncStorage.getItem(key);
  const notes: unknown = raw === null ? [] : JSON.parse(raw);
  if (!Array.isArray(notes) || !notes.every(isNote))
    throw new Error('Invalid calendar notes');
  return notes;
}

export async function saveNotes(notes: CalendarNote[]) {
  await AsyncStorage.setItem(key, JSON.stringify(notes));
}
