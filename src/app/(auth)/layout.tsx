"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert, Layers, Lock, Globe } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      {/* Left Institutional Panel */}
      <div className="relative hidden flex-col justify-between bg-slate-950 p-10 text-slate-100 lg:col-span-5 lg:flex">
        <div>
          <Link href="/login" className="inline-flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-lg font-bold text-white shadow-lg">
              U
            </div>
            <div>
              <div className="text-base font-semibold tracking-tight text-white">UnitMesh</div>
              <div className="text-[11px] uppercase tracking-widest text-slate-400">
                Open Virtual Banking
              </div>
            </div>
          </Link>

          <div className="mt-14 space-y-5">
            <h1 className="text-3xl font-semibold tracking-tight text-white">
              Programmable virtual banking, backed by a double-entry ledger.
            </h1>
            <p className="text-sm leading-relaxed text-slate-400">
              One global identity across personal accounts, custom virtual currencies, instant
              transfers, FX conversions, and OAuth2 / webhook developer integrations.
            </p>
          </div>

          <div className="mt-10 space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-indigo-500/15 p-2 text-indigo-400">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-100">Immutable Double-Entry Ledger</p>
                <p className="text-xs text-slate-400">
                  Every mint, burn, transfer, and FX conversion posts balanced fixed-point entries.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-emerald-500/15 p-2 text-emerald-400">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-100">System & Custom Currencies</p>
                <p className="text-xs text-slate-400">
                  Versioned exchange rates with explicit HALF_UP rounding and supply controls.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-sky-500/15 p-2 text-sky-400">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-100">Zero-Trust Token Architecture</p>
                <p className="text-xs text-slate-400">
                  RS256 JWTs, rotating refresh families, scoped API keys, and OAuth2 PKCE consent.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          <div className="flex items-center gap-2 font-semibold text-amber-100">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            Not a Cryptocurrency / Coin — Virtual Accounting Units Only
          </div>
          <p className="mt-1.5 leading-relaxed text-amber-200/90">
            UnitMesh is <strong>NOT a cryptocurrency, coin, blockchain, or real-money bank</strong>.
            It is open-source virtual accounting software using closed-loop{" "}
            <strong>UnitMesh HTS</strong> database units (alongside UMC, UMX, UMP, UMT) with zero
            real-world monetary value — non-tradeable, non-redeemable, and representing no claim
            against real assets.
          </p>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="mb-6 flex items-center gap-2 lg:hidden">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-emerald-500 font-bold text-white">
            U
          </div>
          <span className="text-base font-semibold text-slate-900">UnitMesh</span>
        </div>
        <div className="w-full max-w-md">{children}</div>
        <p className="mt-6 max-w-md text-center text-[11px] text-slate-500 lg:hidden">
          All UnitMesh balances are non-redeemable virtual units with no real-world monetary value.
        </p>
      </div>
    </div>
);
}
