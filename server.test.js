import assert from 'node:assert/strict';
import test from 'node:test';

import { cleanSlug, prepareHtml, validateSite } from './site.js';

test('cleanSlug accepts safe public paths', () => {
  assert.equal(cleanSlug(' Klinik Izzuddin '), 'klinik-izzuddin');
  assert.equal(cleanSlug('izzuddin'), 'izzuddin');
});

test('cleanSlug rejects reserved and malformed paths', () => {
  assert.throws(() => cleanSlug('api'), /unavailable/);
  assert.throws(() => cleanSlug('../admin'), /lowercase/);
});

test('validateSite keeps complete Gemini HTML unchanged', () => {
  const html = '<!doctype html><html><body>Hi</body></html>';
  assert.deepEqual(validateSite({ slug: 'izzuddin', html }), { slug: 'izzuddin', html });
});

test('validateSite wraps Canva iframe into a responsive HTML document', () => {
  const snippet = '<iframe src="https://www.canva.com/design/example/view?embed"></iframe>';
  const site = validateSite({ slug: 'izzuddin', html: snippet });

  assert.match(site.html, /<!doctype html>/i);
  assert.match(site.html, /height:100%/);
  assert.match(site.html, /https:\/\/www\.canva\.com\/design\/example\/view\?embed/);
});

test('validateSite rejects plain text and content over storage limit', () => {
  assert.throws(() => validateSite({ slug: 'izzuddin', html: 'not html' }), /HTML or Canva embed/);
  assert.throws(() => validateSite({ slug: 'izzuddin', html: `<div>${'x'.repeat(500_001)}</div>` }), /500 KB/);
});

test('prepareHtml accepts preview HTML without requiring a slug', () => {
  const html = prepareHtml('<style>body{color:red}</style><h1>Preview</h1>');
  assert.match(html, /body\{color:red\}/);
  assert.match(html, /<!doctype html>/i);
  assert.throws(() => prepareHtml('plain text'), /HTML or Canva embed/);
});
