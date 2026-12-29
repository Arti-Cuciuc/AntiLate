const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs')();
const { pressKey } = load('src/utils/keypad');
const { formatTimeInput } = load('src/utils/time');

// Mirrors NumberField: only the first key press sees a fresh field.
const type = (keys, value, maxLength, format) => keys.reduce(
  (current, key, index) => format(pressKey(current, key, maxLength, index === 0), current), value);
const time = (keys, value = '') => type(keys, value, 5, formatTimeInput);
const minutes = (keys, value = '') => type(keys, value, 3, (text) => text.replace(/\D/g, ''));

test('time is typed digit by digit and the colon appears by itself', () => {
  assert.equal(time(['1', '4', '3', '0']), '14:30');
  assert.equal(time(['9', '4', '5']), '09:45');
  assert.equal(time(['0', '0', '0', '5']), '00:05');
  assert.equal(time(['1', '4', '3', '0', '7']), '14:30');
});

test('the first digit replaces an old value, later digits do not', () => {
  assert.equal(time(['0', '8', '1', '5'], '14:30'), '08:15');
  assert.equal(minutes(['4', '5'], '30'), '45');
});

test('backspace edits the old value and steps over the colon', () => {
  assert.equal(time(['backspace'], '14:30'), '14:3');
  assert.equal(time(['backspace', 'backspace', 'backspace'], '14:30'), '1');
  assert.equal(minutes(['backspace', '5'], '30'), '35');
  assert.equal(minutes(['backspace']), '');
});

test('clear empties the field and the length limit holds', () => {
  assert.equal(time(['clear'], '14:30'), '');
  assert.equal(minutes(['1', '2', '0', '9']), '120');
});
