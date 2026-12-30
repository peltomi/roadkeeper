// Fee calculation. Pure functions, money in integer cents.
//
// Units are numeric(10,2) in the database, so they can have two decimals. They
// are converted to integer hundredths first, and all products and divisions use
// BigInt: cents x hundredths can pass 2^53 at the column limits.

export const MAX_CENTS = 2147483647; // Postgres integer limit

export type NoUnits = { ok: false; reason: "no-units" };

// 12.34 units -> 1234. Math.round removes float noise such as 1.15 * 100.
function hundredths(units: number): bigint {
  return BigInt(Math.round(Number(units) * 100));
}

export function totalUnits(units: number[]): number {
  return Number(units.reduce((sum, u) => sum + hundredths(u), 0n)) / 100;
}

// Annual fee = units x unit price, rounded to the nearest cent (half up).
export function annualFeeCents(units: number, unitPriceCents: number): number {
  const exactTimes200 = 2n * hundredths(units) * BigInt(unitPriceCents);
  return Number((exactTimes200 + 100n) / 200n);
}

// Sum of the rounded rows, so the fee column always adds up to the total.
export function totalAnnualFeeCents(units: number[], unitPriceCents: number): number {
  return units.reduce((sum, u) => sum + annualFeeCents(u, unitPriceCents), 0);
}

// Extra cost per unit, rounded to the nearest cent.
export function extraPerUnitCents(
  repairCostCents: number,
  units: number[],
): { ok: true; cents: number } | NoUnits {
  const total = units.reduce((sum, u) => sum + hundredths(u), 0n);
  if (total === 0n) return { ok: false, reason: "no-units" };
  const cents = (2n * BigInt(repairCostCents) * 100n + total) / (2n * total);
  return { ok: true, cents: Number(cents) };
}

// Repair share = cost x units / total units. Every share is rounded down, then
// the leftover cents go one at a time to the largest remainders (ties: first in
// the list). The shares add up exactly to the repair cost.
export function repairShares(
  repairCostCents: number,
  units: number[],
): { ok: true; shares: number[] } | NoUnits {
  const h = units.map(hundredths);
  const total = h.reduce((a, b) => a + b, 0n);
  if (total === 0n) return { ok: false, reason: "no-units" };

  const cost = BigInt(repairCostCents);
  const shares = h.map((u) => (cost * u) / total);
  const remainders = h.map((u) => (cost * u) % total);

  const leftover = Number(cost - shares.reduce((a, b) => a + b, 0n));
  const order = h
    .map((_, i) => i)
    .sort((a, b) =>
      remainders[a] === remainders[b] ? a - b : remainders[a] > remainders[b] ? -1 : 1,
    );
  for (let k = 0; k < leftover; k++) shares[order[k]] += 1n;

  return { ok: true, shares: shares.map(Number) };
}

// 18000 -> "180.00". Integer math, no toFixed on floats.
export function formatEuros(cents: number): string {
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return `${whole}.${String(rest).padStart(2, "0")}`;
}

// "4.50" or "4,5" -> 450. Null if not a plain amount with at most 2 decimals,
// or above the database integer limit.
export function parseEuros(text: string): number | null {
  const m = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!m) return null;
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || 0);
  return cents <= MAX_CENTS ? cents : null;
}
