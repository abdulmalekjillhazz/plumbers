import request from "supertest";
import { describe, it, expect, beforeAll, afterAll, jest } from "@jest/globals";
import { google } from "googleapis";
import app from "../server.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";
import User from "../models/User.js";
import Organization from "../models/Organization.js";
import Invitation from "../models/Invitation.js";
import { hashPassword } from "../services/auth.service.js";
import generateToken from "../utils/generateToken.js";

let owner;
let organization;

beforeAll(async () => {
  await connectTestDB();
  owner = await User.create({
    name: "Practice Owner",
    email: "owner@example.com",
    passwordHash: await hashPassword("Test1234"),
    role: "owner",
  });
  organization = await Organization.create({ name: "Test Practice", ownerId: owner._id });
  owner.organizationId = organization._id;
  await owner.save();
}, 30000);
afterAll(async () => await disconnectTestDB(), 30000);

describe("Auth API", () => {
  it("registers a new owner with an isolated practice regardless of client-supplied role", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Test User",
      practiceName: "Test User Dental",
      email: "test@example.com",
      password: "Test1234",
      role: "admin",
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe("owner");
    const user = await User.findOne({ email: "test@example.com" });
    const registeredOrganization = await Organization.findById(user.organizationId);
    expect(registeredOrganization.name).toBe("Test User Dental");
    expect(registeredOrganization.ownerId.equals(user._id)).toBe(true);
    expect(res.body.data.token).toBeDefined();

    const businessResponse = await request(app)
      .get("/api/business")
      .set("Authorization", `Bearer ${res.body.data.token}`);
    expect(businessResponse.status).toBe(200);
    expect(businessResponse.body.data.organization._id).toBe(user.organizationId.toString());
  });

  it("rejects duplicate registration emails", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Duplicate",
      email: "owner@example.com",
      password: "Test1234",
    });
    expect(response.status).toBe(409);
  });

  it("should fail with weak password", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Test",
      email: "weak@example.com",
      password: "123",
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("should login successfully", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "owner@example.com",
      password: "Test1234",
    });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  it("should fail with wrong password", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "owner@example.com",
      password: "WrongPass1",
    });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it("should block NoSQL injection", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: { $gt: "" },
      password: "anything",
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("does not expose direct Google profile login", async () => {
    const response = await request(app).post("/api/auth/google").send({
      email: "attacker@example.com",
      googleId: "unverified-id",
    });
    expect(response.status).toBe(404);
  });

  it("requires Google account creation to start from sign-up, not login", async () => {
    const profile = {
      id: "unregistered-google-id",
      email: "new.google.owner@example.com",
      verified_email: true,
      name: "New Google Owner",
    };
    jest.spyOn(google.auth.OAuth2.prototype, "getToken").mockResolvedValue({
      tokens: { access_token: "test-access-token" },
    });
    jest.spyOn(google, "oauth2").mockReturnValue({
      userinfo: { get: jest.fn().mockResolvedValue({ data: profile }) },
    });

    const loginUrl = await request(app).get("/api/auth/google/url?intent=login");
    const loginState = new URL(loginUrl.body.data.url).searchParams.get("state");
    const loginCallback = await request(app)
      .get("/api/auth/google/callback")
      .query({ code: "test-code", state: loginState });

    expect(loginCallback.status).toBe(302);
    expect(loginCallback.headers.location).toContain("/login?error=invite_required");
    expect(await User.findOne({ email: profile.email })).toBeNull();

    const signupUrl = await request(app).get("/api/auth/google/url?intent=signup");
    const signupState = new URL(signupUrl.body.data.url).searchParams.get("state");
    const signupCallback = await request(app)
      .get("/api/auth/google/callback")
      .query({ code: "test-code", state: signupState });

    expect(signupCallback.status).toBe(302);
    expect(signupCallback.headers.location).toContain("/auth/callback?token=");
    const newOwner = await User.findOne({ email: profile.email });
    expect(newOwner.role).toBe("owner");
    expect(await Organization.findById(newOwner.organizationId)).not.toBeNull();
    jest.restoreAllMocks();
  });

  it("allows only the practice owner to create a non-owner invitation", async () => {
    const token = generateToken(owner._id);
    const response = await request(app)
      .post("/api/team/invitations")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "new.member@example.com", role: "staff" });

    expect(response.status).toBe(201);
    expect(response.body.data.invitation.role).toBe("staff");
    expect(await Invitation.countDocuments({ organizationId: organization._id, status: "pending" })).toBe(1);
  });

  it("does not allow invitations to grant owner role", async () => {
    const token = generateToken(owner._id);
    const response = await request(app)
      .post("/api/team/invitations")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "future.owner@example.com", role: "owner" });

    expect(response.status).toBe(400);
  });

  it("denies team management to staff", async () => {
    const staff = await User.create({
      name: "Staff User",
      email: "staff@example.com",
      role: "staff",
      organizationId: organization._id,
    });
    const response = await request(app)
      .get("/api/team")
      .set("Authorization", `Bearer ${generateToken(staff._id)}`);

    expect(response.status).toBe(403);
  });

  it("denies practice administration endpoints to staff", async () => {
    const staff = await User.findOne({ email: "staff@example.com" });
    const token = generateToken(staff._id);

    const [businessResponse, demoResponse] = await Promise.all([
      request(app).patch("/api/business").set("Authorization", `Bearer ${token}`).send({ name: "Changed" }),
      request(app).post("/api/demo/activate").set("Authorization", `Bearer ${token}`),
    ]);

    expect(businessResponse.status).toBe(403);
    expect(demoResponse.status).toBe(403);
  });

  it("denies API access to accounts without an assigned practice", async () => {
    const unassigned = await User.create({
      name: "Unassigned User",
      email: "unassigned@example.com",
      role: "staff",
    });
    const response = await request(app)
      .get("/api/business")
      .set("Authorization", `Bearer ${generateToken(unassigned._id)}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/access has not been assigned/i);
  });
});
