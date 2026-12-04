const COOKIE_NAME = 'rp_session';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const parseCookies = (cookieHeader) => {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return cookies;
  }

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
};

const getCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: THIRTY_DAYS_MS,
  };
};

/**
 * Parses incoming cookies into req.cookies and provides helpers for HttpOnly auth cookies.
 */
export const cookieParser = (req, res, next) => {
  req.cookies = parseCookies(req.headers.cookie);

  res.setAuthCookie = (token) => {
    if (!token) return;
    res.cookie(COOKIE_NAME, token, getCookieOptions());
  };

  res.clearAuthCookie = () => {
    const opts = getCookieOptions();
    res.clearCookie(COOKIE_NAME, {
      httpOnly: opts.httpOnly,
      secure: opts.secure,
      sameSite: opts.sameSite,
      path: opts.path,
    });
  };

  next();
};

export default cookieParser;
