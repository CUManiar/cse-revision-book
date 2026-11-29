/**
 * Folder-driven content library. Nothing is registered by hand.
 *
 *   src/content/<subject>/<chapter>.html
 *   src/content/<subject>/<sub-part>/<chapter>.html
 *   e.g. src/content/history/ancient/01-prehistoric-cultures.html
 *
 * - Each folder under `src/content/` is a Subject in the Index.
 * - Optional sub-part folders group a subject's chapters (Ancient, Medieval, Modern).
 * - Each `.html` file is one complete Chapter sheet.
 *   A leading number (`01-`) sets its order and chapter number.
 */
import { SUBJECT_ORDER } from "../app/config";
import { preparePage, type PreparedPage } from "./preparePage";

export type Chapter = {
  /** Slug without `.html`, e.g. "08-fundamental-rights". */
  id: string;
  /** Number from the filename prefix, or null if none. */
  number: number | null;
  title: string;
  /** Subject id, e.g. "polity". */
  subjectId: string;
  subjectTitle: string;
  /** Folder id and title when this chapter belongs to a sub-part. */
  partId: string | null;
  partTitle: string | null;
  /** "<subject>/<chapter>" or "<subject>/<sub-part>/<chapter>". */
  path: string;
  rawHtml: string;
};

export type SubPart = { id: string; title: string; chapters: Chapter[] };

export type Subject = {
  id: string;
  title: string;
  /** Flat reading order across all sub-parts. */
  chapters: Chapter[];
  /** Only sub-parts that have chapters appear in the index. */
  subParts: SubPart[];
};

// Eager raw glob: zero dynamic chunk / `import.meta.url` issues in single-file or iframe builds.
const rawFiles = import.meta.glob<string>("../content/**/*.html", {
  eager: true,
  query: "?raw",
  import: "default",
});

const SMALL_WORDS = new Set([
  "a",
  "an",
  "and",
  "for",
  "in",
  "its",
  "of",
  "on",
  "or",
  "the",
  "to",
  "vs",
]);

/** "01-an-introduction-to-economy" → { number: 1, title: "An Introduction to Economy" } */
function parseName(slug: string): { number: number | null; title: string } {
  const clean = slug.replace(/\.html$/i, "");
  const match = clean.match(/^(\d+)[-_ ]+(.*)$/);
  const number = match ? Number(match[1]) : null;
  const words = (match ? match[2] : clean).split(/[-_ ]+/).filter(Boolean);
  const title = words
    .map((w, i) =>
      i > 0 && SMALL_WORDS.has(w.toLowerCase())
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(" ");
  return { number, title };
}

const byNatural = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true });

function compareSubjects(a: string, b: string): number {
  const cleanA = a.replace(/^\d+[-_ ]+/, "").toLowerCase();
  const cleanB = b.replace(/^\d+[-_ ]+/, "").toLowerCase();
  const ia = SUBJECT_ORDER.indexOf(cleanA);
  const ib = SUBJECT_ORDER.indexOf(cleanB);
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return byNatural(a, b);
}

const PART_ORDER_BY_SUBJECT: Record<string, string[]> = {
  history: ["ancient", "medieval", "modern", "art-and-culture"],
  geography: ["physical", "indian", "world", "human"],
  economy: ["macro", "indian", "sectors", "external"],
};

function compareParts(subjectId: string, a: string, b: string) {
  const order = PART_ORDER_BY_SUBJECT[subjectId.toLowerCase()] ?? [];
  const ai = order.indexOf(a.toLowerCase());
  const bi = order.indexOf(b.toLowerCase());
  if (ai >= 0 && bi >= 0) return ai - bi;
  if (ai >= 0) return -1;
  if (bi >= 0) return 1;
  return byNatural(a, b);
}

function formatPartTitle(subjectId: string, partId: string): string {
  const base = parseName(partId).title;
  if (
    subjectId.toLowerCase() === "history" &&
    !base.toLowerCase().includes("history")
  ) {
    return `${base} History`;
  }
  return base;
}

function buildLibrary(): Subject[] {
  const bySubject = new Map<
    string,
    { partId: string | null; id: string; html: string }[]
  >();

  for (const [filePath, html] of Object.entries(rawFiles)) {
    const rel = filePath.replace(/^\.\.\/content\//, "");
    const parts = rel.split("/").filter(Boolean);
    // Only one HTML file per chapter: directly in a subject or its sub-part.
    if (parts.length !== 2 && parts.length !== 3) continue;

    const subjectFolder = parts[0];
    const partId = parts.length === 3 ? parts[1] : null;
    const chapterSlug = parts[parts.length - 1].replace(/\.html$/i, "");
    if (!bySubject.has(subjectFolder)) bySubject.set(subjectFolder, []);
    bySubject.get(subjectFolder)!.push({ partId, id: chapterSlug, html });
  }

  return [...bySubject.keys()].sort(compareSubjects).map((subjectId) => {
    const subjectTitle = parseName(subjectId).title;
    const entries = bySubject.get(subjectId)!;
    const createChapter = ({
      id,
      partId,
      html,
    }: (typeof entries)[number]): Chapter => {
      const parsed = parseName(id);
      return {
        id,
        number: parsed.number,
        title: parsed.title,
        subjectId,
        subjectTitle,
        partId,
        partTitle: partId ? formatPartTitle(subjectId, partId) : null,
        path: [subjectId, partId, id].filter(Boolean).join("/"),
        rawHtml: html,
      };
    };

    const direct = entries
      .filter((entry) => !entry.partId)
      .sort((a, b) => byNatural(a.id, b.id))
      .map(createChapter);
    const partIds = [
      ...new Set(
        entries.map((entry) => entry.partId).filter((id): id is string => !!id),
      ),
    ];
    const subParts = partIds
      .sort((a, b) => compareParts(subjectId, a, b))
      .map((id) => ({
        id,
        title: formatPartTitle(subjectId, id),
        chapters: entries
          .filter((entry) => entry.partId === id)
          .sort((a, b) => byNatural(a.id, b.id))
          .map(createChapter),
      }));

    return {
      id: subjectId,
      title: subjectTitle,
      chapters: [...direct, ...subParts.flatMap((p) => p.chapters)],
      subParts,
    };
  });
}

export const subjects: Subject[] = buildLibrary();

export const allChapters: Chapter[] = subjects.flatMap((s) => s.chapters);

/** Reading order of the whole notebook: cover (""), index ("index"), then every chapter. */
export const sequence: string[] = [
  "",
  "index",
  ...allChapters.map((c) => c.path),
];

export function findChapter(
  path: string,
): { subject: Subject; chapter: Chapter } | null {
  for (const subject of subjects) {
    const chapter = subject.chapters.find((c) => c.path === path);
    if (chapter) return { subject, chapter };
  }
  return null;
}

/** 1-based sheet number in the notebook (Cover = 1, Index = 2, Chapters = 3...). */
export function pageNumber(path: string): number {
  const idx = sequence.indexOf(path);
  return idx >= 0 ? idx + 1 : 1;
}

/** Human label for any sequence path, used by edge-hover & bottom navigation. */
export function pageLabel(path: string): { short: string; detail: string } {
  if (path === "") return { short: "Cover", detail: "Cover Page" };
  if (path === "index")
    return { short: "Index", detail: "Subject & Chapter Index" };
  const found = findChapter(path);
  if (!found) return { short: "Cover", detail: "Cover Page" };
  const prefix =
    found.chapter.number !== null
      ? `Ch ${found.chapter.number}`
      : found.subject.title;
  return {
    short: `${found.chapter.partTitle ?? found.subject.title} · ${prefix}`,
    detail: found.chapter.title,
  };
}

// ---------- Lazy per-chapter DOM preparation cache ----------

const preparedCache = new Map<string, PreparedPage>();

export function getPreparedChapter(chapter: Chapter): PreparedPage {
  const hit = preparedCache.get(chapter.path);
  if (hit) return hit;
  const prepared = preparePage(chapter.rawHtml);
  preparedCache.set(chapter.path, prepared);
  return prepared;
}

// ---------- Lightweight chapter metadata (O(1) cached scan, no DOM parse) ----------

export type ChapterMeta = {
  hasQuiz: boolean;
  quizCount: number;
  hasMap: boolean;
  estMinutes: number;
};

const metaCache = new Map<string, ChapterMeta>();

export function getChapterMeta(chapter: Chapter): ChapterMeta {
  const hit = metaCache.get(chapter.path);
  if (hit) return hit;

  const html = chapter.rawHtml;
  const quizMatches = html.match(/data-question=/g);
  const quizCount = quizMatches ? quizMatches.length : 0;
  const hasQuiz = html.includes('class="exercise"') && quizCount > 0;
  const hasMap =
    html.includes('class="site-map"') && html.includes("data-site-id=");
  const plainWords = html
    .replace(/<[^>]+>/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const estMinutes = Math.max(2, Math.round(plainWords / 140));

  const meta = { hasQuiz, quizCount, hasMap, estMinutes };
  metaCache.set(chapter.path, meta);
  return meta;
}

// ---------- Safe localStorage progress tracking ----------

const LAST_PATH_KEY = "prelims_notebook_last_path";
const PROGRESS_KEY = "prelims_notebook_progress";

export type StoredProgress = Record<
  string,
  { revealed: number; total: number }
>;

export function getLastVisitedPath(): string | null {
  try {
    const val = window.localStorage.getItem(LAST_PATH_KEY);
    return val && findChapter(val) ? val : null;
  } catch {
    return null;
  }
}

export function setLastVisitedPath(path: string): void {
  try {
    if (findChapter(path)) {
      window.localStorage.setItem(LAST_PATH_KEY, path);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getAllProgress(): StoredProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as StoredProgress) : {};
  } catch {
    return {};
  }
}

export function saveChapterProgress(
  path: string,
  revealed: number,
  total: number,
): void {
  try {
    const all = getAllProgress();
    all[path] = { revealed, total };
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }
}
