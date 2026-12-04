"use client";

import React, { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Alert, ErrorBanner } from "@/components/ui/Alert";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError(new Error("Passwords do not match."));
      return;
    }

    setSubmitting(true);
    try {
      await api.auth.register({
        username: username.trim(),
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });
      setRegisteredEmail(email.trim());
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
            Create global identity
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Register once to own multiple virtual accounts, custom currencies, and developer apps.
          </p>
        </div>

        <ErrorBanner error={error} />

        {registeredEmail ? (
          <div className="space-y-4">
            <Alert
              variant="success"
              title="Identity registered"
              message={`We sent a single-use verification link to ${registeredEmail}. Check your inbox (or Mailpit in local dev) to activate your account.`}
            />
            <div className="flex flex-col gap-2">
              <Link
                href={`/verify-email?email=${encodeURIComponent(registeredEmail)}`}
                className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Continue to Email Verification
              </Link>
              <Link
                href="/login"
                className="inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Return to Sign in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Username"
              placeholder="alice"
              helper="Public unique handle used for transfers and lookup (3–32 chars)."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <Input
              label="Display Name"
              placeholder="Alice Chen"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
            <Input
              label="Email Address"
              type="email"
              autoComplete="email"
              placeholder="alice@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimum 10 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Input
              label="Confirm Password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />

            <Button type="submit" className="w-full" loading={submitting}>
              Create identity
            </Button>
          </form>
        )}

        <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
          Already have a UnitMesh identity?{" "}
          <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
            Sign in
          </Link>
        </div>
      </CardBody>
    </Card>
  );
}
