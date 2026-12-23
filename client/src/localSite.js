// True on the author's own computer or home network, where the local server also has the tutor's dashboards.
// The hosted copy has no Progress and Notes, so its menu leaves them out.
const host = typeof window === 'undefined' ? '' : window.location.hostname;

export const isLocalSite = /^(localhost|127\.0\.0\.1|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
