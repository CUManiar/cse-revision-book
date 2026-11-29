import type { ReactNode } from "react";

/**
 * Uniform responsive ruled notebook sheet used by the Index and every Chapter.
 * Adapts naturally to mobile, iPad, and desktop without shrinking text via CSS scale,
 * and prints cleanly onto A4 sheets.
 */
export default function SheetFrame({
  badge,
  title,
  pageNo,
  totalPages,
  headerRight,
  children,
}: {
  badge?: string;
  title: string;
  pageNo: number;
  totalPages: number;
  headerRight?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="paper sheet">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--ink-muted)] sm:text-base">
        <span className="font-marker text-lg font-bold tracking-wide text-[var(--red)] sm:text-xl">
          {badge ?? "Prelims Revision Notebook"}
        </span>
        <div className="flex items-center gap-3">
          {headerRight}
          <span className="font-marker text-lg text-[var(--ink-muted)]">
            Sheet {pageNo} of {totalPages}
          </span>
        </div>
      </div>

      <h1 className="font-hand mb-4 border-b-2 border-red-400/80 pb-1.5 text-2xl font-bold leading-snug text-[var(--ink)] sm:text-3xl lg:text-[2.15rem]">
        {title}
      </h1>

      <div className="sheet-body">{children}</div>

      <footer className="sheet-foot font-marker">
        <span>
          Sheet {pageNo} of {totalPages}
        </span>
      </footer>
    </article>
  );
}
