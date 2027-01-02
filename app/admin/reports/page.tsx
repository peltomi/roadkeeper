"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { backend } from "@/lib/backend";
import { formatEuros } from "@/lib/fees";
import {
  formatDate,
  LIST_COLUMNS,
  STATUS_COLOR,
  STATUS_LABEL,
  type ReportRow,
  type Status,
} from "@/lib/reports";

const ReportsMap = dynamic(() => import("@/components/ReportsMap"), {
  ssr: false,
  loading: () => (
    <p role="status" className="flex h-72 items-center justify-center rounded border border-zinc-400">
      Loading map…
    </p>
  ),
});

type Filter = Status | "all";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "new", label: STATUS_LABEL.new },
  { value: "in_progress", label: STATUS_LABEL.in_progress },
  { value: "fixed", label: STATUS_LABEL.fixed },
];

export default function ReportsPage() {
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [version, setVersion] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    // The list query does not ask for "photo". Photos load in the report view.
    backend()
      .from("reports")
      .select(LIST_COLUMNS)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!live) return;
        if (error) return setLoadError("Could not load reports. Try again.");
        setLoadError("");
        setRows(data as ReportRow[]);
      });
    return () => {
      live = false;
    };
  }, [version]);

  const shown = useMemo(
    () => (rows ?? []).filter((r) => filter === "all" || r.status === filter),
    [rows, filter],
  );

  return (
    <>
      <h1 className="text-2xl font-semibold">Reports</h1>

      {loadError && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {loadError}{" "}
          <button
            className="h-11 rounded-full border border-zinc-400 px-5 font-medium"
            onClick={() => setVersion((v) => v + 1)}
          >
            Retry
          </button>
        </p>
      )}
      {!loadError && !rows && <p role="status">Loading reports…</p>}

      {rows && (
        <>
          <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => {
              const on = filter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setFilter(f.value);
                    setSelected(null);
                  }}
                  className={
                    "h-11 rounded-full border px-5 font-medium " +
                    (on
                      ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black"
                      : "border-zinc-400")
                  }
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {shown.length === 0 ? (
            <p>{rows.length === 0 ? "No reports yet." : "No reports with this status."}</p>
          ) : (
            <>
              <ReportsMap
                reports={shown}
                selectedId={selected}
                onSelect={setSelected}
                label="Map of reports. Each dot is a report; the list below has the same reports."
              />
              <ul className="flex flex-col gap-3">
                {shown.map((r) => (
                  <li
                    key={r.id}
                    className={
                      "flex flex-col gap-2 rounded border p-4 " +
                      (r.id === selected ? "border-black dark:border-white" : "border-zinc-300 dark:border-zinc-700")
                    }
                  >
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="inline-flex items-center gap-2 font-medium">
                        <span
                          aria-hidden
                          className="inline-block h-3 w-3 rounded-full"
                          style={{ background: STATUS_COLOR[r.status] }}
                        />
                        {STATUS_LABEL[r.status]}
                      </span>
                      <span>{formatDate(r.created_at)}</span>
                      <span>
                        {r.estimated_cost_cents === null
                          ? "No estimate yet"
                          : `Estimate ${formatEuros(r.estimated_cost_cents)} EUR`}
                      </span>
                    </div>
                    <p className="line-clamp-2">{r.description}</p>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/admin/reports/${r.id}`}
                        className="inline-flex h-11 items-center rounded-full bg-black px-5 font-medium text-white dark:bg-white dark:text-black"
                      >
                        Open report
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSelected(r.id)}
                        className="h-11 rounded-full border border-zinc-400 px-5 font-medium"
                      >
                        Show on map
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  );
}
