import { Check } from "lucide-react";
import { type ReactNode, useId } from "react";
import { cn } from "../lib/cn";

export type LookColor = { value: string; label: string; color: string };

/**
 * Chooses a project's emoji and colour: a preview tile, a grid of emojis (and "none"), and the colours as round
 * swatches, each a group of radio buttons. The app keeps the values and may add a field for any other emoji.
 */
export function ProjectLookPicker(props: {
  iconLabel: string;
  colorLabel: string;
  noneLabel: string;
  emojis: readonly string[];
  colors: readonly LookColor[];
  icon: string;
  color: string;
  /** The colour shown while none is chosen (the one that follows from the project's id). */
  fallbackColor: string;
  onIconChange(icon: string): void;
  onColorChange(color: string): void;
}) {
  const name = useId();
  const shown = props.colors.find((option) => option.value === props.color)?.color ?? props.fallbackColor;
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex min-w-0 items-start gap-4">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-xl text-[26px] leading-none"
          style={{ background: props.icon ? `color-mix(in oklab, ${shown} 16%, white)` : shown }}
        >
          {props.icon}
        </span>
        <fieldset className="min-w-0 flex-1">
          <legend className="mb-1.5 text-sm font-medium text-fg">{props.iconLabel}</legend>
          <div className="flex flex-wrap gap-1">
            <Choice
              name={`${name}-icon`}
              label={props.noneLabel}
              selected={!props.icon}
              onSelect={() => props.onIconChange("")}
              className="px-2 text-xs text-fg-muted"
            >
              {props.noneLabel}
            </Choice>
            {props.emojis.map((emoji) => (
              <Choice
                key={emoji}
                name={`${name}-icon`}
                label={emoji}
                selected={props.icon === emoji}
                onSelect={() => props.onIconChange(emoji)}
                className="w-8 text-[18px] leading-none"
              >
                {emoji}
              </Choice>
            ))}
          </div>
        </fieldset>
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-1.5 text-sm font-medium text-fg">{props.colorLabel}</legend>
        <div className="flex flex-wrap items-center gap-2">
          {props.colors.map((option) => {
            const selected = props.color === option.value;
            return (
              <label
                key={option.value}
                title={option.label}
                className={cn(
                  "grid size-7 cursor-pointer place-items-center rounded-full text-white transition has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-focus [&_svg]:size-4",
                  selected ? "ring-2 ring-fg ring-offset-2 ring-offset-surface" : "hover:scale-110",
                )}
                style={{ background: option.color }}
              >
                <input
                  type="radio"
                  name={`${name}-color`}
                  className="sr-only"
                  aria-label={option.label}
                  checked={selected}
                  onChange={() => props.onColorChange(option.value)}
                />
                {selected && <Check aria-hidden />}
              </label>
            );
          })}
          <Choice
            name={`${name}-color`}
            label={props.noneLabel}
            selected={!props.color}
            onSelect={() => props.onColorChange("")}
            className="px-2 text-xs text-fg-muted"
          >
            {props.noneLabel}
          </Choice>
        </div>
      </fieldset>
    </div>
  );
}

function Choice(props: {
  name: string;
  label: string;
  selected: boolean;
  onSelect(): void;
  className: string;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "inline-flex h-8 cursor-pointer items-center justify-center rounded-md border transition has-focus-visible:outline-2 has-focus-visible:outline-focus",
        props.selected ? "border-fg bg-muted" : "border-transparent hover:bg-todo-bg",
        props.className,
      )}
    >
      <input
        type="radio"
        name={props.name}
        className="sr-only"
        aria-label={props.label}
        checked={props.selected}
        onChange={props.onSelect}
      />
      <span aria-hidden>{props.children}</span>
    </label>
  );
}
