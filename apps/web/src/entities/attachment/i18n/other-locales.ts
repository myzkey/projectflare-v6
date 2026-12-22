import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { attachmentJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const attachmentOtherLocales = {
  "es-419": {
    title: "Medios",
    mediaFile: "Archivo de imagen o video",
    upload: "Subir medio",
    empty: "Aún no hay medios.",
    insert: "Insertar",
    copyMarkdown: "Copiar Markdown",
  },
  "es-ES": {
    title: "Medios",
    mediaFile: "Archivo de imagen o vídeo",
    upload: "Subir medio",
    empty: "Aún no hay medios.",
    insert: "Insertar",
    copyMarkdown: "Copiar Markdown",
  },
  fr: {
    title: "Médias",
    mediaFile: "Fichier image ou vidéo",
    upload: "Téléverser un média",
    empty: "Aucun média pour le moment.",
    insert: "Insérer",
    copyMarkdown: "Copier le Markdown",
  },
  ko: {
    title: "미디어",
    mediaFile: "이미지 또는 동영상 파일",
    upload: "미디어 업로드",
    empty: "아직 미디어가 없습니다.",
    insert: "삽입",
    copyMarkdown: "Markdown 복사",
  },
  "zh-CN": {
    title: "媒体",
    mediaFile: "图片或视频文件",
    upload: "上传媒体",
    empty: "暂无媒体。",
    insert: "插入",
    copyMarkdown: "复制 Markdown",
  },
  "zh-TW": {
    title: "媒體",
    mediaFile: "圖片或影片檔案",
    upload: "上傳媒體",
    empty: "尚無媒體。",
    insert: "插入",
    copyMarkdown: "複製 Markdown",
  },
} satisfies OtherLocaleTranslations<typeof attachmentJa>;
