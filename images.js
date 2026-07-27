import { randomUUID } from 'node:crypto';

import sharp from 'sharp';

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const maxSize = 5_000_000;

export const validateUpload = ({ mimetype, size }) => {
  if (!allowedTypes.has(mimetype)) throw new Error('Upload JPG, PNG, or WebP only.');
  if (size > maxSize) throw new Error('Image exceeds 5 MB.');
};

export const imageKey = (ownerId) => `${ownerId}/${randomUUID()}.webp`;

export const processImage = async (buffer) => {
  const image = sharp(buffer, { failOn: 'warning', limitInputPixels: 40_000_000 });
  const metadata = await image.metadata();
  if (!['jpeg', 'png', 'webp'].includes(metadata.format)) throw new Error('Invalid image data.');

  const output = await image
    .rotate()
    .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: output.data,
    contentType: 'image/webp',
    width: output.info.width,
    height: output.info.height,
  };
};
