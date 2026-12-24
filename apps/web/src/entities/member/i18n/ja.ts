export const memberJa = {
  unassigned: "未割り当て",
  workspaceRole: {
    owner: "オーナー",
    admin: "管理者",
    member: "メンバー",
  },
  workspaceRoleHelp: {
    owner: "組織のすべてを管理できます。オーナーの追加や変更もできます。",
    admin: "組織の設定、メンバーの招待、すべてのプロジェクトを管理できます。",
    member: "参加しているプロジェクトだけを見られます。",
  },
  projectRole: {
    admin: "管理者",
    editor: "編集者",
    viewer: "閲覧者",
  },
  projectRoleHelp: {
    admin: "プロジェクトの設定、メンバー、ステータス、連携を管理し、エクスポートできます。",
    editor: "タスク、コメント、Wiki を作成・編集できます。",
    viewer: "見ることだけできます。",
  },
  you: "あなた",
  role: "役割",
  projectRoleLabel: "プロジェクトでの役割",
  remove: "外す",
  email: "メールアドレス",
  noName: "名前未設定",
  error: {
    forbidden: "この操作をする権限がありません。",
    owner_required: "オーナーの追加・変更はオーナーだけができます。",
    last_owner: "オーナーが1人もいなくなるため、変更できません。",
    already_member: "この人はすでに組織のメンバーです。",
    invalid_email: "メールアドレスの形式が正しくありません。",
    invitation_email_mismatch: "招待されたメールアドレスでログインしてください。",
    invitation_not_found: "招待が見つからないか、期限が切れています。",
  },
} as const;
