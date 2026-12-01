import { useEffect, useState } from "react";
import type { TrapDrillItem } from "../lib/preparePage";

/**
 * Interactive "UPSC Statement Trap" drill parsed from `<section class="trap-drill">`.
 * Users classify each statement as True or Trap and immediately get the explanation.
 */
export default function TrapDrill({ items }: { items: TrapDrillItem[] }) {
  const [answers, setAnswers] = useState<Record<number, "true" | "trap">>({});

  useEffect(() => {
    setAnswers({});
  }, [items]);

  if (items.length === 0) return null;

  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.entries(answers).filter(
    ([idx, choice]) => items[Number(idx)]?.verdict === choice,
  ).length;

  return (
    <div className="trap-box no-print">
      <div className="trap-bar">
        <span className="trap-stat">
          Checked <b>{answeredCount}</b> / {items.length}
          {answeredCount > 0 ? ` · ${correctCount} correct` : ""}
        </span>
        {answeredCount > 0 && (
          <button
            type="button"
            className="trap-reset"
            onClick={() => setAnswers({})}
          >
            Reset
          </button>
        )}
      </div>

      <ol className="trap-list">
        {items.map((item, idx) => {
          const picked = answers[idx];
          const isRight = picked !== undefined && picked === item.verdict;
          const isWrong = picked !== undefined && picked !== item.verdict;
          return (
            <li
              key={idx}
              className={[
                "trap-item",
                isRight ? "is-right" : "",
                isWrong ? "is-wrong" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className="trap-row">
                <p className="trap-statement">{item.statement}</p>
                <div className="trap-actions">
                  {(["true", "trap"] as const).map((choice) => {
                    const active = picked === choice;
                    const label = choice === "true" ? "True" : "Trap";
                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={picked !== undefined}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [idx]: choice }))
                        }
                        className={[
                          "trap-btn",
                          active ? "is-picked" : "",
                          picked !== undefined && item.verdict === choice
                            ? "is-answer"
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
              {picked !== undefined && (
                <p className="trap-explain" aria-live="polite">
                  <b>
                    {isRight
                      ? `Correct (${item.verdict === "true" ? "True" : "Trap"})`
                      : `Actually ${item.verdict === "true" ? "True" : "a Trap"}`}
                    :
                  </b>{" "}
                  {item.explain}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
