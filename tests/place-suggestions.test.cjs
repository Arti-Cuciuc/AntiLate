const test = require('node:test');
const assert = require('node:assert/strict');
const { collectPlaces, matchPlaces } = require('./load-typescript.cjs')()('src/utils/place-suggestions');

let day = 1;
const visit = (place, travelMinutes, preparationMinutes, extra = {}) => ({
  id: place + day, place, travelMinutes, preparationMinutes, groupId: null,
  eventDate: '2026-12-' + String(day++).padStart(2, '0'), arrivalTime: '10:00', ...extra,
});
const uni = { place: 'Политех', name: 'Универ', travelMinutes: 17, preparationMinutes: 20,
  groupId: 'study', recurrence: { isEnabled: true, weekdays: [1] } };
const names = (list) => list.map((p) => p.place);

test('frequent places come first and spelling variants are merged', () => {
  const places = collectPlaces([
    visit('Кофейня', 10, 10), visit('Зал', 15, 10), visit('  зал ', 15, 10), visit('Зал', 15, 10),
  ], []);
  assert.deepEqual(names(places), ['Зал', 'Кофейня']);
});

test('usual durations win over a single exception', () => {
  const [gym] = collectPlaces([
    visit('Зал', 15, 10, { groupId: 'old' }), visit('Зал', 15, 10, { groupId: 'sport' }), visit('Зал', 60, 5),
  ], []);
  assert.deepEqual([gym.travelMinutes, gym.preparationMinutes, gym.groupId], [15, 10, 'sport']);
});

test('a tie is resolved by the latest visit', () => {
  const [gym] = collectPlaces([visit('Зал', 15, 10), visit('Зал', 25, 10)], []);
  assert.equal(gym.travelMinutes, 25);
});

test('search finds name start, word start, template name and ignores ё and case', () => {
  const places = collectPlaces(
    [visit('Новый зал', 5, 5), visit('Залив', 9, 9), visit('Берёзка', 7, 7)], [uni]);
  assert.deepEqual(names(matchPlaces(places, 'ЗАЛ')), ['Залив', 'Новый зал']);
  assert.deepEqual(names(matchPlaces(places, 'унив')), ['Политех']);
  assert.deepEqual(names(matchPlaces(places, 'березка')), ['Берёзка']);
  assert.deepEqual(names(matchPlaces(places, 'и')), []);
  assert.deepEqual(matchPlaces(places, 'музей'), []);
  assert.equal(names(matchPlaces(places, ''))[0], 'Политех');
});

test('reminders never become places', () => {
  assert.deepEqual(collectPlaces([visit('Позвонить', 0, 0, { kind: 'reminder' })], []), []);
});
