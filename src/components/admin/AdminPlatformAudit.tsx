"use client";

import React, { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type {
  AuditLogRecord,
  DeveloperProject,
  ProjectApiKey,
  WebhookConfig,
  WebhookDelivery,
} from "@/lib/types";
import { formatUtcTimestamp } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { LoadingState, Pagination } from "@/components/ui/Controls";

export function AdminPlatformMonitoringSection() {
  const [projects, setProjects] = useState<DeveloperProject[]>([]);
  const [apiKeys, setApiKeys] = useState<ProjectApiKey[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, k, w, d] = await Promise.all([
        api.admin.listProjects({ page: 0, size: 20 }),
        api.admin.listApiKeys({ page: 0, size: 20 }),
        api.admin.listWebhooks({ page: 0, size: 20 }),
        api.admin.listWebhookDeliveries({ page: 0, size: 20 }),
      ]);
      setProjects(p.items);
      setApiKeys(k.items);
      setWebhooks(w.items);
      setDeliveries(d.items);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleProjectStatus = async (proj: DeveloperProject) => {
    setError(null);
    try {
      const next = proj.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
      await api.admin.updateProjectStatus(proj.id, next);
      setMessage(`Project ${proj.slug} set to ${next}.`);
      await loadAll();
    } catch (err) {
      setError(err);
    }
  };

  const revokeKey = async (keyId: string) => {
    setError(null);
    try {
      await api.admin.revokeApiKey(keyId);
      setMessage("API key revoked by administrator.");
      await loadAll();
    } catch (err) {
      setError(err);
    }
  };

  if (loading) return <LoadingState label="Loading developer projects, keys, and webhooks..." />;

  return (
    <div className="space-y-6">
      <ErrorBanner error={error} />
      {message && <Alert variant="success" message={message} />}

      {/* Projects */}
      <Card>
        <CardHeader
          title="Developer Projects"
          subtitle="Suspend or activate external developer projects"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Project</th>
                <th className="px-4 py-3">Owner UUID</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-900">{p.name}</p>
                    <p className="font-mono text-[11px] text-slate-500">{p.slug}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                    {p.ownerUserId}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      variant={p.status === "ACTIVE" ? "danger" : "secondary"}
                      size="sm"
                      onClick={() => toggleProjectStatus(p)}
                    >
                      {p.status === "ACTIVE" ? "Suspend" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* API Keys */}
      <Card>
        <CardHeader
          title="Issued API Keys"
          subtitle="Inspect active prefixes and scopes across all developer projects (raw secrets are never stored)"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Prefix</th>
                <th className="px-4 py-3">Scopes</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Used</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {apiKeys.map((k) => (
                <tr key={k.id}>
                  <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                    {k.keyPrefix}•••
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {k.scopes?.map((s) => (
                        <Badge key={s} variant="slate">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={k.status} />
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-500">
                    {k.lastUsedAt ? formatUtcTimestamp(k.lastUsedAt) : "Never"}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {k.status === "ACTIVE" && (
                      <Button variant="danger" size="sm" onClick={() => revokeKey(k.id)}>
                        Revoke
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Webhooks & Recent Deliveries */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={`Registered Webhooks (${webhooks.length})`} />
          <CardBody className="divide-y divide-slate-100 p-0 text-xs">
            {webhooks.length === 0 ? (
              <p className="p-5 text-center text-slate-500">No webhooks configured.</p>
            ) : (
              webhooks.map((w) => (
                <div key={w.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono font-medium text-slate-900">{w.url}</span>
                    <StatusBadge status={w.status} />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Events: {(w.events ?? []).join(", ")}
                  </p>
                </div>
              ))
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={`Recent Webhook Deliveries (${deliveries.length})`} />
          <CardBody className="divide-y divide-slate-100 p-0 text-xs">
            {deliveries.length === 0 ? (
              <p className="p-5 text-center text-slate-500">No deliveries logged.</p>
            ) : (
              deliveries.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="font-mono font-medium text-slate-900">{d.eventType}</p>
                    <p className="text-[11px] text-slate-500">
                      Attempts: {d.attemptCount} · HTTP {d.responseStatus ?? "—"} ·{" "}
                      {formatUtcTimestamp(d.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

export function AdminAuditLogsSection() {
  const [source, setSource] = useState<"identity" | "payment" | "platform">("payment");
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.admin.listAuditLogs(source, { page, size: 20 });
      setLogs(res.items);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [source, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <Card>
      <CardHeader
        title="Append-Only Service Audit Logs"
        subtitle="Switch between Identity, Payment, and Platform service audit streams"
        action={
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            {(["identity", "payment", "platform"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSource(s);
                  setPage(0);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize ${
                  source === s ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        }
      />
      <CardBody className="space-y-4">
        <ErrorBanner error={error} />
        {loading ? (
          <LoadingState label={`Loading ${source} audit logs...`} />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Target</th>
                  <th className="px-4 py-2.5">IP</th>
                  <th className="px-4 py-2.5 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-indigo-700">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                      {log.actorUsername || log.actorId || log.actorType || "SYSTEM"}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {log.targetType ? `${log.targetType}:` : ""}
                      {log.targetId || "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {log.ip ?? log.ipAddress ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-[11px] text-slate-500">
                      {formatUtcTimestamp(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardBody>
      <Pagination
        page={page}
        totalPages={totalPages}
        totalElements={totalElements}
        onPageChange={setPage}
      />
    </Card>
  );
}
