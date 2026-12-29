import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { en } from '../src/lib/en.ts';

test('the English site has no Russian text or lost placeholders', () => {
  for (const [key, text] of Object.entries(en)) {
    assert.doesNotMatch(text, /[а-яё]/i, key);
    assert.deepEqual((text.match(/\{\w+\}/g) ?? []).sort(), (key.match(/\{\w+\}/g) ?? []).sort(), key);
  }
  for (const page of ['en/index.html', 'en/privacy/index.html']) {
    const html = fs.readFileSync(page, 'utf8');
    assert.match(html, /<html lang="en">/);
    // The only Russian word is the link to the Russian version.
    assert.doesNotMatch(html.replace('>Русский<', ''), /[а-яё]/i, page);
  }
});

test('Russian text reaches the page only through the dictionary', () => {
  (function walk(directory: string) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) { walk(file); continue; }
      if (!/\.tsx?$/.test(file) || file.endsWith('en.ts')) continue;
      const code = fs.readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')
        .replace(/'Русский'/g, '');
      const known = code.replace(/'([^'\n]*[а-яё][^'\n]*)'/gi, (match, text) => (text in en ? '' : match));
      assert.doesNotMatch(known, /[а-яё]/i, file);
    }
  })('src');
});
