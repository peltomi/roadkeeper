"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { STATUS_COLOR, STATUS_LABEL, type Status } from "@/lib/reports";

export type MapReport = { id: string; lat: number; lng: number; status: Status };

type Props = {
  reports: MapReport[];
  selectedId?: string | null;
  // Without onSelect the markers are not clickable (used in the report view).
  onSelect?: (id: string) => void;
  label: string;
  className?: string;
};

export default function ReportsMap({ reports, selectedId, onSelect, label, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!box.current || map.current) return;
    const m = L.map(box.current).setView([63.2749, 29.1564], 13);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      layer.current = null;
    };
  }, []);

  // Redraw the markers and fit the view when the set of reports changes.
  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const r of reports) {
      const sel = r.id === selectedId;
      const marker = L.circleMarker([r.lat, r.lng], {
        radius: sel ? 12 : 9,
        color: sel ? "#000" : "#fff",
        weight: sel ? 4 : 3,
        fillColor: STATUS_COLOR[r.status],
        fillOpacity: 1,
        interactive: !!select.current,
      }).addTo(g);
      marker.bindTooltip(STATUS_LABEL[r.status]);
      marker.on("click", () => select.current?.(r.id));
    }
  }, [reports, selectedId]);

  const key = reports.map((r) => r.id).join(",");
  useEffect(() => {
    const m = map.current;
    if (!m || reports.length === 0) return;
    if (reports.length === 1) m.setView([reports[0].lat, reports[0].lng], 16);
    else m.fitBounds(L.latLngBounds(reports.map((r) => [r.lat, r.lng])), { padding: [30, 30] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <div
      ref={box}
      role="application"
      aria-label={label}
      className={className ?? "h-72 w-full rounded border border-zinc-400"}
    />
  );
}
