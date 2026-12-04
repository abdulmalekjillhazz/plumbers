import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";
import app from "../server.js";
import { connectTestDB, disconnectTestDB } from "./setup.js";

let providerToken;
let providerOrgId;
let otherProviderToken;
let customerToken;
let otherCustomerToken;
let serviceId;
let conversationId;

beforeAll(async () => {
  await connectTestDB();

  // Register primary service provider
  const provRes = await request(app).post("/api/auth/register").send({
    name: "FixIt Lead",
    practiceName: "Dhaka AC & Appliance Care",
    category: "Home Repair",
    email: "provider1@example.com",
    password: "Password123",
    accountType: "provider",
  });
  providerToken = provRes.body.data.token;
  providerOrgId = provRes.body.data.user.organizationId;

  // Register unrelated provider for isolation test
  const prov2Res = await request(app).post("/api/auth/register").send({
    name: "Other Lead",
    practiceName: "Other Studio",
    email: "provider2@example.com",
    password: "Password123",
    accountType: "provider",
  });
  otherProviderToken = prov2Res.body.data.token;

  // Register customer 1
  const cust1Res = await request(app).post("/api/auth/register").send({
    name: "Rahim Customer",
    email: "customer1@example.com",
    password: "Password123",
    accountType: "customer",
  });
  customerToken = cust1Res.body.data.token;

  // Register customer 2
  const cust2Res = await request(app).post("/api/auth/register").send({
    name: "Karim Customer",
    email: "customer2@example.com",
    password: "Password123",
    accountType: "customer",
  });
  otherCustomerToken = cust2Res.body.data.token;
}, 30000);

afterAll(async () => await disconnectTestDB(), 30000);

describe("Marketplace Services, AI Discovery & Live Chat API", () => {
  it("prevents customer accounts from accessing provider-only business endpoints", async () => {
    const res = await request(app)
      .get("/api/business")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(res.status).toBe(403);
  });

  it("allows provider to publish a service and exposes it in marketplace", async () => {
    const createRes = await request(app)
      .post("/api/services")
      .set("Authorization", `Bearer ${providerToken}`)
      .send({
        title: "Emergency AC Servicing & Cooling Repair",
        category: "Home Repair",
        description: "Fast onsite AC gas refill and compressor diagnostics.",
        tags: "ac, cooling, repair, air conditioner",
        serviceMode: "onsite",
        city: "Dhaka",
        priceMin: 1200,
        priceMax: 2500,
        currency: "BDT",
      });

    expect(createRes.status).toBe(201);
    serviceId = createRes.body.data.service._id;

    const mktRes = await request(app).get("/api/services/marketplace?search=AC");
    expect(mktRes.status).toBe(200);
    expect(mktRes.body.data.services.length).toBe(1);
    expect(mktRes.body.data.services[0].title).toContain("AC Servicing");
  });

  it("allows customer to start AI discovery chat and receive matched service providers", async () => {
    const sessionRes = await request(app)
      .post("/api/chat/conversations")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ title: "Need AC Repair" });

    expect(sessionRes.status).toBe(201);
    expect(sessionRes.body.data.conversation.mode).toBe("ai_discovery");
    conversationId = sessionRes.body.data.conversation._id;

    const aiRes = await request(app)
      .post(`/api/chat/conversations/${conversationId}/ai-message`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ content: "Amar Dhaka te emergency AC cooling repair lagbe" });

    expect(aiRes.status).toBe(201);
    expect(aiRes.body.data.aiMessage.senderType).toBe("ai");
    expect(aiRes.body.data.aiMessage.suggestedProviders.length).toBeGreaterThan(0);
    expect(aiRes.body.data.aiMessage.suggestedProviders[0].organizationId).toBe(providerOrgId);
  });

  it("connects customer to matched provider and supports live bidirectional chat", async () => {
    const connectRes = await request(app)
      .post(`/api/chat/conversations/${conversationId}/connect`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ organizationId: providerOrgId, serviceId });

    expect(connectRes.status).toBe(200);
    expect(connectRes.body.data.conversation.mode).toBe("provider_live");
    expect(connectRes.body.data.conversation.aiContextSummary).toBeDefined();

    // Customer sends live message
    const custMsgRes = await request(app)
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ content: "Hello, can someone visit today at 5 PM?" });
    expect(custMsgRes.status).toBe(201);
    expect(custMsgRes.body.data.message.senderType).toBe("customer");

    // Provider replies live with punctuation/slashes (must not be HTML-entity corrupted)
    const provMsgRes = await request(app)
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .set("Authorization", `Bearer ${providerToken}`)
      .send({ content: "Yes! We can't wait & will arrive at 5 PM / Dhaka." });
    expect(provMsgRes.status).toBe(201);
    expect(provMsgRes.body.data.message.senderType).toBe("provider");
    expect(provMsgRes.body.data.message.content).toBe(
      "Yes! We can't wait & will arrive at 5 PM / Dhaka."
    );
  });

  it("handles bodyless POST requests safely under Express 5 (e.g. /google/sync and /provider-ai-draft)", async () => {
    const [syncRes, draftRes] = await Promise.all([
      request(app).post("/api/google/sync").set("Authorization", `Bearer ${providerToken}`),
      request(app)
        .post(`/api/chat/conversations/${conversationId}/provider-ai-draft`)
        .set("Authorization", `Bearer ${providerToken}`),
    ]);

    // No 500 TypeError on undefined req.body
    expect(syncRes.status).toBe(400);
    expect(draftRes.status).toBe(200);
    expect(draftRes.body.data.draft).toBeDefined();
  });

  it("enforces strict isolation so unrelated customers and providers cannot read or message", async () => {
    const [otherCustRead, otherProvRead, otherProvSend] = await Promise.all([
      request(app)
        .get(`/api/chat/conversations/${conversationId}/messages`)
        .set("Authorization", `Bearer ${otherCustomerToken}`),
      request(app)
        .get(`/api/chat/conversations/${conversationId}/messages`)
        .set("Authorization", `Bearer ${otherProviderToken}`),
      request(app)
        .post(`/api/chat/conversations/${conversationId}/messages`)
        .set("Authorization", `Bearer ${otherProviderToken}`)
        .send({ content: "Hijack attempt" }),
    ]);

    expect(otherCustRead.status).toBe(403);
    expect(otherProvRead.status).toBe(403);
    expect(otherProvSend.status).toBe(403);
  });

  it("tracks usage accounting events for both customer and provider", async () => {
    const [custUsage, provUsage] = await Promise.all([
      request(app).get("/api/usage/summary").set("Authorization", `Bearer ${customerToken}`),
      request(app).get("/api/usage/summary").set("Authorization", `Bearer ${providerToken}`),
    ]);

    expect(custUsage.status).toBe(200);
    expect(custUsage.body.data.breakdown.ai_service_match.events).toBe(1);

    expect(provUsage.status).toBe(200);
    expect(provUsage.body.data.breakdown.provider_connect.events).toBe(1);
    expect(provUsage.body.data.breakdown.chat_message.events).toBe(2);
  });
});
