import { type CSSProperties, type RefObject, useLayoutEffect, useState } from "react";

/**
 * Lets an element reach down to the bottom of the screen, e.g. a board or a gantt chart, so its own scrollbars
 * (the sideways one above all) stay at the bottom of the screen, always at hand, and the page itself does not
 * scroll. It measures, as CSS variables, where the element starts on the page (--fill-top: what is above it, a
 * toolbar, may wrap) and how much follows it in its parent (--fill-after: e.g. a legend), which stays in view under
 * it. Use them with fillHeight / fillMaxHeight.
 */
export function useFillToBottom(ref: RefObject<HTMLElement | null>): CSSProperties {
  const [space, setSpace] = useState<{ top: number; after: number } | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const top = Math.round(element.getBoundingClientRect().top + window.scrollY);
      let after = 0;
      const gap = Number.parseFloat(element.parentElement ? getComputedStyle(element.parentElement).rowGap : "") || 0;
      for (let next = element.nextElementSibling; next; next = next.nextElementSibling) {
        const style = getComputedStyle(next);
        // What is laid over the element (an edge fade) or not shown takes no room under it.
        if (style.position === "absolute" || style.position === "fixed" || style.display === "none") continue;
        after += next.getBoundingClientRect().height + gap;
      }
      after = Math.round(after);
      setSpace((current) => (current?.top === top && current.after === after ? current : { top, after }));
    };
    measure();
    window.addEventListener("resize", measure);
    // What is above or below may change its height (a toolbar wrapping, a legend): the page's size changes with it.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(document.body);
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [ref]);
  return space === null
    ? {}
    : ({ "--fill-top": `${space.top}px`, "--fill-after": `${space.after}px` } as CSSProperties);
}

/** From tablets up: as tall as the rest of the screen (see useFillToBottom), less the page's bottom padding. */
export const fillHeight = "md:h-[calc(100dvh-var(--fill-top,13rem)-var(--fill-after,0px)-1.5rem)] md:min-h-80";

/** From tablets up: at most the rest of the screen; shorter content keeps its own height. */
export const fillMaxHeight = "md:max-h-[calc(100dvh-var(--fill-top,13rem)-var(--fill-after,0px)-1.5rem)]";

/** For `useFillToBottom`: at least as tall as the room to the bottom of the screen (tablets and wider). */
export const fillMinHeight = "md:min-h-[calc(100dvh-var(--fill-top,13rem)-var(--fill-after,0px)-1.5rem)]";
