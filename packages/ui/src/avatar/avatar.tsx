import { cn } from "../lib/cn";

/** Muted tones of like lightness, all with white initials. */
const palette = ["bg-[#3f5e8c]", "bg-[#8c5a3f]", "bg-[#4e7a5a]", "bg-[#7a4e7a]", "bg-[#5a6470]", "bg-[#80663a]"];

const sizeClass = {
  sm: "size-[22px] rounded-full text-[10px]",
  md: "size-7 rounded-full text-xs",
  lg: "size-12 rounded-full text-lg",
} as const;

export type AvatarProps = {
  /** The color and initial are derived from this name. */
  name: string;
  size?: keyof typeof sizeClass;
};

export function Avatar({ name, size = "md" }: AvatarProps) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  // Latin names show two initials (Mia Chen → MC); others the first character (山田 太郎 → 山).
  const words = name.trim().split(/\s+/);
  const latin = /^[A-Za-z]/.test(words[0] ?? "");
  const initial = latin
    ? words
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase())
        .join("")
    : ([...name.trim()][0]?.toUpperCase() ?? "?");
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center leading-none font-semibold text-white",
        sizeClass[size],
        palette[hash % palette.length],
      )}
    >
      {initial}
    </span>
  );
}
