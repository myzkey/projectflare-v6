export const taskStatusesJa = {
  title: "ステータス",
  count: "{{count}} 件",
  name: "ステータス名",
  color: "ステータス色",
  position: "並び順",
  new: "新しいステータス",
  done: "完了扱い",
  help: "ボードの列とタスクの状態です。上から順にボードの左から並びます。「完了扱い」のステータスにあるタスクは、進み具合で完了として数え、「完了以外」の絞り込みや期限切れの対象から外れます。",
  drag: "ドラッグして {{name}} を並べ替え",
  moveUp: "{{name}} を上へ",
  moveDown: "{{name}} を下へ",
  add: "ステータスを追加",
  errors: {
    nameTaken: "同じ名前のステータスがあります。別の名前にしてください。",
    failed: "ステータスを保存できませんでした。もう一度お試しください。",
  },
} as const;
