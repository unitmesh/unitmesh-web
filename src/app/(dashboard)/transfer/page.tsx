"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Send, Search, Users, CheckCircle2, ArrowRight } from "lucide-react";
import { api, ApiClientError } from "@/lib/api";
import { generateUuid } from "@/lib/auth-storage";
import type {
  Account,
  PublicUserLookup,
  TransferRecipientCandidate,
  TransferResponse,
} from "@/lib/types";
import { formatDecimalString, isValidDecimalInput } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { EmptyState, LoadingState } from "@/components/ui/Controls";

export default function TransferPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromAccountId, setFromAccountId] = useState("");
  const [recipientMode, setRecipientMode] = useState<"account" | "username">("account");
  const [toAccountNumber, setToAccountNumber] = useState("");
  const [toUsername, setToUsername] = useState("");
  const [lookedUpUser, setLookedUpUser] = useState<PublicUserLookup | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateUuid());
  const [submitting, setSubmitting] = useState(false);

  // Ambiguous recipient picker (when backend returns AMBIGUOUS_RECIPIENT)
  const [ambiguousCandidates, setAmbiguousCandidates] = useState<TransferRecipientCandidate[]>([]);
  const [receipt, setReceipt] = useState<TransferResponse | null>(null);
  const [error, setError] = useState<unknown>(null);

  const sourceAccount = useMemo(
    () => accounts.find((a) => a.id === fromAccountId) ?? null,
    [accounts, fromAccountId]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const list = await api.accounts.list({ status: "ACTIVE" });
        if (active) {
          setAccounts(list ?? []);
          if (list?.length) setFromAccountId(list[0].id);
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

  const handleLookupUsername = async () => {
    if (!toUsername.trim()) return;
    setLookupLoading(true);
    setLookedUpUser(null);
    setError(null);
    try {
      const user = await api.users.lookupByUsername(toUsername.trim());
      setLookedUpUser(user);
    } catch (err) {
      setError(err);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setReceipt(null);
    setAmbiguousCandidates([]);
    if (!sourceAccount) return;

    const maxDec = sourceAccount.decimalPlaces ?? 18;
    if (!isValidDecimalInput(amount, maxDec)) {
      setError(
        new Error(
          `Enter a positive decimal string with at most ${maxDec} decimal places for ${sourceAccount.currencyCode}.`
        )
      );
      return;
    }

    if (recipientMode === "account" && !toAccountNumber.trim()) {
      setError(new Error("Recipient account number (UM...) is required."));
      return;
    }
    if (recipientMode === "username" && !toUsername.trim()) {
      setError(new Error("Recipient username is required."));
      return;
    }

    setIdempotencyKey(generateUuid());
    setConfirmStep(true);
  };

  const executeTransfer = async (overrideAccountNumber?: string) => {
    if (!sourceAccount) return;
    setError(null);
    setSubmitting(true);
    try {
      const targetAccNum =
        overrideAccountNumber ?? (recipientMode === "account" ? toAccountNumber.trim() : undefined);
      const targetUser =
        !targetAccNum && recipientMode === "username" ? toUsername.trim() : undefined;

      const res = await api.transfers.execute(
        {
          fromAccountId: sourceAccount.id,
          toAccountNumber: targetAccNum ?? null,
          toUsername: targetUser ?? null,
          amount: amount.trim(),
          currency: sourceAccount.currencyCode,
          description: description.trim() || undefined,
        },
        overrideAccountNumber ? generateUuid() : idempotencyKey
      );

      setReceipt(res);
      setConfirmStep(false);
      setAmbiguousCandidates([]);
      setAmount("");
      setDescription("");
      setToAccountNumber("");
      setToUsername("");
      setLookedUpUser(null);

      const updated = await api.accounts.list({ status: "ACTIVE" });
      setAccounts(updated ?? []);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "AMBIGUOUS_RECIPIENT") {
        const candidates = extractCandidates(err.details);
        if (candidates.length > 0) {
          setAmbiguousCandidates(candidates);
        }
      }
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Transfer Virtual Units</h1>
        <p className="mt-1 text-sm text-slate-500">
          Same-currency peer-to-peer and account-to-account transfers posted atomically with no
          overdrafts.
        </p>
      </div>

      <ErrorBanner error={error} />

      {receipt && (
        <Alert
          variant="success"
          title="Transfer posted"
          message={`Sent ${formatDecimalString(receipt.amount)} ${receipt.currencyCode} to ${receipt.toAccountNumber} · Reference ${receipt.reference}`}
        />
      )}

      {/* Ambiguous Recipient Picker */}
      {ambiguousCandidates.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/40">
          <CardHeader
            title="Select Specific Recipient Account"
            subtitle="The recipient username owns multiple active accounts in this currency. Pick the exact destination account to complete the transfer."
          />
          <CardBody className="grid gap-3 sm:grid-cols-2">
            {ambiguousCandidates.map((cand) => (
              <div
                key={cand.accountNumber}
                className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {cand.accountName || cand.accountNumber}
                  </p>
                  <p className="font-mono text-xs text-slate-500">
                    {cand.accountNumber} · {cand.currencyCode}
                  </p>
                </div>
                <Button
                  size="sm"
                  loading={submitting}
                  onClick={() => {
                    setRecipientMode("account");
                    setToAccountNumber(cand.accountNumber);
                    executeTransfer(cand.accountNumber);
                  }}
                >
                  Send here <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {loading ? (
        <LoadingState label="Loading your accounts..." />
      ) : accounts.length === 0 ? (
        <EmptyState
          title="No active source accounts"
          description="Create and fund a virtual account before initiating a transfer."
          icon={<Send className="h-5 w-5" />}
        />
      ) : (
        <Card className="max-w-2xl">
          <CardHeader
            title="Transfer Details"
            subtitle="Source and destination accounts must share the same currency. Use Convert first for cross-currency transfers."
          />
          <CardBody>
            {confirmStep && sourceAccount ? (
              <div className="space-y-5">
                <Alert
                  variant="info"
                  title="Confirm Ledger Transfer"
                  message="Posted transfers are immutable. Verify recipient details before submitting."
                />

                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">From Account</span>
                    <span className="font-medium text-slate-900">
                      {sourceAccount.accountName} ({sourceAccount.accountNumber})
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Recipient</span>
                    <span className="font-mono font-medium text-slate-900">
                      {recipientMode === "account" ? toAccountNumber.trim() : `@${toUsername.trim()}`}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Amount</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatDecimalString(amount, sourceAccount.decimalPlaces ?? 2)}{" "}
                      {sourceAccount.currencyCode}
                    </span>
                  </div>
                  {description && (
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">Memo</span>
                      <span className="text-slate-800">{description}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-xs">
                    <span className="text-slate-500">Idempotency-Key</span>
                    <span className="font-mono text-slate-600">{idempotencyKey}</span>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setConfirmStep(false)}
                    disabled={submitting}
                  >
                    Edit
                  </Button>
                  <Button onClick={() => executeTransfer()} loading={submitting}>
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Transfer
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleReview} className="space-y-5">
                <Select
                  label="Source Account"
                  value={fromAccountId}
                  onChange={(e) => setFromAccountId(e.target.value)}
                  required
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountName} ({acc.accountNumber}) — Avail:{" "}
                      {formatDecimalString(acc.availableBalance ?? acc.balance, acc.decimalPlaces ?? 2)}{" "}
                      {acc.currencyCode}
                    </option>
                  ))}
                </Select>

                {/* Recipient Mode Toggle */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Recipient Identifier
                  </label>
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setRecipientMode("account")}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        recipientMode === "account"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Account Number (UM...)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecipientMode("username")}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        recipientMode === "username"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Username (@handle)
                    </button>
                  </div>
                </div>

                {recipientMode === "account" ? (
                  <Input
                    label="Recipient Account Number"
                    placeholder="UM1234567890"
                    helper="12-character public account identifier starting with UM."
                    value={toAccountNumber}
                    onChange={(e) => setToAccountNumber(e.target.value)}
                    required
                  />
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <Input
                          label="Recipient Username"
                          placeholder="bob"
                          value={toUsername}
                          onChange={(e) => {
                            setToUsername(e.target.value);
                            setLookedUpUser(null);
                          }}
                          required
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        loading={lookupLoading}
                        onClick={handleLookupUsername}
                      >
                        <Search className="h-3.5 w-3.5" />
                        Verify
                      </Button>
                    </div>
                    {lookedUpUser && (
                      <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
                        <div className="flex items-center gap-2">
                          <Users className="h-3.5 w-3.5 text-emerald-700" />
                          <span className="font-medium text-emerald-950">
                            {lookedUpUser.displayName}
                          </span>
                          <span className="font-mono text-emerald-700">@{lookedUpUser.username}</span>
                        </div>
                        <Badge variant="emerald">{lookedUpUser.status}</Badge>
                      </div>
                    )}
                  </div>
                )}

                <Input
                  label={`Amount (${sourceAccount?.currencyCode ?? ""})`}
                  type="text"
                  inputMode="decimal"
                  placeholder="250.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />

                <Input
                  label="Description / Memo (optional)"
                  placeholder="Invoice #1042 virtual settlement"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />

                <div className="flex justify-end pt-2">
                  <Button type="submit">
                    <Send className="h-4 w-4" />
                    Review Transfer
                  </Button>
                </div>
              </form>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}

function extractCandidates(
  details?: Record<string, unknown> | null
): TransferRecipientCandidate[] {
  if (!details) return [];
  const raw =
    (details.accounts as unknown) ??
    (details.candidates as unknown) ??
    (details.recipientAccounts as unknown);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      accountId: typeof item.accountId === "string" ? item.accountId : (item.id as string | undefined),
      accountNumber: String(item.accountNumber ?? ""),
      accountName: typeof item.accountName === "string" ? item.accountName : undefined,
      currencyCode: String(item.currencyCode ?? ""),
    }))
    .filter((c) => c.accountNumber.length > 0);
}
