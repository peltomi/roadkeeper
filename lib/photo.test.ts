import { describe, expect, it } from "vitest";
import { MAX_DATA_URL, MAX_SIDE, encodeUnderLimit, fitSize } from "./photo";

describe("fitSize", () => {
  it("keeps small images as they are", () => {
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
  it("scales the long side to 1280 and keeps the ratio", () => {
    expect(fitSize(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitSize(3000, 4000)).toEqual({ width: 960, height: 1280 });
  });
  it("never returns 0 for extreme ratios", () => {
    expect(fitSize(100000, 10)).toEqual({ width: MAX_SIDE, height: 1 });
  });
  it("applies an extra scale factor", () => {
    expect(fitSize(4000, 3000, 0.5)).toEqual({ width: 640, height: 480 });
  });
});

describe("encodeUnderLimit", () => {
  const url = (n: number) => "data:image/jpeg;base64," + "A".repeat(n);

  it("uses the first try when it fits", () => {
    const calls: [number, number][] = [];
    const out = encodeUnderLimit((s, q) => (calls.push([s, q]), url(100)));
    expect(out).toBe(url(100));
    expect(calls).toEqual([[1, 0.85]]);
  });

  it("lowers quality first, then the size, until it fits", () => {
    // Size grows with quality and scale squared, like a real JPEG.
    const encode = (s: number, q: number) => url(Math.round(900000 * s * s * q));
    const out = encodeUnderLimit(encode)!;
    expect(out.length).toBeLessThanOrEqual(MAX_DATA_URL);
  });

  it("gives up with null when nothing fits, and always terminates", () => {
    let calls = 0;
    const out = encodeUnderLimit(() => (calls++, url(MAX_DATA_URL + 1)));
    expect(out).toBeNull();
    expect(calls).toBeLessThan(100);
  });

  it("accepts exactly the limit", () => {
    const exact = "x".repeat(MAX_DATA_URL);
    expect(encodeUnderLimit(() => exact)).toBe(exact);
  });
});
