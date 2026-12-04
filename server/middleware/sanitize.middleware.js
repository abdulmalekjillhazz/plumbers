import mongoSanitize from "express-mongo-sanitize";

const escapeXSS = (value) => {
  if (typeof value !== "string") return value;
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
};

const sanitizeObject = (obj) => {
  if (!obj || typeof obj !== "object") return obj;
  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === "string") obj[key] = escapeXSS(obj[key]);
    else if (typeof obj[key] === "object") sanitizeObject(obj[key]);
  }
  return obj;
};

export const sanitizeMiddleware = [
  (req, res, next) => {
    if (req.body) req.body = mongoSanitize.sanitize(req.body);
    if (req.params) req.params = mongoSanitize.sanitize(req.params);
    next();
  },
  (req, res, next) => {
    if (req.body) sanitizeObject(req.body);
    next();
  },
];
