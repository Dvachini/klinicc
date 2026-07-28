const publicOrigin = process.env.PUBLIC_URL || 'https://klini.cc';
const appOrigin = process.env.APP_URL || 'https://app.klini.cc';

const joinUrl = (origin, pathname = '/') => new URL(pathname, `${origin}/`).toString().replace(/\/$/, pathname === '/' ? '/' : '');

export const isAppHost = (host = '') => {
  const hostname = host.toLowerCase().split(':')[0];
  return hostname === new URL(appOrigin).hostname || hostname === 'localhost' || hostname === '127.0.0.1';
};

export const publicUrl = (pathname) => joinUrl(publicOrigin, pathname);
export const appUrl = (pathname) => joinUrl(appOrigin, pathname);
