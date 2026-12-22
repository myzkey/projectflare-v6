import type { OtherLocaleTranslations } from "@/shared/i18n";
import type { commentJa } from "./ja";

/** Locales besides ja and en: only what they translate; the rest falls back to English. */
export const commentOtherLocales = {
  ar: {
    title: "التعليقات",
    empty: "اختر مهمة وأضف أول ملاحظة.",
    write: "اكتب تعليقًا",
  },
  de: {
    title: "Kommentare",
    empty: "Wähle eine Aufgabe und füge die erste Notiz hinzu.",
    write: "Kommentar schreiben",
  },
  "es-419": {
    title: "Comentarios",
    empty: "Selecciona una tarea y agrega la primera nota.",
    showMore: "Mostrar más comentarios",
    expand: "Leer más",
    collapse: "Mostrar menos",
    write: "Escribir comentario",
  },
  "es-ES": {
    title: "Comentarios",
    empty: "Selecciona una tarea y añade la primera nota.",
    showMore: "Mostrar más comentarios",
    expand: "Leer más",
    collapse: "Mostrar menos",
    write: "Escribir comentario",
  },
  eu: {
    title: "Iruzkinak",
    empty: "Hautatu zeregin bat eta gehitu lehen oharra.",
    write: "Idatzi iruzkina",
  },
  fa: {
    title: "دیدگاه‌ها",
    empty: "یک وظیفه انتخاب کنید و اولین یادداشت را اضافه کنید.",
    write: "نوشتن دیدگاه",
  },
  fr: {
    title: "Commentaires",
    empty: "Sélectionnez une tâche et ajoutez la première note.",
    showMore: "Afficher plus de commentaires",
    expand: "Lire la suite",
    collapse: "Afficher moins",
    write: "Écrire un commentaire",
  },
  id: {
    title: "Komentar",
    empty: "Pilih tugas dan tambahkan catatan pertama.",
    write: "Tulis komentar",
  },
  ko: {
    title: "댓글",
    empty: "작업을 선택하고 첫 메모를 추가하세요.",
    showMore: "댓글 더 보기",
    expand: "더 읽기",
    collapse: "접기",
    write: "댓글 작성",
  },
  nb: {
    title: "Kommentarer",
    empty: "Velg en oppgave og legg til første notat.",
    write: "Skriv kommentar",
  },
  pl: {
    title: "Komentarze",
    empty: "Wybierz zadanie i dodaj pierwszą notatkę.",
    write: "Napisz komentarz",
  },
  pseudo: {
    title: "[!! Comments !!]",
    empty: "[!! Select a task and add the first note. !!]",
    write: "[!! Write a comment !!]",
  },
  "pt-BR": {
    title: "Comentários",
    empty: "Selecione uma tarefa e adicione a primeira nota.",
    write: "Escrever comentário",
  },
  th: {
    title: "ความคิดเห็น",
    empty: "เลือกงานและเพิ่มโน้ตแรก",
    write: "เขียนความคิดเห็น",
  },
  "zh-CN": {
    title: "评论",
    empty: "选择一个任务并添加第一条备注。",
    showMore: "显示更多评论",
    expand: "阅读全文",
    collapse: "收起",
    write: "写评论",
  },
  "zh-TW": {
    title: "留言",
    empty: "選擇任務並新增第一則備註。",
    showMore: "顯示更多留言",
    expand: "閱讀更多",
    collapse: "收合",
    write: "撰寫留言",
  },
} satisfies OtherLocaleTranslations<typeof commentJa>;
