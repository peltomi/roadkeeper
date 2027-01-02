export type Status = "new" | "in_progress" | "fixed";

export const STATUS_LABEL: Record<Status, string> = {
  new: "New",
  in_progress: "In progress",
  fixed: "Fixed",
};

export const STATUS_COLOR: Record<Status, string> = {
  new: "#dc2626",
  in_progress: "#d97706",
  fixed: "#16a34a",
};

// Columns for the list. "photo" is left out on purpose: a photo can be 300 kB,
// so it is loaded only in the report view.
export const LIST_COLUMNS = "id, description, lat, lng, status, estimated_cost_cents, created_at";

export type ReportRow = {
  id: string;
  description: string;
  lat: number;
  lng: number;
  status: Status;
  estimated_cost_cents: number | null;
  created_at: string;
};

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
