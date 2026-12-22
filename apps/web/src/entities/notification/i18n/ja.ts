export const notificationJa = {
  activity: "最近の更新",
  empty: "まだ更新はありません。",
  event: {
    taskCreated: "タスクを作成",
    taskCreatedBody: "「{{task}}」を作成しました。",
    commentAdded: "コメントを追加",
    commentAddedBody: "{{author}} さんが「{{task}}」にコメントしました。",
    webhookTaskCreated: "Webhook からタスクを作成",
    webhookTaskCreatedBody: "{{source}} から「{{task}}」を作成しました。",
    webhookCreatedTask: "{{source}} の Webhook がタスクを作成しました。",
    githubIssueUpdated: "GitHub Issue を更新",
    githubIssueSynced: "GitHub Issue を同期",
    githubCommentSynced: "GitHub コメントを同期",
    githubPullRequestUpdated: "GitHub PR がタスクを更新",
    taskMoved: "「{{task}}」を{{status}}に移動しました。",
  },
} as const;
