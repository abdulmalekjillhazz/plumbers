import AuditLog from "../models/AuditLog.model.js";

export const auditLog = (action, resource) => (req, res, next) => {
  const originalJson = res.json.bind(res);

  res.json = (body) => {
    AuditLog.create({
      userId: req.user?._id || null,
      orgId: req.user?.organizationId || null,
      action,
      resource,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
      meta: { method: req.method, path: req.originalUrl },
      status: body?.success === false ? "failure" : "success",
    }).catch(() => {});

    return originalJson(body);
  };

  next();
};
