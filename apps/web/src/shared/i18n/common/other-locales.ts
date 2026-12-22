import type { OtherLocaleTranslations } from "../types";
import type { commonJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const commonOtherLocales = {
  ar: {
    dismiss: "إغلاق",
    loading: "جار تحميل ProjectFlare",
    unknown: "غير معروف",
    language: "اللغة",
  },
  de: {
    dismiss: "Schließen",
    loading: "ProjectFlare wird geladen",
    unknown: "Unbekannt",
    language: "Sprache",
  },
  "es-419": {
    dismiss: "Cerrar",
    loading: "Cargando ProjectFlare",
    unknown: "Desconocido",
    language: "Idioma",
  },
  "es-ES": {
    dismiss: "Cerrar",
    loading: "Cargando ProjectFlare",
    unknown: "Desconocido",
    language: "Idioma",
  },
  eu: {
    dismiss: "Itxi",
    loading: "ProjectFlare kargatzen",
    unknown: "Ezezaguna",
    language: "Hizkuntza",
  },
  fa: {
    dismiss: "بستن",
    loading: "در حال بارگذاری ProjectFlare",
    unknown: "نامشخص",
    language: "زبان",
  },
  fr: {
    dismiss: "Fermer",
    loading: "Chargement de ProjectFlare",
    unknown: "Inconnu",
    language: "Langue",
  },
  id: {
    dismiss: "Tutup",
    loading: "Memuat ProjectFlare",
    unknown: "Tidak diketahui",
    language: "Bahasa",
  },
  ko: {
    dismiss: "닫기",
    loading: "ProjectFlare 불러오는 중",
    unknown: "알 수 없음",
    language: "언어",
  },
  nb: {
    dismiss: "Lukk",
    loading: "Laster ProjectFlare",
    unknown: "Ukjent",
    language: "Språk",
  },
  pl: {
    dismiss: "Zamknij",
    loading: "Ładowanie ProjectFlare",
    unknown: "Nieznane",
    language: "Język",
  },
  pseudo: {
    dismiss: "[!! Dismiss !!]",
    loading: "[!! Loading ProjectFlare !!]",
    unknown: "[!! Unknown !!]",
    language: "[!! Language !!]",
  },
  "pt-BR": {
    dismiss: "Fechar",
    loading: "Carregando ProjectFlare",
    unknown: "Desconhecido",
    language: "Idioma",
  },
  th: {
    dismiss: "ปิด",
    loading: "กำลังโหลด ProjectFlare",
    unknown: "ไม่ทราบ",
    language: "ภาษา",
  },
  "zh-CN": {
    dismiss: "关闭",
    loading: "正在加载 ProjectFlare",
    unknown: "未知",
    language: "语言",
  },
  "zh-TW": {
    dismiss: "關閉",
    loading: "正在載入 ProjectFlare",
    unknown: "未知",
    language: "語言",
  },
} satisfies OtherLocaleTranslations<typeof commonJa>;
