const DEFAULT_CLIENT_URL = 'http://localhost:3000';
const DEFAULT_API_URL = 'http://localhost:5000';

export const getAllowedClientOrigins = () => {
  const raw =
    process.env.CLIENT_URL || 'https://client-w32x.vercel.app,http://localhost:3000';
  return raw
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

/**
 * Resolves a single clean frontend URL (never comma-joined), preferring a matching request origin.
 */
export const getPrimaryClientUrl = (req = null) => {
  const allowed = getAllowedClientOrigins();

  if (req?.headers) {
    const rawOrigin = req.headers.origin || req.headers.referer;
    if (typeof rawOrigin === 'string') {
      try {
        const parsedOrigin = new URL(rawOrigin).origin.replace(/\/+$/, '');
        if (allowed.includes(parsedOrigin)) {
          return parsedOrigin;
        }
      } catch {
        // Ignore invalid origin/referer headers
      }
    }
  }

  return allowed[0] || DEFAULT_CLIENT_URL;
};

/**
 * Resolves the backend API base URL from API_URL, request host, or Vercel runtime env.
 */
export const getApiBaseUrl = (req = null) => {
  if (process.env.API_URL && process.env.API_URL.trim()) {
    return process.env.API_URL.trim().replace(/\/+$/, '');
  }

  if (req?.headers) {
    const host = req.headers['x-forwarded-host'] || req.get?.('host');
    if (host && !String(host).startsWith('127.0.0.1:')) {
      const protoHeader = req.headers['x-forwarded-proto'];
      const proto = protoHeader
        ? String(protoHeader).split(',')[0].trim()
        : String(host).includes('localhost')
          ? 'http'
          : 'https';
      return `${proto}://${host}`;
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return DEFAULT_API_URL;
};

export default {
  getAllowedClientOrigins,
  getPrimaryClientUrl,
  getApiBaseUrl,
};
