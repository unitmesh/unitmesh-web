"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CreditCard, Plus, Trash2, Eye, Filter } from "lucide-react";
import { api } from "@/lib/api";
import type { Account, Currency, TransactionRecord } from "@/lib/types";
import { formatDecimalString, formatUtcTimestamp, isZeroDecimal } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { CopyButton, EmptyState, LoadingState } from "@/components/ui/Controls";

function AccountsContent() {
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [currencyFilter, setCurrencyFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  // Create modal
  const [createOpen, setCreateOpen] = useState(searchParams.get("create") === "1");
  const [newName, setNewName] = useState("");
  const [newCurrency, setNewCurrency] = useState("HTS");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<unknown>(null);

  // Detail modal
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [accountTxs, setAccountTxs] = useState<TransactionRecord[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [acctList, currList] = await Promise.all([
        api.accounts.list({
          currency: currencyFilter || undefined,
          status: statusFilter || undefined,
          type: typeFilter || undefined,
        }),
        api.currencies.list(),
      ]);
      setAccounts(acctList ?? []);
      setCurrencies(currList ?? []);
      if (currList?.length && !currList.some((c) => c.code === newCurrency)) {
        setNewCurrency(currList[0].code);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [currencyFilter, statusFilter, typeFilter, newCurrency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const created = await api.accounts.create({
        currencyCode: newCurrency,
        accountName: newName.trim(),
      });
      setCreateOpen(false);
      setNewName("");
      setSuccessMsg(
        `Created ${created.currencyCode} account "${created.accountName}" (${created.accountNumber}).`
      );
      await loadData();
    } catch (err) {
      setCreateError(err);
    } finally {
      setCreating(false);
    }
  };

  const openDetail = async (acc: Account) => {
    setSelectedAccount(acc);
    setAccountTxs([]);
    setLoadingDetail(true);
    try {
      const [fresh, txPage] = await Promise.all([
        api.accounts.get(acc.id),
        api.accounts.transactions(acc.id, { page: 0, size: 10, sort: "createdAt,desc" }),
      ]);
      setSelectedAccount(fresh);
      setAccountTxs(txPage.items ?? []);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCloseAccount = async (acc: Account) => {
    setError(null);
    setSuccessMsg(null);
    setClosingId(acc.id);
    try {
      const closed = await api.accounts.close(acc.id);
      setSuccessMsg(`Account ${closed.accountNumber} has been closed.`);
      if (selectedAccount?.id === acc.id) {
        setSelectedAccount(closed);
      }
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setClosingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Accounts</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage personal and application virtual accounts across supported currencies.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Personal Account
        </Button>
      </div>

      <ErrorBanner error={error} />
      {successMsg && <Alert variant="success" message={successMsg} />}

      {/* Filter Bar */}
      <Card>
        <CardBody className="flex flex-wrap items-end gap-4 py-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            Filters
          </div>
          <div className="w-40">
            <Select
              label="Currency"
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
            >
              <option value="">All currencies</option>
              {currencies.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-36">
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="FROZEN">FROZEN</option>
              <option value="CLOSED">CLOSED</option>
            </Select>
          </div>
          <div className="w-40">
            <Select
              label="Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All types</option>
              <option value="PERSONAL">PERSONAL</option>
              <option value="APPLICATION">APPLICATION</option>
            </Select>
          </div>
          {(currencyFilter || statusFilter || typeFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setCurrencyFilter("");
                setStatusFilter("");
                setTypeFilter("");
              }}
            >
              Clear
            </Button>
          )}
        </CardBody>
      </Card>

      {/* Account List */}
      {loading ? (
        <LoadingState label="Loading virtual accounts..." />
      ) : accounts.length === 0 ? (
        <EmptyState
          title="No accounts found"
          description="Create a new personal virtual account or adjust your filters."
          icon={<CreditCard className="h-5 w-5" />}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Personal Account
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => {
            const bal = acc.availableBalance ?? acc.balance ?? "0";
            const zeroBalance = isZeroDecimal(bal);
            return (
              <Card key={acc.id} className="flex flex-col justify-between">
                <CardBody className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-slate-900">
                        {acc.accountName}
                      </h3>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Badge variant="indigo">{acc.currencyCode}</Badge>
                        <StatusBadge status={acc.accountType} />
                        <StatusBadge status={acc.status} />
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">
                      Available Balance
                    </p>
                    <p className="mt-0.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                      {formatDecimalString(bal, acc.decimalPlaces ?? 2)}{" "}
                      <span className="text-sm font-medium text-slate-500">{acc.currencyCode}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span className="font-mono text-xs text-slate-700">{acc.accountNumber}</span>
                    <CopyButton value={acc.accountNumber} />
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Button variant="outline" size="sm" onClick={() => openDetail(acc)}>
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </Button>
                    {acc.status === "ACTIVE" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!zeroBalance}
                        loading={closingId === acc.id}
                        title={
                          zeroBalance
                            ? "Close zero-balance account"
                            : "Balance must be zero before closing"
                        }
                        onClick={() => handleCloseAccount(acc)}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Close
                      </Button>
                    )}
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Personal Account Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Personal Virtual Account"
        subtitle="Creates a dedicated account number (UM + 10 digits with Luhn check digit) backed by the double-entry ledger."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <ErrorBanner error={createError} />
          <Input
            label="Account Name"
            placeholder="Primary HTS Vault"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <Select
            label="Currency"
            value={newCurrency}
            onChange={(e) => setNewCurrency(e.target.value)}
            required
          >
            {currencies.map((c) => (
              <option key={c.id} value={c.code}>
                {c.code} — {c.name} ({c.currencyType})
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create Account
            </Button>
          </div>
        </form>
      </Modal>

      {/* Account Detail Modal */}
      <Modal
        open={Boolean(selectedAccount)}
        onClose={() => setSelectedAccount(null)}
        title={selectedAccount?.accountName ?? "Account Detail"}
        subtitle={selectedAccount?.accountNumber}
        maxWidth="max-w-2xl"
      >
        {selectedAccount && (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] uppercase text-slate-500">Account Number</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    {selectedAccount.accountNumber}
                  </span>
                  <CopyButton value={selectedAccount.accountNumber} />
                </div>
              </div>
              <div>
                <p className="text-[11px] uppercase text-slate-500">Available Balance</p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {formatDecimalString(
                    selectedAccount.availableBalance ?? selectedAccount.balance,
                    selectedAccount.decimalPlaces ?? 2
                  )}{" "}
                  {selectedAccount.currencyCode}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-slate-500">Account ID (UUID)</p>
                <p className="mt-0.5 truncate font-mono text-xs text-slate-700">
                  {selectedAccount.id}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-slate-500">Status & Type</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <StatusBadge status={selectedAccount.status} />
                  <StatusBadge status={selectedAccount.accountType} />
                </div>
              </div>
              <div>
                <p className="text-[11px] uppercase text-slate-500">Created At</p>
                <p className="mt-0.5 text-xs text-slate-700">
                  {formatUtcTimestamp(selectedAccount.createdAt)}
                </p>
              </div>
              {selectedAccount.projectId && (
                <div>
                  <p className="text-[11px] uppercase text-slate-500">Project ID</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-700">
                    {selectedAccount.projectId}
                  </p>
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Recent Account Transactions
              </h4>
              {loadingDetail ? (
                <LoadingState label="Loading account transactions..." />
              ) : accountTxs.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  No posted transactions on this account yet.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Reference</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                        <th className="px-3 py-2 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {accountTxs.map((tx) => (
                        <tr key={tx.id}>
                          <td className="px-3 py-2 font-mono text-slate-900">{tx.reference}</td>
                          <td className="px-3 py-2">
                            <StatusBadge status={tx.transactionType} />
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-medium tabular-nums">
                            {formatDecimalString(tx.amount, selectedAccount.decimalPlaces ?? 2)}{" "}
                            {tx.currencyCode}
                          </td>
                          <td className="px-3 py-2 text-right text-[11px] text-slate-500">
                            {formatUtcTimestamp(tx.postedAt ?? tx.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function AccountsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading accounts..." />}>
      <AccountsContent />
    </Suspense>
  );
}
