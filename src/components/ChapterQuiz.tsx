import { useEffect, useState } from "react";
import type { ExerciseItem } from "../lib/preparePage";

/**
 * End-of-chapter multiple-choice quiz, rendered from the questions in the
 * chapter's own HTML (`section.exercise`). One question at a time, with
 * immediate feedback and a short explanation.
 */
function InteractiveQuiz({ items }: { items: ExerciseItem[] }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [missed, setMissed] = useState<number[]>([]);

  const current = items[index];
  const answered = picked !== null;

  // A new chapter means new questions: start clean.
  useEffect(() => {
    setIndex(0);
    setPicked(null);
    setScore(0);
    setDone(false);
    setMissed([]);
  }, [items]);

  if (!current) return null;

  const choose = (option: string) => {
    if (answered) return;
    setPicked(option);
    if (option === current.answer) setScore((s) => s + 1);
    else setMissed((m) => [...m, index]);
  };

  const next = () => {
    if (index + 1 >= items.length) setDone(true);
    else {
      setIndex(index + 1);
      setPicked(null);
    }
  };

  const restart = () => {
    setIndex(0);
    setPicked(null);
    setScore(0);
    setDone(false);
    setMissed([]);
  };

  if (done) {
    const percent = Math.round((score / items.length) * 100);
    return (
      <div className="ex-result" aria-live="polite">
        <p className="ex-kicker">Your score</p>
        <strong>
          {score} / {items.length}
        </strong>
        <p>
          {percent === 100
            ? "Full marks. Revisit the sheet once at the end of the week."
            : percent >= 70
              ? "Solid. Re-read the sections behind the questions you missed."
              : "Go back to the comparison table and the must-know lines, then retry."}
        </p>
        {missed.length > 0 && (
          <details className="ex-missed">
            <summary>
              Review {missed.length} missed question
              {missed.length > 1 ? "s" : ""}
            </summary>
            <ol>
              {missed.map((i) => (
                <li key={i}>
                  <b>{items[i].question}</b>
                  <span>{items[i].answer}</span>
                  {items[i].explain && <em>{items[i].explain}</em>}
                </li>
              ))}
            </ol>
          </details>
        )}
        <button type="button" className="ex-primary" onClick={restart}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="ex" aria-live="polite">
      <div className="ex-top">
        <span className="ex-count">
          Question {index + 1} of {items.length}
        </span>
        <span className="ex-score">{score} correct</span>
      </div>
      <div className="ex-progress">
        <span
          style={{
            width: `${((index + (answered ? 1 : 0)) / items.length) * 100}%`,
          }}
        />
      </div>

      <p className="ex-question">{current.question}</p>

      <div className="ex-options" role="group" aria-label="Answer options">
        {current.options.map((option) => {
          const state = !answered
            ? ""
            : option === current.answer
              ? "ex-right"
              : option === picked
                ? "ex-wrong"
                : "ex-mute";
          return (
            <button
              key={option}
              type="button"
              disabled={answered}
              className={state}
              onClick={() => choose(option)}
            >
              {option}
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          className={`ex-feedback ${picked === current.answer ? "ex-good" : "ex-bad"}`}
        >
          <strong>
            {picked === current.answer
              ? "Correct."
              : `Answer: ${current.answer}`}
          </strong>
          {current.explain && <p>{current.explain}</p>}
          <button type="button" className="ex-primary" onClick={next}>
            {index + 1 === items.length ? "See score" : "Next question"} →
          </button>
        </div>
      )}
    </div>
  );
}

export default function ChapterQuiz({ items }: { items: ExerciseItem[] }) {
  return (
    <>
      <div className="exercise-screen no-print">
        <InteractiveQuiz items={items} />
      </div>
      <div className="exercise-print">
        <h3>Practice questions</h3>
        <ol className="print-questions">
          {items.map((item, index) => (
            <li key={`${index}-${item.question}`}>
              <strong>
                {index + 1}. {item.question}
              </strong>
              <ul>
                {item.options.map((option, optionIndex) => (
                  <li key={option}>
                    {String.fromCharCode(65 + optionIndex)}. {option}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <h3>Answer key</h3>
        <ol className="print-answers">
          {items.map((item, index) => (
            <li key={`${index}-answer`}>
              <b>
                {index + 1}.{" "}
                {String.fromCharCode(65 + item.options.indexOf(item.answer))}:{" "}
                {item.answer}.
              </b>
              {item.explain && <span> {item.explain}</span>}
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
