const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs')({
  '@react-native-async-storage/async-storage': {},
});
const { scheduleSlots, selectSlots, applyScheduleChange } = load(
  'src/utils/schedule-changes',
);
const { getNextRecurringEvent, recurringOnDay } = load('src/utils/templates');
const { normalizeMeetingTemplate } = load('src/storage/templates-storage');
const { localDay } = load('src/utils/calendar');
const { maintainHistory } = load('src/utils/calendar-history');
const now = localDay('2026-12-17');
const base = {
  id: 'uni',
  createdAt: 1,
  name: 'Универ',
  place: 'Учёба',
  travelMinutes: 30,
  preparationMinutes: 20,
  arrivalTime: '08:00',
  recurrence: { isEnabled: true, weekdays: [5] },
};
const slots = (t) => scheduleSlots(t, now, now, localDay('2027-04-01'));
const first = '2026-12-18';
test('travel and preparation alone can change, survive dragging and reset', () => {
  const { moveOccurrence } = load('src/utils/calendar-move');
  const changed = applyScheduleChange(base, slots(base).slice(0, 1), 'time', '08:00', now,
    { travelMinutes: 10, preparationMinutes: 35 });
  const saved = normalizeMeetingTemplate(JSON.parse(JSON.stringify(changed)));
  const next = getNextRecurringEvent(saved, new Date(2026, 11, 18, 7, 35), true);
  assert.equal(next.eventDate, first);
  assert.equal(next.leaveTime, '07:50');
  assert.equal(next.preparationMinutes, 35);
  const dragged = moveOccurrence(saved, first, { eventDate: first, arrivalTime: '09:00' });
  assert.equal(getNextRecurringEvent(dragged, now).leaveTime, '08:50');
  const restored = applyScheduleChange(dragged, slots(dragged).slice(0,1), 'reset', '', now);
  assert.equal(restored.calendarMoves, undefined);
  assert.equal(getNextRecurringEvent(restored, now).leaveTime, '07:30');
  assert.equal(slots(saved)[1].preparationMinutes, 20);
  assert.equal(slots(saved)[1].travelMinutes, 30);
});
test('one Friday changes time, persists and reverts next week', () => {
  const changed = applyScheduleChange(
    base,
    slots(base).slice(0, 1),
    'time',
    '11:00',
    now,
  );
  const saved = normalizeMeetingTemplate(JSON.parse(JSON.stringify(changed)));
  const next = getNextRecurringEvent(saved, now);
  assert.equal(next.arrivalTime, '11:00');
  assert.equal(next.leaveTime, '10:30');
  assert.equal(
    getNextRecurringEvent(saved, localDay('2026-12-19')).arrivalTime,
    '08:00',
  );
  assert.equal(base.arrivalTime, '08:00');
});
test('count follows actual meetings or only Fridays, date range includes last day', () => {
  const all = slots({
    ...base,
    recurrence: { isEnabled: true, weekdays: [1, 2, 3, 4, 5] },
  });
  const pick = (scope, same) =>
    selectSlots(all, first, scope, 2, '2026-12-22', same, 'time').map(
      (s) => s.date,
    );
  assert.deepEqual(pick('once', false), [first]);
  assert.deepEqual(pick('count', false), [first, '2026-12-21']);
  assert.deepEqual(pick('count', true), [first, '2026-12-25']);
  assert.deepEqual(pick('until', false), [first, '2026-12-21', '2026-12-22']);
});
test('several skipped weeks survive reload, are absent in history and can be reset individually', () => {
  const skipped = normalizeMeetingTemplate(
    applyScheduleChange(base, slots(base).slice(0, 5), 'skip', '', now),
  );
  assert.equal(getNextRecurringEvent(skipped, now).eventDate, '2027-01-22');
  assert.deepEqual(recurringOnDay(skipped, localDay(first)), []);
  assert.ok(
    !maintainHistory([], [skipped], localDay('2026-12-20')).some(
      (e) => e.eventDate === first,
    ),
  );
  const reset = applyScheduleChange(
    skipped,
    [slots(skipped)[0]],
    'reset',
    '',
    now,
  );
  assert.equal(getNextRecurringEvent(reset, now).eventDate, first);
  assert.equal(
    getNextRecurringEvent(reset, localDay('2026-12-19')).eventDate,
    '2027-01-22',
  );
});
test('a skipped slot is not counted or reactivated by a later batch', () => {
  const skipped = applyScheduleChange(base, [slots(base)[1]], 'skip', '', now);
  const picked = selectSlots(
    slots(skipped),
    first,
    'count',
    2,
    '',
    false,
    'time',
  );
  assert.deepEqual(
    picked.map((s) => s.date),
    [first, '2027-01-01'],
  );
  assert.throws(() =>
    applyScheduleChange(
      base,
      picked,
      'time',
      '07:00',
      new Date(2026, 11, 18, 7, 30),
    ),
  );
});
test('skipping a dragged occurrence leaves the other event on that date intact', () => {
  const moved = {
    ...base,
    calendarMoves: {
      [first]: { eventDate: '2026-12-25', arrivalTime: '11:00' },
    },
  };
  const skipped = applyScheduleChange(
    moved,
    [slots(moved).find((s) => s.key === first)],
    'skip',
    '',
    now,
  );
  assert.deepEqual(
    recurringOnDay(skipped, localDay('2026-12-25')).map((e) => e.arrivalTime),
    ['08:00'],
  );
});
