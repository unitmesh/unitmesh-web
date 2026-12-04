"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ErrorBanner } from "@/components/ui/Alert";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      router.replace("/");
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
            Sign in to UnitMesh
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Access your global virtual identity, accounts, and developer projects.
          </p>
        </div>

        <ErrorBanner error={error} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email or Username"
            type="text"
            autoComplete="username"
            placeholder="alice or alice@example.com"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block text-xs font-medium text-slate-700">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button type="submit" className="w-full" loading={submitting}>
            Sign in
          </Button>
        </form>

        <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
          <div>
            New to UnitMesh?{" "}
            <Link href="/register" className="font-medium text-indigo-600 hover:text-indigo-700">
              Create a global identity
            </Link>
          </div>
          <div>
            Need to verify your email?{" "}
            <Link
              href="/verify-email"
              className="font-medium text-slate-700 underline hover:text-slate-900"
            >
              Verify email token
            </Link>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
