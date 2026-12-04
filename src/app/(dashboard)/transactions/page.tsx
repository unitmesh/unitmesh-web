"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { History, Filter, Eye } from "lucide-react";
import { api } from "@/lib/api";
import type { Currency, TransactionRecord } from "@/lib/types";
import { formatDecimalString, formatUtcTimestamp } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { ErrorBanner } from "@/components/ui/Alert";
import { CopyButton, EmptyState, LoadingState, Pagination } from "@/components/ui/Controls";

function TransactionsContent() {
  const searchParams = useSearchParams();
  const initialRef = searchParams.get("ref");

  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [items, setItems] = useState<TransactionRecord[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Filters
  const [currency, setCurrency] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [direction, setDirection] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Detail modal
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [loadingTx, setLoadingTx] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [txPage, currList] = await Promise.all([
        api.transactions.list({
          currency: currency || undefined,
          type: type || undefined,
          status: status || undefined,
          direction: direction || undefined,
          from: fromDate ? new Date(`${fromDate}T00:00:00Z`).toISOString() : undefined,
          to: toDate ? new Date(`${toDate}T23:59:59Z`).toISOString() : undefined,
          page,
          size: 20,
          sort: "createdAt,desc",
        }),
        currencies.length ? Promise.resolve(currencies) : api.currencies.list().catch(() => []),
      ]);
      setItems(txPage.items);
      setTotalPages(txPage.totalPages);
      setTotalElements(txPage.totalElements);
      if (!currencies.length && currList) {
        setCurrencies(currList);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [currency, type, status, direction, fromDate, toDate, page, currencies]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const openTxDetail = useCallback(async (ref: string, fallback?: TransactionRecord) => {
    setSelectedTx(fallback ?? null);
    setLoadingTx(true);
    try {
      const full = await api.transactions.getByReference(ref);
      setSelectedTx(full);
    } catch (err) {
      if (!fallback) setError(err);
    } finally {
      setLoadingTx(false);
    }
  }, []);

  useEffect(() => {
    if (initialRef) {
      openTxDetail(initialRef);
    }
  }, [initialRef, openTxDetail]);

  const resetFilters = () => {
    setCurrency("");
    setType("");
    setStatus("");
    setDirection("");
    setFromDate("");
    setToDate("");
    setPage(0);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Transactions</h1>
        <p className="mt-1 text-sm text-slate-500">
          Complete immutable history of mints, transfers, conversions, burns, and reversals.
        </p>
      </div>

      <ErrorBanner error={error} />

      {/* Filters */}
      <Card>
        <CardBody className="space-y-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Filter className="h-3.5 w-3.5" />
              Filter Ledger History
            </div>
            {(currency || type || status || direction || fromDate || toDate) && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Reset all
              </Button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <Select
              label="Currency"
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All</option>
              {currencies.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code}
                </option>
              ))}
            </Select>

            <Select
              label="Type"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All types</option>
              <option value="MINT">MINT</option>
              <option value="TRANSFER">TRANSFER</option>
              <option value="CURRENCY_CONVERSION">CURRENCY_CONVERSION</option>
              <option value="BURN">BURN</option>
              <option value="REVERSAL">REVERSAL</option>
              <option value="ADJUSTMENT">ADJUSTMENT</option>
            </Select>

            <Select
              label="Status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All statuses</option>
              <option value="POSTED">POSTED</option>
              <option value="PENDING">PENDING</option>
              <option value="FAILED">FAILED</option>
              <option value="REVERSED">REVERSED</option>
            </Select>

            <Select
              label="Direction"
              value={direction}
              onChange={(e) => {
                setDirection(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All</option>
              <option value="IN">Incoming (IN)</option>
              <option value="OUT">Outgoing (OUT)</option>
            </Select>

            <Input
              label="From (UTC)"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(0);
              }}
            />

            <Input
              label="To (UTC)"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(0);
              }}
            />
          </div>
        </CardBody>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader
          title="Transaction History"
          subtitle="Click any transaction row to inspect counterparty details, rate versions, entries, and metadata"
        />
        {loading ? (
          <LoadingState label="Querying ledger transactions..." />
        ) : items.length === 0 ? (
          <CardBody>
            <EmptyState
              title="No matching transactions"
              description="No ledger records matched your active filters."
              icon={<History className="h-5 w-5" />}
            />
          </CardBody>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Counterparty / Description</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Posted At</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((tx) => (
                    <tr
                      key={tx.id}
                      onClick={() => openTxDetail(tx.reference, tx)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono font-medium text-indigo-700">
                        {tx.reference}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusBadge status={tx.transactionType} />
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {tx.description ||
                            (tx.receiverAccountNumber
                              ? `To ${tx.receiverAccountNumber}`
                              : tx.senderAccountNumber
                                ? `From ${tx.senderAccountNumber}`
                                : "Ledger entry")}
                        </p>
                        {(tx.senderUsername || tx.receiverUsername) && (
                          <p className="text-[11px] text-slate-500">
                            {tx.senderUsername ? `@${tx.senderUsername}` : ""}
                            {tx.senderUsername && tx.receiverUsername ? " → " : ""}
                            {tx.receiverUsername ? `@${tx.receiverUsername}` : ""}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {tx.direction === "OUT" ? "-" : tx.direction === "IN" ? "+" : ""}
                        {formatDecimalString(tx.amount, 2)} {tx.currencyCode}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-[11px] text-slate-500">
                        {formatUtcTimestamp(tx.postedAt ?? tx.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTxDetail(tx.reference, tx);
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              totalElements={totalElements}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Transaction Detail Modal */}
      <Modal
        open={Boolean(selectedTx) || loadingTx}
        onClose={() => setSelectedTx(null)}
        title="Transaction Detail"
        subtitle={selectedTx?.reference}
        maxWidth="max-w-2xl"
      >
        {loadingTx && !selectedTx ? (
          <LoadingState label="Loading transaction detail..." />
        ) : (
          selectedTx && (
            <div className="space-y-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <p className="text-[11px] uppercase text-slate-500">Reference</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900">
                      {selectedTx.reference}
                    </span>
                    <CopyButton value={selectedTx.reference} />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={selectedTx.transactionType} />
                  <StatusBadge status={selectedTx.status} />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] uppercase text-slate-500">Amount</p>
                  <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {formatDecimalString(selectedTx.amount, 2)} {selectedTx.currencyCode}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] uppercase text-slate-500">Posted At</p>
                  <p className="mt-1 text-sm text-slate-800">
                    {formatUtcTimestamp(selectedTx.postedAt ?? selectedTx.createdAt)}
                  </p>
                </div>
                {(selectedTx.senderAccountNumber || selectedTx.senderUsername) && (
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-[11px] uppercase text-slate-500">Sender (Public Info)</p>
                    <p className="mt-1 font-mono text-slate-900">
                      {selectedTx.senderAccountNumber ?? "—"}
                    </p>
                    {selectedTx.senderUsername && (
                      <p className="text-slate-500">
                        {selectedTx.senderDisplayName} (@{selectedTx.senderUsername})
                      </p>
                    )}
                  </div>
                )}
                {(selectedTx.receiverAccountNumber || selectedTx.receiverUsername) && (
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-[11px] uppercase text-slate-500">Receiver (Public Info)</p>
                    <p className="mt-1 font-mono text-slate-900">
                      {selectedTx.receiverAccountNumber ?? "—"}
                    </p>
                    {selectedTx.receiverUsername && (
                      <p className="text-slate-500">
                        {selectedTx.receiverDisplayName} (@{selectedTx.receiverUsername})
                      </p>
                    )}
                  </div>
                )}
              </div>

              {selectedTx.rate && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3.5">
                  <p className="font-semibold text-indigo-950">FX Conversion Snapshot</p>
                  <p className="mt-1 font-mono text-indigo-900">
                    {selectedTx.sourceAmount} {selectedTx.sourceCurrencyCode} →{" "}
                    {selectedTx.targetAmount} {selectedTx.targetCurrencyCode} @ rate{" "}
                    {selectedTx.rate} (v{selectedTx.rateVersion}, {selectedTx.roundingMethod || "HALF_UP"})
                  </p>
                </div>
              )}

              {selectedTx.description && (
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Description</p>
                  <p className="mt-1 rounded-lg bg-slate-50 p-3 text-slate-800">
                    {selectedTx.description}
                  </p>
                </div>
              )}

              {selectedTx.entries && selectedTx.entries.length > 0 && (
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase text-slate-500">
                    Double-Entry Ledger Legs
                  </p>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Ledger Account</th>
                          <th className="px-3 py-2">Entry</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedTx.entries.map((entry) => (
                          <tr key={entry.id}>
                            <td className="px-3 py-2 font-mono text-slate-700">
                              {entry.accountNumber ||
                                entry.systemAccountType ||
                                entry.ledgerAccountId}
                            </td>
                            <td className="px-3 py-2">
                              <Badge variant={entry.entryType === "CREDIT" ? "emerald" : "rose"}>
                                {entry.entryType}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-medium tabular-nums">
                              {formatDecimalString(entry.amount, 4)}{" "}
                              {entry.currencyCode ?? selectedTx.currencyCode}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {selectedTx.metadata && Object.keys(selectedTx.metadata).length > 0 && (
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase text-slate-500">Metadata</p>
                  <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                    {JSON.stringify(selectedTx.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )
        )}
      </Modal>
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading transaction ledger..." />}>
      <TransactionsContent />
    </Suspense>
  );
}
