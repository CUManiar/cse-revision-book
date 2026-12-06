import { useMemo, useState } from "react";
import { PRACTICE_SESSIONS } from "../app/config";
import {
  allChapters,
  getAllProgress,
  getChapterMeta,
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
}: {
  chapter: Chapter;
  progress?: { revealed: number; total: number };
}) {
  const meta = getChapterMeta(chapter);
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
        <span className="idx-title">{chapter.title}</span>
        <span className="idx-badges">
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
}: {
  label?: string;
  chapters: Chapter[];
  progressMap: ReturnType<typeof getAllProgress>;
}) {
  if (chapters.length === 0) return null;
  return (
    <div className="idx-group">
      {label && <p className="idx-group-label">{label}</p>}
      <ul>
        {chapters.map((chapter) => (
          <Row
            key={chapter.id}
            chapter={chapter}
            progress={progressMap[chapter.path]}
          />
        ))}
      </ul>
    </div>
  );
}

/**
 * Searchable, filterable Subject & Chapter Index generated from `src/content/`.
 */
export default function IndexSheet() {
  const subjectFilter = useSubjectFilter();
  const [query, setQuery] = useState("");
  const progressMap = useMemo(() => getAllProgress(), []);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredSubjects = useMemo(() => {
    return subjects
      .filter((s) => subjectFilter === "all" || s.id === subjectFilter)
      .map((subject) => {
        if (!normalizedQuery) return subject;
        const matchChapter = (ch: Chapter) =>
          ch.title.toLowerCase().includes(normalizedQuery) ||
          subject.title.toLowerCase().includes(normalizedQuery) ||
          (ch.partTitle?.toLowerCase().includes(normalizedQuery) ?? false) ||
          (ch.number !== null && String(ch.number).includes(normalizedQuery));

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
    if (subjectFilter !== "all" && subjectFilter !== "practice") return [];
    if (!normalizedQuery) return [...PRACTICE_SESSIONS];
    return PRACTICE_SESSIONS.filter(
      (p) =>
        p.title.toLowerCase().includes(normalizedQuery) ||
        "practice sessions".includes(normalizedQuery),
    );
  }, [subjectFilter, normalizedQuery]);

  const visibleCount =
    filteredSubjects.reduce((sum, s) => sum + s.chapters.length, 0) +
    filteredPractice.length;

  return (
    <SheetFrame
      badge="Contents"
      title="Subject & Chapter Index"
      pageNo={pageNumber("index")}
      totalPages={sequence.length}
      headerRight={
        <span className="idx-count">
          {subjects.length} subjects · {allChapters.length} chapters
        </span>
      }
    >
      {/* Search + Subject Filter Bar */}
      <div className="idx-controls no-print">
        <div className="idx-search-wrap">
          <label className="sr-only" htmlFor="idx-search">
            Filter chapters
          </label>
          <input
            id="idx-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chapters, topics, or numbers..."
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
            Practice Sessions ({PRACTICE_SESSIONS.length})
          </button>
        </nav>
      </div>

      {filteredSubjects.length === 0 && filteredPractice.length === 0 ? (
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
          {filteredSubjects.map((subject) => (
            <section
              key={subject.id}
              id={`subject-${subject.id}`}
              className="idx-subject"
            >
              <div className="idx-subject-head">
                <h2>{subject.title}</h2>
                <span>
                  {subject.chapters.length}{" "}
                  {subject.chapters.length === 1 ? "chapter" : "chapters"}
                </span>
              </div>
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
            </section>
          ))}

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
