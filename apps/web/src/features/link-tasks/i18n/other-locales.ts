import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { linkTasksJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const linkTasksOtherLocales = {
  ar: {
    title: "التبعيات",
    count: "{{count}} تبعيات",
    submit: "ربط المهام",
  },
  de: {
    title: "Abhängigkeiten",
    count: "{{count}} Abhängigkeiten",
    submit: "Aufgaben verknüpfen",
  },
  "es-419": {
    title: "Dependencias",
    count: "{{count}} dependencias",
    submit: "Vincular tareas",
  },
  "es-ES": {
    title: "Dependencias",
    count: "{{count}} dependencias",
    submit: "Vincular tareas",
  },
  eu: {
    title: "Mendekotasunak",
    count: "{{count}} mendekotasun",
    submit: "Lotu zereginak",
  },
  fa: {
    title: "وابستگی‌ها",
    count: "{{count}} وابستگی",
    submit: "پیوند وظایف",
  },
  fr: {
    title: "Dépendances",
    count: "{{count}} dépendances",
    submit: "Lier les tâches",
  },
  id: {
    title: "Dependensi",
    count: "{{count}} dependensi",
    submit: "Hubungkan tugas",
  },
  ko: {
    title: "의존성",
    count: "{{count}}개 의존성",
    submit: "작업 연결",
  },
  nb: {
    title: "Avhengigheter",
    count: "{{count}} avhengigheter",
    submit: "Koble oppgaver",
  },
  pl: {
    title: "Zależności",
    count: "{{count}} zależności",
    submit: "Połącz zadania",
  },
  "pt-BR": {
    title: "Dependências",
    count: "{{count}} dependências",
    submit: "Vincular tarefas",
  },
  th: {
    title: "ความสัมพันธ์",
    count: "{{count}} ความสัมพันธ์",
    submit: "เชื่อมงาน",
  },
  "zh-CN": {
    title: "依赖",
    count: "{{count}} 个依赖",
    submit: "关联任务",
  },
  "zh-TW": {
    title: "相依關係",
    count: "{{count}} 個相依",
    submit: "連結任務",
  },
} satisfies OtherLocaleTranslations<typeof linkTasksJa>;
