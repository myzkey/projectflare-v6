# ProjectFlare

面向小型團隊的 Cloudflare 原生輕量專案管理 OSS。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

幾分鐘即可部署自己的實例：按下按鈕會建立儲存庫、D1 資料庫、R2 儲存桶和 Queue，並完成部署。之後請設定 Cloudflare Access（[設定指南](./docs/setup-browser.md)）。

ProjectFlare 是一個面向小型團隊的輕量專案 OS，執行於 Cloudflare Workers、R2、Queues 和 Access，資料庫可選 Cloudflare D1 或（透過 Hyperdrive 連線的）PostgreSQL。無需維運 VPS、Docker 主機、Redis、Nginx 或憑證，就能為小型團隊提供任務、看板、甘特圖與路線圖規劃、Wiki、收件匣、GitHub 與 Webhook 接入，以及給 AI agent 使用的 Remote MCP 端點。

ProjectFlare 並不打算一次取代 Jira、Linear、Notion、Redmine 或 OpenProject。目標是小型的 Cloudflare 原生營運層，讓工程師、非工程師、Webhook、GitHub 和 AI agent 都能看見專案工作。

## 定位

- GitHub：實作追蹤
- ProjectFlare：專案追蹤與交付狀態
- Wiki：規格、背景、決策與執行手冊
- 甘特圖與路線圖：各專案及跨專案的時程與相依關係
- Webhook：來自外部系統的接入
- MCP：AI agent 的操作介面

## 功能

**跨專案工作**

- 我的任務：跨專案列出指派給你的所有任務，可依到期日或專案分組，並顯示本週行程
- 路線圖：在同一條時間軸上呈現所有專案的進度、狀態與里程碑
- 收件匣：當任務指派給你、有人在你的任務留言，或有人 `@mention` 你時收到通知
- 透過命令面板（`⌘K` / `Ctrl+K`）隨處搜尋與跳轉

**專案與任務**

- 像 `PF-142` 這樣的任務編號：每個專案都有簡短的 key，並為任務編號
- 任務包含狀態、優先順序、負責人、分類、標籤、里程碑、開始與到期日、進度及父任務
- 支援搜尋、篩選、排序與分組（狀態、里程碑、分類、負責人）的清單，條件保留在 URL 中
- 側邊面板中的任務詳情：就地編輯屬性、子任務檢查清單、相依關係、GitHub 連結、留言與變更紀錄
- 可拖放的看板，以及支援相依關係、拖曳改期與鍵盤操作的甘特圖
- 專案概覽：進度、逾期工作、里程碑、成員工作量與流程指標（前置時間、週期時間、重新開啟）
- 專案專屬的任務狀態，可設定顏色、順序以及完成/封存語意
- 在任務建立或變更時觸發的自動化規則

**Wiki 與內容**

- 具備頁面樹、大綱、修訂紀錄、重新載入後仍保留的草稿以及衝突保護的 Markdown Wiki（參見 [Wiki 編輯](./docs/editor-lossless.md)）
- 用於任務描述、留言與 Wiki 頁面、以 Markdown 儲存的 rich editor
- 可上傳圖片與輕量影片到任務與 Wiki 頁面，也支援貼上或拖放

**成員與存取**

- 透過電子郵件（Cloudflare Email Service）邀請成員加入組織，並將組織成員加入專案
- 組織角色（owner、admin、member）與專案角色（admin、editor、viewer），在每個 API 路由上強制執行
- 顯示每位成員所屬專案的成員頁面
- 透過 Cloudflare Access 登入；為 Remote MCP 端點提供 API token

**整合**

- 同步 GitHub repository 的 issue、留言與 Pull Request
- 將外部 JSON 轉為任務、帶 token 的通用 Webhook 端點
- 向 Slack、Lark 或通用 Webhook 發送通知
- 宣告權限、hook、路由與外掛專屬儲存空間的第一方外掛
- 位於 `POST /mcp` 的 [Remote MCP](./docs/mcp.md)：AI agent 可讀取並變更專案、任務、留言與 Wiki 頁面

**應用程式**

- 可安裝為 PWA，具備離線 app shell 與更新通知
- 18 種語系：`ar`、`de`、`en`、`es-419`、`es-ES`、`eu`、`fa`、`fr`、`id`、`ja`、`ko`、`nb`、`pl`、`pseudo`、`pt-BR`、`th`、`zh-CN` 與 `zh-TW`，阿拉伯語與波斯語採用 RTL 版面

## 文件

- [開發](./docs/development.md)
- [部署](./docs/deployment.md) 與 [從瀏覽器部署](./docs/setup-browser.md)
- [資料庫（D1 與 PostgreSQL）](./docs/database.md)
- [維運](./docs/operations.md)
- [架構](./docs/architecture.md)
- [設計系統](./docs/design.md)
- [Remote MCP](./docs/mcp.md)

## GitHub 同步

- 將 GitHub repository 連結到 ProjectFlare 專案
- 在 `/api/github/webhook` 接收 GitHub Webhook
- 設定 `GITHUB_WEBHOOK_SECRET` 時驗證 `X-Hub-Signature-256`
- 透過 Cloudflare Queues 排入佇列處理 GitHub Webhook
- 將 GitHub issue 同步為任務
- 將 GitHub issue 留言同步為任務留言
- 當 PR 內文包含 GitHub issue URL 時，依 Pull Request 事件更新連結的任務

本機開發時，GitHub Webhook secret 為選用。正式環境請將 `GITHUB_WEBHOOK_SECRET` 設為 Worker secret。

## Webhook 與通知

- 為每個專案建立帶 token 的通用 Webhook 端點
- 接受 `Authorization: Bearer <token>` 或 `X-ProjectFlare-Token`
- 為 `source` 與預設優先順序套用簡單的端點對應
- 為 Webhook 任務、留言以及 GitHub issue/留言/PR 事件儲存 app 內通知
- 為通用 Webhook、Slack 或 Lark 相容 URL 新增外送通知頻道
- 向已設定的頻道發送 Slack Incoming Webhook block payload 或精簡的 JSON payload

在 UI 建立的通用 Webhook 端點只會顯示一次 token。請將它保存在要向 ProjectFlare 傳送任務的外部系統中。

## 前端

Web 應用程式是位於 `apps/web` 的 React/Vite 應用程式，依 Feature-Sliced Design（app、pages、widgets、features、entities、shared）組織。所有視覺樣式都在 `packages/ui` 元件庫（Tailwind CSS v4）中，頁面只負責組合這些元件。設計 token 與規則（顏色、字體、間距、狀態）記載於 [docs/design.md](./docs/design.md)。

語言選擇儲存在 `localStorage` 的 `projectflare.locale`。

## 部署

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

ProjectFlare 使用 Wrangler 與 `wrangler.toml` 中宣告的 Cloudflare 資源部署。預設的 OSS 流程不需要 Terraform 或設定用 shell script：`pnpm deploy:cloudflare` 會尋找或建立資源、執行 migration、部署並檢查 `/api/health`；fork 的 repository 也能透過 Workers Builds 直接在瀏覽器中部署與更新。

D1、R2、Queues、Access、secrets、migration 與部署指令請參見 [部署](./docs/deployment.md)；若要以 PostgreSQL 取代 D1，請參見 [資料庫](./docs/database.md)。

## 通用 Webhook

將端點的 token 放在 `Authorization: Bearer <token>` 或 `X-ProjectFlare-Token`，向專案整合頁面中顯示的端點 URL POST JSON：

```txt
/api/webhooks/generic/:endpointId
```

範例：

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

ProjectFlare 會讀取 `title`、`description`、`priority`（`low`、`medium`、`high`、`urgent`）、`dueDate`（或 `due_on`）、`source` 與 `externalUrl`（或 `external_url`）。完整的 payload 會與 Webhook 事件一起保存。

## 非目標

ProjectFlare 刻意避免成為 Jira、Linear、Notion 或 Redmine 的完整複製品。優先目標是輕量的 Cloudflare 原生基礎，以低維運負擔串接任務、GitHub、Wiki 筆記、甘特圖規劃、Webhook 接入與 AI agent。
