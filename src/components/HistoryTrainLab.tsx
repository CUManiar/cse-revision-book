import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  HISTORY_TRAIN_STATIONS,
  type Era,
  type TrainStation,
} from "../data/historyTrain";
import {
  projectSite,
  subcontinentRivers,
  subcontinentShapes,
  subcontinentStates,
} from "../data/subcontinent";
import { sequence } from "../lib/library";
import { navigate } from "../lib/router";
import SheetFrame from "./SheetFrame";

const ERA_COLOR: Record<Era, string> = {
  Ancient: "#b45309",
  Medieval: "#1e40af",
  Modern: "#dc2626",
};

const ERA_BADGE: Record<Era, string> = {
  Ancient: "bg-amber-100 text-amber-950 border-amber-300",
  Medieval: "bg-blue-100 text-blue-950 border-blue-300",
  Modern: "bg-red-100 text-red-950 border-red-300",
};

function buildTrackPath(points: [number, number][]): string {
  if (points.length === 0) return "";
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    // Slight curve for organic railway look
    const dx = x1 - x0;
    const dy = y1 - y0;
    const cx = mx - dy * 0.12;
    const cy = my + dx * 0.12;
    d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

export default function HistoryTrainLab() {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [search, setSearch] = useState("");
  const [isMoving, setIsMoving] = useState(false);
  const [routeLabel, setRouteLabel] = useState<string | null>(null);

  const trackRef = useRef<SVGPathElement>(null);
  const stationDistRef = useRef<number[]>([]);
  const trainPosDistRef = useRef<number>(0);
  const animRafRef = useRef<number>(0);
  const autoTimerRef = useRef<number | null>(null);

  const projected = useMemo(
    () =>
      HISTORY_TRAIN_STATIONS.map((s) => ({
        station: s,
        pt: projectSite(s.lon, s.lat),
      })),
    [],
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

  // Precompute arc-length distances along the SVG path for each station
  useEffect(() => {
    const path = trackRef.current;
    if (!path) return;
    const total = path.getTotalLength();
    const samples = 800;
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
        } else if (err > bestErr + 20 && bestErr < 6) {
          break;
        }
      }
      return bestDist;
    });
    stationDistRef.current = dists;
    trainPosDistRef.current = dists[0] ?? 0;
  }, [projected, trackD]);

  const animateToStation = useCallback(
    (targetIdx: number, onArrive?: () => void) => {
      const path = trackRef.current;
      const dists = stationDistRef.current;
      if (!path || dists.length === 0) return;

      cancelAnimationFrame(animRafRef.current);
      const startDist = trainPosDistRef.current;
      const endDist = dists[targetIdx] ?? 0;
      const delta = Math.abs(endDist - startDist);
      const baseMs = Math.min(2600, Math.max(700, delta * 3.2));
      const duration = baseMs / speed;
      const t0 = performance.now();

      setIsMoving(true);
      setCurrentIdx(targetIdx);

      const step = (now: number) => {
        const raw = Math.min(1, (now - t0) / duration);
        // Smooth ease-in-out
        const eased =
          raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
        const d = startDist + (endDist - startDist) * eased;
        trainPosDistRef.current = d;

        const p = path.getPointAtLength(d);
        const ahead = path.getPointAtLength(
          Math.min(path.getTotalLength(), d + (endDist >= startDist ? 2 : -2)),
        );
        const angle =
          endDist >= startDist
            ? (Math.atan2(ahead.y - p.y, ahead.x - p.x) * 180) / Math.PI
            : (Math.atan2(p.y - ahead.y, p.x - ahead.x) * 180) / Math.PI;

        setTrainPose({ x: p.x, y: p.y, angle });

        if (raw < 1) {
          animRafRef.current = requestAnimationFrame(step);
        } else {
          setIsMoving(false);
          onArrive?.();
        }
      };

      animRafRef.current = requestAnimationFrame(step);
    },
    [speed],
  );

  // Auto-advance loop when playing
  useEffect(() => {
    if (!playing) {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      return;
    }

    const scheduleNext = (idx: number) => {
      autoTimerRef.current = window.setTimeout(
        () => {
          const next = (idx + 1) % HISTORY_TRAIN_STATIONS.length;
          setRouteLabel(null);
          animateToStation(next, () => {
            if (playing) scheduleNext(next);
          });
        },
        2200 / speed,
      );
    };

    if (!isMoving) {
      scheduleNext(currentIdx);
    }

    return () => {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [playing, currentIdx, isMoving, speed, animateToStation]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(animRafRef.current);
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
      }
    };
  }, []);

  const jumpToStation = (idx: number, reason?: string) => {
    setPlaying(false);
    setRouteLabel(reason ?? null);
    animateToStation(idx);
  };

  const normalizedSearch = search.trim().toLowerCase();
  const searchMatches = useMemo(() => {
    if (!normalizedSearch) return [];
    return HISTORY_TRAIN_STATIONS.map((s, idx) => ({ s, idx })).filter(
      ({ s }) =>
        s.name.toLowerCase().includes(normalizedSearch) ||
        s.region.toLowerCase().includes(normalizedSearch) ||
        s.era.toLowerCase().includes(normalizedSearch) ||
        s.period.toLowerCase().includes(normalizedSearch) ||
        s.headline.toLowerCase().includes(normalizedSearch) ||
        s.keywords.some((k) => k.includes(normalizedSearch)),
    );
  }, [normalizedSearch]);

  const onSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (searchMatches.length === 0) return;
    const first = searchMatches[0];
    jumpToStation(
      first.idx,
      `Routed via "${search.trim()}" → ${first.s.name} (${first.s.period})`,
    );
  };

  const active: TrainStation = HISTORY_TRAIN_STATIONS[currentIdx];

  return (
    <SheetFrame
      badge="Experimental · History Lab"
      title="History Express · India Map Train"
      pageNo={1}
      totalPages={sequence.length}
      headerRight={
        <span className="font-sans text-xs font-bold text-stone-600">
          {HISTORY_TRAIN_STATIONS.length} stations · Ancient → Modern
        </span>
      }
    >
      <div className="space-y-4 font-sans">
        {/* Controls + Tiny Keyword Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-300 bg-[#fffdf7] p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setRouteLabel(null);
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
              onClick={() =>
                jumpToStation(
                  (currentIdx - 1 + HISTORY_TRAIN_STATIONS.length) %
                    HISTORY_TRAIN_STATIONS.length,
                )
              }
              aria-label="Previous station"
              className="min-h-[34px] rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-amber-50"
            >
              ← Prev
            </button>

            <button
              type="button"
              onClick={() =>
                jumpToStation((currentIdx + 1) % HISTORY_TRAIN_STATIONS.length)
              }
              aria-label="Next station"
              className="min-h-[34px] rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-amber-50"
            >
              Next →
            </button>

            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
              className="min-h-[34px] rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 hover:bg-stone-100"
              title="Toggle train speed"
            >
              {speed}x
            </button>
          </div>

          {/* Tiny Search Box for Keyword → Animated Route */}
          <form
            onSubmit={onSearchSubmit}
            className="relative flex items-center gap-1.5"
          >
            <label htmlFor="train-search" className="sr-only">
              Search period or keyword
            </label>
            <input
              id="train-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Route keyword (e.g. ashoka, 1857, salt)..."
              className="h-[34px] w-56 rounded-lg border border-stone-300 bg-white px-2.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-blue-700 focus:outline-none sm:w-64"
            />
            <button
              type="submit"
              disabled={searchMatches.length === 0}
              className="h-[34px] rounded-lg bg-slate-900 px-2.5 text-xs font-bold text-white transition hover:bg-blue-800 disabled:opacity-40"
            >
              Route
            </button>
          </form>
        </div>

        {/* Live Search Matches Pills */}
        {normalizedSearch && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-stone-500">Matches:</span>
            {searchMatches.length === 0 ? (
              <span className="text-stone-500">
                No station matches "{search}".
              </span>
            ) : (
              searchMatches.map(({ s, idx }) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() =>
                    jumpToStation(
                      idx,
                      `Routed via "${search.trim()}" → ${s.name} (${s.period})`,
                    )
                  }
                  className="rounded-full border border-blue-300 bg-blue-50 px-2.5 py-0.5 font-bold text-blue-900 hover:bg-blue-100"
                >
                  {s.order}. {s.name} ({s.period})
                </button>
              ))
            )}
          </div>
        )}

        {routeLabel && (
          <div
            aria-live="polite"
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950"
          >
            🚂 {routeLabel}
          </div>
        )}

        {/* Map + Active Station Card */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
          {/* Indian Map SVG with Railway Track & Animated Train */}
          <div className="relative overflow-hidden rounded-2xl border-2 border-stone-300 bg-[#e4eef8] shadow-inner">
            <svg
              viewBox="115 45 470 490"
              className="block h-auto w-full select-none"
              role="img"
              aria-label="Indian map with History Express railway route"
            >
              {/* Subcontinent landmass */}
              {subcontinentShapes.map((shape) => (
                <path
                  key={shape.name}
                  d={shape.path}
                  fill={shape.name === "India" ? "#fffdf7" : "#f3ede0"}
                  stroke="#b8a58e"
                  strokeWidth={shape.name === "India" ? 1.2 : 0.7}
                />
              ))}

              {/* Indian state borders */}
              {subcontinentStates.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke="#d7c4a7"
                  strokeWidth={0.6}
                  strokeDasharray="2 2"
                />
              ))}

              {/* Rivers */}
              {subcontinentRivers.map((r, i) => (
                <path
                  key={`${r.name}-${i}`}
                  d={r.path}
                  fill="none"
                  stroke="#8bb8de"
                  strokeWidth={0.85}
                  opacity={0.7}
                />
              ))}

              {/* Railway Track Bed + Sleepers */}
              <path
                ref={trackRef}
                d={trackD}
                fill="none"
                stroke="#44403c"
                strokeWidth={3}
                strokeOpacity={0.35}
                strokeLinecap="round"
              />
              <path
                d={trackD}
                fill="none"
                stroke="#78716c"
                strokeWidth={5}
                strokeDasharray="1.5 6"
                strokeOpacity={0.5}
              />

              {/* Station Pins */}
              {projected.map(({ station, pt }, idx) => {
                const isActive = idx === currentIdx;
                const color = ERA_COLOR[station.era];
                return (
                  <g
                    key={station.id}
                    className="cursor-pointer"
                    onClick={() => jumpToStation(idx)}
                  >
                    {isActive && (
                      <circle
                        cx={pt[0]}
                        cy={pt[1]}
                        r={12}
                        fill={color}
                        fillOpacity={0.22}
                      />
                    )}
                    <circle
                      cx={pt[0]}
                      cy={pt[1]}
                      r={isActive ? 6.5 : 4.5}
                      fill={color}
                      stroke="#fff"
                      strokeWidth={1.6}
                    />
                    {isActive && (
                      <g transform={`translate(${pt[0]}, ${pt[1] - 13})`}>
                        <rect
                          x={-44}
                          y={-15}
                          width={88}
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
                {/* Headlamp beam when moving */}
                {isMoving && (
                  <polygon
                    points="10,0 26,-7 26,7"
                    fill="#fde047"
                    fillOpacity={0.45}
                  />
                )}
                {/* Train body */}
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
                {/* Boiler & chimney */}
                <circle cx={6} cy={0} r={3.2} fill="#dc2626" />
                <rect x={-9} y={-4} width={6} height={8} rx={1} fill="#b45309" />
                {/* Steam puff when chugging */}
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

            {/* Era Legend */}
            <div className="flex flex-wrap items-center gap-3 border-t border-stone-300 bg-[#fffdf7]/90 px-3 py-1.5 text-[11px] font-bold text-stone-700">
              {(["Ancient", "Medieval", "Modern"] as const).map((era) => (
                <button
                  key={era}
                  type="button"
                  onClick={() => {
                    const idx = HISTORY_TRAIN_STATIONS.findIndex(
                      (s) => s.era === era,
                    );
                    if (idx >= 0) jumpToStation(idx, `Jumped to ${era} India`);
                  }}
                  className="inline-flex items-center gap-1.5 hover:underline"
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: ERA_COLOR[era] }}
                  />
                  {era}
                </button>
              ))}
            </div>
          </div>

          {/* Active Station Details Card */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-stone-800 bg-[#fffdf7] p-4 shadow-sm">
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${ERA_BADGE[active.era]}`}
                >
                  {active.era} India · Stop {active.order}/
                  {HISTORY_TRAIN_STATIONS.length}
                </span>
                <span className="text-xs font-bold text-red-700">
                  {active.period}
                </span>
              </div>

              <h3 className="font-marker text-2xl font-bold text-slate-900">
                {active.name}{" "}
                <span className="font-sans text-xs font-semibold text-stone-500">
                  ({active.region})
                </span>
              </h3>
              <p className="mt-1 text-sm font-bold text-blue-900">
                {active.headline}
              </p>

              <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-stone-800 sm:text-sm">
                {active.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>

              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
                Hook: {active.hook}
              </div>
            </div>

            {/* Station Line Strip */}
            <div className="mt-4 border-t border-stone-200 pt-3">
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Route Stops
              </div>
              <div className="flex flex-wrap gap-1">
                {HISTORY_TRAIN_STATIONS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => jumpToStation(idx)}
                    title={`${s.name} (${s.period})`}
                    className={`rounded px-1.5 py-0.5 text-[11px] font-bold transition ${
                      idx === currentIdx
                        ? "bg-slate-900 text-white"
                        : "bg-stone-100 text-stone-700 hover:bg-amber-100"
                    }`}
                  >
                    {s.order}. {s.name}
                  </button>
                ))}
              </div>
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
          <span>Click any station on the map or route strip to travel</span>
        </div>
      </div>
    </SheetFrame>
  );
}
