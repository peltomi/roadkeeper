import { describe, expect, it } from "vitest";
import {
  annualFeeCents,
  extraPerUnitCents,
  formatEuros,
  parseEuros,
  repairShares,
  totalAnnualFeeCents,
  totalUnits,
} from "./fees";

// Demo data from SPEC.md: 8 shareholders, 200 units in total. Invented names.
const demoUnits = [40, 35, 30, 25, 25, 20, 15, 10];
const UNIT_PRICE = 450; // 4.50 EUR

describe("SPEC.md test table", () => {
  it("unit price 4.50 EUR, 40 units -> 180.00 EUR", () => {
    expect(formatEuros(annualFeeCents(40, UNIT_PRICE))).toBe("180.00");
  });

  it("unit price 4.50 EUR, all shareholders -> 900.00 EUR", () => {
    expect(totalUnits(demoUnits)).toBe(200);
    expect(formatEuros(totalAnnualFeeCents(demoUnits, UNIT_PRICE))).toBe("900.00");
  });

  it("repair 1200.00 EUR, extra per unit -> 6.00 EUR", () => {
    const r = extraPerUnitCents(120000, demoUnits);
    expect(r.ok && formatEuros(r.cents)).toBe("6.00");
  });

  it("repair 1200.00 EUR, 40 units -> 240.00 EUR", () => {
    const r = repairShares(120000, demoUnits);
    expect(r.ok && formatEuros(r.shares[0])).toBe("240.00");
  });

  it("repair 100.00 EUR, three shareholders with 1 unit -> 33.34 + 33.33 + 33.33", () => {
    const r = repairShares(10000, [1, 1, 1]);
    expect(r.ok && r.shares.map(formatEuros)).toEqual(["33.34", "33.33", "33.33"]);
  });
});

describe("repairShares", () => {
  it("always adds up exactly to the repair cost", () => {
    for (const cost of [0, 1, 2, 99, 10000, 123457, 120000, 2147483647]) {
      const r = repairShares(cost, demoUnits);
      expect(r.ok && r.shares.reduce((a, b) => a + b, 0)).toBe(cost);
    }
  });

  it("gives leftover cents to the largest remainders", () => {
    // 100 cents over 3:2:1 units -> exact 50, 33.33.., 16.66..; floors 50, 33, 16 (sum 99).
    // The 1 leftover cent goes to the largest remainder (16.66.., the third one).
    const r = repairShares(100, [3, 2, 1]);
    expect(r.ok && r.shares).toEqual([50, 33, 17]);
  });

  it("works with fractional units (two decimals)", () => {
    const r = repairShares(1000, [0.5, 1.5]);
    expect(r.ok && r.shares).toEqual([250, 750]);
  });

  it("returns an error instead of dividing when total units are 0", () => {
    expect(repairShares(120000, [])).toEqual({ ok: false, reason: "no-units" });
    expect(repairShares(120000, [0, 0])).toEqual({ ok: false, reason: "no-units" });
    expect(extraPerUnitCents(120000, [0])).toEqual({ ok: false, reason: "no-units" });
  });

  it("gives a share of 0 to a shareholder with 0 units", () => {
    const r = repairShares(100, [0, 1]);
    expect(r.ok && r.shares).toEqual([0, 100]);
  });
});

describe("annualFeeCents", () => {
  it("rounds to the nearest cent (half up)", () => {
    expect(annualFeeCents(0.5, 5)).toBe(3); // 2.5 -> 3
    expect(annualFeeCents(1.5, 1)).toBe(2); // 1.5 -> 2
    expect(annualFeeCents(0.33, 100)).toBe(33);
    expect(annualFeeCents(0.01, 49)).toBe(0); // 0.49 -> 0
  });

  it("is exact for fractional units that floats get wrong", () => {
    expect(annualFeeCents(1.15, 100)).toBe(115); // 1.15 * 100 = 114.99999 in floats
  });

  it("is 0 for 0 units or a 0 price", () => {
    expect(annualFeeCents(0, 450)).toBe(0);
    expect(annualFeeCents(40, 0)).toBe(0);
  });
});

describe("totalAnnualFeeCents", () => {
  it("is the sum of the rounded rows, so the column adds up", () => {
    const units = [0.5, 0.5, 0.5];
    const rows = units.map((u) => annualFeeCents(u, 5));
    expect(totalAnnualFeeCents(units, 5)).toBe(rows.reduce((a, b) => a + b, 0));
  });
});

describe("formatEuros", () => {
  it("formats cents as text with integer math", () => {
    expect(formatEuros(0)).toBe("0.00");
    expect(formatEuros(5)).toBe("0.05");
    expect(formatEuros(18000)).toBe("180.00");
    expect(formatEuros(3334)).toBe("33.34");
    expect(formatEuros(123456789)).toBe("1234567.89");
  });
});

describe("parseEuros", () => {
  it("accepts both a dot and a comma as the decimal separator", () => {
    expect(parseEuros("1234.56")).toBe(123456);
    expect(parseEuros("1234,56")).toBe(123456);
  });

  it("parses euro text to integer cents", () => {
    expect(parseEuros("4.50")).toBe(450);
    expect(parseEuros("4,5")).toBe(450);
    expect(parseEuros(" 12 ")).toBe(1200);
    expect(parseEuros("0.07")).toBe(7);
    expect(parseEuros("1200.00")).toBe(120000);
  });

  it("rejects bad input", () => {
    for (const s of ["", "abc", "-1", "1.234", "1e3", "4.", ".5x", "1,000.00"]) {
      expect(parseEuros(s)).toBeNull();
    }
  });

  it("rejects amounts above the database integer limit", () => {
    expect(parseEuros("21474836.47")).toBe(2147483647);
    expect(parseEuros("21474836.48")).toBeNull();
  });
});
