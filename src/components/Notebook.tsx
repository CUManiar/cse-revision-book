import { useEffect, useRef, useState } from "react";
import { BOOK_TITLE, PRACTICE_SESSIONS } from "../app/config";
import {
  allChapters,
  findChapter,
  pageLabel,
  sequence,
  subjects,
} from "../lib/library";
import { navigate, useRoutePath } from "../lib/router";
import ArticleGame from "./ArticleGame";
import ChapterSheet, { type RecallStats } from "./ChapterSheet";
import Cover from "./Cover";
import EdgeNav from "./EdgeNav";
import IndexSheet from "./IndexSheet";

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
  const [bulkAction, setBulkAction] = useState({ seq: 0, revealAll: false });
  const [stats, setStats] = useState<RecallStats>({ revealed: 0, total: 0 });
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpQuery, setJumpQuery] = useState("");
  const jumpRef = useRef<HTMLDivElement>(null);
  const jumpInputRef = useRef<HTMLInputElement>(null);
  const practiceIframeRef = useRef<HTMLIFrameElement>(null);

  const syncPracticeMode = (isRecall: boolean) => {
    const doc = practiceIframeRef.current?.contentDocument;
    if (!doc || !doc.body) return;
    doc.body.classList.toggle("recall", isRecall);
    if (!isRecall) {
      doc.querySelectorAll(".k.peeled").forEach((n) => {
        n.classList.remove("peeled");
      });
    }
  };

  // Close chapter-jump dropdown on outside click or Escape; focus search on open
  useEffect(() => {
    if (!jumpOpen) {
      setJumpQuery("");
      return;
    }
    const raf = requestAnimationFrame(() => jumpInputRef.current?.focus());
    const onPointerDown = (e: MouseEvent) => {
      if (jumpRef.current && !jumpRef.current.contains(e.target as Node)) {
        setJumpOpen(false);
      }
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setJumpOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onEscape);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onEscape);
    };
  }, [jumpOpen]);

  // Unknown paths fall back cleanly to the Cover page
  const found = findChapter(rawPath);
  const practice = PRACTICE_SESSIONS.find((p) => p.path === rawPath) ?? null;
  const isArticleGame = rawPath === "polity/article-game";
  const path =
    found || practice || isArticleGame || rawPath === "index" ? rawPath : "";

  useEffect(() => {
    if (practice) {
      syncPracticeMode(mode === "recall");
    }
  }, [practice, mode]);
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

  const prevPath = position > 0 ? sequence[position - 1] : null;
  const nextPath = position < last ? sequence[position + 1] : null;

  const go = (target: number) => {
    const clamped = Math.max(0, Math.min(last, target));
    navigate(sequence[clamped]);
  };

  // Keyboard shortcuts: Left/Right arrows turn sheets, 'r' toggles Recall/Reveal, '/' or Cmd/Ctrl+K opens quick search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setJumpOpen(true);
        return;
      }
      const t = e.target as HTMLElement;
      if (
        t.tagName === "INPUT" ||
        t.tagName === "TEXTAREA" ||
        t.tagName === "SELECT" ||
        t.isContentEditable
      )
        return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        setJumpOpen(true);
      } else if (e.key === "ArrowRight") go(position + 1);
      else if (e.key === "ArrowLeft") go(position - 1);
      else if (e.key === "r" || e.key === "R") {
        setMode((m) => (m === "reveal" ? "recall" : "reveal"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [position]);

  // Scroll to top ONLY when the route path changes (never on recall stats updates)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [path]);

  // Update browser tab title when active page changes
  useEffect(() => {
    if (found) {
      document.title = `${found.chapter.title} · CSE Revision Book`;
    } else if (practice) {
      document.title = `${practice.title} · CSE Revision Book`;
    } else if (isArticleGame) {
      document.title = "Constitution Article Game · CSE Revision Book";
    } else if (path === "index") {
      document.title = "Index · CSE Revision Book";
    } else {
      document.title = "CSE Revision Book · UPSC Handwritten Notebook";
    }
  }, [found, practice, isArticleGame, path]);

  // Mobile horizontal swipe navigation (left = next page, right = previous page)
  const swipeRef = useRef<{
    x: number;
    y: number;
    time: number;
    ignore: boolean;
  } | null>(null);

  const onTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1 || practice) {
      swipeRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    const ignore = Boolean(
      target?.closest(
        ".table-scroll, .site-map, iframe, input, textarea, select",
      ),
    );
    const t = e.touches[0];
    swipeRef.current = { x: t.clientX, y: t.clientY, time: Date.now(), ignore };
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start || start.ignore || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const dt = Date.now() - start.time;
    if (dt > 550 || Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.5) {
      return;
    }
    if (dx < 0 && nextPath !== null) {
      go(position + 1);
    } else if (dx > 0 && prevPath !== null) {
      go(position - 1);
    }
  };

  const normalizedJump = jumpQuery.trim().toLowerCase();
  const filteredJumpSubjects = subjects
    .map((subject) => ({
      ...subject,
      chapters: subject.chapters.filter(
        (ch) =>
          !normalizedJump ||
          ch.title.toLowerCase().includes(normalizedJump) ||
          subject.title.toLowerCase().includes(normalizedJump) ||
          (ch.partTitle?.toLowerCase().includes(normalizedJump) ?? false) ||
          (ch.number !== null && String(ch.number).includes(normalizedJump)),
      ),
    }))
    .filter((s) => s.chapters.length > 0);
  const filteredJumpPractice = PRACTICE_SESSIONS.filter(
    (p) =>
      !normalizedJump ||
      p.title.toLowerCase().includes(normalizedJump) ||
      "practice sessions".includes(normalizedJump),
  );
  const showArticleGameInJump =
    !normalizedJump ||
    "constitution article game polity".includes(normalizedJump);
  const firstFilteredPath =
    filteredJumpSubjects[0]?.chapters[0]?.path ??
    (showArticleGameInJump && normalizedJump.includes("game")
      ? "polity/article-game"
      : (filteredJumpPractice[0]?.path ?? null));

  const openRandomChapter = () => {
    if (allChapters.length === 0) return;
    const pick = allChapters[Math.floor(Math.random() * allChapters.length)];
    navigate(pick.path);
  };

  const progressPct =
    position >= 0 && last > 0 ? Math.round((position / last) * 100) : 0;

  return (
    <div className="desk min-h-dvh px-2.5 py-3 font-hand text-stone-800 sm:px-5 sm:py-4">
      {/* Independent left & right edge-hover navigation */}
      <EdgeNav
        prevPath={prevPath}
        nextPath={nextPath}
        onNavigate={(p) => navigate(p)}
      />

      {/* Top Sticky Control Bar */}
      <header className="no-print sticky top-2 z-30 mx-auto mb-3 max-w-[1380px] overflow-visible rounded-2xl border border-stone-400/90 bg-[#fffef8]/95 px-2.5 py-2 shadow-md backdrop-blur-xs sm:px-4">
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

            <span
              className="hidden text-stone-300 sm:inline"
              aria-hidden="true"
            >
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

          {/* Center: Prev + Searchable Chapter Quick-Jump + Next */}
          <div
            ref={jumpRef}
            className="relative order-last flex w-full min-w-0 items-center gap-1 md:order-none md:w-auto md:flex-1 md:max-w-[27rem]"
          >
            <button
              type="button"
              disabled={prevPath === null}
              onClick={() => prevPath !== null && navigate(prevPath)}
              title="Previous sheet (←)"
              aria-label="Previous sheet"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white font-sans text-base font-bold text-slate-700 transition hover:border-blue-600 hover:text-blue-800 disabled:cursor-not-allowed disabled:opacity-35"
            >
              ‹
            </button>

            <button
              id="chapter-jump"
              type="button"
              aria-haspopup="listbox"
              aria-expanded={jumpOpen}
              onClick={() => setJumpOpen((o) => !o)}
              className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-sky-400/80 bg-white px-2.5 py-1 text-left font-hand text-sm font-bold text-slate-800 transition hover:border-blue-600 focus:border-blue-700 focus:outline-none sm:text-base"
            >
              <span className="truncate">
                {found
                  ? `${found.chapter.partTitle ? `${found.chapter.partTitle} · ` : ""}${found.chapter.number !== null ? `${found.chapter.number}. ` : ""}${found.chapter.title}`
                  : practice
                    ? practice.title
                    : isArticleGame
                      ? "Constitution Article Game"
                      : path === "index"
                        ? "Subject Index"
                        : "Cover Page"}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {position >= 0 && (
                  <span className="hidden rounded bg-stone-100 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-stone-500 sm:inline">
                    {position + 1}/{sequence.length}
                  </span>
                )}
                <kbd className="hidden rounded border border-stone-200 bg-stone-50 px-1 font-mono text-[10px] text-stone-400 lg:inline">
                  /
                </kbd>
                <svg
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className={`h-4 w-4 text-slate-600 transition-transform ${jumpOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                    clipRule="evenodd"
                  />
                </svg>
              </span>
            </button>

            <button
              type="button"
              disabled={nextPath === null}
              onClick={() => nextPath !== null && navigate(nextPath)}
              title="Next sheet (→)"
              aria-label="Next sheet"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white font-sans text-base font-bold text-slate-700 transition hover:border-blue-600 hover:text-blue-800 disabled:cursor-not-allowed disabled:opacity-35"
            >
              ›
            </button>

            {jumpOpen && (
              <div
                role="listbox"
                aria-label="Jump to page"
                className="absolute left-0 right-0 top-full z-50 mt-1.5 flex max-h-[70vh] flex-col overflow-hidden rounded-xl border border-stone-300 bg-[#fffdf7] shadow-xl"
              >
                <div className="border-b border-stone-200 bg-[#fffdf7] p-2">
                  <input
                    ref={jumpInputRef}
                    type="search"
                    value={jumpQuery}
                    onChange={(e) => setJumpQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && firstFilteredPath) {
                        e.preventDefault();
                        navigate(firstFilteredPath);
                        setJumpOpen(false);
                      }
                    }}
                    placeholder="Type to jump (e.g. Chola, GST, 356, Gandhi)..."
                    className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-sans text-xs text-slate-800 placeholder:text-stone-400 focus:border-blue-600 focus:outline-none sm:text-sm"
                  />
                </div>
                <div className="overflow-y-auto py-1">
                  {!normalizedJump && (
                    <>
                      <button
                        type="button"
                        role="option"
                        aria-selected={path === ""}
                        onClick={() => {
                          navigate("");
                          setJumpOpen(false);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left font-hand text-sm font-bold transition ${
                          path === ""
                            ? "bg-blue-700 text-white"
                            : "text-slate-800 hover:bg-orange-100/80"
                        }`}
                      >
                        <span>Cover Page</span>
                      </button>
                      <button
                        type="button"
                        role="option"
                        aria-selected={path === "index"}
                        onClick={() => {
                          navigate("index");
                          setJumpOpen(false);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left font-hand text-sm font-bold transition ${
                          path === "index"
                            ? "bg-blue-700 text-white"
                            : "text-slate-800 hover:bg-orange-100/80"
                        }`}
                      >
                        <span>Subject Index</span>
                      </button>
                    </>
                  )}

                  {filteredJumpPractice.length > 0 && (
                    <div className="mt-1">
                      <div className="sticky top-0 border-y border-stone-200 bg-amber-50 px-3 py-1 font-hand text-xs font-bold uppercase tracking-wider text-amber-900">
                        Practice Sessions
                      </div>
                      {filteredJumpPractice.map((item) => {
                        const active = path === item.path;
                        return (
                          <button
                            key={item.path}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              navigate(item.path);
                              setJumpOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left font-hand text-sm transition ${
                              active
                                ? "bg-blue-700 font-bold text-white"
                                : "text-slate-800 hover:bg-orange-100/80"
                            }`}
                          >
                            <span className="truncate">{item.title}</span>
                            {active && (
                              <span
                                className="shrink-0 text-xs"
                                aria-hidden="true"
                              >
                                ✓
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {filteredJumpSubjects.map((subject) => (
                    <div key={subject.id} className="mt-1">
                      <div className="sticky top-0 border-y border-stone-200 bg-amber-50 px-3 py-1 font-hand text-xs font-bold uppercase tracking-wider text-amber-900">
                        {subject.title}
                      </div>
                      {subject.id === "polity" && showArticleGameInJump && (
                        <button
                          type="button"
                          role="option"
                          aria-selected={isArticleGame}
                          onClick={() => {
                            navigate("polity/article-game");
                            setJumpOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left font-hand text-sm transition ${
                            isArticleGame
                              ? "bg-blue-700 font-bold text-white"
                              : "bg-amber-50/40 font-bold text-blue-900 hover:bg-orange-100/80"
                          }`}
                        >
                          <span className="truncate">
                            ★ Constitution Article Game
                          </span>
                          {isArticleGame && (
                            <span
                              className="shrink-0 text-xs"
                              aria-hidden="true"
                            >
                              ✓
                            </span>
                          )}
                        </button>
                      )}
                      {subject.chapters.map((ch) => {
                        const active = path === ch.path;
                        return (
                          <button
                            key={ch.path}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              navigate(ch.path);
                              setJumpOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left font-hand text-sm transition ${
                              active
                                ? "bg-blue-700 font-bold text-white"
                                : "text-slate-800 hover:bg-orange-100/80"
                            }`}
                          >
                            <span className="truncate">
                              {ch.partTitle ? `${ch.partTitle} · ` : ""}
                              {ch.number !== null ? `${ch.number}. ` : ""}
                              {ch.title}
                            </span>
                            {active && (
                              <span
                                className="shrink-0 text-xs"
                                aria-hidden="true"
                              >
                                ✓
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}

                  {filteredJumpSubjects.length === 0 &&
                    filteredJumpPractice.length === 0 && (
                      <p className="px-3 py-4 text-center font-sans text-xs text-stone-500">
                        No matching chapters found.
                      </p>
                    )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Random + Reveal/Recall Toggle + Print */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={openRandomChapter}
              title="Jump to a random chapter for active recall"
              className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-2.5 py-1 font-hand text-xs font-bold text-stone-700 transition hover:border-amber-600 hover:bg-amber-50 hover:text-amber-900 sm:px-3 sm:text-sm"
            >
              <span>Random</span>
            </button>

            {(found || practice) && (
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

        {/* Subtle reading progress bar */}
        {position >= 0 && (
          <div
            className="mt-1.5 h-[2.5px] w-full overflow-hidden rounded-full bg-stone-200/80"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {/* Recall progress & controls bar (shown on chapters when Recall is active) */}
        {found && mode === "recall" && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-1.5 text-xs sm:pt-2 sm:text-base">
            <div className="flex items-center gap-2 text-stone-700">
              <span className="rounded-full bg-orange-200 px-2.5 py-0.5 font-bold text-orange-950">
                Recalled: {stats.revealed} / {stats.total}
              </span>
              <span className="hidden text-stone-600 md:inline">
                Cues stay clear. <b>Tap a hazy blank</b> to reveal it, or tap
                the line to reveal all.
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() =>
                  setBulkAction((s) => ({ seq: s.seq + 1, revealAll: true }))
                }
                disabled={stats.revealed >= stats.total}
                className="rounded-lg border border-orange-500 bg-orange-100 px-2.5 py-0.5 font-bold text-orange-950 transition hover:bg-orange-200 disabled:opacity-40"
              >
                Show all
              </button>
              <button
                type="button"
                onClick={() =>
                  setBulkAction((s) => ({ seq: s.seq + 1, revealAll: false }))
                }
                disabled={stats.revealed === 0}
                className="rounded-lg border border-stone-400 bg-white px-2.5 py-0.5 font-bold text-stone-700 transition hover:bg-amber-100 disabled:opacity-40"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Sheet Container with directional page-turn animation & mobile swipe */}
      <main
        className="sheet-stage mx-auto max-w-[1380px]"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div key={path} className={`sheet-turn-${turnDir}`}>
          {found ? (
            <ChapterSheet
              key={found.chapter.path}
              chapter={found.chapter}
              recall={mode === "recall"}
              bulkAction={bulkAction}
              onStatsChange={setStats}
            />
          ) : practice ? (
            <section className="rounded-2xl border border-stone-300 bg-[#fffdf7] p-2 shadow-md sm:p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
                <h1 className="font-marker text-xl font-bold text-slate-900 sm:text-2xl">
                  {practice.title}
                </h1>
                <a
                  href={practice.src}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-hand text-xs font-bold text-blue-800 transition hover:bg-orange-100 sm:text-sm"
                >
                  Open full tab ↗
                </a>
              </div>
              <iframe
                ref={practiceIframeRef}
                key={practice.src}
                src={practice.src}
                title={practice.title}
                onLoad={() => syncPracticeMode(mode === "recall")}
                className="h-[calc(100dvh-10rem)] min-h-[620px] w-full rounded-xl border border-stone-200 bg-white"
              />
            </section>
          ) : isArticleGame ? (
            <ArticleGame />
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
          <span className="shrink-0" aria-hidden="true">
            ←
          </span>
          <span className="truncate">
            {prevPath !== null ? pageLabel(prevPath).short : "Start"}
          </span>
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
          {position > 1 && (
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
          )}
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
          <span className="truncate">
            {nextPath !== null ? pageLabel(nextPath).short : "End"}
          </span>
          <span className="shrink-0" aria-hidden="true">
            →
          </span>
        </button>
      </nav>
    </div>
  );
}
