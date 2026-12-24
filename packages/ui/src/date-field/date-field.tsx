import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "../lib/cn";

export type DateFieldLabels = {
  today: string;
  tomorrow: string;
  nextMonday: string;
  /** Takes the date away, e.g. "No due date". */
  clear: string;
  previousMonth: string;
  nextMonth: string;
  /** The typed date's field, e.g. "12/25 or 2026-12-25". */
  input: string;
};

export type DateFieldProps = {
  /** The field's name, e.g. "Due date". */
  label: string;
  /** A calendar day (2026-12-25), or null for none. */
  value: string | null;
  onChange(value: string | null): void;
  /** What the field shows: the formatted day, or what to show when there is none. */
  display: ReactNode;
  /** For the month's name and the weekdays' initials, e.g. "ja". */
  locale: string;
  labels: DateFieldLabels;
  tone?: "default" | "danger" | "brand" | "muted";
  /** Shows the value only. */
  readOnly?: boolean;
};

const pad = (value: number) => String(value).padStart(2, "0");
const iso = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromIso = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
};
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** A typed day: 2026-12-25, 2026/12/25, or 12/25 (this year). Null when it is not a real day. */
export function parseTypedDate(text: string, today = new Date()): string | null {
  const value = text.trim().replace(/[／－]/g, "/");
  const full = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(value);
  const short = /^(\d{1,2})[-/.](\d{1,2})$/.exec(value);
  const [year, month, day] = full
    ? [Number(full[1]), Number(full[2]), Number(full[3])]
    : short
      ? [today.getFullYear(), Number(short[1]), Number(short[2])]
      : [0, 0, 0];
  if (!year) return null;
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? iso(date) : null;
}

const toneClass = {
  default: "text-fg",
  danger: "text-danger",
  brand: "text-accent",
  muted: "text-fg-subtle font-normal",
};

/**
 * A day shown as text (with its weekday) that opens a calendar when pressed: quick picks (today, tomorrow, next
 * Monday), a field for typing one, the month's days and a way to take it away. A day pressed is saved at once.
 * On phones the calendar is a sheet from the bottom with 44px days.
 */
export function DateField({
  label,
  value,
  onChange,
  display,
  locale,
  labels,
  tone = "default",
  readOnly,
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupId = useId();

  if (readOnly) {
    return <span className={cn("truncate text-base font-medium tabular-nums", toneClass[tone])}>{display}</span>;
  }

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const pick = (next: string | null) => {
    if (next !== value) onChange(next);
    close();
  };

  return (
    // Escape closes the calendar, not the panel around it.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={rootRef}
      className="relative min-w-0"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popupId : undefined}
        className={cn(
          "-mx-1.5 inline-flex h-7 max-w-[calc(100%+0.75rem)] min-w-0 cursor-pointer items-center truncate rounded-md px-1.5 text-base font-medium tabular-nums transition hover:bg-hover focus-visible:ring-3 focus-visible:ring-focus/40 focus-visible:outline-none max-md:h-10 max-md:text-md",
          toneClass[tone],
        )}
        onClick={() => setOpen(!open)}
      >
        {display}
      </button>
      {open && (
        <Calendar
          id={popupId}
          label={label}
          value={value}
          locale={locale}
          labels={labels}
          rootRef={rootRef}
          anchorRef={buttonRef}
          onPick={pick}
          onClose={close}
        />
      )}
    </div>
  );
}

function Calendar(props: {
  id: string;
  label: string;
  value: string | null;
  locale: string;
  labels: DateFieldLabels;
  rootRef: React.RefObject<HTMLDivElement | null>;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  onPick(value: string | null): void;
  onClose(refocus?: boolean): void;
}) {
  const [today] = useState(() => new Date());
  const selected = props.value ? fromIso(props.value) : null;
  const [focusDay, setFocusDay] = useState(() => selected ?? today);
  const [typed, setTyped] = useState("");
  const [invalid, setInvalid] = useState(false);
  const gridRef = useRef<HTMLTableElement>(null);
  const moved = useRef(false);
  const popupRef = useRef<HTMLDialogElement>(null);
  const [place, setPlace] = useState<CSSProperties>({ visibility: "hidden" });
  const { onClose, rootRef, anchorRef } = props;

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !popupRef.current?.contains(target)) onClose(false);
    };
    // The calendar stays where it was put: a scroll of the page (or the panel) behind it closes it.
    const scrolled = (event: Event) => {
      if (!popupRef.current?.contains(event.target as Node)) onClose(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", scrolled, true);
    window.addEventListener("resize", scrolled);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", scrolled, true);
      window.removeEventListener("resize", scrolled);
    };
  }, [onClose, rootRef]);

  // Laid over everything (so no scrolling box or rounded frame cuts it off), below the field or above it when the
  // window has no room underneath; on phones a sheet from the bottom instead.
  useLayoutEffect(() => {
    const anchor = anchorRef.current?.getBoundingClientRect();
    const popup = popupRef.current?.getBoundingClientRect();
    if (!anchor || !popup || window.innerWidth < 768) return setPlace({});
    const rtl = getComputedStyle(anchorRef.current as Element).direction === "rtl";
    const below = window.innerHeight - anchor.bottom >= popup.height + 8;
    const top = below ? anchor.bottom + 4 : Math.max(8, anchor.top - popup.height - 4);
    const start = rtl
      ? Math.max(8, Math.min(window.innerWidth - anchor.right, window.innerWidth - popup.width - 8))
      : Math.max(8, Math.min(anchor.left, window.innerWidth - popup.width - 8));
    setPlace(rtl ? { top, right: start } : { top, left: start });
  }, [anchorRef]);

  // The day moved to with the keys takes the focus (not when the calendar opens: the typed field has it then).
  useEffect(() => {
    if (!moved.current) return;
    gridRef.current?.querySelector<HTMLElement>(`[data-day="${iso(focusDay)}"]`)?.focus();
  }, [focusDay]);

  const month = new Date(focusDay.getFullYear(), focusDay.getMonth(), 1);
  const first = addDays(month, -month.getDay());
  const days = Array.from({ length: 42 }, (_, index) => addDays(first, index));
  const weeks = days[35]?.getMonth() === month.getMonth() ? 6 : 5;
  const monthName = safeFormat(props.locale, { year: "numeric", month: "long" }, month);
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    safeFormat(props.locale, { weekday: "narrow" }, addDays(first, index)),
  );
  const nextMonday = addDays(today, (8 - today.getDay()) % 7 || 7);
  const move = (date: Date) => {
    moved.current = true;
    setFocusDay(date);
  };

  const onDayKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    if (event.key in step) {
      event.preventDefault();
      const days = step[event.key] ?? 0;
      move(addDays(focusDay, rtl && Math.abs(days) === 1 ? -days : days));
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      move(
        new Date(focusDay.getFullYear(), focusDay.getMonth() + (event.key === "PageUp" ? -1 : 1), focusDay.getDate()),
      );
    }
  };

  return createPortal(
    <>
      <div aria-hidden className="fixed inset-0 z-[60] bg-ink/40 md:hidden" onClick={() => props.onClose(false)} />
      <dialog
        ref={popupRef}
        open={true}
        style={place}
        id={props.id}
        aria-label={props.label}
        className="fixed z-[60] m-0 grid w-64 text-fg animate-reveal gap-2 rounded-lg border border-line bg-surface p-3 shadow-panel motion-reduce:animate-none max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:w-auto max-md:animate-sheet-up max-md:rounded-b-none max-md:rounded-t-xl max-md:px-4 max-md:pb-[max(1rem,env(safe-area-inset-bottom))] md:inset-auto"
      >
        <input
          aria-label={props.labels.input}
          aria-invalid={invalid || undefined}
          placeholder={props.labels.input}
          // Opened on purpose by the button just pressed, so the focus follows.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={true}
          value={typed}
          className={cn(
            "h-8 w-full min-w-0 rounded-md border border-control bg-surface px-2.5 text-base outline-none placeholder:text-fg-subtle focus:border-focus focus:outline-2 focus:-outline-offset-1 focus:outline-focus max-md:h-11 max-md:text-lg",
            invalid && "border-danger",
          )}
          onChange={(event) => {
            setTyped(event.currentTarget.value);
            setInvalid(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            const parsed = parseTypedDate(typed);
            if (parsed) props.onPick(parsed);
            else setInvalid(true);
          }}
        />
        <div className="flex flex-wrap gap-1">
          {[
            [props.labels.today, today],
            [props.labels.tomorrow, addDays(today, 1)],
            [props.labels.nextMonday, nextMonday],
          ].map(([text, date]) => (
            <button
              key={String(text)}
              type="button"
              className="h-7 cursor-pointer rounded-md border border-line px-2 text-sm font-medium whitespace-nowrap text-fg-muted transition hover:bg-hover hover:text-fg max-md:h-10 max-md:px-3"
              onClick={() => props.onPick(iso(date as Date))}
            >
              {text as string}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-base font-semibold" aria-live="polite">
            {monthName}
          </span>
          <span className="flex">
            <MonthButton
              label={props.labels.previousMonth}
              icon={<ChevronLeft />}
              onClick={() => setFocusDay(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            />
            <MonthButton
              label={props.labels.nextMonth}
              icon={<ChevronRight />}
              onClick={() => setFocusDay(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            />
          </span>
        </div>
        <table ref={gridRef} aria-label={monthName} className="w-full border-collapse">
          <thead>
            <tr>
              {weekdays.map((day, index) => (
                // The weekdays' initials repeat (S, T): the column is the key.
                // oxlint-disable-next-line react/no-array-index-key
                <th key={index} scope="col" className="h-6 p-0 text-center text-xs font-normal text-fg-subtle">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: weeks }, (_, week) => (
              <tr key={week}>
                {days.slice(week * 7, week * 7 + 7).map((date) => {
                  const key = iso(date);
                  const inMonth = date.getMonth() === month.getMonth();
                  const isSelected = selected !== null && key === iso(selected);
                  const isToday = key === iso(today);
                  return (
                    <td key={key} className="p-px text-center">
                      <button
                        type="button"
                        data-day={key}
                        tabIndex={key === iso(focusDay) ? 0 : -1}
                        aria-label={safeFormat(props.locale, { dateStyle: "full" }, date)}
                        aria-pressed={isSelected}
                        aria-current={isToday ? "date" : undefined}
                        className={cn(
                          "mx-auto flex size-8 cursor-pointer items-center justify-center rounded-md text-sm tabular-nums transition hover:bg-hover focus-visible:ring-3 focus-visible:ring-focus/40 focus-visible:outline-none max-md:size-11 max-md:text-md",
                          inMonth ? "text-fg" : "text-fg-subtle/60",
                          isToday && "font-semibold text-accent ring-1 ring-accent ring-inset",
                          isSelected && "bg-ink font-semibold text-white ring-0 hover:bg-ink",
                        )}
                        onKeyDown={onDayKey}
                        onClick={() => props.onPick(key)}
                      >
                        {date.getDate()}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {props.value && (
          <button
            type="button"
            className="h-8 cursor-pointer justify-self-start rounded-md px-2 text-sm font-medium text-fg-muted transition hover:bg-hover hover:text-fg max-md:h-11"
            onClick={() => props.onPick(null)}
          >
            {props.labels.clear}
          </button>
        )}
      </dialog>
    </>,
    document.body,
  );
}

function MonthButton({ label, icon, onClick }: { label: string; icon: ReactNode; onClick(): void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-hover hover:text-fg max-md:size-tap [&_svg]:size-4 rtl:[&_svg]:-scale-x-100"
      onClick={onClick}
    >
      {icon}
    </button>
  );
}

function safeFormat(locale: string, options: Intl.DateTimeFormatOptions, date: Date) {
  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat("en", options).format(date);
  }
}
