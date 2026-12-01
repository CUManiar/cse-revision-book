import { useEffect, useMemo, useState } from "react";
import type { MatchPairItem } from "../lib/preparePage";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Interactive "Match the Pairs" drill parsed from `<section class="matcher">`.
 * Left column shows cues in order; right column shows shuffled answers.
 */
export default function MatchPairs({ items }: { items: MatchPairItem[] }) {
  const [seed, setSeed] = useState(0);
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [matched, setMatched] = useState<Record<number, boolean>>({});
  const [wrongPair, setWrongPair] = useState<[number, number] | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const rightOrder = useMemo(
    () => shuffle(items.map((_, idx) => idx)),
    [items, seed],
  );

  useEffect(() => {
    setSelectedLeft(null);
    setMatched({});
    setWrongPair(null);
    setMistakes(0);
    setFeedback(null);
  }, [items]);

  const matchedCount = Object.keys(matched).length;
  const allDone = items.length > 0 && matchedCount === items.length;

  const reset = () => {
    setSeed((s) => s + 1);
    setSelectedLeft(null);
    setMatched({});
    setWrongPair(null);
    setMistakes(0);
    setFeedback(null);
  };

  const handleRightClick = (rightItemIdx: number) => {
    if (matched[rightItemIdx]) return;
    if (selectedLeft === null) {
      setFeedback({
        ok: false,
        text: "Pick a cue on the left first, then tap its match on the right.",
      });
      return;
    }

    if (selectedLeft === rightItemIdx) {
      const nextMatched = { ...matched, [rightItemIdx]: true };
      setMatched(nextMatched);
      setSelectedLeft(null);
      setWrongPair(null);
      const item = items[rightItemIdx];
      setFeedback({
        ok: true,
        text: item.explain
          ? `${item.left} → ${item.right}: ${item.explain}`
          : `Matched: ${item.left} → ${item.right}`,
      });
    } else {
      setMistakes((m) => m + 1);
      setWrongPair([selectedLeft, rightItemIdx]);
      setFeedback({
        ok: false,
        text: `Not quite: "${items[selectedLeft].left}" does not match "${items[rightItemIdx].right}".`,
      });
    }
  };

  if (items.length === 0) return null;

  return (
    <div className="matcher-box no-print">
      <div className="matcher-bar">
        <span className="matcher-stat">
          Matched <b>{matchedCount}</b> / {items.length}
          {mistakes > 0 ? ` · ${mistakes} miss${mistakes > 1 ? "es" : ""}` : ""}
        </span>
        <button type="button" className="matcher-reset" onClick={reset}>
          {allDone ? "Play again" : "Shuffle"}
        </button>
      </div>

      <div className="matcher-grid">
        <div className="matcher-col" role="group" aria-label="Cues">
          {items.map((item, idx) => {
            const isMatched = !!matched[idx];
            const isSelected = selectedLeft === idx;
            const isWrong = wrongPair?.[0] === idx;
            return (
              <button
                key={`L-${idx}`}
                type="button"
                disabled={isMatched}
                onClick={() => {
                  setSelectedLeft(isSelected ? null : idx);
                  setWrongPair(null);
                }}
                className={[
                  "matcher-btn",
                  isMatched ? "is-matched" : "",
                  isSelected ? "is-selected" : "",
                  isWrong ? "is-wrong" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span className="matcher-idx">{idx + 1}.</span>
                <span>{item.left}</span>
              </button>
            );
          })}
        </div>

        <div className="matcher-col" role="group" aria-label="Matches">
          {rightOrder.map((origIdx) => {
            const item = items[origIdx];
            const isMatched = !!matched[origIdx];
            const isWrong = wrongPair?.[1] === origIdx;
            return (
              <button
                key={`R-${origIdx}`}
                type="button"
                disabled={isMatched}
                onClick={() => handleRightClick(origIdx)}
                className={[
                  "matcher-btn",
                  isMatched ? "is-matched" : "",
                  isWrong ? "is-wrong" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span>{item.right}</span>
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <p
          className={`matcher-feedback ${feedback.ok ? "is-ok" : "is-err"}`}
          aria-live="polite"
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
