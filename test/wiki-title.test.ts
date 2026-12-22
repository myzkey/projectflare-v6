import { describe, expect, it } from "vitest";
import { stripLeadingTitle } from "@/entities/wiki-page";

describe("stripLeadingTitle", () => {
  it("drops an opening H1 that repeats the title", () => {
    expect(stripLeadingTitle("# Architecture\n\nWorkers and D1.", "Architecture")).toBe("Workers and D1.");
    expect(stripLeadingTitle("\n\n#   Architecture  #\r\nBody", "architecture")).toBe("Body");
    expect(stripLeadingTitle("Architecture\n===\n\nBody", "Architecture")).toBe("Body");
    expect(stripLeadingTitle("# Architecture", "Architecture")).toBe("");
  });

  it("keeps everything else as it is", () => {
    const markdown = "# Overview\n\nBody";
    expect(stripLeadingTitle(markdown, "Architecture")).toBe(markdown);
    expect(stripLeadingTitle("## Architecture\nBody", "Architecture")).toBe("## Architecture\nBody");
    expect(stripLeadingTitle("Intro\n\n# Architecture", "Architecture")).toBe("Intro\n\n# Architecture");
    expect(stripLeadingTitle("#Architecture", "Architecture")).toBe("#Architecture");
    expect(stripLeadingTitle("# \n\nBody", "")).toBe("# \n\nBody");
    expect(stripLeadingTitle("", "Architecture")).toBe("");
  });
});
