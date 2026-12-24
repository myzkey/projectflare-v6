// @vitest-environment jsdom

import { createEvent, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentOutline } from "../packages/ui/src/document-outline/document-outline";
import { Field } from "../packages/ui/src/field/field";
import { Input } from "../packages/ui/src/input/input";
import { MarkdownView } from "../packages/ui/src/markdown-view/markdown-view";
import { Table, TableHead, TableHeaderCell } from "../packages/ui/src/table/table";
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

  it("moves an item before, after or under another by where it is dropped, or to the end, and adds one under an item", () => {
    const onMove = vi.fn();
    const onAdd = vi.fn();
    render(
      <TreeNav
        label="Pages"
        items={[
          { id: "design", title: "Design", depth: 0, expanded: true },
          { id: "urls", title: "URLs", depth: 1 },
          { id: "ops", title: "Ops", depth: 0 },
        ]}
        onSelect={() => {}}
        move={{
          onMove,
          canMove: (id, target) => !(id === "design" && target.id === "urls"),
          topLabel: "To the top",
        }}
        addChild={{ label: (title) => `Add under ${title}`, onAdd }}
      />,
    );
    const row = (title: string) => {
      const li = screen.getByRole("button", { name: title }).closest("li") as HTMLElement;
      // Each row 40px tall: its top and bottom quarters are "before" and "after".
      li.getBoundingClientRect = () => ({ top: 0, height: 40 }) as DOMRect;
      return li;
    };
    const transfer = { setData: () => {}, dropEffect: "", effectAllowed: "" };
    // jsdom's drag events carry no pointer position: it is set on each event.
    const dropAt = (title: string, clientY: number) => {
      for (const make of [createEvent.dragOver, createEvent.drop]) {
        const event = make(row(title), { dataTransfer: transfer });
        Object.defineProperty(event, "clientY", { value: clientY });
        fireEvent(row(title), event);
      }
    };

    // The strip for the end shows only while dragging.
    expect(screen.queryByText("To the top")).toBeNull();
    fireEvent.dragStart(row("URLs"), { dataTransfer: transfer });
    dropAt("Ops", 20);
    expect(onMove).toHaveBeenLastCalledWith("urls", { id: "ops", place: "inside" });

    fireEvent.dragStart(row("URLs"), { dataTransfer: transfer });
    dropAt("Ops", 2);
    expect(onMove).toHaveBeenLastCalledWith("urls", { id: "ops", place: "before" });

    fireEvent.dragStart(row("URLs"), { dataTransfer: transfer });
    dropAt("Design", 38);
    expect(onMove).toHaveBeenLastCalledWith("urls", { id: "design", place: "after" });

    fireEvent.dragStart(row("URLs"), { dataTransfer: transfer });
    fireEvent.drop(screen.getByText("To the top"), { dataTransfer: transfer });
    expect(onMove).toHaveBeenLastCalledWith("urls", null);

    // A page cannot go under one below it.
    fireEvent.dragStart(row("Design"), { dataTransfer: transfer });
    dropAt("URLs", 20);
    expect(onMove).toHaveBeenCalledTimes(4);
    fireEvent.dragEnd(row("Design"));

    fireEvent.click(screen.getByRole("button", { name: "Add under Ops" }));
    expect(onAdd).toHaveBeenCalledWith("ops");
  });

  it("resizes a table's first column from its heading's handle, and goes back on a double click", () => {
    const onResize = vi.fn();
    const table = (width: number | null) => (
      <Table label="Tasks" wide={true} firstColumnWidth={width}>
        <TableHead>
          <TableHeaderCell resize={{ label: "Resize the title column", width, onResize }}>Title</TableHeaderCell>
        </TableHead>
      </Table>
    );
    const { rerender } = render(table(null));
    const handle = screen.getByRole("separator", { name: "Resize the title column" });
    // jsdom lays nothing out: the column measures 0 and goes to the smallest width.
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(onResize).toHaveBeenLastCalledWith(160);

    rerender(table(300));
    expect(screen.getByRole("table").getAttribute("style")).toContain("--first-col-w: 300px");
    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    expect(onResize).toHaveBeenLastCalledWith(284);
    fireEvent.doubleClick(handle);
    expect(onResize).toHaveBeenLastCalledWith(null);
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
