import { defineNamespace } from "@/shared/i18n";
import { commandPaletteEn } from "./en";
import { commandPaletteJa } from "./ja";
import { commandPaletteOtherLocales } from "./other-locales";

export const commandPaletteNs = defineNamespace("commandPalette", {
  ja: commandPaletteJa,
  en: commandPaletteEn,
  ...commandPaletteOtherLocales,
});
