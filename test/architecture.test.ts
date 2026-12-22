import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Feature-Sliced Design: a layer may import only from the layers below it, and another slice
// only through its public API (its index.ts), or through `@x/<my slice>` between entities.
const layers = ["app", "pages", "widgets", "features", "entities", "shared"] as const;
const root = join(import.meta.dirname, "../apps/web/src");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : [],
  );
}

const sources = files(root).filter((file) => layers.some((layer) => relative(root, file).startsWith(`${layer}/`)));

function violations(file: string) {
  const [layer, slice] = relative(root, file).split("/");
  const rank = layers.indexOf(layer as (typeof layers)[number]);
  const imports = [...readFileSync(file, "utf8").matchAll(/from "@\/([^"]+)"/g)].map((match) => match[1]);
  return imports.flatMap((target) => {
    const [targetLayer, targetSlice, ...rest] = target.split("/");
    const targetRank = layers.indexOf(targetLayer as (typeof layers)[number]);
    if (targetLayer === "shared") return [];
    if (targetLayer === layer && targetSlice === slice) return [`${target}: use a relative import inside a slice`];
    const crossImport = targetLayer === "entities" && layer === "entities" && rest[0] === "@x" && rest[1] === slice;
    if (crossImport) return [];
    if (targetRank <= rank) return [`${target}: ${layer} cannot import from ${targetLayer}`];
    if (rest.length) return [`${target}: import ${targetLayer}/${targetSlice} through its index`];
    return [];
  });
}

describe("feature-sliced design", () => {
  it.each(sources.map((file) => [relative(root, file), file]))("%s follows the import rules", (_name, file) => {
    expect(violations(file)).toEqual([]);
  });
});
