import Organization from "../models/Organization.js";

export const requireOwner = async (req, res, next) => {
  try {
    if (req.user.role !== "owner" || !req.user.organizationId) {
      return res.status(403).json({ success: false, message: "Practice owner access required" });
    }

    const organization = await Organization.findOne({
      _id: req.user.organizationId,
      ownerId: req.user._id,
    });

    if (!organization) {
      return res.status(403).json({ success: false, message: "Practice owner access required" });
    }

    req.organization = organization;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const requireOwnerRole = (req, res, next) => {
  if (req.user.role !== "owner") {
    return res.status(403).json({ success: false, message: "Practice owner access required" });
  }
  return next();
};
