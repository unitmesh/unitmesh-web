"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Coins, Plus, TrendingUp, Settings2, History } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import type { Currency, CurrencyRate } from "@/lib/types";
import { formatDecimalString, formatUtcTimestamp } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { EmptyState, LoadingState } from "@/components/ui/Controls";

export default function CurrenciesPage() {
  const { user } = useAuth();
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [ratesByCode, setRatesByCode] = useState<Record<string, CurrencyRate>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Create custom currency modal
  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [decimalPlaces, setDecimalPlaces] = useState("2");
  const [conversionRate, setConversionRate] = useState("1.00");
  const [maxSupply, setMaxSupply] = useState("");
  const [transfersEnabled, setTransfersEnabled] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<unknown>(null);

  // Edit custom currency modal
  const [editing, setEditing] = useState<Currency | null>(null);
  const [editRate, setEditRate] = useState("");
  const [editTransfers, setEditTransfers] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  // Rate history modal
  const [historyCode, setHistoryCode] = useState<string | null>(null);
  const [rateHistory, setRateHistory] = useState<CurrencyRate[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadCurrencies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.currencies.list();
      setCurrencies(list ?? []);
      const rateResults = await Promise.all(
        (list ?? []).map(async (c) => {
          try {
            const r = await api.currencies.getRate(c.code);
            return [c.code, r] as const;
          } catch {
            return null;
          }
        })
      );
      const map: Record<string, CurrencyRate> = {};
      for (const entry of rateResults) {
        if (entry) map[entry[0]] = entry[1];
      }
      setRatesByCode(map);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrencies();
  }, [loadCurrencies]);

  const systemCurrencies = useMemo(
    () => currencies.filter((c) => c.currencyType === "SYSTEM"),
    [currencies]
  );
  const customCurrencies = useMemo(
    () => currencies.filter((c) => c.currencyType === "CUSTOM"),
    [currencies]
  );
  const baseCurrency = useMemo(
    () => currencies.find((c) => c.isBaseCurrency || c.baseCurrency),
    [currencies]
  );

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const created = await api.currencies.createCustom({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        symbol: symbol.trim(),
        decimalPlaces: Number(decimalPlaces),
        conversionRate: conversionRate.trim(),
        maxSupply: maxSupply.trim() || null,
        transfersEnabled,
      });
      setCreateOpen(false);
      setCode("");
      setName("");
      setSymbol("");
      setDecimalPlaces("2");
      setConversionRate("1.00");
      setMaxSupply("");
      setTransfersEnabled(true);
      setSuccessMsg(`Created custom virtual currency ${created.code} (${created.name}).`);
      await loadCurrencies();
    } catch (err) {
      setCreateError(err);
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (c: Currency) => {
    setEditing(c);
    setEditRate(c.conversionRate ?? ratesByCode[c.code]?.rate ?? "1.00");
    setEditTransfers(c.transfersEnabled ?? true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setError(null);
    try {
      await api.currencies.updateCustom(editing.id, {
        conversionRate: editRate.trim(),
        transfersEnabled: editTransfers,
      });
      setEditing(null);
      setSuccessMsg(`Updated ${editing.code} settings and created a new rate version.`);
      await loadCurrencies();
    } catch (err) {
      setError(err);
    } finally {
      setSavingEdit(false);
    }
  };

  const openRateHistory = async (currCode: string) => {
    setHistoryCode(currCode);
    setRateHistory([]);
    setLoadingHistory(true);
    try {
      const hist = await api.currencies.getRateHistory(currCode);
      setRateHistory(hist ?? []);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Currencies</h1>
          <p className="mt-1 text-sm text-slate-500">
            System currencies, versioned exchange rates relative to{" "}
            <strong>{baseCurrency?.code ?? "the base currency"}</strong>, and user-defined custom
            virtual tokens.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Create Custom Currency
        </Button>
      </div>

      <ErrorBanner error={error} />
      {successMsg && <Alert variant="success" message={successMsg} />}

      {loading ? (
        <LoadingState label="Loading system and custom currencies..." />
      ) : (
        <>
          {/* System Currencies Table */}
          <Card>
            <CardHeader
              title="System Currencies & Exchange Rates"
              subtitle="Platform-managed currencies configured by administrators with immutable historical rate versions"
            />
            {systemCurrencies.length === 0 ? (
              <CardBody>
                <EmptyState
                  title="No system currencies"
                  description="An administrator has not configured active system currencies yet."
                  icon={<Coins className="h-5 w-5" />}
                />
              </CardBody>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Code</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Symbol</th>
                      <th className="px-4 py-3 text-right">Decimals</th>
                      <th className="px-4 py-3 text-right">
                        Rate vs {baseCurrency?.code ?? "Base"}
                      </th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">History</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {systemCurrencies.map((c) => {
                      const isBase = Boolean(c.isBaseCurrency || c.baseCurrency);
                      const rate = ratesByCode[c.code];
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-slate-900">
                                {c.code}
                              </span>
                              {isBase && <Badge variant="emerald">BASE</Badge>}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-800">{c.name}</td>
                          <td className="px-4 py-3.5 font-mono text-slate-700">{c.symbol}</td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                            {c.decimalPlaces}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-900">
                            {isBase
                              ? "1.0000 (Base)"
                              : rate
                                ? `${rate.rate} (v${rate.rateVersion})`
                                : c.conversionRate ?? "—"}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openRateHistory(c.code)}
                            >
                              <History className="h-3.5 w-3.5" />
                              Rates
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* User-Defined Custom Currencies */}
          <Card>
            <CardHeader
              title="User-Defined Custom Currencies"
              subtitle="Virtual community points, game gold, and project tokens with owner-controlled conversion references and transfer rules"
            />
            {customCurrencies.length === 0 ? (
              <CardBody>
                <EmptyState
                  title="No custom currencies yet"
                  description="Launch your own virtual token (e.g. GAME_GOLD or COMMUNITY_POINT) with custom decimals, max supply, and rate relative to base."
                  icon={<TrendingUp className="h-5 w-5" />}
                  action={
                    <Button onClick={() => setCreateOpen(true)}>
                      <Plus className="h-4 w-4" />
                      Create Custom Currency
                    </Button>
                  }
                />
              </CardBody>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Code</th>
                      <th className="px-4 py-3">Name &amp; Symbol</th>
                      <th className="px-4 py-3 text-right">Decimals</th>
                      <th className="px-4 py-3 text-right">Rate vs Base</th>
                      <th className="px-4 py-3 text-right">Max Supply</th>
                      <th className="px-4 py-3">Transfers</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customCurrencies.map((c) => {
                      const isOwner = c.ownerUserId === user?.id;
                      const rate = ratesByCode[c.code];
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-slate-900">
                                {c.code}
                              </span>
                              {isOwner && <Badge variant="indigo">Owned</Badge>}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-slate-800">
                            {c.name} <span className="font-mono text-slate-500">({c.symbol})</span>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                            {c.decimalPlaces}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                            {rate ? `${rate.rate} (v${rate.rateVersion})` : c.conversionRate ?? "—"}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                            {c.maxSupply ? formatDecimalString(c.maxSupply, c.decimalPlaces) : "Uncapped"}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge variant={c.transfersEnabled !== false ? "emerald" : "amber"}>
                              {c.transfersEnabled !== false ? "Enabled" : "Disabled"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="space-x-1 whitespace-nowrap px-5 py-3.5 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openRateHistory(c.code)}
                            >
                              History
                            </Button>
                            {isOwner && (
                              <Button variant="outline" size="sm" onClick={() => openEditModal(c)}>
                                <Settings2 className="h-3.5 w-3.5" />
                                Manage
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Create Custom Currency Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Custom Virtual Currency"
        subtitle="Custom currencies are non-redeemable virtual units with an accounting conversion rate relative to the base currency."
      >
        <form onSubmit={handleCreateCustom} className="space-y-4">
          <ErrorBanner error={createError} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Currency Code"
              placeholder="GAME_GOLD"
              helper="Uppercase letters, digits, or underscore."
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
            />
            <Input
              label="Symbol"
              placeholder="GG"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              required
            />
          </div>
          <Input
            label="Currency Name"
            placeholder="Guild Game Gold"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Decimal Places (0–18)"
              type="number"
              min={0}
              max={18}
              value={decimalPlaces}
              onChange={(e) => setDecimalPlaces(e.target.value)}
              required
            />
            <Input
              label={`Rate in ${baseCurrency?.code ?? "Base"} (1 unit = ?)`}
              type="text"
              inputMode="decimal"
              placeholder="0.01"
              value={conversionRate}
              onChange={(e) => setConversionRate(e.target.value)}
              required
            />
          </div>
          <Input
            label="Max Supply (optional)"
            type="text"
            inputMode="decimal"
            placeholder="1000000.00 (leave empty for uncapped)"
            value={maxSupply}
            onChange={(e) => setMaxSupply(e.target.value)}
          />
          <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={transfersEnabled}
              onChange={(e) => setTransfersEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Allow peer-to-peer transfers between non-owner users</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create Currency
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Custom Currency Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Manage ${editing?.code ?? ""}`}
        subtitle="Updating the conversion rate creates an immutable new rate version without revaluing historical transactions."
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <Input
              label={`Conversion Rate (1 ${editing.code} in ${baseCurrency?.code ?? "Base"})`}
              type="text"
              inputMode="decimal"
              value={editRate}
              onChange={(e) => setEditRate(e.target.value)}
              required
            />
            <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={editTransfers}
                onChange={(e) => setEditTransfers(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Enable peer-to-peer transfers</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={savingEdit}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Rate History Modal */}
      <Modal
        open={Boolean(historyCode)}
        onClose={() => setHistoryCode(null)}
        title={`Rate Version History — ${historyCode ?? ""}`}
        subtitle="Historical exchange rates preserved for deterministic accounting"
        maxWidth="max-w-xl"
      >
        {loadingHistory ? (
          <LoadingState label="Fetching rate versions..." />
        ) : rateHistory.length === 0 ? (
          <p className="text-center text-xs text-slate-500">
            No historical rate records found for {historyCode}.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Version</th>
                  <th className="px-3 py-2">Pair</th>
                  <th className="px-3 py-2 text-right">Rate</th>
                  <th className="px-3 py-2 text-right">Effective From</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rateHistory.map((r, i) => (
                  <tr key={`${r.rateVersion}-${i}`}>
                    <td className="px-3 py-2">
                      <Badge variant="indigo">v{r.rateVersion}</Badge>
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {r.sourceCurrencyCode} → {r.targetCurrencyCode}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                      {r.rate}
                    </td>
                    <td className="px-3 py-2 text-right text-[11px] text-slate-500">
                      {formatUtcTimestamp(r.effectiveFrom)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
