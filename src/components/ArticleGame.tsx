import { useMemo, useState } from "react";
import {
  ARTICLE_CATEGORIES,
  ARTICLES_DATA,
  PARTS_DATA,
  SCHEDULES_DATA,
  type ArticleCategory,
} from "../data/articles";
import { sequence } from "../lib/library";
import { navigate } from "../lib/router";
import SheetFrame from "./SheetFrame";

type ItemKind = "article" | "part" | "schedule";
type TopicFilter = "all" | ItemKind;
type GameMode = "num-to-prov" | "prov-to-num" | "mixed";

type UnifiedCard = {
  id: string;
  kind: ItemKind;
  label: string;
  provision: string;
  badge: string;
  hook: string;
  category?: ArticleCategory;
};

const ALL_CARDS: UnifiedCard[] = [
  ...ARTICLES_DATA.map((a) => ({
    id: `article:${a.article}`,
    kind: "article" as const,
    label: a.article,
    provision: a.provision,
    badge: a.category,
    hook: a.hook,
    category: a.category,
  })),
  ...PARTS_DATA.map((p) => ({
    id: `part:${p.part}`,
    kind: "part" as const,
    label: p.part,
    provision: p.provision,
    badge: p.articles,
    hook: p.hook,
  })),
  ...SCHEDULES_DATA.map((s) => ({
    id: `schedule:${s.schedule}`,
    kind: "schedule" as const,
    label: s.schedule,
    provision: s.provision,
    badge: s.details,
    hook: s.hook,
  })),
];

type Question = {
  card: UnifiedCard;
  direction: "num-to-prov" | "prov-to-num";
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
  card: UnifiedCard,
  pool: UnifiedCard[],
  mode: GameMode,
): Question {
  const direction: "num-to-prov" | "prov-to-num" =
    mode === "mixed"
      ? Math.random() < 0.5
        ? "num-to-prov"
        : "prov-to-num"
      : mode;

  // Always pick distractors of the SAME kind (Article vs Part vs Schedule)
  const sameKindInPool = shuffle(
    pool.filter((c) => c.id !== card.id && c.kind === card.kind),
  );
  const sameCategory =
    card.kind === "article"
      ? sameKindInPool.filter((c) => c.category === card.category)
      : sameKindInPool;
  const otherInPool =
    card.kind === "article"
      ? sameKindInPool.filter((c) => c.category !== card.category)
      : [];
  const fallbackSameKind = shuffle(
    ALL_CARDS.filter(
      (c) =>
        c.id !== card.id &&
        c.kind === card.kind &&
        !sameKindInPool.some((p) => p.id === c.id),
    ),
  );

  const distractors = [
    ...sameCategory,
    ...otherInPool,
    ...fallbackSameKind,
  ].slice(0, 3);

  const answer = direction === "num-to-prov" ? card.provision : card.label;
  const options = shuffle([
    answer,
    ...distractors.map((d) =>
      direction === "num-to-prov" ? d.provision : d.label,
    ),
  ]);

  return { card, direction, options, answer };
}

function getPool(
  topic: TopicFilter,
  articleCategory: "all" | ArticleCategory,
): UnifiedCard[] {
  if (topic === "all") return ALL_CARDS;
  if (topic === "part") return ALL_CARDS.filter((c) => c.kind === "part");
  if (topic === "schedule") {
    return ALL_CARDS.filter((c) => c.kind === "schedule");
  }
  if (articleCategory === "all") {
    return ALL_CARDS.filter((c) => c.kind === "article");
  }
  return ALL_CARDS.filter(
    (c) => c.kind === "article" && c.category === articleCategory,
  );
}

const KIND_META: Record<
  ItemKind,
  { tag: string; promptToProv: string; promptToNum: string }
> = {
  article: {
    tag: "Article",
    promptToProv: "Identify the Constitutional Provision",
    promptToNum: "Identify the Article Number",
  },
  part: {
    tag: "Part",
    promptToProv: "Identify what this Part covers",
    promptToNum: "Identify the Part Number",
  },
  schedule: {
    tag: "Schedule",
    promptToProv: "Identify what this Schedule covers",
    promptToNum: "Identify the Schedule Number",
  },
};

export default function ArticleGame() {
  const [topic, setTopic] = useState<TopicFilter>("all");
  const [articleCategory, setArticleCategory] = useState<
    "all" | ArticleCategory
  >("all");
  const [mode, setMode] = useState<GameMode>("mixed");
  const [deckIdx, setDeckIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState({ correct: 0, attempted: 0, streak: 0 });
  const [missed, setMissed] = useState<UnifiedCard[]>([]);
  const [drillMissed, setDrillMissed] = useState(false);

  const activePool = useMemo(() => {
    if (drillMissed && missed.length > 0) return missed;
    return getPool(topic, articleCategory);
  }, [topic, articleCategory, drillMissed, missed]);

  const [deck, setDeck] = useState<UnifiedCard[]>(() => shuffle(ALL_CARDS));

  const resetDeck = (
    nextTopic: TopicFilter = topic,
    nextCategory: "all" | ArticleCategory = articleCategory,
    useMissed = false,
  ) => {
    const base =
      useMissed && missed.length > 0
        ? missed
        : getPool(nextTopic, nextCategory);
    setDeck(shuffle(base));
    setDeckIdx(0);
    setSelected(null);
  };

  const currentCard = deck[deckIdx % deck.length] ?? ALL_CARDS[0];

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
        m.some((x) => x.id === currentCard.id) ? m : [...m, currentCard],
      );
    } else if (drillMissed) {
      setMissed((m) => m.filter((x) => x.id !== currentCard.id));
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

  const meta = KIND_META[currentCard.kind];

  return (
    <SheetFrame
      badge="Polity · Game"
      title="Articles, Parts & Schedules Game"
      pageNo={1}
      totalPages={sequence.length}
      headerRight={
        <span className="font-hand text-sm font-bold text-slate-700">
          {ARTICLES_DATA.length} Articles · {PARTS_DATA.length} Parts ·{" "}
          {SCHEDULES_DATA.length} Schedules
        </span>
      }
    >
      <div className="space-y-4 font-hand">
        {/* Topic Tabs + Stats */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-300 bg-[#fffdf7] p-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Topic filter"
          >
            {(
              [
                ["all", `All (${ALL_CARDS.length})`],
                ["article", `Articles (${ARTICLES_DATA.length})`],
                ["part", `Parts (${PARTS_DATA.length})`],
                ["schedule", `Schedules (${SCHEDULES_DATA.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={topic === id && !drillMissed}
                onClick={() => {
                  setDrillMissed(false);
                  setTopic(id);
                  resetDeck(id, articleCategory, false);
                }}
                className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-bold transition sm:text-sm ${
                  topic === id && !drillMissed
                    ? "border-slate-900 bg-slate-900 text-white"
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
                aria-pressed={drillMissed}
                onClick={() => {
                  const next = !drillMissed;
                  setDrillMissed(next);
                  resetDeck(topic, articleCategory, next);
                }}
                className={`min-h-[28px] rounded-full border px-2.5 py-0.5 transition ${
                  drillMissed
                    ? "border-red-700 bg-red-600 text-white"
                    : "border-red-300 bg-red-50 text-red-900 hover:bg-red-100"
                }`}
              >
                {drillMissed ? "Back to Deck" : `Retry Missed (${missed.length})`}
              </button>
            )}
          </div>
        </div>

        {/* Direction Mode + Article Sub-category Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Game direction"
          >
            {(
              [
                ["mixed", "Mixed"],
                ["num-to-prov", "Number → Provision"],
                ["prov-to-num", "Provision → Number"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                onClick={() => {
                  setMode(id);
                  setSelected(null);
                }}
                className={`min-h-[28px] rounded-full border px-2.5 py-0.5 text-xs font-bold transition ${
                  mode === id
                    ? "border-blue-800 bg-blue-700 text-white"
                    : "border-stone-300 bg-white text-slate-700 hover:bg-orange-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {topic === "article" && !drillMissed && (
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Article category filter"
            >
              <button
                type="button"
                aria-pressed={articleCategory === "all"}
                onClick={() => {
                  setArticleCategory("all");
                  resetDeck("article", "all", false);
                }}
                className={`min-h-[28px] rounded-full border px-2.5 py-0.5 text-xs font-bold transition ${
                  articleCategory === "all"
                    ? "border-amber-800 bg-amber-700 text-white"
                    : "border-stone-300 bg-white text-slate-700 hover:bg-orange-100"
                }`}
              >
                All Articles
              </button>
              {ARTICLE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={articleCategory === cat}
                  onClick={() => {
                    setArticleCategory(cat);
                    resetDeck("article", cat, false);
                  }}
                  className={`min-h-[28px] rounded-full border px-2.5 py-0.5 text-xs font-bold transition ${
                    articleCategory === cat
                      ? "border-amber-800 bg-amber-700 text-white"
                      : "border-stone-300 bg-white text-slate-700 hover:bg-orange-100"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Question Card */}
        <div className="rounded-2xl border-2 border-slate-800 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
            <span>
              {question.direction === "num-to-prov"
                ? meta.promptToProv
                : meta.promptToNum}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-900">
                {meta.tag}
              </span>
              {currentCard.kind === "article" && (
                <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-900">
                  {currentCard.badge}
                </span>
              )}
            </span>
          </div>

          <h2 className="mb-4 font-marker text-2xl font-bold text-slate-900 sm:text-3xl">
            {question.direction === "num-to-prov"
              ? currentCard.label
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
                  className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2.5 text-left text-sm transition sm:text-base ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div
              aria-live="polite"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/80 px-3.5 py-2.5"
            >
              <div className="text-sm text-slate-800">
                <b className="text-amber-950">{currentCard.label}</b> —{" "}
                {currentCard.provision}
                {currentCard.kind !== "article" && (
                  <span className="ml-1.5 rounded bg-white px-1.5 py-0.5 text-xs font-bold text-slate-700">
                    {currentCard.badge}
                  </span>
                )}
                <div className="mt-0.5 text-xs font-bold text-blue-900">
                  Hook: {currentCard.hook}
                </div>
              </div>
              <button
                type="button"
                onClick={onNext}
                className="min-h-[36px] shrink-0 rounded-lg border-2 border-slate-900 bg-slate-900 px-4 py-1.5 text-sm font-bold text-white transition hover:bg-blue-800"
              >
                Next {meta.tag} →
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
