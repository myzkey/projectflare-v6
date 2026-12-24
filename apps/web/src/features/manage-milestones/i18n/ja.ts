export const manageMilestonesJa = {
  title: "マイルストーン",
  description:
    "リリースやレビューなど、プロジェクトが目指す節目です。タスクをマイルストーンに入れると、概要とガントチャートで進み具合が見えます。",
  empty: "マイルストーンはまだありません。下から追加してください。",
  name: "名前",
  due: "期限日",
  tasks: "タスク {{done}} / {{total}} 完了",
  noTasks: "タスクなし",
  add: "マイルストーンを追加",
  newName: "新しいマイルストーン（例: β版リリース）",
  remove: "{{name}} を削除",
  removeConfirm: "もう一度押すと削除します。タスクは残り、マイルストーンなしになります。",
  readOnly: "マイルストーンを変更できるのは、編集者以上のメンバーです。",
  errors: {
    milestone_name_required: "名前を入力してください。",
    milestone_name_too_long: "名前は 120 文字以内にしてください。",
    milestone_name_taken: "同じ名前のマイルストーンがあります。",
    milestone_due_invalid: "期限日の形式が正しくありません。",
    failed: "保存できませんでした。",
  },
} as const;
