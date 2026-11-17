import { describe, expect, it } from "vitest";
import { formatTimecode, parseTimecode } from "./timecode";

describe("formatTimecode", () => {
  it("formate les secondes", () => {
    expect(formatTimecode(0)).toBe("00:00:00");
    expect(formatTimecode(65)).toBe("00:01:05");
    expect(formatTimecode(3725.9)).toBe("01:02:05");
    expect(formatTimecode(360000)).toBe("100:00:00");
  });
  it("ramène les valeurs invalides ou négatives à 0", () => {
    expect(formatTimecode(-5)).toBe("00:00:00");
    expect(formatTimecode(NaN)).toBe("00:00:00");
  });
});

describe("parseTimecode", () => {
  it("accepte HH:MM:SS", () => {
    expect(parseTimecode("00:00:00")).toBe(0);
    expect(parseTimecode("01:02:05")).toBe(3725);
    expect(parseTimecode(" 00:59:59 ")).toBe(3599);
    expect(parseTimecode("100:00:00")).toBe(360000);
  });
  it("refuse les formats invalides", () => {
    expect(parseTimecode("")).toBeNull();
    expect(parseTimecode("1:02:03")).toBeNull();
    expect(parseTimecode("00:60:00")).toBeNull();
    expect(parseTimecode("00:00:60")).toBeNull();
    expect(parseTimecode("00:00")).toBeNull();
    expect(parseTimecode("ab:cd:ef")).toBeNull();
  });
});
