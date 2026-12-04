"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Code2,
  CreditCard,
  FolderPlus,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Webhook,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  API_KEY_SCOPES,
  WEBHOOK_EVENTS,
  type Account,
  type ApiRequestLog,
  type Currency,
  type DeveloperProject,
  type OAuthClientRecord,
  type ProjectApiKey,
  type WebhookConfig,
  type WebhookDelivery,
} from "@/lib/types";
import { formatDecimalString, formatUtcTimestamp } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { CopyButton, EmptyState, LoadingState, Pagination } from "@/components/ui/Controls";

type DevTab = "keys" | "oauth" | "accounts" | "webhooks" | "logs" | "docs";

export default function DeveloperPortalPage() {
  const { hasRole, refreshUser } = useAuth();
  const isDeveloper = hasRole("DEVELOPER") || hasRole("ADMIN");

  const [projects, setProjects] = useState<DeveloperProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<DevTab>("keys");
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [enablingDev, setEnablingDev] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Create Project Modal
  const [createProjOpen, setCreateProjOpen] = useState(false);
  const [projName, setProjName] = useState("");
  const [projSlug, setProjSlug] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [creatingProj, setCreatingProj] = useState(false);

  // Tab Data
  const [apiKeys, setApiKeys] = useState<ProjectApiKey[]>([]);
  const [oauthClients, setOAuthClients] = useState<OAuthClientRecord[]>([]);
  const [appAccounts, setAppAccounts] = useState<Account[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [logs, setLogs] = useState<ApiRequestLog[]>([]);
  const [logPage, setLogPage] = useState(0);
  const [logTotalPages, setLogTotalPages] = useState(0);
  const [logTotalElements, setLogTotalElements] = useState(0);
  const [loadingTab, setLoadingTab] = useState(false);

  // Create API Key Modal + ONE-TIME secret modal
  const [createKeyOpen, setCreateKeyOpen] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [keyScopes, setKeyScopes] = useState<string[]>([
    "accounts:read",
    "balances:read",
    "transactions:read",
  ]);
  const [keyExpiryDays, setKeyExpiryDays] = useState("90");
  const [creatingKey, setCreatingKey] = useState(false);
  const [oneTimeSecretKey, setOneTimeSecretKey] = useState<ProjectApiKey | null>(null);

  // Create OAuth Client Modal
  const [createOAuthOpen, setCreateOAuthOpen] = useState(false);
  const [oauthName, setOAuthName] = useState("");
  const [oauthRedirects, setOAuthRedirects] = useState("http://localhost:4000/callback");
  const [oauthScopes, setOAuthScopes] = useState<string[]>([
    "openid",
    "profile",
    "accounts:read",
    "balances:read",
  ]);
  const [creatingOAuth, setCreatingOAuth] = useState(false);
  const [newOAuthClient, setNewOAuthClient] = useState<OAuthClientRecord | null>(null);

  // Create App Account Modal
  const [createAcctOpen, setCreateAcctOpen] = useState(false);
  const [appAcctName, setAppAcctName] = useState("");
  const [appAcctCurrency, setAppAcctCurrency] = useState("USD");
  const [creatingAcct, setCreatingAcct] = useState(false);

  // Create Webhook Modal & Deliveries Modal
  const [createWhOpen, setCreateWhOpen] = useState(false);
  const [whUrl, setWhUrl] = useState("");
  const [whDesc, setWhDesc] = useState("");
  const [whEvents, setWhEvents] = useState<string[]>([
    "transfer.completed",
    "balance.minted",
    "account.created",
  ]);
  const [creatingWh, setCreatingWh] = useState(false);
  const [selectedWebhook, setSelectedWebhook] = useState<WebhookConfig | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) ?? null;

  const loadProjects = useCallback(async () => {
    setLoadingProjects(true);
    setError(null);
    try {
      const list = await api.projects.list();
      setProjects(list ?? []);
      if (list?.length && !list.some((p) => p.id === selectedProjectId)) {
        setSelectedProjectId(list[0].id);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoadingProjects(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    if (isDeveloper) {
      loadProjects();
    } else {
      setLoadingProjects(false);
    }
  }, [isDeveloper, loadProjects]);

  const loadTabData = useCallback(async () => {
    if (!selectedProjectId || activeTab === "docs") return;
    setLoadingTab(true);
    setError(null);
    try {
      if (activeTab === "keys") {
        setApiKeys((await api.projects.listApiKeys(selectedProjectId)) ?? []);
      } else if (activeTab === "oauth") {
        setOAuthClients((await api.projects.listOAuthClients(selectedProjectId)) ?? []);
      } else if (activeTab === "accounts") {
        const [accts, currs] = await Promise.all([
          api.projects.listAccounts(selectedProjectId),
          currencies.length ? Promise.resolve(currencies) : api.currencies.list().catch(() => []),
        ]);
        setAppAccounts(accts ?? []);
        if (!currencies.length && currs) {
          setCurrencies(currs);
          if (currs.length) setAppAcctCurrency(currs[0].code);
        }
      } else if (activeTab === "webhooks") {
        setWebhooks((await api.projects.listWebhooks(selectedProjectId)) ?? []);
      } else if (activeTab === "logs") {
        const pageData = await api.projects.listLogs(selectedProjectId, {
          page: logPage,
          size: 20,
        });
        setLogs(pageData.items);
        setLogTotalPages(pageData.totalPages);
        setLogTotalElements(pageData.totalElements);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoadingTab(false);
    }
  }, [selectedProjectId, activeTab, logPage, currencies]);

  useEffect(() => {
    loadTabData();
  }, [loadTabData]);

  const handleEnableDevRole = async () => {
    setError(null);
    setEnablingDev(true);
    try {
      await api.users.enableDeveloperRole();
      await refreshUser();
      setSuccessMsg("DEVELOPER role granted! You can now create projects and API keys.");
    } catch (err) {
      setError(err);
    } finally {
      setEnablingDev(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatingProj(true);
    try {
      const created = await api.projects.create({
        name: projName.trim(),
        slug: projSlug.trim().toLowerCase(),
        description: projDesc.trim() || undefined,
      });
      setCreateProjOpen(false);
      setProjName("");
      setProjSlug("");
      setProjDesc("");
      setSuccessMsg(`Created developer project "${created.name}" (${created.slug}).`);
      setSelectedProjectId(created.id);
      await loadProjects();
    } catch (err) {
      setError(err);
    } finally {
      setCreatingProj(false);
    }
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setError(null);
    setCreatingKey(true);
    try {
      const created = await api.projects.createApiKey(selectedProjectId, {
        name: keyName.trim() || undefined,
        scopes: keyScopes,
        expiresInDays: keyExpiryDays ? Number(keyExpiryDays) : undefined,
      });
      setCreateKeyOpen(false);
      setKeyName("");
      setOneTimeSecretKey(created);
      await loadTabData();
    } catch (err) {
      setError(err);
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeApiKey = async (keyId: string) => {
    if (!selectedProjectId) return;
    setError(null);
    try {
      await api.projects.revokeApiKey(selectedProjectId, keyId);
      setSuccessMsg("API key revoked.");
      await loadTabData();
    } catch (err) {
      setError(err);
    }
  };

  const handleCreateOAuthClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setError(null);
    setCreatingOAuth(true);
    try {
      const uris = oauthRedirects
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const created = await api.projects.createOAuthClient(selectedProjectId, {
        clientName: oauthName.trim(),
        redirectUris: uris,
        scopes: oauthScopes,
      });
      setCreateOAuthOpen(false);
      setOAuthName("");
      setNewOAuthClient(created);
      await loadTabData();
    } catch (err) {
      setError(err);
    } finally {
      setCreatingOAuth(false);
    }
  };

  const handleDeleteOAuthClient = async (clientId: string) => {
    if (!selectedProjectId) return;
    setError(null);
    try {
      await api.projects.deleteOAuthClient(selectedProjectId, clientId);
      setSuccessMsg(`OAuth2 client ${clientId} revoked.`);
      await loadTabData();
    } catch (err) {
      setError(err);
    }
  };

  const handleCreateAppAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setError(null);
    setCreatingAcct(true);
    try {
      const created = await api.projects.createAccount(selectedProjectId, {
        currencyCode: appAcctCurrency,
        accountName: appAcctName.trim(),
      });
      setCreateAcctOpen(false);
      setAppAcctName("");
      setSuccessMsg(`Created APPLICATION account ${created.accountNumber} (${created.currencyCode}).`);
      await loadTabData();
    } catch (err) {
      setError(err);
    } finally {
      setCreatingAcct(false);
    }
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    setError(null);
    setCreatingWh(true);
    try {
      const created = await api.projects.createWebhook(selectedProjectId, {
        url: whUrl.trim(),
        events: whEvents,
        description: whDesc.trim() || undefined,
      });
      setCreateWhOpen(false);
      setWhUrl("");
      setWhDesc("");
      setSuccessMsg(
        `Webhook endpoint registered.${created.signingSecret ? ` Signing secret: ${created.signingSecret}` : ""}`
      );
      await loadTabData();
    } catch (err) {
      setError(err);
    } finally {
      setCreatingWh(false);
    }
  };

  const openDeliveries = async (wh: WebhookConfig) => {
    if (!selectedProjectId) return;
    setSelectedWebhook(wh);
    setLoadingDeliveries(true);
    try {
      const pageData = await api.projects.listWebhookDeliveries(selectedProjectId, wh.id);
      setDeliveries(pageData.items);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingDeliveries(false);
    }
  };

  const handleRetryDelivery = async (deliveryId: string) => {
    if (!selectedProjectId || !selectedWebhook) return;
    setRetryingId(deliveryId);
    try {
      await api.projects.retryWebhookDelivery(selectedProjectId, selectedWebhook.id, deliveryId);
      setSuccessMsg("Manual webhook redelivery queued.");
      await openDeliveries(selectedWebhook);
    } catch (err) {
      setError(err);
    } finally {
      setRetryingId(null);
    }
  };

  const toggleScope = (list: string[], setter: (v: string[]) => void, scope: string) => {
    setter(list.includes(scope) ? list.filter((s) => s !== scope) : [...list, scope]);
  };

  if (!isDeveloper) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Card>
          <CardBody className="space-y-4 p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Code2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">UnitMesh Developer Portal</h1>
            <p className="text-sm text-slate-500">
              Enable the <code className="font-mono font-semibold">DEVELOPER</code> role on your
              global identity to build projects, issue scoped API keys, configure OAuth2 PKCE
              applications, create application accounts, and receive HMAC-SHA256 webhooks.
            </p>
            <ErrorBanner error={error} />
            <div className="pt-2">
              <Button onClick={handleEnableDevRole} loading={enablingDev}>
                Enable Developer Role
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Developer Portal</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage projects, scoped API keys, OAuth2 apps, application accounts, webhooks, and SDK
            integrations.
          </p>
        </div>
        <Button onClick={() => setCreateProjOpen(true)}>
          <FolderPlus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      <ErrorBanner error={error} />
      {successMsg && <Alert variant="success" message={successMsg} />}

      {loadingProjects ? (
        <LoadingState label="Loading developer projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          title="No developer projects yet"
          description="Create your first project to generate scoped API keys, OAuth2 clients, application accounts, and webhook endpoints."
          icon={<Code2 className="h-5 w-5" />}
          action={
            <Button onClick={() => setCreateProjOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Project
            </Button>
          }
        />
      ) : (
        <>
          {/* Project Selector Bar */}
          <Card>
            <CardBody className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-64">
                  <Select
                    label="Active Project"
                    value={selectedProjectId}
                    onChange={(e) => {
                      setSelectedProjectId(e.target.value);
                      setLogPage(0);
                    }}
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.slug})
                      </option>
                    ))}
                  </Select>
                </div>
                {selectedProject && (
                  <div className="pt-4">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={selectedProject.status} />
                      <span className="font-mono text-xs text-slate-500">
                        ID: {selectedProject.id}
                      </span>
                      <CopyButton value={selectedProject.id} className="px-1.5 py-0.5 text-[10px]" />
                    </div>
                  </div>
                )}
              </div>
              {selectedProject?.description && (
                <p className="max-w-md text-xs text-slate-500">{selectedProject.description}</p>
              )}
            </CardBody>
          </Card>

          {/* Project Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
            {(
              [
                { id: "keys", label: "API Keys", icon: KeyRound },
                { id: "oauth", label: "OAuth2 Apps", icon: Lock },
                { id: "accounts", label: "App Accounts", icon: CreditCard },
                { id: "webhooks", label: "Webhooks", icon: Webhook },
                { id: "logs", label: "API Logs", icon: Activity },
                { id: "docs", label: "Quickstart & SDKs", icon: BookOpen },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          {loadingTab ? (
            <LoadingState label="Loading project resources..." />
          ) : activeTab === "keys" ? (
            <Card>
              <CardHeader
                title="Scoped API Keys"
                subtitle="Raw secrets are hashed at rest and shown ONCE at creation. Exchange raw keys at POST /api/v1/auth/api-key/token for 5-minute Project JWTs."
                action={
                  <Button size="sm" onClick={() => setCreateKeyOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    Generate API Key
                  </Button>
                }
              />
              {apiKeys.length === 0 ? (
                <CardBody>
                  <EmptyState
                    title="No API keys"
                    description="Generate a scoped API key to integrate backend services with UnitMesh."
                    icon={<KeyRound className="h-5 w-5" />}
                  />
                </CardBody>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Prefix / Name</th>
                        <th className="px-4 py-3">Scopes</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Last Used</th>
                        <th className="px-4 py-3">Expires</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {apiKeys.map((k) => (
                        <tr key={k.id}>
                          <td className="px-5 py-3.5">
                            <p className="font-mono font-semibold text-slate-900">{k.keyPrefix}•••</p>
                            {k.name && <p className="text-[11px] text-slate-500">{k.name}</p>}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap gap-1">
                              {k.scopes?.map((s) => (
                                <Badge key={s} variant="slate">
                                  {s}
                                </Badge>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={k.status} />
                          </td>
                          <td className="px-4 py-3.5 text-[11px] text-slate-500">
                            {k.lastUsedAt ? formatUtcTimestamp(k.lastUsedAt) : "Never"}
                          </td>
                          <td className="px-4 py-3.5 text-[11px] text-slate-500">
                            {k.expiresAt ? formatUtcTimestamp(k.expiresAt) : "No expiry"}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {k.status === "ACTIVE" && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => handleRevokeApiKey(k.id)}
                              >
                                Revoke
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ) : activeTab === "oauth" ? (
            <Card>
              <CardHeader
                title="OAuth2 Applications (Authorization Code + PKCE)"
                subtitle="Delegated user authentication and scoped access to user-authorized accounts"
                action={
                  <Button size="sm" onClick={() => setCreateOAuthOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    Register OAuth App
                  </Button>
                }
              />
              {oauthClients.length === 0 ? (
                <CardBody>
                  <EmptyState
                    title="No OAuth2 clients registered"
                    description="Register an OAuth2 client with redirect URIs to let UnitMesh users authorize your application."
                    icon={<Lock className="h-5 w-5" />}
                  />
                </CardBody>
              ) : (
                <div className="divide-y divide-slate-100">
                  {oauthClients.map((client) => (
                    <div
                      key={client.clientId}
                      className="flex flex-wrap items-start justify-between gap-4 px-5 py-4 text-xs"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {client.clientName}
                          </span>
                          <Badge variant="indigo">PKCE</Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500">Client ID:</span>
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">
                            {client.clientId}
                          </code>
                          <CopyButton value={client.clientId} className="px-1.5 py-0.5 text-[10px]" />
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Redirect URIs: {(client.redirectUris ?? []).join(", ")}
                        </div>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {(client.scopes ?? []).map((s) => (
                            <Badge key={s} variant="slate">
                              {s}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteOAuthClient(client.clientId)}
                        className="text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ) : activeTab === "accounts" ? (
            <Card>
              <CardHeader
                title="Application Accounts"
                subtitle="Project-scoped treasury/escrow virtual accounts isolated from personal user balances"
                action={
                  <Button size="sm" onClick={() => setCreateAcctOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    New Application Account
                  </Button>
                }
              />
              {appAccounts.length === 0 ? (
                <CardBody>
                  <EmptyState
                    title="No application accounts"
                    description="Create a project-scoped APPLICATION account to hold virtual game, SaaS, or community balances."
                    icon={<CreditCard className="h-5 w-5" />}
                  />
                </CardBody>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Account Name</th>
                        <th className="px-4 py-3">Account Number</th>
                        <th className="px-4 py-3">Currency</th>
                        <th className="px-4 py-3 text-right">Available Balance</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {appAccounts.map((acc) => (
                        <tr key={acc.id}>
                          <td className="px-5 py-3.5 font-medium text-slate-900">
                            {acc.accountName}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-slate-700">{acc.accountNumber}</span>
                              <CopyButton value={acc.accountNumber} className="px-1.5 py-0.5 text-[10px]" />
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge variant="indigo">{acc.currencyCode}</Badge>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums">
                            {formatDecimalString(
                              acc.availableBalance ?? acc.balance,
                              acc.decimalPlaces ?? 2
                            )}{" "}
                            {acc.currencyCode}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={acc.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ) : activeTab === "webhooks" ? (
            <Card>
              <CardHeader
                title="Webhook Endpoints"
                subtitle="HMAC-SHA256 signed events delivered after ledger commit with exponential backoff retries (up to 10 attempts)"
                action={
                  <Button size="sm" onClick={() => setCreateWhOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    Add Endpoint
                  </Button>
                }
              />
              {webhooks.length === 0 ? (
                <CardBody>
                  <EmptyState
                    title="No webhooks configured"
                    description="Register an HTTPS endpoint to subscribe to transfer, mint, account, and currency rate events."
                    icon={<Webhook className="h-5 w-5" />}
                  />
                </CardBody>
              ) : (
                <div className="divide-y divide-slate-100">
                  {webhooks.map((wh) => (
                    <div
                      key={wh.id}
                      className="flex flex-wrap items-start justify-between gap-4 px-5 py-4 text-xs"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-slate-900">{wh.url}</span>
                          <StatusBadge status={wh.status} />
                        </div>
                        {wh.description && <p className="text-slate-500">{wh.description}</p>}
                        <div className="flex flex-wrap gap-1">
                          {(wh.events ?? []).map((ev) => (
                            <Badge key={ev} variant="sky">
                              {ev}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => openDeliveries(wh)}>
                          Deliveries
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            await api.projects.updateWebhook(selectedProjectId, wh.id, {
                              status: wh.status === "ACTIVE" ? "DISABLED" : "ACTIVE",
                            });
                            await loadTabData();
                          }}
                        >
                          {wh.status === "ACTIVE" ? "Disable" : "Enable"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-600"
                          onClick={async () => {
                            await api.projects.deleteWebhook(selectedProjectId, wh.id);
                            await loadTabData();
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ) : activeTab === "logs" ? (
            <Card>
              <CardHeader
                title="API Request Logs"
                subtitle="Audit trail of authenticated API requests for this project"
              />
              {logs.length === 0 ? (
                <CardBody>
                  <EmptyState
                    title="No API requests logged yet"
                    description="Requests made using this project's API keys or Project JWTs will appear here."
                    icon={<Activity className="h-5 w-5" />}
                  />
                </CardBody>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-100 bg-slate-50 text-[11px] uppercase text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Method &amp; Path</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Key Prefix</th>
                          <th className="px-4 py-3 text-right">Latency</th>
                          <th className="px-5 py-3 text-right">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {logs.map((log) => (
                          <tr key={log.id}>
                            <td className="px-5 py-3 font-mono">
                              <Badge variant="indigo" className="mr-2">
                                {log.method}
                              </Badge>
                              <span className="text-slate-800">{log.path}</span>
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                variant={
                                  log.statusCode < 300
                                    ? "emerald"
                                    : log.statusCode < 500
                                      ? "amber"
                                      : "rose"
                                }
                              >
                                {log.statusCode}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600">
                              {log.apiKeyPrefix || "—"}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                              {log.latencyMs !== undefined && log.latencyMs !== null
                                ? `${log.latencyMs}ms`
                                : "—"}
                            </td>
                            <td className="px-5 py-3 text-right text-[11px] text-slate-500">
                              {formatUtcTimestamp(log.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    page={logPage}
                    totalPages={logTotalPages}
                    totalElements={logTotalElements}
                    onPageChange={setLogPage}
                  />
                </>
              )}
            </Card>
          ) : (
            /* Quickstart & SDK Docs Tab */
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader
                  title="1. Exchange Raw API Key for Project JWT"
                  subtitle="Payment Service verifies short-lived (5m) RS256 Project JWTs via Platform JWKS"
                />
                <CardBody>
                  <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-slate-100">
{`curl -X POST https://your-gateway/api/v1/auth/api-key/token \\
  -H "X-API-Key: um_live_xxxxxxxx..." \\
  -H "X-Request-Id: $(uuidgen)"

# Use the returned Bearer token with Payment Service:
curl -X POST https://your-gateway/api/v1/transfers \\
  -H "Authorization: Bearer <PROJECT_JWT>" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "fromAccountId": "<app-account-uuid>",
    "toAccountNumber": "UM1234567890",
    "amount": "250.00",
    "currency": "USD",
    "description": "Game quest reward"
  }'`}
                  </pre>
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="2. Verify HMAC-SHA256 Webhook Signatures"
                  subtitle='Signature payload format: "${timestamp}.${eventId}.${rawBody}"'
                />
                <CardBody>
                  <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-slate-100">
{`import crypto from "node:crypto";

export function verifyUnitMeshWebhook(
  rawBody: string,
  headers: Record<string, string>,
  signingSecret: string
): boolean {
  const ts = headers["x-unitmesh-timestamp"];
  const eventId = headers["x-unitmesh-event-id"];
  const sig = headers["x-unitmesh-signature"];

  const expected = crypto
    .createHmac("sha256", signingSecret)
    .update(\`\${ts}.\${eventId}.\${rawBody}\`)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(sig, "utf8"),
    Buffer.from(expected, "utf8")
  );
}`}
                  </pre>
                </CardBody>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader
                  title="3. Official TypeScript & Java SDK Quickstart"
                  subtitle="Automatic Idempotency-Key generation, X-Request-Id correlation, and Project JWT caching"
                />
                <CardBody className="grid gap-4 lg:grid-cols-2">
                  <div>
                    <p className="mb-2 text-xs font-semibold text-slate-700">
                      TypeScript SDK (@unitmesh/sdk)
                    </p>
                    <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-emerald-200">
{`import { UnitMeshClient } from "@unitmesh/sdk";

const client = new UnitMeshClient({
  baseUrl: "http://localhost:8080",
  apiKey: process.env.UNITMESH_API_KEY!,
});

const tx = await client.transfers.create({
  fromAccountId: "...",
  toAccountNumber: "UM1234567890",
  amount: "50.00",
  currency: "UMC",
});`}
                    </pre>
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-semibold text-slate-700">
                      Java SDK (io.unitmesh:unitmesh-sdk-java)
                    </p>
                    <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-indigo-200">
{`UnitMeshClient client = UnitMeshClient.builder()
    .baseUrl("http://localhost:8080")
    .apiKey(System.getenv("UNITMESH_API_KEY"))
    .build();

TransferResponse tx = client.transfers().create(
    new TransferRequest(fromId, "UM1234567890", "50.00", "UMC", "Payout")
);`}
                    </pre>
                  </div>
                </CardBody>
              </Card>
            </div>
          )}
        </>
      )}

      {/* Create Project Modal */}
      <Modal
        open={createProjOpen}
        onClose={() => setCreateProjOpen(false)}
        title="Create Developer Project"
        subtitle="Isolates API keys, OAuth2 apps, application accounts, and webhook subscriptions."
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <Input
            label="Project Name"
            placeholder="Stellar Guild RPG"
            value={projName}
            onChange={(e) => {
              setProjName(e.target.value);
              if (!projSlug) {
                setProjSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "")
                );
              }
            }}
            required
          />
          <Input
            label="Project Slug"
            placeholder="stellar-guild-rpg"
            helper="Unique lowercase slug."
            value={projSlug}
            onChange={(e) => setProjSlug(e.target.value.toLowerCase())}
            required
          />
          <Textarea
            label="Description (optional)"
            rows={2}
            value={projDesc}
            onChange={(e) => setProjDesc(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateProjOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingProj}>
              Create Project
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create API Key Modal */}
      <Modal
        open={createKeyOpen}
        onClose={() => setCreateKeyOpen(false)}
        title="Generate Scoped API Key"
        subtitle="Select the minimal scopes required by your integration."
      >
        <form onSubmit={handleCreateApiKey} className="space-y-4">
          <Input
            label="Key Label"
            placeholder="Production Backend Server"
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
          />
          <Input
            label="Expiry (days, optional)"
            type="number"
            min={1}
            max={365}
            value={keyExpiryDays}
            onChange={(e) => setKeyExpiryDays(e.target.value)}
          />
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700">Scopes</p>
            <div className="grid grid-cols-2 gap-2">
              {API_KEY_SCOPES.map((scope) => (
                <label
                  key={scope}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={keyScopes.includes(scope)}
                    onChange={() => toggleScope(keyScopes, setKeyScopes, scope)}
                    className="h-3.5 w-3.5 rounded text-indigo-600"
                  />
                  <span className="font-mono">{scope}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateKeyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingKey} disabled={keyScopes.length === 0}>
              Generate Key
            </Button>
          </div>
        </form>
      </Modal>

      {/* ONE-TIME Raw API Secret Modal */}
      <Modal
        open={Boolean(oneTimeSecretKey)}
        onClose={() => setOneTimeSecretKey(null)}
        title="Save Your API Secret Now"
        subtitle="For security, UnitMesh stores only the secret hash. This raw key will NEVER be displayed again."
      >
        {oneTimeSecretKey && (
          <div className="space-y-4">
            <Alert
              variant="warning"
              title="One-Time Secret Display"
              message="Copy and store this raw API key in your secrets manager immediately. Once you close this dialog, it cannot be recovered."
            />
            <div className="rounded-xl border border-rose-200 bg-slate-950 p-4">
              <div className="flex items-center justify-between gap-2">
                <code className="break-all font-mono text-xs text-emerald-300">
                  {oneTimeSecretKey.rawSecret ??
                    oneTimeSecretKey.rawKey ??
                    oneTimeSecretKey.apiKey ??
                    oneTimeSecretKey.keyPrefix}
                </code>
                <CopyButton
                  value={
                    oneTimeSecretKey.rawSecret ??
                    oneTimeSecretKey.rawKey ??
                    oneTimeSecretKey.apiKey ??
                    oneTimeSecretKey.keyPrefix
                  }
                  label="Copy"
                />
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldAlert className="h-4 w-4 text-amber-500" />
              <span>Prefix: {oneTimeSecretKey.keyPrefix}</span>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setOneTimeSecretKey(null)}>
                I have stored this secret safely
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create OAuth2 Client Modal */}
      <Modal
        open={createOAuthOpen}
        onClose={() => setCreateOAuthOpen(false)}
        title="Register OAuth2 Application"
        subtitle="Creates an OAuth2 Authorization Code + PKCE client inside Identity Service."
      >
        <form onSubmit={handleCreateOAuthClient} className="space-y-4">
          <Input
            label="Application Name"
            placeholder="Guild Web Portal"
            value={oauthName}
            onChange={(e) => setOAuthName(e.target.value)}
            required
          />
          <Textarea
            label="Redirect URIs (one per line or comma-separated)"
            rows={3}
            value={oauthRedirects}
            onChange={(e) => setOAuthRedirects(e.target.value)}
            required
          />
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700">Allowed Scopes</p>
            <div className="grid grid-cols-2 gap-2">
              {["openid", "profile", "email", ...API_KEY_SCOPES].map((scope) => (
                <label
                  key={scope}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={oauthScopes.includes(scope)}
                    onChange={() => toggleScope(oauthScopes, setOAuthScopes, scope)}
                    className="h-3.5 w-3.5 rounded text-indigo-600"
                  />
                  <span className="font-mono">{scope}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOAuthOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingOAuth}>
              Register Client
            </Button>
          </div>
        </form>
      </Modal>

      {/* Newly Created OAuth Client Secret Display */}
      <Modal
        open={Boolean(newOAuthClient)}
        onClose={() => setNewOAuthClient(null)}
        title="OAuth2 Client Credentials"
        subtitle="Store your client ID and client secret securely."
      >
        {newOAuthClient && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-500">Client ID</span>
                <div className="flex items-center gap-2">
                  <code className="font-mono font-semibold text-slate-900">
                    {newOAuthClient.clientId}
                  </code>
                  <CopyButton value={newOAuthClient.clientId} />
                </div>
              </div>
              {newOAuthClient.clientSecret && (
                <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2">
                  <span className="font-medium text-slate-500">Client Secret</span>
                  <div className="flex items-center gap-2">
                    <code className="break-all font-mono font-semibold text-rose-700">
                      {newOAuthClient.clientSecret}
                    </code>
                    <CopyButton value={newOAuthClient.clientSecret} />
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setNewOAuthClient(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create App Account Modal */}
      <Modal
        open={createAcctOpen}
        onClose={() => setCreateAcctOpen(false)}
        title="Create Application Account"
        subtitle="Provisions a project-scoped APPLICATION virtual account via Payment Service."
      >
        <form onSubmit={handleCreateAppAccount} className="space-y-4">
          <Input
            label="Account Name"
            placeholder="Treasury Pool"
            value={appAcctName}
            onChange={(e) => setAppAcctName(e.target.value)}
            required
          />
          <Select
            label="Currency"
            value={appAcctCurrency}
            onChange={(e) => setAppAcctCurrency(e.target.value)}
            required
          >
            {currencies.map((c) => (
              <option key={c.id} value={c.code}>
                {c.code} — {c.name}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateAcctOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingAcct}>
              Create Application Account
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Webhook Modal */}
      <Modal
        open={createWhOpen}
        onClose={() => setCreateWhOpen(false)}
        title="Add Webhook Endpoint"
        subtitle="Events are delivered with X-UnitMesh-Signature (HMAC-SHA256), X-UnitMesh-Timestamp, and X-UnitMesh-Event-Id."
      >
        <form onSubmit={handleCreateWebhook} className="space-y-4">
          <Input
            label="Endpoint URL"
            type="url"
            placeholder="https://api.myapp.example/webhooks/unitmesh"
            value={whUrl}
            onChange={(e) => setWhUrl(e.target.value)}
            required
          />
          <Input
            label="Description (optional)"
            placeholder="Primary order fulfillment hook"
            value={whDesc}
            onChange={(e) => setWhDesc(e.target.value)}
          />
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700">Subscribed Events</p>
            <div className="grid grid-cols-2 gap-2">
              {WEBHOOK_EVENTS.map((ev) => (
                <label
                  key={ev}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={whEvents.includes(ev)}
                    onChange={() => toggleScope(whEvents, setWhEvents, ev)}
                    className="h-3.5 w-3.5 rounded text-indigo-600"
                  />
                  <span className="font-mono">{ev}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateWhOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingWh} disabled={whEvents.length === 0}>
              Save Webhook
            </Button>
          </div>
        </form>
      </Modal>

      {/* Webhook Deliveries Modal */}
      <Modal
        open={Boolean(selectedWebhook)}
        onClose={() => setSelectedWebhook(null)}
        title="Webhook Delivery Logs"
        subtitle={selectedWebhook?.url}
        maxWidth="max-w-3xl"
      >
        {loadingDeliveries ? (
          <LoadingState label="Loading delivery attempts..." />
        ) : deliveries.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No deliveries recorded for this endpoint yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Event</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">HTTP</th>
                  <th className="px-3 py-2">Attempts</th>
                  <th className="px-3 py-2">Created</th>
                  <th className="px-3 py-2 text-right">Retry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="px-3 py-2.5">
                      <p className="font-mono font-medium text-slate-900">{d.eventType}</p>
                      <p className="font-mono text-[10px] text-slate-400">{d.eventId}</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="px-3 py-2.5 font-mono">{d.responseStatus ?? "—"}</td>
                    <td className="px-3 py-2.5 tabular-nums">{d.attemptCount}</td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-500">
                      {formatUtcTimestamp(d.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        loading={retryingId === d.id}
                        onClick={() => handleRetryDelivery(d.id)}
                      >
                        <RefreshCw className="h-3 w-3" />
                        Retry
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
