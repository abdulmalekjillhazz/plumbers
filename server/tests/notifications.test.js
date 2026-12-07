import http from "http";
import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";
import app from "../server.js";
import { initSocketServer } from "../socket.js";
import { getSocketIO } from "../utils/socketRegistry.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

let providerToken;
let providerOrgId;
let otherProviderToken;
let customerToken;
let otherCustomerToken;
let conversationId;

beforeAll(async () => {
  await connectTestDB();

  const prov1 = await request(app).post("/api/auth/register").send({
    name: "Clinic Owner",
    practiceName: "Smile Studio",
    category: "Dental",
    email: "notif-prov1@example.com",
    password: "Password123",
    accountType: "provider",
  });
  providerToken = prov1.body.data.token;
  providerOrgId = prov1.body.data.user.organizationId;

  const prov2 = await request(app).post("/api/auth/register").send({
    name: "Other Clinic",
    practiceName: "Rival Studio",
    email: "notif-prov2@example.com",
    password: "Password123",
    accountType: "provider",
  });
  otherProviderToken = prov2.body.data.token;

  const cust1 = await request(app).post("/api/auth/register").send({
    name: "Patient One",
    email: "notif-cust1@example.com",
    password: "Password123",
    accountType: "customer",
  });
  customerToken = cust1.body.data.token;

  const cust2 = await request(app).post("/api/auth/register").send({
    name: "Patient Two",
    email: "notif-cust2@example.com",
    password: "Password123",
    accountType: "customer",
  });
  otherCustomerToken = cust2.body.data.token;

  const convRes = await request(app)
    .post("/api/chat/conversations")
    .set("Authorization", `Bearer ${customerToken}`)
    .send({ organizationId: providerOrgId });
  conversationId = convRes.body.data.conversation._id;
}, 30000);

afterAll(async () => await disconnectTestDB(), 30000);

describe("Notifications & WebRTC Signaling Config API", () => {
  it("creates notifications on live chat events and isolates them per tenant/user", async () => {
    await request(app)
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ content: "Can we start a video consultation?" });

    await request(app)
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .set("Authorization", `Bearer ${providerToken}`)
      .send({ content: "Yes, click Video Call anytime!" });

    const [provNotifs, custNotifs, otherProvNotifs, otherCustNotifs] = await Promise.all([
      request(app).get("/api/notifications").set("Authorization", `Bearer ${providerToken}`),
      request(app).get("/api/notifications").set("Authorization", `Bearer ${customerToken}`),
      request(app).get("/api/notifications").set("Authorization", `Bearer ${otherProviderToken}`),
      request(app).get("/api/notifications").set("Authorization", `Bearer ${otherCustomerToken}`),
    ]);

    expect(provNotifs.status).toBe(200);
    expect(provNotifs.body.data.unreadCount).toBe(2);
    expect(provNotifs.body.data.notifications.length).toBe(2);

    expect(custNotifs.status).toBe(200);
    expect(custNotifs.body.data.unreadCount).toBe(1);
    expect(custNotifs.body.data.notifications[0].type).toBe("new_message");

    expect(otherProvNotifs.body.data.unreadCount).toBe(0);
    expect(otherCustNotifs.body.data.unreadCount).toBe(0);

    // Cross-tenant mark-read attempt must return 404
    const targetId = provNotifs.body.data.notifications[0]._id;
    const hijackRes = await request(app)
      .patch(`/api/notifications/${targetId}/read`)
      .set("Authorization", `Bearer ${otherProviderToken}`);
    expect(hijackRes.status).toBe(404);

    // Owner marks one read, then marks all read
    const readOneRes = await request(app)
      .patch(`/api/notifications/${targetId}/read`)
      .set("Authorization", `Bearer ${providerToken}`);
    expect(readOneRes.status).toBe(200);
    expect(readOneRes.body.data.notification.read).toBe(true);

    const readAllRes = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${providerToken}`);
    expect(readAllRes.status).toBe(200);

    const afterRead = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${providerToken}`);
    expect(afterRead.body.data.unreadCount).toBe(0);
  }, 15000);

  it("returns STUN/ICE servers only to authenticated users", async () => {
    const unauth = await request(app).get("/api/chat/ice-servers");
    expect(unauth.status).toBe(401);

    const authed = await request(app)
      .get("/api/chat/ice-servers")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(authed.status).toBe(200);
    expect(Array.isArray(authed.body.data.iceServers)).toBe(true);
    expect(authed.body.data.iceServers.length).toBeGreaterThan(0);
  });

  it("registers Socket.io instance in socketRegistry on initialization", async () => {
    const server = http.createServer(app);
    const io = initSocketServer(server);
    expect(getSocketIO()).toBe(io);
    await new Promise((resolve) => io.close(resolve));
  });
});
