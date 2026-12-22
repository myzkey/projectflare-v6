/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import { registeredNamespaces } from "@/shared/i18n";

// Load every slice's translations.
import.meta.glob("../apps/web/src/**/i18n/index.ts", { eager: true });

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ""): Array<[string, string]> {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [[`${prefix}${key}`, value] as [string, string]] : leaves(value, `${prefix}${key}.`),
  );
}

const variables = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort();
/** "count_one" is a plural form of "count". */
const baseKey = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, "");

const namespaces = registeredNamespaces();

describe("translations", () => {
  it("loads every slice's namespace", () => {
    expect(namespaces.map((namespace) => namespace.name).sort()).toEqual(
      expect.arrayContaining(["common", "task", "comment", "layout", "wiki", "integrations", "plugins"]),
    );
  });

  describe.each(namespaces.map((namespace) => [namespace.name, namespace] as const))("%s", (_name, namespace) => {
    const ja = new Map(leaves(namespace.resources.ja as Tree));

    it.each(Object.entries(namespace.resources).filter(([locale]) => locale !== "ja"))(
      "%s uses only Japanese's keys, with the same {{variables}}",
      (_locale, resource) => {
        for (const [key, text] of leaves(resource as Tree)) {
          const source = ja.get(baseKey(key));
          expect(source, `${key} is not in ja`).toBeDefined();
          expect(variables(text), key).toEqual(variables(source ?? ""));
        }
      },
    );

    it("has every key in English", () => {
      const en = new Map(leaves(namespace.resources.en as Tree));
      expect([...ja.keys()].filter((key) => !en.has(key))).toEqual([]);
    });
  });
});
