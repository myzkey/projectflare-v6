/** A heading of rendered Markdown, with the id it is given (for an outline). Apart from the renderer, which loads lazily. */
export type MarkdownHeading = { id: string; text: string; level: 1 | 2 | 3 };

/** An id from a heading's text: letters and digits of any script, words joined by "-". */
export function headingSlug(text: string) {
  return (
    text
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .replace(/\s+/g, "-") || "section"
  );
}
