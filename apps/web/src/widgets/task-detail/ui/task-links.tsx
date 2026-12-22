import { Inline, LinkChip } from "@projectflare/ui";
import { CircleDot, GitPullRequest } from "lucide-react";
import type { ReactNode } from "react";
import type { Task } from "@/shared/api";

/** "owner/repo#12" for a GitHub issue or pull request URL; the URL itself for anything else. */
export function githubLinkLabel(url: string) {
  const match = /^https?:\/\/github\.com\/([^/]+\/[^/]+)\/(issues|pull)\/(\d+)/.exec(url);
  if (!match) return { label: url, pull: false };
  return { label: `${match[1]}#${match[3]}`, pull: match[2] === "pull" };
}

type Link = { href: string; label: string; icon: ReactNode };

/** Where the task lives elsewhere: its GitHub issue or pull request. */
export function TaskLinks({ task }: { task: Task }) {
  const links: Link[] = [];
  if (task.github_issue_url) {
    const { label, pull } = githubLinkLabel(task.github_issue_url);
    links.push({
      href: task.github_issue_url,
      label,
      icon: pull ? <GitPullRequest aria-hidden /> : <CircleDot aria-hidden />,
    });
  }
  // Stored values become links only if they are web addresses.
  const safe = links.filter((link) => /^https?:\/\//i.test(link.href));
  if (!safe.length) return null;
  return (
    <Inline gap="sm" wrap={true}>
      {safe.map((link) => (
        <LinkChip key={link.href} href={link.href} icon={link.icon}>
          {link.label}
        </LinkChip>
      ))}
    </Inline>
  );
}
