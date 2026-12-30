"use client";

import { useEffect, useState } from "react";
import { backend } from "@/lib/backend";
import {
  annualFeeCents,
  formatEuros,
  parseEuros,
  totalAnnualFeeCents,
} from "@/lib/fees";

type Shareholder = { id: number; name: string; units: number };

export default function FeesPage() {
  const [rows, setRows] = useState<Shareholder[] | null>(null);
  const [priceCents, setPriceCents] = useState<number | null>(null);
  const [priceText, setPriceText] = useState("");
  const [loadError, setLoadError] = useState("");
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    Promise.all([
      backend().from("settings").select("unit_price_cents").maybeSingle(),
      backend().from("shareholders").select("id, name, units").order("name"),
    ]).then(([s, h]) => {
      if (!live) return;
      if (s.error || h.error || !s.data) {
        return setLoadError(
          s.error || h.error
            ? "Could not load fees. Try again."
            : "Settings are missing. Ask the administrator to restore them.",
        );
      }
      setLoadError("");
      setPriceCents(s.data.unit_price_cents);
      setPriceText(formatEuros(s.data.unit_price_cents));
      setRows(h.data as Shareholder[]);
    });
    return () => {
      live = false;
    };
  }, [version]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const cents = parseEuros(priceText);
    if (cents === null) {
      return setSaveMsg({ ok: false, text: "Enter an amount like 4.50, with at most 2 decimals." });
    }
    setBusy(true);
    setSaveMsg(null);
    const { data, error } = await backend()
      .from("settings")
      .update({ unit_price_cents: cents })
      .eq("id", true)
      .select();
    setBusy(false);
    if (error || !data || data.length === 0) {
      return setSaveMsg({ ok: false, text: "Could not save the unit price. Try again." });
    }
    setPriceCents(cents);
    setPriceText(formatEuros(cents));
    setSaveMsg({ ok: true, text: "Unit price saved." });
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Annual fees</h1>

      {loadError && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {loadError}{" "}
          <button className="underline" onClick={() => setVersion((v) => v + 1)}>
            Retry
          </button>
        </p>
      )}
      {!loadError && (!rows || priceCents === null) && <p role="status">Loading fees…</p>}

      {rows && priceCents !== null && (
        <>
          <form onSubmit={save} className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium">
              Unit price (EUR per road unit per year)
              <input
                inputMode="decimal"
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
                className="w-40 rounded border border-zinc-400 bg-transparent px-3 py-2 text-base"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="h-11 rounded-full bg-black px-6 font-medium text-white disabled:opacity-60 dark:bg-white dark:text-black"
            >
              {busy ? "Saving…" : "Save price"}
            </button>
          </form>
          {saveMsg && (
            <p
              role={saveMsg.ok ? "status" : "alert"}
              className={saveMsg.ok ? "" : "text-red-700 dark:text-red-400"}
            >
              {saveMsg.text}
            </p>
          )}

          {rows.length === 0 ? (
            <p>No shareholders yet. Add them on the Shareholders page.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <caption className="sr-only">Annual fee per shareholder</caption>
                <thead>
                  <tr className="border-b border-zinc-400">
                    <th className="py-2 pr-4">Shareholder</th>
                    <th className="py-2 pr-4 text-right">Units</th>
                    <th className="py-2 text-right">Annual fee (EUR)</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-zinc-200 dark:border-zinc-800">
                      <td className="py-2 pr-4">{r.name}</td>
                      <td className="py-2 pr-4 text-right">{r.units}</td>
                      <td className="py-2 text-right">
                        {formatEuros(annualFeeCents(r.units, priceCents))}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-semibold">
                    <th scope="row" className="py-2 pr-4">
                      Total
                    </th>
                    <td className="py-2 pr-4 text-right">
                      {rows.reduce((a, r) => a + Number(r.units), 0)}
                    </td>
                    <td className="py-2 text-right">
                      {formatEuros(
                        totalAnnualFeeCents(
                          rows.map((r) => r.units),
                          priceCents,
                        ),
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
