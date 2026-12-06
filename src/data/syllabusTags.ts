import type { Chapter } from "../lib/library";

export type SyllabusTag = {
  id: string;
  label: string;
  short: string;
  paper: "Prelims GS-I" | "Prelims GS-II" | "Mains Optional";
};

export const SYLLABUS_TAGS: Record<string, SyllabusTag> = {
  "gs1-polity-constitution": {
    id: "gs1-polity-constitution",
    label: "GS-I · Polity: Constitution & Rights",
    short: "Polity · Constitution",
    paper: "Prelims GS-I",
  },
  "gs1-polity-system": {
    id: "gs1-polity-system",
    label: "GS-I · Polity: Executive, Parliament & Judiciary",
    short: "Polity · System",
    paper: "Prelims GS-I",
  },
  "gs1-polity-federal": {
    id: "gs1-polity-federal",
    label: "GS-I · Polity: Federalism & Panchayati Raj",
    short: "Polity · Federal/PRI",
    paper: "Prelims GS-I",
  },
  "gs1-polity-bodies": {
    id: "gs1-polity-bodies",
    label: "GS-I · Polity: Bodies, Elections & Public Policy",
    short: "Polity · Bodies/Policy",
    paper: "Prelims GS-I",
  },
  "gs1-history-ancient": {
    id: "gs1-history-ancient",
    label: "GS-I · History: Ancient & Culture",
    short: "History · Ancient",
    paper: "Prelims GS-I",
  },
  "gs1-art-culture": {
    id: "gs1-art-culture",
    label: "GS-I · Indian Heritage, Art & Culture",
    short: "Art & Culture",
    paper: "Prelims GS-I",
  },
  "gs1-history-medieval": {
    id: "gs1-history-medieval",
    label: "GS-I · History: Medieval India",
    short: "History · Medieval",
    paper: "Prelims GS-I",
  },
  "gs1-history-inm": {
    id: "gs1-history-inm",
    label: "GS-I · History: Indian National Movement",
    short: "History · INM",
    paper: "Prelims GS-I",
  },
  "gs1-economy-macro": {
    id: "gs1-economy-macro",
    label: "GS-I · Economy: Growth, Banking & Fiscal",
    short: "Economy · Macro",
    paper: "Prelims GS-I",
  },
  "gs1-economy-social": {
    id: "gs1-economy-social",
    label: "GS-I · Economy: Poverty, Inclusion & Sectors",
    short: "Economy · Social/Sectors",
    paper: "Prelims GS-I",
  },
  "gs1-environment-ecology": {
    id: "gs1-environment-ecology",
    label: "GS-I · Environment: Ecology & Biodiversity",
    short: "Env · Ecology",
    paper: "Prelims GS-I",
  },
  "gs1-environment-climate": {
    id: "gs1-environment-climate",
    label: "GS-I · Environment: Acts, Pollution & Climate",
    short: "Env · Climate/Acts",
    paper: "Prelims GS-I",
  },
  "gs1-geography-physical": {
    id: "gs1-geography-physical",
    label: "GS-I · Geography: Physical & World",
    short: "Geo · Physical/World",
    paper: "Prelims GS-I",
  },
  "gs1-geography-indian": {
    id: "gs1-geography-indian",
    label: "GS-I · Geography: Indian Physical, Social & Economic",
    short: "Geo · India",
    paper: "Prelims GS-I",
  },
  "gs1-science": {
    id: "gs1-science",
    label: "GS-I · General Science & Technology",
    short: "Science & Tech",
    paper: "Prelims GS-I",
  },
  "gs2-csat": {
    id: "gs2-csat",
    label: "GS-II (CSAT) · Comprehension, Reasoning & Numeracy",
    short: "CSAT (Paper II)",
    paper: "Prelims GS-II",
  },
  "mains-sociology": {
    id: "mains-sociology",
    label: "Mains · Sociology Paper I",
    short: "Sociology I",
    paper: "Mains Optional",
  },
};

export function getChapterSyllabusTag(chapter: Chapter): SyllabusTag {
  const n = chapter.number ?? 0;

  if (chapter.subjectId === "polity") {
    if (n <= 12) return SYLLABUS_TAGS["gs1-polity-constitution"];
    if ((n >= 13 && n <= 17) || (n >= 39 && n <= 42) || n === 77) {
      return SYLLABUS_TAGS["gs1-polity-federal"];
    }
    if (n >= 18 && n <= 38) return SYLLABUS_TAGS["gs1-polity-system"];
    return SYLLABUS_TAGS["gs1-polity-bodies"];
  }

  if (chapter.subjectId === "history") {
    if (chapter.partId === "art-and-culture") {
      return SYLLABUS_TAGS["gs1-art-culture"];
    }
    if (chapter.partId === "ancient") return SYLLABUS_TAGS["gs1-history-ancient"];
    if (chapter.partId === "medieval") {
      return SYLLABUS_TAGS["gs1-history-medieval"];
    }
    return SYLLABUS_TAGS["gs1-history-inm"];
  }

  if (chapter.subjectId === "economy") {
    if (n === 3 || n === 9 || n === 10 || n === 11 || n >= 20) {
      return SYLLABUS_TAGS["gs1-economy-social"];
    }
    return SYLLABUS_TAGS["gs1-economy-macro"];
  }

  if (chapter.subjectId === "environment") {
    if (n <= 3) return SYLLABUS_TAGS["gs1-environment-ecology"];
    return SYLLABUS_TAGS["gs1-environment-climate"];
  }

  if (chapter.subjectId === "geography") {
    if (n <= 3) return SYLLABUS_TAGS["gs1-geography-physical"];
    return SYLLABUS_TAGS["gs1-geography-indian"];
  }

  if (chapter.subjectId === "science-and-tech") {
    return SYLLABUS_TAGS["gs1-science"];
  }

  if (chapter.subjectId === "csat") {
    return SYLLABUS_TAGS["gs2-csat"];
  }

  return SYLLABUS_TAGS["mains-sociology"];
}

export const ALL_SYLLABUS_TAG_LIST: SyllabusTag[] = Object.values(SYLLABUS_TAGS);
