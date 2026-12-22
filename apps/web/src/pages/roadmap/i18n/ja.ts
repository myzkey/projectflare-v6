export const roadmapJa = {
  title: "全体ガント",
  expandAll: "すべて展開",
  collapseAll: "すべて閉じる",
  projectCount: "{{count}} プロジェクト",
  noProjects: "表示できるプロジェクトはありません。",
  truncated: "タスクが多いため、一部のタスクは表示されていません。",
  unscheduled: "期間なし",
  columns: {
    project: "プロジェクト",
    state: "状態",
    progress: "進捗",
  },
  state: {
    done: "完了",
    late: "遅延",
    atRisk: "要注意",
    notStarted: "未着手",
    onTrack: "順調",
  },
  legend: {
    label: "凡例",
    progress: "進捗",
    milestone: "マイルストーン",
  },
} as const;
