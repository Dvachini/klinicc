import assert from 'node:assert/strict';
import test from 'node:test';

import sharp from 'sharp';

import { imageKey, processImage, validateUpload } from './images.js';

test('validateUpload accepts supported images within 5 MB', () => {
  assert.doesNotThrow(() => validateUpload({ mimetype: 'image/jpeg', size: 5_000_000 }));
  assert.throws(() => validateUpload({ mimetype: 'image/svg+xml', size: 100 }), /JPG, PNG, or WebP/);
  assert.throws(() => validateUpload({ mimetype: 'image/png', size: 5_000_001 }), /5 MB/);
});

test('imageKey isolates objects by owner and uses opaque id', () => {
  assert.match(imageKey('507f1f77bcf86cd799439011', 'profile photo.jpg'), /^507f1f77bcf86cd799439011\/[a-f0-9-]{36}\.webp$/);
  assert.doesNotMatch(imageKey('owner', '../../secret.png'), /secret|\.\./);
});

test('processImage re-encodes image as bounded WebP', async () => {
  const source = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#336699' } }).jpeg().toBuffer();
  const output = await processImage(source);
  const metadata = await sharp(output.buffer).metadata();

  assert.equal(output.contentType, 'image/webp');
  assert.equal(metadata.format, 'webp');
  assert.ok(metadata.width <= 2400);
  assert.ok(metadata.height <= 2400);
  assert.equal(metadata.exif, undefined);
});
