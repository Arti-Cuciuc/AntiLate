import { isNote } from '../storage/calendar-notes';
import { normalizeMeetingTemplates } from '../storage/templates-storage';
import type { PlannedEvent } from '../types/event';
import type { Group } from '../types/group';
import type { MeetingTemplate } from '../types/template';
import { normalizeBuffer } from './buffer';
import type { CalendarNote } from './calendar';
import { normalizePlannedEvent } from './events';
import { normalizeGroups } from './groups';

export type BackupData = {
  events: PlannedEvent[];
  groups: Group[];
  templates: MeetingTemplate[];
  notes: CalendarNote[];
  bufferMinutes: number;
};

export type ParsedBackup = { data: BackupData; createdAt: Date };

const APP = 'antilate';
const VERSION = 1;

/** The message is shown to the user as is. */
export class BackupError extends Error {}

export function serializeBackup(data: BackupData, now = new Date()) {
  const { events, groups, templates, notes, bufferMinutes } = data;
  return JSON.stringify(
    {
      app: APP,
      version: VERSION,
      createdAt: now.toISOString(),
      data: { events, groups, templates, notes, bufferMinutes },
    },
    null,
    2,
  );
}

/**
 * Uses the same checks as loading from storage, so every saved copy can be restored.
 * All or nothing: a damaged file must never replace good data with a part of it.
 */
export function parseBackup(text: string): ParsedBackup {
  let file: any;
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    file = null;
  }
  if (file?.app !== APP || !Number.isInteger(file.version))
    throw new BackupError('Это не резервная копия AntiLate. Выберите другой файл.');
  if (file.version > VERSION)
    throw new BackupError('Копия сделана в более новой версии. Обновите AntiLate и попробуйте ещё раз.');

  const raw = file.data;
  const createdAt = new Date(file.createdAt);
  const lists = [raw?.events, raw?.groups, raw?.templates, raw?.notes];
  if (lists.every(Array.isArray) && !Number.isNaN(createdAt.getTime())) {
    const events = raw.events.map(normalizePlannedEvent);
    const groups = normalizeGroups(raw.groups);
    const templates = normalizeMeetingTemplates(raw.templates);
    if (
      events.every(Boolean) &&
      groups?.length === raw.groups.length &&
      templates.length === raw.templates.length &&
      raw.notes.every(isNote)
    ) {
      const bufferMinutes = normalizeBuffer(raw.bufferMinutes);
      return { createdAt, data: { events, groups: groups!, templates, notes: raw.notes, bufferMinutes } };
    }
  }
  throw new BackupError('Файл копии повреждён. Данные на телефоне не изменились.');
}

function count(value: number, one: string, few: string, many: string) {
  const [ten, hundred] = [value % 10, value % 100];
  const word =
    ten === 1 && hundred !== 11 ? one
    : ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? few
    : many;
  return `${value} ${word}`;
}

/** Past meetings are kept for the calendar only, so they are not counted as plans. */
export function describeBackup(data: BackupData, isUpcoming: (event: PlannedEvent) => boolean) {
  const upcoming = data.events.filter(isUpcoming);
  const reminders = upcoming.filter((event) => event.kind === 'reminder').length;
  return [
    count(upcoming.length - reminders, 'встреча', 'встречи', 'встреч'),
    count(reminders, 'напоминание', 'напоминания', 'напоминаний'),
    count(data.templates.length, 'шаблон', 'шаблона', 'шаблонов'),
    count(data.groups.length, 'группа', 'группы', 'групп'),
    ...(data.notes.length ? [count(data.notes.length, 'заметка', 'заметки', 'заметок')] : []),
  ].join(' · ');
}
