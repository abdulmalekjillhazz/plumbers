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

  it("supports HTTP WebRTC call signaling on serverless deployments with strict tenant isolation", async () => {
    const callId = `test-call-${Date.now()}`;

    // Customer initiates video call
    const initRes = await request(app)
      .post("/api/chat/calls/initiate")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ conversationId, callId, callType: "video" });
    expect(initRes.status).toBe(201);
    expect(initRes.body.data.status).toBe("ringing");

    // Provider polls and sees incoming ring; unrelated provider sees nothing
    const [provPoll, otherProvPoll] = await Promise.all([
      request(app).get("/api/chat/calls/poll").set("Authorization", `Bearer ${providerToken}`),
      request(app).get("/api/chat/calls/poll").set("Authorization", `Bearer ${otherProviderToken}`),
    ]);
    expect(provPoll.status).toBe(200);
    expect(provPoll.body.data.incomingCall?.callId).toBe(callId);
    expect(otherProvPoll.body.data.incomingCall).toBeNull();

    // Unrelated provider cannot read or signal the call session
    const [hijackPoll, hijackSignal] = await Promise.all([
      request(app)
        .get(`/api/chat/calls/poll?callId=${callId}`)
        .set("Authorization", `Bearer ${otherProviderToken}`),
      request(app)
        .post(`/api/chat/calls/${callId}/signal`)
        .set("Authorization", `Bearer ${otherProviderToken}`)
        .send({ action: "accept" }),
    ]);
    expect(hijackPoll.status).toBe(403);
    expect(hijackSignal.status).toBe(403);

    // Provider accepts -> Customer sends offer + ICE -> Provider sends answer + ICE
    await request(app)
      .post(`/api/chat/calls/${callId}/signal`)
      .set("Authorization", `Bearer ${providerToken}`)
      .send({ action: "accept" });

    await request(app)
      .post(`/api/chat/calls/${callId}/signal`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ action: "offer", sdp: { type: "offer", sdp: "v=0-offer" } });

    await request(app)
      .post(`/api/chat/calls/${callId}/signal`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ action: "ice-candidate", candidate: { candidate: "cand-1" } });

    const provSession = await request(app)
      .get(`/api/chat/calls/poll?callId=${callId}`)
      .set("Authorization", `Bearer ${providerToken}`);
    expect(provSession.body.data.session.offer.sdp).toBe("v=0-offer");
    expect(provSession.body.data.session.peerCandidates.length).toBe(1);

    await request(app)
      .post(`/api/chat/calls/${callId}/signal`)
      .set("Authorization", `Bearer ${providerToken}`)
      .send({ action: "answer", sdp: { type: "answer", sdp: "v=0-answer" } });

    const custSession = await request(app)
      .get(`/api/chat/calls/poll?callId=${callId}`)
      .set("Authorization", `Bearer ${customerToken}`);
    expect(custSession.body.data.session.status).toBe("connected");
    expect(custSession.body.data.session.answer.sdp).toBe("v=0-answer");

    // Missed call signal creates a notification for recipient
    await request(app)
      .post(`/api/chat/calls/${callId}/signal`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ action: "missed" });

    const provNotifsAfterMiss = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${providerToken}`);
    expect(
      provNotifsAfterMiss.body.data.notifications.some((n) => n.type === "missed_call")
    ).toBe(true);
  }, 15000);
});
