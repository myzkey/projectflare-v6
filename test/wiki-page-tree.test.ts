import { describe, expect, it } from "vitest";
import { pageAncestors, pageTree } from "../apps/web/src/entities/wiki-page/lib/page-tree";
import type { WikiPage } from "../apps/web/src/shared/api";

const page = (id: string, parent: string | null = null): WikiPage => ({
  id,
  project_id: "prj_1",
  parent_page_id: parent,
  title: id,
  slug: id,
  body_markdown: "",
  updated_at: "2026-12-01T00:00:00.000Z",
});

describe("the wiki's page tree", () => {
  const pages = [page("intro"), page("design"), page("urls", "design"), page("parts", "design"), page("deep", "urls")];

  it("lists each page followed by the pages under it, siblings in the order received", () => {
    expect(pageTree(pages).map((row) => [row.page.id, row.depth, row.hasChildren])).toEqual([
      ["intro", 0, false],
      ["design", 0, true],
      ["urls", 1, true],
      ["deep", 2, false],
      ["parts", 1, false],
    ]);
  });

  it("leaves out the pages under a collapsed page", () => {
    expect(pageTree(pages, new Set(["design"])).map((row) => row.page.id)).toEqual(["intro", "design"]);
  });

  it("puts pages with a missing parent, or in a loop, at the top", () => {
    const odd = [page("orphan", "gone"), page("a", "b"), page("b", "a"), page("self", "self")];
    expect(pageTree(odd).map((row) => [row.page.id, row.depth])).toEqual([
      ["orphan", 0],
      ["a", 0],
      ["b", 0],
      ["self", 0],
    ]);
    expect(pageAncestors(odd, odd[1])).toEqual([]);
  });

  it("gives the path from the top to a page", () => {
    expect(pageAncestors(pages, pages[4]).map((item) => item.id)).toEqual(["design", "urls"]);
    expect(pageAncestors(pages, pages[0])).toEqual([]);
  });
});
