// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Field, MarkdownEditor } from "../packages/ui/src";

afterEach(cleanup);

describe("MarkdownEditor in a Field", () => {
  it("keeps a click on the text from pressing the first toolbar button through the label", async () => {
    const clicks = vi.fn();
    render(
      <Field label="Details">
        <MarkdownEditor name="body" placeholder="Details" ariaLabel="Details" size="md" />
      </Field>,
    );
    // The editor's code loads lazily.
    const heading = await screen.findByRole("button", { name: "Heading" });
    heading.addEventListener("click", clicks);
    fireEvent.click(document.querySelector("[contenteditable]") as HTMLElement);
    expect(clicks).not.toHaveBeenCalled();
  });
});
