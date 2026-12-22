import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// The app talks to the UI layer only through @projectflare/ui's semantic props.
// Styling (Tailwind classes, inline styles, class helpers) stays inside packages/ui.
const appRoot = join(import.meta.dirname, "../apps/web/src");

const forbidden: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bclassName\s*=/, reason: "className is owned by @projectflare/ui" },
  { pattern: /\bstyle\s*=\s*\{/, reason: "inline styles are owned by @projectflare/ui" },
  { pattern: /from\s+["'](clsx|tailwind-merge|tailwindcss)["']/, reason: "styling helpers belong in @projectflare/ui" },
  { pattern: /from\s+["']@projectflare\/ui\/(?!styles\.css)/, reason: "import @projectflare/ui from its entry point" },
  { pattern: /\.css["']/, reason: "stylesheets come from @projectflare/ui/styles.css only" },
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("UI boundary", () => {
  it("keeps styling out of apps/web", () => {
    const violations = sourceFiles(appRoot).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, index) =>
          forbidden
            .filter(({ pattern }) => pattern.test(line))
            .filter(
              ({ pattern }) =>
                !(
                  file.endsWith("main.tsx") &&
                  pattern.source.includes("css") &&
                  line.includes("@projectflare/ui/styles.css")
                ),
            )
            .map(({ reason }) => `${relative(appRoot, file)}:${index + 1} ${reason}`),
        ),
    );
    expect(violations).toEqual([]);
  });
});
