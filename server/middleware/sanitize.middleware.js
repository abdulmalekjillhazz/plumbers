import mongoSanitize from "express-mongo-sanitize";

const cleanString = (value) => {
  if (typeof value !== "string") return value;
  // Remove null bytes and dangerous inline script tags without corrupting normal text/URLs/passwords
  return value
    .replace(/\0/g, "")
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
};

const sanitizeObject = (obj) => {
  if (!obj || typeof obj !== "object") return obj;
  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === "string") obj[key] = cleanString(obj[key]);
    else if (typeof obj[key] === "object") sanitizeObject(obj[key]);
  }
  return obj;
};

export const sanitizeMiddleware = [
  (req, res, next) => {
    if (req.body && typeof req.body === "object") {
      req.body = mongoSanitize.sanitize(req.body);
    }
    if (req.params && typeof req.params === "object") {
      req.params = mongoSanitize.sanitize(req.params);
    }
    next();
  },
  (req, res, next) => {
    if (req.body && typeof req.body === "object") {
      sanitizeObject(req.body);
    }
    next();
  },
];
