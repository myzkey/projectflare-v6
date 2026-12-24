// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { newCategoryValue, readTaskForm } from "../apps/web/src/features/edit-task/model/read-task-form";

function form(fields: Record<string, string>) {
  const element = document.createElement("form");
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.name = name;
    input.value = value;
    element.appendChild(input);
  }
  return element;
}

describe("readTaskForm's category", () => {
  it("sends the chosen category's name, or none", () => {
    expect(readTaskForm(form({ categoryName: "Docs" })).categoryName).toBe("Docs");
    expect(readTaskForm(form({ categoryName: "" })).categoryName).toBe("");
  });

  it("sends the typed name when a new category is asked for", () => {
    const values = readTaskForm(form({ categoryName: newCategoryValue, newCategoryName: "  Design " }));
    expect(values.categoryName).toBe("Design");
  });
});
