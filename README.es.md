# ProjectFlare

Gestión de proyectos ligera y nativa de Cloudflare para equipos pequeños.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

Despliega tu propia copia en unos minutos: el botón crea el repositorio, la base de datos D1, el bucket R2 y la Queue, y despliega. Después, ponla detrás de Cloudflare Access ([guía de configuración](./docs/setup-browser.md)).

ProjectFlare es un sistema operativo de proyectos ligero que se ejecuta sobre Cloudflare Workers, R2, Queues y Access, con Cloudflare D1 o PostgreSQL (a través de Hyperdrive) como base de datos. Ofrece a los equipos pequeños tareas, un tablero, planificación con Gantt y hoja de ruta, una wiki, una bandeja de entrada, entrada desde GitHub y webhooks, y un endpoint de Remote MCP para agentes de IA, sin operar VPS, hosts Docker, Redis, Nginx ni certificados.

ProjectFlare no intenta reemplazar Jira, Linear, Notion, Redmine u OpenProject de una sola vez. El objetivo es una capa operativa pequeña y nativa de Cloudflare que haga visible el trabajo del proyecto para personas técnicas, no técnicas, webhooks, GitHub y agentes de IA.

## Posicionamiento

- GitHub: seguimiento de la implementación
- ProjectFlare: seguimiento del proyecto y estado de entrega
- Wiki: especificaciones, contexto, decisiones y runbooks
- Gantt y hoja de ruta: calendarios y dependencias, por proyecto y entre proyectos
- Webhooks: entrada desde sistemas externos
- MCP: la superficie de operación para agentes de IA

## Funciones

**Trabajo entre proyectos**

- Mis tareas: todo lo que tienes asignado en todos los proyectos, agrupado por fecha de vencimiento o por proyecto, con la agenda de esta semana
- Hoja de ruta: todos los proyectos en una sola línea de tiempo, con progreso, estado e hitos
- Bandeja de entrada: recibes un aviso cuando se te asigna una tarea, cuando alguien comenta en tu tarea y cuando alguien te `@menciona`
- Busca y salta a cualquier parte con la paleta de comandos (`⌘K` / `Ctrl+K`)

**Proyectos y tareas**

- Claves de tarea como `PF-142`: cada proyecto tiene una clave corta y numera sus tareas
- Tareas con estado, prioridad, responsable, categoría, etiquetas, hito, fechas de inicio y vencimiento, progreso y tarea padre
- Una lista con búsqueda, filtros, orden y agrupación (estado, hito, categoría, responsable) que se conservan en la URL
- Detalles de la tarea en un panel lateral: propiedades editables en el sitio, lista de subtareas, dependencias, enlaces de GitHub, comentarios e historial de cambios
- Un tablero con arrastrar y soltar, y un diagrama de Gantt con dependencias, reprogramación por arrastre y soporte de teclado
- Un resumen del proyecto: progreso, trabajo vencido, hitos, carga por miembro y métricas de flujo (lead time, cycle time, reabiertas)
- Estados de tarea propios de cada proyecto con color, orden y semántica de completado/archivado
- Reglas de automatización que actúan cuando se crean o cambian tareas

**Wiki y contenido**

- Wiki en Markdown con árbol de páginas, índice, historial de revisiones, borradores que sobreviven a una recarga y protección ante conflictos (ver [Edición de la wiki](./docs/editor-lossless.md))
- Un editor enriquecido respaldado por Markdown para descripciones de tareas, comentarios y páginas de la wiki
- Imágenes y videos ligeros subidos a tareas y páginas de la wiki, también pegando o soltando

**Miembros y acceso**

- Invita personas a la organización por correo electrónico (Cloudflare Email Service); añade miembros de la organización a los proyectos
- Roles de organización (owner, admin, member) y de proyecto (admin, editor, viewer), aplicados en todas las rutas de la API
- Páginas de miembro que muestran los proyectos de cada persona
- Inicio de sesión mediante Cloudflare Access; tokens de API para el endpoint de Remote MCP

**Integraciones**

- Sincronización de repositorios de GitHub para issues, comentarios y pull requests
- Endpoints de webhook genéricos con token que convierten JSON externo en tareas
- Notificaciones salientes a Slack, Lark o webhooks genéricos
- Plugins propios con capacidades, hooks, rutas y almacenamiento por plugin declarados
- [Remote MCP](./docs/mcp.md) en `POST /mcp`: los agentes de IA leen y modifican proyectos, tareas, comentarios y páginas de la wiki

**Aplicación**

- Instalable como PWA, con un shell de aplicación sin conexión y aviso de actualización
- 18 locales: `ar`, `de`, `en`, `es-419`, `es-ES`, `eu`, `fa`, `fr`, `id`, `ja`, `ko`, `nb`, `pl`, `pseudo`, `pt-BR`, `th`, `zh-CN` y `zh-TW`, con diseño RTL para árabe y persa

## Documentación

- [Desarrollo](./docs/development.md)
- [Despliegue](./docs/deployment.md) y [despliegue desde el navegador](./docs/setup-browser.md)
- [Bases de datos (D1 y PostgreSQL)](./docs/database.md)
- [Operaciones](./docs/operations.md)
- [Arquitectura](./docs/architecture.md)
- [Sistema de diseño](./docs/design.md)
- [Remote MCP](./docs/mcp.md)

## Sincronización con GitHub

- Vincula un repositorio de GitHub a un proyecto de ProjectFlare
- Recibe webhooks de GitHub en `/api/github/webhook`
- Verifica `X-Hub-Signature-256` cuando `GITHUB_WEBHOOK_SECRET` está configurado
- Encola el procesamiento de webhooks de GitHub mediante Cloudflare Queues
- Sincroniza issues de GitHub como tareas
- Sincroniza comentarios de issues de GitHub como comentarios de tareas
- Actualiza las tareas vinculadas desde eventos de pull request cuando el cuerpo del PR contiene URLs de issues de GitHub

En desarrollo local, el secreto del webhook de GitHub es opcional. En producción, configura `GITHUB_WEBHOOK_SECRET` como secreto del Worker.

## Webhooks y notificaciones

- Crea endpoints de webhook genéricos con token por proyecto
- Acepta `Authorization: Bearer <token>` o `X-ProjectFlare-Token`
- Aplica un mapeo simple por endpoint para `source` y la prioridad por defecto
- Guarda notificaciones en la app para tareas de webhook, comentarios y eventos de issues/comentarios/PR de GitHub
- Añade canales de notificación saliente para webhooks genéricos o URLs compatibles con Slack o Lark
- Envía payloads de bloques de Slack Incoming Webhook o payloads JSON compactos a los canales configurados

Los endpoints de webhook genéricos creados en la UI muestran el token una sola vez. Guárdalo en el sistema externo que enviará tareas a ProjectFlare.

## Frontend

La aplicación web es una app React/Vite en `apps/web`, organizada con Feature-Sliced Design (app, pages, widgets, features, entities, shared). Todo el estilo visual vive en la biblioteca de componentes `packages/ui` (Tailwind CSS v4), y las páginas solo componen esos componentes. Los tokens y las reglas (colores, tipografía, espaciado, estados) se describen en [docs/design.md](./docs/design.md).

La elección de idioma se guarda en `localStorage` como `projectflare.locale`.

## Despliegue

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

ProjectFlare se despliega con Wrangler y los recursos de Cloudflare declarados en `wrangler.toml`. El flujo OSS por defecto no requiere Terraform ni un script de shell de configuración: `pnpm deploy:cloudflare` busca o crea los recursos, migra, despliega y comprueba `/api/health`, y un fork puede desplegarse y actualizarse desde el navegador con Workers Builds.

Consulta [Despliegue](./docs/deployment.md) para D1, R2, Queues, Access, secretos, migraciones y comandos de despliegue, y [Bases de datos](./docs/database.md) para usar PostgreSQL en lugar de D1.

## Webhook genérico

Envía JSON por POST, con el token del endpoint en `Authorization: Bearer <token>` o `X-ProjectFlare-Token`, a la URL que se muestra para el endpoint en las integraciones del proyecto:

```txt
/api/webhooks/generic/:endpointId
```

Ejemplo:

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

ProjectFlare lee `title`, `description`, `priority` (`low`, `medium`, `high`, `urgent`), `dueDate` (o `due_on`), `source` y `externalUrl` (o `external_url`). El payload completo se guarda con el evento del webhook.

## Fuera de alcance

ProjectFlare evita deliberadamente convertirse en un clon completo de Jira, Linear, Notion o Redmine. La prioridad es una base ligera y nativa de Cloudflare que conecte tareas, GitHub, notas de la wiki, planificación con Gantt, entrada por webhooks y agentes de IA con un bajo coste operativo.
