import { BOOK_TITLE } from "../app/config";
import {
  allChapters,
  findChapter,
  getLastVisitedPath,
  subjects,
} from "../lib/library";
import { navigate } from "../lib/router";

/** Clean, minimal notebook cover: title plate, subject pills, and one clear entry point. */
export default function Cover() {
  const lastPath = getLastVisitedPath();
  const lastFound = lastPath ? findChapter(lastPath) : null;

  return (
    <article className="paper sheet cover-sheet">
      <div className="cover">
        <p className="cover-kicker">UPSC CIVIL SERVICES · GS PRELIMS</p>

        <header className="cover-heading">
          <h1 className="cover-title">{BOOK_TITLE}</h1>
          <div className="cover-rule" aria-hidden="true" />
          <p className="cover-sub">
            Active recall sheets, timelines, maps &amp; PYQ drills —{" "}
            {allChapters.length} chapters across {subjects.length} subjects.
          </p>
        </header>

        <nav className="cover-subjects no-print" aria-label="Browse by subject">
          {subjects.map((subject) => (
            <button
              key={subject.id}
              type="button"
              className="cover-subject-pill"
              onClick={() => navigate("index", subject.id)}
            >
              <span>{subject.title}</span>
              <b>{subject.chapters.length}</b>
            </button>
          ))}
        </nav>

        <div className="cover-actions no-print">
          {lastFound ? (
            <>
              <button
                type="button"
                className="cover-primary"
                onClick={() => navigate(lastFound.chapter.path)}
              >
                Resume: {lastFound.chapter.title}{" "}
                <span aria-hidden="true">&rarr;</span>
              </button>
              <button
                type="button"
                className="cover-secondary"
                onClick={() => navigate("index", "all")}
              >
                Open Index
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="cover-primary"
                onClick={() => navigate("index", "all")}
              >
                Open Index <span aria-hidden="true">&rarr;</span>
              </button>
              {allChapters[0] && (
                <button
                  type="button"
                  className="cover-secondary"
                  onClick={() => navigate(allChapters[0].path)}
                >
                  Start Ch. 1
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
