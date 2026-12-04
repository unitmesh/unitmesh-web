"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Sparkles, ShieldCheck, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";
import { generateUuid } from "@/lib/auth-storage";
import type { Account, MintLimitsResponse, MintResponse } from "@/lib/types";
import { formatDecimalString, isValidDecimalInput } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { EmptyState, LoadingState } from "@/components/ui/Controls";

export default function MintPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [limits, setLimits] = useState<MintLimitsResponse | null>(null);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingLimits, setLoadingLimits] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateUuid());
  const [receipt, setReceipt] = useState<MintResponse | null>(null);
  const [error, setError] = useState<unknown>(null);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) ?? null,
    [accounts, selectedAccountId]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingAccounts(true);
      try {
        const list = await api.accounts.list({ status: "ACTIVE" });
        if (active) {
          setAccounts(list ?? []);
          if (list?.length) {
            setSelectedAccountId(list[0].id);
          }
        }
      } catch (err) {
        if (active) setError(err);
      } finally {
        if (active) setLoadingAccounts(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedAccountId) {
      setLimits(null);
      return;
    }
    let active = true;
    (async () => {
      setLoadingLimits(true);
      try {
        const lim = await api.mint.getLimits(selectedAccountId);
        if (active) setLimits(lim);
      } catch {
        if (active) setLimits(null);
      } finally {
        if (active) setLoadingLimits(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedAccountId]);

  const handlePrepare = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setReceipt(null);
    if (!selectedAccount) return;
    const maxDec = selectedAccount.decimalPlaces ?? 18;
    if (!isValidDecimalInput(amount, maxDec)) {
      setError(
        new Error(
          `Enter a positive decimal string with at most ${maxDec} fractional digits for ${selectedAccount.currencyCode}.`
        )
      );
      return;
    }
    setIdempotencyKey(generateUuid());
    setConfirmStep(true);
  };

  const handleConfirmMint = async () => {
    if (!selectedAccount) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.mint.execute(
        {
          accountId: selectedAccount.id,
          amount: amount.trim(),
          description: description.trim() || undefined,
        },
        idempotencyKey
      );
      setReceipt(res);
      setConfirmStep(false);
      setAmount("");
      setDescription("");
      // Refresh accounts & limits
      const [updatedAccounts, updatedLimits] = await Promise.all([
        api.accounts.list({ status: "ACTIVE" }),
        api.mint.getLimits(selectedAccount.id).catch(() => null),
      ]);
      setAccounts(updatedAccounts ?? []);
      if (updatedLimits) setLimits(updatedLimits);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Mint Virtual Money</h1>
        <p className="mt-1 text-sm text-slate-500">
          Issue new non-redeemable virtual units directly into an account you own via the System
          Issuance ledger account.
        </p>
      </div>

      <ErrorBanner error={error} />

      {receipt && (
        <Alert
          variant="success"
          title="Virtual units minted successfully"
          message={`Minted ${formatDecimalString(receipt.amount)} ${receipt.currencyCode} · Reference ${receipt.reference}${receipt.newBalance || receipt.availableBalance ? ` · New balance: ${formatDecimalString(receipt.newBalance ?? receipt.availableBalance)} ${receipt.currencyCode}` : ""}`}
        />
      )}

      {loadingAccounts ? (
        <LoadingState label="Loading eligible accounts..." />
      ) : accounts.length === 0 ? (
        <EmptyState
          title="No active accounts available"
          description="Create an active virtual account first before minting virtual units."
          icon={<Sparkles className="h-5 w-5" />}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Mint Form */}
          <Card className="lg:col-span-7">
            <CardHeader
              title="Mint Issuance Request"
              subtitle="Posted atomically as DEBIT ISSUANCE / CREDIT ACCOUNT with Idempotency-Key protection"
            />
            <CardBody>
              {confirmStep && selectedAccount ? (
                <div className="space-y-5">
                  <Alert
                    variant="info"
                    title="Confirm Virtual Issuance"
                    message="Review the ledger entry details before executing. Retrying this confirmation uses the same Idempotency-Key to prevent duplicate issuance."
                  />
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Destination Account</span>
                      <span className="font-medium text-slate-900">
                        {selectedAccount.accountName} ({selectedAccount.accountNumber})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Mint Amount</span>
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                        +{formatDecimalString(amount, selectedAccount.decimalPlaces ?? 2)}{" "}
                        {selectedAccount.currencyCode}
                      </span>
                    </div>
                    {description && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Description</span>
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
                      Back
                    </Button>
                    <Button onClick={handleConfirmMint} loading={submitting}>
                      <CheckCircle2 className="h-4 w-4" />
                      Confirm & Post Mint
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handlePrepare} className="space-y-4">
                  <Select
                    label="Target Account"
                    value={selectedAccountId}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    required
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.accountName} ({acc.accountNumber}) —{" "}
                        {formatDecimalString(acc.availableBalance ?? acc.balance, acc.decimalPlaces ?? 2)}{" "}
                        {acc.currencyCode}
                      </option>
                    ))}
                  </Select>

                  <Input
                    label={`Amount (${selectedAccount?.currencyCode ?? "Units"})`}
                    type="text"
                    inputMode="decimal"
                    placeholder="1000.00"
                    helper={`Plain decimal string (max ${selectedAccount?.decimalPlaces ?? 2} decimal places). Never rounded silently.`}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />

                  <Input
                    label="Description (optional)"
                    placeholder="Initial sandbox liquidity"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />

                  <div className="flex justify-end pt-2">
                    <Button type="submit">
                      <Sparkles className="h-4 w-4" />
                      Review Mint
                    </Button>
                  </div>
                </form>
              )}
            </CardBody>
          </Card>

          {/* Applicable Minting Policy Limits */}
          <Card className="lg:col-span-5">
            <CardHeader
              title="Applicable Minting Limits"
              subtitle="Live policy limits from Payment Service (/api/v1/mint/limits)"
              action={
                limits?.unlimited ? (
                  <Badge variant="emerald">UNLIMITED</Badge>
                ) : (
                  <Badge variant="indigo">POLICY ENFORCED</Badge>
                )
              }
            />
            <CardBody className="space-y-4">
              {loadingLimits ? (
                <LoadingState label="Checking minting policies..." />
              ) : !limits ? (
                <p className="text-xs text-slate-500">
                  Select an account to inspect applicable per-transaction, daily, monthly, and max
                  supply caps.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
                    <span className="text-slate-600">Per-Transaction Cap</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {limits.unlimited || !limits.perTransactionLimit
                        ? "Unlimited"
                        : `${formatDecimalString(limits.perTransactionLimit)} ${limits.currencyCode}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
                    <span className="text-slate-600">Daily Limit / Remaining</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {limits.dailyLimit
                        ? `${formatDecimalString(limits.dailyRemaining ?? limits.dailyLimit)} / ${formatDecimalString(limits.dailyLimit)} ${limits.currencyCode}`
                        : "No daily cap"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
                    <span className="text-slate-600">Monthly Limit / Remaining</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {limits.monthlyLimit
                        ? `${formatDecimalString(limits.monthlyRemaining ?? limits.monthlyLimit)} / ${formatDecimalString(limits.monthlyLimit)} ${limits.currencyCode}`
                        : "No monthly cap"}
                    </span>
                  </div>
                  {limits.maxSupply && (
                    <div className="flex items-center justify-between rounded-lg bg-indigo-50/70 px-3.5 py-2.5">
                      <span className="text-indigo-800">Custom Currency Max Supply</span>
                      <span className="font-mono font-semibold text-indigo-950 tabular-nums">
                        {formatDecimalString(limits.currentSupply ?? "0")} /{" "}
                        {formatDecimalString(limits.maxSupply)} {limits.currencyCode}
                      </span>
                    </div>
                  )}

                  {limits.policies && limits.policies.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Active Policy Rules
                      </p>
                      {limits.policies.map((p, idx) => (
                        <div
                          key={p.policyId ?? idx}
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                        >
                          <div className="flex items-center gap-1.5">
                            <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
                            <span className="font-medium text-slate-700">
                              {p.scope} · {p.limitType}
                            </span>
                          </div>
                          <span className="font-mono text-slate-900 tabular-nums">
                            {p.limitAmount ? formatDecimalString(p.limitAmount) : "UNLIMITED"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
