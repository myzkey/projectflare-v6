import { describe, expect, it } from "vitest";
import { parseTypedDate } from "../packages/ui/src/date-field/date-field";

describe("parseTypedDate", () => {
  const today = new Date(2026, 11, 23);

  it("reads a full day in any of the usual separators", () => {
    expect(parseTypedDate("2026-12-25", today)).toBe("2026-12-25");
    expect(parseTypedDate("2027/1/5", today)).toBe("2027-01-05");
    expect(parseTypedDate(" 2027.01.05 ", today)).toBe("2027-01-05");
  });

  it("takes a month and day as this year's", () => {
    expect(parseTypedDate("12/25", today)).toBe("2026-12-25");
    expect(parseTypedDate("1/5", today)).toBe("2026-01-05");
  });

  it("refuses days that do not exist and other text", () => {
    expect(parseTypedDate("2026-02-30", today)).toBeNull();
    expect(parseTypedDate("13/1", today)).toBeNull();
    expect(parseTypedDate("tomorrow", today)).toBeNull();
    expect(parseTypedDate("", today)).toBeNull();
  });
});
