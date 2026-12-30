"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export type Point = { lat: number; lng: number };

type Props = {
  point: Point | null;
  // Bumped by the page when "Use my location" succeeds, to move the map there.
  flyTo: { point: Point; id: number } | null;
  onPick: (p: Point) => void;
};

const START: Point = { lat: 63.2749, lng: 29.1564 };

export default function LocationMap({ point, flyTo, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.CircleMarker | null>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current).setView([START.lat, START.lng], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) =>
      pick.current({ lat: e.latlng.lat, lng: e.latlng.lng }),
    );
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !point) return;
    if (marker.current) marker.current.setLatLng([point.lat, point.lng]);
    else
      marker.current = L.circleMarker([point.lat, point.lng], {
        radius: 9,
        color: "#fff",
        weight: 3,
        fillColor: "#dc2626",
        fillOpacity: 1,
      }).addTo(m);
  }, [point]);

  useEffect(() => {
    if (flyTo) map.current?.setView([flyTo.point.lat, flyTo.point.lng], 16);
  }, [flyTo]);

  function useCentre() {
    const c = map.current?.getCenter();
    if (c) onPick({ lat: c.lat, lng: c.lng });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <div
          ref={box}
          role="application"
          aria-label="Map. Tap to choose the place, or use the arrow keys to move the map and the button below to choose its centre."
          className="h-72 w-full rounded border border-zinc-400"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 z-[500] h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-black/60"
        />
      </div>
      <button
        type="button"
        onClick={useCentre}
        className="h-11 self-start rounded-full border border-zinc-400 px-5 font-medium"
      >
        Use map centre
      </button>
    </div>
  );
}
