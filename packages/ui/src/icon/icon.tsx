import type { LucideIcon } from "lucide-react";
import { cn } from "../lib/cn";
import { type Tone, toneTextClass } from "../lib/tokens";

const sizeClass = {
  sm: "size-3.5",
  md: "size-4",
  lg: "size-5",
} as const;

export type IconProps = {
  icon: LucideIcon;
  tone?: Tone;
  size?: keyof typeof sizeClass;
};

export function Icon({ icon: Glyph, tone = "muted", size = "md" }: IconProps) {
  return <Glyph aria-hidden className={cn("shrink-0", sizeClass[size], toneTextClass[tone])} />;
}
