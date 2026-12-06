import { useMemo, useState } from "react";
import {
  ARTICLES_DATA,
  PARTS_DATA,
  SCHEDULES_DATA,
} from "../data/articles";
import { POLITY_CHAPTER_META } from "../data/polityMeta";

type PracticeItem = {
  id: string;
  kind: "Part" | "Schedule" | "Article";
  label: string;
  provision: string;
  hook: string;
};

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function parseArticleNum(str: string): number | null {
  const m = str.match(/(\d+)/);
  return m ? Number(m[1]) : null;
}

function buildChapterDeck(chapterNumber: number): PracticeItem[] {
  const meta = POLITY_CHAPTER_META[chapterNumber];
  if (!meta) return [];

  const items: PracticeItem[] = [];
  const seen = new Set<string>();

  const add = (item: PracticeItem) => {
    const key = `${item.kind}:${item.label}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push(item);
  };

  // 1. Match Part(s)
  for (const p of PARTS_DATA) {
    const token = p.part.replace(/^Part\s+/i, "");
    const re = new RegExp(`\\bPart\\s+${token}\\b`, "i");
    if (re.test(meta.part)) {
      add({
        id: `part:${p.part}`,
        kind: "Part",
        label: p.part,
        provision: p.provision,
        hook: `${p.articles} · ${p.hook}`,
      });
    }
  }

  // 2. Match Schedule(s)
  if (meta.schedule) {
    for (const s of SCHEDULES_DATA) {
      const ord = s.schedule.split(" ")[0]; // e.g. "1st", "4th", "10th"
      if (meta.schedule.toLowerCase().includes(ord.toLowerCase())) {
        add({
          id: `schedule:${s.schedule}`,
          kind: "Schedule",
          label: s.schedule,
          provision: s.provision,
          hook: s.hook,
        });
      }
    }
  }

  // 3. Match Articles by explicit mention or numeric range (e.g. "Art 79–122")
  const ranges: [number, number][] = [];
  for (const m of meta.articles.matchAll(/(\d+)\s*[–-]\s*(\d+)/g)) {
    ranges.push([Number(m[1]), Number(m[2])]);
  }
  const explicitNums = new Set<string>();
  for (const m of meta.articles.matchAll(/\b(\d+[A-Z]?)\b/g)) {
    explicitNums.add(m[1].toUpperCase());
  }

  for (const a of ARTICLES_DATA) {
    const code = a.article.replace(/^Article\s+/i, "").toUpperCase();
    const baseNum = parseArticleNum(code);
    const inExplicit = explicitNums.has(code);
    const inRange =
      baseNum !== null &&
      ranges.some(([lo, hi]) => baseNum >= lo && baseNum <= hi);
    if (inExplicit || inRange) {
      add({
        id: `article:${a.article}`,
        kind: "Article",
        label: a.article,
        provision: a.provision,
        hook: a.hook,
      });
    }
  }

  return items;
}

function getDistractorPool(kind: PracticeItem["kind"]): PracticeItem[] {
  if (kind === "Part") {
    return PARTS_DATA.map((p) => ({
      id: `part:${p.part}`,
      kind: "Part",
      label: p.part,
      provision: p.provision,
      hook: p.hook,
    }));
  }
  if (kind === "Schedule") {
    return SCHEDULES_DATA.map((s) => ({
      id: `schedule:${s.schedule}`,
      kind: "Schedule",
      label: s.schedule,
      provision: s.provision,
      hook: s.hook,
    }));
  }
  return ARTICLES_DATA.map((a) => ({
    id: `article:${a.article}`,
    kind: "Article",
    label: a.article,
    provision: a.provision,
    hook: a.hook,
  }));
}

export default function PolityChapterPractice({
  chapterNumber,
  chapterTitle,
}: {
  chapterNumber: number;
  chapterTitle: string;
}) {
  const meta = POLITY_CHAPTER_META[chapterNumber];
  const items = useMemo(() => buildChapterDeck(chapterNumber), [chapterNumber]);
  const [tab, setTab] = useState<"table" | "practice">("table");
  const [deckIdx, setDeckIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState({ correct: 0, attempted: 0 });

  const current = items[deckIdx % Math.max(1, items.length)];
  const question = useMemo(() => {
    if (!current) return null;
    const toProv = deckIdx % 2 === 0;
    const distractors = shuffle(
      getDistractorPool(current.kind).filter((d) => d.label !== current.label),
    ).slice(0, 3);
    const answer = toProv ? current.provision : current.label;
    const options = shuffle([
      answer,
      ...distractors.map((d) => (toProv ? d.provision : d.label)),
    ]);
    return { toProv, options, answer };
  }, [current, deckIdx]);

  if (!meta) return null;

  return (
    <section
      className="no-print mt-6 rounded-2xl border border-stone-300 bg-[#fffdf7] p-4 shadow-xs"
      aria-label="Chapter Articles, Parts and Schedules"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-marker text-xl font-bold text-blue-900">
            Articles, Parts &amp; Schedules · {chapterTitle}
          </h2>
          <p className="font-sans text-xs text-stone-600">
            <b>{meta.part}</b>
            {meta.schedule ? ` · ${meta.schedule}` : ""} · {meta.articles}
          </p>
        </div>

        {items.length > 0 && (
          <div
            role="group"
            aria-label="Practice view"
            className="inline-flex overflow-hidden rounded-lg border border-stone-300 bg-white font-sans text-xs font-semibold"
          >
            <button
              type="button"
              aria-pressed={tab === "table"}
              onClick={() => setTab("table")}
              className={`px-3 py-1 transition ${
                tab === "table"
                  ? "bg-slate-900 text-white"
                  : "text-stone-700 hover:bg-stone-100"
              }`}
            >
              Summary Table ({items.length})
            </button>
            <button
              type="button"
              aria-pressed={tab === "practice"}
              onClick={() => {
                setTab("practice");
                setSelected(null);
              }}
              className={`px-3 py-1 transition ${
                tab === "practice"
                  ? "bg-blue-700 text-white"
                  : "text-stone-700 hover:bg-stone-100"
              }`}
            >
              Practice Drill
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <p className="font-sans text-xs text-stone-600">
          Conceptual / statutory chapter — no standalone constitutional Articles
          or Schedules assigned.
        </p>
      ) : tab === "table" ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-sans text-xs sm:text-sm">
            <thead>
              <tr className="border-b-2 border-stone-300 bg-amber-50/70 text-stone-800">
                <th scope="col" className="px-2.5 py-1.5 font-bold">
                  Type
                </th>
                <th scope="col" className="px-2.5 py-1.5 font-bold">
                  Reference
                </th>
                <th scope="col" className="px-2.5 py-1.5 font-bold">
                  Provision &amp; Hook
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-stone-200 last:border-b-0"
                >
                  <td className="px-2.5 py-2 align-top">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-bold ${
                        item.kind === "Part"
                          ? "bg-blue-100 text-blue-900"
                          : item.kind === "Schedule"
                            ? "bg-amber-200 text-amber-950"
                            : "bg-stone-200 text-stone-800"
                      }`}
                    >
                      {item.kind}
                    </span>
                  </td>
                  <td className="px-2.5 py-2 align-top font-bold whitespace-nowrap text-stone-900">
                    {item.label}
                  </td>
                  <td className="px-2.5 py-2 align-top text-stone-800">
                    <div>{item.provision}</div>
                    <div className="text-[11px] text-blue-900">
                      Hook: {item.hook}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        current &&
        question && (
          <div className="rounded-xl border border-stone-300 bg-white p-4 font-sans">
            <div className="mb-2 flex items-center justify-between text-xs font-bold text-stone-500">
              <span>
                {question.toProv
                  ? `Identify ${current.kind} Provision`
                  : `Identify ${current.kind} Number`}
              </span>
              <span>
                Score: {score.correct}/{score.attempted} · Item{" "}
                {(deckIdx % items.length) + 1}/{items.length}
              </span>
            </div>
            <p className="mb-3 font-marker text-xl font-bold text-slate-900">
              {question.toProv ? current.label : current.provision}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {question.options.map((opt) => {
                const isCorrect = opt === question.answer;
                const isPicked = opt === selected;
                let cls =
                  "border-stone-300 bg-[#fffdf7] text-stone-800 hover:border-blue-600 hover:bg-blue-50/50";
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
                    onClick={() => {
                      setSelected(opt);
                      const ok = opt === question.answer;
                      setScore((s) => ({
                        correct: s.correct + (ok ? 1 : 0),
                        attempted: s.attempted + 1,
                      }));
                    }}
                    className={`min-h-[40px] rounded-lg border px-3 py-2 text-left text-xs transition sm:text-sm ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {selected !== null && (
              <div
                aria-live="polite"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-stone-800"
              >
                <div>
                  <b>{current.label}</b> — {current.provision}
                  <div className="font-semibold text-blue-900">
                    Hook: {current.hook}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    setDeckIdx((i) => i + 1);
                  }}
                  className="rounded-md bg-slate-900 px-3 py-1 font-bold text-white hover:bg-blue-800"
                >
                  Next →
                </button>
              </div>
            )}
          </div>
        )
      )}
    </section>
  );
}
