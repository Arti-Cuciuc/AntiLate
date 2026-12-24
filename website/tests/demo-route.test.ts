import assert from 'node:assert/strict';
import test from 'node:test';
import { demoRoute } from '../src/lib/demo-route.ts';

const route = { arrival: 555, travel: 20, preparation: 20 };

test('demo card follows the route before and after leaving', () => {
  assert.equal(demoRoute(route, 500).label, '15 мин до сборов');
  assert.equal(demoRoute(route, 515).label, '20 мин до выхода');
  assert.equal(demoRoute(route, 535).label, 'Пора выходить');
  assert.deepEqual(demoRoute(route, 500).times, ['08:35', '08:55', '09:15']);
  const early = demoRoute(route, 500, 500);
  assert.equal(early.label, 'В пути · запас 35 мин');
  assert.deepEqual(early.times, ['08:35', '08:20', '08:40']);
  assert.equal(demoRoute(route, 535, 535).label, 'В пути · вовремя');
  const later = demoRoute({ arrival: 840, travel: 30, preparation: 20 }, 555);
  assert.equal(later.label, '3 ч 55 мин до сборов');
  assert.equal(later.canLeave, false);
  assert.equal(demoRoute(route, 500).canLeave, true);
  assert.equal(demoRoute(route, 540, 540).label, 'В пути · опоздание 5 мин');
});
