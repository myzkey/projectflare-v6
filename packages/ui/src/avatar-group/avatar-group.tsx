import { Avatar } from "../avatar/avatar";

/** People as overlapping avatars, each named in its tooltip; past `max`, a "+n" for the rest. */
export function AvatarGroup({ names, max = 6, label }: { names: string[]; max?: number; label?: string }) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <ul aria-label={label} className="m-0 inline-flex list-none items-center p-0">
      {shown.map((name, index) => (
        <li
          // Names can repeat (two people of one name): the position keeps keys unique.
          // oxlint-disable-next-line react/no-array-index-key
          key={`${index}-${name}`}
          title={name}
          className="-ms-[5px] inline-flex rounded-full ring-2 ring-surface first:ms-0"
        >
          <Avatar name={name} size="sm" />
          <span className="sr-only">{name}</span>
        </li>
      ))}
      {rest > 0 && (
        <li className="-ms-[5px] inline-flex size-[22px] items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-fg-muted ring-2 ring-surface">
          +{rest}
        </li>
      )}
    </ul>
  );
}
