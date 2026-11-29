import { useEffect, useRef, useState } from "react";
import { BOOK_TITLE } from "../app/config";
import { findChapter, pageLabel, sequence, subjects } from "../lib/library";
import { navigate, useRoutePath } from "../lib/router";
import ChapterSheet, { type RecallStats } from "./ChapterSheet";
import Cover from "./Cover";
import EdgeNav from "./EdgeNav";
import IndexSheet from "./IndexSheet";

type PageTheme = "ivory" | "sepia" | "night";
const THEME_KEY = "prelims_notebook_theme";

function loadTheme(): PageTheme {
  try {
    const val = window.localStorage.getItem(THEME_KEY);
    if (val === "ivory" || val === "sepia" || val === "night") return val;
  } catch {
    // ignore
  }
  return "ivory";
}

/**
 * Main application shell:
 * - Sticky responsive top bar (Brand, Subject/Chapter quick-jump, Reveal/Recall toggle, Print)
 * - Contextual Recall bar with live counter, Reveal all & Reset blanks
 * - Responsive sheet container (Cover, Index, or single-sheet Chapter)
 * - Independent left/right edge-hover navigation + bottom page navigation
 */
export default function Notebook() {
  const rawPath = useRoutePath();
  const [mode, setMode] = useState<"reveal" | "recall">("reveal");
  const [theme, setTheme] = useState<PageTheme>(() => loadTheme());
  const [bulkAction, setBulkAction] = useState({ seq: 0, revealAll: false });
  const [stats, setStats] = useState<RecallStats>({ revealed: 0, total: 0 });

  // Unknown paths fall back cleanly to the Cover page
  const found = findChapter(rawPath);
  const path = found || rawPath === "index" ? rawPath : "";
  const position = sequence.indexOf(path);
  const last = sequence.length - 1;

  // Compute directional page-turn animation
  const prevPosRef = useRef(position);
  const turnDir =
    position === prevPosRef.current
      ? "fade"
      : position > prevPosRef.current
        ? "next"
        : "prev";
  useEffect(() => {
    prevPosRef.current = position;
  }, [position]);

  const updateTheme = (next: PageTheme) => {
    setTheme(next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
  };

  const prevPath = position > 0 ? sequence[position - 1] : null;
  const nextPath = position < last ? sequence[position + 1] : null;

  const go = (target: number) => {
    const clamped = Math.max(0, Math.min(last, target));
    navigate(sequence[clamped]);
  };

  // Keyboard shortcuts: Left/Right arrows turn sheets, 'r' toggles Recall/Reveal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") go(position + 1);
      else if (e.key === "ArrowLeft") go(position - 1);
      else if (e.key === "r" || e.key === "R") {
        setMode((m) => (m === "reveal" ? "recall" : "reveal"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [position]);

  // Scroll to top when turning sheets
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [path]);

  return (
    <div
      data-theme={theme}
      className="desk min-h-dvh px-2.5 py-3 font-hand sm:px-5 sm:py-4"
    >
      {/* Independent left & right edge-hover navigation */}
      <EdgeNav prevPath={prevPath} nextPath={nextPath} onNavigate={(p) => navigate(p)} />

      {/* Top Sticky Control Bar */}
      <header className="no-print sticky top-2 z-30 mx-auto mb-3 max-w-[1380px] rounded-2xl border border-stone-400/90 bg-[#fffef8]/95 px-2.5 py-2 shadow-md backdrop-blur-xs sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Cover + Index */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => navigate("")}
              className={`truncate rounded-lg px-2 py-1 font-marker text-lg font-bold transition sm:px-2.5 sm:text-2xl ${
                path === ""
                  ? "bg-orange-200 text-slate-900"
                  : "text-slate-800 hover:bg-orange-100 hover:text-blue-900"
              }`}
            >
              {BOOK_TITLE}
            </button>

            <span className="hidden text-stone-300 sm:inline" aria-hidden="true">
              /
            </span>

            <button
              type="button"
              onClick={() => navigate("index", "all")}
              className={`shrink-0 rounded-lg px-2.5 py-1 font-hand text-sm font-bold transition sm:text-base ${
                path === "index"
                  ? "bg-blue-700 text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-orange-100 hover:text-blue-900"
              }`}
            >
              Index
            </button>
          </div>

          {/* Chapter quick-jump: full-width second row on phones, inline on md+ */}
          <div className="order-last w-full min-w-0 md:order-none md:w-auto md:flex-1 md:max-w-[19rem]">
            <label className="sr-only" htmlFor="chapter-jump">
              Jump to page
            </label>
            <select
              id="chapter-jump"
              value={path}
              onChange={(e) => navigate(e.target.value)}
              className="w-full truncate rounded-lg border border-sky-400/80 bg-white px-2.5 py-1.5 font-hand text-sm font-bold text-slate-800 transition hover:border-blue-600 focus:border-blue-700 focus:outline-none sm:py-1 sm:text-base"
            >
              <option value="">Cover Page</option>
              <option value="index">Subject Index</option>
              {subjects.map((subject) => (
                <optgroup key={subject.id} label={`Subject: ${subject.title}`}>
                  {subject.chapters.map((ch) => (
                    <option key={ch.path} value={ch.path}>
                      {ch.partTitle ? `${ch.partTitle} · ` : ""}
                      {ch.number !== null ? `${ch.number}. ` : ""}
                      {ch.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Right: Theme Switcher + Reveal/Recall Toggle (on chapter pages) + Print Button */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div
              role="group"
              aria-label="Page theme"
              className="inline-flex items-center overflow-hidden rounded-full border border-stone-400/80 bg-white/90 text-[11px] font-bold sm:text-xs"
            >
              {(["ivory", "sepia", "night"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => updateTheme(t)}
                  aria-pressed={theme === t}
                  title={`Switch to ${t} theme`}
                  className={`px-1.5 py-1 capitalize transition sm:px-2.5 ${
                    theme === t
                      ? "bg-slate-800 text-white"
                      : "text-stone-700 hover:bg-orange-100"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {found && (
              <div
                role="group"
                aria-label="Study mode"
                className="inline-flex overflow-hidden rounded-full border-2 border-slate-800 bg-white text-xs font-bold sm:text-base"
              >
                <button
                  type="button"
                  onClick={() => setMode("reveal")}
                  aria-pressed={mode === "reveal"}
                  className={`px-2.5 py-1 transition sm:px-4 ${
                    mode === "reveal"
                      ? "bg-blue-700 text-white"
                      : "text-stone-700 hover:bg-blue-50 hover:text-blue-900"
                  }`}
                >
                  Reveal
                </button>
                <button
                  type="button"
                  onClick={() => setMode("recall")}
                  aria-pressed={mode === "recall"}
                  className={`px-2.5 py-1 transition sm:px-4 ${
                    mode === "recall"
                      ? "bg-red-600 text-white"
                      : "text-stone-700 hover:bg-red-50 hover:text-red-800"
                  }`}
                >
                  Recall
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              title="Print current sheet (A4)"
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-white px-2.5 py-1 font-hand text-xs font-bold text-stone-800 transition hover:bg-slate-900 hover:text-white sm:px-3.5 sm:text-base"
            >
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Recall progress & controls bar (shown on chapters when Recall is active) */}
        {found && mode === "recall" && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-1.5 text-xs sm:pt-2 sm:text-base">
            <div className="flex items-center gap-2 text-stone-700">
              <span className="rounded-full bg-orange-200 px-2.5 py-0.5 font-bold text-orange-950">
                Recalled: {stats.revealed} / {stats.total}
              </span>
              <span className="hidden text-stone-600 md:inline">
                Cues stay clear. <b>Tap a hazy blank</b> to reveal it, or tap the line to reveal all.
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setBulkAction((s) => ({ seq: s.seq + 1, revealAll: true }))}
                disabled={stats.revealed >= stats.total}
                className="rounded-lg border border-orange-500 bg-orange-100 px-2.5 py-0.5 font-bold text-orange-950 transition hover:bg-orange-200 disabled:opacity-40"
              >
                Show all
              </button>
              <button
                type="button"
                onClick={() => setBulkAction((s) => ({ seq: s.seq + 1, revealAll: false }))}
                disabled={stats.revealed === 0}
                className="rounded-lg border border-stone-400 bg-white px-2.5 py-0.5 font-bold text-stone-700 transition hover:bg-amber-100 disabled:opacity-40"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Sheet Container with directional page-turn animation */}
      <main className="sheet-stage mx-auto max-w-[1380px]">
        <div key={path} className={`sheet-turn-${turnDir}`}>
          {found ? (
            <ChapterSheet
              key={found.chapter.path}
              chapter={found.chapter}
              recall={mode === "recall"}
              bulkAction={bulkAction}
              onStatsChange={setStats}
            />
          ) : path === "index" ? (
            <IndexSheet />
          ) : (
            <Cover />
          )}
        </div>
      </main>

      {/* Bottom Sheet Navigation */}
      <nav
        aria-label="Sheet navigation"
        className="no-print mx-auto mt-3 grid max-w-[1380px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-xl border border-stone-400/80 bg-[#fffef8]/95 px-2.5 py-2 font-hand text-xs text-stone-700 shadow-sm sm:px-4 sm:text-base"
      >
        <button
          type="button"
          onClick={() => go(position - 1)}
          disabled={prevPath === null}
          aria-label="Previous page"
          className="inline-flex min-w-0 items-center justify-self-start gap-1.5 rounded-lg border border-slate-500 bg-white px-2.5 py-1.5 font-bold text-slate-800 transition hover:border-blue-700 hover:bg-orange-100 hover:text-blue-900 disabled:opacity-35 sm:px-3 sm:py-1"
        >
          <span className="shrink-0" aria-hidden="true">←</span>
          <span className="truncate">{prevPath !== null ? pageLabel(prevPath).short : "Start"}</span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5 font-marker text-base text-slate-800 sm:gap-2 sm:text-xl">
          {position > 1 && (
            <button
              type="button"
              onClick={() => navigate("index", found?.subject.id ?? "all")}
              className="hidden underline decoration-stone-400 underline-offset-4 transition hover:text-blue-800 sm:inline"
            >
              Index
            </button>
          )}
          {position > 1 && <span className="hidden sm:inline" aria-hidden="true">·</span>}
          <span className="whitespace-nowrap">
            {position + 1} / {sequence.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => go(position + 1)}
          disabled={nextPath === null}
          aria-label="Next page"
          className="inline-flex min-w-0 items-center justify-self-end gap-1.5 rounded-lg border border-slate-500 bg-white px-2.5 py-1.5 font-bold text-slate-800 transition hover:border-blue-700 hover:bg-orange-100 hover:text-blue-900 disabled:opacity-35 sm:px-3 sm:py-1"
        >
          <span className="truncate">{nextPath !== null ? pageLabel(nextPath).short : "End"}</span>
          <span className="shrink-0" aria-hidden="true">→</span>
        </button>
      </nav>
    </div>
  );
}
