import { useEffect, useMemo, useState } from "react";
import type { MapSite } from "../../lib/preparePage";

/** identify: clue → name the site. locate: name → find its pin on the map. */
export type QuizKind = "identify" | "locate";
export type QuizRun = { index: number; answerId: string | null; score: number };

export default function MapQuiz({
  kind,
  sites,
  questions,
  run,
  onAnswer,
  onNext,
  onRestart,
  onExplore,
}: {
  kind: QuizKind;
  /** Every site on the map; wrong options are drawn from these. */
  sites: MapSite[];
  questions: MapSite[];
  run: QuizRun;
  onAnswer: (siteId: string) => void;
  onNext: () => void;
  onRestart: () => void;
  onExplore: () => void;
}) {
  const question = questions[run.index];
  const answered = run.answerId !== null;
  const [hint, setHint] = useState(false);

  useEffect(() => setHint(false), [run.index, kind]);

  // Wrong options come from the same state first, then the same group, so the
  // question tests real discrimination. The right answer's slot rotates.
  const options = useMemo(() => {
    if (!question || kind !== "identify") return [];
    const pool = sites.filter((site) => site.id !== question.id);
    const rank = (site: MapSite) =>
      site.region === question.region
        ? 0
        : site.group === question.group
          ? 1
          : 2;
    const others = pool
      .map((site, i) => ({ site, spin: (i + run.index * 7) % pool.length }))
      .sort((a, b) => rank(a.site) - rank(b.site) || a.spin - b.spin)
      .slice(0, Math.min(3, pool.length))
      .map((entry) => entry.site);
    const result = [...others];
    result.splice(run.index % (result.length + 1), 0, question);
    return result;
  }, [question, sites, run.index, kind]);

  if (!question) {
    const perfect = run.score === questions.length;
    return (
      <div className="map-quiz no-print" aria-live="polite">
        <div className="quiz-result">
          <span className="map-panel-label">
            {kind === "identify" ? "Identify" : "Locate"} · finished
          </span>
          <strong>
            {run.score} / {questions.length}
          </strong>
          <p>
            {perfect
              ? kind === "identify"
                ? "Every clue matched. Try Locate to test the positions."
                : "You can place every site on the map."
              : "Go back to Explore, step through the sites you missed, then try again."}
          </p>
          <div className="quiz-actions">
            <button type="button" onClick={onRestart}>
              Try again
            </button>
            <button
              type="button"
              className="quiz-secondary"
              onClick={onExplore}
            >
              Back to Explore
            </button>
          </div>
        </div>
      </div>
    );
  }

  const picked = answered
    ? sites.find((site) => site.id === run.answerId)
    : undefined;
  const correct = run.answerId === question.id;

  return (
    <div className="map-quiz no-print" aria-live="polite">
      <div className="map-panel-label">
        {kind === "identify" ? "Identify the site" : "Find it on the map"} ·{" "}
        {run.index + 1} / {questions.length}
      </div>
      <div className="quiz-progress">
        <span
          style={{
            width: `${((run.index + (answered ? 1 : 0)) / questions.length) * 100}%`,
          }}
        />
      </div>

      {kind === "identify" ? (
        <>
          <h3 className="quiz-clue">{question.clue}</h3>
          <p className="quiz-help">Choose a name, or tap its pin on the map.</p>
          <div className="quiz-choices">
            {options.map((site) => (
              <button
                key={site.id}
                type="button"
                disabled={answered}
                className={
                  !answered
                    ? ""
                    : site.id === question.id
                      ? "quiz-right"
                      : site.id === run.answerId
                        ? "quiz-wrong"
                        : "quiz-mute"
                }
                onClick={() => onAnswer(site.id)}
              >
                {site.name}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="quiz-help">Tap the pin for</p>
          <h3 className="quiz-target">{question.name}</h3>
          <p className="quiz-help">
            Use + to zoom in where pins are close together.
          </p>
          {!answered &&
            (hint ? (
              <p className="quiz-hint">Hint: {question.region}</p>
            ) : (
              <button
                type="button"
                className="quiz-hint-button"
                onClick={() => setHint(true)}
              >
                Show a hint
              </button>
            ))}
        </>
      )}

      {answered && (
        <div className={`quiz-feedback ${correct ? "" : "is-wrong"}`}>
          <strong>
            {correct ? "Correct." : "Not quite."} {question.name} ·{" "}
            {question.region}
          </strong>
          {!correct && picked && kind === "locate" && (
            <p className="quiz-picked">You tapped {picked.name}.</p>
          )}
          <p>{question.importance}</p>
          {question.confuse && (
            <p className="quiz-confuse">Do not confuse: {question.confuse}</p>
          )}
          <button type="button" onClick={onNext}>
            {run.index + 1 === questions.length ? "See result" : "Next"} →
          </button>
        </div>
      )}
    </div>
  );
}
