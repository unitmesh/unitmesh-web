"use client";

import React, { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Alert, ErrorBanner } from "@/components/ui/Alert";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.auth.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardBody className="space-y-6 p-7">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Reset your password
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Enter your registered email address to request a single-use password reset token (1h TTL).
          </p>
        </div>

        <ErrorBanner error={error} />

        {sent ? (
          <div className="space-y-4">
            <Alert
              variant="success"
              title="Reset instructions sent"
              message="If an identity exists for that email, a single-use reset token has been dispatched."
            />
            <Link
              href="/reset-password"
              className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Enter reset token
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="alice@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Button type="submit" className="w-full" loading={submitting}>
              Send reset link
            </Button>
          </form>
        )}

        <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
          <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
            Return to Sign in
          </Link>
        </div>
      </CardBody>
    </Card>
  );
}
