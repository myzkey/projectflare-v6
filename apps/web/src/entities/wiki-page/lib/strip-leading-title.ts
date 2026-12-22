const normalize = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Drops the body's opening H1 when it repeats the page title, which the page already shows.
 * Both "# Title" and "Title\n=====" count. Anything else, including an H1 with another text, is kept as is.
 * The view uses it for display; the editor edits the body without that line, so the next save drops it.
 */
export function stripLeadingTitle(markdown: string, title: string): string {
  const lines = markdown.split(/\r?\n/);
  let first = 0;
  while (first < lines.length && !lines[first].trim()) first += 1;
  const line = lines[first] ?? "";
  const atx = /^ {0,3}#[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(line);
  const setext = !atx && line.trim() && /^ {0,3}=+[ \t]*$/.test(lines[first + 1] ?? "");
  const heading = atx ? atx[1] : setext ? line : null;
  if (heading === null || !normalize(title) || normalize(heading) !== normalize(title)) return markdown;
  const rest = lines.slice(first + (setext ? 2 : 1));
  while (rest.length && !rest[0].trim()) rest.shift();
  return rest.join("\n");
}
