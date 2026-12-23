import { defineNamespace } from "@/shared/i18n";
import { commandPaletteEn } from "./en";
import { commandPaletteJa } from "./ja";

export const commandPaletteNs = defineNamespace(
  "commandPalette",
  {
    ja: commandPaletteJa,
    en: commandPaletteEn,
  },
  () => import("./other-locales").then((module) => module.commandPaletteOtherLocales),
);
