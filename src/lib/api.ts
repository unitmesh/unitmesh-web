import {
  clearStoredTokens,
  emitAuthExpired,
  generateUuid,
  getStoredTokens,
  setStoredTokens,
} from "./auth-storage";
import type {
  Account,
  AdminSystemStats,
  ApiEnvelope,
  ApiRequestLog,
  AuditLogRecord,
  AuthTokenResponse,
  BurnResponse,
  ConversionQuoteResponse,
  ConversionResponse,
  Currency,
  CurrencyRate,
  DeveloperProject,
  LedgerEntry,
  MintLimitsResponse,
  MintResponse,
  MintingPolicy,
  OAuthClientRecord,
  OAuthConsentRequest,
  OAuthConsentResponse,
  PaginatedResult,
  ProjectApiKey,
  ProjectionRebuildReport,
  PublicUserLookup,
  RoleName,
  TransactionRecord,
  TransferResponse,
  UserProfile,
  UserSession,
  WebhookConfig,
  WebhookDelivery,
} from "./types";

// ============================================================================
// Configuration & Error Class
// ============================================================================

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/+$/, "");

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: Record<string, unknown> | null;
  public readonly requestId?: string;

  constructor(
    code: string,
    message: string,
    status: number,
    details?: Record<string, unknown> | null,
    requestId?: string
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.details = details;
    this.requestId = requestId;
  }
}

// ============================================================================
// Core Fetch with X-Request-Id, Idempotency-Key & Single-Flight 401 Refresh
// ============================================================================

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  idempotent?: boolean;
  idempotencyKey?: string;
  skipAuth?: boolean;
  skipRefresh?: boolean;
}

const IDEMPOTENT_PATH_PATTERNS = [
  /^\/api\/v1\/mint$/,
  /^\/api\/v1\/transfers$/,
  /^\/api\/v1\/conversions$/,
  /^\/api\/v1\/burn$/,
  /^\/api\/v1\/admin\/ledger\/transactions\/[^/]+\/reverse$/,
  /^\/api\/v1\/admin\/ledger\/adjustments$/,
];

function requiresIdempotencyKey(method: string, path: string): boolean {
  if (method !== "POST") return false;
  return IDEMPOTENT_PATH_PATTERNS.some((pattern) => pattern.test(path));
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  let url = `${API_BASE_URL}${normalizedPath}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") {
        params.set(k, String(v));
      }
    }
    const qs = params.toString();
    if (qs) {
      url += `?${qs}`;
    }
  }
  return url;
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    const { refreshToken } = getStoredTokens();
    if (!refreshToken) {
      clearStoredTokens();
      emitAuthExpired();
      return null;
    }

    try {
      const res = await fetch(buildUrl("/api/v1/auth/refresh"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Request-Id": generateUuid(),
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        clearStoredTokens();
        emitAuthExpired();
        return null;
      }

      const envelope = (await res.json()) as ApiEnvelope<AuthTokenResponse>;
      if (!envelope.success || !envelope.data?.accessToken) {
        clearStoredTokens();
        emitAuthExpired();
        return null;
      }

      setStoredTokens(envelope.data.accessToken, envelope.data.refreshToken);
      return envelope.data.accessToken;
    } catch {
      clearStoredTokens();
      emitAuthExpired();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function rawRequest<T>(
  path: string,
  options: RequestOptions = {},
  retried = false
): Promise<ApiEnvelope<T>> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Request-Id": generateUuid(),
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (!options.skipAuth) {
    const { accessToken } = getStoredTokens();
    if (accessToken) {
      headers["Authorization"] = `Bearer ${accessToken}`;
    }
  }

  if (options.idempotent || options.idempotencyKey || requiresIdempotencyKey(method, path)) {
    headers["Idempotency-Key"] = options.idempotencyKey ?? generateUuid();
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
  } catch (err) {
    throw new ApiClientError(
      "NETWORK_ERROR",
      err instanceof Error
        ? `Unable to reach UnitMesh API (${err.message})`
        : "Unable to reach UnitMesh API",
      0
    );
  }

  // Handle 401 with automatic single-flight refresh token rotation
  const isAuthEndpoint =
    path.startsWith("/api/v1/auth/login") ||
    path.startsWith("/api/v1/auth/refresh") ||
    path.startsWith("/api/v1/auth/register");

  if (response.status === 401 && !retried && !options.skipAuth && !options.skipRefresh && !isAuthEndpoint) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return rawRequest<T>(path, options, true);
    }
  }

  const contentType = response.headers.get("content-type") ?? "";
  let parsed: ApiEnvelope<T> | null = null;
  if (contentType.includes("application/json")) {
    try {
      parsed = (await response.json()) as ApiEnvelope<T>;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok || (parsed && parsed.success === false)) {
    const code = parsed?.error?.code ?? (response.status === 401 ? "UNAUTHENTICATED" : "INTERNAL_ERROR");
    const message =
      parsed?.error?.message ??
      `Request failed with HTTP ${response.status} ${response.statusText}`;
    const details = parsed?.error?.details ?? null;
    const requestId = parsed?.meta?.requestId ?? response.headers.get("x-request-id") ?? undefined;
    throw new ApiClientError(code, message, response.status, details, requestId);
  }

  if (parsed && typeof parsed === "object" && "success" in parsed) {
    return parsed;
  }

  // Fallback for non-enveloped 204/empty responses
  return {
    success: true,
    data: (parsed as unknown as T) ?? null,
    meta: { requestId: response.headers.get("x-request-id") ?? undefined },
    error: null,
  };
}

async function requestData<T>(path: string, options?: RequestOptions): Promise<T> {
  const env = await rawRequest<T>(path, options);
  return env.data as T;
}

async function requestPage<T>(path: string, options?: RequestOptions): Promise<PaginatedResult<T>> {
  const env = await rawRequest<T[] | { content?: T[]; items?: T[]; page?: number; size?: number; totalElements?: number; totalPages?: number }>(path, options);
  const rawData = env.data;
  let items: T[] = [];
  let page = env.meta?.page ?? 0;
  let size = env.meta?.size ?? 20;
  let totalElements = env.meta?.totalElements ?? 0;
  let totalPages = env.meta?.totalPages ?? 0;

  if (Array.isArray(rawData)) {
    items = rawData;
    if (env.meta?.totalElements === undefined) {
      totalElements = rawData.length;
      totalPages = rawData.length > 0 ? 1 : 0;
    }
  } else if (rawData && typeof rawData === "object") {
    items = rawData.content ?? rawData.items ?? [];
    page = rawData.page ?? page;
    size = rawData.size ?? size;
    totalElements = rawData.totalElements ?? items.length;
    totalPages = rawData.totalPages ?? (totalElements > 0 ? Math.ceil(totalElements / Math.max(size, 1)) : 0);
  }

  return {
    items,
    page,
    size,
    totalElements,
    totalPages,
    requestId: env.meta?.requestId,
  };
}

// ============================================================================
// Typed UnitMesh API Client
// ============================================================================

export const api = {
  // --------------------------------------------------------------------------
  // Identity Service — Auth & Profile
  // --------------------------------------------------------------------------
  auth: {
    login(payload: { identifier: string; password: string }) {
      return requestData<AuthTokenResponse>("/api/v1/auth/login", {
        method: "POST",
        body: {
          usernameOrEmail: payload.identifier,
          identifier: payload.identifier,
          email: payload.identifier.includes("@") ? payload.identifier : undefined,
          username: !payload.identifier.includes("@") ? payload.identifier : undefined,
          password: payload.password,
        },
        skipAuth: true,
      });
    },
    register(payload: {
      username: string;
      email: string;
      password: string;
      displayName: string;
    }) {
      return requestData<UserProfile>("/api/v1/auth/register", {
        method: "POST",
        body: payload,
        skipAuth: true,
      });
    },
    verifyEmail(token: string) {
      return requestData<{ verified?: boolean; message?: string }>("/api/v1/auth/verify-email", {
        method: "POST",
        body: { token },
        skipAuth: true,
      });
    },
    resendVerification(email: string) {
      return requestData<{ sent?: boolean; message?: string }>(
        "/api/v1/auth/resend-verification",
        {
          method: "POST",
          body: { email },
          skipAuth: true,
        }
      );
    },
    refresh(refreshToken: string) {
      return requestData<AuthTokenResponse>("/api/v1/auth/refresh", {
        method: "POST",
        body: { refreshToken },
        skipAuth: true,
      });
    },
    logout(refreshToken?: string | null) {
      return requestData<void>("/api/v1/auth/logout", {
        method: "POST",
        body: refreshToken ? { refreshToken } : {},
        skipRefresh: true,
      });
    },
    logoutAll() {
      return requestData<void>("/api/v1/auth/logout-all", {
        method: "POST",
        body: {},
      });
    },
    forgotPassword(email: string) {
      return requestData<{ message?: string }>("/api/v1/auth/password/forgot", {
        method: "POST",
        body: { email },
        skipAuth: true,
      });
    },
    resetPassword(payload: { token: string; newPassword: string }) {
      return requestData<{ message?: string }>("/api/v1/auth/password/reset", {
        method: "POST",
        body: { token: payload.token, newPassword: payload.newPassword, password: payload.newPassword },
        skipAuth: true,
      });
    },
    submitOAuthConsent(payload: OAuthConsentRequest) {
      return requestData<OAuthConsentResponse>("/api/v1/oauth/consent", {
        method: "POST",
        body: payload,
      });
    },
  },

  users: {
    me() {
      return requestData<UserProfile>("/api/v1/users/me");
    },
    updateMe(payload: { displayName?: string; avatarUrl?: string | null }) {
      return requestData<UserProfile>("/api/v1/users/me", {
        method: "PATCH",
        body: payload,
      });
    },
    listSessions() {
      return requestData<UserSession[]>("/api/v1/users/me/sessions");
    },
    revokeSession(sessionId: string) {
      return requestData<void>(`/api/v1/users/me/sessions/${encodeURIComponent(sessionId)}`, {
        method: "DELETE",
      });
    },
    lookupByUsername(username: string) {
      return requestData<PublicUserLookup>("/api/v1/users/lookup", {
        query: { username },
      });
    },
    enableDeveloperRole() {
      return requestData<UserProfile>("/api/v1/users/me/developer-role", {
        method: "POST",
        body: {},
      });
    },
  },

  // --------------------------------------------------------------------------
  // Payment Service — Accounts, Currencies, Mint, Burn, Transfer, Convert, Tx
  // --------------------------------------------------------------------------
  accounts: {
    list(params?: { currency?: string; status?: string; type?: string }) {
      return requestData<Account[]>("/api/v1/accounts", { query: params });
    },
    get(id: string) {
      return requestData<Account>(`/api/v1/accounts/${encodeURIComponent(id)}`);
    },
    create(payload: { currencyCode: string; accountName: string }) {
      return requestData<Account>("/api/v1/accounts", {
        method: "POST",
        body: payload,
      });
    },
    close(id: string) {
      return requestData<Account>(`/api/v1/accounts/${encodeURIComponent(id)}/close`, {
        method: "POST",
        body: {},
      });
    },
    transactions(
      id: string,
      params?: { page?: number; size?: number; sort?: string }
    ) {
      return requestPage<TransactionRecord>(
        `/api/v1/accounts/${encodeURIComponent(id)}/transactions`,
        { query: params }
      );
    },
  },

  currencies: {
    list(params?: { type?: "SYSTEM" | "CUSTOM" }) {
      return requestData<Currency[]>("/api/v1/currencies", { query: params });
    },
    createCustom(payload: {
      code: string;
      name: string;
      symbol: string;
      decimalPlaces: number;
      conversionRate: string;
      maxSupply?: string | null;
      transfersEnabled: boolean;
    }) {
      return requestData<Currency>("/api/v1/currencies", {
        method: "POST",
        body: payload,
      });
    },
    updateCustom(
      id: string,
      payload: {
        conversionRate?: string;
        transfersEnabled?: boolean;
        status?: "ACTIVE" | "INACTIVE";
        maxSupply?: string | null;
      }
    ) {
      return requestData<Currency>(`/api/v1/currencies/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: payload,
      });
    },
    getRate(code: string, target?: string) {
      return requestData<CurrencyRate>(
        `/api/v1/currencies/${encodeURIComponent(code)}/rate`,
        { query: target ? { target } : undefined }
      );
    },
    getRateHistory(code: string) {
      return requestData<CurrencyRate[]>(
        `/api/v1/currencies/${encodeURIComponent(code)}/rates/history`
      );
    },
  },

  mint: {
    getLimits(accountId: string) {
      return requestData<MintLimitsResponse>("/api/v1/mint/limits", {
        query: { accountId },
      });
    },
    execute(
      payload: { accountId: string; amount: string; description?: string },
      idempotencyKey?: string
    ) {
      return requestData<MintResponse>("/api/v1/mint", {
        method: "POST",
        body: payload,
        idempotent: true,
        idempotencyKey,
      });
    },
  },

  burn: {
    execute(
      payload: { accountId: string; amount: string; description?: string },
      idempotencyKey?: string
    ) {
      return requestData<BurnResponse>("/api/v1/burn", {
        method: "POST",
        body: payload,
        idempotent: true,
        idempotencyKey,
      });
    },
  },

  transfers: {
    execute(
      payload: {
        fromAccountId: string;
        toAccountNumber?: string | null;
        toUsername?: string | null;
        amount: string;
        currency: string;
        description?: string;
      },
      idempotencyKey?: string
    ) {
      return requestData<TransferResponse>("/api/v1/transfers", {
        method: "POST",
        body: payload,
        idempotent: true,
        idempotencyKey,
      });
    },
  },

  conversions: {
    quote(payload: {
      sourceCurrencyCode: string;
      targetCurrencyCode: string;
      sourceAmount: string;
      sourceAccountId?: string;
      targetAccountId?: string;
    }) {
      return requestData<ConversionQuoteResponse>("/api/v1/conversions/quote", {
        method: "POST",
        body: payload,
      });
    },
    execute(
      payload: {
        sourceAccountId: string;
        targetAccountId: string;
        sourceAmount: string;
        description?: string;
      },
      idempotencyKey?: string
    ) {
      return requestData<ConversionResponse>("/api/v1/conversions", {
        method: "POST",
        body: payload,
        idempotent: true,
        idempotencyKey,
      });
    },
  },

  transactions: {
    list(params?: {
      from?: string;
      to?: string;
      currency?: string;
      type?: string;
      status?: string;
      direction?: string;
      page?: number;
      size?: number;
      sort?: string;
    }) {
      return requestPage<TransactionRecord>("/api/v1/transactions", { query: params });
    },
    getByReference(reference: string) {
      return requestData<TransactionRecord>(
        `/api/v1/transactions/${encodeURIComponent(reference)}`
      );
    },
  },

  // --------------------------------------------------------------------------
  // Platform Service — Developer Portal
  // --------------------------------------------------------------------------
  projects: {
    list() {
      return requestData<DeveloperProject[]>("/api/v1/projects");
    },
    get(id: string) {
      return requestData<DeveloperProject>(`/api/v1/projects/${encodeURIComponent(id)}`);
    },
    create(payload: { name: string; slug: string; description?: string }) {
      return requestData<DeveloperProject>("/api/v1/projects", {
        method: "POST",
        body: payload,
      });
    },
    update(id: string, payload: { name?: string; description?: string; status?: string }) {
      return requestData<DeveloperProject>(`/api/v1/projects/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: payload,
      });
    },
    // API Keys
    listApiKeys(projectId: string) {
      return requestData<ProjectApiKey[]>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/api-keys`
      );
    },
    createApiKey(
      projectId: string,
      payload: { name?: string; scopes: string[]; expiresInDays?: number }
    ) {
      return requestData<ProjectApiKey>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/api-keys`,
        { method: "POST", body: payload }
      );
    },
    revokeApiKey(projectId: string, keyId: string) {
      return requestData<void>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/api-keys/${encodeURIComponent(keyId)}`,
        { method: "DELETE" }
      );
    },
    // OAuth Clients
    listOAuthClients(projectId: string) {
      return requestData<OAuthClientRecord[]>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/oauth-clients`
      );
    },
    createOAuthClient(
      projectId: string,
      payload: { clientName: string; redirectUris: string[]; scopes: string[] }
    ) {
      return requestData<OAuthClientRecord>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/oauth-clients`,
        { method: "POST", body: payload }
      );
    },
    deleteOAuthClient(projectId: string, clientId: string) {
      return requestData<void>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/oauth-clients/${encodeURIComponent(clientId)}`,
        { method: "DELETE" }
      );
    },
    // Application Accounts
    listAccounts(projectId: string) {
      return requestData<Account[]>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/accounts`
      );
    },
    createAccount(
      projectId: string,
      payload: { currencyCode: string; accountName: string }
    ) {
      return requestData<Account>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/accounts`,
        { method: "POST", body: payload }
      );
    },
    // Webhooks
    listWebhooks(projectId: string) {
      return requestData<WebhookConfig[]>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/webhooks`
      );
    },
    createWebhook(
      projectId: string,
      payload: { url: string; events: string[]; description?: string }
    ) {
      return requestData<WebhookConfig>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/webhooks`,
        { method: "POST", body: payload }
      );
    },
    updateWebhook(
      projectId: string,
      webhookId: string,
      payload: { url?: string; events?: string[]; status?: "ACTIVE" | "DISABLED" }
    ) {
      return requestData<WebhookConfig>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/webhooks/${encodeURIComponent(webhookId)}`,
        { method: "PATCH", body: payload }
      );
    },
    deleteWebhook(projectId: string, webhookId: string) {
      return requestData<void>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/webhooks/${encodeURIComponent(webhookId)}`,
        { method: "DELETE" }
      );
    },
    listWebhookDeliveries(projectId: string, webhookId: string) {
      return requestPage<WebhookDelivery>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/webhooks/${encodeURIComponent(webhookId)}/deliveries`
      );
    },
    retryWebhookDelivery(projectId: string, webhookId: string, deliveryId: string) {
      return requestData<WebhookDelivery>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/webhooks/${encodeURIComponent(webhookId)}/deliveries/${encodeURIComponent(deliveryId)}/retry`,
        { method: "POST", body: {} }
      );
    },
    // API Request Logs
    listLogs(projectId: string, params?: { page?: number; size?: number }) {
      return requestPage<ApiRequestLog>(
        `/api/v1/projects/${encodeURIComponent(projectId)}/logs`,
        { query: params }
      );
    },
  },

  // --------------------------------------------------------------------------
  // Admin APIs (Identity + Payment + Platform)
  // --------------------------------------------------------------------------
  admin: {
    // Stats
    getStats() {
      return requestData<AdminSystemStats>("/api/v1/admin/stats");
    },
    // Users (Identity Service)
    listUsers(params?: { search?: string; status?: string; page?: number; size?: number }) {
      return requestPage<UserProfile>("/api/v1/admin/users", { query: params });
    },
    suspendUser(id: string, reason?: string) {
      return requestData<UserProfile>(`/api/v1/admin/users/${encodeURIComponent(id)}/suspend`, {
        method: "POST",
        body: { reason: reason ?? "Administrative action" },
      });
    },
    restoreUser(id: string, reason?: string) {
      return requestData<UserProfile>(`/api/v1/admin/users/${encodeURIComponent(id)}/restore`, {
        method: "POST",
        body: { reason: reason ?? "Administrative restoration" },
      });
    },
    updateUserRoles(id: string, roles: RoleName[]) {
      return requestData<UserProfile>(`/api/v1/admin/users/${encodeURIComponent(id)}/roles`, {
        method: "POST",
        body: { roles },
      });
    },
    rotateJwtKeys() {
      return requestData<{ keyId?: string; rotatedAt?: string }>(
        "/api/v1/admin/security/rotate-keys",
        { method: "POST", body: {} }
      );
    },
    // Accounts (Payment Service)
    listAccounts(params?: {
      search?: string;
      currency?: string;
      status?: string;
      page?: number;
      size?: number;
    }) {
      return requestPage<Account>("/api/v1/admin/accounts", { query: params });
    },
    freezeAccount(id: string, reason?: string) {
      return requestData<Account>(`/api/v1/admin/accounts/${encodeURIComponent(id)}/freeze`, {
        method: "POST",
        body: { reason: reason ?? "Administrative freeze" },
      });
    },
    unfreezeAccount(id: string, reason?: string) {
      return requestData<Account>(`/api/v1/admin/accounts/${encodeURIComponent(id)}/unfreeze`, {
        method: "POST",
        body: { reason: reason ?? "Administrative unfreeze" },
      });
    },
    closeAccount(id: string, reason?: string) {
      return requestData<Account>(`/api/v1/admin/accounts/${encodeURIComponent(id)}/close`, {
        method: "POST",
        body: { reason: reason ?? "Administrative closure" },
      });
    },
    // Currencies & Exchange Rates (Payment Service)
    listCurrencies() {
      return requestData<Currency[]>("/api/v1/admin/currencies");
    },
    createCurrency(payload: {
      code: string;
      name: string;
      symbol: string;
      decimalPlaces: number;
      baseCurrency?: boolean;
      isBaseCurrency?: boolean;
    }) {
      return requestData<Currency>("/api/v1/admin/currencies", {
        method: "POST",
        body: payload,
      });
    },
    updateCurrency(
      id: string,
      payload: { name?: string; symbol?: string; status?: "ACTIVE" | "INACTIVE" }
    ) {
      return requestData<Currency>(`/api/v1/admin/currencies/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: payload,
      });
    },
    setExchangeRate(payload: {
      sourceCurrencyCode: string;
      targetCurrencyCode: string;
      rate: string;
    }) {
      return requestData<CurrencyRate>("/api/v1/admin/currencies/rates", {
        method: "POST",
        body: payload,
      });
    },
    // Minting Policies (Payment Service)
    listMintingPolicies() {
      return requestData<MintingPolicy[]>("/api/v1/admin/minting-policies");
    },
    createMintingPolicy(payload: {
      currencyCode?: string | null;
      targetUserId?: string | null;
      scope: "PLATFORM" | "CURRENCY" | "USER";
      limitType: "UNLIMITED" | "PER_TRANSACTION" | "DAILY" | "MONTHLY" | "PER_USER" | "PER_CURRENCY";
      limitAmount?: string | null;
      status?: "ACTIVE" | "INACTIVE";
    }) {
      return requestData<MintingPolicy>("/api/v1/admin/minting-policies", {
        method: "POST",
        body: payload,
      });
    },
    updateMintingPolicy(
      id: string,
      payload: { limitAmount?: string | null; status?: "ACTIVE" | "INACTIVE" }
    ) {
      return requestData<MintingPolicy>(
        `/api/v1/admin/minting-policies/${encodeURIComponent(id)}`,
        { method: "PATCH", body: payload }
      );
    },
    // Ledger Inspection, Reversal, Adjustments & Projection Rebuild (Payment Service)
    listLedgerTransactions(params?: {
      type?: string;
      status?: string;
      currency?: string;
      page?: number;
      size?: number;
    }) {
      return requestPage<TransactionRecord>("/api/v1/admin/ledger/transactions", {
        query: params,
      });
    },
    getLedgerEntries(transactionId: string) {
      return requestData<LedgerEntry[]>(
        `/api/v1/admin/ledger/transactions/${encodeURIComponent(transactionId)}/entries`
      );
    },
    reverseTransaction(transactionId: string, reason: string, idempotencyKey?: string) {
      return requestData<TransactionRecord>(
        `/api/v1/admin/ledger/transactions/${encodeURIComponent(transactionId)}/reverse`,
        {
          method: "POST",
          body: { reason },
          idempotent: true,
          idempotencyKey,
        }
      );
    },
    createAdjustment(
      payload: {
        accountId: string;
        direction: "CREDIT" | "DEBIT";
        amount: string;
        reason: string;
      },
      idempotencyKey?: string
    ) {
      return requestData<TransactionRecord>("/api/v1/admin/ledger/adjustments", {
        method: "POST",
        body: payload,
        idempotent: true,
        idempotencyKey,
      });
    },
    rebuildProjections(payload: { repair: boolean; reason?: string }) {
      return requestData<ProjectionRebuildReport>("/api/v1/admin/ledger/rebuild-projections", {
        method: "POST",
        body: payload,
      });
    },
    // Platform Admin (Projects, API Keys, Webhooks)
    listProjects(params?: { page?: number; size?: number }) {
      return requestPage<DeveloperProject>("/api/v1/admin/projects", { query: params });
    },
    updateProjectStatus(id: string, status: "ACTIVE" | "SUSPENDED" | "ARCHIVED") {
      return requestData<DeveloperProject>(
        `/api/v1/admin/projects/${encodeURIComponent(id)}/status`,
        { method: "PATCH", body: { status } }
      );
    },
    listApiKeys(params?: { page?: number; size?: number }) {
      return requestPage<ProjectApiKey>("/api/v1/admin/api-keys", { query: params });
    },
    revokeApiKey(keyId: string) {
      return requestData<void>(`/api/v1/admin/api-keys/${encodeURIComponent(keyId)}`, {
        method: "DELETE",
      });
    },
    listWebhooks(params?: { page?: number; size?: number }) {
      return requestPage<WebhookConfig>("/api/v1/admin/webhooks", { query: params });
    },
    listWebhookDeliveries(params?: { status?: string; page?: number; size?: number }) {
      return requestPage<WebhookDelivery>("/api/v1/admin/webhooks/deliveries", { query: params });
    },
    // Audit Logs (per service via reverse proxy)
    listAuditLogs(
      source: "identity" | "payment" | "platform",
      params?: { page?: number; size?: number; action?: string }
    ) {
      const pathMap = {
        identity: "/api/v1/admin/identity/audit-logs",
        payment: "/api/v1/admin/payment/audit-logs",
        platform: "/api/v1/admin/platform/audit-logs",
      };
      return requestPage<AuditLogRecord>(pathMap[source], { query: params });
    },
  },
};
