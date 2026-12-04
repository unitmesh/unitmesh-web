"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { LoadingState } from "@/components/ui/Controls";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get("token") ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError(new Error("Passwords do not match."));
      return;
    }
    setSubmitting(true);
    try {
      await api.auth.resetPassword({ token: token.trim(), newPassword });
      setDone(true);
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
            Choose a new password
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Submit your reset token and new password. Existing refresh sessions will be rotated.
          </p>
        </div>

        <ErrorBanner error={error} />

        {done ? (
          <div className="space-y-4">
            <Alert
              variant="success"
              title="Password updated"
              message="Your password has been reset. You may now sign in with your new credentials."
            />
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Reset Token"
              placeholder="Paste single-use reset token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" className="w-full" loading={submitting}>
              Update password
            </Button>
          </form>
        )}

        <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
          <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
            Back to Sign in
          </Link>
        </div>
      </CardBody>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading password reset..." />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
