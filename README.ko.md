# ProjectFlare

소규모 팀을 위한 Cloudflare 네이티브 경량 프로젝트 관리 OSS.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

몇 분 만에 직접 배포할 수 있습니다. 버튼을 누르면 저장소, D1 데이터베이스, R2 버킷, Queue가 만들어지고 배포까지 진행됩니다. 그다음 Cloudflare Access를 설정하세요([설정 가이드](./docs/setup-browser.md)).

ProjectFlare는 Cloudflare Workers, R2, Queues, Access 위에서 동작하는 소규모 팀용 경량 프로젝트 OS이며, 데이터베이스로 Cloudflare D1 또는 (Hyperdrive를 통한) PostgreSQL을 사용합니다. VPS, Docker 호스트, Redis, Nginx, 인증서를 운영하지 않고도 작업, 보드, 간트와 로드맵 계획, Wiki, 인박스, GitHub와 Webhook 수신, AI 에이전트용 Remote MCP 엔드포인트를 제공합니다.

ProjectFlare는 Jira, Linear, Notion, Redmine, OpenProject를 한 번에 대체하려는 제품이 아닙니다. 목표는 엔지니어, 비엔지니어, Webhook, GitHub, AI 에이전트가 프로젝트 작업을 볼 수 있게 하는 작은 Cloudflare 네이티브 운영 레이어입니다.

## 포지셔닝

- GitHub: 구현 추적
- ProjectFlare: 프로젝트 추적과 진행 상황
- Wiki: 사양, 배경, 의사결정, 런북
- 간트와 로드맵: 프로젝트별 및 프로젝트 전체의 일정과 의존 관계
- Webhook: 외부 시스템으로부터의 수신
- MCP: AI 에이전트를 위한 조작 창구

## 기능

**프로젝트 전체에 걸친 작업**

- 내 작업: 프로젝트 전체에서 나에게 할당된 모든 작업을 마감일별 또는 프로젝트별로 묶어 보여 주고, 이번 주 일정도 표시
- 로드맵: 모든 프로젝트를 하나의 타임라인에 진행률, 상태, 마일스톤과 함께 표시
- 인박스: 작업이 나에게 할당되었을 때, 내 작업에 댓글이 달렸을 때, 누군가 `@mention` 했을 때 알림
- 커맨드 팔레트(`⌘K` / `Ctrl+K`)로 어디서든 검색하고 이동

**프로젝트와 작업**

- `PF-142` 같은 작업 키: 프로젝트마다 짧은 키를 가지고 작업에 번호를 매김
- 상태, 우선순위, 담당자, 카테고리, 태그, 마일스톤, 시작일과 마감일, 진행률, 상위 작업을 가진 작업
- 검색, 필터, 정렬, 그룹화(상태, 마일스톤, 카테고리, 담당자)를 지원하고 조건을 URL에 유지하는 목록
- 사이드 패널의 작업 상세: 속성 즉시 편집, 하위 작업 체크리스트, 의존 관계, GitHub 링크, 댓글, 변경 이력
- 드래그 앤 드롭 보드, 그리고 의존 관계 표시, 드래그로 일정 변경, 키보드 조작을 지원하는 간트 차트
- 프로젝트 개요: 진행률, 기한 초과 작업, 마일스톤, 멤버별 작업량, 플로우 지표(리드 타임, 사이클 타임, 재오픈)
- 색상, 순서, 완료/보관 의미를 가진 프로젝트별 작업 상태
- 작업이 생성되거나 변경될 때 동작하는 자동화 규칙

**Wiki와 콘텐츠**

- 페이지 트리, 목차, 개정 이력, 새로고침해도 남는 초안, 충돌 보호를 갖춘 Markdown Wiki([Wiki 편집](./docs/editor-lossless.md) 참고)
- 작업 설명, 댓글, Wiki 페이지를 위한 Markdown 기반 리치 에디터
- 작업과 Wiki 페이지에 이미지와 가벼운 동영상 업로드(붙여넣기나 드롭도 지원)

**멤버와 접근 권한**

- 이메일(Cloudflare Email Service)로 조직에 초대하고, 조직 멤버를 프로젝트에 추가
- 조직 역할(owner, admin, member)과 프로젝트 역할(admin, editor, viewer)을 모든 API 라우트에서 적용
- 각 멤버가 속한 프로젝트를 보여 주는 멤버 페이지
- Cloudflare Access를 통한 로그인과 Remote MCP 엔드포인트용 API 토큰

**연동**

- GitHub 저장소의 이슈, 댓글, Pull Request 동기화
- 외부 JSON을 작업으로 바꾸는 토큰 기반 범용 Webhook 엔드포인트
- Slack, Lark, 범용 Webhook으로 알림 발송
- 선언된 권한, 훅, 라우트, 플러그인 전용 스토리지를 가진 퍼스트파티 플러그인
- `POST /mcp`의 [Remote MCP](./docs/mcp.md): AI 에이전트가 프로젝트, 작업, 댓글, Wiki 페이지를 읽고 변경

**앱**

- 오프라인 앱 셸과 업데이트 알림을 갖춘 PWA로 설치 가능
- 18개 로케일: `ar`, `de`, `en`, `es-419`, `es-ES`, `eu`, `fa`, `fr`, `id`, `ja`, `ko`, `nb`, `pl`, `pseudo`, `pt-BR`, `th`, `zh-CN`, `zh-TW`. 아랍어와 페르시아어는 RTL 레이아웃

## 문서

- [개발](./docs/development.md)
- [배포](./docs/deployment.md)와 [브라우저에서 배포하기](./docs/setup-browser.md)
- [데이터베이스(D1과 PostgreSQL)](./docs/database.md)
- [운영](./docs/operations.md)
- [아키텍처](./docs/architecture.md)
- [디자인 시스템](./docs/design.md)
- [Remote MCP](./docs/mcp.md)

## GitHub 동기화

- GitHub 저장소를 ProjectFlare 프로젝트에 연결
- `/api/github/webhook`에서 GitHub Webhook 수신
- `GITHUB_WEBHOOK_SECRET`이 설정된 경우 `X-Hub-Signature-256` 검증
- Cloudflare Queues를 통해 GitHub Webhook을 큐로 처리
- GitHub 이슈를 작업으로 동기화
- GitHub 이슈 댓글을 작업 댓글로 동기화
- PR 본문에 GitHub 이슈 URL이 포함된 경우 Pull Request 이벤트로 연결된 작업 업데이트

로컬 개발에서는 GitHub Webhook secret이 선택 사항입니다. 프로덕션에서는 `GITHUB_WEBHOOK_SECRET`을 Worker secret으로 설정하세요.

## Webhook과 알림

- 프로젝트별 토큰 기반 범용 Webhook 엔드포인트 생성
- `Authorization: Bearer <token>` 또는 `X-ProjectFlare-Token` 허용
- `source`와 기본 우선순위에 대한 간단한 엔드포인트 매핑 적용
- Webhook 작업, 댓글, GitHub 이슈/댓글/PR 이벤트에 대한 앱 내 알림 저장
- 범용 Webhook, Slack, Lark 호환 URL용 발신 알림 채널 추가
- 설정된 채널로 Slack Incoming Webhook block payload 또는 간결한 JSON payload 전송

UI에서 만든 범용 Webhook 엔드포인트의 토큰은 한 번만 표시됩니다. ProjectFlare로 작업을 보낼 외부 시스템에 저장하세요.

## 프런트엔드

웹 앱은 `apps/web` 아래의 React/Vite 앱이며 Feature-Sliced Design(app, pages, widgets, features, entities, shared)으로 구성됩니다. 모든 시각적 스타일은 `packages/ui` 컴포넌트 라이브러리(Tailwind CSS v4)에 있고, 페이지는 그 컴포넌트를 조합하기만 합니다. 토큰과 규칙(색상, 타이포그래피, 간격, 상태)은 [docs/design.md](./docs/design.md)에 설명되어 있습니다.

언어 선택은 `localStorage`의 `projectflare.locale`에 저장됩니다.

## 배포

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

ProjectFlare는 Wrangler와 `wrangler.toml`에 선언된 Cloudflare 리소스로 배포합니다. 기본 OSS 흐름에는 Terraform이나 셋업 셸 스크립트가 필요 없습니다. `pnpm deploy:cloudflare`가 리소스를 찾거나 생성하고, 마이그레이션, 배포, `/api/health` 확인까지 수행합니다. 포크한 저장소는 Workers Builds로 브라우저에서 직접 배포하고 업데이트할 수 있습니다.

D1, R2, Queues, Access, secrets, 마이그레이션, 배포 명령은 [배포](./docs/deployment.md)를, D1 대신 PostgreSQL에서 실행하려면 [데이터베이스](./docs/database.md)를 참고하세요.

## 범용 Webhook

엔드포인트의 토큰을 `Authorization: Bearer <token>` 또는 `X-ProjectFlare-Token`에 넣어, 프로젝트 연동 화면에 표시된 엔드포인트 URL로 JSON을 POST합니다.

```txt
/api/webhooks/generic/:endpointId
```

예시:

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

ProjectFlare는 `title`, `description`, `priority`(`low`, `medium`, `high`, `urgent`), `dueDate`(또는 `due_on`), `source`, `externalUrl`(또는 `external_url`)을 읽습니다. payload 전체는 Webhook 이벤트와 함께 보관됩니다.

## 비목표

ProjectFlare는 Jira, Linear, Notion, Redmine의 완전한 복제품이 되는 것을 의도적으로 피합니다. 우선순위는 작업, GitHub, Wiki 노트, 간트 계획, Webhook 수신, AI 에이전트를 낮은 운영 부담으로 연결하는 가벼운 Cloudflare 네이티브 기반입니다.
