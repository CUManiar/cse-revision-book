import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  HISTORY_TRAINS,
  type HistoryTrain,
  type SiteIcon,
  type TrainStation,
  type WaysideBoard,
} from "../data/historyTrain";

const ICON_EMOJI: Record<SiteIcon, string> = {
  axe: "🪓",
  cave: "🪨",
  dock: "⚓",
  bath: "🧱",
  stupa: "☸️",
  pillar: "🏛️",
  temple: "🛕",
  fort: "🏰",
  book: "📜",
  coin: "🪙",
  flag: "🚩",
};
import {
  projectSite,
  subcontinentRivers,
  subcontinentShapes,
  subcontinentStates,
} from "../data/subcontinent";
import { sequence } from "../lib/library";
import { navigate } from "../lib/router";
import SheetFrame from "./SheetFrame";

function buildTrackPath(points: [number, number][]): string {
  if (points.length === 0) return "";
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const cx = mx - dy * 0.1;
    const cy = my + dx * 0.1;
    d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function HistoryTrainLab() {
  const [trainIdx, setTrainIdx] = useState(0);
  const [stationIdx, setStationIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [gateEnabled, setGateEnabled] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [search, setSearch] = useState("");
  const [isMoving, setIsMoving] = useState(false);
  const [routeBanner, setRouteBanner] = useState<string | null>(null);
  const [activeWayside, setActiveWayside] = useState<{
    board: WaysideBoard;
    nextIdx: number;
  } | null>(null);

  // Permission riddle state per station
  const [cleared, setCleared] = useState<Record<string, boolean>>({});
  const [pickedOption, setPickedOption] = useState<string | null>(null);

  const trackRef = useRef<SVGPathElement>(null);
  const stationDistRef = useRef<number[]>([]);
  const trainDistRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const pendingTargetRef = useRef<number | null>(null);

  const train: HistoryTrain = HISTORY_TRAINS[trainIdx];
  const stations = train.stations;
  const active: TrainStation = stations[stationIdx] ?? stations[0];
  const isCleared = !gateEnabled || !!cleared[active.id];

  const shuffledOptions = useMemo(
    () => shuffle(active.riddle.options),
    [active.id],
  );

  const projected = useMemo(
    () =>
      stations.map((s) => ({
        station: s,
        pt: projectSite(s.lon, s.lat),
      })),
    [stations],
  );

  const trackD = useMemo(
    () => buildTrackPath(projected.map((p) => p.pt)),
    [projected],
  );

  const [trainPose, setTrainPose] = useState<{
    x: number;
    y: number;
    angle: number;
  }>(() => ({
    x: projected[0].pt[0],
    y: projected[0].pt[1],
    angle: 0,
  }));

  // Recompute station arc-length distances whenever train changes
  useEffect(() => {
    const path = trackRef.current;
    if (!path || projected.length === 0) return;
    const total = path.getTotalLength();
    const samples = 600;
    const sampled: { dist: number; x: number; y: number }[] = [];
    for (let i = 0; i <= samples; i++) {
      const dist = (i / samples) * total;
      const p = path.getPointAtLength(dist);
      sampled.push({ dist, x: p.x, y: p.y });
    }

    let searchStart = 0;
    const dists = projected.map(({ pt }) => {
      let bestDist = sampled[searchStart]?.dist ?? 0;
      let bestErr = Infinity;
      for (let i = searchStart; i < sampled.length; i++) {
        const err = Math.hypot(sampled[i].x - pt[0], sampled[i].y - pt[1]);
        if (err < bestErr) {
          bestErr = err;
          bestDist = sampled[i].dist;
          searchStart = i;
        } else if (err > bestErr + 24 && bestErr < 8) {
          break;
        }
      }
      return bestDist;
    });

    stationDistRef.current = dists;
    const targetIdx = pendingTargetRef.current ?? 0;
    pendingTargetRef.current = null;
    const startD = dists[targetIdx] ?? 0;
    trainDistRef.current = startD;
    const p = path.getPointAtLength(startD);
    const ahead = path.getPointAtLength(Math.min(total, startD + 2));
    const angle = (Math.atan2(ahead.y - p.y, ahead.x - p.x) * 180) / Math.PI;
    setTrainPose({ x: p.x, y: p.y, angle });
    setStationIdx(targetIdx);
  }, [projected, trackD]);

  const animateSegment = useCallback(
    (
      fromDist: number,
      toDist: number,
      durationMs: number,
      onDone: () => void,
    ) => {
      const path = trackRef.current;
      if (!path) return;
      cancelAnimationFrame(rafRef.current);
      const t0 = performance.now();
      setIsMoving(true);

      const step = (now: number) => {
        const raw = Math.min(1, (now - t0) / durationMs);
        const eased =
          raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
        const d = fromDist + (toDist - fromDist) * eased;
        trainDistRef.current = d;

        const total = path.getTotalLength();
        const p = path.getPointAtLength(d);
        const ahead = path.getPointAtLength(
          Math.max(0, Math.min(total, d + (toDist >= fromDist ? 2 : -2))),
        );
        const angle =
          toDist >= fromDist
            ? (Math.atan2(ahead.y - p.y, ahead.x - p.x) * 180) / Math.PI
            : (Math.atan2(p.y - ahead.y, p.x - ahead.x) * 180) / Math.PI;

        setTrainPose({ x: p.x, y: p.y, angle });

        if (raw < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          setIsMoving(false);
          onDone();
        }
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [],
  );

  const moveToStation = useCallback(
    (targetIdx: number, checkWayside = true) => {
      const dists = stationDistRef.current;
      if (dists.length === 0) return;
      const fromStation = stations[stationIdx];
      const startDist = trainDistRef.current;
      const endDist = dists[targetIdx] ?? 0;

      setPickedOption(null);
      setActiveWayside(null);

      // If moving sequentially forward and this station has a wayside halt, pause midway!
      if (
        checkWayside &&
        targetIdx === stationIdx + 1 &&
        fromStation?.waysideAfter
      ) {
        const midDist = (startDist + endDist) / 2;
        const halfDuration =
          Math.min(2600, Math.max(1000, Math.abs(midDist - startDist) * 6)) /
          speed;
        animateSegment(startDist, midDist, halfDuration, () => {
          setActiveWayside({
            board: fromStation.waysideAfter!,
            nextIdx: targetIdx,
          });
        });
        return;
      }

      const duration =
        Math.min(4800, Math.max(1800, Math.abs(endDist - startDist) * 6.5)) /
        speed;
      animateSegment(startDist, endDist, duration, () => {
        setStationIdx(targetIdx);
      });
    },
    [animateSegment, speed, stationIdx, stations],
  );

  const continueFromWayside = useCallback(() => {
    if (!activeWayside) return;
    const dists = stationDistRef.current;
    const endDist = dists[activeWayside.nextIdx] ?? 0;
    const startDist = trainDistRef.current;
    const nextIdx = activeWayside.nextIdx;
    setActiveWayside(null);
    const duration =
      Math.min(2600, Math.max(1000, Math.abs(endDist - startDist) * 6)) / speed;
    animateSegment(startDist, endDist, duration, () => {
      setStationIdx(nextIdx);
    });
  }, [activeWayside, animateSegment, speed]);

  // Auto-continue wayside or advance when playing & station is cleared
  useEffect(() => {
    if (!playing || isMoving) return;

    if (activeWayside) {
      const timer = window.setTimeout(continueFromWayside, 3400 / speed);
      return () => window.clearTimeout(timer);
    }

    if (!isCleared) {
      // Wait at station for permission riddle!
      return;
    }

    const timer = window.setTimeout(() => {
      const next = (stationIdx + 1) % stations.length;
      if (next === 0) {
        setPlaying(false);
        return;
      }
      moveToStation(next, true);
    }, 2200 / speed);

    return () => window.clearTimeout(timer);
  }, [
    playing,
    isMoving,
    activeWayside,
    isCleared,
    stationIdx,
    stations.length,
    speed,
    continueFromWayside,
    moveToStation,
  ]);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const switchTrain = (nextTrainIdx: number, targetStationIdx = 0, banner?: string) => {
    cancelAnimationFrame(rafRef.current);
    setPlaying(false);
    setIsMoving(false);
    setActiveWayside(null);
    setPickedOption(null);
    setRouteBanner(banner ?? null);
    pendingTargetRef.current = targetStationIdx;
    setTrainIdx(nextTrainIdx);
    setStationIdx(targetStationIdx);
  };

  // Global search across ALL 7 trains & all stations
  const normalizedSearch = search.trim().toLowerCase();
  const globalMatches = useMemo(() => {
    if (!normalizedSearch) return [];
    const out: {
      tIdx: number;
      sIdx: number;
      train: HistoryTrain;
      station: TrainStation;
    }[] = [];
    HISTORY_TRAINS.forEach((t, tIdx) => {
      t.stations.forEach((s, sIdx) => {
        if (
          s.name.toLowerCase().includes(normalizedSearch) ||
          s.region.toLowerCase().includes(normalizedSearch) ||
          s.period.toLowerCase().includes(normalizedSearch) ||
          s.headline.toLowerCase().includes(normalizedSearch) ||
          s.keywords.some((k) => k.includes(normalizedSearch)) ||
          t.name.toLowerCase().includes(normalizedSearch)
        ) {
          out.push({ tIdx, sIdx, train: t, station: s });
        }
      });
    });
    return out;
  }, [normalizedSearch]);

  const onSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (globalMatches.length === 0) return;
    const hit = globalMatches[0];
    const banner = `Routed "${search.trim()}" → ${hit.train.name}: ${hit.station.name} (${hit.station.period})`;
    if (hit.tIdx === trainIdx) {
      setPlaying(false);
      setRouteBanner(banner);
      moveToStation(hit.sIdx, false);
    } else {
      switchTrain(hit.tIdx, hit.sIdx, banner);
    }
  };

  const onAnswerRiddle = (opt: string) => {
    if (cleared[active.id]) return;
    setPickedOption(opt);
    if (opt === active.riddle.answer) {
      setCleared((prev) => ({ ...prev, [active.id]: true }));
    }
  };

  const clearedCount = stations.filter((s) => cleared[s.id]).length;

  return (
    <SheetFrame
      badge="Experimental · History Train Lab"
      title={train.name}
      pageNo={1}
      totalPages={sequence.length}
      headerRight={
        <span className="font-sans text-xs font-bold text-stone-700">
          {train.subtitle}
        </span>
      }
    >
      <div className="space-y-4 font-sans">
        {/* 7 Era Trains Selector */}
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Select History Train"
        >
          {HISTORY_TRAINS.map((t, idx) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={idx === trainIdx}
              onClick={() => switchTrain(idx, 0)}
              className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                idx === trainIdx
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:bg-amber-50"
              }`}
            >
              {t.number}. {t.name.replace(" Express", "")}
            </button>
          ))}
        </div>

        {/* Controls + Tiny Keyword Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-300 bg-[#fffdf7] p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setRouteBanner(null);
                setPlaying((p) => !p);
              }}
              className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-bold transition ${
                playing
                  ? "border-red-700 bg-red-600 text-white"
                  : "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800"
              }`}
            >
              {playing ? "⏸ Pause" : "▶ Play"}
            </button>

            <button
              type="button"
              disabled={isMoving}
              onClick={() => {
                setPlaying(false);
                setRouteBanner(null);
                moveToStation(
                  (stationIdx - 1 + stations.length) % stations.length,
                  false,
                );
              }}
              className="min-h-[34px] rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-amber-50 disabled:opacity-40"
            >
              ← Prev
            </button>

            <button
              type="button"
              disabled={isMoving || (!isCleared && gateEnabled)}
              onClick={() => {
                setPlaying(false);
                setRouteBanner(null);
                moveToStation((stationIdx + 1) % stations.length, true);
              }}
              title={
                !isCleared && gateEnabled
                  ? "Answer the station riddle to unlock departure"
                  : "Depart to next station"
              }
              className="min-h-[34px] rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-amber-50 disabled:opacity-40"
            >
              {isCleared ? "Depart Next →" : "🔒 Solve to Depart"}
            </button>

            <button
              type="button"
              onClick={() =>
                setSpeed((s) => (s === 0.5 ? 1 : s === 1 ? 2 : 0.5))
              }
              className="min-h-[34px] rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100"
              title="Cycle train travel speed"
            >
              {speed}x
            </button>

            <button
              type="button"
              aria-pressed={gateEnabled}
              onClick={() => setGateEnabled((g) => !g)}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                gateEnabled
                  ? "border-amber-500 bg-amber-50 text-amber-950"
                  : "border-stone-300 bg-white text-stone-600"
              }`}
              title="Toggle departure riddle gate"
            >
              {gateEnabled ? "Riddle Gate: ON" : "Free Explore"}
            </button>
          </div>

          <form
            onSubmit={onSearchSubmit}
            className="flex items-center gap-1.5"
          >
            <label htmlFor="train-search" className="sr-only">
              Search period or keyword
            </label>
            <input
              id="train-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search keyword (e.g. maski, dandi, pgw)..."
              className="h-[34px] w-52 rounded-lg border border-stone-300 bg-white px-2.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-blue-700 focus:outline-none sm:w-60"
            />
            <button
              type="submit"
              disabled={globalMatches.length === 0}
              className="h-[34px] rounded-lg bg-slate-900 px-2.5 text-xs font-bold text-white transition hover:bg-blue-800 disabled:opacity-40"
            >
              Route
            </button>
          </form>
        </div>

        {/* Live Search Matches */}
        {normalizedSearch && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-stone-500">Matches:</span>
            {globalMatches.length === 0 ? (
              <span className="text-stone-500">
                No station matches "{search}".
              </span>
            ) : (
              globalMatches.slice(0, 6).map(({ tIdx, sIdx, train: t, station: s }) => (
                <button
                  key={`${t.id}-${s.id}`}
                  type="button"
                  onClick={() => {
                    const msg = `Routed "${search.trim()}" → ${t.name}: ${s.name}`;
                    if (tIdx === trainIdx) {
                      setPlaying(false);
                      setRouteBanner(msg);
                      moveToStation(sIdx, false);
                    } else {
                      switchTrain(tIdx, sIdx, msg);
                    }
                  }}
                  className="rounded-full border border-blue-300 bg-blue-50 px-2.5 py-0.5 font-bold text-blue-900 hover:bg-blue-100"
                >
                  {t.number}. {s.name} ({s.period})
                </button>
              ))
            )}
          </div>
        )}

        {routeBanner && (
          <div
            aria-live="polite"
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950"
          >
            🚂 {routeBanner}
          </div>
        )}

        {/* Map + Details & Departure Riddle */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.28fr_1fr]">
          {/* Consistent Indian Map with Artifact Icons & Junction/Station Buildings */}
          <div
            className="relative overflow-hidden rounded-2xl border-2 border-stone-300 shadow-inner"
            style={{ backgroundColor: "#e4eef8" }}
          >
            <svg
              viewBox="115 45 470 490"
              className="block h-auto w-full select-none"
              role="img"
              aria-label={`${train.name} route across India`}
            >
              {subcontinentShapes.map((shape) => (
                <path
                  key={shape.name}
                  d={shape.path}
                  fill={shape.name === "India" ? "#fffdf7" : "#f3ede0"}
                  stroke="#b8a58e"
                  strokeWidth={shape.name === "India" ? 1.2 : 0.7}
                />
              ))}

              {subcontinentStates.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke="#d7c4a7"
                  strokeWidth={0.55}
                  strokeDasharray="2 2"
                />
              ))}

              {subcontinentRivers.map((r, i) => (
                <path
                  key={`${r.name}-${i}`}
                  d={r.path}
                  fill="none"
                  stroke="#7aaed6"
                  strokeWidth={0.8}
                  opacity={0.65}
                />
              ))}

              {/* Subtle, ultra-light directional route line */}
              <path
                ref={trackRef}
                d={trackD}
                fill="none"
                stroke={train.accent}
                strokeWidth={1.35}
                strokeDasharray="3 4"
                strokeOpacity={0.28}
                strokeLinecap="round"
              />

              {/* Junctions (Big Buildings) & Stations (Small Shelters) + Artifact Icons */}
              {projected.map(({ station, pt }, idx) => {
                const isActive = idx === stationIdx && !activeWayside;
                const isDone = !!cleared[station.id];
                const fillCol = isDone ? "#15803d" : train.accent;
                const isJunc = !!station.isJunction;
                return (
                  <g
                    key={station.id}
                    className="cursor-pointer"
                    onClick={() => {
                      if (gateEnabled && !isCleared && idx > stationIdx) return;
                      setPlaying(false);
                      moveToStation(idx, false);
                    }}
                  >
                    {isActive && (
                      <circle
                        cx={pt[0]}
                        cy={pt[1]}
                        r={isJunc ? 16 : 12}
                        fill={train.accent}
                        fillOpacity={0.22}
                      />
                    )}

                    {isJunc ? (
                      /* Big Junction Building */
                      <g transform={`translate(${pt[0]}, ${pt[1]})`}>
                        <rect
                          x={-9}
                          y={-3}
                          width={18}
                          height={9}
                          rx={1.5}
                          fill={fillCol}
                          stroke="#fff"
                          strokeWidth={1.2}
                        />
                        <rect
                          x={-4.5}
                          y={-9}
                          width={9}
                          height={6}
                          rx={1}
                          fill={fillCol}
                          stroke="#fff"
                          strokeWidth={1}
                        />
                        <polygon
                          points="-6,-9 0,-14 6,-9"
                          fill="#181613"
                          stroke="#fff"
                          strokeWidth={0.8}
                        />
                        <circle cx={0} cy={-6} r={1.6} fill="#fde047" />
                        <rect x={-6.5} y={0} width={3} height={5} rx={0.8} fill="#fffdf7" />
                        <rect x={3.5} y={0} width={3} height={5} rx={0.8} fill="#fffdf7" />
                      </g>
                    ) : (
                      /* Small Station Shelter */
                      <g transform={`translate(${pt[0]}, ${pt[1]})`}>
                        <rect
                          x={-5.5}
                          y={-2}
                          width={11}
                          height={6}
                          rx={1}
                          fill={fillCol}
                          stroke="#fff"
                          strokeWidth={1.1}
                        />
                        <polygon
                          points="-6.5,-2 0,-6.5 6.5,-2"
                          fill="#181613"
                          stroke="#fff"
                          strokeWidth={0.7}
                        />
                      </g>
                    )}

                    {/* Creative Site / Artifact Icon Badge */}
                    <g
                      transform={`translate(${pt[0] + (isJunc ? 12 : 8.5)}, ${
                        pt[1] - (isJunc ? 9 : 6)
                      })`}
                    >
                      <circle
                        cx={0}
                        cy={0}
                        r={6.2}
                        fill="#fffdf7"
                        fillOpacity={0.94}
                        stroke={isActive ? "#181613" : "#d6d3d1"}
                        strokeWidth={0.9}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="7.5"
                        y={0.4}
                      >
                        {ICON_EMOJI[station.icon]}
                      </text>
                    </g>

                    {isActive && (
                      <g transform={`translate(${pt[0]}, ${pt[1] - (isJunc ? 20 : 15)})`}>
                        <rect
                          x={-52}
                          y={-15}
                          width={104}
                          height={15}
                          rx={4}
                          fill="#181613"
                        />
                        <text
                          textAnchor="middle"
                          y={-4.5}
                          fill="#fff"
                          fontSize="8.5"
                          fontWeight="700"
                        >
                          {station.order}. {station.name}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Animated Locomotive */}
              <g
                transform={`translate(${trainPose.x}, ${trainPose.y}) rotate(${trainPose.angle})`}
              >
                {isMoving && (
                  <polygon
                    points="10,0 26,-7 26,7"
                    fill="#fde047"
                    fillOpacity={0.5}
                  />
                )}
                <rect
                  x={-11}
                  y={-6}
                  width={20}
                  height={12}
                  rx={3}
                  fill="#181613"
                  stroke="#fde047"
                  strokeWidth={1.4}
                />
                <circle cx={6} cy={0} r={3.2} fill={train.accent} />
                <rect x={-9} y={-4} width={6} height={8} rx={1} fill="#b45309" />
                {isMoving && (
                  <circle
                    cx={-14}
                    cy={-4}
                    r={3.5}
                    fill="#ffffff"
                    fillOpacity={0.85}
                  />
                )}
              </g>
            </svg>

            {/* Wayside Signal Halt Board Overlay */}
            {activeWayside && (
              <div
                aria-live="polite"
                className="absolute inset-x-3 bottom-10 z-10 rounded-xl border-2 border-amber-500 bg-[#fffdf7]/95 p-3 shadow-lg backdrop-blur-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded bg-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                      ⚡ Wayside Halt · {activeWayside.board.tag}
                    </span>
                    <h4 className="mt-1 font-marker text-lg font-bold text-slate-900">
                      {activeWayside.board.title}
                    </h4>
                    <p className="text-xs text-stone-800">
                      {activeWayside.board.fact}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={continueFromWayside}
                    className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    Continue →
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-300 bg-[#fffdf7]/90 px-3 py-1.5 text-[11px] font-bold text-stone-700">
              <span>🏛️ Big = Junction · 🏠 Small = Station · Chronological Route</span>
              <span>
                Cleared: {clearedCount}/{stations.length}
              </span>
            </div>
          </div>

          {/* Right Panel: Station Details + Permission Riddle */}
          <div className="flex flex-col gap-3">
            {/* Details Card */}
            <div className="rounded-2xl border-2 border-stone-800 bg-[#fffdf7] p-4 shadow-sm">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${train.badge}`}
                  >
                    Stop {active.order}/{stations.length}
                  </span>
                  {active.isJunction && (
                    <span className="rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                      🏛️ Junction
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold text-red-700">
                  {active.period}
                </span>
              </div>

              <h3 className="font-marker text-2xl font-bold text-slate-900">
                {ICON_EMOJI[active.icon]} {active.name}{" "}
                <span className="font-sans text-xs font-semibold text-stone-500">
                  ({active.region})
                </span>
              </h3>
              <p className="mt-0.5 text-sm font-bold text-blue-900">
                {active.headline}
              </p>

              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-stone-800 sm:text-sm">
                {active.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>

              <div className="mt-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950">
                Hook: {active.hook}
              </div>
            </div>

            {/* Departure Permission Riddle */}
            <div className="rounded-2xl border border-stone-300 bg-white p-3.5 shadow-xs">
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-900">
                  {cleared[active.id]
                    ? "🟢 Green Signal — Ready to Depart!"
                    : "🚦 Station Departure Riddle"}
                </span>
                {gateEnabled && !cleared[active.id] && (
                  <span className="text-[11px] text-amber-800">
                    Answer to unlock next stop
                  </span>
                )}
              </div>

              <p className="mb-2 text-xs font-semibold text-stone-800">
                {active.riddle.question}
              </p>

              <div className="grid grid-cols-1 gap-1.5">
                {shuffledOptions.map((opt) => {
                  const isAns = opt === active.riddle.answer;
                  const isPicked = opt === pickedOption;
                  const showResult = cleared[active.id] || isPicked;
                  let cls =
                    "border-stone-300 bg-[#fffdf7] text-stone-800 hover:border-blue-600 hover:bg-blue-50/40";
                  if (showResult) {
                    if (isAns && (cleared[active.id] || isPicked)) {
                      cls =
                        "border-emerald-600 bg-emerald-50 text-emerald-950 font-bold";
                    } else if (isPicked && !isAns) {
                      cls = "border-red-600 bg-red-50 text-red-900";
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={!!cleared[active.id]}
                      onClick={() => onAnswerRiddle(opt)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {pickedOption && (
                <div
                  aria-live="polite"
                  className={`mt-2 rounded-lg px-2.5 py-1.5 text-xs ${
                    cleared[active.id]
                      ? "bg-emerald-50 text-emerald-950"
                      : "bg-red-50 text-red-900"
                  }`}
                >
                  {cleared[active.id] ? "✓ " : "Try again: "}
                  {cleared[active.id]
                    ? active.riddle.explain
                    : "Hint — re-read the station facts above!"}
                </div>
              )}
            </div>

            {/* Station Line Strip */}
            <div className="flex flex-wrap gap-1">
              {stations.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={gateEnabled && !isCleared && idx > stationIdx}
                  onClick={() => {
                    setPlaying(false);
                    moveToStation(idx, false);
                  }}
                  className={`rounded px-1.5 py-0.5 text-[11px] font-bold transition disabled:opacity-40 ${
                    idx === stationIdx
                      ? "bg-slate-900 text-white"
                      : cleared[s.id]
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-stone-100 text-stone-700 hover:bg-amber-100"
                  }`}
                >
                  {s.order}. {s.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 text-xs text-stone-600">
          <button
            type="button"
            onClick={() => navigate("index", "history")}
            className="font-bold text-blue-800 underline underline-offset-4 hover:text-blue-950"
          >
            ← Back to History Index
          </button>
          <span>7 Era Trains · Geographical North→West→South→East</span>
        </div>
      </div>
    </SheetFrame>
  );
}
