import { useEffect, useMemo, useRef, useState } from "react";
import { projectSite } from "../../data/subcontinent";
import type { MapOptions, MapSite } from "../../lib/preparePage";
import {
  centerOn,
  contains,
  fitFrame,
  layoutPins,
  useMapFrame,
  zoomFrame,
  type Point,
} from "./geometry";
import MapCanvas, { type PinView } from "./MapCanvas";
import MapQuiz, { type QuizKind, type QuizRun } from "./MapQuiz";
import SitePanel from "./SitePanel";

type Mode = "explore" | QuizKind;

const ALL = "all";
/** Colours are given to groups in the order they first appear in the chapter. */
const PALETTE = [
  "#2456aa",
  "#c8412f",
  "#995b14",
  "#b4621b",
  "#5a3a66",
  "#1a6f99",
  "#8a6d12",
  "#b0316b",
];
/** Quiz pins share one colour so colour never gives the answer away. */
const QUIZ_PIN = "#3a4658";
const NEW_RUN: QuizRun = { index: 0, answerId: null, score: 0 };

/**
 * Interactive site map for a chapter. Sites, facts, quiz clues and extra
 * labels all come from that chapter's HTML, so a new map needs no code.
 *
 *  - Explore: pick a pin or a list entry; filter and zoom by group.
 *  - Identify: a clue is shown; name the site.
 *  - Locate: a name is shown; find its pin.
 */
export default function SiteMap({
  sites,
  options,
}: {
  sites: MapSite[];
  options: MapOptions;
}) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(640);
  const [mode, setMode] = useState<Mode>("explore");
  const [group, setGroup] = useState(ALL);
  const [selectedId, setSelectedId] = useState(sites[0]?.id ?? "");
  const [showNames, setShowNames] = useState(false);
  const [run, setRun] = useState<QuizRun>(NEW_RUN);

  const home = useMemo(() => fitFrame(sites), [sites]);
  const { frame, target, glide, shift } = useMapFrame(home);

  const groups = useMemo(
    () => [...new Set(sites.map((site) => site.group))],
    [sites],
  );
  const colourOf = (name: string) =>
    PALETTE[Math.max(0, groups.indexOf(name)) % PALETTE.length];
  const visible = useMemo(
    () =>
      group === ALL ? sites : sites.filter((site) => site.group === group),
    [group, sites],
  );
  const selected = visible.find((site) => site.id === selectedId) ?? visible[0];
  const questions = useMemo(
    () => sites.filter((site) => site.inQuiz && site.clue),
    [sites],
  );
  const exploring = mode === "explore";
  const question = exploring ? undefined : questions[run.index];
  const answered = run.answerId !== null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(
      ([entry]) => entry && setCanvasWidth(entry.contentRect.width),
    );
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  // Pins are a fixed size on screen, so their spacing in map units depends on zoom.
  const pinPx = canvasWidth < 420 ? 20 : 25;
  const separation = ((pinPx + 8) * target.w) / Math.max(canvasWidth, 200);
  const positions = useMemo(
    () => layoutPins(sites, separation),
    [sites, separation],
  );

  const fitTo = (list: MapSite[]) =>
    list.length === sites.length ? home : fitFrame(list, 150, 34);

  const chooseGroup = (next: string) => {
    const list =
      next === ALL ? sites : sites.filter((site) => site.group === next);
    setGroup(next);
    if (next !== ALL && !list.some((site) => site.id === selectedId))
      setSelectedId(list[0]?.id ?? "");
    glide(fitTo(list));
  };

  const select = (site: MapSite) => {
    setSelectedId(site.id);
    const point = projectSite(site.longitude, site.latitude);
    if (!contains(target, point, target.w * 0.07))
      glide(centerOn(target, point));
  };

  const step = (delta: number) => {
    if (!selected) return;
    const next =
      visible[
        (visible.indexOf(selected) + delta + visible.length) % visible.length
      ];
    if (next) select(next);
  };

  const answer = (siteId: string) => {
    if (!question || answered) return;
    setRun((r) => ({
      ...r,
      answerId: siteId,
      score: r.score + (siteId === question.id ? 1 : 0),
    }));
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setRun(NEW_RUN);
    if (next !== "explore") {
      setGroup(ALL);
      glide(home);
    }
  };

  const pins: PinView[] = sites.map((site, index) => {
    const dim = exploring && group !== ALL && site.group !== group;
    const isSelected = exploring && selected?.id === site.id;
    const isCorrect = !exploring && answered && question?.id === site.id;
    const isWrong =
      !exploring && answered && run.answerId === site.id && !isCorrect;
    const nameAllowed = exploring || isCorrect || isWrong;
    return {
      site,
      number: index + 1,
      at: positions[index] as Point,
      origin: projectSite(site.longitude, site.latitude),
      colour: exploring ? colourOf(site.group) : QUIZ_PIN,
      state: isCorrect
        ? "correct"
        : isWrong
          ? "wrong"
          : isSelected
            ? "selected"
            : "",
      dim,
      disabled: dim || (!exploring && answered),
      name: nameAllowed ? site.name : null,
      showName:
        isSelected || isCorrect || isWrong || (exploring && showNames && !dim),
    };
  });

  const note =
    "Pin positions are approximate; a thin line links a moved pin to its true spot. " +
    (options.palaeochannels
      ? "Dashed blue lines are schematic old river courses, not survey data. "
      : "") +
    "Outlines and rivers: Natural Earth (public domain), for orientation only.";

  return (
    <div className="site-explorer">
      <div className="map-toolbar no-print">
        <div className="map-tabs" role="group" aria-label="Map mode">
          <button
            type="button"
            aria-pressed={exploring}
            onClick={() => switchMode("explore")}
          >
            Explore
          </button>
          {questions.length > 0 && (
            <>
              <button
                type="button"
                aria-pressed={mode === "identify"}
                onClick={() => switchMode("identify")}
              >
                Identify
              </button>
              <button
                type="button"
                aria-pressed={mode === "locate"}
                onClick={() => switchMode("locate")}
              >
                Locate
              </button>
            </>
          )}
        </div>
        {exploring ? (
          <label className="map-names">
            <input
              type="checkbox"
              checked={showNames}
              onChange={(event) => setShowNames(event.target.checked)}
            />
            Show all names
          </label>
        ) : (
          <span className="map-mode-note">
            {mode === "identify"
              ? "Clue → name the site"
              : "Name → tap its pin"}{" "}
            · {questions.length} questions
          </span>
        )}
      </div>

      {groups.length > 1 && (
        <div
          className={`map-legend ${exploring ? "" : "map-screen-hidden"}`}
          role="group"
          aria-label={`Filter by ${options.filterLabel}`}
        >
          <span className="map-legend-label">{options.filterLabel}</span>
          <button
            type="button"
            aria-pressed={group === ALL}
            onClick={() => chooseGroup(ALL)}
          >
            All <b>{sites.length}</b>
          </button>
          {groups.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={group === name}
              onClick={() => chooseGroup(group === name ? ALL : name)}
            >
              <i style={{ backgroundColor: colourOf(name) }} />
              {name} <b>{sites.filter((site) => site.group === name).length}</b>
            </button>
          ))}
        </div>
      )}

      <div className="map-layout">
        <div className="map-left">
          <MapCanvas
            canvasRef={canvasRef}
            frame={frame}
            pins={pins}
            labels={options.labels}
            palaeochannels={options.palaeochannels}
            pinPx={pinPx}
            canPan={target.w < home.w - 1}
            onPin={(site) => (exploring ? select(site) : answer(site.id))}
            onZoom={(factor, focus) => glide(zoomFrame(target, factor, focus))}
            onFit={() => glide(exploring ? fitTo(visible) : home)}
            onPan={shift}
          />
          <p className="map-tip no-print">
            Tap a pin for details. Zoom with + and −, or double-tap the map;
            drag to move when zoomed in.
          </p>
        </div>

        {/* Always rendered, so the notes print correctly even during a quiz. */}
        <SitePanel
          sites={sites}
          visible={visible}
          selected={selected}
          colourOf={colourOf}
          note={note}
          className={exploring ? "" : "map-screen-hidden"}
          onSelect={select}
          onStep={step}
        />

        {!exploring && (
          <MapQuiz
            kind={mode}
            sites={sites}
            questions={questions}
            run={run}
            onAnswer={answer}
            onNext={() =>
              setRun((r) => ({
                index: r.index + 1,
                answerId: null,
                score: r.score,
              }))
            }
            onRestart={() => setRun(NEW_RUN)}
            onExplore={() => switchMode("explore")}
          />
        )}
      </div>

      <div className="map-print-key">
        <h3>Map key · site, region, significance</h3>
        <ol>
          {sites.map((site, index) => (
            <li key={site.id}>
              <b>
                {index + 1}. {site.name}
              </b>{" "}
              ({site.region}) · {site.importance}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
