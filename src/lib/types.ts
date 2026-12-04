// ============================================================================
// UnitMesh Cross-Service API Types (Contract v1.0.0)
// All monetary amounts and exchange rates are decimal strings (never numbers).
// All timestamps are UTC ISO-8601 strings with Z suffix.
// ============================================================================

export interface ApiMeta {
  requestId?: string;
  timestamp?: string;
  page?: number;
  size?: number;
  totalElements?: number;
  totalPages?: number;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T | null;
  meta: ApiMeta;
  error: ApiErrorPayload | null;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  requestId?: string;
}

// ============================================================================
// Identity Service DTOs
// ============================================================================

export type UserStatus = "PENDING_VERIFICATION" | "ACTIVE" | "SUSPENDED";
export type RoleName = "USER" | "DEVELOPER" | "ADMIN";

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  status: UserStatus;
  emailVerified: boolean;
  roles: RoleName[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicUserLookup {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  status: UserStatus;
}

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType?: string;
  expiresIn?: number;
  user?: UserProfile;
}

export interface UserSession {
  id: string;
  familyId?: string;
  ip?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  current?: boolean;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string | null;
}

export interface OAuthConsentRequest {
  clientId: string;
  state?: string;
  scopes: string[];
  approved: boolean;
  redirectUri?: string;
}

export interface OAuthConsentResponse {
  redirectUrl?: string;
  code?: string;
  state?: string;
  approved?: boolean;
}

// ============================================================================
// Payment Service DTOs
// ============================================================================

export type CurrencyType = "SYSTEM" | "CUSTOM";
export type CurrencyStatus = "ACTIVE" | "INACTIVE" | "DISABLED";

export interface Currency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  decimalPlaces: number;
  currencyType: CurrencyType;
  isBaseCurrency?: boolean;
  baseCurrency?: boolean;
  ownerUserId?: string | null;
  conversionRate?: string | null;
  maxSupply?: string | null;
  transfersEnabled?: boolean;
  status: CurrencyStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface CurrencyRate {
  sourceCurrencyCode: string;
  targetCurrencyCode: string;
  rate: string;
  rateVersion: number;
  effectiveFrom: string;
  effectiveUntil?: string | null;
  createdBy?: string | null;
  createdAt?: string;
}

export type AccountType = "PERSONAL" | "APPLICATION";
export type AccountStatus = "ACTIVE" | "FROZEN" | "CLOSED";

export interface Account {
  id: string;
  accountNumber: string;
  ownerUserId: string;
  projectId?: string | null;
  currencyId: string;
  currencyCode: string;
  currencySymbol?: string;
  currencyName?: string;
  decimalPlaces?: number;
  accountType: AccountType;
  accountName: string;
  status: AccountStatus;
  availableBalance: string;
  balance?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface MintLimitItem {
  policyId?: string;
  scope: "PLATFORM" | "CURRENCY" | "USER";
  limitType: "UNLIMITED" | "PER_TRANSACTION" | "DAILY" | "MONTHLY" | "PER_USER" | "PER_CURRENCY";
  limitAmount?: string | null;
  usedAmount?: string | null;
  remainingAmount?: string | null;
  status?: string;
}

export interface MintLimitsResponse {
  accountId: string;
  currencyCode: string;
  unlimited?: boolean;
  perTransactionLimit?: string | null;
  dailyLimit?: string | null;
  dailyUsed?: string | null;
  dailyRemaining?: string | null;
  monthlyLimit?: string | null;
  monthlyUsed?: string | null;
  monthlyRemaining?: string | null;
  maxSupply?: string | null;
  currentSupply?: string | null;
  policies?: MintLimitItem[];
}

export interface MintResponse {
  transactionId?: string;
  reference: string;
  accountId: string;
  accountNumber?: string;
  amount: string;
  currencyCode: string;
  newBalance?: string;
  availableBalance?: string;
  status: string;
  postedAt?: string;
}

export interface TransferRecipientCandidate {
  accountId?: string;
  accountNumber: string;
  accountName?: string;
  currencyCode: string;
  ownerUsername?: string;
  ownerDisplayName?: string;
}

export interface TransferResponse {
  transactionId?: string;
  reference: string;
  fromAccountId: string;
  fromAccountNumber?: string;
  toAccountId?: string;
  toAccountNumber: string;
  amount: string;
  currencyCode: string;
  description?: string | null;
  status: string;
  postedAt?: string;
  senderNewBalance?: string;
}

export interface ConversionQuoteResponse {
  sourceCurrencyCode: string;
  targetCurrencyCode: string;
  sourceAmount: string;
  targetAmount: string;
  rate: string;
  rateVersion: number;
  roundingMethod: string;
  viaBaseCurrency?: boolean;
  baseCurrencyCode?: string | null;
  expiresAt?: string;
}

export interface ConversionResponse {
  transactionId?: string;
  reference: string;
  sourceAccountId: string;
  targetAccountId: string;
  sourceCurrencyCode: string;
  targetCurrencyCode: string;
  sourceAmount: string;
  targetAmount: string;
  rate: string;
  rateVersion: number;
  roundingMethod: string;
  status: string;
  postedAt?: string;
}

export interface BurnResponse {
  transactionId?: string;
  reference: string;
  accountId: string;
  amount: string;
  currencyCode: string;
  newBalance?: string;
  status: string;
  postedAt?: string;
}

export type TransactionType =
  | "MINT"
  | "TRANSFER"
  | "CURRENCY_CONVERSION"
  | "BURN"
  | "REVERSAL"
  | "ADJUSTMENT";

export type TransactionStatus = "PENDING" | "POSTED" | "FAILED" | "REVERSED";

export interface LedgerEntry {
  id: string;
  transactionId?: string;
  ledgerAccountId: string;
  accountId?: string | null;
  accountNumber?: string | null;
  systemAccountType?: string | null;
  currencyCode?: string;
  entryType: "DEBIT" | "CREDIT";
  amount: string;
  createdAt: string;
}

export interface TransactionRecord {
  id: string;
  reference: string;
  transactionType: TransactionType;
  status: TransactionStatus;
  currencyCode: string;
  amount: string;
  direction?: "IN" | "OUT" | "SELF" | "SYSTEM" | null;
  description?: string | null;
  senderAccountNumber?: string | null;
  senderUsername?: string | null;
  senderDisplayName?: string | null;
  receiverAccountNumber?: string | null;
  receiverUsername?: string | null;
  receiverDisplayName?: string | null;
  sourceCurrencyCode?: string | null;
  sourceAmount?: string | null;
  targetCurrencyCode?: string | null;
  targetAmount?: string | null;
  rate?: string | null;
  rateVersion?: number | null;
  roundingMethod?: string | null;
  initiatorUserId?: string | null;
  metadata?: Record<string, unknown> | null;
  entries?: LedgerEntry[];
  createdAt: string;
  postedAt?: string | null;
}

// ============================================================================
// Platform Service (Developer Portal) DTOs
// ============================================================================

export type ProjectStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED";

export interface DeveloperProject {
  id: string;
  ownerUserId: string;
  name: string;
  slug: string;
  description?: string | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt?: string;
}

export const API_KEY_SCOPES = [
  "accounts:read",
  "accounts:create",
  "balances:read",
  "transfers:create",
  "transactions:read",
  "webhooks:manage",
] as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export interface ProjectApiKey {
  id: string;
  projectId: string;
  name?: string | null;
  keyPrefix: string;
  rawSecret?: string | null;
  rawKey?: string | null;
  apiKey?: string | null;
  scopes: string[];
  status: "ACTIVE" | "REVOKED" | "EXPIRED";
  expiresAt?: string | null;
  lastUsedAt?: string | null;
  createdAt: string;
}

export interface OAuthClientRecord {
  id?: string;
  clientId: string;
  clientSecret?: string | null;
  projectId: string;
  clientName: string;
  redirectUris: string[];
  scopes: string[];
  status?: string;
  createdAt?: string;
}

export const WEBHOOK_EVENTS = [
  "account.created",
  "account.updated",
  "balance.minted",
  "transfer.completed",
  "transfer.failed",
  "currency.created",
  "currency.rate.updated",
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENTS)[number];

export interface WebhookConfig {
  id: string;
  projectId: string;
  url: string;
  events: string[];
  signingSecret?: string | null;
  secretPrefix?: string | null;
  status: "ACTIVE" | "DISABLED";
  description?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  eventId: string;
  eventType: string;
  status: "PENDING" | "DELIVERED" | "SUCCESS" | "FAILED" | "DEAD_LETTER";
  attemptCount: number;
  responseStatus?: number | null;
  responseBody?: string | null;
  errorMessage?: string | null;
  nextRetryAt?: string | null;
  createdAt: string;
  deliveredAt?: string | null;
}

export interface ApiRequestLog {
  id: string;
  projectId: string;
  apiKeyPrefix?: string | null;
  method: string;
  path: string;
  statusCode: number;
  latencyMs?: number | null;
  requestId?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

// ============================================================================
// Admin Console DTOs
// ============================================================================

export interface AdminSystemStats {
  totalAccounts: number;
  activeAccounts?: number;
  frozenAccounts?: number;
  closedAccounts?: number;
  totalCurrencies: number;
  systemCurrencies?: number;
  customCurrencies?: number;
  totalTransactions: number;
  transactionVolumeByCurrency?: Record<string, string>;
  issuedSupplyByCurrency?: Record<string, string>;
  currencyStats?: Array<{
    currencyCode: string;
    accountCount?: number;
    issuedSupply: string;
    transactionVolume?: string;
  }>;
}

export interface MintingPolicy {
  id: string;
  currencyId?: string | null;
  currencyCode?: string | null;
  targetUserId?: string | null;
  scope: "PLATFORM" | "CURRENCY" | "USER";
  limitType: "UNLIMITED" | "PER_TRANSACTION" | "DAILY" | "MONTHLY" | "PER_USER" | "PER_CURRENCY";
  limitAmount?: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectionDriftItem {
  accountId: string;
  accountNumber?: string;
  currencyCode?: string;
  projectedBalance: string;
  ledgerBalance: string;
  drift: string;
  repaired?: boolean;
}

export interface ProjectionRebuildReport {
  checkedAccounts: number;
  driftedAccounts: number;
  repairedAccounts?: number;
  repaired: boolean;
  drifts: ProjectionDriftItem[];
}

export interface AuditLogRecord {
  id: string;
  actorType?: string;
  actorId?: string | null;
  actorUsername?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  ip?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}
