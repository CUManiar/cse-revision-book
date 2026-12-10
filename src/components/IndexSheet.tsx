import { useMemo, useState } from "react";
import { PRACTICE_SESSIONS } from "../app/config";
import {
  ALL_SYLLABUS_TAG_LIST,
  getChapterSyllabusTag,
} from "../data/syllabusTags";
import {
  allChapters,
  getAllProgress,
  getChapterMeta,
  getLastVisitedPath,
  pageNumber,
  sequence,
  subjects,
  type Chapter,
} from "../lib/library";
import { navigate, setSubjectFilter, useSubjectFilter } from "../lib/router";
import SheetFrame from "./SheetFrame";

/** One index row: chapter number, title, feature badges, recall progress, and sheet number. */
function Row({
  chapter,
  progress,
  showSubject = false,
}: {
  chapter: Chapter;
  progress?: { revealed: number; total: number };
  showSubject?: boolean;
}) {
  const meta = getChapterMeta(chapter);
  const tag = getChapterSyllabusTag(chapter);
  const hasProgress = progress && progress.total > 0 && progress.revealed > 0;

  return (
    <li>
      <button
        type="button"
        className="idx-row"
        onClick={() => navigate(chapter.path)}
      >
        <span className="idx-no">
          {chapter.number !== null
            ? String(chapter.number).padStart(2, "0")
            : "•"}
        </span>
        <span className="idx-title">
          {chapter.title}
          {showSubject && (
            <span className="ml-1.5 text-xs font-normal text-stone-500">
              ({chapter.subjectTitle})
            </span>
          )}
        </span>
        <span className="idx-badges">
          {!showSubject && (
            <span className="idx-badge hidden bg-stone-100 text-stone-700 sm:inline-flex">
              {tag.short}
            </span>
          )}
          {meta.hasMap && <span className="idx-badge idx-badge-map">Map</span>}
          {meta.hasQuiz && (
            <span className="idx-badge idx-badge-quiz">{meta.quizCount}Q</span>
          )}
          {hasProgress && (
            <span className="idx-badge idx-badge-prog">
              {progress.revealed}/{progress.total}
            </span>
          )}
        </span>
        <span className="idx-leader" aria-hidden="true" />
        <span className="idx-page">p.{pageNumber(chapter.path)}</span>
      </button>
    </li>
  );
}

function Group({
  label,
  chapters,
  progressMap,
  showSubject = false,
}: {
  label?: string;
  chapters: Chapter[];
  progressMap: ReturnType<typeof getAllProgress>;
  showSubject?: boolean;
}) {
  if (chapters.length === 0) return null;
  return (
    <div className="idx-group">
      {label && <p className="idx-group-label">{label}</p>}
      <ul>
        {chapters.map((chapter) => (
          <Row
            key={chapter.path}
            chapter={chapter}
            progress={progressMap[chapter.path]}
            showSubject={showSubject}
          />
        ))}
      </ul>
    </div>
  );
}

/**
 * Searchable, filterable, collapsible Subject & Syllabus Tag Index.
 */
export default function IndexSheet() {
  const subjectFilter = useSubjectFilter();
  const [viewMode, setViewMode] = useState<"subject" | "tag">("subject");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const progressMap = useMemo(() => getAllProgress(), []);
  const lastVisited = useMemo(() => getLastVisitedPath(), []);

  const normalizedQuery = query.trim().toLowerCase();
  const forceExpanded =
    Boolean(normalizedQuery) ||
    (viewMode === "subject" && subjectFilter !== "all") ||
    (viewMode === "tag" && tagFilter !== "all");

  const toggleSection = (key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setAllCollapsed = (next: boolean) => {
    const keys =
      viewMode === "tag"
        ? ALL_SYLLABUS_TAG_LIST.map((t) => `tag:${t.id}`)
        : subjects.map((s) => `sub:${s.id}`);
    const map: Record<string, boolean> = {};
    for (const k of keys) map[k] = next;
    setCollapsed(map);
  };

  const tagGroups = useMemo(() => {
    const byTag = new Map<string, Chapter[]>();
    for (const ch of allChapters) {
      const tag = getChapterSyllabusTag(ch);
      if (
        normalizedQuery &&
        !ch.title.toLowerCase().includes(normalizedQuery) &&
        !ch.subjectTitle.toLowerCase().includes(normalizedQuery) &&
        !tag.label.toLowerCase().includes(normalizedQuery) &&
        !(ch.number !== null && String(ch.number).includes(normalizedQuery))
      ) {
        continue;
      }
      if (!byTag.has(tag.id)) byTag.set(tag.id, []);
      byTag.get(tag.id)!.push(ch);
    }
    return ALL_SYLLABUS_TAG_LIST.map((tag) => ({
      tag,
      chapters: byTag.get(tag.id) ?? [],
    })).filter((g) => g.chapters.length > 0);
  }, [normalizedQuery]);

  const visibleTagGroups = useMemo(() => {
    if (tagFilter === "all") return tagGroups;
    return tagGroups.filter((g) => g.tag.id === tagFilter);
  }, [tagGroups, tagFilter]);

  const filteredSubjects = useMemo(() => {
    return subjects
      .filter((s) => subjectFilter === "all" || s.id === subjectFilter)
      .map((subject) => {
        if (!normalizedQuery) return subject;
        const matchChapter = (ch: Chapter) => {
          const tag = getChapterSyllabusTag(ch);
          return (
            ch.title.toLowerCase().includes(normalizedQuery) ||
            subject.title.toLowerCase().includes(normalizedQuery) ||
            tag.label.toLowerCase().includes(normalizedQuery) ||
            (ch.partTitle?.toLowerCase().includes(normalizedQuery) ?? false) ||
            (ch.number !== null && String(ch.number).includes(normalizedQuery))
          );
        };

        const chapters = subject.chapters.filter(matchChapter);
        const subParts = subject.subParts
          .map((part) => ({
            ...part,
            chapters: part.chapters.filter(matchChapter),
          }))
          .filter((part) => part.chapters.length > 0);

        return { ...subject, chapters, subParts };
      })
      .filter((subject) => subject.chapters.length > 0);
  }, [subjectFilter, normalizedQuery]);

  const filteredPractice = useMemo(() => {
    if (viewMode === "tag") return [];
    if (subjectFilter !== "all" && subjectFilter !== "practice") return [];
    if (!normalizedQuery) return [...PRACTICE_SESSIONS];
    return PRACTICE_SESSIONS.filter(
      (p) =>
        p.title.toLowerCase().includes(normalizedQuery) ||
        "practice sessions".includes(normalizedQuery),
    );
  }, [viewMode, subjectFilter, normalizedQuery]);

  const visibleCount =
    viewMode === "tag"
      ? visibleTagGroups.reduce((sum, g) => sum + g.chapters.length, 0)
      : filteredSubjects.reduce((sum, s) => sum + s.chapters.length, 0) +
        filteredPractice.length;

  return (
    <SheetFrame
      badge="Contents"
      title={viewMode === "tag" ? "Syllabus Tag Index" : "Subject & Chapter Index"}
      pageNo={pageNumber("index")}
      totalPages={sequence.length}
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Index view mode"
            className="no-print inline-flex overflow-hidden rounded-lg border border-stone-300 bg-white font-sans text-xs font-semibold"
          >
            <button
              type="button"
              aria-pressed={viewMode === "subject"}
              onClick={() => setViewMode("subject")}
              className={`px-2.5 py-1 transition ${
                viewMode === "subject"
                  ? "bg-slate-900 text-white"
                  : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              By Subject
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "tag"}
              onClick={() => setViewMode("tag")}
              className={`px-2.5 py-1 transition ${
                viewMode === "tag"
                  ? "bg-slate-900 text-white"
                  : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              By Syllabus Tag
            </button>
          </div>
          <span className="idx-count hidden sm:inline">
            {subjects.length} subjects · {allChapters.length} chapters
          </span>
        </div>
      }
    >
      {/* Search + Quick Actions + Filter Bar */}
      <div className="idx-controls no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="idx-search-wrap flex-1">
            <label className="sr-only" htmlFor="idx-search">
              Filter chapters
            </label>
            <input
              id="idx-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chapters, syllabus tags, or numbers..."
              className="idx-search"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="idx-search-clear"
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 font-sans text-xs font-semibold">
            {!forceExpanded && (
              <>
                <button
                  type="button"
                  onClick={() => setAllCollapsed(false)}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-stone-700 hover:bg-stone-100"
                >
                  Expand all
                </button>
                <button
                  type="button"
                  onClick={() => setAllCollapsed(true)}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-stone-700 hover:bg-stone-100"
                >
                  Collapse all
                </button>
              </>
            )}
            {lastVisited && (
              <button
                type="button"
                onClick={() => navigate(lastVisited)}
                className="rounded-lg border border-blue-700 bg-blue-700 px-2.5 py-1.5 text-white hover:bg-blue-800"
              >
                Resume →
              </button>
            )}
          </div>
        </div>

        {viewMode === "subject" ? (
          <nav className="idx-pills" aria-label="Filter by subject">
            <button
              type="button"
              aria-pressed={subjectFilter === "all"}
              onClick={() => setSubjectFilter("all")}
            >
              All ({allChapters.length})
            </button>
            {subjects.map((subject) => (
              <button
                key={subject.id}
                type="button"
                aria-pressed={subjectFilter === subject.id}
                onClick={() => setSubjectFilter(subject.id)}
              >
                {subject.title} ({subject.chapters.length})
              </button>
            ))}
            <button
              type="button"
              aria-pressed={subjectFilter === "practice"}
              onClick={() => setSubjectFilter("practice")}
            >
              Practice ({PRACTICE_SESSIONS.length})
            </button>
          </nav>
        ) : (
          <nav className="idx-pills" aria-label="Filter by syllabus tag">
            <button
              type="button"
              aria-pressed={tagFilter === "all"}
              onClick={() => setTagFilter("all")}
            >
              All Tags ({allChapters.length})
            </button>
            {tagGroups.map(({ tag, chapters }) => (
              <button
                key={tag.id}
                type="button"
                aria-pressed={tagFilter === tag.id}
                onClick={() => setTagFilter(tag.id)}
              >
                {tag.short} ({chapters.length})
              </button>
            ))}
          </nav>
        )}
      </div>

      {viewMode === "tag" ? (
        visibleTagGroups.length === 0 ? (
          <div className="idx-empty no-print">
            <p>
              No chapters match <strong>"{query}"</strong> in this tag.
            </p>
            <button
              type="button"
              className="idx-back"
              onClick={() => {
                setQuery("");
                setTagFilter("all");
              }}
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div
            className={`idx-subjects ${visibleTagGroups.length === 1 ? "is-single" : ""}`}
          >
            {visibleTagGroups.map(({ tag, chapters }) => {
              const key = `tag:${tag.id}`;
              const isOpen = forceExpanded || !collapsed[key];
              return (
                <section key={tag.id} className="idx-subject">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleSection(key)}
                    className="idx-subject-head w-full text-left transition hover:bg-amber-50/70"
                  >
                    <h2>
                      <span className="mr-1.5 inline-block text-xs text-stone-500">
                        {isOpen ? "▾" : "▸"}
                      </span>
                      {tag.label}
                    </h2>
                    <span>
                      {tag.paper} · {chapters.length} ch
                    </span>
                  </button>
                  {isOpen && (
                    <Group
                      chapters={chapters}
                      progressMap={progressMap}
                      showSubject
                    />
                  )}
                </section>
              );
            })}
          </div>
        )
      ) : filteredSubjects.length === 0 && filteredPractice.length === 0 ? (
        <div className="idx-empty no-print">
          <p>
            No chapters match <strong>"{query}"</strong>
            {subjectFilter !== "all" ? " in this subject" : ""}.
          </p>
          <button
            type="button"
            className="idx-back"
            onClick={() => {
              setQuery("");
              setSubjectFilter("all");
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div
          className={`idx-subjects ${filteredSubjects.length === 1 ? "is-single" : ""}`}
        >
          {filteredSubjects.map((subject) => {
            const key = `sub:${subject.id}`;
            const isOpen = forceExpanded || !collapsed[key];
            return (
              <section
                key={subject.id}
                id={`subject-${subject.id}`}
                className="idx-subject"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleSection(key)}
                  className="idx-subject-head w-full text-left transition hover:bg-amber-50/70"
                >
                  <h2>
                    <span className="mr-1.5 inline-block text-xs text-stone-500">
                      {isOpen ? "▾" : "▸"}
                    </span>
                    {subject.title}
                  </h2>
                  <span>
                    {subject.chapters.length}{" "}
                    {subject.chapters.length === 1 ? "chapter" : "chapters"}
                  </span>
                </button>
                {isOpen && (
                  <>
                    {subject.id === "polity" &&
                      (!normalizedQuery ||
                        "constitution articles parts schedules game".includes(
                          normalizedQuery,
                        )) && (
                        <div className="idx-group">
                          <ul>
                            <li>
                              <button
                                type="button"
                                className="idx-row"
                                onClick={() => navigate("polity/article-game")}
                              >
                                <span className="idx-no">★</span>
                                <span className="idx-title">
                                  Articles, Parts &amp; Schedules Game
                                </span>
                                <span className="idx-badges">
                                  <span className="idx-badge idx-badge-quiz">
                                    Game
                                  </span>
                                </span>
                                <span className="idx-leader" aria-hidden="true" />
                                <span className="idx-page">Interactive</span>
                              </button>
                            </li>
                          </ul>
                        </div>
                      )}
                    {subject.id === "history" &&
                      (!normalizedQuery ||
                        "history express train lab map".includes(
                          normalizedQuery,
                        )) && (
                        <div className="idx-group">
                          <ul>
                            <li>
                              <button
                                type="button"
                                className="idx-row"
                                onClick={() => navigate("history/train-lab")}
                              >
                                <span className="idx-no">🚂</span>
                                <span className="idx-title">
                                  History Express · India Map Train
                                </span>
                                <span className="idx-badges">
                                  <span className="idx-badge idx-badge-map">
                                    Lab
                                  </span>
                                </span>
                                <span className="idx-leader" aria-hidden="true" />
                                <span className="idx-page">Interactive</span>
                              </button>
                            </li>
                          </ul>
                        </div>
                      )}
                    <Group
                      chapters={subject.chapters.filter((c) => !c.partId)}
                      progressMap={progressMap}
                    />
                    {subject.subParts.map((part) => (
                      <Group
                        key={part.id}
                        label={part.title}
                        chapters={part.chapters}
                        progressMap={progressMap}
                      />
                    ))}
                  </>
                )}
              </section>
            );
          })}

          {filteredPractice.length > 0 && (
            <section id="subject-practice" className="idx-subject">
              <div className="idx-subject-head">
                <h2>Practice Sessions</h2>
                <span>{filteredPractice.length} notebooks</span>
              </div>
              <div className="idx-group">
                <ul>
                  {filteredPractice.map((item, idx) => (
                    <li key={item.path}>
                      <button
                        type="button"
                        className="idx-row"
                        onClick={() => navigate(item.path)}
                      >
                        <span className="idx-no">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="idx-title">{item.title}</span>
                        <span className="idx-badges">
                          <span className="idx-badge idx-badge-map">Lab</span>
                        </span>
                        <span className="idx-leader" aria-hidden="true" />
                        <span className="idx-page">Interactive</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>
      )}

      <div className="idx-actions no-print">
        <button type="button" className="idx-back" onClick={() => navigate("")}>
          ← Cover
        </button>
        <span className="idx-showing">
          Showing {visibleCount} of {allChapters.length} chapters
        </span>
        {allChapters[0] && (
          <button
            type="button"
            className="idx-open"
            onClick={() => navigate(allChapters[0].path)}
          >
            Start reading →
          </button>
        )}
      </div>
    </SheetFrame>
  );
}
