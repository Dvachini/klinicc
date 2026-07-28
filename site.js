const reservedSlugs = new Set(['api', 'assets', 'dashboard', 'editor', 'favicon.ico', 'login']);

export const cleanSearch = (value = '') => {
  const query = value.trim().replace(/\s+/g, ' ');
  if (query.length > 80) throw new Error('Search must be 80 characters or less.');
  return query;
};

export const siteTitle = (html = '', fallback = '') => {
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim();
  if (!title) return fallback;
  return title
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
};

export const cleanSlug = (value = '') => {
  const slug = value.trim().toLowerCase().replace(/\s+/g, '-');

  if (!/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])?$/.test(slug)) {
    throw new Error('Slug must be 3–48 lowercase letters, numbers, or hyphens.');
  }

  if (reservedSlugs.has(slug)) throw new Error('Slug is unavailable.');
  return slug;
};

const wrapSnippet = (snippet) => `<!doctype html>
<html>
<head>
  <meta charset='UTF-8'>
  <meta name='viewport' content='width=device-width, initial-scale=1.0'>
  <style>html,body{height:100%;margin:0}iframe{display:block;width:100%;height:100%;border:0}</style>
</head>
<body>${snippet}</body>
</html>`;

export const prepareHtml = (html = '') => {
  const content = html.trim().replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  const complete = /<html[\s>]/i.test(content) && /<\/html>/i.test(content);

  if (!complete && !/<[a-z][\s\S]*>/i.test(content)) {
    throw new Error('Paste HTML or Canva embed code.');
  }

  const document = complete ? content : wrapSnippet(content);
  if (Buffer.byteLength(document, 'utf8') > 500_000) throw new Error('HTML exceeds 500 KB.');
  return document;
};

export const validateSite = ({ slug, html = '' }) => ({
  slug: cleanSlug(slug),
  html: prepareHtml(html),
});
