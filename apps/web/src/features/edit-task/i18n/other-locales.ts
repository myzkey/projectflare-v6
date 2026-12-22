import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { editTaskJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const editTaskOtherLocales = {
  ar: {
    create: "إضافة مهمة",
    taskTitle: "عنوان المهمة",
  },
  de: {
    create: "Aufgabe hinzufügen",
    taskTitle: "Aufgabentitel",
  },
  "es-419": {
    create: "Agregar tarea",
    taskTitle: "Título de la tarea",
  },
  "es-ES": {
    create: "Añadir tarea",
    taskTitle: "Título de la tarea",
  },
  eu: {
    create: "Gehitu zeregina",
    taskTitle: "Zereginaren izenburua",
  },
  fa: {
    create: "افزودن وظیفه",
    taskTitle: "عنوان وظیفه",
  },
  fr: {
    create: "Ajouter une tâche",
    taskTitle: "Titre de la tâche",
  },
  id: {
    create: "Tambah tugas",
    taskTitle: "Judul tugas",
  },
  ko: {
    create: "작업 추가",
    taskTitle: "작업 제목",
  },
  nb: {
    create: "Legg til oppgave",
    taskTitle: "Oppgavetittel",
  },
  pl: {
    create: "Dodaj zadanie",
    taskTitle: "Tytuł zadania",
  },
  pseudo: {
    create: "[!! Add task !!]",
    taskTitle: "[!! Task title !!]",
  },
  "pt-BR": {
    create: "Adicionar tarefa",
    taskTitle: "Título da tarefa",
  },
  th: {
    create: "เพิ่มงาน",
    taskTitle: "ชื่องาน",
  },
  "zh-CN": {
    create: "添加任务",
    taskTitle: "任务标题",
  },
  "zh-TW": {
    create: "新增任務",
    taskTitle: "任務標題",
  },
} satisfies OtherLocaleTranslations<typeof editTaskJa>;
