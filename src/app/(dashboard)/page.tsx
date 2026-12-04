"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Plus,
  Send,
  Sparkles,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import type { Account, TransactionRecord } from "@/lib/types";
import { formatDecimalString, formatUtcTimestamp, sumDecimalStrings } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { ErrorBanner } from "@/components/ui/Alert";
import { CopyButton, EmptyState, LoadingState } from "@/components/ui/Controls";

export default function OverviewPage() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recentTx, setRecentTx] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [acctList, txPage] = await Promise.all([
          api.accounts.list(),
          api.transactions.list({ page: 0, size: 8, sort: "createdAt,desc" }),
        ]);
        if (active) {
          setAccounts(acctList ?? []);
          setRecentTx(txPage.items ?? []);
        }
      } catch (err) {
        if (active) setError(err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const balancesByCurrency = useMemo(() => {
    const groups = new Map<
      string,
      { code: string; symbol?: string; decimalPlaces: number; count: number; rawAmounts: string[] }
    >();
    for (const acc of accounts) {
      if (acc.status === "CLOSED") continue;
      const existing = groups.get(acc.currencyCode) ?? {
        code: acc.currencyCode,
        symbol: acc.currencySymbol,
        decimalPlaces: acc.decimalPlaces ?? 2,
        count: 0,
        rawAmounts: [],
      };
      existing.count += 1;
      existing.rawAmounts.push(acc.availableBalance ?? acc.balance ?? "0");
      groups.set(acc.currencyCode, existing);
    }
    return Array.from(groups.values()).map((g) => ({
      ...g,
      total: sumDecimalStrings(g.rawAmounts),
    }));
  }, [accounts]);

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Welcome back, {user?.displayName || user?.username}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time virtual ledger overview across your UnitMesh accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/mint"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-indigo-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Mint
          </Link>
          <Link
            href="/transfer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-slate-800"
          >
            <Send className="h-3.5 w-3.5" />
            Transfer
          </Link>
          <Link
            href="/convert"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Convert
          </Link>
          <Link
            href="/accounts?create=1"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            New Account
          </Link>
        </div>
      </div>

      <ErrorBanner error={error} />

      {loading ? (
        <LoadingState label="Loading portfolio balances and recent ledger activity..." />
      ) : (
        <>
          {/* Total Balances by Currency */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Virtual Balances by Currency
              </h2>
              <span className="text-xs text-slate-500">
                {accounts.filter((a) => a.status !== "CLOSED").length} open account(s)
              </span>
            </div>

            {balancesByCurrency.length === 0 ? (
              <EmptyState
                title="No virtual accounts yet"
                description="Create your first personal virtual account in HTS (Hỗ Trợ Số), UMC, UMX, UMP, UMT, or a custom currency to get started."
                icon={<Wallet className="h-5 w-5" />}
                action={
                  <Link
                    href="/accounts?create=1"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create Virtual Account
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {balancesByCurrency.map((group) => (
                  <Card key={group.code} className="transition-shadow hover:shadow-md">
                    <CardBody className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge variant="indigo">{group.code}</Badge>
                        <span className="text-[11px] text-slate-400">
                          {group.count} {group.count === 1 ? "account" : "accounts"}
                        </span>
                      </div>
                      <div className="pt-1 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                        {group.symbol && group.symbol.length <= 2 ? group.symbol : ""}
                        {formatDecimalString(group.total, group.decimalPlaces)}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Available virtual balance ({group.code})
                      </p>
                    </CardBody>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Accounts & Recent Transactions Grid */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Account Cards */}
            <Card className="lg:col-span-5">
              <CardHeader
                title="Your Accounts"
                subtitle="Personal and application-scoped virtual accounts"
                action={
                  <Link
                    href="/accounts"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    View all <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
              <CardBody className="divide-y divide-slate-100 p-0">
                {accounts.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No accounts to display.
                  </div>
                ) : (
                  accounts.slice(0, 6).map((acc) => (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <CreditCard className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <p className="truncate text-sm font-medium text-slate-900">
                            {acc.accountName}
                          </p>
                          <StatusBadge status={acc.status} />
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-500">
                            {acc.accountNumber}
                          </span>
                          <CopyButton value={acc.accountNumber} className="px-1.5 py-0.5 text-[10px]" />
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatDecimalString(
                            acc.availableBalance ?? acc.balance,
                            acc.decimalPlaces ?? 2
                          )}
                        </div>
                        <div className="text-[11px] font-medium text-slate-500">
                          {acc.currencyCode}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </CardBody>
            </Card>

            {/* Recent Transactions */}
            <Card className="lg:col-span-7">
              <CardHeader
                title="Recent Ledger Activity"
                subtitle="Latest posted mints, transfers, conversions, and adjustments"
                action={
                  <Link
                    href="/transactions"
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Full ledger <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
              <div className="overflow-x-auto">
                {recentTx.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No ledger transactions recorded yet. Try minting virtual units to your account.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Reference</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentTx.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3">
                            <Link
                              href={`/transactions?ref=${encodeURIComponent(tx.reference)}`}
                              className="font-mono font-medium text-indigo-600 hover:underline"
                            >
                              {tx.reference}
                            </Link>
                            {tx.description && (
                              <p className="max-w-[180px] truncate text-[11px] text-slate-500">
                                {tx.description}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={tx.transactionType} />
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {tx.direction === "OUT" ? "-" : tx.direction === "IN" ? "+" : ""}
                            {formatDecimalString(tx.amount, 2)} {tx.currencyCode}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={tx.status} />
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right text-[11px] text-slate-500">
                            {formatUtcTimestamp(tx.postedAt ?? tx.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
