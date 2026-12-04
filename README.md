# ReviewGrin — AI-Powered Reputation & Service Live Chat SaaS

ReviewGrin is a production-grade multi-tenant SaaS application designed to help service providers and businesses manage verified Google reviews, draft compliant AI replies, dispatch automated review invitations via email and SMS, connect customers with service providers via AI-powered live chat, and manage subscription billing.

---

## 1. Project Architecture

The repository is organized as a decoupled, multi-tenant full-stack architecture:

```
├── client/                     # Next.js 16 (React 19) Frontend Application
│   ├── src/
│   │   ├── app/                # App Router (Dashboard, Onboarding, Reviews, Requests, Team, Settings, Review Landing)
│   │   ├── components/ui/      # Reusable UI library (Button, Modal, Input, Select, Badge, Toast, EmptyState, StatCard)
│   │   ├── lib/api.js          # Centralized Axios client with HttpOnly cookie support & error mapping
│   │   └── store/              # Zustand state stores (authStore, themeStore)
│   ├── public/                 # Static assets
│   ├── .env.example            # Documented client environment variables
│   └── package.json
│
├── server/                     # Express 5 / Node.js ESM Backend API
│   ├── config/db.js            # MongoDB Mongoose connection
│   ├── controllers/            # API Controllers (Auth, Onboarding, Google, Reviews, Requests, Team, Billing, Analytics)
│   ├── middleware/             # Security middleware (RBAC, HttpOnly cookies, Tenant Scoping, Rate Limiting, Sanitize)
│   ├── models/                 # Mongoose schemas (User, Organization, Location, Review, ReviewRequest, GoogleToken, Subscription)
│   ├── routes/                 # Express REST routes
│   ├── services/               # Core business services (google.service, ai.service, stripe.service, entitlements.service, sms.service)
│   ├── tests/                  # Integration & Multi-tenant isolation tests (Jest, Supertest, MongoMemoryServer)
│   ├── utils/                  # Cryptography (AES-256-GCM), Email dispatcher, Request ID correlation
│   ├── validators/             # Express-validator input schemas
│   ├── .env.example            # Documented server environment variables
│   └── server.js               # Application entry point
│
└── README.md                   # Complete architectural & operational guide
```

---

## 2. Key Architecture & Security Decisions

1. **Strict Multi-Tenant Isolation & Zero Trust on Client IDs**:
   - `organizationId` is never accepted or trusted from client request bodies or query parameters.
   - All tenant resources are strictly scoped to `req.user.organizationId` verified server-side on every request.
   - Comprehensive automated tests prove Organization A cannot read, update, delete, or publish anything belonging to Organization B (OWASP ASVS / IDOR prevention).

2. **Session Security & HttpOnly Cookie Architecture**:
   - Authentication uses short-lived tokens and secure `HttpOnly`, `SameSite`, `Secure` cookies with Authorization Bearer header fallback.
   - Includes account lockout protection after repeated failed login attempts, password reset with cryptographic tokens, and server-side logout cookie clearance.

3. **AES-256-GCM Token Encryption at Rest**:
   - Google OAuth access and refresh tokens are encrypted at rest using AES-256-GCM with server encryption keys before database persistence.
   - Tokens are never exposed in API responses or frontend client storage.

4. **Real Google Business Profile API Integration**:
   - Uses Google's official Business Profile APIs (`mybusinessaccountmanagement`, `mybusinessbusinessinformation`, `mybusinessreviews`).
   - Generates unpredictable, signed HMAC-SHA256 OAuth state tokens verifying user identity and preventing CSRF login confusion.
   - Supports genuine account listing, multi-location selection, review pagination, and direct review response publishing (`PUT /v1/{name}/reply`).
   - The UI strictly distinguishes local drafts from confirmed Google publications, and never claims a response was published unless Google returns HTTP 200 OK.

5. **Healthcare Privacy & Compliance Guardrails (HIPAA Considerations)**:
   - System prompts and deterministic fallback generators strictly prohibit the AI from confirming patient status, inventing treatments, mentioning procedures, or disclosing personal health data.
   - Marketing language uses accurate wording: *"Designed with healthcare privacy and security considerations"*.

6. **Compliant Review Requests & Unbiased Invitations**:
   - Eliminates all review gating and rating manipulation.
   - Delivers genuine review invitations with direct Google review links.
   - Truthful SMS state: clearly indicates when SMS credentials are unconfigured without fake success states.

7. **Stripe Billing & Event-Driven Subscriptions**:
   - Complete checkout session and billing portal integration.
   - Webhook signature verification via standard HMAC-SHA256 (`t=...,v1=...`).
   - Event idempotency tracking preventing double-processing.
   - Centralized `entitlements.service.js` enforcing plan limits (locations, AI responses, review requests, team members) server-side.

---

## 3. Environment Configuration

### Backend Configuration (`server/.env`)
Copy `server/.env.example` to `server/.env`:

```bash
PORT=5000
NODE_ENV=development
API_URL=http://localhost:5000
CLIENT_URL=http://localhost:3000

# Database
MONGODB_URI=mongodb://localhost:27017/reviewgrin

# Security & Cryptography
JWT_SECRET=your_jwt_secret_minimum_32_characters
ENCRYPTION_KEY=your_32_byte_aes_token_encryption_key

# Google Business Profile OAuth 2.0
GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/google/callback
GOOGLE_LOGIN_REDIRECT_URI=http://localhost:5000/api/auth/google/callback

# Google Gemini AI
GEMINI_API_KEY=your-gemini-api-key

# Transactional Email (Resend or SMTP)
RESEND_API_KEY=re_your_resend_api_key
EMAIL_FROM=reviews@yourdomain.com

# SMS Provider (Twilio)
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+15551234567

# Stripe Billing & Webhooks
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_stripe_webhook_signing_secret
STRIPE_GROWTH_MONTHLY_PRICE_ID=price_growth_monthly_xxx
STRIPE_GROWTH_ANNUAL_PRICE_ID=price_growth_annual_xxx
STRIPE_AGENCY_MONTHLY_PRICE_ID=price_agency_monthly_xxx
STRIPE_AGENCY_ANNUAL_PRICE_ID=price_agency_annual_xxx
```

### Frontend Configuration (`client/.env.local`)
Copy `client/.env.example` to `client/.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

---

## 4. Google Cloud Setup & Verification

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select your Google Cloud Project.
3. Enable the following APIs:
   - **My Business Account Management API** (`mybusinessaccountmanagement.googleapis.com`)
   - **My Business Business Information API** (`mybusinessbusinessinformation.googleapis.com`)
   - **Google My Business API** / **My Business Reviews API** (`mybusinessreviews.googleapis.com`)
   - **Google People API / OAuth2 API** (for Google Login)
4. Configure the **OAuth Consent Screen**:
   - Application Name: *ReviewGrin*
   - Authorized Domains: *yourdomain.com*
   - Scopes: `https://www.googleapis.com/auth/business.manage`, `openid`, `email`, `profile`
5. Create **OAuth 2.0 Client ID (Web Application)**:
   - Authorized JavaScript origins: `http://localhost:3000`, `https://yourdomain.com`
   - Authorized redirect URIs:
     - `http://localhost:5000/api/google/callback` (for Business Profile linking)
     - `http://localhost:5000/api/auth/google/callback` (for Google Login)
6. Optional: Configure **Google Cloud Pub/Sub** for instant notifications:
   - Create a Pub/Sub topic and subscription pointing to `POST https://api.yourdomain.com/api/google/notifications`.

---

## 5. Stripe Setup

1. Open the [Stripe Dashboard](https://dashboard.stripe.com/).
2. Under **Products**, create recurring products:
   - *Growth Plan* ($149/mo)
   - *Agency Plan* ($299/mo)
3. Set the resulting Price IDs in `STRIPE_GROWTH_MONTHLY_PRICE_ID` and `STRIPE_AGENCY_MONTHLY_PRICE_ID`.
4. Create a Webhook endpoint pointing to `https://api.yourdomain.com/api/billing/webhook` with events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
5. Copy the Signing Secret to `STRIPE_WEBHOOK_SECRET`.

---

## 6. Local Development & Testing

### Running the Backend
```bash
cd server
npm install
npm run dev      # Runs with nodemon on port 5000
npm start        # Runs standard production server
npm test         # Executes Jest test suite
```

### Running the Frontend
```bash
cd client
npm install
npm run dev      # Runs Next.js development server on port 3000
npm run build    # Compiles Next.js production build
npm start        # Runs Next.js production server
```

### Health & Observability Endpoints
- `GET /api/health`: Basic process liveness probe.
- `GET /api/health/ready`: Deep readiness probe checking MongoDB connection status and external provider configurations (Google OAuth, Gemini, Email, SMS, Stripe).

---

## 7. Plan Entitlements Summary

| Feature | Starter ($79/mo) | Growth ($149/mo) | Agency ($299/mo) |
|---|---|---|---|
| Active Practice Locations | 1 Location | Up to 5 Locations | Up to 50 Locations |
| AI Response Drafts | 50 / month | 250 / month | 1,000 / month |
| Patient Review Invitations | 100 / month | 500 / month | 5,000 / month |
| Team Members | Up to 3 | Up to 10 | Up to 50 |
| Automated Sync | Manual | Periodic Automated | Priority Automated |
| Role-Based Access Control | Owner & Staff | Owner, Admin, Staff | Custom Permissions |
