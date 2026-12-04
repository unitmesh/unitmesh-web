"use client";

import React from "react";
import { ShieldAlert } from "lucide-react";

export function VirtualUnitsBadge({ compact = false }: { compact?: boolean }) {
  return (
    <div
      title="All UnitMesh balances represent non-redeemable virtual units with no real-world monetary value and cannot be redeemed for real money."
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900"
    >
      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
      <span>
        {compact
          ? "Non-Redeemable Virtual Units"
          : "Virtual Units Only · Non-Redeemable · No Real-Money Value"}
      </span>
    </div>
  );
}
