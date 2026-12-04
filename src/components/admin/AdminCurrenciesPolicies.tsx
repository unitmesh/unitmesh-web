"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import type { Currency, MintingPolicy } from "@/lib/types";
import { formatDecimalString } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { LoadingState } from "@/components/ui/Controls";

export function AdminCurrenciesPoliciesSection() {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [policies, setPolicies] = useState<MintingPolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Create System Currency Modal
  const [currModal, setCurrModal] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [decimals, setDecimals] = useState("2");
  const [savingCurr, setSavingCurr] = useState(false);

  // Set Exchange Rate Modal
  const [rateModal, setRateModal] = useState(false);
  const [srcCode, setSrcCode] = useState("HTS");
  const [tgtCode, setTgtCode] = useState("UMC");
  const [rateValue, setRateValue] = useState("0.10");
  const [savingRate, setSavingRate] = useState(false);

  // Create Minting Policy Modal
  const [policyModal, setPolicyModal] = useState(false);
  const [policyScope, setPolicyScope] = useState<"PLATFORM" | "CURRENCY" | "USER">("CURRENCY");
  const [policyCurrency, setPolicyCurrency] = useState("HTS");
  const [policyUserId, setPolicyUserId] = useState("");
  const [policyLimitType, setPolicyLimitType] = useState<MintingPolicy["limitType"]>("DAILY");
  const [policyAmount, setPolicyAmount] = useState("50000.00");
  const [savingPolicy, setSavingPolicy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [currs, pols] = await Promise.all([
        api.admin.listCurrencies(),
        api.admin.listMintingPolicies(),
      ]);
      setCurrencies(currs ?? []);
      setPolicies(pols ?? []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCurr(true);
    setError(null);
    try {
      const created = await api.admin.createCurrency({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        symbol: symbol.trim(),
        decimalPlaces: Number(decimals),
      });
      setCurrModal(false);
      setCode("");
      setName("");
      setSymbol("");
      setMessage(`Created system currency ${created.code}.`);
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setSavingCurr(false);
    }
  };

  const handleToggleCurrency = async (c: Currency) => {
    setError(null);
    try {
      const nextStatus = c.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
      await api.admin.updateCurrency(c.id, { status: nextStatus });
      setMessage(`Currency ${c.code} set to ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setError(err);
    }
  };

  const handleSetRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRate(true);
    setError(null);
    try {
      const updated = await api.admin.setExchangeRate({
        sourceCurrencyCode: srcCode,
        targetCurrencyCode: tgtCode,
        rate: rateValue.trim(),
      });
      setRateModal(false);
      setMessage(
        `Published rate ${updated.sourceCurrencyCode}/${updated.targetCurrencyCode} = ${updated.rate} (v${updated.rateVersion}).`
      );
    } catch (err) {
      setError(err);
    } finally {
      setSavingRate(false);
    }
  };

  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    setError(null);
    try {
      await api.admin.createMintingPolicy({
        scope: policyScope,
        currencyCode: policyScope === "PLATFORM" ? null : policyCurrency || null,
        targetUserId: policyScope === "USER" ? policyUserId.trim() || null : null,
        limitType: policyLimitType,
        limitAmount: policyLimitType === "UNLIMITED" ? null : policyAmount.trim(),
        status: "ACTIVE",
      });
      setPolicyModal(false);
      setMessage("Minting policy rule created.");
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleTogglePolicy = async (p: MintingPolicy) => {
    setError(null);
    try {
      await api.admin.updateMintingPolicy(p.id, {
        status: p.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
      });
      setMessage("Minting policy status updated.");
      await loadData();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="space-y-6">
      <ErrorBanner error={error} />
      {message && <Alert variant="success" message={message} />}

      {loading ? (
        <LoadingState label="Loading currencies and minting policies..." />
      ) : (
        <>
          {/* Currencies & Rates */}
          <Card>
            <CardHeader
              title="System & Custom Currencies"
              subtitle="Create system currencies, enable/disable active status, and publish versioned FX rates"
              action={
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setRateModal(true)}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Publish Rate
                  </Button>
                  <Button size="sm" onClick={() => setCurrModal(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    New System Currency
                  </Button>
                </div>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Code</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Decimals</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currencies.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                        {c.code}{" "}
                        {(c.isBaseCurrency || c.baseCurrency) && (
                          <Badge variant="emerald" className="ml-1">
                            BASE
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {c.name} ({c.symbol})
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.currencyType} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{c.decimalPlaces}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={Boolean(c.isBaseCurrency || c.baseCurrency)}
                          onClick={() => handleToggleCurrency(c)}
                        >
                          {c.status === "ACTIVE" ? "Disable" : "Enable"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Minting Policies */}
          <Card>
            <CardHeader
              title="Minting Policies"
              subtitle="Configure platform, currency, and user issuance limits without changing application code"
              action={
                <Button size="sm" onClick={() => setPolicyModal(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  New Minting Policy
                </Button>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Scope</th>
                    <th className="px-4 py-3">Currency / Target</th>
                    <th className="px-4 py-3">Limit Type</th>
                    <th className="px-4 py-3 text-right">Cap Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Toggle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {policies.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-3">
                        <Badge variant="indigo">{p.scope}</Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {p.currencyCode || "ALL"}{" "}
                        {p.targetUserId ? `· ${p.targetUserId.slice(0, 8)}…` : ""}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{p.limitType}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {p.limitAmount ? formatDecimalString(p.limitAmount) : "UNLIMITED"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button variant="outline" size="sm" onClick={() => handleTogglePolicy(p)}>
                          {p.status === "ACTIVE" ? "Deactivate" : "Activate"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Modals */}
      <Modal
        open={currModal}
        onClose={() => setCurrModal(false)}
        title="Create System Currency"
        subtitle="Creates a platform-managed currency available to all UnitMesh users."
      >
        <form onSubmit={handleCreateCurrency} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Code"
              placeholder="UMV"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
            />
            <Input
              label="Symbol"
              placeholder="UV"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              required
            />
          </div>
          <Input
            label="Name"
            placeholder="UnitMesh Voucher (Virtual)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Decimal Places (0–18)"
            type="number"
            min={0}
            max={18}
            value={decimals}
            onChange={(e) => setDecimals(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCurrModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingCurr}>
              Create Currency
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={rateModal}
        onClose={() => setRateModal(false)}
        title="Publish Versioned Exchange Rate"
        subtitle="Creates an immutable new rate version effective immediately."
      >
        <form onSubmit={handleSetRate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Source Currency"
              value={srcCode}
              onChange={(e) => setSrcCode(e.target.value)}
            >
              {currencies.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code}
                </option>
              ))}
            </Select>
            <Select
              label="Target Currency"
              value={tgtCode}
              onChange={(e) => setTgtCode(e.target.value)}
            >
              {currencies.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code}
                </option>
              ))}
            </Select>
          </div>
          <Input
            label={`Rate (1 ${srcCode} = ? ${tgtCode})`}
            type="text"
            inputMode="decimal"
            value={rateValue}
            onChange={(e) => setRateValue(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRateModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingRate}>
              Publish Rate
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={policyModal}
        onClose={() => setPolicyModal(false)}
        title="Create Minting Policy"
        subtitle="Restricts or enables virtual issuance per platform, currency, or user."
      >
        <form onSubmit={handleCreatePolicy} className="space-y-4">
          <Select
            label="Scope"
            value={policyScope}
            onChange={(e) => setPolicyScope(e.target.value as "PLATFORM" | "CURRENCY" | "USER")}
          >
            <option value="PLATFORM">PLATFORM</option>
            <option value="CURRENCY">CURRENCY</option>
            <option value="USER">USER</option>
          </Select>
          {policyScope !== "PLATFORM" && (
            <Select
              label="Currency"
              value={policyCurrency}
              onChange={(e) => setPolicyCurrency(e.target.value)}
            >
              {currencies.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code}
                </option>
              ))}
            </Select>
          )}
          {policyScope === "USER" && (
            <Input
              label="Target User UUID"
              placeholder="00000000-0000-0000-0000-000000000000"
              value={policyUserId}
              onChange={(e) => setPolicyUserId(e.target.value)}
              required
            />
          )}
          <Select
            label="Limit Type"
            value={policyLimitType}
            onChange={(e) => setPolicyLimitType(e.target.value as MintingPolicy["limitType"])}
          >
            <option value="PER_TRANSACTION">PER_TRANSACTION</option>
            <option value="DAILY">DAILY</option>
            <option value="MONTHLY">MONTHLY</option>
            <option value="PER_USER">PER_USER</option>
            <option value="PER_CURRENCY">PER_CURRENCY</option>
            <option value="UNLIMITED">UNLIMITED</option>
          </Select>
          {policyLimitType !== "UNLIMITED" && (
            <Input
              label="Limit Amount"
              type="text"
              inputMode="decimal"
              value={policyAmount}
              onChange={(e) => setPolicyAmount(e.target.value)}
              required
            />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPolicyModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingPolicy}>
              Save Policy
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
