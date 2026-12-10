import { BOOK_TITLE, PRACTICE_SESSIONS } from "../app/config";
import {
  allChapters,
  findChapter,
  getAllProgress,
  getChapterMeta,
  getLastVisitedPath,
  subjects,
} from "../lib/library";
import { navigate } from "../lib/router";

/** Full-sheet notebook cover: hero stats, resume/random actions, subject cards, and practice labs. */
export default function Cover() {
  const lastPath = getLastVisitedPath();
  const lastFound = lastPath ? findChapter(lastPath) : null;
  const progressMap = getAllProgress();

  const totalQuizzes = allChapters.reduce(
    (sum, ch) => sum + getChapterMeta(ch).quizCount,
    0,
  );
  const progressTotals = Object.values(progressMap).reduce(
    (acc, item) => ({
      revealed: acc.revealed + item.revealed,
      total: acc.total + item.total,
    }),
    { revealed: 0, total: 0 },
  );
  const recallPct =
    progressTotals.total > 0
      ? Math.round((progressTotals.revealed / progressTotals.total) * 100)
      : 0;

  const openRandomChapter = () => {
    if (allChapters.length === 0) return;
    const pick = allChapters[Math.floor(Math.random() * allChapters.length)];
    navigate(pick.path);
  };

  return (
    <article className="paper sheet cover-sheet">
      <div className="cover">
        {/* Top Hero */}
        <div className="cover-hero">
          <div className="cover-hero-main">
            <p className="cover-kicker">UPSC CIVIL SERVICES · GS PRELIMS</p>
            <h1 className="cover-title">{BOOK_TITLE}</h1>
            <div className="cover-rule" aria-hidden="true" />
            <p className="cover-sub">
              Active recall sheets, timelines, maps &amp; PYQ drills —{" "}
              {allChapters.length} chapters across {subjects.length} subjects.
            </p>
          </div>

          <div className="cover-stats no-print" aria-label="Notebook overview">
            <div className="cover-stat">
              <b>{allChapters.length}</b>
              <span>Chapters</span>
            </div>
            <div className="cover-stat">
              <b>{totalQuizzes}</b>
              <span>PYQ Drills</span>
            </div>
            <div className="cover-stat">
              <b>{PRACTICE_SESSIONS.length + 1}</b>
              <span>Interactive Labs</span>
            </div>
            <div className="cover-stat">
              <b>{recallPct}%</b>
              <span>Recalled</span>
            </div>
          </div>
        </div>

        {/* Primary Actions */}
        <div className="cover-actions no-print">
          {lastFound ? (
            <button
              type="button"
              className="cover-primary"
              onClick={() => navigate(lastFound.chapter.path)}
            >
              Resume: {lastFound.chapter.title}{" "}
              <span aria-hidden="true">&rarr;</span>
            </button>
          ) : (
            allChapters[0] && (
              <button
                type="button"
                className="cover-primary"
                onClick={() => navigate(allChapters[0].path)}
              >
                Start Reading <span aria-hidden="true">&rarr;</span>
              </button>
            )
          )}
          <button
            type="button"
            className="cover-secondary"
            onClick={() => navigate("index", "all")}
          >
            Open Full Index
          </button>
          <button
            type="button"
            className="cover-secondary"
            onClick={openRandomChapter}
            title="Jump to a random chapter for active recall"
          >
            Surprise Me (Random)
          </button>
        </div>

        {/* Subject Cards Grid */}
        <section
          className="cover-section no-print"
          aria-label="Subjects overview"
        >
          <h2 className="cover-section-label">Subjects &amp; Sections</h2>
          <div className="cover-grid">
            {subjects.map((subject) => {
              const subjectQuizzes = subject.chapters.reduce(
                (s, ch) => s + getChapterMeta(ch).quizCount,
                0,
              );
              const subjProg = subject.chapters.reduce(
                (acc, ch) => {
                  const p = progressMap[ch.path];
                  if (!p) return acc;
                  return {
                    revealed: acc.revealed + p.revealed,
                    total: acc.total + p.total,
                  };
                },
                { revealed: 0, total: 0 },
              );
              const pct =
                subjProg.total > 0
                  ? Math.round((subjProg.revealed / subjProg.total) * 100)
                  : 0;

              return (
                <div key={subject.id} className="cover-card">
                  <button
                    type="button"
                    className="cover-card-head"
                    onClick={() => navigate("index", subject.id)}
                  >
                    <span className="cover-card-title">{subject.title}</span>
                    <span className="cover-card-count">
                      {subject.chapters.length} ch · {subjectQuizzes}Q
                    </span>
                  </button>

                  {subject.subParts.length > 0 && (
                    <div className="cover-subparts">
                      {subject.subParts.map((part) => (
                        <button
                          key={part.id}
                          type="button"
                          className="cover-subpart-pill"
                          onClick={() =>
                            part.chapters[0]
                              ? navigate(part.chapters[0].path)
                              : navigate("index", subject.id)
                          }
                          title={`Open ${part.title}`}
                        >
                          {part.title.replace(/ History$/i, "")}{" "}
                          <b>{part.chapters.length}</b>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="cover-card-foot">
                    <div className="cover-progress-track" aria-hidden="true">
                      <div
                        className="cover-progress-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="cover-progress-text">
                      {subjProg.total > 0 ? `${pct}% recalled` : "Ready"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Interactive Labs + Shortcuts Footer */}
        <footer className="cover-footer no-print">
          <div className="cover-labs">
            <span className="cover-labs-label">Interactive Labs:</span>
            <button
              type="button"
              className="cover-lab-pill is-featured"
              onClick={() => navigate("polity/article-game")}
            >
              ★ Articles, Parts &amp; Schedules Game
            </button>
            <button
              type="button"
              className="cover-lab-pill is-featured"
              onClick={() => navigate("history/train-lab")}
            >
              🚂 History Express Train Lab
            </button>
            {PRACTICE_SESSIONS.map((item) => (
              <button
                key={item.path}
                type="button"
                className="cover-lab-pill"
                onClick={() => navigate(item.path)}
              >
                {item.title}
              </button>
            ))}
          </div>

          <p className="cover-hints">
            Shortcuts: <kbd>&larr;</kbd> <kbd>&rarr;</kbd> turn sheets ·{" "}
            <kbd>R</kbd> Recall mode · <kbd>/</kbd> quick search
          </p>
        </footer>
      </div>
    </article>
  );
}
