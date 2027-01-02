"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { backend } from "@/lib/backend";
import { extraPerUnitCents, formatEuros, parseEuros, repairShares, totalUnits } from "@/lib/fees";
import { formatDate, STATUS_LABEL, type ReportRow, type Status } from "@/lib/reports";

const ReportsMap = dynamic(() => import("@/components/ReportsMap"), {
  ssr: false,
  loading: () => (
    <p role="status" className="flex h-64 items-center justify-center rounded border border-zinc-400">
      Loading map…
    </p>
  ),
});

type Report = ReportRow & { photo: string | null };
type Shareholder = { id: number; name: string; units: number };

export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [report, setReport] = useState<Report | null>(null);
  const [holders, setHolders] = useState<Shareholder[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [version, setVersion] = useState(0);

  const [status, setStatus] = useState<Status>("new");
  const [estimate, setEstimate] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([
      // Here, and only here, the photo is loaded.
      backend()
        .from("reports")
        .select("id, description, lat, lng, status, estimated_cost_cents, created_at, photo")
        .eq("id", id)
        .maybeSingle(),
      backend().from("shareholders").select("id, name, units").order("name"),
    ]).then(([r, h]) => {
      if (!live) return;
      if (r.error || h.error) return setLoadError("Could not load the report. Try again.");
      setLoadError("");
      if (!r.data) return setNotFound(true);
      const rep = r.data as Report;
      setReport(rep);
      setStatus(rep.status);
      setEstimate(rep.estimated_cost_cents === null ? "" : formatEuros(rep.estimated_cost_cents));
      setHolders(h.data as Shareholder[]);
    });
    return () => {
      live = false;
    };
  }, [id, version]);

  // Recomputed on every keystroke. Nothing here touches the network.
  const cost = estimate.trim() === "" ? null : parseEuros(estimate);
  const invalid = estimate.trim() !== "" && cost === null;
  const impact = useMemo(() => {
    if (cost === null || !holders) return null;
    const units = holders.map((h) => h.units);
    const extra = extraPerUnitCents(cost, units);
    const shares = repairShares(cost, units);
    if (!extra.ok || !shares.ok) return { noUnits: true as const };
    return {
      noUnits: false as const,
      extra: extra.cents,
      shares: shares.shares,
      units: totalUnits(units),
    };
  }, [cost, holders]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (invalid) return setSaveMsg({ ok: false, text: "Enter an amount like 1200.00, with at most 2 decimals." });
    setBusy(true);
    setSaveMsg(null);
    const { data, error } = await backend()
      .from("reports")
      .update({ status, estimated_cost_cents: cost })
      .eq("id", id)
      .select("id");
    setBusy(false);
    if (error || !data || data.length === 0) {
      return setSaveMsg({ ok: false, text: "Could not save. Try again." });
    }
    setSaveMsg({ ok: true, text: "Saved." });
  }

  const back = (
    <Link href="/admin/reports" className="inline-flex h-11 items-center self-start rounded-full border border-zinc-400 px-5 font-medium">
      ← All reports
    </Link>
  );

  if (loadError) {
    return (
      <>
        {back}
        <p role="alert" className="text-red-700 dark:text-red-400">
          {loadError}{" "}
          <button
            className="h-11 rounded-full border border-zinc-400 px-5 font-medium"
            onClick={() => setVersion((v) => v + 1)}
          >
            Retry
          </button>
        </p>
      </>
    );
  }
  if (notFound) {
    return (
      <>
        {back}
        <p role="alert">Report not found.</p>
      </>
    );
  }
  if (!report || !holders) {
    return (
      <>
        {back}
        <p role="status">Loading report…</p>
      </>
    );
  }

  return (
    <>
      {back}
      <h1 className="text-2xl font-semibold">Report</h1>
      <p className="text-sm">Sent {formatDate(report.created_at)}</p>
      <p className="whitespace-pre-wrap">{report.description}</p>

      {report.photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={report.photo}
          alt="Photo sent with the report"
          className="max-h-96 w-full rounded border border-zinc-400 object-contain"
        />
      ) : (
        <p>No photo.</p>
      )}

      <ReportsMap
        reports={[{ id: report.id, lat: report.lat, lng: report.lng, status }]}
        label="Map of the damage location"
        className="h-64 w-full rounded border border-zinc-400"
      />

      <form onSubmit={save} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Status</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={status === s}
                onClick={() => setStatus(s)}
                className={
                  "h-11 rounded-full border px-5 font-medium " +
                  (status === s
                    ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black"
                    : "border-zinc-400")
                }
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1 text-sm font-medium">
          Cost estimate (EUR)
          <input
            inputMode="decimal"
            value={estimate}
            onChange={(e) => setEstimate(e.target.value)}
            aria-invalid={invalid}
            aria-describedby="impact"
            className="w-48 rounded border border-zinc-400 bg-transparent px-3 py-2 text-base"
          />
        </label>

        <div>
          <button
            type="submit"
            disabled={busy}
            className="h-11 rounded-full bg-black px-6 font-medium text-white disabled:opacity-60 dark:bg-white dark:text-black"
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
        {saveMsg && (
          <p role={saveMsg.ok ? "status" : "alert"} className={saveMsg.ok ? "" : "text-red-700 dark:text-red-400"}>
            {saveMsg.text}
          </p>
        )}
      </form>

      <section id="impact" aria-live="polite" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Cost impact</h2>
        {invalid && (
          <p role="alert" className="text-red-700 dark:text-red-400">
            Enter an amount like 1200.00, with at most 2 decimals.
          </p>
        )}
        {!invalid && impact === null && <p>Type a cost estimate to see what each shareholder would pay.</p>}
        {impact?.noUnits && (
          <p role="alert">
            There are no road units, so the cost cannot be shared. Add shareholders with units first.
          </p>
        )}
        {impact && !impact.noUnits && cost !== null && (
          <>
            <p>
              <strong>{formatEuros(impact.extra)} EUR</strong> extra per road unit
              <span className="text-sm"> ({formatEuros(cost)} EUR over {impact.units} units)</span>
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <caption className="sr-only">Repair cost share per shareholder</caption>
                <thead>
                  <tr className="border-b border-zinc-400">
                    <th className="py-2 pr-4">Shareholder</th>
                    <th className="py-2 pr-4 text-right">Units</th>
                    <th className="py-2 text-right">Share (EUR)</th>
                  </tr>
                </thead>
                <tbody>
                  {holders.map((h, i) => (
                    <tr key={h.id} className="border-b border-zinc-200 dark:border-zinc-800">
                      <td className="py-2 pr-4">{h.name}</td>
                      <td className="py-2 pr-4 text-right">{h.units}</td>
                      <td className="py-2 text-right">{formatEuros(impact.shares[i])}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-semibold">
                    <th scope="row" className="py-2 pr-4">Total</th>
                    <td className="py-2 pr-4 text-right">{impact.units}</td>
                    <td className="py-2 text-right">
                      {formatEuros(impact.shares.reduce((a, b) => a + b, 0))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  );
}
