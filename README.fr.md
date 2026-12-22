# ProjectFlare

Gestion de projet légère et native Cloudflare pour petites équipes.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

Déployez votre propre instance en quelques minutes : le bouton crée le dépôt, la base D1, le bucket R2 et la Queue, puis déploie. Placez-la ensuite derrière Cloudflare Access ([guide d’installation](./docs/setup-browser.md)).

ProjectFlare est un OS de projet léger qui fonctionne sur Cloudflare Workers, R2, Queues et Access, avec Cloudflare D1 ou PostgreSQL (via Hyperdrive) comme base de données. Il offre aux petites équipes des tâches, un tableau, une planification Gantt et roadmap, un wiki, une boîte de réception, des entrées GitHub et webhook, ainsi qu’un endpoint Remote MCP pour les agents IA, sans exploiter de VPS, d’hôte Docker, de Redis, de Nginx ni de certificats.

ProjectFlare ne cherche pas à remplacer Jira, Linear, Notion, Redmine ou OpenProject d’un seul coup. L’objectif est une petite couche opérationnelle native Cloudflare qui rend le travail projet visible aux ingénieurs, non-ingénieurs, webhooks, GitHub et agents IA.

## Positionnement

- GitHub : suivi de l’implémentation
- ProjectFlare : suivi de projet et état de livraison
- Wiki : spécifications, contexte, décisions et runbooks
- Gantt et roadmap : plannings et dépendances, par projet et entre projets
- Webhooks : entrées depuis des systèmes externes
- MCP : la surface d’opération pour les agents IA

## Fonctionnalités

**Travail entre projets**

- Mes tâches : tout ce qui vous est assigné dans tous les projets, regroupé par échéance ou par projet, avec le planning de la semaine
- Roadmap : tous les projets sur une seule frise, avec avancement, état et jalons
- Boîte de réception : vous êtes notifié quand une tâche vous est assignée, quand quelqu’un commente votre tâche et quand quelqu’un vous `@mentionne`
- Recherchez et accédez à n’importe quoi avec la palette de commandes (`⌘K` / `Ctrl+K`)

**Projets et tâches**

- Des clés de tâche comme `PF-142` : chaque projet a une clé courte et numérote ses tâches
- Tâches avec statut, priorité, responsable, catégorie, tags, jalon, dates de début et d’échéance, avancement et tâche parente
- Une liste avec recherche, filtres, tri et regroupement (statut, jalon, catégorie, responsable) conservés dans l’URL
- Détails de la tâche dans un panneau latéral : propriétés modifiables sur place, checklist de sous-tâches, dépendances, liens GitHub, commentaires et historique des modifications
- Un tableau avec glisser-déposer, et un diagramme de Gantt avec dépendances, replanification par glissement et prise en charge du clavier
- Une vue d’ensemble du projet : avancement, travail en retard, jalons, charge par membre et métriques de flux (lead time, cycle time, réouvertures)
- Statuts de tâche propres à chaque projet, avec couleur, ordre et sémantique terminé/archivé
- Règles d’automatisation qui agissent lorsque des tâches sont créées ou modifiées

**Wiki et contenu**

- Wiki Markdown avec arborescence de pages, plan, historique des révisions, brouillons qui survivent à un rechargement et protection contre les conflits (voir [Édition du wiki](./docs/editor-lossless.md))
- Un éditeur riche adossé à Markdown pour les descriptions de tâches, les commentaires et les pages wiki
- Images et vidéos légères téléversées dans les tâches et les pages wiki, y compris par collage ou dépôt

**Membres et accès**

- Invitez des personnes dans l’organisation par e-mail (Cloudflare Email Service) ; ajoutez des membres de l’organisation aux projets
- Rôles d’organisation (owner, admin, member) et de projet (admin, editor, viewer), appliqués sur chaque route de l’API
- Pages de membre indiquant les projets de chaque personne
- Connexion via Cloudflare Access ; tokens d’API pour l’endpoint Remote MCP

**Intégrations**

- Synchronisation de dépôts GitHub pour les issues, commentaires et pull requests
- Endpoints webhook génériques à token qui transforment du JSON externe en tâches
- Notifications sortantes vers Slack, Lark ou un webhook générique
- Plugins internes avec capacités, hooks, routes et stockage propre au plugin déclarés
- [Remote MCP](./docs/mcp.md) sur `POST /mcp` : les agents IA lisent et modifient projets, tâches, commentaires et pages wiki

**Application**

- Installable en PWA, avec un shell d’application hors ligne et une notification de mise à jour
- 18 locales : `ar`, `de`, `en`, `es-419`, `es-ES`, `eu`, `fa`, `fr`, `id`, `ja`, `ko`, `nb`, `pl`, `pseudo`, `pt-BR`, `th`, `zh-CN` et `zh-TW`, avec une mise en page RTL pour l’arabe et le persan

## Documentation

- [Développement](./docs/development.md)
- [Déploiement](./docs/deployment.md) et [déploiement depuis le navigateur](./docs/setup-browser.md)
- [Bases de données (D1 et PostgreSQL)](./docs/database.md)
- [Exploitation](./docs/operations.md)
- [Architecture](./docs/architecture.md)
- [Design system](./docs/design.md)
- [Remote MCP](./docs/mcp.md)

## Synchronisation GitHub

- Lier un dépôt GitHub à un projet ProjectFlare
- Recevoir les webhooks GitHub sur `/api/github/webhook`
- Vérifier `X-Hub-Signature-256` lorsque `GITHUB_WEBHOOK_SECRET` est configuré
- Mettre en file le traitement des webhooks GitHub via Cloudflare Queues
- Synchroniser les issues GitHub en tâches
- Synchroniser les commentaires d’issues GitHub en commentaires de tâches
- Mettre à jour les tâches liées à partir des événements de pull request lorsque le corps de la PR contient des URL d’issues GitHub

En développement local, le secret du webhook GitHub est facultatif. En production, définissez `GITHUB_WEBHOOK_SECRET` comme secret du Worker.

## Webhooks et notifications

- Créer des endpoints webhook génériques à token par projet
- Accepter `Authorization: Bearer <token>` ou `X-ProjectFlare-Token`
- Appliquer un mapping simple par endpoint pour `source` et la priorité par défaut
- Enregistrer des notifications dans l’application pour les tâches webhook, les commentaires et les événements GitHub issue/commentaire/PR
- Ajouter des canaux de notification sortants pour un webhook générique ou des URL compatibles Slack ou Lark
- Envoyer des payloads en blocs Slack Incoming Webhook ou des payloads JSON compacts aux canaux configurés

Les endpoints webhook génériques créés dans l’interface n’affichent le token qu’une seule fois. Conservez-le dans le système externe qui enverra des tâches à ProjectFlare.

## Frontend

L’application web est une app React/Vite dans `apps/web`, organisée selon Feature-Sliced Design (app, pages, widgets, features, entities, shared). Tout le style visuel se trouve dans la bibliothèque de composants `packages/ui` (Tailwind CSS v4), et les pages ne font qu’assembler ces composants. Les tokens et les règles (couleurs, typographie, espacements, états) sont décrits dans [docs/design.md](./docs/design.md).

Le choix de la langue est enregistré dans `localStorage` sous `projectflare.locale`.

## Déploiement

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/myzkey/projectflare)

ProjectFlare se déploie avec Wrangler et les ressources Cloudflare déclarées dans `wrangler.toml`. Le flux OSS par défaut ne nécessite ni Terraform ni script shell d’installation : `pnpm deploy:cloudflare` trouve ou crée les ressources, migre, déploie et vérifie `/api/health`, et un fork peut se déployer et se mettre à jour depuis le navigateur avec Workers Builds.

Voir [Déploiement](./docs/deployment.md) pour D1, R2, Queues, Access, les secrets, les migrations et les commandes de déploiement, et [Bases de données](./docs/database.md) pour utiliser PostgreSQL à la place de D1.

## Webhook générique

Envoyez du JSON en POST, avec le token de l’endpoint dans `Authorization: Bearer <token>` ou `X-ProjectFlare-Token`, à l’URL affichée pour l’endpoint dans les intégrations du projet :

```txt
/api/webhooks/generic/:endpointId
```

Exemple :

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

ProjectFlare lit `title`, `description`, `priority` (`low`, `medium`, `high`, `urgent`), `dueDate` (ou `due_on`), `source` et `externalUrl` (ou `external_url`). Le payload complet est conservé avec l’événement webhook.

## Hors périmètre

ProjectFlare évite délibérément de devenir un clone complet de Jira, Linear, Notion ou Redmine. La priorité est une base légère et native Cloudflare qui relie tâches, GitHub, notes wiki, planification Gantt, entrées webhook et agents IA avec une faible charge d’exploitation.
