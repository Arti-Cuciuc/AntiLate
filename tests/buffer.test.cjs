const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs')();
const { withBuffer, normalizeBuffer } = load('src/utils/buffer');
const { routeStatus, widgetSchedule } = load('src/utils/route');
const { createAlarmPayload, parseAlarmPayload, serializeAlarmPayload } = load('src/utils/notification-plan');
const { getUpcomingDepartures } = load('src/utils/templates');
const { leadBefore } = load('src/utils/calendar-grid');
const at = (h, m, d = 5) => new Date(2040, 0, d, h, m).getTime();
const event = { id: 'm', place: 'Универ', eventDate: '2040-01-05', arrivalTime: '11:30',
  leaveTime: '11:13', travelMinutes: 17, preparationMinutes: 20, state: 'planned', groupId: null };

test('buffer moves preparation and departure but not the meeting or travel time', () => {
  const early = withBuffer(event, 10);
  const route = routeStatus(early, at(9, 0));
  assert.deepEqual([route.prep, route.exit, route.arrival], [at(10, 43), at(11, 3), at(11, 30)]);
  assert.equal(early.leaveTime, '11:03');
  assert.equal(early.travelMinutes, 17);
  const payload = createAlarmPayload(early, 'departure');
  assert.equal(payload.departureTimestamp, at(11, 3));
  assert.equal(payload.arrivalTimestamp, at(11, 30));
  assert.deepEqual(parseAlarmPayload(serializeAlarmPayload(payload)), payload);
  // Leaving exactly on the buffered time leaves the whole buffer to spare.
  assert.equal(routeStatus(early, at(11, 5), at(11, 3)).label, 'В пути · запас 10 мин');
});

test('no buffer, reminders and damaged settings change nothing', () => {
  assert.equal(withBuffer(event, 0), event);
  const reminder = { ...event, kind: 'reminder', travelMinutes: 0, preparationMinutes: 0 };
  assert.equal(withBuffer(reminder, 15), reminder);
  for (const value of [undefined, null, '5', -5, 7, 999, NaN]) assert.equal(normalizeBuffer(value), 0);
  assert.equal(normalizeBuffer(15), 15);
});

test('changing the buffer replaces it instead of accumulating', () => {
  assert.equal(withBuffer(withBuffer(event, 10), 5).leaveTime, '11:08');
});

test('buffer can move departure to the previous day', () => {
  const route = routeStatus(withBuffer({ ...event, arrivalTime: '00:20' }, 15), at(20, 0, 4));
  assert.equal(route.exit, at(23, 48, 4));
  assert.equal(route.arrival, at(0, 20));
});

test('repeats and the widget use the same buffered moments', () => {
  const template = { ...event, recurrence: { isEnabled: true, weekdays: [4] },
    calendarMoves: { '2040-01-12': { eventDate: '2040-01-12', arrivalTime: '12:00', travelMinutes: 30 } } };
  const now = new Date(at(11, 5));
  // Without the buffer today's departure at 11:13 is still ahead.
  assert.equal(getUpcomingDepartures(template, now)[0].eventDate, '2040-01-05');
  assert.equal(getUpcomingDepartures(template, now, 10)[0].leaveTime, '11:20');
  const data = JSON.parse(widgetSchedule([event], [template], new Date(at(8, 0)), 10));
  assert.equal(data.events[0].travelMinutes, 27);
  assert.equal(data.templates[0].travelMinutes, 27);
  assert.equal(data.templates[0].calendarMoves['2040-01-12'].travelMinutes, 40);
  assert.equal(template.calendarMoves['2040-01-12'].travelMinutes, 30);
});

test('calendar lead covers preparation and travel and stops at midnight', () => {
  assert.deepEqual(leadBefore(event, 690, 5), { from: 648, exit: 668 });
  assert.deepEqual(leadBefore(event, 10, 0), { from: 0, exit: 0 });
  assert.equal(leadBefore({ ...event, kind: 'note' }, 690, 0), null);
});
