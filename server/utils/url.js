const DEFAULT_CLIENT_URL = 'http://localhost:3000';
const DEFAULT_API_URL = 'http://localhost:5000';

export const cleanEnv = (val) =>
  val ? String(val).replace(/^["']|["']$/g, '').trim() : '';

const isLocalHostHeader = (host = '') => {
  const clean = String(host).split(':')[0].trim().toLowerCase();
  return clean === 'localhost' || clean === '127.0.0.1';
};

export const isLocalRequest = (req = null) => {
  if (!req?.headers) return false;
  const host = req.headers['x-forwarded-host'] || req.headers.host || req.get?.('host') || '';
  return isLocalHostHeader(host);
};

export const getAllowedClientOrigins = () => {
  const raw =
    cleanEnv(process.env.CLIENT_URL) ||
    'https://reviewgrin.vercel.app,https://client-w32x.vercel.app,http://localhost:3000';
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

  const tryMatchOrigin = (candidate) => {
    if (typeof candidate !== 'string' || !candidate.trim()) return null;
    try {
      const parsed = new URL(candidate).origin.replace(/\/+$/, '');
      return allowed.includes(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  if (req?.query?.clientOrigin) {
    const matched = tryMatchOrigin(req.query.clientOrigin);
    if (matched) return matched;
  }

  if (req?.headers) {
    for (const headerVal of [req.headers.origin, req.headers.referer]) {
      const matched = tryMatchOrigin(headerVal);
      if (matched) return matched;
    }

    const xfHost = req.headers['x-forwarded-host'];
    if (typeof xfHost === 'string' && xfHost.trim()) {
      const cleanHost = xfHost.split(',')[0].trim();
      const proto = isLocalHostHeader(cleanHost) ? 'http' : 'https';
      const matched = tryMatchOrigin(`${proto}://${cleanHost}`);
      if (matched) return matched;
    }
  }

  return allowed[0] || DEFAULT_CLIENT_URL;
};

/**
 * Resolves the backend API base URL, keeping local requests on localhost even if API_URL is set.
 */
export const getApiBaseUrl = (req = null) => {
  if (req?.headers) {
    const host = req.headers['x-forwarded-host'] || req.headers.host || req.get?.('host');
    if (host && isLocalHostHeader(host)) {
      return `http://${host}`;
    }
  }

  const configuredApiUrl = cleanEnv(process.env.API_URL);
  if (configuredApiUrl) {
    return configuredApiUrl.replace(/\/+$/, '');
  }

  if (req?.headers) {
    const host = req.headers['x-forwarded-host'] || req.headers.host || req.get?.('host');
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

/**
 * Resolves an OAuth callback URI: uses the local request origin during local dev,
 * otherwise uses the configured env override or production API base URL.
 */
export const resolveOAuthRedirectUri = (req, configuredEnvUri, callbackPath) => {
  if (isLocalRequest(req)) {
    return `${getApiBaseUrl(req)}${callbackPath}`;
  }
  const configured = cleanEnv(configuredEnvUri);
  if (configured) {
    return configured;
  }
  return `${getApiBaseUrl(req)}${callbackPath}`;
};

export default {
  cleanEnv,
  isLocalRequest,
  getAllowedClientOrigins,
  getPrimaryClientUrl,
  getApiBaseUrl,
  resolveOAuthRedirectUri,
};
