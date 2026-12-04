"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search, ShieldBan, RotateCcw, Snowflake, LockOpen, Trash2, UserCog } from "lucide-react";
import { api } from "@/lib/api";
import type { Account, RoleName, UserProfile } from "@/lib/types";
import { formatDecimalString, formatUtcTimestamp } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { LoadingState, Pagination } from "@/components/ui/Controls";

export function AdminUsersSection() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Role editor modal
  const [roleUser, setRoleUser] = useState<UserProfile | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<RoleName[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.admin.listUsers({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        page,
        size: 15,
      });
      setUsers(res.items);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleSuspendToggle = async (u: UserProfile) => {
    setError(null);
    setMessage(null);
    try {
      if (u.status === "SUSPENDED") {
        await api.admin.restoreUser(u.id);
        setMessage(`Restored user @${u.username}.`);
      } else {
        await api.admin.suspendUser(u.id);
        setMessage(`Suspended user @${u.username}.`);
      }
      await loadUsers();
    } catch (err) {
      setError(err);
    }
  };

  const openRoles = (u: UserProfile) => {
    setRoleUser(u);
    setSelectedRoles([...(u.roles ?? ["USER"])]);
  };

  const handleSaveRoles = async () => {
    if (!roleUser) return;
    setSavingRoles(true);
    setError(null);
    try {
      await api.admin.updateUserRoles(roleUser.id, selectedRoles);
      setMessage(`Updated RBAC roles for @${roleUser.username}.`);
      setRoleUser(null);
      await loadUsers();
    } catch (err) {
      setError(err);
    } finally {
      setSavingRoles(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Identity Users Management"
        subtitle="Search global identities, suspend/restore access, and manage USER / DEVELOPER / ADMIN roles"
      />
      <CardBody className="space-y-4">
        <ErrorBanner error={error} />
        {message && <Alert variant="success" message={message} />}

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <Input
              label="Search username or email"
              placeholder="alice..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="w-44">
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </Select>
          </div>
          <Button variant="outline" onClick={loadUsers}>
            <Search className="h-3.5 w-3.5" />
            Search
          </Button>
        </div>

        {loading ? (
          <LoadingState label="Loading users..." />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Roles</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Created</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{u.displayName}</p>
                      <p className="font-mono text-[11px] text-slate-500">@{u.username}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{u.email}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {u.roles?.map((r) => (
                          <Badge key={r} variant={r === "ADMIN" ? "emerald" : "indigo"}>
                            {r}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500">
                      {formatUtcTimestamp(u.createdAt)}
                    </td>
                    <td className="space-x-1.5 whitespace-nowrap px-4 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => openRoles(u)}>
                        <UserCog className="h-3.5 w-3.5" />
                        Roles
                      </Button>
                      <Button
                        variant={u.status === "SUSPENDED" ? "secondary" : "danger"}
                        size="sm"
                        onClick={() => handleSuspendToggle(u)}
                      >
                        {u.status === "SUSPENDED" ? (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" /> Restore
                          </>
                        ) : (
                          <>
                            <ShieldBan className="h-3.5 w-3.5" /> Suspend
                          </>
                        )}
                      </Button>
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

      <Modal
        open={Boolean(roleUser)}
        onClose={() => setRoleUser(null)}
        title={`Manage Roles — @${roleUser?.username ?? ""}`}
        subtitle="Changes are audited in identity_audit_logs."
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {(["USER", "DEVELOPER", "ADMIN"] as RoleName[]).map((r) => (
              <label
                key={r}
                className="flex items-center gap-3 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedRoles.includes(r)}
                  onChange={() =>
                    setSelectedRoles((prev) =>
                      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
                    )
                  }
                  className="h-4 w-4 rounded text-indigo-600"
                />
                <span className="font-mono font-medium">{r}</span>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRoleUser(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveRoles}
              loading={savingRoles}
              disabled={selectedRoles.length === 0}
            >
              Update Roles
            </Button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}

export function AdminAccountsSection() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.admin.listAccounts({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        page,
        size: 15,
      });
      setAccounts(res.items);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const performAction = async (acc: Account, action: "freeze" | "unfreeze" | "close") => {
    setError(null);
    setMessage(null);
    try {
      if (action === "freeze") await api.admin.freezeAccount(acc.id);
      else if (action === "unfreeze") await api.admin.unfreezeAccount(acc.id);
      else await api.admin.closeAccount(acc.id);
      setMessage(`Account ${acc.accountNumber} updated (${action}).`);
      await loadAccounts();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Payment Accounts Management"
        subtitle="Inspect all personal and application accounts; freeze, unfreeze, or close accounts"
      />
      <CardBody className="space-y-4">
        <ErrorBanner error={error} />
        {message && <Alert variant="success" message={message} />}

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <Input
              label="Search account number or name"
              placeholder="UM..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="w-40">
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="FROZEN">FROZEN</option>
              <option value="CLOSED">CLOSED</option>
            </Select>
          </div>
          <Button variant="outline" onClick={loadAccounts}>
            <Search className="h-3.5 w-3.5" />
            Search
          </Button>
        </div>

        {loading ? (
          <LoadingState label="Loading platform accounts..." />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Account</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((acc) => (
                  <tr key={acc.id}>
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-slate-900">{acc.accountNumber}</p>
                      <p className="text-[11px] text-slate-500">{acc.accountName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={acc.accountType} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatDecimalString(acc.availableBalance ?? acc.balance, acc.decimalPlaces ?? 2)}{" "}
                      {acc.currencyCode}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={acc.status} />
                    </td>
                    <td className="space-x-1.5 whitespace-nowrap px-4 py-3 text-right">
                      {acc.status === "ACTIVE" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => performAction(acc, "freeze")}
                        >
                          <Snowflake className="h-3.5 w-3.5" />
                          Freeze
                        </Button>
                      )}
                      {acc.status === "FROZEN" && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => performAction(acc, "unfreeze")}
                        >
                          <LockOpen className="h-3.5 w-3.5" />
                          Unfreeze
                        </Button>
                      )}
                      {acc.status !== "CLOSED" && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => performAction(acc, "close")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Close
                        </Button>
                      )}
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
