import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { taskStatusesJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const taskStatusesOtherLocales = {
  "es-419": {
    title: "Estados",
    count: "{{count}} estados",
    name: "Nombre del estado",
    color: "Color del estado",
    position: "Posición",
    new: "Nuevo estado",
    done: "Completado",
  },
  "es-ES": {
    title: "Estados",
    count: "{{count}} estados",
    name: "Nombre del estado",
    color: "Color del estado",
    position: "Posición",
    new: "Nuevo estado",
    done: "Completado",
  },
  fr: {
    title: "Statuts",
    count: "{{count}} statuts",
    name: "Nom du statut",
    color: "Couleur du statut",
    new: "Nouveau statut",
    done: "Terminé",
  },
  ko: {
    title: "상태",
    count: "{{count}}개 상태",
    name: "상태 이름",
    color: "상태 색상",
    position: "위치",
    new: "새 상태",
    done: "완료",
  },
  "zh-CN": {
    title: "状态",
    count: "{{count}} 个状态",
    name: "状态名称",
    color: "状态颜色",
    position: "位置",
    new: "新状态",
    done: "完成",
  },
  "zh-TW": {
    title: "狀態",
    count: "{{count}} 個狀態",
    name: "狀態名稱",
    color: "狀態顏色",
    position: "位置",
    new: "新狀態",
    done: "完成",
  },
} satisfies OtherLocaleTranslations<typeof taskStatusesJa>;
