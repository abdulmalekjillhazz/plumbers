import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization" },
    action: { type: String, required: true },
    resource: { type: String },
    ip: { type: String },
    userAgent: { type: String },
    meta: { type: Object },
    status: { type: String, enum: ["success", "failure"], default: "success" },
  },
  { timestamps: true }
);

export default mongoose.model("AuditLog", auditLogSchema);
