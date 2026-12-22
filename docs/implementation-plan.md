# ProjectFlare 機能・運用基盤 改善計画書

EdgeEver（AGPL-3.0）の設計資料とソースを読み、設計の考え方だけを参考にして ProjectFlare に独立実装する。コードや SQL はコピーしない。Cloudflare Native、Clean Architecture（`core` は Cloudflare に依存しない）、Feature-Sliced Design（`apps/web`）、Markdown-first の方針は変えない。

## 0. 前提と全体方針

| 項目         | 方針                                                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| DB 変更      | `migrations/0006_*.sql` 以降の追加マイグレーションだけで行う。既存テーブルを作り直さない                                                 |
| 業務ロジック | `packages/core/src/application/usecases` に置き、HTTP・MCP・Queue・自動化から同じ use case を呼ぶ                                        |
| 認可         | `RequestAccess`（`presentation/http/access-control.ts`）を唯一の判定点にする。MCP トークンもこれを経由する                               |
| 依存追加     | 原則なし。JWT 検証、ZIP、差分は Web Crypto や小さな自前実装で済ませる                                                                    |
| テスト       | use case は fake ports で単体テスト、D1 アダプタと migration は `node:sqlite` で結合テスト、UI は Testing Library、主要導線は Playwright |
| 後方互換     | 既存 API の形を保つ。必須にするパラメータ（Wiki の `expectedRevision` など）は、無い場合は従来どおり動かす                               |

EdgeEver から引き継がない点（調査で分かった落とし穴）:

- API トークンを平文でも保存している → ProjectFlare はハッシュのみ保存し、表示は発行時の 1 回だけ
- トークン削除が物理削除で監査の参照先が消える → `revoked_at` による論理失効
- 監査ログに `workspace_id`・変更元・操作 ID が無い → 列として持つ
- プラグインを Blob URL でホストのウィンドウに読み込んでおり、分離が無い → sandbox iframe と postMessage RPC、ホスト側での権限検査
- 自動化をリクエスト内で同期実行し、外部通知・定期実行ができない → Queues と Cron を使う
- 汎用レコードテーブルにすべてを格納 → `tasks` は型付き列のまま、カスタムフィールドだけ別テーブル

## 1. 実装状況と実装順序

「計画時点の状況」は計画を立てたときのもので、今の実装は「実装」列のとおり。

| #   | 項目                               | 計画時点の状況                                                                 | 段階                    | 依存                     | 実装   |
| --- | ---------------------------------- | ------------------------------------------------------------------------------ | ----------------------- | ------------------------ | ------ |
| 9   | セキュリティ                       | 本番で開発ユーザーにフォールバック、旧形式 Webhook は無認証、GitHub 署名は任意 | **フェーズ1**           | なし                     | 済み   |
| 1   | デプロイ・自動更新                 | `wrangler.toml` 手編集、手順は CLI 前提                                        | **フェーズ2**           | 9（`AUTH_MODE`）         | 済み   |
| 2   | Remote MCP                         | `mcp-api/schema.ts` に 4 ツールの記述のみ                                      | **フェーズ3**           | 9、監査ログ              | 済み   |
| 6   | Wiki 競合・データ保護              | 楽観排他なし（後勝ち）、下書き保存なし                                         | フェーズ4               | なし                     | 済み   |
| 4   | 変更履歴・自動化                   | `audit_logs` はあるが未使用、履歴なし                                          | フェーズ4               | 2（変更元 `mcp`）        | 済み   |
| 3   | カスタムフィールド・保存済みビュー | なし                                                                           | フェーズ5               | 4（値変更も履歴へ）      | 未着手 |
| 7   | バックアップ・移行                 | なし                                                                           | フェーズ5               | 3・4（対象テーブル）     | 未着手 |
| 5   | Connector SDK                      | GitHub・汎用 Webhook・通知が個別実装                                           | フェーズ6               | 4（変更元 `webhook`）、9 | 未着手 |
| 8   | プラグイン SDK 拡張                | `definePlugin`・ホスト内実行の first-party のみ                                | フェーズ6               | 4（Hook）、9             | 未着手 |
| —   | DB 抽象化（D1 / PostgreSQL）       | リポジトリが D1 の生 SQL                                                       | フェーズ4.5（追加要望） | 4                        | 済み   |

追加要望（2026-12-22）: D1 以外に PostgreSQL も使えるようにする。Kysely で 1 つのクエリ実装を両 DB で動かし、Workers + Hyperdrive で接続する（Cloudflare Native は維持）。詳細は [database.md](./database.md)。

## 2. フェーズ1: セキュリティ（実装済み）

### 設計

- `AUTH_MODE` 変数を追加。既定値は `access`（本番）。`development` は `pnpm dev`（`wrangler dev --var AUTH_MODE:development`）とテストだけで使う。
- 認証は失敗時に拒否する（fail closed）。Access の身元が取れない要求は、`development` 以外では `401 unauthenticated`。`local@example.com` へのフォールバックは開発モード限定。
- `ACCESS_TEAM_DOMAIN` と `ACCESS_AUD` を設定すると、`Cf-Access-Jwt-Assertion` を Access の公開鍵（`/cdn-cgi/access/certs`、10 分キャッシュ）で RS256 検証し、`aud`・`iss`・`exp` を確認する。設定後はヘッダーのメールアドレスを信用しない（workers.dev 経由での偽装対策）。
- GitHub Webhook: `GITHUB_WEBHOOK_SECRET` が無い場合、開発モード以外では `503 github_webhook_secret_not_configured`。不正な JSON は `400`。
- 汎用 Webhook の旧 URL（`/api/webhooks/generic/<projectId>`）: プロジェクトの有効なエンドポイントのいずれかのトークンが一致した場合だけ受け付ける。トークンが無い場合とプロジェクトが無い場合はどちらも `401` で、存在を推測させない。ハッシュ比較は定数時間。
- データ分離: タスク依存関係は同じプロジェクトのタスク同士に限る。カテゴリ・マイルストーンの ID は、そのプロジェクトのものか検査する。
- MCP・Webhook・プラグインの認可: フェーズ3・6で、すべて `RequestAccess` と use case を通す（下記）。

### 変更ファイル

`infrastructure/cloudflare/env.ts`、`identity/access-user.ts`、`identity/access-jwt.ts`（新規）、`presentation/http/worker.ts`、`core/.../handle-generic-webhook.ts`、`core/ports/generic-webhook.ts`、`d1/generic-webhook-adapter.ts`、`core/domain/security.ts`、`core/.../manage-tasks.ts`・`manage-task-collaboration.ts` と各 port、D1 リポジトリ、`package.json`（dev スクリプト）

### 受け入れ基準

- [x] 本番設定（`AUTH_MODE` 未設定）で Access ヘッダー無しの `/api/*` は 401
- [x] JWT 検証を設定すると、ヘッダーだけの要求は 401、改ざん・期限切れ・別 AUD・未知の鍵は拒否
- [x] 旧形式 Webhook は、トークン無し・無効化エンドポイントのトークンなら 401、副作用なし
- [x] シークレット未設定の本番は GitHub Webhook を 503 で拒否
- [x] 他プロジェクトのタスクへの依存、他プロジェクトのカテゴリ・マイルストーンは拒否
- [x] `docs/deployment.md`・`docs/development.md` に `AUTH_MODE`・JWT 検証を記載（フェーズ2で更新）

## 3. フェーズ2: デプロイ・自動更新

### 設計

- `wrangler.toml` は**コミットされたテンプレート**のまま変えない。`scripts/cloudflare/deploy.mjs` がテンプレートと環境変数から `.wrangler/generated.toml` を生成し（gitignore 対象）、以後の wrangler はすべて `--config` でこれを読む。EdgeEver の「`wrangler` パッケージを差し替える」方式は脆いので採らず、Workers Builds の**デプロイコマンドに `pnpm deploy:cloudflare` を指定する**手順を文書化する。
- リソースの検出と作成（冪等）
  - D1: `wrangler d1 list --json` で名前一致を探して `uuid` を使う。無ければ `d1 create`。プレースホルダー ID のままなら名前で解決する。
  - R2: `r2 bucket list` で確認し、無ければ作成する（`already exists` も成功扱い）。
  - Queues: `queues list` で確認し、無ければ作成する（EdgeEver には無く独自設計）。
- 設定は `PROJECTFLARE_*` 環境変数（Workers Builds の Build variables で設定）: `WORKER_NAME`、`D1_NAME`、`R2_BUCKET`、`QUEUE_NAME`、`ROUTE`、`UPDATE_CHANNEL`。
- 実行順序: `ensure resources → generate config → d1 migrations apply --remote → wrangler deploy → verify`。マイグレーションはデプロイより先に実行するため、**追加型・後方互換**に限る（この計画のマイグレーションはすべて追加のみ）。
- バージョン情報: 生成時に `APP_VERSION`（`git describe` か package.json の version とコミット）と `BUILD_ID`、`UPDATE_CHANNEL` を `[vars]` に入れる。`[version_metadata]` バインディングも追加。
- `/api/health` を拡張する: `{ ok, service, version, build, channel, deployedAt, migration: { latest }, bindings: { db, files, queue }, authMode }`。D1 が使えない場合は `503`。
- `scripts/cloudflare/verify.mjs`: デプロイ URL の `/api/health` を最大 5 回（指数バックオフ）呼ぶ。`ok`、**`build` が今回の値と一致すること**、`migration.latest` がリポジトリの最新マイグレーションと一致することを確認する（EdgeEver は `ok` しか見ていない）。失敗したら非ゼロで終了し、Workers Build を失敗扱いにする。
- 失敗時の方針: 自動ロールバックはしない（マイグレーションが先に走るため、コードだけ戻すと不整合になりうる）。失敗を検出したら、ビルドの失敗と GitHub Issue で知らせる。`docs/operations.md` に `wrangler rollback` と前方修正の手順を書く。
- フォークの自動更新 `.github/workflows/sync-upstream.yml`
  - 毎日の cron と手動実行。チャンネルは `stable`（上流の最新 Release タグ）と `edge`（上流 `main`）。リポジトリ変数 `PROJECTFLARE_UPDATE_CHANNEL` で選ぶ。
  - フォークでのみ動く。上流と同じ内容なら何もしない。`git merge --ff-only` を試し、できなければ（フォーク側に独自変更がある場合）PR を作って止まる。強制上書きはしない。
  - `.github/workflows/**` は `GITHUB_TOKEN` では push できないため、更新された場合は Issue で手動更新を依頼する。
  - 失敗時は 1 件の Issue を作成または更新する。本番には触れない（push を受けて Workers Builds がデプロイする）。
- `docs/setup-browser.md`: Fork → Cloudflare ダッシュボードで Workers Builds に接続 → Build/Deploy コマンドと変数を設定 → Access アプリ作成 → `GITHUB_WEBHOOK_SECRET` 設定、までをブラウザだけで行う手順。

### 受け入れ基準

- 空のアカウントでも、既存リソースがあるアカウントでも、`pnpm deploy:cloudflare` を 2 回続けて実行して成功する（冪等）
- 生成設定に正しい D1 ID が入り、リポジトリの `wrangler.toml` は変更されない
- `verify` は build 不一致・マイグレーション未適用・503 を失敗として検出する
- 単体テスト: 設定生成、リソース一覧の JSON 解析、ヘルスチェック判定、チャンネルからの更新先決定（純関数に分けてテスト）

## 4. フェーズ3: Remote MCP

### 設計

- エンドポイント `POST /mcp`（Streamable HTTP、ステートレス）。`GET` は `405`（SSE ストリームは提供しない。仕様上許される）。JSON-RPC 2.0、バッチは拒否、通知には `202`。`initialize`・`notifications/initialized`・`ping`・`tools/list`・`tools/call` に対応。`MCP-Protocol-Version` ヘッダーを検査し、対応バージョンは `2025-06-18`・`2025-03-26`・`2025-11-25`。`Origin` があれば同一オリジンのみ許可。
- 認証は `Authorization: Bearer pft_...`。Cloudflare Access の外から到達させるため、`/mcp` は Access のバイパスポリシー対象にし、Worker 側でトークンを必須とする。
- `api_tokens` テーブル（0006）: `id, workspace_id, user_id（発行者=実行主体）, name, token_hash UNIQUE, token_prefix, scopes_json, project_ids_json（NULL=ワークスペース全体）, access_level（read|write）, expires_at, revoked_at, last_used_at, created_at`。平文は保存しない。
- 権限の考え方: トークンは**発行者の権限を超えない**。実効権限は「発行者の現在のロール」と「トークンのスコープ・プロジェクト制限・read/write」の両方を満たす範囲。発行者がメンバーから外れたらトークンも使えなくなる。
  - `RequestAccess` に `tokenRestriction` を足し、`requireProject` で次を検査する: プロジェクト制限外は 404、read トークンで viewer より上の操作は 403。REST と MCP がこの 1 か所を共有する。
- ツール実行: `core/src/mcp-api/tools.ts` にツール定義（名前、説明、入力スキーマ、必要スコープ、必要ロール）。`cloudflare/presentation/mcp/` の executor は入力を検証し、REST と同じ use case を呼ぶ。HTTP ハンドラーにある処理（タスク作成後のプラグイン Hook や通知など）は `application/` 側の関数に移し、REST と MCP で共有する。
- 公開ツール: `projects.list/get`、`tasks.search/get/create/update/set_status/assign/set_due`、`comments.list/create`、`wiki.search/get/create/update`、`dependencies.list`、`notifications.send`。
- 監査ログ: 既存の `audit_logs` に列を足す（`actor_type user|token|system|automation`、`token_id`、`source ui|api|mcp|webhook|automation`、`operation_id`、`tool_name`、`project_id`）。MCP では書き込みは成功・失敗の両方を記録し、読み取りはツール名だけを記録する。
- トークン管理 API: `GET/POST /api/workspaces/:id/api-tokens`、`DELETE /api/api-tokens/:id`（論理失効）。発行は本人のみ（トークンからは発行できない）。UI は設定画面にトークン一覧・発行・失効を置く。

### 受け入れ基準

- MCP Inspector など標準クライアントで `initialize` → `tools/list` → `tools/call` が通る
- 失効・期限切れ・不正トークンは `401` と `WWW-Authenticate`
- read トークンは書き込みツールで `isError: true`（`forbidden`）。プロジェクト制限外は not found
- 発行者の権限を外すと、同じトークンが使えなくなる
- 書き込みツールは監査ログに `source=mcp`・`token_id`・`operation_id` を残す
- REST と MCP は同じ use case を呼ぶ（アーキテクチャテストで MCP executor が D1 に直接触れないことを確認）

## 5. フェーズ4: Wiki 競合・データ保護

- `wiki_pages.revision INTEGER NOT NULL DEFAULT 1` と `wiki_revisions.revision_number` を追加。
- `PATCH /api/wiki/:id` は `expectedRevision` を受け取る。更新は `UPDATE ... WHERE id = ? AND revision = ?` で行い、変更 0 件なら `409 wiki_revision_conflict`（`{ currentRevision, current: page }` 付き）。`expectedRevision` が無い要求は従来どおり後勝ちで動く（互換性のため）。本文に変化が無い保存ではリビジョンを作らない。
- `GET /api/wiki/:id/revisions/:revisionId`、`POST /api/wiki/:id/revisions/:revisionId/restore`（復元も新しいリビジョンとして記録する）。
- Web: `shared/lib/draft-store.ts`（IndexedDB `projectflare-drafts`、キー `wiki:<pageId>`、`{ baseRevision, title, markdown, updatedAt }`）と、`pagehide` 時に `localStorage` へ同期的に書く緊急コピー。開いたときに新しい方を採用し、サーバー側の版が進んでいれば「下書きを復元 / 破棄」を表示する。409 のときは編集中の本文を下書きに残したまま、差分表示（行単位 LCS、自前実装）と「自分の版で上書き / サーバー版を採用」を選ばせる。
- テスト: Markdown 往復の無損失フィクスチャ（括弧、`&`、CRLF、日本語、絵文字、リスト、タスクリスト、表、コードブロック、生 Markdown ノード）。リビジョン競合の use case テスト、下書きストアのテスト（fake-indexeddb を使わずに済むよう、ストレージは interface で差し替える）。

## 6. フェーズ4: 変更履歴・自動化

- `task_events`（追記のみ）: `id, task_id, project_id, field, old_value_json, new_value_json, actor_user_id, actor_type, source, operation_id, occurred_at`。インデックスは `(task_id, occurred_at)`、`(project_id, field, occurred_at)`、`(operation_id)`。
- `updateTaskUseCase` が更新前後を比べ、実際に変わったフィールドだけをイベントにする。タスク更新とイベント追加は D1 の `batch` で同時に書く。
- 指標（`core/domain/task-metrics.ts` の純関数とプロジェクト単位の集計 API）: リードタイム（作成から完了）、サイクルタイム（最初の着手から完了）、ステータス別滞留時間、手戻り回数（done から非 done への戻り、review からの差し戻し）、完了件数の推移（日・週）。
- 自動化ルール `automation_rules`: `{ trigger: task.status_changed | task.created | task.field_changed | schedule.overdue, conditions[], actions[] }`。アクションは `set_field`・`assign`・`notify`・`webhook`（外部 POST）。
  - 実行: イベント記録後に Queue へ `automation.evaluate { eventId, operationId, depth }` を送る。Cron（`*/15 * * * *`）が期限超過タスクを探してイベント化する。
  - 冪等性: `automation_runs` に `UNIQUE(rule_id, trigger_key)` を置き、`INSERT OR IGNORE` で先に確保できたものだけ実行する（`trigger_key` は eventId、期限超過なら `task:due_on`）。
  - 無限ループ防止: 自動化による書き込みは `source=automation` と `depth+1` を付けて記録する。`depth >= 3` は評価しない。ルールは既定で自動化由来のイベントに反応しない（`cascade` を明示した場合のみ反応）。
  - リトライ: Queue の再配信でも `automation_runs` の確保済み行で二重実行を防ぐ。外部通知は `run_id` を冪等キーとして送る。
- 責務分離: **計算値**（`core/domain/task-metrics.ts` のように読み取り時に計算し、保存しない）、**履歴**（`task_events`、事実のみ）、**自動化**（ルールを評価して use case 経由で書き込む唯一の経路）。

## 7. フェーズ5: カスタムフィールド・保存済みビュー

- `task_field_definitions`: `id, project_id, key, name, type, options_json, position, archived_at`。型は text / number / date / datetime / checkbox / select / multi_select / url / user。
- `task_field_values`: `task_id, field_id, project_id, value_text, value_number, value_date, value_json, updated_at`、PK `(task_id, field_id)`。型ごとの列に正規化して保存し、インデックスは `(field_id, value_text)`、`(field_id, value_number)`、`(field_id, value_date)`。
- `task_field_value_items`（multi_select・user 用）: `(task_id, field_id, value)`。インデックス `(field_id, value, task_id)`。`json_each` の全件走査を避けるため。
- `saved_views`: `id, project_id, owner_user_id（NULL=共有）, name, layout（list|board|calendar|gantt）, filters_json, sorts_json, group_by_json, columns_json, position`。
- クエリ: `core/domain/task-query.ts` がフィルターを型ごとの演算子（text: contains/eq/empty、number: eq/lt/gt/between、date: before/after/between/relative、select: in/notIn、multi: hasAny/hasAll/hasNone）で検証する。D1 アダプタが固定の列式とバインド変数だけを使って SQL に変換する（フィールド ID を識別子として埋め込まない）。カスタムフィールドの条件は `EXISTS (SELECT 1 FROM task_field_values ...)` で表す。ページングはキーセット方式。
- 値の変更も `task_events`（field=`cf:<fieldId>`）に記録する。

## 8. フェーズ5: バックアップ・インポート・エクスポート

- 形式 `projectflare-backup`、`formatVersion: 1`、`manifest.json`: `{ format, formatVersion, schemaMigration, appVersion, exportedAt, scope: { workspaceId, projectIds }, counts, checksums }`。
- エクスポート: `GET /api/workspaces/:id/export/state`（件数と `snapshot` 識別子）に続いて、`GET .../export/data?kind=&after=&limit=` でキーセット方式に分割取得する。クライアントが ZIP を組み立てる（Worker のメモリと CPU 制限を避ける。ZIP は無圧縮 store 形式の自前実装）。CSV（タスク）と Wiki の Markdown を同じ ZIP に含める。添付ファイルは R2 から個別に取得する。
- 整合性: エクスポート中の変更は、`workspaces.data_revision`（トリガーで加算）を各ページで照合し、変わっていれば `409 backup_source_changed` を返してやり直させる。
- 復元: `POST /api/workspaces/:id/import/jobs`（manifest と件数を検証）→ チャンク投入（ID の再マップ表で別インスタンスへ移せるようにする）→ `publish`。添付は R2 に先に put し、D1 の書き込みに失敗したら削除する。検証では未知の形式やバージョン、件数不一致、参照切れ、重複エントリを拒否する。

## 9. フェーズ6: Connector SDK

- `packages/connectors`（新規、`core` の port のみに依存）: `ConnectorDefinition { id, name, configSchema, secretFields, capabilities, testConnection, receiveEvent?, pull?, toDomain }`。`ctx` に `fetch` を注入して、テストで差し替えられるようにする。
- 既存の GitHub と汎用 Webhook を、この契約に沿うアダプタとして登録し直す（既存 API の形は保つ）。
- テーブル: `connector_connections`（設定、`secrets_encrypted`）、`connector_links`（`(connection_id, external_id)` → 内部 ID、`remote_revision`、`content_hash`、`sync_state`）、`connector_cursors`、`connector_runs`（件数、エラー、`UNIQUE(connection_id, scheduled_for)`）、`connector_event_receipts`（配信 ID による重複排除。GitHub の `X-GitHub-Delivery` もここで扱う）。
- 競合検出: リモート側のリビジョンが進み、かつローカルのハッシュがリンク時点から変わっていれば `conflict` にして上書きしない。

## 10. フェーズ6: プラグイン SDK 拡張

- `PLUGIN_API_VERSION = "2.0"` と `manifest.apiVersion`（semver 範囲）。インストールと更新のときに互換性を検査し、権限が増える更新は再承認を求める。
- 設定スキーマ（text / secret / number / boolean / select）からホスト側でフォームを生成する。プラグイン独自の HTML 設定画面は認めない。
- Hook: `task:created`・`task:updated`・`task:status_changed`・`comment:created`（`task_events` から配信）。
- UI 拡張: `sidebar.items`、`project.pages`、`dashboard.widgets` をマニフェストで宣言する。外部プラグインの UI は `sandbox="allow-scripts"`（同一オリジン不可）の iframe で描画し、postMessage RPC の各呼び出しでホストが権限と `RequestAccess` を検査する。サーバー側の実行は将来の Dynamic Worker 分離を前提に、現時点では first-party だけをホスト内で実行する。
- 配布: GitHub Releases の `manifest.json`・`plugin.js`・`checksums.txt`。SHA-256 を照合し、ドラフトリリースは拒否する。

## 11. 進め方

1. フェーズごとに use case → port → D1 アダプタ → HTTP/MCP → UI → テストの順に進める
2. 各フェーズの終わりに `pnpm check`（型・lint・テスト）を通す
3. マイグレーションごとに `test/migrations.test.ts` に「既存データが消えない」テストを追加する
4. このドキュメントのチェックボックスを更新して進捗を管理する
