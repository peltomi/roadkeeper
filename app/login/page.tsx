"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getAuthState, type AuthState } from "@/lib/admin";
import { backend } from "@/lib/backend";

export default function LoginPage() {
  const router = useRouter();
  const [state, setState] = useState<AuthState | "loading">("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getAuthState().then((s) => {
      if (s.status === "admin") router.replace("/admin");
      else setState(s);
    });
  }, [router]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    const { error } = await backend().auth.signIn.email({ email, password });
    if (error) {
      setFormError(
        error.status === 0
          ? "Cannot reach the server. Check your connection and try again."
          : "Wrong email or password.",
      );
      setBusy(false);
      return;
    }
    setPassword("");
    const next = await getAuthState();
    if (next.status === "admin") {
      router.replace("/admin");
      return;
    }
    setState(next);
    setBusy(false);
  }

  async function signOut() {
    await backend().auth.signOut();
    setState({ status: "signed-out" });
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">Chair sign-in</h1>

      {state === "loading" && <p role="status">Checking sign-in…</p>}

      {state !== "loading" && state.status === "error" && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {state.message}
        </p>
      )}

      {state !== "loading" && state.status === "signed-out" && (
        <form onSubmit={signIn} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Email
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded border border-zinc-400 bg-transparent px-3 py-2 text-base"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded border border-zinc-400 bg-transparent px-3 py-2 text-base"
            />
          </label>
          {formError && (
            <p role="alert" className="text-red-700 dark:text-red-400">
              {formError}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="h-11 rounded-full bg-black px-6 font-medium text-white disabled:opacity-60 dark:bg-white dark:text-black"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      )}

      {state !== "loading" && state.status === "no-access" && (
        <div className="flex flex-col gap-4">
          <p role="alert" className="text-lg font-medium">
            No access
          </p>
          <p>{state.email} is not a chair account.</p>
          <button
            onClick={signOut}
            className="h-11 rounded-full border border-zinc-400 px-6 font-medium"
          >
            Sign out
          </button>
        </div>
      )}

      {state !== "loading" && state.status === "admin" && (
        <div className="flex flex-col gap-4">
          <p role="status">Signed in as {state.email}.</p>
          <button
            onClick={signOut}
            className="h-11 rounded-full border border-zinc-400 px-6 font-medium"
          >
            Sign out
          </button>
        </div>
      )}

      <Link href="/" className="text-sm underline">
        Back to start
      </Link>
    </main>
  );
}
