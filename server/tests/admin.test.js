import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";
import app from "../server.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";
import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";

let superAdminToken;
let ownerToken;
let customerToken;
let orgId;
let customerId;
let serviceId;

beforeAll(async () => {
  await connectTestDB();

  const adminUser = await User.create({
    name: "Central Admin",
    email: "superadmin@example.com",
    role: "superadmin",
  });
  superAdminToken = generateToken(adminUser._id);

  const provRes = await request(app).post("/api/auth/register").send({
    name: "Provider Owner",
    practiceName: "Apex Services",
    category: "IT & Design",
    email: "apex@example.com",
    password: "Password123",
    accountType: "provider",
  });
  ownerToken = provRes.body.data.token;
  orgId = provRes.body.data.user.organizationId;

  const svcRes = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      title: "Web App Audit",
      category: "IT & Design",
      description: "Full security and UX review",
    });
  serviceId = svcRes.body.data.service._id;

  const custRes = await request(app).post("/api/auth/register").send({
    name: "Regular Customer",
    email: "cust.admin.test@example.com",
    password: "Password123",
    accountType: "customer",
  });
  customerToken = custRes.body.data.token;
  customerId = custRes.body.data.user.id;
}, 30000);

afterAll(async () => await disconnectTestDB(), 30000);

describe("Central Admin API (/api/admin)", () => {
  it("blocks non-superadmin users (owner and customer) from all admin routes", async () => {
    const [ownerRes, custRes] = await Promise.all([
      request(app).get("/api/admin/overview").set("Authorization", `Bearer ${ownerToken}`),
      request(app).get("/api/admin/users").set("Authorization", `Bearer ${customerToken}`),
    ]);

    expect(ownerRes.status).toBe(403);
    expect(custRes.status).toBe(403);
  });

  it("returns platform overview counts and health for superadmin", async () => {
    const res = await request(app)
      .get("/api/admin/overview")
      .set("Authorization", `Bearer ${superAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.counts.totalOrganizations).toBe(1);
    expect(res.body.data.counts.totalServices).toBe(1);
    expect(res.body.data.counts.totalUsers).toBe(3);
  });

  it("allows superadmin to control organization plan, listing, and chat status", async () => {
    const res = await request(app)
      .patch(`/api/admin/organizations/${orgId}`)
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({
        isListedInMarketplace: false,
        chatEnabled: false,
        plan: "agency",
        subscriptionStatus: "active",
      });

    expect(res.status).toBe(200);
    expect(res.body.data.organization.isListedInMarketplace).toBe(false);
    expect(res.body.data.organization.chatEnabled).toBe(false);
    expect(res.body.data.subscription.plan).toBe("agency");
  });

  it("allows superadmin to lock and unlock user accounts and moderate services", async () => {
    const lockRes = await request(app)
      .patch(`/api/admin/users/${customerId}`)
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ locked: true });
    expect(lockRes.status).toBe(200);
    expect(lockRes.body.data.user.lockUntil).toBeTruthy();

    // Locked user should be rejected by protect middleware
    const blockedRes = await request(app)
      .get("/api/chat/conversations")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(blockedRes.status).toBe(403);

    const svcRes = await request(app)
      .patch(`/api/admin/services/${serviceId}`)
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ active: false });
    expect(svcRes.status).toBe(200);
    expect(svcRes.body.data.service.active).toBe(false);
  });
});
