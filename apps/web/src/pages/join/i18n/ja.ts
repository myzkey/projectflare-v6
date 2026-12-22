export const joinJa = {
  inviteTitle: "{{workspace}} への招待",
  invitedBy: "{{name}} さんから招待されています。",
  details: "{{email}} として、{{role}}で参加します。",
  project: "プロジェクト「{{name}}」には{{role}}として参加します。",
  accept: "招待を受ける",
  joined: "参加しました。",
  open: "開く",
  accepting: "参加しています…",
  invalid: "この招待は使えません",
  invalidHelp: "期限が切れたか、取り消されたか、すでに使われています。招待した人に、もう一度送ってもらってください。",
  mismatch: "この招待は {{email}} 宛てです。そのメールアドレスでログインし直してください。",
  signedInAs: "{{email}} でログイン中",
  noAccessTitle: "まだ組織に参加していません",
  noAccessHelp:
    "ProjectFlare は招待制です。組織の管理者に、このメールアドレスへの招待を頼んでください。招待されたら、もう一度ページを開くと参加できます。",
  reload: "再読み込み",
  setupTitle: "Cloudflare Access を設定してください",
  setupHelp:
    "デプロイは完了しています。誰がログインしたかを確かめるため、ProjectFlare は Cloudflare Access の後ろで動きます。設定が済むまでは誰もログインできません。",
  setupAccessApp:
    "Cloudflare ダッシュボードの Zero Trust → Access → Applications で、セルフホストのアプリケーションを {{host}} に追加し、チームのメールアドレスなどを許可するポリシーを付けます。",
  setupSignIn:
    "このページを再読み込みしてログインします。最初にログインした人が組織のオーナーになり、その Access のアプリケーションが自動で記録されます。",
  setupVariables:
    "すでにメンバーがいる場合や、使う Access のアプリケーションを自分で決めたい場合は、Workers & Pages → このWorker → Settings → Variables and Secrets に ACCESS_TEAM_DOMAIN（例: acme.cloudflareaccess.com）と ACCESS_AUD（アプリケーションの Application Audience (AUD) Tag）を追加します。",
  setupGuide: "セットアップの手順を見る",
} as const;
