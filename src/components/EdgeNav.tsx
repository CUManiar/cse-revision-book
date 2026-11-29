import { pageLabel } from "../lib/library";

/**
 * Edge-hover side navigation:
 * - Hovering near the LEFT viewport edge opens ONLY the left navigation tab.
 * - Hovering near the RIGHT viewport edge opens ONLY the right navigation tab.
 * Active on pointer devices (`lg:flex`) and hidden during print.
 */
export default function EdgeNav({
  prevPath,
  nextPath,
  onNavigate,
}: {
  prevPath: string | null;
  nextPath: string | null;
  onNavigate: (path: string) => void;
}) {
  const prev = prevPath !== null ? pageLabel(prevPath) : null;
  const next = nextPath !== null ? pageLabel(nextPath) : null;

  return (
    <>
      {/* Left edge hover zone — opens ONLY the left drawer */}
      {prev && prevPath !== null && (
        <div className="edge-zone edge-zone-left no-print">
          <span className="edge-hint edge-hint-left" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onNavigate(prevPath)}
            aria-label={`Previous page: ${prev.detail}`}
            className="edge-drawer edge-drawer-left"
          >
            <span className="font-marker text-base font-bold uppercase tracking-wider text-red-300">
              ← Previous
            </span>
            <span className="mt-0.5 block font-hand text-base font-bold leading-snug text-white">
              {prev.short}
            </span>
            <span className="block max-w-[11rem] truncate font-hand text-sm text-stone-300">
              {prev.detail}
            </span>
          </button>
        </div>
      )}

      {/* Right edge hover zone — opens ONLY the right drawer */}
      {next && nextPath !== null && (
        <div className="edge-zone edge-zone-right no-print">
          <span className="edge-hint edge-hint-right" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onNavigate(nextPath)}
            aria-label={`Next page: ${next.detail}`}
            className="edge-drawer edge-drawer-right"
          >
            <span className="font-marker text-base font-bold uppercase tracking-wider text-orange-300">
              Next →
            </span>
            <span className="mt-0.5 block font-hand text-base font-bold leading-snug text-white">
              {next.short}
            </span>
            <span className="block max-w-[11rem] truncate font-hand text-sm text-stone-300">
              {next.detail}
            </span>
          </button>
        </div>
      )}
    </>
  );
}
