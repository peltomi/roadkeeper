"use client";

import { useEffect, useState } from "react";
import { backend } from "@/lib/backend";

type Shareholder = { id: number; name: string; property: string; units: number };
type Form = { id: number | null; name: string; property: string; units: string };

const empty: Form = { id: null, name: "", property: "", units: "" };
const input = "rounded border border-zinc-400 bg-transparent px-3 py-2 text-base";
const button = "h-11 rounded-full border border-zinc-400 px-5 font-medium";

// Returns an error text, or the clean row to save.
function validate(f: Form): string | { name: string; property: string; units: number } {
  const name = f.name.trim();
  const property = f.property.trim();
  if (name.length < 1 || name.length > 200) return "Name must be 1 to 200 characters.";
  if (property.length > 200) return "Property must be at most 200 characters.";
  if (!/^\d{1,8}([.,]\d{1,2})?$/.test(f.units.trim()))
    return "Road units must be a number of 0 or more, with at most 2 decimals.";
  return { name, property, units: Number(f.units.trim().replace(",", ".")) };
}

export default function ShareholdersPage() {
  const [rows, setRows] = useState<Shareholder[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState<Form>(empty);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    let live = true;
    backend()
      .from("shareholders")
      .select("id, name, property, units")
      .order("name")
      .then(({ data, error }) => {
        if (!live) return;
        if (error) return setLoadError("Could not load shareholders. Try again.");
        setLoadError("");
        setRows(data as Shareholder[]);
      });
    return () => {
      live = false;
    };
  }, [version]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const v = validate(form);
    if (typeof v === "string") return setFormError(v);
    setBusy(true);
    setFormError("");
    const q = backend().from("shareholders");
    const { error } = form.id === null ? await q.insert(v) : await q.update(v).eq("id", form.id);
    setBusy(false);
    if (error) return setFormError("Could not save. Your input is kept, try again.");
    setForm(empty);
    reload();
  }

  async function remove(id: number) {
    setBusy(true);
    const { error } = await backend().from("shareholders").delete().eq("id", id);
    setBusy(false);
    setConfirmId(null);
    if (error) return setLoadError("Could not delete. Try again.");
    reload();
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Shareholders</h1>

      {loadError && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {loadError}{" "}
          <button className="underline" onClick={reload}>
            Retry
          </button>
        </p>
      )}
      {!rows && !loadError && <p role="status">Loading shareholders…</p>}
      {rows && rows.length === 0 && <p>No shareholders yet. Add the first one below.</p>}

      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <caption className="sr-only">Shareholders</caption>
            <thead>
              <tr className="border-b border-zinc-400">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Property</th>
                <th className="py-2 pr-4 text-right">Road units</th>
                <th className="py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-zinc-200 dark:border-zinc-800">
                  <td className="py-2 pr-4">{r.name}</td>
                  <td className="py-2 pr-4">{r.property}</td>
                  <td className="py-2 pr-4 text-right">{r.units}</td>
                  <td className="flex flex-wrap justify-end gap-2 py-2">
                    {confirmId === r.id ? (
                      <>
                        <span className="self-center">Delete {r.name}?</span>
                        <button disabled={busy} onClick={() => remove(r.id)} className={button}>
                          Yes, delete
                        </button>
                        <button onClick={() => setConfirmId(null)} className={button}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setFormError("");
                            setForm({
                              id: r.id,
                              name: r.name,
                              property: r.property,
                              units: String(r.units),
                            });
                          }}
                          className={button}
                          aria-label={`Edit ${r.name}`}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setConfirmId(r.id)}
                          className={button}
                          aria-label={`Delete ${r.name}`}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={save} className="flex flex-col gap-4 rounded border border-zinc-300 p-4 dark:border-zinc-700">
        <h2 className="text-lg font-semibold">
          {form.id === null ? "Add shareholder" : "Edit shareholder"}
        </h2>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Name
          <input
            required
            maxLength={200}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Property
          <input
            maxLength={200}
            value={form.property}
            onChange={(e) => setForm({ ...form, property: e.target.value })}
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Road units
          <input
            required
            inputMode="decimal"
            value={form.units}
            onChange={(e) => setForm({ ...form, units: e.target.value })}
            className={input}
          />
        </label>
        {formError && (
          <p role="alert" className="text-red-700 dark:text-red-400">
            {formError}
          </p>
        )}
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={busy}
            className="h-11 rounded-full bg-black px-6 font-medium text-white disabled:opacity-60 dark:bg-white dark:text-black"
          >
            {busy ? "Saving…" : form.id === null ? "Add" : "Save"}
          </button>
          {form.id !== null && (
            <button
              type="button"
              onClick={() => {
                setForm(empty);
                setFormError("");
              }}
              className={button}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </>
  );
}
