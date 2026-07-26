const reservedSlugs = new Set(['api', 'assets', 'editor', 'favicon.ico']);

export const cleanSlug = (value = '') => {
  const slug = value.trim().toLowerCase().replace(/\s+/g, '-');

  if (!/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])?$/.test(slug)) {
    throw new Error('Slug must be 3–48 lowercase letters, numbers, or hyphens.');
  }

  if (reservedSlugs.has(slug)) throw new Error('Slug is unavailable.');
  return slug;
};

export const validateSite = ({ slug, html = '' }) => {
  const clean = cleanSlug(slug);

  if (Buffer.byteLength(html, 'utf8') > 500_000) throw new Error('HTML exceeds 500 KB.');
  if (!/<html[\s>]/i.test(html) || !/<\/html>/i.test(html)) {
    throw new Error('Paste a complete HTML document.');
  }

  return { slug: clean, html };
};
