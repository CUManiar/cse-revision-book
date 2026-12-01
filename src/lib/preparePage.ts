/**
 * Turns an authored HTML chapter file into sanitized, recall-ready HTML:
 *  1. Strips scripts, inline handlers, and unsafe attributes via DOMPurify.
 *  2. Marks granular, cue-preserving `.tap-unit` spans for Recall Mode:
 *     - Leading `<mark>Topic</mark> · fact 1 · fact 2` keeps `<mark>Topic</mark>`
 *       visible as the cue and masks each ` · `-separated clause individually.
 *     - Inline `<mark>` terms inside a sentence become individual fill-in-the-blanks.
 *     - Plain lines keep their opening cue phrase and mask the answer.
 *     - Strip items keep `<b>date/label</b>` visible and mask the event text.
 *     - Card paragraphs keep `<mark>Label</mark>:` visible (if present) or use
 *       the card `<h3>` title as cue and mask each point cleanly.
 *  3. Counts total recall blanks so the toolbar can show live progress.
 */
import DOMPurify from "dompurify";
import { MAP_BOUNDS } from "../data/subcontinent";

export type PreparedPage = {
  html: string;
  blankCount: number;
  mapSites: MapSite[];
  mapOptions: MapOptions;
  exercises: ExerciseItem[];
  timelines: TimelineGroup[];
  matchers: MatcherGroup[];
  traps: TrapDrillGroup[];
};

export type MatchPairItem = {
  left: string;
  right: string;
  explain?: string;
};

export type MatcherGroup = {
  id: string;
  items: MatchPairItem[];
};

export type TrapDrillItem = {
  statement: string;
  verdict: "true" | "trap";
  explain: string;
};

export type TrapDrillGroup = {
  id: string;
  items: TrapDrillItem[];
};

export type TimelineItem = {
  date: string;
  title: string;
  details: string[];
  tag?: string;
};

export type TimelineGroup = {
  id: string;
  heading: string;
  items: TimelineItem[];
};

/** A multiple-choice question authored in a chapter's own HTML. */
export type ExerciseItem = {
  question: string;
  options: string[];
  answer: string;
  explain?: string;
};

/** Per-chapter map settings, read from attributes on `section.site-map`. */
export type MapOptions = {
  /** Draw the schematic Ravi and Ghaggar–Hakra lines (`data-layers="palaeochannels"`). */
  palaeochannels: boolean;
  /** Label for the group filter, e.g. "Period" or "Cluster" (`data-filter-label`). */
  filterLabel: string;
  /** Extra place names drawn on the map, e.g. ancient regions (`ul.map-labels`). */
  labels: MapLabel[];
};

export type MapLabel = { text: string; latitude: number; longitude: number };

/** One "Label: value" line shown in a site's detail card. */
export type MapFact = { label: string; value: string };

export type MapSite = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  period: string;
  /** Colour and filter group. Falls back to the period when `data-group` is absent. */
  group: string;
  region: string;
  importance: string;
  clue: string;
  inQuiz: boolean;
  /** Optional detail lines from `data-facts="Label: value | Label: value"`. */
  facts: MapFact[];
  /** Optional look-alike warning from `data-confuse`. */
  confuse: string;
  /** Optional exam year from `data-pyq`, e.g. "2013". */
  pyq: string;
};

const isBlankText = (n: Node) =>
  n.nodeType === Node.TEXT_NODE && !n.textContent!.trim();

/** Wraps `nodes` in a `<span class="tap-unit">`, placed where the first node was. */
function wrapTapUnit(doc: Document, nodes: Node[]): HTMLElement | null {
  const meaningful = nodes.filter(
    (n) =>
      n.parentNode !== null &&
      !(n.nodeType === Node.TEXT_NODE && !n.textContent),
  );
  if (meaningful.length === 0) return null;
  const text = meaningful
    .map((n) => n.textContent ?? "")
    .join("")
    .trim();
  if (!text) return null;

  const parent = meaningful[0].parentNode;
  if (!parent) return null;

  const span = doc.createElement("span");
  span.className = "tap-unit";
  span.setAttribute("role", "button");
  span.setAttribute("tabindex", "0");
  parent.insertBefore(span, meaningful[0]);
  meaningful.forEach((n) => span.appendChild(n));
  return span;
}

/**
 * Splits text nodes on ` · ` in place in the DOM so multi-fact bullets become
 * independent bite-sized recall chips while keeping ` · ` separators visible.
 */
function wrapClausesByDot(doc: Document, nodes: Node[]) {
  const expanded: Node[] = [];

  for (const node of nodes) {
    if (
      node.nodeType === Node.TEXT_NODE &&
      node.parentNode &&
      node.textContent &&
      node.textContent.includes(" · ")
    ) {
      const parts = node.textContent.split(" · ");
      const frag = doc.createDocumentFragment();
      parts.forEach((part, idx) => {
        if (idx > 0) {
          const sepNode = doc.createTextNode(" · ");
          frag.appendChild(sepNode);
          expanded.push(sepNode);
        }
        if (part.length > 0) {
          const partNode = doc.createTextNode(part);
          frag.appendChild(partNode);
          expanded.push(partNode);
        }
      });
      node.parentNode.replaceChild(frag, node);
    } else {
      expanded.push(node);
    }
  }

  let bucket: Node[] = [];
  const flush = () => {
    if (bucket.length > 0) {
      wrapTapUnit(doc, bucket);
      bucket = [];
    }
  };

  for (const n of expanded) {
    if (n.nodeType === Node.TEXT_NODE && n.textContent === " · ") {
      flush();
    } else {
      bucket.push(n);
    }
  }
  flush();
}

/**
 * Strips a leading punctuation separator (` · `, `: `, ` = `, ` — `, ` → `)
 * from the start of `nodes` so the separator stays visible outside the mask.
 */
function skipLeadingSeparator(nodes: Node[]): Node[] {
  if (nodes.length === 0) return nodes;
  const first = nodes[0];
  if (first.nodeType !== Node.TEXT_NODE || !first.textContent) return nodes;

  const match = first.textContent.match(/^(\s*(?:·|:|=|—|–|→|-)\s*)/);
  if (!match) return nodes;

  const sepLen = match[1].length;
  if (sepLen >= first.textContent.length) {
    return nodes.slice(1);
  }
  const rest = (first as Text).splitText(sepLen);
  return [rest, ...nodes.slice(1)];
}

/** Marks cue + recall blanks inside a note `<li>` or card `<p>`. */
function markLineUnits(doc: Document, el: Element, hasExternalCue: boolean) {
  const nodes = [...el.childNodes].filter((n) => !isBlankText(n));
  if (nodes.length === 0) return;
  const first = nodes[0];

  // Case 1: Starts with `<mark>Heading</mark>` followed by explanation
  if (
    first instanceof Element &&
    first.tagName === "MARK" &&
    nodes.length > 1
  ) {
    first.classList.add("cue-mark");
    const afterSep = skipLeadingSeparator(nodes.slice(1));
    wrapClausesByDot(doc, afterSep);
    return;
  }

  // Case 2: Contains `<mark>` terms inside the sentence -> each `<mark>` is a blank
  const marks = [...el.querySelectorAll("mark")];
  if (marks.length > 0) {
    marks.forEach((m) => {
      m.classList.add("tap-unit");
      m.setAttribute("role", "button");
      m.setAttribute("tabindex", "0");
    });
    return;
  }

  // Case 3: Plain text inside a card (card `<h3>` is already the visible cue)
  if (hasExternalCue) {
    wrapClausesByDot(doc, nodes);
    return;
  }

  // Case 4: Plain note bullet with no `<mark>` -> keep opening cue, mask remainder
  if (first.nodeType === Node.TEXT_NODE && first.textContent) {
    const text = first.textContent;
    const sep = text.search(/[:·→;=]/);
    let cut =
      sep > 0 && sep < text.length * 0.65
        ? sep + 1
        : text.indexOf(" ", Math.floor(text.length * 0.36));
    if (cut <= 0) cut = Math.ceil(text.length * 0.4);
    if (cut < text.length) {
      const rest = (first as Text).splitText(cut);
      wrapClausesByDot(doc, [rest, ...nodes.slice(1)]);
    }
  }
}

export function preparePage(raw: string): PreparedPage {
  const clean = DOMPurify.sanitize(raw, { USE_PROFILES: { html: true } });
  const doc = new DOMParser().parseFromString(
    `<div id="page">${clean}</div>`,
    "text/html",
  );
  const root = doc.getElementById("page")!;

  // 1. Notes bullets
  root.querySelectorAll("section.notes li").forEach((li) => {
    li.classList.add("note-item");
    markLineUnits(doc, li, false);
  });

  // 2. Strips / timelines: `<b>date</b>` stays visible, event description is masked
  root.querySelectorAll("section.strip").forEach((section) => {
    const items = section.querySelectorAll("li");
    section.setAttribute("data-count", String(items.length));
    items.forEach((li) => {
      li.classList.add("strip-item");
      const nodes = [...li.childNodes].filter((n) => !isBlankText(n));
      const cueIdx = nodes.findIndex(
        (n) => n instanceof Element && n.tagName === "B",
      );
      const rest = cueIdx >= 0 ? nodes.slice(cueIdx + 1) : nodes;
      wrapTapUnit(doc, rest);
    });
  });

  // 3. Cards: `<h3>` title stays visible, each `<p>` marks its blanks
  root.querySelectorAll("section.cards").forEach((section) => {
    const cards = section.querySelectorAll("article");
    section.setAttribute("data-count", String(cards.length));
    section.querySelectorAll("article p").forEach((p) => {
      p.classList.add("card-line");
      markLineUnits(doc, p, true);
    });
  });

  // Comparison tables: age labels in the first column stay visible; cells
  // containing period, tools and economy become individually recallable.
  root.querySelectorAll("section.comparison tbody td").forEach((cell) => {
    cell.classList.add("table-cell");
    const nodes = [...cell.childNodes];
    // Long "a · b · c" cells become separate blanks; short cells hide as one.
    if ((cell.textContent ?? "").includes(" · ")) wrapClausesByDot(doc, nodes);
    else wrapTapUnit(doc, nodes);
  });

  // Map coordinates and quiz clues are authored in the same HTML file as the
  // notes. DOMPurify retains data-* attributes, but coordinates are checked.
  const mapSites: MapSite[] = [];
  const seen = new Set<string>();
  const mapSection = root.querySelector("section.site-map");
  const mapOptions: MapOptions = {
    palaeochannels: (mapSection?.getAttribute("data-layers") ?? "").includes(
      "palaeochannels",
    ),
    filterLabel: mapSection?.getAttribute("data-filter-label") || "Period",
    labels: [],
  };
  const inBounds = (latitude: number, longitude: number) =>
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= MAP_BOUNDS.minLat &&
    latitude <= MAP_BOUNDS.maxLat &&
    longitude >= MAP_BOUNDS.minLon &&
    longitude <= MAP_BOUNDS.maxLon;
  root.querySelectorAll("section.site-map ul.map-labels li").forEach((item) => {
    const latitude = Number(item.getAttribute("data-lat"));
    const longitude = Number(item.getAttribute("data-lon"));
    const text = item.textContent?.trim() ?? "";
    if (text && inBounds(latitude, longitude))
      mapOptions.labels.push({ text, latitude, longitude });
  });
  root.querySelectorAll("section.site-map li[data-site-id]").forEach((item) => {
    const id = item.getAttribute("data-site-id") ?? "";
    const latitude = Number(item.getAttribute("data-lat"));
    const longitude = Number(item.getAttribute("data-lon"));
    if (!id || seen.has(id) || !inBounds(latitude, longitude)) return;
    seen.add(id);
    mapSites.push({
      id,
      name: item.textContent?.trim() || id,
      latitude,
      longitude,
      period: item.getAttribute("data-period") || "Other",
      group:
        item.getAttribute("data-group") ||
        item.getAttribute("data-period") ||
        "Other",
      region: item.getAttribute("data-region") || "South Asia",
      importance: item.getAttribute("data-importance") || "",
      clue: item.getAttribute("data-clue") || "",
      inQuiz: item.getAttribute("data-quiz") === "true",
      facts: (item.getAttribute("data-facts") || "")
        .split("|")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const cut = part.indexOf(":");
          return cut > 0
            ? {
                label: part.slice(0, cut).trim(),
                value: part.slice(cut + 1).trim(),
              }
            : { label: "", value: part };
        }),
      confuse: item.getAttribute("data-confuse") || "",
      pyq: item.getAttribute("data-pyq") || "",
    });
  });

  // End-of-chapter quiz. Questions stay in the HTML so a new chapter needs no
  // TypeScript. Each <li> carries its own options, answer and explanation.
  const exercises: ExerciseItem[] = [];
  root
    .querySelectorAll("section.exercise li[data-question]")
    .forEach((item) => {
      const question = item.getAttribute("data-question") || "";
      const answer = item.getAttribute("data-answer") || "";
      const options = (item.getAttribute("data-options") || "")
        .split("|")
        .map((o) => o.trim())
        .filter(Boolean);
      if (
        !question ||
        !answer ||
        options.length < 2 ||
        !options.includes(answer)
      )
        return;
      exercises.push({
        question,
        options,
        answer,
        explain: item.getAttribute("data-explain") || undefined,
      });
    });

  // Interactive chronological timelines (`section.timeline`)
  const timelines: TimelineGroup[] = [];
  root.querySelectorAll("section.timeline").forEach((section, idx) => {
    const id = `tl-${idx}`;
    const heading =
      section.querySelector("h2")?.textContent?.trim() || "Timeline";
    const items: TimelineItem[] = [];
    section.querySelectorAll("ol > li, ul > li").forEach((li) => {
      const b = li.querySelector("b");
      const date = b?.textContent?.trim() || "";
      const rawText = [...li.childNodes]
        .filter((n) => n !== b)
        .map((n) => n.textContent ?? "")
        .join("")
        .trim();
      const parts = rawText
        .split(" · ")
        .map((p) => p.trim())
        .filter(Boolean);
      const title = parts[0] || rawText || date;
      const details = parts.slice(1);
      const tag = li.getAttribute("data-tag") || undefined;
      if (date || title) {
        items.push({ date, title, details, tag });
      }
    });
    if (items.length > 0) {
      const list = section.querySelector("ol, ul");
      list?.classList.add("timeline-print-list");
      let mount = section.querySelector<HTMLElement>("[data-timeline-root]");
      if (!mount) {
        mount = doc.createElement("div");
        mount.setAttribute("data-timeline-root", id);
        section.appendChild(mount);
      } else {
        mount.setAttribute("data-timeline-root", id);
      }
      timelines.push({ id, heading, items });
    }
  });

  // Interactive Match-the-Pairs (`section.matcher`)
  const matchers: MatcherGroup[] = [];
  root.querySelectorAll("section.matcher").forEach((section, idx) => {
    const id = `match-${idx}`;
    const items: MatchPairItem[] = [];
    section.querySelectorAll("li[data-left][data-right]").forEach((li) => {
      const left = li.getAttribute("data-left")?.trim() || "";
      const right = li.getAttribute("data-right")?.trim() || "";
      const explain = li.getAttribute("data-explain")?.trim() || undefined;
      if (left && right) {
        items.push({ left, right, explain });
      }
    });
    if (items.length > 0) {
      let mount = section.querySelector<HTMLElement>("[data-matcher-root]");
      if (!mount) {
        mount = doc.createElement("div");
        section.appendChild(mount);
      }
      mount.setAttribute("data-matcher-root", id);
      matchers.push({ id, items });
    }
  });

  // Interactive UPSC Statement Trap drills (`section.trap-drill`)
  const traps: TrapDrillGroup[] = [];
  root.querySelectorAll("section.trap-drill").forEach((section, idx) => {
    const id = `trap-${idx}`;
    const items: TrapDrillItem[] = [];
    section
      .querySelectorAll("li[data-statement][data-verdict]")
      .forEach((li) => {
        const statement = li.getAttribute("data-statement")?.trim() || "";
        const rawVerdict = li
          .getAttribute("data-verdict")
          ?.trim()
          .toLowerCase();
        const verdict =
          rawVerdict === "true" || rawVerdict === "trap" ? rawVerdict : null;
        const explain = li.getAttribute("data-explain")?.trim() || "";
        if (statement && verdict) {
          items.push({ statement, verdict, explain });
        }
      });
    if (items.length > 0) {
      let mount = section.querySelector<HTMLElement>("[data-trap-root]");
      if (!mount) {
        mount = doc.createElement("div");
        section.appendChild(mount);
      }
      mount.setAttribute("data-trap-root", id);
      traps.push({ id, items });
    }
  });

  const blankCount = root.querySelectorAll(".tap-unit").length;
  return {
    html: root.innerHTML,
    blankCount,
    mapSites,
    mapOptions,
    exercises,
    timelines,
    matchers,
    traps,
  };
}
