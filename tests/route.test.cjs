const test = require('node:test');
const assert = require('node:assert/strict');
const {routeStatus, widgetSchedule} = require('./load-typescript.cjs')()('src/utils/route');
const event = {
  place: 'Университет', eventDate: '2026-12-18', arrivalTime: '09:00',
  preparationMinutes: 20, travelMinutes: 30, detail: 'private',
};
const at = (h, m) => new Date(2026, 11, 18, h, m).getTime();

test('route changes target at preparation and departure', () => {
  const start = routeStatus(event, at(7,45));
  assert.equal(start.label, '25 мин до сборов');
  assert.equal(start.stage, 0);
  assert.equal(start.prep, at(8,10));
  assert.equal(start.exit, at(8,30));
  assert.equal(start.arrival, at(9,0));
  assert.equal(routeStatus(event, at(8,10)).label, '20 мин до выхода');
  assert.equal(routeStatus(event, at(8,30)).stage, 2);
  assert.equal(routeStatus(event, at(8,30)).label, 'Пора выходить');
  assert.equal(routeStatus({...event, arrivalTime:'00:15'}, at(-1,20)).prep, at(-1,25));
});

test('widget omits private comments, past events, history and reminders; preserves exceptions', () => {
  const series = {...event, recurrence:{isEnabled:true, weekdays:[5]},
    skippedDates:{'2026-12-25':true}, calendarMoves:{'2026-12-18':{eventDate:'2026-12-18', arrivalTime:'11:00'}}};
  const raw = widgetSchedule([event, {...event, archivedRepeat:true}, {...event, kind:'reminder'},
    {...event, eventDate:'2026-12-17'}], [series, {...series, recurrence:{isEnabled:false}}], new Date(at(7,45)));
  assert.ok(!raw.includes('private'));
  const data = JSON.parse(raw);
  assert.equal(data.events.length, 1);
  assert.equal(data.templates.length, 1);
  assert.deepEqual(data.templates[0].calendarMoves, series.calendarMoves);
  assert.deepEqual(data.templates[0].skippedDates, series.skippedDates);
});

test('after leaving the route shows real departure, new arrival and spare time', () => {
  const early = routeStatus(event, at(8,20), at(8,20));
  assert.equal(early.label, 'В пути · запас 10 мин');
  assert.equal(early.exit, at(8,20));
  assert.equal(early.arrival, at(8,50));
  assert.equal(routeStatus(event, at(8,31), at(8,30) + 40000).label, 'В пути · вовремя');
  assert.equal(routeStatus(event, at(8,40), at(8,35)).label, 'В пути · опоздание 5 мин');
});
