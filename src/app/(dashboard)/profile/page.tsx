"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Code2, Laptop, LogOut, Shield, Trash2, UserCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import type { UserSession } from "@/lib/types";
import { formatUtcTimestamp } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { CopyButton, LoadingState } from "@/components/ui/Controls";

export default function ProfilePage() {
  const router = useRouter();
  const { user, hasRole, refreshUser, logout } = useAuth();

  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "");
  const [saving, setSaving] = useState(false);

  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [enablingDev, setEnablingDev] = useState(false);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName ?? "");
      setAvatarUrl(user.avatarUrl ?? "");
    }
  }, [user]);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const list = await api.users.listSessions();
      setSessions(list ?? []);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      await api.users.updateMe({
        displayName: displayName.trim(),
        avatarUrl: avatarUrl.trim() || null,
      });
      await refreshUser();
      setSuccessMsg("Global profile updated.");
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setError(null);
    setRevokingId(sessionId);
    try {
      await api.users.revokeSession(sessionId);
      setSuccessMsg("Session revoked.");
      await loadSessions();
    } catch (err) {
      setError(err);
    } finally {
      setRevokingId(null);
    }
  };

  const handleLogoutAll = async () => {
    setError(null);
    setLoggingOutAll(true);
    try {
      await api.auth.logoutAll();
      await logout();
      router.replace("/login");
    } catch (err) {
      setError(err);
      setLoggingOutAll(false);
    }
  };

  const handleEnableDeveloper = async () => {
    setError(null);
    setSuccessMsg(null);
    setEnablingDev(true);
    try {
      await api.users.enableDeveloperRole();
      await refreshUser();
      setSuccessMsg(
        "DEVELOPER role enabled on your global identity! Re-sign in or wait for token refresh to receive updated JWT claims."
      );
    } catch (err) {
      setError(err);
    } finally {
      setEnablingDev(false);
    }
  };

  const isDeveloper = hasRole("DEVELOPER");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Profile &amp; Security
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your global UnitMesh identity, developer access, and active refresh token sessions.
        </p>
      </div>

      <ErrorBanner error={error} />
      {successMsg && <Alert variant="success" message={successMsg} />}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Global Identity Summary */}
        <Card className="lg:col-span-5">
          <CardHeader
            title="Global Identity"
            subtitle="One identity shared across personal accounts, custom currencies, and developer projects"
          />
          <CardBody className="space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-base font-semibold text-indigo-700">
                {(user?.displayName || user?.username || "U").slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">{user?.displayName}</p>
                <p className="font-mono text-slate-500">@{user?.username}</p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">User ID</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] text-slate-700">{user?.id}</span>
                  {user?.id && <CopyButton value={user.id} className="px-1.5 py-0.5 text-[10px]" />}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Email</span>
                <span className="font-medium text-slate-900">{user?.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Status</span>
                <StatusBadge status={user?.status} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Email Verified</span>
                <Badge variant={user?.emailVerified ? "emerald" : "amber"}>
                  {user?.emailVerified ? "VERIFIED" : "UNVERIFIED"}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Roles</span>
                <div className="flex flex-wrap gap-1">
                  {user?.roles?.map((r) => (
                    <Badge key={r} variant={r === "ADMIN" ? "emerald" : "indigo"}>
                      {r}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {/* Developer Role Opt-in */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950">
                <Code2 className="h-4 w-4 text-indigo-600" />
                Developer Platform Access
              </div>
              <p className="mt-1 text-xs text-indigo-900/80">
                {isDeveloper
                  ? "Your global identity already holds the DEVELOPER role. Create projects, scoped API keys, OAuth2 apps, and webhooks in the Developer Portal."
                  : "Enable the DEVELOPER role on your global identity to create projects, issue scoped API keys, and receive HMAC-signed webhooks."}
              </p>
              {!isDeveloper && (
                <Button
                  size="sm"
                  className="mt-3"
                  loading={enablingDev}
                  onClick={handleEnableDeveloper}
                >
                  Enable Developer Role
                </Button>
              )}
            </div>
          </CardBody>
        </Card>

        {/* Edit Profile Form */}
        <Card className="lg:col-span-7">
          <CardHeader
            title="Edit Profile"
            subtitle="Update public display details shown to transfer counterparties"
          />
          <CardBody>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <Input
                label="Display Name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
              <Input
                label="Avatar URL (optional)"
                type="url"
                placeholder="https://example.com/avatar.png"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
              />
              <div className="flex justify-end">
                <Button type="submit" loading={saving}>
                  <UserCircle className="h-4 w-4" />
                  Save Profile
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      </div>

      {/* Active Sessions */}
      <Card>
        <CardHeader
          title="Active Sessions & Refresh Token Families"
          subtitle="Rotating 30-day refresh tokens with automatic reuse detection"
          action={
            <Button
              variant="danger"
              size="sm"
              loading={loggingOutAll}
              onClick={handleLogoutAll}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out all devices
            </Button>
          }
        />
        {loadingSessions ? (
          <LoadingState label="Loading active sessions..." />
        ) : sessions.length === 0 ? (
          <CardBody>
            <p className="text-center text-xs text-slate-500">No active sessions returned.</p>
          </CardBody>
        ) : (
          <div className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                    <Laptop className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">
                        {s.userAgent || "Browser / API Session"}
                      </span>
                      {s.current && <Badge variant="emerald">Current</Badge>}
                      {s.revokedAt && <Badge variant="rose">Revoked</Badge>}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      IP: {s.ip ?? s.ipAddress ?? "unknown"} · Created{" "}
                      {formatUtcTimestamp(s.createdAt)} · Expires {formatUtcTimestamp(s.expiresAt)}
                    </p>
                  </div>
                </div>
                {!s.revokedAt && (
                  <Button
                    variant="outline"
                    size="sm"
                    loading={revokingId === s.id}
                    onClick={() => handleRevokeSession(s.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Shield className="h-4 w-4 text-slate-400" />
        <span>
          Identity tokens are RS256 signed (15 min TTL) and verified via{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">/.well-known/jwks.json</code>
          .
        </span>
      </div>
    </div>
  );
}
