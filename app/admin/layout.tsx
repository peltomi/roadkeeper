"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getAuthState, type AuthState } from "@/lib/admin";
import { backend } from "@/lib/backend";

// Reports (section 4) is not built yet, so it is not linked.
const links = [
  { href: "/admin/shareholders", label: "Shareholders" },
  { href: "/admin/fees", label: "Annual fees" },
];

// Browser-side guard: it only decides what to show. The real protection is
// row-level security in the database.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<AuthState | "loading">("loading");

  useEffect(() => {
    getAuthState().then((s) => {
      if (s.status === "signed-out") router.replace("/login");
      else setState(s);
    });
  }, [router]);

  async function signOut() {
    await backend().auth.signOut();
    router.replace("/login");
  }

  if (state === "loading" || state.status === "signed-out") {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <p role="status">Checking sign-in…</p>
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <p role="alert" className="text-red-700 dark:text-red-400">
          {state.message}
        </p>
      </main>
    );
  }

  if (state.status === "no-access") {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-6 py-16">
        <p role="alert" className="text-lg font-medium">
          No access
        </p>
        <p>{state.email} is not a chair account.</p>
        <div>
          <button
            onClick={signOut}
            className="h-11 rounded-full border border-zinc-400 px-6 font-medium"
          >
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-300 pb-4 dark:border-zinc-700">
        <nav aria-label="Admin" className="flex flex-wrap gap-4">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname === l.href ? "page" : undefined}
              className={
                pathname === l.href ? "font-semibold underline" : "hover:underline"
              }
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4 text-sm">
          <span>{state.email}</span>
          <button onClick={signOut} className="underline">
            Sign out
          </button>
        </div>
      </header>
      <main className="flex flex-col gap-6">{children}</main>
    </div>
  );
}
