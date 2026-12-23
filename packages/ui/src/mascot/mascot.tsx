import { useEffect, useRef } from "react";
import { cn } from "../lib/cn";

const sizeClass = {
  /** Beside an empty list. */
  sm: "w-14",
  /** At the top of a centered card. */
  md: "w-20",
  /** On its own, e.g. while the app loads. */
  lg: "w-28",
} as const;

/** The mascot's colours: a cream sheet, an ink outline and a lilac shadow. */
const ink = "#292923";
/** Where it looks from, in the drawing's units: between the eyes. */
const face = { x: 395, y: 530 };
/** How far the eyes go (drawing units) and the body leans (degrees), at most. */
const reach = { x: 16, y: 11, lean: 5 };

/**
 * Turns the eyes toward the pointer and leans the body a little to its side, while the pointer moves anywhere on
 * the page. Writes the transforms straight to the elements: no render per move. Nothing for anyone who asks for less
 * motion, or without a mouse.
 */
function useFollowPointer(enabled: boolean) {
  const svg = useRef<SVGSVGElement>(null);
  const body = useRef<SVGGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  useEffect(() => {
    if (!enabled || !svg.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const look = (x: number, y: number, lean: number) => {
      if (eyes.current) eyes.current.style.transform = `translate(${x}px, ${y}px)`;
      if (body.current) body.current.style.transform = `rotate(${lean}deg)`;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = svg.current?.getBoundingClientRect();
        if (!box?.width) return;
        const scale = box.width / 800;
        const dx = event.clientX - (box.left + face.x * scale);
        const dy = event.clientY - (box.top + face.y * scale);
        const distance = Math.hypot(dx, dy) || 1;
        // Close by, the eyes go only part of the way; from 240px on, all the way.
        const pull = Math.min(distance / 240, 1);
        const lean = Math.max(-1, Math.min(1, dx / (window.innerWidth / 2))) * reach.lean;
        look((dx / distance) * pull * reach.x, (dy / distance) * pull * reach.y, lean);
      });
    };
    const rest = () => look(0, 0, 0);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", rest);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", rest);
    };
  }, [enabled]);
  return { svg, body, eyes };
}

/**
 * ProjectFlare's mascot, a blank-faced ghost. Decorative unless given a `label`. With `motion` it floats over its
 * shadow and blinks now and then; with `follow` (on by default) its eyes follow the pointer. Neither for anyone who
 * asks for less motion.
 */
export function Mascot({
  size = "sm",
  motion = false,
  follow = true,
  label,
}: {
  size?: keyof typeof sizeClass;
  motion?: boolean;
  follow?: boolean;
  label?: string;
}) {
  const { svg, body, eyes } = useFollowPointer(follow);
  const move = (animation: string) => (motion ? cn(animation, "motion-reduce:animate-none") : undefined);
  // Eases into each new look, so a jump of the pointer is a turn of the head, not a jolt.
  const ease = "transition-transform duration-300 ease-out motion-reduce:transition-none";
  return (
    <svg
      ref={svg}
      viewBox="0 0 800 820"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("block h-auto shrink-0 overflow-visible", sizeClass[size])}
    >
      <ellipse
        cx="402"
        cy="752"
        rx="346"
        ry="36"
        fill="#c9c5dc"
        className={cn("origin-center [transform-box:fill-box]", move("animate-mascot-shadow"))}
      />
      <g className={move("animate-mascot-float")}>
        {/* Leans from where it stands. */}
        <g ref={body} className={cn("origin-[400px_740px]", ease)}>
          <path
            d="M445 100 C469 33 541 18 585 61 C620 95 612 136 575 151 C641 204 670 305 692 416 C705 480 713 541 709 585 C704 623 709 657 730 674 C748 688 762 682 772 677 C751 721 706 746 657 741 C635 738 626 726 602 732 C538 743 495 760 431 755 C341 751 285 727 232 727 C183 727 164 742 126 739 C80 735 47 712 54 669 C63 605 76 544 98 464 C138 306 192 181 309 128 C356 106 401 96 445 100 Z"
            fill="#fff8ec"
            stroke={ink}
            strokeWidth="15"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g fill="none" stroke={ink} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
            <path d="M102 464 C79 505 50 562 37 608" />
            <path d="M135 488 C127 526 127 572 125 615" />
            <path d="M695 460 C714 505 744 554 752 597" />
            <path d="M690 479 C696 515 704 551 705 589" />
          </g>
          <g fill={ink}>
            <circle cx="37" cy="608" r="10" />
            <circle cx="125" cy="615" r="11" />
            <circle cx="752" cy="597" r="11" />
            <circle cx="705" cy="589" r="9" />
          </g>
          {/* The face turns as one: the eyes, and the mouth a little with them. */}
          <g ref={eyes} className={ease}>
            <g fill={ink} className={cn("origin-center [transform-box:fill-box]", move("animate-mascot-blink"))}>
              <ellipse cx="369" cy="526" rx="12.5" ry="19" />
              <ellipse cx="421" cy="526" rx="12.5" ry="19" />
            </g>
            <path d="M385 565 L408 565" fill="none" stroke={ink} strokeWidth="7.5" strokeLinecap="round" />
          </g>
        </g>
      </g>
    </svg>
  );
}
