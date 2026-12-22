# ProjectFlare

Cloudflareだけで動く、軽量プロジェクト管理OSS。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

数分で自分の環境にデプロイできます。ボタンを押すと、リポジトリ、D1 データベース、R2 バケット、Queue が作られ、デプロイまで進みます。そのあと Cloudflare Access を設定してください（[画面ごとのセットアップ手順](./docs/setup-deploy-button.md)）。

ProjectFlare は、Cloudflare Workers、R2、Queues、Access の上で動く小規模チーム向けの軽量なプロジェクトOSです。データベースは Cloudflare D1 か、Hyperdrive 経由の PostgreSQL を選べます。VPS、Docker、Redis、Nginx、SSL証明書を運用せずに、タスク、ボード、ガントとロードマップ、Wiki、通知、GitHub/Webhook 連携、AIエージェント向けの Remote MCP をまとめて扱えます。

Jira、Linear、Notion、Redmine、OpenProject の完全な置き換えを最初から目指すのではなく、Cloudflare だけで運用できる軽い業務管理レイヤーとして設計しています。エンジニア、非エンジニア、GitHub、外部Webhook、AIエージェントが同じプロジェクト情報を扱えることを重視します。

## 位置づけ

- GitHub: 実装管理
- ProjectFlare: プロジェクト管理と進行状況の可視化
- Wiki: 仕様、背景、意思決定、運用手順の記録
- ガントとロードマップ: プロジェクトごと、およびプロジェクト横断のスケジュールと依存関係
- Webhook: 外部サービスからのタスク登録
- MCP: AIエージェントからの操作口

## 機能

**プロジェクト横断**

- マイタスク: 自分が担当するタスクをプロジェクト横断で一覧。期日別・プロジェクト別に切り替えられ、今週の予定も表示
- 全体ガント（ロードマップ）: すべてのプロジェクトを1本のタイムラインに並べ、進捗・状態・マイルストーンを表示
- 通知: タスクを割り当てられたとき、担当タスクにコメントがついたとき、`@メンション` されたときに届く
- コマンドパレット（`⌘K` / `Ctrl+K`）でプロジェクト・タスク・ページを検索して移動

**プロジェクトとタスク**

- `PF-142` のようなタスク番号。プロジェクトごとに短いキーを持ち、タスクに連番を振る
- ステータス、優先度、担当者、カテゴリ、タグ、マイルストーン、開始日・期日、進捗率、親タスクを持つタスク
- 検索・絞り込み・並び替え・グループ分け（状態、マイルストーン、カテゴリ、担当者）ができるリスト。条件は URL に残る
- 右パネルのタスク詳細: 項目をその場で編集、サブタスクのチェックリスト、依存関係、GitHub リンク、コメント、変更履歴
- ドラッグ&ドロップできるボードと、依存関係の表示・ドラッグでの日程変更・キーボード操作に対応したガントチャート
- プロジェクト概要: 進捗、期限切れ、マイルストーン、メンバー別の負荷、フローメトリクス（リードタイム、サイクルタイム、手戻り）
- プロジェクトごとのタスクステータス、色、並び順、完了/アーカイブ扱いの管理
- タスクの作成や変更をきっかけに動くオートメーションルール

**Wiki とコンテンツ**

- ページツリー、目次、更新履歴、再読み込みでも消えない下書き、競合保護を備えた Markdown Wiki（[Wiki 編集](./docs/editor-lossless.md)）
- タスク説明、コメント、Wikiページを Markdown 保存のリッチエディタで編集
- タスクと Wiki ページへの画像・軽量動画のアップロード（ペースト/ドロップにも対応）

**メンバーと権限**

- メール（Cloudflare Email Service）で組織に招待し、組織のメンバーをプロジェクトに追加
- 組織ロール（owner、admin、member）とプロジェクトロール（admin、editor、viewer）を、すべての API ルートで判定
- メンバーごとの詳細ページ（所属プロジェクトの一覧）
- Cloudflare Access によるサインインと、Remote MCP 用の API トークン

**連携**

- GitHub リポジトリの Issue、コメント、Pull Request の同期
- 外部の JSON をタスクに変える、トークン付きの汎用 Webhook エンドポイント
- Slack、Lark、汎用 Webhook への通知送信
- 宣言した権限・フック・ルート・専用ストレージを持つファーストパーティプラグイン
- `POST /mcp` の [Remote MCP](./docs/mcp.md): AIエージェントがプロジェクト、タスク、コメント、Wiki を読み書き

**アプリ**

- オフラインのアプリシェルと更新通知に対応した PWA としてインストール可能
- 18ロケール対応: `ar`、`de`、`en`、`es-419`、`es-ES`、`eu`、`fa`、`fr`、`id`、`ja`、`ko`、`nb`、`pl`、`pseudo`、`pt-BR`、`th`、`zh-CN`、`zh-TW`。アラビア語とペルシャ語は RTL レイアウト

## 詳細ドキュメント

- [開発](./docs/development.md)
- [デプロイ](./docs/deployment.md)、[ブラウザだけでデプロイする](./docs/setup-browser.md)
- [データベース（D1 と PostgreSQL）](./docs/database.md)
- [運用](./docs/operations.md)
- [アーキテクチャ](./docs/architecture.md)
- [デザインシステム](./docs/design.md)
- [Remote MCP](./docs/mcp.md)

## GitHub同期

- GitHub RepositoryをProjectFlareプロジェクトへ紐づけ
- `/api/github/webhook` でGitHub Webhookを受信
- `GITHUB_WEBHOOK_SECRET` 設定時に `X-Hub-Signature-256` を検証
- Cloudflare Queues 経由でGitHub Webhookを非同期処理
- GitHub Issueをタスクへ同期
- GitHub Issue Commentをタスクコメントへ同期
- PR本文にGitHub Issue URLが含まれる場合、PRイベントから関連タスクの状態を更新

ローカル開発ではGitHub Webhook secretは任意です。本番ではWorker secretとして設定してください。

## Webhookと通知

- プロジェクトごとのトークン付きGeneric Webhook endpoint作成
- `Authorization: Bearer <token>` または `X-ProjectFlare-Token` による受信認証
- endpoint単位で `source` とデフォルト優先度の簡易mapping
- Webhookタスク、コメント、GitHub Issue/Comment/PRイベントからアプリ内通知を保存
- Slack/Lark互換URLまたは汎用Webhook URLへの通知チャンネル追加
- Slack Incoming Webhook向けblock payload、または汎用JSON通知payloadを設定済みチャンネルへ送信

UIで作成したGeneric Webhook tokenは一度だけ表示されます。外部サービス側に保存して利用してください。

## フロントエンド

Web アプリは `apps/web` の React/Vite アプリで、Feature-Sliced Design（app、pages、widgets、features、entities、shared）で構成しています。見た目はすべて `packages/ui` のコンポーネントライブラリ（Tailwind CSS v4）にまとめ、ページはそれを組み合わせるだけです。色・文字・余白・状態表示などの決まりは [docs/design.md](./docs/design.md) にあります。

言語設定は `localStorage` の `projectflare.locale` に保存します。

## デプロイ

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

ProjectFlare は `wrangler.toml` に定義した Cloudflare resource binding と Wrangler でデプロイします。標準の OSS フローでは Terraform や setup shell は必須にしません。`pnpm deploy:cloudflare` がリソースの確認・作成、マイグレーション、デプロイ、`/api/health` の確認までを行います。フォークしたリポジトリを Workers Builds につなげば、ブラウザだけでデプロイと自動更新ができます。

D1、R2、Queues、Access、secrets、migration、deploy command は [デプロイドキュメント](./docs/deployment.md) を、D1 の代わりに PostgreSQL を使う場合は [データベース](./docs/database.md) を参照してください。

## Generic Webhook

プロジェクトの連携画面に表示されるエンドポイントの URL に、トークンを `Authorization: Bearer <token>` か `X-ProjectFlare-Token` に付けて JSON を POST すると、そのプロジェクトにタスクを作成できます。

```txt
/api/webhooks/generic/:endpointId
```

例:

```json
{
  "title": "Investigate failed checkout",
  "description": "Stripe dispute from customer report",
  "source": "stripe",
  "priority": "urgent",
  "dueDate": "2026-06-18",
  "externalUrl": "https://example.com/cases/123"
}
```

読み取る項目は `title`、`description`、`priority`（`low`、`medium`、`high`、`urgent`）、`dueDate`（または `due_on`）、`source`、`externalUrl`（または `external_url`）です。payload 全体は Webhook イベントとして保存されます。

## 作らないもの

Jira、Linear、Notion、Redmine の完全代替は目指しません。ProjectFlare は、機能量よりも「Cloudflare だけで運用できる軽さ」と「タスク、GitHub、Webhook、Wiki、ガント、AIエージェントをつなぐレイヤー」であることを優先します。
