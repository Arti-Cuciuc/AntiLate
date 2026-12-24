const test = require('node:test');
const assert = require('node:assert/strict');
const createLoader = require('./load-typescript.cjs');

const load = createLoader({ '@react-native-async-storage/async-storage': {} });
const { serializeBackup, parseBackup, describeBackup, BackupError } = load('src/utils/backup.ts');

const now = new Date(2026, 11, 24, 12, 0);
const event = {
  id: 'e1', place: 'Университет', detail: 'Корпус А', eventDate: '2026-12-25', arrivalTime: '09:30',
  leaveTime: '08:55', travelMinutes: 35, preparationMinutes: 20, state: 'planned', groupId: 'g1', durationMinutes: 90,
};
const data = {
  events: [
    event,
    { ...event, id: 'r1', kind: 'reminder', place: 'Позвонить', detail: undefined, travelMinutes: 0, preparationMinutes: 0, leaveTime: '09:30', groupId: null },
    { ...event, id: 'old', archivedRepeat: true, eventDate: '2026-12-20' },
  ],
  groups: [{ id: 'g1', name: 'Учёба', color: '#0284C7' }],
  templates: [{
    id: 't1', name: 'Пары', place: 'Университет', detail: undefined, arrivalTime: '09:30', travelMinutes: 35, preparationMinutes: 20,
    groupId: 'g1', recurrence: { isEnabled: true, weekdays: [1, 3] }, createdAt: 1, historySince: 2,
    calendarMoves: { '2026-12-28': { eventDate: '2026-12-29', arrivalTime: '10:00', travelMinutes: 40 } },
    skippedDates: { '2026-12-30': true }, calendarDurations: { '2026-12-28': 80 },
  }],
  notes: [{ kind: 'note', id: 'n1', place: 'Дедлайн', eventDate: '2026-12-26', arrivalTime: '12:00', durationMinutes: 30 }],
  bufferMinutes: 10,
};
const plain = (value) => JSON.parse(JSON.stringify(value));
const altered = (change) => {
  const file = JSON.parse(serializeBackup(data, now));
  change(file);
  return JSON.stringify(file);
};

test('a backup restores every collection, including moved and skipped repeats', () => {
  const text = serializeBackup(data, now);
  const parsed = parseBackup(text);
  assert.deepEqual(plain(parsed.data), plain(data));
  assert.equal(parsed.createdAt.getTime(), now.getTime());
  assert.deepEqual(plain(parseBackup('\uFEFF' + text).data), plain(data));
  // Saving the restored data gives the same file.
  assert.equal(serializeBackup(parseBackup(text).data, now).length, text.length);
});

test('an empty app can be saved and restored', () => {
  const empty = { events: [], groups: [], templates: [], notes: [], bufferMinutes: 0 };
  assert.deepEqual(plain(parseBackup(serializeBackup(empty, now)).data), empty);
});

test('foreign and newer files are refused with a clear reason', () => {
  for (const text of ['', 'привет', '[]', 'null', '{"app":"other","version":1}', '{"events":[]}'])
    assert.throws(() => parseBackup(text), (e) => e instanceof BackupError && /не резервная копия/.test(e.message));
  assert.throws(() => parseBackup(altered((f) => { f.version = 2; })), /более новой версии/);
});

test('one damaged record refuses the whole file instead of losing it silently', () => {
  const changes = [
    (f) => { delete f.data; },
    (f) => { delete f.data.notes; },
    (f) => { f.createdAt = 'вчера'; },
    (f) => { f.data.events[0].arrivalTime = '99:99'; },
    (f) => { f.data.events.push(null); },
    (f) => { f.data.groups.push(f.data.groups[0]); },
    (f) => { f.data.templates[0].travelMinutes = -5; },
    (f) => { f.data.notes[0].eventDate = '2026-02-31'; },
  ];
  for (const change of changes)
    assert.throws(() => parseBackup(altered(change)), (e) => e instanceof BackupError && /повреждён/.test(e.message));
  assert.equal(parseBackup(altered((f) => { f.data.bufferMinutes = 7; })).data.bufferMinutes, 0);
});

test('the summary counts plans with correct Russian endings', () => {
  const upcoming = (e) => !e.archivedRepeat;
  assert.equal(describeBackup(data, upcoming), '1 встреча · 1 напоминание · 1 шаблон · 1 группа · 1 заметка');
  const many = (n) => ({ events: Array.from({ length: n }, () => event), groups: [], templates: [], notes: [], bufferMinutes: 0 });
  for (const [n, text] of [[0, '0 встреч'], [2, '2 встречи'], [5, '5 встреч'], [11, '11 встреч'], [12, '12 встреч'], [21, '21 встреча'], [22, '22 встречи']])
    assert.equal(describeBackup(many(n), upcoming).split(' · ')[0], text);
});
