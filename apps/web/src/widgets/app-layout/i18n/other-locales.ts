import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { layoutJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const layoutOtherLocales = {
  ar: {
    signedIn: "تم تسجيل الدخول",
    noWorkspace: "لا توجد مساحة عمل",
    noProject: "إنشاء مشروع",
    nav: {
      overview: "نظرة عامة",
      plan: "الخطة",
      wiki: "ويكي",
      integrations: "التكاملات",
    },
  },
  de: {
    signedIn: "Angemeldet",
    noWorkspace: "Kein Workspace",
    noProject: "Projekt erstellen",
    nav: {
      overview: "Übersicht",
      plan: "Plan",
      integrations: "Integrationen",
    },
  },
  "es-419": {
    signedIn: "Sesión iniciada",
    noWorkspace: "Sin espacio de trabajo",
    noProject: "Crear un proyecto",
    nav: {
      overview: "Resumen",
      plan: "Plan",
      integrations: "Integraciones",
    },
    pwa: {
      offline: "Sin conexión. Los datos se actualizarán al reconectar.",
      updateAvailable: "Hay una nueva versión disponible.",
      updateNow: "Actualizar",
    },
  },
  "es-ES": {
    signedIn: "Sesión iniciada",
    noWorkspace: "Sin espacio de trabajo",
    noProject: "Crear un proyecto",
    nav: {
      overview: "Resumen",
      plan: "Plan",
      integrations: "Integraciones",
    },
    pwa: {
      offline: "Sin conexión. Los datos se actualizarán al reconectar.",
      updateAvailable: "Hay una nueva versión disponible.",
      updateNow: "Actualizar",
    },
  },
  eu: {
    signedIn: "Saioa hasita",
    noWorkspace: "Lan-eremurik ez",
    noProject: "Sortu proiektua",
    nav: {
      overview: "Laburpena",
      plan: "Plana",
      integrations: "Integrazioak",
    },
  },
  fa: {
    signedIn: "وارد شده",
    noWorkspace: "فضای کاری وجود ندارد",
    noProject: "ایجاد پروژه",
    nav: {
      overview: "نمای کلی",
      plan: "برنامه",
      wiki: "ویکی",
      integrations: "یکپارچه‌سازی‌ها",
    },
  },
  fr: {
    signedIn: "Connecté",
    noWorkspace: "Aucun espace de travail",
    noProject: "Créer un projet",
    nav: {
      overview: "Vue d’ensemble",
      plan: "Plan",
      integrations: "Intégrations",
    },
    pwa: {
      offline: "Hors ligne. Les données seront actualisées après reconnexion.",
      updateAvailable: "Une nouvelle version est disponible.",
      updateNow: "Mettre à jour",
    },
  },
  id: {
    signedIn: "Masuk",
    noWorkspace: "Tidak ada workspace",
    noProject: "Buat proyek",
    nav: {
      overview: "Ringkasan",
      plan: "Rencana",
      integrations: "Integrasi",
    },
  },
  ko: {
    signedIn: "로그인됨",
    noWorkspace: "워크스페이스 없음",
    noProject: "프로젝트 만들기",
    nav: {
      overview: "개요",
      plan: "계획",
      wiki: "위키",
      integrations: "연동",
      plugins: "플러그인",
    },
    pwa: {
      offline: "오프라인입니다. 다시 연결되면 최신 데이터를 가져옵니다.",
      updateAvailable: "새 버전을 사용할 수 있습니다.",
      updateNow: "업데이트",
    },
  },
  nb: {
    signedIn: "Logget inn",
    noWorkspace: "Ingen arbeidsflate",
    noProject: "Opprett prosjekt",
    nav: {
      overview: "Oversikt",
      plan: "Plan",
      integrations: "Integrasjoner",
    },
  },
  pl: {
    signedIn: "Zalogowano",
    noWorkspace: "Brak obszaru roboczego",
    noProject: "Utwórz projekt",
    nav: {
      overview: "Przegląd",
      plan: "Plan",
      integrations: "Integracje",
    },
  },
  pseudo: {
    signedIn: "[!! Signed in !!]",
    noWorkspace: "[!! No workspace !!]",
    noProject: "[!! Create a project !!]",
    nav: {
      overview: "[!! Overview !!]",
      plan: "[!! Plan !!]",
      wiki: "[!! Wiki !!]",
      integrations: "[!! Integrations !!]",
    },
  },
  "pt-BR": {
    signedIn: "Conectado",
    noWorkspace: "Sem workspace",
    noProject: "Criar projeto",
    nav: {
      overview: "Visão geral",
      plan: "Plano",
      integrations: "Integrações",
    },
  },
  th: {
    signedIn: "ลงชื่อเข้าใช้แล้ว",
    noWorkspace: "ไม่มีเวิร์กสเปซ",
    noProject: "สร้างโปรเจกต์",
    nav: {
      overview: "ภาพรวม",
      plan: "แผน",
      wiki: "วิกิ",
      integrations: "การเชื่อมต่อ",
    },
  },
  "zh-CN": {
    signedIn: "已登录",
    noWorkspace: "没有工作区",
    noProject: "创建项目",
    nav: {
      overview: "概览",
      plan: "计划",
      integrations: "集成",
      plugins: "插件",
    },
    pwa: {
      offline: "当前离线。重新连接后会刷新实时数据。",
      updateAvailable: "有新版本可用。",
      updateNow: "更新",
    },
  },
  "zh-TW": {
    signedIn: "已登入",
    noWorkspace: "沒有工作區",
    noProject: "建立專案",
    nav: {
      overview: "總覽",
      plan: "計畫",
      integrations: "整合",
      plugins: "外掛",
    },
    pwa: {
      offline: "目前離線。重新連線後會刷新即時資料。",
      updateAvailable: "有新版本可用。",
      updateNow: "更新",
    },
  },
} satisfies OtherLocaleTranslations<typeof layoutJa>;
