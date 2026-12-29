const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const createLoader = require('./load-typescript.cjs');

const load = createLoader();
const i18n = load('src/i18n/translate.ts');
const dates = load('src/i18n/dates.ts');
const dictionaries = Object.fromEntries(
  ['en', 'ro', 'es', 'de'].map((name) => [name, load(`src/i18n/${name}.ts`)[name]]),
);
const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
const inLanguage = (language, run) => {
  i18n.setLanguage(language);
  try { return run(); } finally { i18n.setLanguage('ru'); }
};

test('every dictionary has the same keys, placeholders and plural forms', () => {
  const keys = Object.keys(dictionaries.en).sort();
  for (const [name, dictionary] of Object.entries(dictionaries)) {
    assert.deepEqual(Object.keys(dictionary).sort(), keys, name);
    for (const [key, text] of Object.entries(dictionary)) {
      assert.ok(text.trim(), `${name}: ${key}`);
      assert.doesNotMatch(text, /[а-яё]/i, `${name}: ${key}`);
      assert.deepEqual(holes(text), holes(key), `${name}: ${key}`);
      if (key.includes('|')) assert.equal(text.split('|').length, name === 'ro' ? 3 : 2, `${name}: ${key}`);
    }
  }
});

test('no Russian text in the interface bypasses the dictionary, and no key is unused', () => {
  const known = new Set(Object.keys(dictionaries.en));
  const used = new Set();
  const missed = [];
  // Names of the old default groups are data, language names are shown as they are.
  const skipped = /i18n[\\/]|groups-storage\.ts$|languages\.ts$|place-suggestions\.ts$/;
  (function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) { walk(file); continue; }
      if (!/\.tsx?$/.test(file) || skipped.test(file)) continue;
      const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
      (function visit(node) {
        const isText = ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node) ||
          ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node);
        if (isText && known.has(node.text)) used.add(node.text);
        else if (isText && /[а-яё]/i.test(node.text) && !node.parent.getText().startsWith('console.'))
          missed.push(`${file}: ${node.text.trim()}`);
        ts.forEachChild(node, visit);
      })(source);
    }
  })('src');
  assert.deepEqual(missed, []);
  assert.deepEqual([...known].filter((key) => !used.has(key)), []);
});

test('the phone language is used until another one is chosen', () => {
  const { parsePreference, resolveLanguage } = i18n;
  assert.equal(resolveLanguage('system', ['ro', 'en']), 'ro');
  assert.equal(resolveLanguage('system', ['fr', 'de']), 'de');
  assert.equal(resolveLanguage('system', ['fr', null]), 'en');
  assert.equal(resolveLanguage('system', []), 'en');
  assert.equal(resolveLanguage('es', ['ru']), 'es');
  for (const value of [null, '', 'fr', 'toString']) assert.equal(parsePreference(value), 'system');
  assert.equal(parsePreference('de'), 'de');
});

test('values typed by the user are inserted untouched', () => {
  assert.equal(
    i18n.t('{place} · встреча в {arrivalTime}', { place: '{arrivalTime} $& Зал', arrivalTime: '10:00' }),
    '{arrivalTime} $& Зал · встреча в 10:00',
  );
});

test('plural forms follow each language', () => {
  const key = 'встреча|встречи|встреч';
  const forms = (language, counts) => inLanguage(language, () => counts.map((n) => i18n.plural(n, key)));
  assert.deepEqual(forms('ru', [1, 3, 11, 21]), ['1 встреча', '3 встречи', '11 встреч', '21 встреча']);
  assert.deepEqual(forms('en', [0, 1, 2]), ['0 meetings', '1 meeting', '2 meetings']);
  assert.deepEqual(forms('ro', [0, 1, 19, 20, 100, 101, 119, 120]), [
    '0 întâlniri', '1 întâlnire', '19 întâlniri', '20 de întâlniri', '100 de întâlniri',
    '101 întâlniri', '119 întâlniri', '120 de întâlniri',
  ]);
});

test('dates are written the way each language expects', () => {
  const [first, last] = [new Date(2027, 0, 5), new Date(2027, 0, 7)];
  const all = (run) => i18n.LANGUAGES.map((language) => inLanguage(language, run));
  assert.deepEqual(all(() => dates.formatDayMonth(5, 0)),
    ['5 января', '5 January', '5 ianuarie', '5 de enero', '5. Januar']);
  assert.deepEqual(all(() => dates.formatDayMonth(5, 0, 'short')), ['5 янв.', '5 Jan', '5 ian.', '5 ene.', '5. Jan.']);
  assert.deepEqual(all(() => dates.formatDayRange(first, last)),
    ['5–7 января', '5–7 January', '5–7 ianuarie', '5–7 de enero', '5.–7. Januar']);
  assert.equal(inLanguage('en', () => dates.formatDayRange(new Date(2027, 0, 31), new Date(2027, 1, 2))), '31 January – 2 February');
  for (const style of ['long', 'short'])
    all(() => { for (let month = 0; month < 12; month++) assert.ok(dates.monthName(month, style)); });
});

test('the saved language survives a restart and background work waits for it', async () => {
  const stored = new Map();
  const phone = { languageCode: 'fr' };
  const start = () => {
    const fresh = createLoader({
      '@react-native-async-storage/async-storage': { default: {
        getItem: async (key) => stored.get(key) ?? null, setItem: async (key, value) => { stored.set(key, value); },
      }, __esModule: true },
      'expo-localization': { getLocales: () => [phone] },
    });
    return { storage: fresh('src/storage/language-storage.ts'), current: fresh('src/i18n/translate.ts').getLanguage };
  };
  const first = start();
  await first.storage.ensureLanguage();
  assert.equal(first.current(), 'en');
  assert.equal(first.storage.isLanguageChosen(), false);
  phone.languageCode = 'ro';
  assert.equal(first.storage.refreshDeviceLanguage(), 'ro');
  await first.storage.saveLanguagePreference('de');
  assert.equal(first.storage.refreshDeviceLanguage(), 'de');
  const second = start();
  await second.storage.ensureLanguage();
  assert.equal(second.current(), 'de');
  assert.equal(second.storage.isLanguageChosen(), true);
  assert.equal(second.storage.getLanguagePreference(), 'de');
});

test('widget texts and quotes exist in every language', () => {
  const root = 'modules/antilate-alarm/android/src/main/res';
  const read = (folder, file) => fs.readFileSync(path.join(root, folder, file), 'utf8');
  const names = (xml) => [...xml.matchAll(/<string name="(\w+)">[^<]+</g)].map((match) => match[1]);
  const expected = names(read('values', 'antilate_strings.xml'));
  assert.equal(expected.length, 7);
  for (const folder of ['values', 'values-ru', 'values-ro', 'values-es', 'values-de']) {
    const xml = read(folder, 'antilate_strings.xml') + read(folder, 'route_quotes.xml');
    assert.deepEqual(names(xml), expected, folder);
    assert.equal([...xml.matchAll(/<item>[^<]+<\/item>/g)].length, 20, folder);
    // Android refuses an apostrophe without a backslash.
    assert.doesNotMatch(xml, /[^\\]'/, folder);
  }
});
