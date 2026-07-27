import Image from '../models/Image.js';
import { imageKey, processImage, validateUpload } from '../images.js';
import { getImage, putImage, removeImage } from '../storage.js';

const publicImage = (image) => ({
  id: image.id,
  name: image.name,
  url: `/media/${image.id}`,
  width: image.width,
  height: image.height,
  size: image.size,
  createdAt: image.createdAt,
});

// GET /api/images
const getImages = async (req, res) => {
  const images = await Image.find({ owner: req.user.id }).sort({ createdAt: -1 });
  return res.json({ images: images.map(publicImage) });
};

// POST /api/images
const uploadImage = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ msg: 'Pilih gambar untuk dimuat naik.' });
    validateUpload(req.file);
    const processed = await processImage(req.file.buffer);
    const key = imageKey(req.user.id);
    await putImage(key, processed.buffer, processed.contentType);

    try {
      const image = await Image.create({
        owner: req.user.id,
        key,
        name: req.file.originalname,
        contentType: processed.contentType,
        size: processed.buffer.length,
        width: processed.width,
        height: processed.height,
      });
      return res.status(201).json({ image: publicImage(image) });
    } catch (error) {
      await removeImage(key);
      throw error;
    }
  } catch (error) {
    return res.status(400).json({ msg: error.message });
  }
};

// DELETE /api/images/:id
const deleteImage = async (req, res) => {
  const image = await Image.findOne({ _id: req.params.id, owner: req.user.id });
  if (!image) return res.status(404).json({ msg: 'Gambar tidak ditemui.' });
  await removeImage(image.key);
  await image.deleteOne();
  return res.status(204).end();
};

// GET /media/:id
const serveImage = async (req, res) => {
  const image = await Image.findById(req.params.id).lean();
  if (!image) return res.status(404).end();

  try {
    const stream = await getImage(image.key);
    res.set({
      'Content-Type': image.contentType,
      'Content-Length': image.size,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Security-Policy': "default-src 'none'",
      'X-Content-Type-Options': 'nosniff',
    });
    return stream.pipe(res);
  } catch {
    return res.status(404).end();
  }
};

export { deleteImage, getImages, serveImage, uploadImage };
