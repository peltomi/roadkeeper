import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-zinc-50 px-6 py-24 text-center dark:bg-black">
      <h1 className="text-4xl font-semibold tracking-tight text-black dark:text-zinc-50">
        RoadKeeper
      </h1>
      <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        Report damage on your private road with a photo and a map location, and
        see what each repair costs every shareholder.
      </p>
      <div className="flex w-full max-w-sm flex-col gap-4 text-base font-medium sm:max-w-none sm:flex-row sm:justify-center">
        <Link
          href="/report"
          className="flex h-12 items-center justify-center rounded-full bg-black px-6 text-white transition-colors hover:bg-zinc-700 dark:bg-white dark:text-black dark:hover:bg-zinc-300"
        >
          Report road damage
        </Link>
        <Link
          href="/login"
          className="flex h-12 items-center justify-center rounded-full border border-solid border-black/20 px-6 text-black transition-colors hover:bg-black/5 dark:border-white/25 dark:text-white dark:hover:bg-white/10"
        >
          Chair sign-in
        </Link>
      </div>
    </main>
  );
}
