// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EmptyState } from "../packages/ui/src/empty-state/empty-state";
import { Mascot } from "../packages/ui/src/mascot/mascot";

const reducedMotion = (reduce: boolean) =>
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduce, addEventListener() {}, removeEventListener() {} })),
  );

/** A pointer move once laid out: the mascot 80px wide at the top left of the page. */
function moveTo(svg: SVGSVGElement, x: number, y: number) {
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 80, height: 82 }) as DOMRect;
  const event = new MouseEvent("pointermove", { clientX: x, clientY: y }) as PointerEvent;
  Object.defineProperty(event, "pointerType", { value: "mouse" });
  window.dispatchEvent(event);
}

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
    run(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("mascot", () => {
  it("is decorative unless named, and stands in for the icon of a page left empty", () => {
    reducedMotion(false);
    const { container, rerender } = render(<EmptyState mascot={true}>Nothing yet.</EmptyState>);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    rerender(<Mascot label="ProjectFlare's ghost" />);
    expect(container.querySelector("svg")?.getAttribute("aria-label")).toBe("ProjectFlare's ghost");
  });

  it("looks toward the pointer and leans to its side", () => {
    reducedMotion(false);
    const { container } = render(<Mascot />);
    const svg = container.querySelector("svg") as SVGSVGElement;
    moveTo(svg, 1000, 52);
    const [body, face] = [...svg.querySelectorAll<SVGGElement>("g[class*='transition-transform']")];
    expect(face.style.transform).toMatch(/^translate\(16px, -?0(\.\d+)?px\)$/);
    expect(body.style.transform).toMatch(/^rotate\([1-5](\.\d+)?deg\)$/);
  });

  it("stays still for anyone who asks for less motion", () => {
    reducedMotion(true);
    const { container } = render(<Mascot motion={true} />);
    const svg = container.querySelector("svg") as SVGSVGElement;
    moveTo(svg, 1000, 52);
    for (const group of svg.querySelectorAll<SVGGElement>("g")) expect(group.style.transform).toBe("");
    expect(svg.innerHTML).toContain("motion-reduce:animate-none");
  });
});
