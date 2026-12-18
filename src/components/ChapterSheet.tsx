import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import PolityChapterPractice from "./PolityChapterPractice";
import {
  getPreparedChapter,
  pageNumber,
  saveChapterProgress,
  sequence,
  setLastVisitedPath,
  type Chapter,
} from "../lib/library";
import { navigate } from "../lib/router";
import SheetFrame from "./SheetFrame";
import SiteMap from "./map/SiteMap";
import ChapterQuiz from "./ChapterQuiz";
import Timeline from "./Timeline";
import MatchPairs from "./MatchPairs";
import TrapDrill from "./TrapDrill";
import HookTooltip from "./HookTooltip";

export type RecallStats = {
  revealed: number;
  total: number;
};

/**
 * Renders one complete chapter from its single HTML file (`src/content/<subject>/<chapter>.html`).
 * Injects sanitized HTML via `useLayoutEffect` only when the chapter changes so React
 * re-renders (e.g. live recall counter updates) never reset revealed blanks or pinned highlights.
 */
export default function ChapterSheet({
  chapter,
  recall,
  bulkAction,
  onStatsChange,
}: {
  chapter: Chapter;
  recall: boolean;
  /** `{ seq, revealAll }` triggered by "Show all" or "Reset blanks" buttons. */
  bulkAction: { seq: number; revealAll: boolean };
  onStatsChange: (stats: RecallStats) => void;
}) {
  const prepared = useMemo(() => getPreparedChapter(chapter), [chapter]);
  const pageRef = useRef<HTMLDivElement>(null);
  const [mapMount, setMapMount] = useState<HTMLElement | null>(null);
  const [quizMount, setQuizMount] = useState<HTMLElement | null>(null);
  const [timelineMounts, setTimelineMounts] = useState<
    Record<string, HTMLElement>
  >({});
  const [matcherMounts, setMatcherMounts] = useState<
    Record<string, HTMLElement>
  >({});
  const [trapMounts, setTrapMounts] = useState<Record<string, HTMLElement>>({});
  const lastBulkSeq = useRef(bulkAction.seq);

  // Inject HTML only when the chapter itself changes
  useLayoutEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    el.innerHTML = prepared.html;
    setMapMount(el.querySelector<HTMLElement>("[data-map-root]"));
    setQuizMount(el.querySelector<HTMLElement>("[data-exercise-root]"));
    const mounts: Record<string, HTMLElement> = {};
    el.querySelectorAll<HTMLElement>("[data-timeline-root]").forEach((node) => {
      const id = node.getAttribute("data-timeline-root");
      if (id) mounts[id] = node;
    });
    setTimelineMounts(mounts);

    const mMounts: Record<string, HTMLElement> = {};
    el.querySelectorAll<HTMLElement>("[data-matcher-root]").forEach((node) => {
      const id = node.getAttribute("data-matcher-root");
      if (id) mMounts[id] = node;
    });
    setMatcherMounts(mMounts);

    const tMounts: Record<string, HTMLElement> = {};
    el.querySelectorAll<HTMLElement>("[data-trap-root]").forEach((node) => {
      const id = node.getAttribute("data-trap-root");
      if (id) tMounts[id] = node;
    });
    setTrapMounts(tMounts);

    onStatsChange({ revealed: 0, total: prepared.blankCount });
    setLastVisitedPath(chapter.path);
  }, [chapter.path, prepared.html, prepared.blankCount]);

  const syncStats = () => {
    const el = pageRef.current;
    if (!el) return;
    const revealed = el.querySelectorAll(".tap-unit.revealed").length;
    onStatsChange({ revealed, total: prepared.blankCount });
    saveChapterProgress(chapter.path, revealed, prepared.blankCount);
  };

  useEffect(() => {
    if (bulkAction.seq === lastBulkSeq.current) return;
    lastBulkSeq.current = bulkAction.seq;
    const el = pageRef.current;
    if (!el) return;
    el.querySelectorAll(".tap-unit").forEach((unit) => {
      unit.classList.toggle("revealed", bulkAction.revealAll);
    });
    syncStats();
  }, [bulkAction.seq, bulkAction.revealAll]);

  const onClickPage = (e: MouseEvent<HTMLDivElement>) => {
    const rawTarget = e.target as Node | null;
    const target =
      rawTarget instanceof Element ? rawTarget : rawTarget?.parentElement;
    if (!target) return;

    const jump = target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (jump && pageRef.current?.contains(jump)) {
      e.preventDefault();
      const id = jump.getAttribute("href")?.slice(1);
      const destination = id
        ? [...pageRef.current.querySelectorAll<HTMLElement>("[id]")].find(
            (el) => el.id === id,
          )
        : undefined;
      destination?.scrollIntoView({ block: "start", behavior: "auto" });
      return;
    }
    if (target.closest("a, button, input, select, summary")) return;

    const sel = window.getSelection();
    const hasSelection = Boolean(sel && sel.toString().trim().length > 0);

    if (recall) {
      const unit = target.closest(".tap-unit");
      if (unit) {
        if (hasSelection && unit.classList.contains("revealed")) return;
        unit.classList.toggle("revealed");
        syncStats();
        return;
      }
      if (hasSelection) return;
      const line = target.closest(
        ".note-item, .strip-item, .card-line, .table-cell",
      );
      if (line) {
        const units = [...line.querySelectorAll(".tap-unit")];
        if (units.length > 0) {
          const shouldReveal = units.some(
            (u) => !u.classList.contains("revealed"),
          );
          units.forEach((u) => u.classList.toggle("revealed", shouldReveal));
          syncStats();
        }
      }
      return;
    }

    if (hasSelection) return;

    // In Reveal mode, clicking a bullet/card/strip line toggles a personal study highlight
    const line = target.closest(".note-item, .strip-item, .card-line");
    if (line) {
      line.classList.toggle("pinned-line");
    }
  };

  const onKeyDownPage = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!recall) return;
    if (e.key !== "Enter" && e.key !== " ") return;
    const unit = (e.target as HTMLElement).closest(".tap-unit");
    if (!unit) return;
    e.preventDefault();
    unit.classList.toggle("revealed");
    syncStats();
  };

  const title =
    chapter.number === null
      ? chapter.title
      : `${chapter.number}. ${chapter.title}`;

  return (
    <SheetFrame
      badge={`${chapter.subjectTitle}${chapter.partTitle ? ` / ${chapter.partTitle}` : ""} · Chapter ${chapter.number ?? ""}`.trim()}
      title={title}
      pageNo={pageNumber(chapter.path)}
      totalPages={sequence.length}
      headerRight={
        <button
          type="button"
          onClick={() => navigate("index", chapter.subjectId)}
          className="no-print rounded-full border border-stone-300 bg-white/80 px-2.5 py-0.5 font-marker text-base font-bold text-blue-800 transition hover:border-blue-600 hover:bg-amber-50"
        >
          {chapter.partTitle ?? chapter.subjectTitle} Index
        </button>
      }
    >
      <div
        ref={pageRef}
        className={`page ${recall ? "recall" : "reveal"}`}
        onClick={onClickPage}
        onKeyDown={onKeyDownPage}
      />
      {mapMount &&
        prepared.mapSites.length > 0 &&
        createPortal(
          <SiteMap
            key={chapter.path}
            sites={prepared.mapSites}
            options={prepared.mapOptions}
          />,
          mapMount,
        )}
      {quizMount &&
        prepared.exercises.length > 0 &&
        createPortal(
          <ChapterQuiz key={chapter.path} items={prepared.exercises} />,
          quizMount,
        )}
      {prepared.timelines.map((tl) => {
        const target = timelineMounts[tl.id];
        return target
          ? createPortal(
              <Timeline
                key={`${chapter.path}-${tl.id}`}
                items={tl.items}
                recall={recall}
              />,
              target,
            )
          : null;
      })}
      {prepared.matchers.map((m) => {
        const target = matcherMounts[m.id];
        return target
          ? createPortal(
              <MatchPairs key={`${chapter.path}-${m.id}`} items={m.items} />,
              target,
            )
          : null;
      })}
      {prepared.traps.map((t) => {
        const target = trapMounts[t.id];
        return target
          ? createPortal(
              <TrapDrill key={`${chapter.path}-${t.id}`} items={t.items} />,
              target,
            )
          : null;
      })}
      {chapter.subjectId === "polity" && chapter.number !== null && (
        <PolityChapterPractice
          key={`polity-practice-${chapter.path}`}
          chapterNumber={chapter.number}
          chapterTitle={chapter.title}
        />
      )}
      <HookTooltip containerRef={pageRef} chapterId={chapter.path} />
    </SheetFrame>
  );
}
