/**
 * Stand-in for an approved photo (docs/decisions.md #2), drawn as an empty photo
 * slot pasted on the sheet. Replace with next/image once assets arrive; keep a
 * Hebrew alt text equivalent to `label`.
 */
export function ImagePlaceholder({
  label,
  ratio = "aspect-[4/3]",
  className = "",
}: {
  label: string;
  ratio?: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`${ratio} flex w-full flex-col items-center justify-center gap-2 bg-surface px-4 text-center text-sm font-semibold text-muted outline outline-1 -outline-offset-8 outline-line ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-7"
      >
        <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
        <circle cx="12" cy="13" r="3.25" />
      </svg>
      <span aria-hidden="true" className="max-w-56 text-balance">
        {label}
      </span>
    </div>
  );
}
