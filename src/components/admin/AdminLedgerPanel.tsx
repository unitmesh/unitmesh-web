"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookCheck, Eye, RotateCcw, Scale, Wrench } from "lucide-react";
import { api } from "@/lib/api";
import { generateUuid } from "@/lib/auth-storage";
import type {
  LedgerEntry,
  ProjectionRebuildReport,
  TransactionRecord,
} from "@/lib/types";
import { formatDecimalString, formatUtcTimestamp } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { LoadingState, Pagination } from "@/components/ui/Controls";

export function AdminLedgerPanel() {
  const [txs, setTxs] = useState<TransactionRecord[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [typeFilter, setTypeFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Entries inspection modal
  const [inspectTx, setInspectTx] = useState<TransactionRecord | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);

  // Reversal modal
  const [reverseTx, setReverseTx] = useState<TransactionRecord | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reversing, setReversing] = useState(false);

  // Adjustment modal
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjAccountId, setAdjAccountId] = useState("");
  const [adjDirection, setAdjDirection] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [submittingAdj, setSubmittingAdj] = useState(false);

  // Projection drift check / repair
  const [driftReport, setDriftReport] = useState<ProjectionRebuildReport | null>(null);
  const [runningDrift, setRunningDrift] = useState(false);
  const [repairReason, setRepairReason] = useState("");

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.admin.listLedgerTransactions({
        type: typeFilter || undefined,
        page,
        size: 15,
      });
      setTxs(res.items);
      setTotalPages(res.totalPages);
      setTotalElements(res.totalElements);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, page]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const openEntries = async (tx: TransactionRecord) => {
    setInspectTx(tx);
    setEntries([]);
    setLoadingEntries(true);
    try {
      const list = await api.admin.getLedgerEntries(tx.id);
      setEntries(list ?? []);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingEntries(false);
    }
  };

  const handleReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTx || !reverseReason.trim()) return;
    setReversing(true);
    setError(null);
    try {
      const res = await api.admin.reverseTransaction(
        reverseTx.id,
        reverseReason.trim(),
        generateUuid()
      );
      setMessage(
        `Posted REVERSAL transaction (${res.reference}) for original ${reverseTx.reference}.`
      );
      setReverseTx(null);
      setReverseReason("");
      await loadLedger();
    } catch (err) {
      setError(err);
    } finally {
      setReversing(false);
    }
  };

  const handleAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAdj(true);
    setError(null);
    try {
      const res = await api.admin.createAdjustment(
        {
          accountId: adjAccountId.trim(),
          direction: adjDirection,
          amount: adjAmount.trim(),
          reason: adjReason.trim(),
        },
        generateUuid()
      );
      setMessage(`Posted ADJUSTMENT transaction (${res.reference}).`);
      setAdjOpen(false);
      setAdjAccountId("");
      setAdjAmount("");
      setAdjReason("");
      await loadLedger();
    } catch (err) {
      setError(err);
    } finally {
      setSubmittingAdj(false);
    }
  };

  const handleProjectionCheck = async (repair: boolean) => {
    if (repair && !repairReason.trim()) {
      setError(new Error("An audit reason is mandatory when repairing balance projections."));
      return;
    }
    setRunningDrift(true);
    setError(null);
    try {
      const report = await api.admin.rebuildProjections({
        repair,
        reason: repair ? repairReason.trim() : undefined,
      });
      setDriftReport(report);
      setMessage(
        repair
          ? `Projection repair completed. Checked ${report.checkedAccounts} accounts; repaired ${report.repairedAccounts ?? report.driftedAccounts}.`
          : `Dry-run completed. Checked ${report.checkedAccounts} accounts; detected ${report.driftedAccounts} drift(s).`
      );
    } catch (err) {
      setError(err);
    } finally {
      setRunningDrift(false);
    }
  };

  return (
    <div className="space-y-6">
      <ErrorBanner error={error} />
      {message && <Alert variant="success" message={message} />}

      {/* Projection Drift & Maintenance Card */}
      <Card>
        <CardHeader
          title="Balance Projection Integrity & Drift Check"
          subtitle="Recomputes balances from immutable ledger_entries and compares against cached account_balances projections"
          action={
            <Button
              variant="outline"
              size="sm"
              loading={runningDrift}
              onClick={() => handleProjectionCheck(false)}
            >
              <BookCheck className="h-3.5 w-3.5" />
              Run Dry-Run Check
            </Button>
          }
        />
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[260px] flex-1">
              <Input
                label="Audit Reason (required only for repair)"
                placeholder="Incident #42 projection resync after maintenance"
                value={repairReason}
                onChange={(e) => setRepairReason(e.target.value)}
              />
            </div>
            <Button
              variant="danger"
              size="sm"
              loading={runningDrift}
              onClick={() => handleProjectionCheck(true)}
            >
              <Wrench className="h-3.5 w-3.5" />
              Repair Projections
            </Button>
          </div>

          {driftReport && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex flex-wrap gap-4">
                <span>
                  Checked: <strong>{driftReport.checkedAccounts}</strong>
                </span>
                <span>
                  Drifted:{" "}
                  <strong
                    className={
                      driftReport.driftedAccounts > 0 ? "text-rose-700" : "text-emerald-700"
                    }
                  >
                    {driftReport.driftedAccounts}
                  </strong>
                </span>
                <Badge variant={driftReport.repaired ? "emerald" : "indigo"}>
                  {driftReport.repaired ? "REPAIRED" : "DRY RUN"}
                </Badge>
              </div>
              {driftReport.drifts?.length > 0 && (
                <div className="mt-2 overflow-x-auto rounded border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Account</th>
                        <th className="px-3 py-2 text-right">Projected</th>
                        <th className="px-3 py-2 text-right">Ledger Truth</th>
                        <th className="px-3 py-2 text-right">Drift</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {driftReport.drifts.map((d) => (
                        <tr key={d.accountId}>
                          <td className="px-3 py-2">{d.accountNumber || d.accountId}</td>
                          <td className="px-3 py-2 text-right">{d.projectedBalance}</td>
                          <td className="px-3 py-2 text-right">{d.ledgerBalance}</td>
                          <td className="px-3 py-2 text-right text-rose-700">{d.drift}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Ledger Transactions Browser */}
      <Card>
        <CardHeader
          title="Double-Entry Ledger Transactions"
          subtitle="Posted entries are immutable. Use REVERSAL or ADJUSTMENT transactions with mandatory audit reasons."
          action={
            <div className="flex items-center gap-2">
              <Select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(0);
                }}
                className="w-44"
              >
                <option value="">All types</option>
                <option value="MINT">MINT</option>
                <option value="TRANSFER">TRANSFER</option>
                <option value="CURRENCY_CONVERSION">CURRENCY_CONVERSION</option>
                <option value="BURN">BURN</option>
                <option value="REVERSAL">REVERSAL</option>
                <option value="ADJUSTMENT">ADJUSTMENT</option>
              </Select>
              <Button size="sm" onClick={() => setAdjOpen(true)}>
                <Scale className="h-3.5 w-3.5" />
                Post Adjustment
              </Button>
            </div>
          }
        />

        {loading ? (
          <LoadingState label="Loading ledger transactions..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Posted At</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {txs.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-5 py-3">
                      <p className="font-mono font-semibold text-slate-900">{tx.reference}</p>
                      {tx.description && (
                        <p className="max-w-[220px] truncate text-[11px] text-slate-500">
                          {tx.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={tx.transactionType} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatDecimalString(tx.amount)} {tx.currencyCode}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500">
                      {formatUtcTimestamp(tx.postedAt ?? tx.createdAt)}
                    </td>
                    <td className="space-x-1.5 whitespace-nowrap px-5 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => openEntries(tx)}>
                        <Eye className="h-3.5 w-3.5" />
                        Entries
                      </Button>
                      {tx.status === "POSTED" && tx.transactionType !== "REVERSAL" && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setReverseTx(tx);
                            setReverseReason("");
                          }}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reverse
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
        />
      </Card>

      {/* Double-Entry Legs Modal */}
      <Modal
        open={Boolean(inspectTx)}
        onClose={() => setInspectTx(null)}
        title={`Ledger Entries — ${inspectTx?.reference ?? ""}`}
        subtitle="Every posted transaction balances sum(DEBIT) = sum(CREDIT) per currency."
        maxWidth="max-w-2xl"
      >
        {loadingEntries ? (
          <LoadingState label="Loading double-entry legs..." />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Ledger Account</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                  <th className="px-3 py-2 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-3 py-2.5 font-mono text-slate-800">
                      {entry.accountNumber || entry.systemAccountType || entry.ledgerAccountId}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={entry.entryType === "CREDIT" ? "emerald" : "rose"}>
                        {entry.entryType}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatDecimalString(entry.amount, 4)}{" "}
                      {entry.currencyCode ?? inspectTx?.currencyCode}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[11px] text-slate-500">
                      {formatUtcTimestamp(entry.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Reversal Modal */}
      <Modal
        open={Boolean(reverseTx)}
        onClose={() => setReverseTx(null)}
        title={`Reverse Transaction ${reverseTx?.reference ?? ""}`}
        subtitle="Creates exact inverse ledger entries referencing the original transaction. Requires an audit reason and Idempotency-Key."
      >
        <form onSubmit={handleReverse} className="space-y-4">
          <Textarea
            label="Mandatory Audit Reason"
            rows={3}
            placeholder="Duplicate settlement authorized by operator ticket #881"
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReverseTx(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={reversing}>
              Post Reversal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Adjustment Modal */}
      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Post Admin Ledger Adjustment"
        subtitle="Creates a balanced ADJUSTMENT transaction against the system ADJUSTMENT ledger account."
      >
        <form onSubmit={handleAdjustment} className="space-y-4">
          <Input
            label="Target Account UUID"
            placeholder="account-uuid"
            value={adjAccountId}
            onChange={(e) => setAdjAccountId(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Direction"
              value={adjDirection}
              onChange={(e) => setAdjDirection(e.target.value as "CREDIT" | "DEBIT")}
            >
              <option value="CREDIT">CREDIT (increase balance)</option>
              <option value="DEBIT">DEBIT (decrease balance)</option>
            </Select>
            <Input
              label="Amount (decimal string)"
              type="text"
              inputMode="decimal"
              placeholder="100.00"
              value={adjAmount}
              onChange={(e) => setAdjAmount(e.target.value)}
              required
            />
          </div>
          <Textarea
            label="Mandatory Audit Reason"
            rows={3}
            placeholder="Manual virtual reconciliation for sandbox migration"
            value={adjReason}
            onChange={(e) => setAdjReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAdjOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submittingAdj}>
              Post Adjustment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
