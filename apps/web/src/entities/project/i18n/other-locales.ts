import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { projectJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const projectOtherLocales = {
  ar: {
    name: "اسم المشروع الجديد",
    description: "وصف قصير",
    create: "إضافة مشروع",
  },
  de: {
    name: "Neuer Projektname",
    description: "Kurzbeschreibung",
    create: "Projekt hinzufügen",
  },
  "es-419": {
    name: "Nombre del nuevo proyecto",
    description: "Descripción corta",
    create: "Agregar proyecto",
  },
  "es-ES": {
    name: "Nombre del nuevo proyecto",
    description: "Descripción breve",
    create: "Añadir proyecto",
  },
  eu: {
    name: "Proiektu berriaren izena",
    description: "Deskribapen laburra",
    create: "Gehitu proiektua",
  },
  fa: {
    name: "نام پروژه جدید",
    description: "توضیح کوتاه",
    create: "افزودن پروژه",
  },
  fr: {
    name: "Nom du nouveau projet",
    description: "Description courte",
    create: "Ajouter un projet",
  },
  id: {
    name: "Nama proyek baru",
    description: "Deskripsi singkat",
    create: "Tambah proyek",
  },
  ko: {
    name: "새 프로젝트 이름",
    description: "짧은 설명",
    create: "프로젝트 추가",
  },
  nb: {
    name: "Nytt prosjektnavn",
    description: "Kort beskrivelse",
    create: "Legg til prosjekt",
  },
  pl: {
    name: "Nazwa nowego projektu",
    description: "Krótki opis",
    create: "Dodaj projekt",
  },
  pseudo: {
    name: "[!! New project name !!]",
    description: "[!! Short description !!]",
    create: "[!! Add project !!]",
  },
  "pt-BR": {
    name: "Nome do novo projeto",
    description: "Descrição curta",
    create: "Adicionar projeto",
  },
  th: {
    name: "ชื่อโปรเจกต์ใหม่",
    description: "คำอธิบายสั้น",
    create: "เพิ่มโปรเจกต์",
  },
  "zh-CN": {
    name: "新项目名称",
    description: "简短描述",
    create: "添加项目",
  },
  "zh-TW": {
    name: "新專案名稱",
    description: "簡短描述",
    create: "新增專案",
  },
} satisfies OtherLocaleTranslations<typeof projectJa>;
