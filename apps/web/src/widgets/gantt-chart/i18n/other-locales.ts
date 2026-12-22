import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { ganttJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const ganttOtherLocales = {
  ar: {
    dependencies: "التبعيات",
  },
  de: {
    dependencies: "Abhängigkeiten",
  },
  "es-419": {
    dependencies: "Dependencias",
  },
  "es-ES": {
    dependencies: "Dependencias",
  },
  eu: {
    dependencies: "Mendekotasunak",
  },
  fa: {
    dependencies: "وابستگی‌ها",
  },
  fr: {
    dependencies: "Dépendances",
  },
  id: {
    dependencies: "Dependensi",
  },
  ko: {
    dependencies: "의존성",
  },
  nb: {
    dependencies: "Avhengigheter",
  },
  pl: {
    dependencies: "Zależności",
  },
  "pt-BR": {
    dependencies: "Dependências",
  },
  th: {
    dependencies: "ความสัมพันธ์",
  },
  "zh-CN": {
    dependencies: "依赖",
  },
  "zh-TW": {
    dependencies: "相依關係",
  },
} satisfies OtherLocaleTranslations<typeof ganttJa>;
