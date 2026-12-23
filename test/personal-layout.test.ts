import { describe, expect, it } from "vitest";
import {
  defaultOverviewLayout,
  moveSection,
  parseOverviewLayout,
  toggleSection,
} from "../apps/web/src/pages/overview/model/overview-layout";
import { applyOrder, moveId, parseIdList } from "../apps/web/src/shared/lib/personal-layout";

describe("personal order", () => {
  it("puts items in the saved order, and items it does not name after them", () => {
    const items = ["a", "b", "c", "d"].map((id) => ({ id }));
    expect(applyOrder(items, ["c", "a", "gone"], (item) => item.id).map((item) => item.id)).toEqual([
      "c",
      "a",
      "b",
      "d",
    ]);
  });

  it("moves an id into another's place, within the list", () => {
    expect(moveId(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
    expect(moveId(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(moveId(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
    expect(moveId(["a", "b", "c"], "x", 0)).toEqual(["a", "b", "c"]);
  });

  it("reads only lists of ids from storage", () => {
    expect(parseIdList(["a", 1, null, "b"])).toEqual(["a", "b"]);
    expect(parseIdList({ a: 1 })).toEqual([]);
  });
});

describe("overview layout", () => {
  it("keeps every card once, adding cards a saved layout does not know", () => {
    const layout = parseOverviewLayout({ main: ["flow", "flow", "nope", "stats"], aside: ["activity"], hidden: ["x"] });
    // "stats" was removed: an old saved layout is read without it.
    expect(layout.main).toEqual(["flow", "milestones", "byStatus", "byMember"]);
    expect(layout.aside).toEqual(["activity", "about", "dueSoon"]);
    expect(layout.hidden).toEqual([]);
    expect(parseOverviewLayout("broken")).toEqual(defaultOverviewLayout);
  });

  it("moves cards within their column and hides them", () => {
    const moved = moveSection(defaultOverviewLayout, "flow", { delta: -1 });
    expect(moved.main).toEqual(["milestones", "byStatus", "flow", "byMember"]);
    expect(moveSection(defaultOverviewLayout, "activity", { index: 0 }).aside).toEqual([
      "activity",
      "about",
      "dueSoon",
    ]);
    // The breakdowns and flow metrics start hidden; the rest is shown.
    expect(defaultOverviewLayout.hidden).toEqual(["byStatus", "byMember", "flow"]);
    const hidden = toggleSection(defaultOverviewLayout, "about");
    expect(hidden.hidden).toEqual(["byStatus", "byMember", "flow", "about"]);
    expect(toggleSection(hidden, "about").hidden).toEqual(["byStatus", "byMember", "flow"]);
    expect(toggleSection(defaultOverviewLayout, "flow").hidden).toEqual(["byStatus", "byMember"]);
  });
});
