"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { getAuthState, type AuthState } from "@/lib/admin";
import { backend } from "@/lib/backend";

const links = [
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/shareholders", label: "Shareholders" },
  { href: "/admin/fees", label: "Annual fees" },
];

// usePathname reads the URL, so with Cache Components it must sit inside <Suspense>.
function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-4">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={pathname.startsWith(l.href) ? "page" : undefined}
          className={pathname.startsWith(l.href) ? "font-semibold underline" : "hover:underline"}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

// Browser-side guard: it only decides what to show. The real protection is
// row-level security in the database.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<AuthState | "loading">("loading");

  useEffect(() => {
    getAuthState().then((s) => {
      if (s.status === "signed-out") router.replace("/login");
      else setState(s);
    });
  }, [router]);

  // "Reset demo data": confirm in a modal dialog, then call the database function.
  const dialog = useRef<HTMLDialogElement>(null);
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  async function resetDemo() {
    setResetting(true);
    const { error } = await backend().rpc("reset_demo_data");
    setResetting(false);
    dialog.current?.close();
    if (error) {
      return setResetMsg({ ok: false, text: "Could not reset the demo data. Try again." });
    }
    setResetMsg({ ok: true, text: "Demo data was reset." });
    setDataVersion((v) => v + 1); // remounts the page so it reloads its data
  }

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
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-300 pb-4 dark:border-zinc-700">
        <Suspense fallback={null}>
          <AdminNav />
        </Suspense>
        <div className="flex items-center gap-4 text-sm">
          <span>{state.email}</span>
          <button
            onClick={signOut}
            className="h-11 rounded-full border border-zinc-400 px-5 font-medium"
          >
            Sign out
          </button>
        </div>
      </header>
      {resetMsg && (
        <p
          role={resetMsg.ok ? "status" : "alert"}
          className={resetMsg.ok ? "" : "text-red-700 dark:text-red-400"}
        >
          {resetMsg.text}
        </p>
      )}
      <main key={dataVersion} className="flex flex-col gap-6">
        <Suspense fallback={<p role="status">Loading…</p>}>{children}</Suspense>
      </main>
      <footer className="border-t border-zinc-300 pt-4 dark:border-zinc-700">
        <button
          type="button"
          onClick={() => dialog.current?.showModal()}
          className="h-11 rounded-full border border-red-700 px-5 font-medium text-red-700 dark:border-red-400 dark:text-red-400"
        >
          Reset demo data
        </button>
      </footer>
      <dialog
        ref={dialog}
        aria-labelledby="reset-title"
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-lg border border-zinc-400 bg-white p-6 text-black backdrop:bg-black/50 dark:bg-zinc-900 dark:text-white"
      >
        <h2 id="reset-title" className="text-lg font-semibold">
          Reset demo data?
        </h2>
        <p className="mt-2">
          This deletes all reports, shareholders and settings and replaces them with the demo
          data. It cannot be undone.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            autoFocus
            disabled={resetting}
            onClick={() => dialog.current?.close()}
            className="h-11 rounded-full border border-zinc-400 px-5 font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={resetting}
            onClick={resetDemo}
            className="h-11 rounded-full bg-red-700 px-5 font-medium text-white disabled:opacity-60"
          >
            {resetting ? "Resetting…" : "Yes, reset"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
