"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, fieldProps } from "@/components/Field";
import { Spinner } from "@/components/ui";
import { requestJson } from "@/lib/use-json";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError("Enter the admin password.");
      return;
    }
    setLoading(true);
    setError(undefined);
    try {
      await requestJson("/api/auth/login", { method: "POST", body: JSON.stringify({ password }) });
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field id="password" label="Admin password" error={error}>
        <input {...fieldProps("password", error)} type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
      </Field>
      <button type="submit" disabled={loading} className="btn btn-primary h-10 w-full">
        {loading && <Spinner className="h-4 w-4" />}
        Sign in
      </button>
    </form>
  );
}
