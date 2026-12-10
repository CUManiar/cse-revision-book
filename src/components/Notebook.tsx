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
import HistoryTrainLab from "./HistoryTrainLab";
import IndexSheet from "./IndexSheet";

/**
 * Main application shell:
 * - Sticky responsive top bar (Brand, Subject/Chapter quick-jump, Reveal/Recall toggle, Print)
 * - Contextual Recall bar with live counter, Reveal all & Reset blanks
 * - Responsive sheet container (Cover, Index, or single-sheet Chapter)
 * - Independent left/right edge-hover navigation + bottom page navigation
 */
type ReadingFont = "hand" | "sans" | "serif";
type TextSize = "normal" | "large";
const FONT_STORAGE_KEY = "cse-notes:font";
const TEXT_SIZE_STORAGE_KEY = "cse-notes:text-size";

export default function Notebook() {
  const rawPath = useRoutePath();
  const [mode, setMode] = useState<"reveal" | "recall">("reveal");
  const [font, setFont] = useState<ReadingFont>(() => {
    try {
      const saved = localStorage.getItem(FONT_STORAGE_KEY);
      if (saved === "hand" || saved === "sans" || saved === "serif") {
        return saved;
      }
    } catch {
      // Ignore storage access failures
    }
    return "hand";
  });
  const [textSize, setTextSize] = useState<TextSize>(() => {
    try {
      const saved = localStorage.getItem(TEXT_SIZE_STORAGE_KEY);
      if (saved === "normal" || saved === "large") return saved;
    } catch {
      // Ignore storage access failures
    }
    return "normal";
  });

  useEffect(() => {
    document.documentElement.dataset.font = font;
    try {
      localStorage.setItem(FONT_STORAGE_KEY, font);
    } catch {
      // Ignore storage access failures
    }
  }, [font]);

  useEffect(() => {
    document.documentElement.dataset.textSize = textSize;
    try {
      localStorage.setItem(TEXT_SIZE_STORAGE_KEY, textSize);
    } catch {
      // Ignore storage access failures
    }
  }, [textSize]);
  const [bulkAction, setBulkAction] = useState({ seq: 0, revealAll: false });
  const [stats, setStats] = useState<RecallStats>({ revealed: 0, total: 0 });
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpQuery, setJumpQuery] = useState("");
  const [activeJumpIdx, setActiveJumpIdx] = useState(0);
  const jumpInputRef = useRef<HTMLInputElement>(null);
  const jumpItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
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

  // Focus search on Command Palette open; reset on close; Escape closes
  useEffect(() => {
    if (!jumpOpen) {
      setJumpQuery("");
      setActiveJumpIdx(0);
      return;
    }
    const raf = requestAnimationFrame(() => jumpInputRef.current?.focus());
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setJumpOpen(false);
    };
    window.addEventListener("keydown", onEscape);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onEscape);
    };
  }, [jumpOpen]);

  // Unknown paths fall back cleanly to the Cover page
  const found = findChapter(rawPath);
  const practice = PRACTICE_SESSIONS.find((p) => p.path === rawPath) ?? null;
  const isArticleGame = rawPath === "polity/article-game";
  const isTrainLab = rawPath === "history/train-lab";
  const path =
    found || practice || isArticleGame || isTrainLab || rawPath === "index"
      ? rawPath
      : "";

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
      if (jumpOpen || e.metaKey || e.ctrlKey || e.altKey) return;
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
  }, [position, jumpOpen]);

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
      document.title = "Articles, Parts & Schedules Game · CSE Revision Book";
    } else if (isTrainLab) {
      document.title = "History Express Train Lab · CSE Revision Book";
    } else if (path === "index") {
      document.title = "Index · CSE Revision Book";
    } else {
      document.title = "CSE Revision Book · UPSC Handwritten Notebook";
    }
  }, [found, practice, isArticleGame, isTrainLab, path]);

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

  type JumpItem = {
    path: string;
    label: string;
    group: string;
    badge?: string;
  };

  const jumpItems: JumpItem[] = [];
  if (!normalizedJump) {
    jumpItems.push(
      { path: "", label: "Cover Page", group: "Quick" },
      { path: "index", label: "Subject Index", group: "Quick" },
    );
  }
  for (const item of PRACTICE_SESSIONS) {
    if (
      !normalizedJump ||
      item.title.toLowerCase().includes(normalizedJump) ||
      "practice sessions".includes(normalizedJump)
    ) {
      jumpItems.push({
        path: item.path,
        label: item.title,
        group: "Interactive Labs",
        badge: "Lab",
      });
    }
  }
  if (
    !normalizedJump ||
    "constitution articles parts schedules game polity".includes(normalizedJump)
  ) {
    jumpItems.push({
      path: "polity/article-game",
      label: "★ Articles, Parts & Schedules Game",
      group: "Polity",
      badge: "Game",
    });
  }
  if (
    !normalizedJump ||
    "history express train lab map route".includes(normalizedJump)
  ) {
    jumpItems.push({
      path: "history/train-lab",
      label: "🚂 History Express · India Map Train",
      group: "History",
      badge: "Lab",
    });
  }
  for (const subject of subjects) {
    for (const ch of subject.chapters) {
      const match =
        !normalizedJump ||
        ch.title.toLowerCase().includes(normalizedJump) ||
        subject.title.toLowerCase().includes(normalizedJump) ||
        (ch.partTitle?.toLowerCase().includes(normalizedJump) ?? false) ||
        (ch.number !== null && String(ch.number).includes(normalizedJump));
      if (match) {
        jumpItems.push({
          path: ch.path,
          label: `${ch.number !== null ? `${ch.number}. ` : ""}${ch.title}`,
          group: ch.partTitle ?? subject.title,
          badge: subject.title,
        });
      }
    }
  }

  const clampedJumpIdx =
    jumpItems.length > 0
      ? Math.max(0, Math.min(activeJumpIdx, jumpItems.length - 1))
      : 0;

  useEffect(() => {
    if (!jumpOpen) return;
    jumpItemRefs.current[clampedJumpIdx]?.scrollIntoView({ block: "nearest" });
  }, [clampedJumpIdx, jumpOpen]);

  const openRandomChapter = () => {
    if (allChapters.length === 0) return;
    const pick = allChapters[Math.floor(Math.random() * allChapters.length)];
    navigate(pick.path);
  };

  const progressPct =
    position >= 0 && last > 0 ? Math.round((position / last) * 100) : 0;

  const currentSheetLabel = found
    ? `${found.chapter.number !== null ? `${found.chapter.number}. ` : ""}${found.chapter.title}`
    : practice
      ? practice.title
      : isArticleGame
        ? "Articles, Parts & Schedules Game"
        : isTrainLab
          ? "History Express · India Map Train"
          : path === "index"
          ? "Subject & Chapter Index"
          : "Cover Page";

  return (
    <div className="desk min-h-dvh px-2.5 py-3 font-hand text-stone-800 sm:px-5 sm:py-4">
      {/* Independent left & right edge-hover navigation */}
      <EdgeNav
        prevPath={prevPath}
        nextPath={nextPath}
        onNavigate={(p) => navigate(p)}
      />

      {/* Top Sticky Notebook Toolbar */}
      <header className="no-print sticky top-2 z-30 mx-auto mb-3 max-w-[1380px] overflow-hidden rounded-xl border border-stone-300/90 bg-[#fffdf7]/95 px-3 py-2 shadow-sm backdrop-blur-xs sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Brand + Index + Current Subject */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => navigate("")}
              className={`truncate rounded-md px-2 py-0.5 font-marker text-lg font-bold transition sm:text-xl ${
                path === ""
                  ? "bg-amber-100 text-stone-900"
                  : "text-stone-800 hover:bg-stone-100 hover:text-blue-800"
              }`}
            >
              {BOOK_TITLE}
            </button>

            <span className="text-stone-300" aria-hidden="true">
              /
            </span>

            <button
              type="button"
              onClick={() => navigate("index", "all")}
              className={`shrink-0 rounded-md px-2 py-0.5 font-sans text-xs font-semibold transition sm:text-sm ${
                path === "index"
                  ? "bg-blue-700 text-white"
                  : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              Index
            </button>

            {found && (
              <>
                <span
                  className="hidden text-stone-300 sm:inline"
                  aria-hidden="true"
                >
                  /
                </span>
                <button
                  type="button"
                  onClick={() => navigate("index", found.subject.id)}
                  className="hidden shrink-0 rounded-md bg-amber-50 px-2 py-0.5 font-sans text-xs font-semibold text-amber-900 transition hover:bg-amber-100 sm:inline-flex"
                  title={`View all ${found.subject.title} chapters`}
                >
                  {found.chapter.partTitle ?? found.subject.title}
                </button>
              </>
            )}
          </div>

          {/* Center: Minimal Sheet Stepper + Command Search Trigger */}
          <div className="order-last flex w-full min-w-0 items-center overflow-hidden rounded-lg border border-stone-300 bg-stone-50/75 md:order-none md:w-auto md:flex-1 md:max-w-[28rem]">
            <button
              type="button"
              disabled={prevPath === null}
              onClick={() => prevPath !== null && navigate(prevPath)}
              title="Previous sheet (←)"
              aria-label="Previous sheet"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center border-r border-stone-200 font-sans text-base font-bold text-stone-600 transition hover:bg-white hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-30"
            >
              ‹
            </button>

            <button
              id="chapter-jump"
              type="button"
              aria-haspopup="dialog"
              aria-expanded={jumpOpen}
              onClick={() => setJumpOpen(true)}
              className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-1 text-left transition hover:bg-white focus:outline-none"
            >
              <span className="truncate font-hand text-sm font-bold text-stone-800 sm:text-[15px]">
                {currentSheetLabel}
              </span>
              <span className="flex shrink-0 items-center gap-1.5 font-sans text-[11px] text-stone-400">
                {position >= 0 && (
                  <span className="tabular-nums font-semibold text-stone-500">
                    {position + 1}/{sequence.length}
                  </span>
                )}
                <kbd className="hidden rounded border border-stone-300/80 bg-white px-1 py-0.5 font-mono text-[10px] text-stone-500 sm:inline">
                  /
                </kbd>
              </span>
            </button>

            <button
              type="button"
              disabled={nextPath === null}
              onClick={() => nextPath !== null && navigate(nextPath)}
              title="Next sheet (→)"
              aria-label="Next sheet"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center border-l border-stone-200 font-sans text-base font-bold text-stone-600 transition hover:bg-white hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-30"
            >
              ›
            </button>
          </div>

          {/* Right: Reading Tools & Operations */}
          <div className="flex shrink-0 items-center gap-1.5">
            <select
              aria-label="Reading font"
              value={font}
              onChange={(e) => setFont(e.target.value as ReadingFont)}
              title="Reading font"
              className="h-8 rounded-lg border border-stone-300 bg-white px-2 font-sans text-xs font-semibold text-stone-700 transition hover:border-stone-400 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              <option value="hand">Hand</option>
              <option value="sans">Sans</option>
              <option value="serif">Serif</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setTextSize((s) => (s === "normal" ? "large" : "normal"))
              }
              aria-pressed={textSize === "large"}
              title={
                textSize === "large"
                  ? "Switch to normal text size"
                  : "Switch to larger text size"
              }
              className={`inline-flex h-8 items-center rounded-lg border px-2 font-sans text-xs font-bold transition ${
                textSize === "large"
                  ? "border-stone-800 bg-stone-800 text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:border-stone-400 hover:bg-stone-100"
              }`}
            >
              A+
            </button>

            <button
              type="button"
              onClick={openRandomChapter}
              title="Jump to a random chapter for active recall"
              className="inline-flex h-8 items-center rounded-lg border border-stone-300 bg-white px-2.5 font-sans text-xs font-semibold text-stone-700 transition hover:border-amber-500 hover:bg-amber-50 hover:text-amber-900"
            >
              Random
            </button>

            {(found || practice) && (
              <div
                role="group"
                aria-label="Study mode"
                className="inline-flex h-8 overflow-hidden rounded-lg border border-stone-300 bg-white font-sans text-xs font-semibold"
              >
                <button
                  type="button"
                  onClick={() => setMode("reveal")}
                  aria-pressed={mode === "reveal"}
                  className={`px-2.5 transition sm:px-3 ${
                    mode === "reveal"
                      ? "bg-blue-700 text-white"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  Reveal
                </button>
                <button
                  type="button"
                  onClick={() => setMode("recall")}
                  aria-pressed={mode === "recall"}
                  className={`px-2.5 transition sm:px-3 ${
                    mode === "recall"
                      ? "bg-red-600 text-white"
                      : "text-stone-600 hover:bg-stone-100"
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
              className="inline-flex h-8 items-center rounded-lg border border-stone-300 bg-white px-2.5 font-sans text-xs font-semibold text-stone-700 transition hover:border-stone-500 hover:bg-stone-900 hover:text-white"
            >
              Print
            </button>
          </div>
        </div>

        {/* Hairline progress indicator flush at bottom of header */}
        {position >= 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-stone-200/70"
            aria-hidden="true"
          >
            <div
              className="h-full bg-amber-500 transition-[width] duration-300"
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
          ) : isTrainLab ? (
            <HistoryTrainLab />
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

      {/* Command Palette Quick-Jump Modal (/ or Cmd+K) */}
      {jumpOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-start justify-center bg-stone-900/25 px-3 pt-[10vh] backdrop-blur-[1.5px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setJumpOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick jump to chapter"
            className="flex max-h-[72vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-stone-300 bg-[#fffdf7] shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-stone-200 bg-white px-3.5 py-2.5">
              <span
                className="font-sans text-sm text-stone-400"
                aria-hidden="true"
              >
                🔍
              </span>
              <input
                ref={jumpInputRef}
                type="search"
                value={jumpQuery}
                onChange={(e) => {
                  setJumpQuery(e.target.value);
                  setActiveJumpIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    if (jumpItems.length > 0) {
                      setActiveJumpIdx((i) => (i + 1) % jumpItems.length);
                    }
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    if (jumpItems.length > 0) {
                      setActiveJumpIdx(
                        (i) => (i - 1 + jumpItems.length) % jumpItems.length,
                      );
                    }
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    const picked = jumpItems[clampedJumpIdx];
                    if (picked) {
                      navigate(picked.path);
                      setJumpOpen(false);
                    }
                  }
                }}
                placeholder="Jump to chapter, topic, or lab (e.g. Chola, GST, 356)..."
                className="w-full bg-transparent font-sans text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
              />
              <kbd className="shrink-0 rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5 font-mono text-[10px] text-stone-500">
                ESC
              </kbd>
            </div>

            <div
              role="listbox"
              aria-label="Matching chapters"
              className="overflow-y-auto p-1.5"
            >
              {jumpItems.length === 0 ? (
                <p className="px-3 py-6 text-center font-sans text-sm text-stone-500">
                  No matching chapters found.
                </p>
              ) : (
                jumpItems.map((item, idx) => {
                  const isHighlighted = idx === clampedJumpIdx;
                  const isCurrent = path === item.path;
                  return (
                    <button
                      key={`${item.group}-${item.path}`}
                      ref={(el) => {
                        jumpItemRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseEnter={() => setActiveJumpIdx(idx)}
                      onClick={() => {
                        navigate(item.path);
                        setJumpOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition ${
                        isHighlighted
                          ? "bg-blue-700 text-white"
                          : "text-stone-800 hover:bg-stone-100"
                      }`}
                    >
                      <span className="min-w-0 truncate font-hand text-[15px] font-bold">
                        {item.label}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 font-sans text-[11px]">
                        <span
                          className={`rounded px-1.5 py-0.5 font-medium ${
                            isHighlighted
                              ? "bg-blue-600 text-blue-50"
                              : "bg-stone-100 text-stone-500"
                          }`}
                        >
                          {item.group}
                        </span>
                        {isCurrent && (
                          <span aria-hidden="true" className="font-bold">
                            ✓
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-stone-200 bg-stone-50/80 px-3.5 py-1.5 font-sans text-[11px] text-stone-500">
              <span>
                <kbd className="rounded border border-stone-300 bg-white px-1">
                  ↑
                </kbd>{" "}
                <kbd className="rounded border border-stone-300 bg-white px-1">
                  ↓
                </kbd>{" "}
                navigate ·{" "}
                <kbd className="rounded border border-stone-300 bg-white px-1">
                  Enter
                </kbd>{" "}
                open
              </span>
              <span>{jumpItems.length} results</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
