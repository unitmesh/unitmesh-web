"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldCheck, CheckSquare, Square, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { LoadingState } from "@/components/ui/Controls";

const SCOPE_DESCRIPTIONS: Record<string, string> = {
  openid: "Verify your UnitMesh global identity",
  profile: "Read your username, display name, and avatar",
  email: "Read your verified email address",
  "accounts:read": "View authorized account metadata",
  "accounts:create": "Create application-scoped accounts under this project",
  "balances:read": "Read balances for authorized accounts",
  "transfers:create": "Initiate virtual unit transfers on your behalf",
  "transactions:read": "Inspect transaction history for authorized accounts",
  "webhooks:manage": "Configure project webhook endpoints",
};

function OAuthConsentContent() {
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading } = useAuth();

  const clientId = searchParams.get("client_id") ?? "";
  const clientName = searchParams.get("client_name") ?? (clientId || "External Application");
  const state = searchParams.get("state") ?? undefined;
  const redirectUri = searchParams.get("redirect_uri") ?? undefined;
  const requestedScopes = useMemo(() => {
    const raw = searchParams.get("scope") ?? "";
    const parsed = raw
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parsed.length > 0 ? parsed : ["openid", "profile", "accounts:read"];
  }, [searchParams]);

  const [selectedScopes, setSelectedScopes] = useState<string[]>(requestedScopes);
  const [submitting, setSubmitting] = useState<"approve" | "deny" | null>(null);
  const [result, setResult] = useState<{ approved: boolean; redirectUrl?: string } | null>(null);
  const [error, setError] = useState<unknown>(null);

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleDecision = async (approved: boolean) => {
    setError(null);
    setSubmitting(approved ? "approve" : "deny");
    try {
      const resp = await api.auth.submitOAuthConsent({
        clientId,
        state,
        scopes: approved ? selectedScopes : [],
        approved,
        redirectUri,
      });
      if (resp?.redirectUrl) {
        window.location.assign(resp.redirectUrl);
        return;
      }
      setResult({ approved, redirectUrl: resp?.redirectUrl });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(null);
    }
  };

  if (isLoading) {
    return <LoadingState label="Checking your UnitMesh session..." />;
  }

  return (
    <Card>
      <CardBody className="space-y-6 p-7">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 ring-1 ring-indigo-100">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Authorize Application
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              OAuth2 PKCE delegated access request via UnitMesh Identity Service.
            </p>
          </div>
        </div>

        <ErrorBanner error={error} />

        {!isAuthenticated ? (
          <div className="space-y-4">
            <Alert
              variant="warning"
              title="Authentication required"
              message="Please sign in to your UnitMesh global identity before approving or denying OAuth2 consent."
            />
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Sign in to continue
            </Link>
          </div>
        ) : result ? (
          <Alert
            variant={result.approved ? "success" : "info"}
            title={result.approved ? "Authorization granted" : "Authorization denied"}
            message={
              result.approved
                ? "Consent has been recorded by the Identity Service."
                : "No permissions were granted to this client."
            }
          />
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{clientName}</span>
                <Badge variant="indigo">OAuth2 PKCE</Badge>
              </div>
              {clientId && (
                <p className="mt-1 font-mono text-[11px] text-slate-500">Client ID: {clientId}</p>
              )}
              {redirectUri && (
                <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-500">
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  Redirects to: {redirectUri}
                </p>
              )}
              <p className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
                Signed in as <strong>{user?.displayName}</strong> (@{user?.username})
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Requested Permissions
              </p>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {requestedScopes.map((scope) => {
                  const checked = selectedScopes.includes(scope);
                  return (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => toggleScope(scope)}
                      className="flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-slate-50"
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div>
                        <p className="font-mono text-xs font-medium text-slate-900">{scope}</p>
                        <p className="text-[11px] text-slate-500">
                          {SCOPE_DESCRIPTIONS[scope] ?? "Application-specific delegated scope"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">
                Personal balances are never exposed to external applications without explicit
                delegated authorization.
              </p>
            </div>

            {!clientId && (
              <Alert
                variant="warning"
                title="Missing client_id parameter"
                message="Pass ?client_id=...&scope=...&state=... from an OAuth2 authorization flow to complete consent."
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                onClick={() => handleDecision(false)}
                loading={submitting === "deny"}
                disabled={!clientId || submitting !== null}
              >
                Deny
              </Button>
              <Button
                variant="primary"
                onClick={() => handleDecision(true)}
                loading={submitting === "approve"}
                disabled={!clientId || selectedScopes.length === 0 || submitting !== null}
              >
                Approve
              </Button>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}

export default function OAuthConsentPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading authorization request..." />}>
      <OAuthConsentContent />
    </Suspense>
  );
}
