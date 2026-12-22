// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DayBars } from "../packages/ui/src/day-bars/day-bars";
import { Gantt } from "../packages/ui/src/gantt/gantt";
import { GroupSection } from "../packages/ui/src/group-section/group-section";

afterEach(cleanup);

describe("timeline and my-tasks components", () => {
  it("on phones, puts each bar under its name over a two-week window moved by buttons", () => {
    // The phone media query matches; everything else does not.
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("max-width: 767"),
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
    const onRowClick = vi.fn();
    try {
      render(
        <Gantt
          label="Plan"
          locale="en"
          todayLabel="Today"
          undatedLabel="No dates"
          columns={[{ key: "state", header: "State", width: 80, stacked: true }]}
          rows={[
            { id: "p", label: "Website", kind: "summary", expanded: false, cells: { state: "On track" } },
            { id: "t", label: "Write copy", start: "2026-12-20", end: "2026-12-24" },
          ]}
          onRowClick={onRowClick}
          previousLabel="Earlier"
          nextLabel="Later"
        />,
      );
      const chart = screen.getByRole("figure", { name: "Plan" });
      expect(within(chart).queryByText("Task")).toBeNull();
      fireEvent.click(within(chart).getByRole("button", { name: /Write copy/ }));
      expect(onRowClick).toHaveBeenCalledWith("t");
      expect(
        within(chart)
          .getByRole("button", { name: /Website/ })
          .getAttribute("aria-expanded"),
      ).toBe("false");
      expect(within(chart).getByText("On track")).toBeTruthy();
      const range = within(chart).getByText(/–/, { selector: "[aria-live]" }).textContent;
      fireEvent.click(within(chart).getByRole("button", { name: "Later" }));
      expect(within(chart).getByText(/–/, { selector: "[aria-live]" }).textContent).not.toBe(range);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("draws rows with extra columns, a milestone with its name, and moves a bar with the keyboard", () => {
    const onRowChange = vi.fn();
    const onRowClick = vi.fn();
    render(
      <Gantt
        label="Plan"
        locale="en"
        todayLabel="Today"
        undatedLabel="No dates"
        nameHeader="Task"
        columns={[{ key: "due", header: "Due", width: 44, align: "end" }]}
        rows={[
          {
            id: "p",
            label: "Website",
            kind: "summary",
            start: "2026-12-01",
            end: "2027-01-31",
            expanded: false,
            caption: "12/1 – 1/31",
          },
          { id: "m", label: "Beta", kind: "milestone", end: "2027-01-15", done: false },
          { id: "t", label: "Write copy", start: "2026-12-20", end: "2026-12-24", cells: { due: "12/24" } },
          { id: "u", label: "Someday" },
        ]}
        onRowClick={onRowClick}
        onRowChange={onRowChange}
      />,
    );
    const chart = screen.getByRole("figure", { name: "Plan" });
    expect(within(chart).getByText("Task")).toBeTruthy();
    expect(within(chart).getByText("12/24")).toBeTruthy();
    expect(within(chart).getByText("12/1 – 1/31")).toBeTruthy();
    expect(within(chart).getByText("No dates")).toBeTruthy();
    // The project's name toggles it.
    const project = within(chart).getByRole("button", { name: "Website" });
    expect(project.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(project);
    expect(onRowClick).toHaveBeenCalledWith("p");
    // A milestone shows its name beside the diamond.
    expect(within(chart).getAllByText("Beta").length).toBe(2);

    fireEvent.keyDown(within(chart).getByRole("button", { name: /^Write copy: / }), { key: "ArrowRight" });
    expect(onRowChange).toHaveBeenCalledWith("t", { start: "2026-12-21", end: "2026-12-25" });
  });

  it("folds a group away from its heading", () => {
    render(
      <GroupSection title="Overdue" count={2} tone="danger">
        <p>rows</p>
      </GroupSection>,
    );
    const toggle = screen.getByRole("button", { name: /Overdue/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("rows")).toBeTruthy();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("rows")).toBeNull();
  });

  it("reads each day's count aloud", () => {
    render(
      <DayBars
        label="This week"
        items={[
          { key: "mon", label: "Mon", value: 3, title: "Mon 12/21: 3 due" },
          { key: "tue", label: "Tue", value: 0, title: "Tue 12/22: 0 due", current: true },
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "This week" });
    expect(within(list).getByRole("listitem", { name: "Mon 12/21: 3 due" })).toBeTruthy();
  });
});
