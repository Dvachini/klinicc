import Site from '../models/Site.js';
import { validateSite } from '../site.js';

// GET /api/sites/mine
const getSite = async (req, res) => {
  const site = await Site.findOne({ owner: req.user.id }).lean();
  return res.json({
    site: site ? { slug: site.slug, html: site.html, updatedAt: site.updatedAt } : null,
  });
};

// PUT /api/sites/:slug
const saveSite = async (req, res) => {
  try {
    const site = validateSite({ slug: req.params.slug, html: req.body.html });
    const existing = await Site.findOne({ owner: req.user.id });

    if (existing) {
      existing.slug = site.slug;
      existing.html = site.html;
      await existing.save();
      return res.json({ url: `/${existing.slug}`, updatedAt: existing.updatedAt });
    }

    const saved = await Site.create({ ...site, owner: req.user.id });
    return res.status(201).json({ url: `/${saved.slug}`, updatedAt: saved.updatedAt });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ msg: 'Alamat ini sudah digunakan.' });
    return res.status(400).json({ msg: error.message });
  }
};

// GET /:slug
const getPublicSite = async (req, res, next) => {
  if (!/^[a-z0-9-]{3,48}$/.test(req.params.slug)) return next();

  const site = await Site.findOne({ slug: req.params.slug }).lean();
  if (!site) return next();
  return res.type('html').set({
    'Content-Security-Policy': "default-src 'self' https: data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'self'",
    'X-Content-Type-Options': 'nosniff',
  }).send(site.html);
};

export { getPublicSite, getSite, saveSite };
