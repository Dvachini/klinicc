import assert from 'node:assert/strict';
import test from 'node:test';

import { cleanSlug, validateSite } from './site.js';

test('cleanSlug accepts safe public paths', () => {
  assert.equal(cleanSlug(' Klinik Izzuddin '), 'klinik-izzuddin');
  assert.equal(cleanSlug('izzuddin'), 'izzuddin');
});

test('cleanSlug rejects reserved and malformed paths', () => {
  assert.throws(() => cleanSlug('api'), /unavailable/);
  assert.throws(() => cleanSlug('../admin'), /lowercase/);
});

test('validateSite requires a complete HTML document within storage limit', () => {
  assert.deepEqual(validateSite({ slug: 'izzuddin', html: '<!doctype html><html><body>Hi</body></html>' }), {
    slug: 'izzuddin',
    html: '<!doctype html><html><body>Hi</body></html>',
  });
  assert.throws(() => validateSite({ slug: 'izzuddin', html: '<h1>Hi</h1>' }), /complete HTML/);
  assert.throws(() => validateSite({ slug: 'izzuddin', html: 'x'.repeat(500_001) }), /500 KB/);
});
