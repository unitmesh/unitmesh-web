"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";
import { ApiClientError } from "@/lib/api";

type AlertVariant = "error" | "success" | "warning" | "info";

const STYLES: Record<AlertVariant, { wrap: string; icon: React.ComponentType<{ className?: string }> }> = {
  error: {
    wrap: "border-rose-200 bg-rose-50 text-rose-900",
    icon: AlertCircle,
  },
  success: {
    wrap: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: CheckCircle2,
  },
  warning: {
    wrap: "border-amber-200 bg-amber-50 text-amber-900",
    icon: AlertTriangle,
  },
  info: {
    wrap: "border-indigo-200 bg-indigo-50 text-indigo-900",
    icon: Info,
  },
};

export function Alert({
  variant = "info",
  title,
  message,
  code,
  requestId,
  className = "",
  children,
}: {
  variant?: AlertVariant;
  title?: string;
  message?: string;
  code?: string;
  requestId?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const { wrap, icon: Icon } = STYLES[variant];
  return (
    <div className={`flex gap-3 rounded-xl border p-3.5 text-sm ${wrap} ${className}`} role="alert">
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">
        {(title || code) && (
          <div className="flex flex-wrap items-center gap-2">
            {title && <p className="font-semibold">{title}</p>}
            {code && (
              <span className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-[11px] font-medium">
                {code}
              </span>
            )}
          </div>
        )}
        {message && <p className="text-xs leading-relaxed opacity-90">{message}</p>}
        {children}
        {requestId && (
          <p className="font-mono text-[10px] opacity-60">Request ID: {requestId}</p>
        )}
      </div>
    </div>
  );
}

export function ErrorBanner({
  error,
  className = "",
}: {
  error: unknown;
  className?: string;
}) {
  if (!error) return null;
  if (error instanceof ApiClientError) {
    return (
      <Alert
        variant="error"
        title="Operation failed"
        code={error.code}
        message={error.message}
        requestId={error.requestId}
        className={className}
      />
    );
  }
  const msg = error instanceof Error ? error.message : String(error);
  return <Alert variant="error" title="Error" message={msg} className={className} />;
}
