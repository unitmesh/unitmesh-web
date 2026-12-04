"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Flame, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { generateUuid } from "@/lib/auth-storage";
import type {
  Account,
  BurnResponse,
  ConversionQuoteResponse,
  ConversionResponse,
  Currency,
} from "@/lib/types";
import { useAuth } from "@/components/auth/AuthProvider";
import { formatDecimalString, isValidDecimalInput } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { EmptyState, LoadingState } from "@/components/ui/Controls";

export default function ConvertAndBurnPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"convert" | "burn">("convert");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Convert state
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [targetAccountId, setTargetAccountId] = useState("");
  const [sourceAmount, setSourceAmount] = useState("");
  const [convertDesc, setConvertDesc] = useState("");
  const [quote, setQuote] = useState<ConversionQuoteResponse | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [converting, setConverting] = useState(false);
  const [conversionReceipt, setConversionReceipt] = useState<ConversionResponse | null>(null);

  // Burn state
  const [burnAccountId, setBurnAccountId] = useState("");
  const [burnAmount, setBurnAmount] = useState("");
  const [burnDesc, setBurnDesc] = useState("");
  const [burning, setBurning] = useState(false);
  const [burnReceipt, setBurnReceipt] = useState<BurnResponse | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [accts, currs] = await Promise.all([
        api.accounts.list({ status: "ACTIVE" }),
        api.currencies.list(),
      ]);
      setAccounts(accts ?? []);
      setCurrencies(currs ?? []);
      if (accts?.length) {
        setSourceAccountId((prev) => prev || accts[0].id);
        const differentCurr = accts.find((a) => a.currencyCode !== accts[0].currencyCode);
        setTargetAccountId((prev) => prev || differentCurr?.id || accts[0].id);
        setBurnAccountId((prev) => prev || accts[0].id);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const sourceAccount = useMemo(
    () => accounts.find((a) => a.id === sourceAccountId) ?? null,
    [accounts, sourceAccountId]
  );
  const targetAccount = useMemo(
    () => accounts.find((a) => a.id === targetAccountId) ?? null,
    [accounts, targetAccountId]
  );

  // Live debounced quote preview
  useEffect(() => {
    if (
      !sourceAccount ||
      !targetAccount ||
      sourceAccount.currencyCode === targetAccount.currencyCode ||
      !isValidDecimalInput(sourceAmount, sourceAccount.decimalPlaces ?? 18)
    ) {
      setQuote(null);
      return;
    }

    const timer = setTimeout(async () => {
      setQuoting(true);
      try {
        const q = await api.conversions.quote({
          sourceCurrencyCode: sourceAccount.currencyCode,
          targetCurrencyCode: targetAccount.currencyCode,
          sourceAmount: sourceAmount.trim(),
          sourceAccountId: sourceAccount.id,
          targetAccountId: targetAccount.id,
        });
        setQuote(q);
      } catch (err) {
        setQuote(null);
        setError(err);
      } finally {
        setQuoting(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [sourceAccount, targetAccount, sourceAmount]);

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceAccount || !targetAccount) return;
    setError(null);
    setConversionReceipt(null);
    setConverting(true);
    try {
      const res = await api.conversions.execute(
        {
          sourceAccountId: sourceAccount.id,
          targetAccountId: targetAccount.id,
          sourceAmount: sourceAmount.trim(),
          description: convertDesc.trim() || undefined,
        },
        generateUuid()
      );
      setConversionReceipt(res);
      setSourceAmount("");
      setConvertDesc("");
      setQuote(null);
      await loadAll();
    } catch (err) {
      setError(err);
    } finally {
      setConverting(false);
    }
  };

  const ownedCustomCurrencyCodes = useMemo(
    () =>
      new Set(
        currencies
          .filter((c) => c.currencyType === "CUSTOM" && c.ownerUserId === user?.id)
          .map((c) => c.code)
      ),
    [currencies, user?.id]
  );

  const burnableAccounts = useMemo(() => {
    const owned = accounts.filter((a) => ownedCustomCurrencyCodes.has(a.currencyCode));
    return owned.length > 0 ? owned : accounts;
  }, [accounts, ownedCustomCurrencyCodes]);

  const selectedBurnAccount = useMemo(
    () => burnableAccounts.find((a) => a.id === burnAccountId) ?? burnableAccounts[0] ?? null,
    [burnableAccounts, burnAccountId]
  );

  const handleBurn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBurnAccount) return;
    setError(null);
    setBurnReceipt(null);
    if (!isValidDecimalInput(burnAmount, selectedBurnAccount.decimalPlaces ?? 18)) {
      setError(new Error("Enter a valid positive decimal string for the burn amount."));
      return;
    }
    setBurning(true);
    try {
      const res = await api.burn.execute(
        {
          accountId: selectedBurnAccount.id,
          amount: burnAmount.trim(),
          description: burnDesc.trim() || undefined,
        },
        generateUuid()
      );
      setBurnReceipt(res);
      setBurnAmount("");
      setBurnDesc("");
      await loadAll();
    } catch (err) {
      setError(err);
    } finally {
      setBurning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Convert &amp; Burn Virtual Units
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Execute versioned 4-entry FX_POSITION conversions or retire custom currency supply.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => {
              setTab("convert");
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium ${
              tab === "convert"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            FX Conversion
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("burn");
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium ${
              tab === "burn" ? "bg-rose-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Burn Supply
          </button>
        </div>
      </div>

      <ErrorBanner error={error} />

      {loading ? (
        <LoadingState label="Loading accounts and currencies..." />
      ) : accounts.length === 0 ? (
        <EmptyState
          title="No active accounts"
          description="Create at least two accounts in different currencies to perform conversions."
          icon={<ArrowLeftRight className="h-5 w-5" />}
        />
      ) : tab === "convert" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader
              title="Currency Conversion"
              subtitle="Debits source account exactly and credits target account rounded HALF_UP using the active rate version"
            />
            <CardBody className="space-y-4">
              {conversionReceipt && (
                <Alert
                  variant="success"
                  title="Conversion posted"
                  message={`Converted ${formatDecimalString(conversionReceipt.sourceAmount)} ${conversionReceipt.sourceCurrencyCode} → ${formatDecimalString(conversionReceipt.targetAmount)} ${conversionReceipt.targetCurrencyCode} @ rate ${conversionReceipt.rate} (v${conversionReceipt.rateVersion}) · Ref ${conversionReceipt.reference}`}
                />
              )}

              <form onSubmit={handleConvert} className="space-y-4">
                <Select
                  label="Source Account (Debit)"
                  value={sourceAccountId}
                  onChange={(e) => setSourceAccountId(e.target.value)}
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

                <Select
                  label="Target Account (Credit)"
                  value={targetAccountId}
                  onChange={(e) => setTargetAccountId(e.target.value)}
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

                {sourceAccount &&
                  targetAccount &&
                  sourceAccount.currencyCode === targetAccount.currencyCode && (
                    <Alert
                      variant="warning"
                      message="Select two accounts with different currencies to request a conversion quote."
                    />
                  )}

                <Input
                  label={`Source Amount (${sourceAccount?.currencyCode ?? ""})`}
                  type="text"
                  inputMode="decimal"
                  placeholder="100.00"
                  value={sourceAmount}
                  onChange={(e) => setSourceAmount(e.target.value)}
                  required
                />

                <Input
                  label="Description (optional)"
                  placeholder="FX rebalance"
                  value={convertDesc}
                  onChange={(e) => setConvertDesc(e.target.value)}
                />

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    loading={converting}
                    disabled={
                      !quote ||
                      !sourceAccount ||
                      !targetAccount ||
                      sourceAccount.currencyCode === targetAccount.currencyCode
                    }
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    Execute Conversion
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>

          {/* Live Quote Preview */}
          <Card className="lg:col-span-5">
            <CardHeader
              title="Live Conversion Quote"
              subtitle="Resolved via /api/v1/conversions/quote"
              action={quoting && <RefreshCw className="h-3.5 w-3.5 animate-spin text-indigo-600" />}
            />
            <CardBody className="space-y-4">
              {!quote ? (
                <p className="text-xs text-slate-500">
                  Enter a valid source amount across two different currency accounts to preview the
                  exact conversion rate, version, and HALF_UP rounded target amount.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-700">
                      Estimated Target Credit
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-indigo-950 tabular-nums">
                      {formatDecimalString(quote.targetAmount, targetAccount?.decimalPlaces ?? 2)}{" "}
                      {quote.targetCurrencyCode}
                    </p>
                    <p className="mt-1 font-mono text-xs text-indigo-800">
                      For {formatDecimalString(quote.sourceAmount)} {quote.sourceCurrencyCode}
                    </p>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">Effective Rate</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        1 {quote.sourceCurrencyCode} = {quote.rate} {quote.targetCurrencyCode}
                      </span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">Rate Version</span>
                      <Badge variant="indigo">v{quote.rateVersion}</Badge>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">Rounding Rule</span>
                      <span className="font-mono text-slate-800">
                        {quote.roundingMethod || "HALF_UP"}
                      </span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-slate-500">Ledger Pattern</span>
                      <span className="font-mono text-slate-700">4-Entry FX_POSITION</span>
                    </div>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      ) : (
        /* Burn Tab */
        <Card className="max-w-2xl">
          <CardHeader
            title="Burn Virtual Units"
            subtitle="Permanently retires virtual supply from an owned account (DEBIT USER / CREDIT ISSUANCE)"
          />
          <CardBody className="space-y-4">
            {burnReceipt && (
              <Alert
                variant="success"
                title="Units burned"
                message={`Burned ${formatDecimalString(burnReceipt.amount)} ${burnReceipt.currencyCode} · Reference ${burnReceipt.reference}`}
              />
            )}

            <Alert
              variant="warning"
              title="Irreversible Supply Reduction"
              message="Burning permanently debits the selected account and reduces net issued supply for the currency. Typically used by custom currency owners for supply management."
            />

            <form onSubmit={handleBurn} className="space-y-4">
              <Select
                label="Account to Burn From"
                value={selectedBurnAccount?.id ?? ""}
                onChange={(e) => setBurnAccountId(e.target.value)}
                required
              >
                {burnableAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.accountName} ({acc.accountNumber}) — Avail:{" "}
                    {formatDecimalString(acc.availableBalance ?? acc.balance, acc.decimalPlaces ?? 2)}{" "}
                    {acc.currencyCode}
                    {ownedCustomCurrencyCodes.has(acc.currencyCode) ? " [Owned Custom]" : ""}
                  </option>
                ))}
              </Select>

              <Input
                label={`Burn Amount (${selectedBurnAccount?.currencyCode ?? ""})`}
                type="text"
                inputMode="decimal"
                placeholder="50.00"
                value={burnAmount}
                onChange={(e) => setBurnAmount(e.target.value)}
                required
              />

              <Input
                label="Reason / Description"
                placeholder="Retire excess game season supply"
                value={burnDesc}
                onChange={(e) => setBurnDesc(e.target.value)}
              />

              <div className="flex justify-end pt-2">
                <Button type="submit" variant="danger" loading={burning}>
                  <Flame className="h-4 w-4" />
                  Execute Burn
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
