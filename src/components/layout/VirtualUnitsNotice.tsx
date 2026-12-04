"use client";

import React from "react";
import { ShieldAlert } from "lucide-react";

export function VirtualUnitsBadge({ compact = false }: { compact?: boolean }) {
  return (
    <div
      title="NOT a cryptocurrency, coin, or real-money bank. UnitMesh is open-source virtual accounting software using closed-loop UnitMesh HTS database units with zero real-world monetary value — non-tradeable and non-redeemable."
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900"
    >
      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
      <span>
        {compact
          ? "HTS · Not a Coin · Virtual Units"
          : "Not a Coin / Crypto · UnitMesh HTS Virtual Accounting Units · Zero Real-Money Value"}
      </span>
    </div>
);
}
