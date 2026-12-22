// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentOutline } from "../packages/ui/src/document-outline/document-outline";
import { Field } from "../packages/ui/src/field/field";
import { Input } from "../packages/ui/src/input/input";
import { MarkdownView } from "../packages/ui/src/markdown-view/markdown-view";
import { TreeNav } from "../packages/ui/src/tree-nav/tree-nav";

afterEach(cleanup);

describe("wiki building blocks", () => {
  it("gives headings ids and reports them in order, duplicates made unique", async () => {
    const onHeadings = vi.fn();
    render(
      <MarkdownView markdown={"## 基本ルール\n\ntext\n\n### Sub *part*\n\n## 基本ルール"} onHeadings={onHeadings} />,
    );
    expect(screen.getAllByRole("heading", { name: "基本ルール" }).map((heading) => heading.id)).toEqual([
      "基本ルール",
      "基本ルール-1",
    ]);
    await waitFor(() =>
      expect(onHeadings).toHaveBeenLastCalledWith([
        { id: "基本ルール", text: "基本ルール", level: 2 },
        { id: "sub-part", text: "Sub part", level: 3 },
        { id: "基本ルール-1", text: "基本ルール", level: 2 },
      ]),
    );
  });

  it("leaves headings without ids when no outline is asked for", () => {
    render(<MarkdownView markdown="## Title" />);
    expect(screen.getByRole("heading", { name: "Title" }).id).toBe("");
  });

  it("links the outline to the headings", () => {
    render(
      <DocumentOutline
        label="On this page"
        items={[
          { id: "a", text: "First", level: 2 },
          { id: "b", text: "Second", level: 3 },
        ]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "On this page" });
    expect(nav.querySelector('a[href="#b"]')?.textContent).toBe("Second");
    expect(screen.getByRole("link", { name: "First" }).getAttribute("aria-current")).toBe("location");
  });

  it("selects pages and opens or closes the ones with children", () => {
    const onSelect = vi.fn();
    const onToggle = vi.fn();
    render(
      <TreeNav
        label="Pages"
        items={[
          { id: "design", title: "Design", depth: 0, expanded: true },
          { id: "urls", title: "URLs", depth: 1, active: true, note: "Editing" },
        ]}
        onSelect={onSelect}
        onToggle={onToggle}
        toggleLabel={(title) => `Pages under ${title}`}
      />,
    );
    const toggle = screen.getByRole("button", { name: "Pages under Design" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledWith("design");
    fireEvent.click(screen.getByRole("button", { name: "URLs Editing" }));
    expect(onSelect).toHaveBeenCalledWith("urls");
    expect(screen.getByRole("button", { current: "page" }).textContent).toContain("URLs");
  });

  it("shows a field's error as a sentence under it", () => {
    render(
      <Field label="Due date" error="Due date must be after the start date">
        <Input name="due" />
      </Field>,
    );
    expect(screen.getByRole("textbox", { name: "Due date" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("Due date must be after the start date");
  });
});
