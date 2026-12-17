const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs')();
const { calendarDays, localDay, zoomWindow } = load('src/utils/calendar');
const { toLocalDateId } = load('src/utils/date');

const {
  GRID_TOP,
  initialCalendarScroll,
  layoutDay,
  pixels,
  resizeDuration,
  slotAt,
  zoomTime,
} = load('src/utils/calendar-grid');

test('all zoom levels start on the requested day, including Sunday', () => {
  const sunday = localDay('2026-12-27');
  const ids = (span) =>
    calendarDays(sunday, [], [], [], sunday, span).map((d) => d.id);
  assert.deepEqual(ids(3), ['2026-12-27', '2026-12-28', '2026-12-29']);
  for (let count = 1; count <= 7; count++) {
    assert.equal(ids(count)[0], '2026-12-27');
    assert.equal(ids(count).length, count);
  }
  assert.equal(ids(7)[6], '2027-01-02');
});

test('pinch zoom keeps the date under the fingers and clamps to 1–7 days', () => {
  const first = localDay('2026-12-31');
  const zoomed = zoomWindow(first, 3, 4, 0.5);
  assert.equal(zoomed.span, 1);
  assert.equal(toLocalDateId(zoomed.first), '2027-01-01');
  const wide = zoomWindow(zoomed.first, 1, 0.1, 0.5);
  assert.equal(wide.span, 7);
  assert.equal(toLocalDateId(wide.first), '2026-12-29');
  assert.equal(toLocalDateId(zoomWindow(first, 3, 0.5, 0).first), '2026-12-31');
  assert.equal(toLocalDateId(zoomWindow(first, 3, 3, 1).first), '2027-01-02');
});

test('two hours fit in one original row and intermediate slots remain selectable', () => {
  const { gridTicks } = load('src/utils/calendar-grid');
  const compact = gridTicks(initialCalendarScroll().hourHeight);
  assert.deepEqual(compact.hours, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22]);
  assert.equal(gridTicks(58).opacity, 0.5);
  const zoomed = zoomTime(initialCalendarScroll(), 2, 200, 600);
  const detailed = gridTicks(zoomed.hourHeight);
  assert.equal(detailed.opacity, 1);
  assert.deepEqual(
    detailed.hours,
    Array.from({ length: 24 }, (_, i) => i),
  );
  const restored = zoomTime(zoomed, 0.5, 200, 600);
  assert.deepEqual(gridTicks(restored.hourHeight), compact);
  assert.equal(pixels(120), 88);
  assert.equal(slotAt(12 * 44 + 55), 13 * 60 + 15);
});

test('the first visible grid tick is 06:00 with only the label inset above it', () => {
  const { offset, hourHeight } = initialCalendarScroll();
  assert.equal(GRID_TOP + pixels(360, hourHeight) - offset, GRID_TOP);
  assert.equal(slotAt(offset, hourHeight), 360);
});

test('time zoom keeps 09:30 under the fingers even between column changes', () => {
  const start = initialCalendarScroll();
  const anchor = GRID_TOP + pixels(210);
  for (const scale of [0.85, 1.06, 2]) {
    const next = zoomTime(start, scale, anchor, 600);
    assert.equal(next.hourHeight, start.hourHeight * scale);
    const minute = ((next.offset + anchor - GRID_TOP) * 60) / next.hourHeight;
    assert.ok(Math.abs(minute - 570) < 1e-8);
    const restored = zoomTime(next, 1 / scale, anchor, 600);
    assert.ok(Math.abs(restored.hourHeight - start.hourHeight) < 1e-8);
    assert.ok(Math.abs(restored.offset - start.offset) < 1e-8);
  }
});

test('zoom clamps the visible area to the start and end of the day', () => {
  const top = zoomTime({ hourHeight: 88, offset: 0 }, 0.1, 300, 600);
  assert.deepEqual(top, { hourHeight: 36, offset: 0 });
  const bottom = zoomTime(
    { hourHeight: 88, offset: GRID_TOP + 24 * 88 - 600 },
    0.5,
    300,
    600,
  );
  assert.equal(bottom.offset, GRID_TOP + 24 * bottom.hourHeight - 600);
  assert.equal(zoomTime(top, 10, 300, 600).hourHeight, 224);
});

test('taps, dragging and resizing use the same scaled hour', () => {
  const item = { eventDate: '2026-12-15', arrivalTime: '09:30' };
  for (const height of [48, 61.6, 93, 176, 224]) {
    assert.equal(slotAt(9.5 * height, height), 570);
    assert.equal(
      moveTarget(item, 0, height * 0.75, height).arrivalTime,
      '10:15',
    );
    assert.equal(resizeDuration(570, 60, height * 0.5, height), 90);
    assert.equal(resizeDuration(570, 60, -height / 4, height), 45);
  }
});

test('grid taps and bottom handle snap, shorten and stop at midnight', () => {
  assert.equal(slotAt(pixels(578)), 570);
  assert.equal(slotAt(pixels(1440)), 1425);
  assert.equal(resizeDuration(570, 60, pixels(120)), 180);
  assert.equal(resizeDuration(570, 180, pixels(-60)), 120);
  assert.equal(resizeDuration(570, 60, -300), 30);
  assert.equal(resizeDuration(1410, 30, 300), 30);
});

test('overlaps share width and touching blocks get full width back', () => {
  const blocks = layoutDay(
    ['08:00', '08:15', '09:00', '10:00'].map((arrivalTime) => ({
      arrivalTime,
    })),
  );
  assert.deepEqual(
    blocks.map((b) => [b.lane, b.lanes]),
    [
      [0, 2],
      [1, 2],
      [0, 2],
      [0, 1],
    ],
  );
});

test('resizing does not shift start, home countdown or alarm plan', () => {
  const { normalizePlannedEvent, isFutureEvent, isCalendarActive } =
    load('src/utils/events');
  const { getNotificationFingerprint } = load('src/utils/notification-plan');
  const event = {
    id: 'x',
    eventDate: '2026-12-28',
    place: 'Test',
    state: 'planned',
    arrivalTime: '09:00',
    leaveTime: '08:45',
    travelMinutes: 15,
    preparationMinutes: 10,
  };
  const resized = normalizePlannedEvent({ ...event, durationMinutes: 120 });
  const now = new Date(2026, 11, 28, 10);
  assert.equal(isFutureEvent(resized, now), false);
  assert.equal(isCalendarActive(resized, now), true);
  assert.equal(
    getNotificationFingerprint(resized),
    getNotificationFingerprint(event),
  );
  assert.equal(isCalendarActive(resized, new Date(2026, 11, 28, 11)), false);
});

test('only the resized recurring occurrence gets the new length', () => {
  const date = localDay('2026-12-28');
  const week = calendarDays(
    date,
    [],
    [{ ...template, calendarDurations: { '2026-12-30': 135 } }],
    [],
    date,
    7,
  );
  assert.equal(layoutDay(week[2].entries)[0].duration, 135);
  assert.equal(layoutDay(week[4].entries)[0].duration, 60);
});

const { moveTarget, moveError, moveEvent, moveOccurrence } = load(
  'src/utils/calendar-move',
);
const { recurringOnDay, getNextRecurringEvent } = load('src/utils/templates');

test('dragging keeps precise minutes and recalculates departure across midnight', () => {
  const event = {
    eventDate: '2026-12-31',
    arrivalTime: '09:10',
    durationMinutes: 45,
    travelMinutes: 20,
  };
  assert.deepEqual(moveTarget(event, 1, 3), {
    eventDate: '2027-01-01',
    arrivalTime: '09:10',
  });
  const slot = moveTarget(event, 1, pixels(-540));
  const moved = moveEvent(event, slot);
  assert.equal(moved.arrivalTime, '00:10');
  assert.equal(moved.leaveTime, '23:50');
  assert.equal(moved.durationMinutes, 45);
  assert.equal(event.arrivalTime, '09:10');
});

test('notes can move into the past, but alarms cannot; blocks must fit before midnight', () => {
  const now = new Date(2026, 11, 15, 10);
  const event = {
    kind: 'reminder',
    eventDate: '2026-12-15',
    arrivalTime: '11:00',
    durationMinutes: 60,
  };
  const earlier = moveTarget(event, 0, pixels(-60));
  assert.ok(moveError(event, earlier, now));
  assert.equal(moveError({ ...event, kind: 'note' }, earlier, now), null);
  assert.ok(moveError(event, moveTarget(event, 1, pixels(735)), now));
  assert.equal(moveError(event, moveTarget(event, 1, pixels(720)), now), null);
});

test('a single override persists, can share a day, move again and return to the series', () => {
  const storage = require('./load-typescript.cjs')({
    '@react-native-async-storage/async-storage': {},
  })('src/storage/templates-storage');
  const original = '2026-12-28';
  const series = {
    ...template,
    createdAt: 1,
    name: 'Test',
    arrivalTime: '10:00',
    calendarDurations: { [original]: 120 },
  };
  const moved = moveOccurrence(series, original, {
    eventDate: '2026-12-30',
    arrivalTime: '13:00',
  });
  const restored = storage.normalizeMeetingTemplate(
    JSON.parse(JSON.stringify(moved)),
  );
  assert.equal(recurringOnDay(restored, localDay(original)).length, 0);
  const entries = recurringOnDay(restored, localDay('2026-12-30'));
  assert.deepEqual(
    entries.map((e) => e.arrivalTime),
    ['10:00', '13:00'],
  );
  assert.notEqual(entries[0].id, entries[1].id);
  assert.equal(entries[1].durationMinutes, 120);
  assert.equal(entries[1].leaveTime, '12:40');
  assert.equal(
    getNextRecurringEvent(restored, new Date(2026, 11, 30, 10)).id,
    entries[1].id,
  );
  const again = moveOccurrence(restored, entries[1].originalDate, {
    eventDate: '2026-12-29',
    arrivalTime: '12:00',
  });
  assert.equal(recurringOnDay(again, localDay('2026-12-30')).length, 1);
  const undo = moveOccurrence(again, original, {
    eventDate: original,
    arrivalTime: '10:00',
  });
  assert.equal(undo.calendarMoves, undefined);
  assert.equal(recurringOnDay(undo, localDay(original))[0].id, entries[1].id);
});

const template = {
  id: 'weekly',
  place: 'Университет',
  arrivalTime: '00:00',
  travelMinutes: 20,
  preparationMinutes: 10,
  recurrence: { isEnabled: true, weekdays: [1, 3, 5] },
};

test('30 local days of history survive New Year; notes have no cutoff', () => {
  const { maintainHistory } = load('src/utils/calendar-history');
  const { isFutureEvent, isCalendarActive } = load('src/utils/events');
  const now = new Date(2027, 0, 10, 10);
  const old = { id: 'old', eventDate: '2026-12-10', arrivalTime: '09:00' };
  const edge = { ...old, id: 'edge', eventDate: '2026-12-11' };
  const reminder = {
    ...old,
    id: 'r',
    kind: 'reminder',
    eventDate: '2027-01-10',
    arrivalTime: '10:00',
  };
  const kept = maintainHistory([old, edge, reminder], [], now);
  assert.deepEqual(kept, [edge, reminder]);
  assert.ok(
    kept.every((e) => !isFutureEvent(e, now) && !isCalendarActive(e, now)),
  );
  assert.equal(isCalendarActive({ ...reminder, kind: 'meeting' }, now), true);
  const days = calendarDays(
    localDay(old.eventDate),
    [old, edge],
    [],
    [{ ...old, kind: 'note' }],
    now,
    2,
  );
  assert.equal(days[0].entries[0].kind, 'note');
  assert.equal(days[0].entries.length, 1);
  assert.deepEqual(days[1].entries, [edge]);
});

test('repeat history respects creation, moves, template edits and deletion', () => {
  const { maintainHistory } = load('src/utils/calendar-history');
  const { normalizePlannedEvent } = load('src/utils/events');
  const now = new Date(2027, 0, 2, 12);
  const recurring = {
    ...template,
    createdAt: new Date(2026, 11, 29).getTime(),
    calendarMoves: {
      '2026-12-30': { eventDate: '2026-12-31', arrivalTime: '12:00' },
    },
  };
  const saved = maintainHistory([], [recurring], now).map(
    normalizePlannedEvent,
  );
  assert.deepEqual(saved.map((e) => e.eventDate).sort(), [
    '2026-12-31',
    '2027-01-01',
  ]);
  assert.ok(saved.every((e) => e.archivedRepeat));
  assert.equal(
    maintainHistory(saved, [{ ...recurring, place: 'New' }], now),
    saved,
  );
  assert.equal(maintainHistory(saved, [], now), saved);
  assert.deepEqual(
    maintainHistory([], [{ ...recurring, historySince: now.getTime() }], now),
    [],
  );
});

test('Monday to Sunday across New Year, including every midnight recurrence', () => {
  const week = calendarDays(
    localDay('2026-12-28'),
    [],
    [template],
    [],
    localDay('2026-12-20'),
    7,
  );
  assert.equal(week[0].id, '2026-12-28');
  assert.equal(week[6].id, '2027-01-03');
  assert.deepEqual(
    week.flatMap((d) => d.entries.map((e) => e.eventDate)),
    ['2026-12-28', '2026-12-30', '2027-01-01'],
  );
  assert.equal(toLocalDateId(localDay('2028-02-29')), '2028-02-29');
});

test('agenda orders history, notes and upcoming appointments together', () => {
  const eventDate = '2026-12-28';
  const base = { eventDate, arrivalTime: '11:00', id: 'meeting' };
  const events = [
    base,
    { ...base, id: 'expired', arrivalTime: '09:00' },
    { ...base, id: 'reminder', kind: 'reminder' },
  ];
  const week = calendarDays(
    localDay(eventDate),
    events,
    [template],
    [{ ...base, id: 'note', kind: 'note', arrivalTime: '08:00' }],
    new Date(2026, 11, 28, 10),
    7,
  );
  assert.deepEqual(
    week[0].entries.map((e) => e.id),
    ['note', 'expired', 'meeting', 'reminder'],
  );
  assert.equal(events.length, 3);
});

test('local notes survive reload and corrupt data is not silently discarded', async () => {
  let raw = null;
  const { loadNotes, saveNotes } = require('./load-typescript.cjs')({
    '@react-native-async-storage/async-storage': {
      getItem: async () => raw,
      setItem: async (_, v) => {
        raw = v;
      },
    },
  })('src/storage/calendar-notes');
  const notes = [
    {
      kind: 'note',
      id: 'n',
      place: 'План',
      durationMinutes: 90,
      eventDate: '2026-12-13',
      arrivalTime: '10:20',
    },
  ];
  await saveNotes(notes);
  assert.deepEqual(await loadNotes(), notes);
  raw = '[{}]';
  await assert.rejects(loadNotes);
});
