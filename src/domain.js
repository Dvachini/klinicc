export const publicOrigin = import.meta.env.VITE_PUBLIC_URL || 'https://klini.cc';
export const appOrigin = import.meta.env.VITE_APP_URL || 'https://app.klini.cc';
export const appHost = location.hostname === new URL(appOrigin).hostname || ['localhost', '127.0.0.1'].includes(location.hostname);

export const publicUrl = (pathname) => new URL(pathname, publicOrigin).toString();
export const appUrl = (pathname) => new URL(pathname, appOrigin).toString();