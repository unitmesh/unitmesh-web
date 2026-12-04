"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Coins,
  CreditCard,
  FileSearch,
  KeyRound,
  ShieldCheck,
  Users,
  Webhook,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import type { AdminSystemStats } from "@/lib/types";
import { formatDecimalString } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { LoadingState } from "@/components/ui/Controls";
import { AdminAccountsSection, AdminUsersSection } from "@/components/admin/AdminUsersAccounts";
import { AdminCurrenciesPoliciesSection } from "@/components/admin/AdminCurrenciesPolicies";
import { AdminLedgerPanel } from "@/components/admin/AdminLedgerPanel";
import {
  AdminAuditLogsSection,
  AdminPlatformMonitoringSection,
} from "@/components/admin/AdminPlatformAudit";

type AdminTab =
  | "stats"
  | "users"
  | "accounts"
  | "currencies"
  | "ledger"
  | "platform"
  | "audit";

export default function AdminConsolePage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("ADMIN");

  const [tab, setTab] = useState<AdminTab>("stats");
  const [stats, setStats] = useState<AdminSystemStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [rotatingKeys, setRotatingKeys] = useState(false);
  const [keyRotateMsg, setKeyRotateMsg] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!isAdmin) {
      setLoadingStats(false);
      return;
    }
    let active = true;
    (async () => {
      setLoadingStats(true);
      try {
        const s = await api.admin.getStats();
        if (active) setStats(s);
      } catch (err) {
        if (active) setError(err);
      } finally {
        if (active) setLoadingStats(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const handleRotateJwtKeys = async () => {
    setError(null);
    setKeyRotateMsg(null);
    setRotatingKeys(true);
    try {
      const res = await api.admin.rotateJwtKeys();
      setKeyRotateMsg(
        `JWT signing key rotated${res?.keyId ? ` (kid: ${res.keyId})` : ""}. New JWKS published at /.well-known/jwks.json.`
      );
    } catch (err) {
      setError(err);
    } finally {
      setRotatingKeys(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Alert
          variant="error"
          code="FORBIDDEN"
          title="Administrator privileges required"
          message="Your global identity does not hold the ADMIN role required to access the UnitMesh Admin Console."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Admin Console</h1>
            <Badge variant="emerald">ADMIN</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Cross-service administration routed to owning Identity, Payment, and Platform services.
          </p>
        </div>

        <Button variant="outline" size="sm" loading={rotatingKeys} onClick={handleRotateJwtKeys}>
          <KeyRound className="h-3.5 w-3.5" />
          Rotate Identity JWT Keys
        </Button>
      </div>

      <ErrorBanner error={error} />
      {keyRotateMsg && <Alert variant="success" message={keyRotateMsg} />}

      {/* Admin Section Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {(
          [
            { id: "stats", label: "System Stats", icon: BarChart3 },
            { id: "users", label: "Users", icon: Users },
            { id: "accounts", label: "Accounts", icon: CreditCard },
            { id: "currencies", label: "Currencies & Policies", icon: Coins },
            { id: "ledger", label: "Ledger & Adjustments", icon: BookOpen },
            { id: "platform", label: "Projects & Webhooks", icon: Webhook },
            { id: "audit", label: "Audit Logs", icon: FileSearch },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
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

      {/* Tab Body */}
      {tab === "stats" ? (
        loadingStats ? (
          <LoadingState label="Loading system statistics..." />
        ) : !stats ? (
          <Alert
            variant="info"
            title="No statistics available"
            message="Payment Service /api/v1/admin/stats did not return data."
          />
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardBody>
                  <p className="text-xs font-medium text-slate-500">Total Accounts</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {stats.totalAccounts}
                  </p>
                  {stats.activeAccounts !== undefined && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      {stats.activeAccounts} active · {stats.frozenAccounts ?? 0} frozen
                    </p>
                  )}
                </CardBody>
              </Card>
              <Card>
                <CardBody>
                  <p className="text-xs font-medium text-slate-500">Total Currencies</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {stats.totalCurrencies}
                  </p>
                  {stats.systemCurrencies !== undefined && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      {stats.systemCurrencies} system · {stats.customCurrencies ?? 0} custom
                    </p>
                  )}
                </CardBody>
              </Card>
              <Card>
                <CardBody>
                  <p className="text-xs font-medium text-slate-500">Posted Transactions</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {stats.totalTransactions}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">Immutable double-entry ledger</p>
                </CardBody>
              </Card>
              <Card>
                <CardBody>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <ShieldCheck className="h-4 w-4" />
                    Service Isolation
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    3 Independent Databases
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Identity · Payment · Platform
                  </p>
                </CardBody>
              </Card>
            </div>

            {/* Issued Supply & Volume per Currency */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader
                  title="Net Issued Virtual Supply"
                  subtitle="Derived from ISSUANCE ledger accounts per currency"
                />
                <CardBody className="divide-y divide-slate-100 p-0 text-xs">
                  {stats.issuedSupplyByCurrency &&
                  Object.keys(stats.issuedSupplyByCurrency).length > 0 ? (
                    Object.entries(stats.issuedSupplyByCurrency).map(([ccy, supply]) => (
                      <div key={ccy} className="flex items-center justify-between px-5 py-3">
                        <Badge variant="indigo">{ccy}</Badge>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatDecimalString(supply)} {ccy}
                        </span>
                      </div>
                    ))
                  ) : stats.currencyStats?.length ? (
                    stats.currencyStats.map((cs) => (
                      <div
                        key={cs.currencyCode}
                        className="flex items-center justify-between px-5 py-3"
                      >
                        <Badge variant="indigo">{cs.currencyCode}</Badge>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatDecimalString(cs.issuedSupply)} {cs.currencyCode}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="p-5 text-center text-slate-500">No issued supply recorded yet.</p>
                  )}
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Transaction Volume by Currency"
                  subtitle="Cumulative posted volume across all transaction types"
                />
                <CardBody className="divide-y divide-slate-100 p-0 text-xs">
                  {stats.transactionVolumeByCurrency &&
                  Object.keys(stats.transactionVolumeByCurrency).length > 0 ? (
                    Object.entries(stats.transactionVolumeByCurrency).map(([ccy, vol]) => (
                      <div key={ccy} className="flex items-center justify-between px-5 py-3">
                        <Badge variant="sky">{ccy}</Badge>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatDecimalString(vol)} {ccy}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="p-5 text-center text-slate-500">No transaction volume yet.</p>
                  )}
                </CardBody>
              </Card>
            </div>
          </div>
        )
      ) : tab === "users" ? (
        <AdminUsersSection />
      ) : tab === "accounts" ? (
        <AdminAccountsSection />
      ) : tab === "currencies" ? (
        <AdminCurrenciesPoliciesSection />
      ) : tab === "ledger" ? (
        <AdminLedgerPanel />
      ) : tab === "platform" ? (
        <AdminPlatformMonitoringSection />
      ) : (
        <AdminAuditLogsSection />
      )}
    </div>
  );
}
