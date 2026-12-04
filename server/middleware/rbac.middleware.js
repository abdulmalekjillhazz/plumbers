/**
 * Role-Based Access Control middleware for Practice Owner, Admin, and Staff.
 */

export const requireOwnerOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'owner') {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: 'Practice owner access is required for this action.',
    });
  }
  return next();
};

export const requireAdminOrOwner = (req, res, next) => {
  if (!req.user || !['owner', 'admin'].includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: 'Practice owner or administrator access is required for this action.',
    });
  }
  return next();
};

export const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      message: 'You do not have permission to perform this action.',
    });
  }
  return next();
};

export const requireOrganization = (req, res, next) => {
  if (!req.user || ['customer', 'superadmin'].includes(req.user.role) || !req.user.organizationId) {
    return res.status(403).json({
      success: false,
      code: 'ORGANIZATION_REQUIRED',
      message: 'A service provider workspace is required for this action.',
    });
  }
  return next();
};

export const requireSuperAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'superadmin') {
    return res.status(403).json({
      success: false,
      code: 'SUPERADMIN_REQUIRED',
      message: 'Central administrator access is required.',
    });
  }
  return next();
};

export default {
  requireOwnerOnly,
  requireAdminOrOwner,
  requireRole,
  requireOrganization,
  requireSuperAdmin,
};
