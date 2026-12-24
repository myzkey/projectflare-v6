export const exportProjectJa = {
  title: "エクスポート",
  description:
    "このプロジェクトのデータを ZIP でダウンロードします。タスク（CSV と JSON）、コメント、変更履歴、Wiki（Markdown）、メンバー、設定が入ります。",
  withFiles: "添付ファイルも含める",
  download: "ZIP をダウンロード",
  working: "書き出し中…",
  progress: "{{kind}} {{done}} / {{total}}",
  done: "{{name}} をダウンロードしました",
  failed: "エクスポートできませんでした",
} as const;
