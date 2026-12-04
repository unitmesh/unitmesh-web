"use client";

import React from "react";

type BadgeVariant =
  | "slate"
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "sky"
  | "violet";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
};

export function Badge({
  children,
  variant = "slate",
  className = "",
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const s = (status ?? "UNKNOWN").toUpperCase();
  let variant: BadgeVariant = "slate";
  if (["ACTIVE", "POSTED", "DELIVERED", "SUCCESS", "VERIFIED"].includes(s)) {
    variant = "emerald";
  } else if (["PENDING", "PENDING_VERIFICATION", "MINT"].includes(s)) {
    variant = "amber";
  } else if (["FROZEN", "SUSPENDED", "FAILED", "REVOKED", "DEAD_LETTER", "EXPIRED", "BURN"].includes(s)) {
    variant = "rose";
  } else if (["REVERSED", "REVERSAL", "ADJUSTMENT"].includes(s)) {
    variant = "violet";
  } else if (["CURRENCY_CONVERSION", "SYSTEM", "APPLICATION"].includes(s)) {
    variant = "indigo";
  } else if (["TRANSFER", "CUSTOM", "PERSONAL"].includes(s)) {
    variant = "sky";
  }
  return <Badge variant={variant}>{s.replace(/_/g, " ")}</Badge>;
}
