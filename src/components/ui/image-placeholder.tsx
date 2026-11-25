/**
 * Stand-in for an approved image (docs/decisions.md #2). Replace with next/image
 * once assets arrive; keep a Hebrew alt text equivalent to `label`.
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
      className={`${ratio} flex w-full items-center justify-center rounded-card border border-dashed border-line bg-surface text-sm text-muted ${className}`}
    >
      <span aria-hidden="true">{label}</span>
    </div>
  );
}
