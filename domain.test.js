import assert from 'node:assert/strict';
import test from 'node:test';

import { appUrl, isAppHost, publicUrl } from './domain.js';

test('production hosts separate app from public website', () => {
  assert.equal(isAppHost('app.klini.cc'), true);
  assert.equal(isAppHost('app.klini.cc:443'), true);
  assert.equal(isAppHost('klini.cc'), false);
  assert.equal(publicUrl('/klinik-saya'), 'https://klini.cc/klinik-saya');
  assert.equal(appUrl('/dashboard'), 'https://app.klini.cc/dashboard');
});

test('local hosts remain usable for development', () => {
  assert.equal(isAppHost('localhost:3000'), true);
  assert.equal(isAppHost('127.0.0.1:3000'), true);
});