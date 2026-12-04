# UnitMesh Web — Runtime & Image Contract (`v1.0.0`)

This document defines the operational runtime contract for `ghcr.io/unitmesh/unitmesh-web:1.0.0`.

> **Deployment Boundary Notice:** UnitMesh distributes source code, independently versioned OCI container images, and `unitmesh-compose` (Docker Compose for local development, evaluation, and simple self-hosting). **Kubernetes manifests, Helm charts, Kustomize overlays, ArgoCD applications, and GitOps repositories are explicitly NOT supplied by UnitMesh.** Operators deploying to Kubernetes or ArgoCD author their own orchestration manifests using this runtime contract.

## 1. Container Image Specification

| Property | Value |
|----------|-------|
| OCI Image | `ghcr.io/unitmesh/unitmesh-web:1.0.0` |
| Base Runtime | `node:22-alpine` (multi-stage standalone Next.js build) |
| Default Listening Port | `3000` (HTTP) |
| Process User | Non-root `nextjs` (UID `1001`, GID `1001`) |
| Persistent Storage | None (stateless frontend server) |
| Database Requirement | None (strictly communicates over HTTP APIs) |

## 2. Health & Readiness Endpoints

| Endpoint | Method | Expected Response | Purpose |
|----------|--------|-------------------|---------|
| `/api/health` | `GET` | `200 OK` `{"status":"UP","service":"unitmesh-web","timestamp":"..."}` | Container `HEALTHCHECK`, liveness, and readiness probes |

## 3. Environment Variables

| Variable | Phase | Required | Default | Description |
|----------|-------|----------|---------|-------------|
| `NEXT_PUBLIC_API_BASE_URL` | Build-time (`ARG`) | No | `""` (empty) | Base URL prepended to `/api/v1/**` calls. Leave empty (`""`) when deployed behind a same-origin reverse proxy/gateway (recommended). Set to e.g. `http://localhost:8080` for cross-origin local dev. |
| `PORT` | Runtime | No | `3000` | HTTP server listen port. |
| `HOSTNAME` | Runtime | No | `0.0.0.0` | Bind interface inside the container. |
| `NODE_ENV` | Runtime | No | `production` | Node runtime mode. |

No database credentials, JWT signing keys, or internal service tokens are ever passed to `unitmesh-web`.

## 4. Required Reverse Proxy / Gateway Routes

When serving `unitmesh-web` with `NEXT_PUBLIC_API_BASE_URL=""`, the reverse proxy must route:

- `/api/v1/auth/api-key/**`, `/api/v1/projects/**`, `/api/v1/admin/projects/**`, `/api/v1/admin/api-keys/**`, `/api/v1/admin/webhooks/**`, `/api/v1/admin/platform/**` → `unitmesh-platform-service:8083`
- `/api/v1/auth/**`, `/api/v1/users/**`, `/api/v1/oauth/**`, `/oauth2/**`, `/.well-known/**`, `/api/v1/admin/users/**`, `/api/v1/admin/security/**`, `/api/v1/admin/identity/**` → `unitmesh-identity-service:8081`
- `/api/v1/accounts/**`, `/api/v1/currencies/**`, `/api/v1/mint/**`, `/api/v1/burn/**`, `/api/v1/transfers/**`, `/api/v1/conversions/**`, `/api/v1/transactions/**`, `/api/v1/admin/currencies/**`, `/api/v1/admin/accounts/**`, `/api/v1/admin/minting-policies/**`, `/api/v1/admin/ledger/**`, `/api/v1/admin/stats`, `/api/v1/admin/payment/**` → `unitmesh-payment-service:8082`
- `/` (all other paths including `/api/health`) → `unitmesh-web:3000`

## 5. Compatible Service Versions

| Service | Compatible Version Range |
|---------|--------------------------|
| `unitmesh-identity-service` | `1.0.x` |
| `unitmesh-payment-service` | `1.0.x` |
| `unitmesh-platform-service` | `1.0.x` |

## 6. Startup Order

`unitmesh-web` can start independently of backend services and immediately serves `/api/health`. For full interactive functionality, `unitmesh-identity-service`, `unitmesh-payment-service`, and `unitmesh-platform-service` should pass their `/actuator/health/readiness` probes behind the reverse proxy.
