export type DiffLine = { kind: "same" | "added" | "removed"; text: string };

/** Above this many line pairs the LCS table is too big: show the texts as removed and added instead. */
const maxCells = 4_000_000;

/** A line diff (longest common subsequence) from `before` to `after`. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split("\n");
  const b = after.split("\n");
  // Common head and tail first: edits are usually small, so this keeps the table tiny.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA -= 1;
    endB -= 1;
  }
  const head = a.slice(0, start).map((text) => ({ kind: "same" as const, text }));
  const tail = a.slice(endA).map((text) => ({ kind: "same" as const, text }));
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);

  if (midA.length * midB.length > maxCells) {
    return [
      ...head,
      ...midA.map((text) => ({ kind: "removed" as const, text })),
      ...midB.map((text) => ({ kind: "added" as const, text })),
      ...tail,
    ];
  }

  const width = midB.length + 1;
  const table = new Uint32Array((midA.length + 1) * width);
  for (let i = midA.length - 1; i >= 0; i -= 1) {
    for (let j = midB.length - 1; j >= 0; j -= 1) {
      table[i * width + j] =
        midA[i] === midB[j]
          ? (table[(i + 1) * width + j + 1] ?? 0) + 1
          : Math.max(table[(i + 1) * width + j] ?? 0, table[i * width + j + 1] ?? 0);
    }
  }
  const middle: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < midA.length && j < midB.length) {
    if (midA[i] === midB[j]) {
      middle.push({ kind: "same", text: midA[i] as string });
      i += 1;
      j += 1;
    } else if ((table[(i + 1) * width + j] ?? 0) >= (table[i * width + j + 1] ?? 0)) {
      middle.push({ kind: "removed", text: midA[i] as string });
      i += 1;
    } else {
      middle.push({ kind: "added", text: midB[j] as string });
      j += 1;
    }
  }
  while (i < midA.length) middle.push({ kind: "removed", text: midA[i++] as string });
  while (j < midB.length) middle.push({ kind: "added", text: midB[j++] as string });
  return [...head, ...middle, ...tail];
}
