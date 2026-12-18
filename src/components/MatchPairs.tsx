import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { MatchPairItem } from "../lib/preparePage";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type ArrowLine = {
  idx: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isLatest: boolean;
};

function buildDistractorText(items: MatchPairItem[]): string {
  const existing = new Set(items.map((i) => i.right.trim().toLowerCase()));
  const first = items[0]?.right ?? "None of the above";

  // 1. Try shifting a numeric token (Article / Year / Amendment) by +1 or +2
  const numMatch = first.match(/\b(\d{2,4})\b/);
  if (numMatch) {
    const n = Number(numMatch[1]);
    for (const delta of [1, 2, -1]) {
      const candidate = first.replace(numMatch[1], String(n + delta));
      if (!existing.has(candidate.trim().toLowerCase())) {
        return candidate;
      }
    }
  }

  // 2. Try recombining halves of two different right-side options
  if (items.length >= 2) {
    const seps = [" — ", " · ", ": ", " (", ", "];
    for (const sep of seps) {
      const aParts = items[0].right.split(sep);
      const bParts = items[1].right.split(sep);
      if (aParts.length > 1 && bParts.length > 1) {
        const candidate = `${aParts[0]}${sep}${bParts.slice(1).join(sep)}`;
        if (!existing.has(candidate.trim().toLowerCase())) {
          return candidate;
        }
      }
    }
  }

  // 3. Clean fallback that is never identical to any real right option
  const fallback = `${first} (Reserve)`;
  return existing.has(fallback.toLowerCase()) ? `${first} (Alt)` : fallback;
}

/**
 * Interactive "Match the Pairs" drill parsed from `<section class="matcher">`.
 * Left column shows cues in order; right column shows shuffled answers + 1 extra distractor
 * so the final remaining cue always has at least two choices.
 */
export default function MatchPairs({ items }: { items: MatchPairItem[] }) {
  const arrowId = useId();
  const [seed, setSeed] = useState(0);
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [matched, setMatched] = useState<Record<number, boolean>>({});
  const [lastMatchedIdx, setLastMatchedIdx] = useState<number | null>(null);
  const [wrongPair, setWrongPair] = useState<[number, number] | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [arrows, setArrows] = useState<ArrowLine[]>([]);

  const gridRef = useRef<HTMLDivElement>(null);
  const leftRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rightRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const decoyText = useMemo(() => buildDistractorText(items), [items]);
  const rightChoices = useMemo(() => {
    const base = items.map((item, idx) => ({
      origIdx: idx,
      text: item.right,
      isDecoy: false,
    }));
    if (items.length >= 2) {
      base.push({ origIdx: items.length, text: decoyText, isDecoy: true });
    }
    return base;
  }, [items, decoyText]);

  const rightOrder = useMemo(
    () => shuffle(rightChoices.map((_, idx) => idx)),
    [rightChoices, seed],
  );

  useEffect(() => {
    setSelectedLeft(null);
    setMatched({});
    setLastMatchedIdx(null);
    setWrongPair(null);
    setMistakes(0);
    setFeedback(null);
    setArrows([]);
  }, [items]);

  const computeArrows = useCallback(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const gridRect = grid.getBoundingClientRect();
    const lines: ArrowLine[] = [];

    for (let idx = 0; idx < items.length; idx++) {
      if (!matched[idx]) continue;
      const leftEl = leftRefs.current[idx];
      const rightEl = rightRefs.current[idx];
      if (!leftEl || !rightEl) continue;

      const lRect = leftEl.getBoundingClientRect();
      const rRect = rightEl.getBoundingClientRect();
      lines.push({
        idx,
        x1: lRect.right - gridRect.left + 2,
        y1: lRect.top + lRect.height / 2 - gridRect.top,
        x2: rRect.left - gridRect.left - 6,
        y2: rRect.top + rRect.height / 2 - gridRect.top,
        isLatest: idx === lastMatchedIdx,
      });
    }
    setArrows(lines);
  }, [items.length, matched, lastMatchedIdx]);

  useLayoutEffect(() => {
    computeArrows();
  }, [computeArrows, rightOrder]);

  useEffect(() => {
    window.addEventListener("resize", computeArrows);
    return () => window.removeEventListener("resize", computeArrows);
  }, [computeArrows]);

  const matchedCount = Object.keys(matched).length;
  const allDone = items.length > 0 && matchedCount === items.length;

  const reset = () => {
    setSeed((s) => s + 1);
    setSelectedLeft(null);
    setMatched({});
    setLastMatchedIdx(null);
    setWrongPair(null);
    setMistakes(0);
    setFeedback(null);
    setArrows([]);
  };

  const handleRightClick = (choiceIdx: number) => {
    const choice = rightChoices[choiceIdx];
    if (!choice) return;
    if (!choice.isDecoy && matched[choice.origIdx]) return;
    if (selectedLeft === null) {
      setFeedback({
        ok: false,
        text: "Pick a cue on the left first, then tap its match on the right.",
      });
      return;
    }

    if (!choice.isDecoy && selectedLeft === choice.origIdx) {
      const nextMatched = { ...matched, [choice.origIdx]: true };
      setMatched(nextMatched);
      setLastMatchedIdx(choice.origIdx);
      setSelectedLeft(null);
      setWrongPair(null);
      const item = items[choice.origIdx];
      setFeedback({
        ok: true,
        text: item.explain
          ? `${item.left} → ${item.right}: ${item.explain}`
          : `Matched: ${item.left} → ${item.right}`,
      });
    } else {
      setMistakes((m) => m + 1);
      setWrongPair([selectedLeft, choiceIdx]);
      setFeedback({
        ok: false,
        text: `Not quite: "${items[selectedLeft].left}" does not match "${choice.text}".`,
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

      <div ref={gridRef} className="matcher-grid">
        {arrows.length > 0 && (
          <svg className="matcher-arrows" aria-hidden="true">
            <defs>
              <marker
                id={`${arrowId}-active`}
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="0"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#15803d" />
              </marker>
              <marker
                id={`${arrowId}-dim`}
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="0"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#15803d" opacity="0.45" />
              </marker>
            </defs>
            {arrows.map((line) => {
              const span = line.x2 - line.x1;
              const laneOffset = ((line.idx % 4) - 1.5) * 4;
              const c1x = line.x1 + span * 0.45 + laneOffset;
              const c2x = line.x2 - span * 0.45 + laneOffset;
              const d = `M ${line.x1} ${line.y1} C ${c1x} ${line.y1}, ${c2x} ${line.y2}, ${line.x2} ${line.y2}`;
              return (
                <g key={line.idx}>
                  <circle
                    cx={line.x1}
                    cy={line.y1}
                    r={line.isLatest ? 2.8 : 2}
                    fill="#15803d"
                    fillOpacity={line.isLatest ? 0.95 : 0.4}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke="#15803d"
                    strokeLinecap="round"
                    strokeWidth={line.isLatest ? 2.25 : 1.4}
                    strokeOpacity={line.isLatest ? 0.95 : 0.35}
                    markerEnd={`url(#${arrowId}-${line.isLatest ? "active" : "dim"})`}
                  />
                </g>
              );
            })}
          </svg>
        )}

        <div className="matcher-col" role="group" aria-label="Cues">
          {items.map((item, idx) => {
            const isMatched = !!matched[idx];
            const isSelected = selectedLeft === idx;
            const isWrong = wrongPair?.[0] === idx;
            return (
              <button
                key={`L-${idx}`}
                ref={(el) => {
                  leftRefs.current[idx] = el;
                }}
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
          {rightOrder.map((choiceIdx) => {
            const choice = rightChoices[choiceIdx];
            const isMatched = !choice.isDecoy && !!matched[choice.origIdx];
            const isWrong = wrongPair?.[1] === choiceIdx;
            return (
              <button
                key={`R-${choiceIdx}`}
                ref={(el) => {
                  if (!choice.isDecoy) {
                    rightRefs.current[choice.origIdx] = el;
                  }
                }}
                type="button"
                disabled={isMatched}
                onClick={() => handleRightClick(choiceIdx)}
                className={[
                  "matcher-btn",
                  isMatched ? "is-matched" : "",
                  isWrong ? "is-wrong" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {isMatched && (
                  <span className="matcher-idx">{choice.origIdx + 1} →</span>
                )}
                <span>{choice.text}</span>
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
