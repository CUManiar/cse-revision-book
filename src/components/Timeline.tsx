import { useMemo, useState } from "react";
import type { TimelineItem } from "../lib/preparePage";

function shuffleIndices(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Interactive chronological timeline:
 * - Explore mode: visual horizontal/vertical spine with clickable era nodes,
 *   keyboard/stepper navigation, and a spotlight detail card (respects Recall mode).
 * - Order Drill mode: shuffle the eras and click them in chronological order (oldest -> newest).
 */
export default function Timeline({
  items,
  recall,
}: {
  items: TimelineItem[];
  recall: boolean;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [mode, setMode] = useState<"explore" | "drill">("explore");
  const [revealedCard, setRevealedCard] = useState(false);

  // Drill state
  const [shuffled, setShuffled] = useState<number[]>(() =>
    shuffleIndices(items.length),
  );
  const [nextExpected, setNextExpected] = useState(0);
  const [wrongPick, setWrongPick] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const active = items[activeIdx] ?? items[0];

  const selectEra = (idx: number) => {
    setActiveIdx(idx);
    setRevealedCard(false);
  };

  const startDrill = () => {
    setShuffled(shuffleIndices(items.length));
    setNextExpected(0);
    setWrongPick(null);
    setMistakes(0);
    setMode("drill");
  };

  const handleDrillPick = (originalIdx: number) => {
    if (originalIdx < nextExpected) return;
    if (originalIdx === nextExpected) {
      setWrongPick(null);
      setNextExpected((n) => n + 1);
    } else {
      setWrongPick(originalIdx);
      setMistakes((m) => m + 1);
    }
  };

  const drillDone = nextExpected >= items.length;
  const progressPct = useMemo(
    () =>
      items.length > 0 ? Math.round(((activeIdx + 1) / items.length) * 100) : 0,
    [activeIdx, items.length],
  );

  if (!active) return null;

  return (
    <div className="tl-box no-print">
      <div className="tl-toolbar">
        <div className="tl-tabs" role="tablist" aria-label="Timeline mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "explore"}
            onClick={() => setMode("explore")}
          >
            Explore Eras
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "drill"}
            onClick={startDrill}
          >
            Order Drill
          </button>
        </div>

        {mode === "explore" ? (
          <div className="tl-stepper">
            <button
              type="button"
              onClick={() => selectEra(Math.max(0, activeIdx - 1))}
              disabled={activeIdx === 0}
              aria-label="Previous era"
            >
              ← Prev
            </button>
            <span className="tl-step-count">
              {activeIdx + 1} / {items.length}
            </span>
            <button
              type="button"
              onClick={() =>
                selectEra(Math.min(items.length - 1, activeIdx + 1))
              }
              disabled={activeIdx >= items.length - 1}
              aria-label="Next era"
            >
              Next →
            </button>
          </div>
        ) : (
          <div className="tl-drill-status">
            <span>
              Placed: <b>{nextExpected}</b> / {items.length}
            </span>
            {mistakes > 0 && (
              <span className="tl-mistakes">Mistakes: {mistakes}</span>
            )}
            <button type="button" className="tl-reset-btn" onClick={startDrill}>
              Reshuffle
            </button>
          </div>
        )}
      </div>

      {mode === "explore" ? (
        <>
          {/* Visual Timeline Track */}
          <div
            className="tl-track-wrap"
            role="region"
            aria-label="Chronological axis"
          >
            <div className="tl-track-line" aria-hidden="true">
              <span
                className="tl-track-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <ol className="tl-nodes">
              {items.map((item, idx) => {
                const isActive = idx === activeIdx;
                const isPast = idx < activeIdx;
                return (
                  <li key={`${item.date}-${idx}`} className="tl-node-item">
                    <button
                      type="button"
                      onClick={() => selectEra(idx)}
                      aria-current={isActive ? "step" : undefined}
                      className={`tl-node-btn ${isActive ? "is-active" : ""} ${isPast ? "is-past" : ""}`}
                    >
                      <span className="tl-node-dot" aria-hidden="true" />
                      <span className="tl-node-date">{item.date}</span>
                      <span className="tl-node-title">{item.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Spotlight Detail Card */}
          <div className="tl-card" aria-live="polite">
            <div className="tl-card-head">
              <span className="tl-card-date">{active.date}</span>
              {active.tag && <span className="tl-card-tag">{active.tag}</span>}
            </div>
            <h3
              className={`tl-card-title ${recall && !revealedCard ? "tl-blurred" : ""}`}
              onClick={() => recall && setRevealedCard((v) => !v)}
            >
              {active.title}
            </h3>
            {active.details.length > 0 && (
              <ul
                className={`tl-card-details ${recall && !revealedCard ? "tl-blurred" : ""}`}
                onClick={() => recall && setRevealedCard((v) => !v)}
              >
                {active.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
            {recall && (
              <button
                type="button"
                className="tl-reveal-btn"
                onClick={() => setRevealedCard((v) => !v)}
              >
                {revealedCard ? "Hide details" : "Tap to reveal details"}
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="tl-drill">
          <p className="tl-drill-prompt">
            {drillDone
              ? mistakes === 0
                ? "Perfect! You ordered every phase from oldest to newest with zero mistakes."
                : `Completed with ${mistakes} mistake${mistakes === 1 ? "" : "s"}. Try again to hit 0!`
              : `Click the next era in chronological order (step ${nextExpected + 1} of ${items.length}):`}
          </p>

          {/* Placed timeline slots */}
          {nextExpected > 0 && (
            <ol className="tl-drill-placed">
              {items.slice(0, nextExpected).map((item, idx) => (
                <li key={idx}>
                  <b>{item.date}</b>
                  <span>{item.title}</span>
                </li>
              ))}
            </ol>
          )}

          {/* Remaining shuffled choices */}
          {!drillDone && (
            <div className="tl-drill-pool">
              {shuffled
                .filter((origIdx) => origIdx >= nextExpected)
                .map((origIdx) => {
                  const item = items[origIdx];
                  const isWrong = wrongPick === origIdx;
                  return (
                    <button
                      key={origIdx}
                      type="button"
                      onClick={() => handleDrillPick(origIdx)}
                      className={`tl-drill-chip ${isWrong ? "is-wrong" : ""}`}
                    >
                      <span className="tl-drill-chip-title">{item.title}</span>
                      {item.details[0] && (
                        <span className="tl-drill-chip-sub">
                          {item.details[0]}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
