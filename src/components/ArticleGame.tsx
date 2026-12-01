import { useMemo, useState } from "react";
import {
  ARTICLE_CATEGORIES,
  ARTICLES_DATA,
  type ArticleCard,
  type ArticleCategory,
} from "../data/articles";
import { sequence } from "../lib/library";
import { navigate } from "../lib/router";
import SheetFrame from "./SheetFrame";

type GameMode = "art-to-prov" | "prov-to-art" | "mixed";

type Question = {
  card: ArticleCard;
  direction: "art-to-prov" | "prov-to-art";
  options: string[];
  answer: string;
};

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuestion(
  card: ArticleCard,
  pool: ArticleCard[],
  mode: GameMode,
): Question {
  const direction: "art-to-prov" | "prov-to-art" =
    mode === "mixed"
      ? Math.random() < 0.5
        ? "art-to-prov"
        : "prov-to-art"
      : mode;

  // Prefer distractors from the same category first for sharp UPSC discrimination
  const sameCat = shuffle(
    pool.filter(
      (c) => c.article !== card.article && c.category === card.category,
    ),
  );
  const otherCat = shuffle(
    ARTICLES_DATA.filter(
      (c) => c.article !== card.article && c.category !== card.category,
    ),
  );
  const distractors = [...sameCat, ...otherCat].slice(0, 3);

  const answer = direction === "art-to-prov" ? card.provision : card.article;
  const options = shuffle([
    answer,
    ...distractors.map((d) =>
      direction === "art-to-prov" ? d.provision : d.article,
    ),
  ]);

  return { card, direction, options, answer };
}

export default function ArticleGame() {
  const [category, setCategory] = useState<"all" | ArticleCategory>("all");
  const [mode, setMode] = useState<GameMode>("mixed");
  const [deckIdx, setDeckIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState({ correct: 0, attempted: 0, streak: 0 });
  const [missed, setMissed] = useState<ArticleCard[]>([]);
  const [drillMissed, setDrillMissed] = useState(false);

  const activePool = useMemo(() => {
    if (drillMissed && missed.length >= 4) return missed;
    if (category === "all") return ARTICLES_DATA;
    return ARTICLES_DATA.filter((a) => a.category === category);
  }, [category, drillMissed, missed]);

  const [deck, setDeck] = useState<ArticleCard[]>(() => shuffle(ARTICLES_DATA));

  const resetDeck = (
    nextCategory: "all" | ArticleCategory = category,
    useMissed = false,
  ) => {
    const base =
      useMissed && missed.length > 0
        ? missed
        : nextCategory === "all"
          ? ARTICLES_DATA
          : ARTICLES_DATA.filter((a) => a.category === nextCategory);
    setDeck(shuffle(base));
    setDeckIdx(0);
    setSelected(null);
  };

  const currentCard = deck[deckIdx % deck.length] ?? ARTICLES_DATA[0];

  const question = useMemo(
    () => buildQuestion(currentCard, activePool, mode),
    [currentCard, activePool, mode, deckIdx],
  );

  const onChoose = (opt: string) => {
    if (selected !== null) return;
    setSelected(opt);
    const ok = opt === question.answer;
    setScore((s) => ({
      correct: s.correct + (ok ? 1 : 0),
      attempted: s.attempted + 1,
      streak: ok ? s.streak + 1 : 0,
    }));
    if (!ok) {
      setMissed((m) =>
        m.some((x) => x.article === currentCard.article)
          ? m
          : [...m, currentCard],
      );
    } else if (drillMissed) {
      setMissed((m) => m.filter((x) => x.article !== currentCard.article));
    }
  };

  const onNext = () => {
    setSelected(null);
    if (deckIdx + 1 >= deck.length) {
      setDeck(shuffle(activePool));
      setDeckIdx(0);
    } else {
      setDeckIdx((i) => i + 1);
    }
  };

  return (
    <SheetFrame
      badge="Polity · Game"
      title="Constitution Article Game"
      pageNo={1}
      totalPages={sequence.length}
      headerRight={
        <span className="font-hand text-sm font-bold text-slate-700">
          {ARTICLES_DATA.length} key Articles
        </span>
      }
    >
      <div className="space-y-4 font-hand">
        {/* Controls: Mode + Category + Stats */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-300 bg-[#fffdf7] p-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Game direction"
          >
            {(
              [
                ["mixed", "Mixed"],
                ["art-to-prov", "Article → Provision"],
                ["prov-to-art", "Provision → Article"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  setSelected(null);
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition sm:text-sm ${
                  mode === id
                    ? "border-blue-800 bg-blue-700 text-white"
                    : "border-stone-300 bg-white text-slate-800 hover:bg-orange-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold sm:text-sm">
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-900">
              Score: {score.correct}/{score.attempted}
            </span>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
              Streak: {score.streak}
            </span>
            {missed.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const next = !drillMissed;
                  setDrillMissed(next);
                  resetDeck(category, next);
                }}
                className={`rounded-full border px-2.5 py-0.5 transition ${
                  drillMissed
                    ? "border-red-700 bg-red-600 text-white"
                    : "border-red-300 bg-red-50 text-red-900 hover:bg-red-100"
                }`}
              >
                {drillMissed
                  ? "All Articles"
                  : `Retry Missed (${missed.length})`}
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setDrillMissed(false);
              setCategory("all");
              resetDeck("all", false);
            }}
            className={`rounded-full border px-2.5 py-0.5 text-xs font-bold transition ${
              category === "all" && !drillMissed
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-stone-300 bg-white text-slate-700 hover:bg-orange-100"
            }`}
          >
            All ({ARTICLES_DATA.length})
          </button>
          {ARTICLE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setDrillMissed(false);
                setCategory(cat);
                resetDeck(cat, false);
              }}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-bold transition ${
                category === cat && !drillMissed
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-stone-300 bg-white text-slate-700 hover:bg-orange-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Question Card */}
        <div className="rounded-2xl border-2 border-slate-800 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
            <span>
              {question.direction === "art-to-prov"
                ? "Identify the Constitutional Provision"
                : "Identify the Article Number"}
            </span>
            <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-900">
              {currentCard.category}
            </span>
          </div>

          <h2 className="mb-4 font-marker text-2xl font-bold text-slate-900 sm:text-3xl">
            {question.direction === "art-to-prov"
              ? currentCard.article
              : currentCard.provision}
          </h2>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {question.options.map((opt) => {
              const isCorrect = opt === question.answer;
              const isPicked = opt === selected;
              let cls =
                "border-stone-300 bg-[#fffdf7] text-slate-800 hover:border-blue-600 hover:bg-blue-50/60";
              if (selected !== null) {
                if (isCorrect) {
                  cls =
                    "border-emerald-600 bg-emerald-50 text-emerald-950 font-bold";
                } else if (isPicked) {
                  cls = "border-red-600 bg-red-50 text-red-900";
                } else {
                  cls = "border-stone-200 bg-stone-50 text-stone-400";
                }
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selected !== null}
                  onClick={() => onChoose(opt)}
                  className={`rounded-xl border-2 px-3.5 py-2.5 text-left text-sm transition sm:text-base ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/80 px-3.5 py-2.5">
              <div className="text-sm text-slate-800">
                <b className="text-amber-950">{currentCard.article}</b> ·{" "}
                {currentCard.provision}
                <div className="text-xs font-bold text-blue-900">
                  Hook: {currentCard.hook}
                </div>
              </div>
              <button
                type="button"
                onClick={onNext}
                className="shrink-0 rounded-lg border-2 border-slate-900 bg-slate-900 px-4 py-1.5 text-sm font-bold text-white transition hover:bg-blue-800"
              >
                Next Article →
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 text-xs text-stone-600">
          <button
            type="button"
            onClick={() => navigate("index", "polity")}
            className="font-bold text-blue-800 underline underline-offset-4 hover:text-blue-950"
          >
            ← Back to Polity Index
          </button>
          <span>
            Card {(deckIdx % deck.length) + 1} of {deck.length}
          </span>
        </div>
      </div>
    </SheetFrame>
  );
}
