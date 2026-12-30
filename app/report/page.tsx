"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState } from "react";
import type { Point } from "@/components/LocationMap";
import { backend } from "@/lib/backend";
import { PhotoError, preparePhoto } from "@/lib/photo";

const LocationMap = dynamic(() => import("@/components/LocationMap"), {
  ssr: false,
  loading: () => (
    <p role="status" className="flex h-72 items-center justify-center rounded border border-zinc-400">
      Loading map…
    </p>
  ),
});

const input = "rounded border border-zinc-400 bg-transparent px-3 py-2 text-base";
const secondary = "h-11 rounded-full border border-zinc-400 px-5 font-medium";

export default function ReportPage() {
  const [description, setDescription] = useState("");
  const [point, setPoint] = useState<Point | null>(null);
  const [flyTo, setFlyTo] = useState<{ point: Point; id: number } | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [locMsg, setLocMsg] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMsg, setPhotoMsg] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [sendMsg, setSendMsg] = useState("");
  const [fieldMsg, setFieldMsg] = useState("");
  const [sent, setSent] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function useMyLocation() {
    setLocMsg("");
    if (!("geolocation" in navigator)) {
      return setLocMsg("Location is not available. Tap the map to choose the place.");
    }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPoint(p);
        setFlyTo({ point: p, id: Date.now() });
        setLocBusy(false);
      },
      () => {
        setLocMsg("Location is not available. Tap the map to choose the place.");
        setLocBusy(false);
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setPhotoMsg("");
    setPhoto(null);
    if (!file) return;
    setPhotoBusy(true);
    try {
      setPhoto(await preparePhoto(file));
    } catch (err) {
      setPhotoMsg(err instanceof PhotoError ? err.message : "Could not prepare the photo.");
      setFileKey((k) => k + 1);
    } finally {
      setPhotoBusy(false);
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSendMsg("");
    const text = description.trim();
    if (text.length < 5 || text.length > 1000) {
      return setFieldMsg("Describe the damage in 5 to 1000 characters.");
    }
    if (!point) {
      return setFieldMsg("Choose the location: use your location or tap the map.");
    }
    setFieldMsg("");
    setSending(true);
    // No .select(): signed-out visitors may insert but not read, so asking for
    // the row back would fail.
    const row: Record<string, unknown> = { description: text, lat: point.lat, lng: point.lng };
    if (photo) row.photo = photo;
    const { error } = await backend().from("reports").insert(row);
    setSending(false);
    if (error) {
      setSendMsg(
        error.message?.includes("Report limit")
          ? "Too many reports have been sent today. Please try again later."
          : "Could not send the report. Everything you entered is kept. Check your connection and try again.",
      );
      return;
    }
    setSent(true);
  }

  function reset() {
    setDescription("");
    setPoint(null);
    setFlyTo(null);
    setPhoto(null);
    setPhotoMsg("");
    setLocMsg("");
    setSendMsg("");
    setFieldMsg("");
    setFileKey((k) => k + 1);
    setSent(false);
  }

  if (sent) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-6 py-16">
        <h1 className="text-2xl font-semibold">Thank you</h1>
        <p role="status">Your report was sent to the road cooperative.</p>
        <div className="flex gap-3">
          <button onClick={reset} className={secondary}>
            Send another report
          </button>
          <Link href="/" className={`${secondary} flex items-center`}>
            Back to start
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-6 py-10">
      <h1 className="text-2xl font-semibold">Report road damage</h1>

      <form onSubmit={send} noValidate className="flex flex-col gap-6">
        <label className="flex flex-col gap-1 text-sm font-medium">
          What is damaged?
          <textarea
            required
            rows={4}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-describedby="desc-count"
            className={input}
          />
          <span id="desc-count" className="font-normal text-zinc-600 dark:text-zinc-400">
            {description.trim().length} / 1000 characters, at least 5
          </span>
        </label>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-medium">Location</legend>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={useMyLocation} disabled={locBusy} className={secondary}>
              {locBusy ? "Finding you…" : "Use my location"}
            </button>
            <span role="status" className="text-sm">
              {point
                ? `Chosen: ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`
                : "No location chosen yet."}
            </span>
          </div>
          {locMsg && (
            <p role="alert" className="text-red-700 dark:text-red-400">
              {locMsg}
            </p>
          )}
          <LocationMap point={point} flyTo={flyTo} onPick={setPoint} />
        </fieldset>

        <div className="flex flex-col gap-2">
          <span id="photo-label" className="text-sm font-medium">
            Photo (optional)
          </span>
          {/* The real file input is hidden from view and from the tab order; the
              buttons below open it. No "capture" attribute, so a phone offers
              both the camera and the photo library. */}
          <input
            key={fileKey}
            ref={fileInput}
            id="photo"
            type="file"
            accept="image/*"
            onChange={onFile}
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={photoBusy}
              aria-describedby="photo-label photo-note"
              className={secondary}
            >
              {photo ? "Change photo" : "Add a photo"}
            </button>
            {photo && (
              <button
                type="button"
                onClick={() => {
                  setPhoto(null);
                  setFileKey((k) => k + 1);
                }}
                className={secondary}
              >
                Remove photo
              </button>
            )}
          </div>
          <p id="photo-note" className="text-sm text-zinc-600 dark:text-zinc-400">
            Please avoid faces and licence plates.
          </p>
          <p role="status" className="min-h-0">
            {photoBusy ? "Preparing photo…" : photo ? "Photo added." : ""}
          </p>
          {photoMsg && (
            <p role="alert" className="text-red-700 dark:text-red-400">
              {photoMsg}
            </p>
          )}
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Preview of the chosen photo" className="max-h-40 self-start rounded" />
          )}
        </div>

        {fieldMsg && (
          <p role="alert" className="text-red-700 dark:text-red-400">
            {fieldMsg}
          </p>
        )}
        {sendMsg && (
          <p role="alert" className="text-red-700 dark:text-red-400">
            {sendMsg}
          </p>
        )}
        <button
          type="submit"
          disabled={sending || photoBusy}
          className="h-12 rounded-full bg-black px-6 font-medium text-white disabled:opacity-60 dark:bg-white dark:text-black"
        >
          {sending ? "Sending…" : "Send report"}
        </button>
      </form>

      <Link href="/" className="text-sm underline">
        Back to start
      </Link>
    </main>
  );
}
