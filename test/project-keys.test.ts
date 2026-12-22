import { describe, expect, it } from "vitest";
import {
  isProjectKey,
  normalizeProjectKey,
  parseTaskKey,
  suggestProjectKey,
  taskKeyOf,
} from "../packages/core/src/domain/project";

describe("project keys", () => {
  it("are 2 to 6 uppercase letters or digits, starting with a letter", () => {
    for (const key of ["PF", "WEB2", "ABCDEF"]) expect(isProjectKey(key), key).toBe(true);
    for (const key of ["P", "pf", "2PF", "ABCDEFG", "P-F", ""]) expect(isProjectKey(key), key).toBe(false);
    expect(normalizeProjectKey(" pf ")).toBe("PF");
  });

  it("are suggested from the initials of a slug's or name's words, or its first letters", () => {
    expect(suggestProjectKey("website-redesign")).toBe("WR");
    expect(suggestProjectKey("Cloudflare Native MVP")).toBe("CNM");
    expect(suggestProjectKey("one-two-three-four-five")).toBe("OTTF");
    expect(suggestProjectKey("mobile")).toBe("MOB");
    expect(suggestProjectKey("2027-launch")).toBe("LAU");
    expect(suggestProjectKey("x")).toBe("PRJ");
    expect(suggestProjectKey("社内ツール")).toBe("PRJ");
    expect(suggestProjectKey("café-crème")).toBe("CC");
  });
});

describe("task keys", () => {
  it("join the project's key and the task's number", () => {
    expect(taskKeyOf("PF", 142)).toBe("PF-142");
    expect(taskKeyOf(null, 142)).toBeNull();
    expect(taskKeyOf("PF", null)).toBeNull();
  });

  it("are parsed back, case ignored", () => {
    expect(parseTaskKey("pf-142")).toEqual({ key: "PF", number: 142 });
    expect(parseTaskKey(" WEB2-7 ")).toEqual({ key: "WEB2", number: 7 });
    for (const value of ["PF-0", "PF-", "PF142", "-1", "P-1", "PF-01"]) expect(parseTaskKey(value), value).toBeNull();
  });
});
