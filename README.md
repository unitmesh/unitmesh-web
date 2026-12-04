# unitmesh-web

Production Next.js 15 web application for **UnitMesh — Global Virtual Banking & Open Payment Infrastructure**.

- **Portal Docs**: [https://unitmesh.github.io/web/](https://unitmesh.github.io/web/)
- **Interactive API Reference**: [https://unitmesh.github.io/api/](https://unitmesh.github.io/api/)
- **Runtime & Image Contract**: [docs/RUNTIME-CONTRACT.md](./docs/RUNTIME-CONTRACT.md)

> **Virtual Units Disclaimer:** UnitMesh uses **HTS (Hỗ Trợ Số)** as its official non-redeemable virtual base accounting unit alongside virtual system currencies (**UMC**, **UMX**, **UMP**, **UMT**) and user-defined custom currencies. UnitMesh does not support real-world fiat currencies; all balances have **zero real-world monetary value**, cannot be redeemed for real money, and do not represent claims against real assets.

## Architecture & Presentation Boundary

`unitmesh-web` is strictly a presentation client. It contains **no direct database access** and **no authoritative business logic**. All state reads and balance-changing mutations flow through the typed API client (`src/lib/api.ts`) to the UnitMesh backend services:

- **Identity Service (`unitmesh-identity-service`)** — Registration, email verification, password reset, login/refresh rotation, profile/sessions, OAuth2 PKCE consent, user & role administration.
- **Payment Service (`unitmesh-payment-service`)** — Personal/application accounts, system (`HTS`, `UMC`, `UMX`, `UMP`, `UMT`) & custom currencies, versioned FX rates, minting, burning, same-currency transfers, 4-entry FX conversions, transaction history, minting policies, ledger reversals/adjustments, and projection drift checks.
- **Platform Service (`unitmesh-platform-service`)** — Developer projects, scoped API keys (one-time secret display), OAuth2 client registration, project application accounts, webhook subscriptions/deliveries/retries, and API request logs.

### Client Guarantees
- **Fixed-Point String Formatting**: Monetary values are formatted and aggregated with pure string / `BigInt` helpers (`src/lib/format.ts`) and never parsed as floating-point numbers.
- **Correlation & Idempotency**: Every request attaches `X-Request-Id` (UUID). All balance-changing mutations (`mint`, `transfers`, `conversions`, `burn`, `reverse`, `adjustments`) attach `Idempotency-Key` (UUID).
- **Automatic 401 Token Refresh Rotation**: Single-flight refresh mutex rotates refresh tokens seamlessly on expired 15-minute access tokens.

## OpenAPI TypeScript Codegen

Authoritative OpenAPI 3.0.1 specifications for Identity, Payment, and Platform services live in `openapi/`. Regenerate strongly-typed TypeScript definitions at any time with:

```bash
npm run codegen
```

This generates `src/lib/generated/identity.ts`, `src/lib/generated/payment.ts`, and `src/lib/generated/platform.ts` (re-exported via `src/lib/generated/index.ts`).

## Local Development

```bash
cp .env.example .env.local
# If running outside unitmesh-compose reverse proxy, point to your API gateway:
# NEXT_PUBLIC_API_BASE_URL=http://localhost:8080

npm install
npm run codegen
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Production Build & Container

```bash
npm run codegen
npm run typecheck
npm run build

# Build OCI image
docker build -t ghcr.io/unitmesh/unitmesh-web:1.0.0 .
docker run --rm -p 3000:3000 ghcr.io/unitmesh/unitmesh-web:1.0.0
```

Health check endpoint: `GET /api/health` → `{"status":"UP","service":"unitmesh-web"}`.

See [docs/RUNTIME-CONTRACT.md](./docs/RUNTIME-CONTRACT.md) for container environment variables, ports, reverse-proxy routes, and service compatibility.
