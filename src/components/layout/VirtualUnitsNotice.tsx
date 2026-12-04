"use client";

import React from "react";
import { ShieldAlert } from "lucide-react";

export function VirtualUnitsBadge({ compact = false }: { compact?: boolean }) {
  return (
    <div
      title="UnitMesh uses HTS (Hỗ Trợ Số) as its official non-redeemable virtual base accounting unit alongside virtual currencies (UMC, UMX, UMP, UMT). All balances have zero real-world monetary value and cannot be redeemed for real money."
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900"
    >
      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
      <span>
        {compact
          ? "HTS (Hỗ Trợ Số) · Virtual Units"
          : "UnitMesh HTS (Hỗ Trợ Số) · Non-Redeemable Virtual Units · Zero Real-Money Value"}
      </span>
    </div>
  );
}
