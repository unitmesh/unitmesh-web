"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Alert, ErrorBanner } from "@/components/ui/Alert";
import { LoadingState } from "@/components/ui/Controls";

function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get("token") ?? "";
  const initialEmail = searchParams.get("email") ?? "";

  const [token, setToken] = useState(initialToken);
  const [resendEmail, setResendEmail] = useState(initialEmail);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!initialToken) return;
    let active = true;
    (async () => {
      setVerifying(true);
      setError(null);
      try {
        await api.auth.verifyEmail(initialToken);
        if (active) setVerified(true);
      } catch (err) {
        if (active) setError(err);
      } finally {
        if (active) setVerifying(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [initialToken]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setVerifying(true);
    try {
      await api.auth.verifyEmail(token.trim());
      setVerified(true);
    } catch (err) {
      setError(err);
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResendSuccess(null);
    setResending(true);
    try {
      await api.auth.resendVerification(resendEmail.trim());
      setResendSuccess(`Verification email resent to ${resendEmail.trim()}.`);
    } catch (err) {
      setError(err);
    } finally {
      setResending(false);
    }
  };

  return (
    <Card>
      <CardBody className="space-y-6 p-7">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Verify your email
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Confirm your email verification token to activate your global UnitMesh identity.
          </p>
        </div>

        <ErrorBanner error={error} />

        {verified ? (
          <div className="space-y-4">
            <Alert
              variant="success"
              title="Email verified"
              message="Your UnitMesh identity is now ACTIVE. You can sign in and start creating virtual accounts."
            />
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Sign in now
            </Link>
          </div>
        ) : (
          <>
            <form onSubmit={handleVerify} className="space-y-4">
              <Input
                label="Verification Token"
                placeholder="Paste the token from your verification email"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
              <Button type="submit" className="w-full" loading={verifying}>
                Verify email
              </Button>
            </form>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Didn&apos;t receive a token?
              </h3>
              {resendSuccess && (
                <Alert variant="success" message={resendSuccess} className="mt-3" />
              )}
              <form onSubmit={handleResend} className="mt-3 space-y-3">
                <Input
                  label="Account Email"
                  type="email"
                  placeholder="alice@example.com"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  required
                />
                <Button type="submit" variant="outline" className="w-full" loading={resending}>
                  Resend verification email
                </Button>
              </form>
            </div>
          </>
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

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<LoadingState label="Preparing email verification..." />}>
      <VerifyEmailForm />
    </Suspense>
  );
}
