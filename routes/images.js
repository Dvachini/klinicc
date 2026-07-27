import express from 'express';
import multer from 'multer';

import { deleteImage, getImages, uploadImage } from '../controllers/images.js';
import { requireUser } from '../middlewares/auth.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5_000_000, files: 1 },
});

router.use(requireUser);
router.get('/', getImages);
router.post('/', upload.single('image'), uploadImage);
router.delete('/:id', deleteImage);
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) return res.status(400).json({ msg: error.code === 'LIMIT_FILE_SIZE' ? 'Gambar melebihi 5 MB.' : 'Muat naik gambar gagal.' });
  return next(error);
});

export default router;
