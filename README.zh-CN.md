# ProjectFlare

面向小团队的 Cloudflare 原生轻量项目管理 OSS。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

几分钟即可部署自己的实例：按下按钮会创建仓库、D1 数据库、R2 存储桶和 Queue，并完成部署。之后请配置 Cloudflare Access（[设置指南](./docs/setup-browser.md)）。

ProjectFlare 是一个面向小团队的轻量项目 OS，运行在 Cloudflare Workers、R2、Queues 和 Access 上，数据库可选 Cloudflare D1 或（通过 Hyperdrive 连接的）PostgreSQL。无需运维 VPS、Docker 主机、Redis、Nginx 或证书，即可为小团队提供任务、看板、甘特图与路线图规划、Wiki、收件箱、GitHub 与 Webhook 接入，以及面向 AI agent 的 Remote MCP 端点。

ProjectFlare 并不试图一次性替代 Jira、Linear、Notion、Redmine 或 OpenProject。目标是一个小型的 Cloudflare 原生运营层，让工程师、非工程师、Webhook、GitHub 和 AI agent 都能看到项目工作。

## 定位

- GitHub：实现跟踪
- ProjectFlare：项目跟踪与交付状态
- Wiki：规格、背景、决策和运行手册
- 甘特图与路线图：按项目及跨项目的日程与依赖关系
- Webhook：来自外部系统的接入
- MCP：AI agent 的操作入口

## 功能

**跨项目工作**

- 我的任务：跨项目列出分配给你的所有任务，可按截止日期或项目分组，并显示本周日程
- 路线图：在一条时间线上展示所有项目的进度、状态和里程碑
- 收件箱：当任务分配给你、有人评论你的任务或有人 `@mention` 你时收到通知
- 通过命令面板（`⌘K` / `Ctrl+K`）随处搜索和跳转

**项目与任务**

- 形如 `PF-142` 的任务编号：每个项目有一个简短的 key，并为任务编号
- 任务包含状态、优先级、负责人、分类、标签、里程碑、开始与截止日期、进度和父任务
- 支持搜索、筛选、排序和分组（状态、里程碑、分类、负责人）的列表，条件保存在 URL 中
- 侧边面板中的任务详情：就地编辑属性、子任务清单、依赖关系、GitHub 链接、评论和变更历史
- 支持拖放的看板，以及支持依赖关系、拖动改期和键盘操作的甘特图
- 项目概览：进度、逾期工作、里程碑、成员工作量和流程指标（前置时间、周期时间、重新打开）
- 项目专属的任务状态，可设置颜色、顺序以及完成/归档语义
- 在任务创建或变更时触发的自动化规则

**Wiki 与内容**

- 带页面树、大纲、修订历史、刷新后仍保留的草稿以及冲突保护的 Markdown Wiki（参见 [Wiki 编辑](./docs/editor-lossless.md)）
- 用于任务描述、评论和 Wiki 页面的、以 Markdown 存储的富文本编辑器
- 可向任务和 Wiki 页面上传图片和轻量视频，也支持粘贴或拖放

**成员与访问**

- 通过邮件（Cloudflare Email Service）邀请成员加入组织，并将组织成员添加到项目
- 组织角色（owner、admin、member）和项目角色（admin、editor、viewer），在每个 API 路由上强制执行
- 显示每位成员所在项目的成员页面
- 通过 Cloudflare Access 登录；为 Remote MCP 端点提供 API token

**集成**

- 同步 GitHub 仓库的 issue、评论和 Pull Request
- 将外部 JSON 转换为任务的、带 token 的通用 Webhook 端点
- 向 Slack、Lark 或通用 Webhook 发送通知
- 声明了权限、hook、路由和插件专属存储的第一方插件
- 位于 `POST /mcp` 的 [Remote MCP](./docs/mcp.md)：AI agent 可读取和修改项目、任务、评论和 Wiki 页面

**应用**

- 可作为 PWA 安装，带离线应用外壳和更新通知
- 18 种语言区域：`ar`、`de`、`en`、`es-419`、`es-ES`、`eu`、`fa`、`fr`、`id`、`ja`、`ko`、`nb`、`pl`、`pseudo`、`pt-BR`、`th`、`zh-CN` 和 `zh-TW`，阿拉伯语和波斯语使用 RTL 布局

## 文档

- [开发](./docs/development.md)
- [部署](./docs/deployment.md) 和 [从浏览器部署](./docs/setup-browser.md)
- [数据库（D1 与 PostgreSQL）](./docs/database.md)
- [运维](./docs/operations.md)
- [架构](./docs/architecture.md)
- [设计系统](./docs/design.md)
- [Remote MCP](./docs/mcp.md)

## GitHub 同步

- 将 GitHub 仓库关联到 ProjectFlare 项目
- 在 `/api/github/webhook` 接收 GitHub Webhook
- 配置了 `GITHUB_WEBHOOK_SECRET` 时校验 `X-Hub-Signature-256`
- 通过 Cloudflare Queues 排队处理 GitHub Webhook
- 将 GitHub issue 同步为任务
- 将 GitHub issue 评论同步为任务评论
- 当 PR 正文包含 GitHub issue URL 时，根据 Pull Request 事件更新关联任务

本地开发时，GitHub Webhook secret 是可选的。生产环境中请将 `GITHUB_WEBHOOK_SECRET` 设置为 Worker secret。

## Webhook 与通知

- 为每个项目创建带 token 的通用 Webhook 端点
- 接受 `Authorization: Bearer <token>` 或 `X-ProjectFlare-Token`
- 为 `source` 和默认优先级应用简单的端点映射
- 为 Webhook 任务、评论以及 GitHub issue/评论/PR 事件保存应用内通知
- 为通用 Webhook、Slack 或 Lark 兼容 URL 添加外发通知渠道
- 向已配置的渠道发送 Slack Incoming Webhook block payload 或精简的 JSON payload

在 UI 中创建的通用 Webhook 端点只会显示一次 token。请将其保存在要向 ProjectFlare 发送任务的外部系统中。

## 前端

Web 应用是位于 `apps/web` 的 React/Vite 应用，按 Feature-Sliced Design（app、pages、widgets、features、entities、shared）组织。所有视觉样式都在 `packages/ui` 组件库（Tailwind CSS v4）中，页面只负责组合这些组件。设计 token 和规则（颜色、字体、间距、状态）记录在 [docs/design.md](./docs/design.md) 中。

语言选择保存在 `localStorage` 的 `projectflare.locale` 中。

## 部署

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

ProjectFlare 使用 Wrangler 和 `wrangler.toml` 中声明的 Cloudflare 资源进行部署。默认的 OSS 流程不需要 Terraform 或安装 shell 脚本：`pnpm deploy:cloudflare` 会查找或创建资源、执行迁移、部署并检查 `/api/health`；fork 的仓库还可以借助 Workers Builds 直接在浏览器中部署和更新。

D1、R2、Queues、Access、secrets、迁移和部署命令请参见 [部署](./docs/deployment.md)；如需用 PostgreSQL 代替 D1，请参见 [数据库](./docs/database.md)。

## 通用 Webhook

将端点的 token 放在 `Authorization: Bearer <token>` 或 `X-ProjectFlare-Token` 中，向项目集成页面中显示的端点 URL POST JSON：

```txt
/api/webhooks/generic/:endpointId
```

示例：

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

ProjectFlare 会读取 `title`、`description`、`priority`（`low`、`medium`、`high`、`urgent`）、`dueDate`（或 `due_on`）、`source` 和 `externalUrl`（或 `external_url`）。完整的 payload 会随 Webhook 事件一起保存。

## 非目标

ProjectFlare 有意避免成为 Jira、Linear、Notion 或 Redmine 的完整克隆。优先目标是一个轻量的 Cloudflare 原生基础，以较低的运维负担连接任务、GitHub、Wiki 笔记、甘特图规划、Webhook 接入和 AI agent。
