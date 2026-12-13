"use client";

import { useState, useTransition } from "react";

type Result = { ok: true } | { ok: false; message: string };
type Direction = "up" | "down";

/**
 * "Up / down" for a row in display order (design §5): keyboard-operable, announced, one thumb.
 * aria-disabled rather than disabled at the edges, so focus stays on the button after the row moves there.
 */
export function MoveButtons({
  id,
  title,
  first,
  last,
  move,
}: {
  id: string;
  title: string;
  first: boolean;
  last: boolean;
  move: (id: string, direction: Direction) => Promise<Result>;
}) {
  const [said, setSaid] = useState("");
  const [pending, startTransition] = useTransition();

  function press(direction: Direction, edge: boolean) {
    if (edge || pending) return;
    startTransition(async () => {
      const result = await move(id, direction);
      setSaid(result.ok ? `${title} הוזז ${direction === "up" ? "למעלה" : "למטה"}` : result.message);
    });
  }

  return (
    <div className="flex shrink-0 gap-1.5">
      {(["up", "down"] as const).map((direction) => {
        const edge = direction === "up" ? first : last;
        return (
          <button
            key={direction}
            type="button"
            aria-label={`להזיז את ${title} ${direction === "up" ? "למעלה" : "למטה"}`}
            aria-disabled={edge || pending || undefined}
            onClick={() => press(direction, edge)}
            className="inline-flex size-11 items-center justify-center rounded-[3px] border-2 border-foreground transition-colors hover:bg-surface aria-disabled:cursor-not-allowed aria-disabled:border-line aria-disabled:text-line aria-disabled:hover:bg-transparent"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5">
              <path
                d={direction === "up" ? "M5 12l5-5 5 5" : "M5 8l5 5 5-5"}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        );
      })}
      <span role="status" className="sr-only">
        {said}
      </span>
    </div>
  );
}
