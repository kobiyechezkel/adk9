import Link from "next/link";
import type { ContentStatus } from "@/lib/content";
import { STATUS_LABEL } from "@/lib/content";
import { MoveButtons } from "./move-buttons";
import { StatusDot } from "./status-strip";

export type ContentItem = { id: string; href: string; title: string; status: ContentStatus; meta: string[] };
type Move = (id: string, direction: "up" | "down") => Promise<{ ok: true } | { ok: false; message: string }>;

/**
 * A ruled index of courses or lessons in display order (DESIGN.md › Area Page list rules), each row opening
 * its editor, with up/down at the row's end when the list has a manual order (articles don't). Archived rows follow in a collapsed section, without reordering.
 */
export function ContentList({ items, move, empty, label }: { items: ContentItem[]; move?: Move; empty: string; label: string }) {
  const active = items.filter((i) => i.status !== "archived");
  const archived = items.filter((i) => i.status === "archived");
  return (
    <>
      {active.length ? (
        <ul aria-label={label} className="border-b-2 border-foreground">
          {active.map((item, i) => (
            <Row key={item.id} item={item} index={i} total={active.length} move={move} />
          ))}
        </ul>
      ) : (
        <p className="border-y-2 border-foreground py-5 text-lg leading-relaxed text-muted">{empty}</p>
      )}
      {archived.length > 0 && (
        <details className="group mt-6">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-bold [&::-webkit-details-marker]:hidden">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 transition-transform group-open:-rotate-90">
              <path d="M12 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            בארכיון ({archived.length})
          </summary>
          <ul className="mt-2 border-b border-line">
            {archived.map((item) => (
              <Row key={item.id} item={item} index={-1} total={0} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function Row({ item, index, total, move }: { item: ContentItem; index: number; total: number; move?: Move }) {
  return (
    <li className={`flex items-center gap-3 ${index === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}>
      <Link href={item.href} className="group flex min-w-0 flex-1 items-center gap-3 py-4">
        <span className="min-w-0 flex-1">
          <span className="block text-xl leading-snug font-bold break-words group-hover:text-brand">{item.title}</span>
          {/* One text run, so a narrow row wraps between words, never before a separator. */}
          <span className="mt-1 block text-muted tabular-nums">
            <StatusDot status={item.status} /> {[STATUS_LABEL[item.status], ...item.meta].join("\u00a0· ")}
          </span>
        </span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 shrink-0 text-brand transition-transform group-hover:-translate-x-0.5">
          <path d="M12 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </Link>
      {move && <MoveButtons id={item.id} title={item.title} first={index === 0} last={index === total - 1} move={move} />}
    </li>
  );
}
