// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SidePanelLayout } from "../packages/ui/src/side-panel/side-panel";

describe("SidePanelLayout onOutsideClick", () => {
  beforeEach(() => {
    // Docked (lg) and no animations.
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("min-width"),
        addEventListener() {},
        removeEventListener() {},
      })),
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  function setup() {
    const onOutsideClick = vi.fn();
    const onOpen = vi.fn();
    render(
      <SidePanelLayout
        onOutsideClick={onOutsideClick}
        panel={
          <section aria-label="Details">
            <p>Inside</p>
          </section>
        }
      >
        <p>Empty place</p>
        <button type="button">Filter</button>
        <table>
          <tbody>
            <tr data-opens-item="" onClick={onOpen}>
              <td>Another task</td>
            </tr>
          </tbody>
        </table>
      </SidePanelLayout>,
    );
    return { onOutsideClick, onOpen };
  }

  it("is called for a click on an empty place, not on controls, rows that open items or the panel", () => {
    const { onOutsideClick, onOpen } = setup();

    fireEvent.click(screen.getByText("Inside"));
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    fireEvent.click(screen.getByText("Another task"));
    expect(onOutsideClick).not.toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText("Empty place"));
    expect(onOutsideClick).toHaveBeenCalledTimes(1);
  });

  it("leaves the panel open when the click ends a text selection", () => {
    const { onOutsideClick } = setup();
    const selection = vi.spyOn(window, "getSelection").mockReturnValue({ toString: () => "picked" } as Selection);

    fireEvent.click(screen.getByText("Empty place"));
    expect(onOutsideClick).not.toHaveBeenCalled();
    selection.mockRestore();
  });
});
