/** App-wide configuration. */

/** Title shown on the cover and in the header. */
export const BOOK_TITLE = "Prelims Revision";

/**
 * Preferred display order for known UPSC subjects.
 * Any new subject folder added under `src/content/` that is not listed here
 * is appended automatically in alphabetical order.
 */
export const SUBJECT_ORDER = [
  "polity",
  "economy",
  "history",
  "modern-history",
  "geography",
  "environment",
  "science-and-tech",
  "sociology",
];

/** Standalone interactive HTML practice notebooks served verbatim from `public/practice/`. */
export const PRACTICE_SESSIONS = [
  {
    path: "practice/ancient-india-map-practice",
    title: "Ancient India Map Practice",
    src: "/practice/ancient-india-map-practice.html",
  },
  {
    path: "practice/ancient-india-notebook",
    title: "Ancient India Midnight Notebook",
    src: "/practice/ancient-india-notebook.html",
  },
  {
    path: "practice/constitution-midnight-notebook",
    title: "Constitution Midnight Notebook",
    src: "/practice/constitution-midnight-notebook.html",
  },
] as const;
