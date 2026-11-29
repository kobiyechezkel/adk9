import type { ReactNode } from "react";

/** The notice's title and its one line of explanation. */
export function AuthHeading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header>
      <h1 className="font-display text-[clamp(3rem,2.5rem+2vw,3.75rem)] leading-[0.92] text-balance">{title}</h1>
      <p className="mt-3 text-lg leading-relaxed text-muted">{children}</p>
    </header>
  );
}

/** The foot of the sheet: the other way in, below a hairline. */
export function AuthFoot({ children }: { children: ReactNode }) {
  return <div className="mt-8 flex flex-wrap items-center gap-x-2 border-t border-line pt-4 text-[1.0625rem]">{children}</div>;
}
