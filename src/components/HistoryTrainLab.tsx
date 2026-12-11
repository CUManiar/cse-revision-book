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

type StationRiddle = {
  question: string;
  options: string[];
  answer: string;
  explain: string;
};

function getStationRiddles(
  station: TrainStation,
  train: HistoryTrain,
): StationRiddle[] {
  // Strictly stay within the SAME period/train — never mix different periods
  const others = train.stations.filter((s) => s.id !== station.id);

  // Deterministic pseudo-random pick of distractors based on station id
  let seed = 0;
  for (let i = 0; i < station.id.length; i++) {
    seed = (seed * 31 + station.id.charCodeAt(i)) % 100000;
  }
  const pickOthers = (offset: number) => {
    const picked: TrainStation[] = [];
    for (let i = 0; i < others.length && picked.length < 3; i++) {
      const cand = others[(seed + offset + i * 7) % others.length];
      if (!picked.some((p) => p.id === cand.id)) {
        picked.push(cand);
      }
    }
    return picked;
  };

  const d1 = pickOthers(3);
  const factAns = station.facts[0] ?? station.hook;
  const q2: StationRiddle = {
    question: `Attempt 2 — Within ${train.name}, which milestone belongs to ${station.name}?`,
    options: [factAns, ...d1.map((s) => s.facts[0] ?? s.hook)],
    answer: factAns,
    explain: `${station.name}: ${factAns}`,
  };

  const d2 = pickOthers(11);
  const periodAns = `${station.period} — ${station.headline}`;
  const q3: StationRiddle = {
    question: `Attempt 3 — Match ${station.name} to its chronological phase in this period:`,
    options: [periodAns, ...d2.map((s) => `${s.period} — ${s.headline}`)],
    answer: periodAns,
    explain: `${station.name} (${station.region}): ${periodAns}. Hook: ${station.hook}`,
  };

  return [station.riddle, q2, q3];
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

  // Permission riddle state per station (3 attempts + 3-min period overview modal)
  const [cleared, setCleared] = useState<Record<string, boolean>>({});
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [attemptsMap, setAttemptsMap] = useState<Record<string, number>>({});
  const [wrongFeedback, setWrongFeedback] = useState<{
    correctAnswer: string;
    explain: string;
    attemptsUsed: number;
  } | null>(null);
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [modalSecondsLeft, setModalSecondsLeft] = useState(180);
  const [showPeriodChart, setShowPeriodChart] = useState(true);
  const [hoveredStationId, setHoveredStationId] = useState<string | null>(null);
  const autoDepartRef = useRef<number>(0);

  const trackRef = useRef<SVGPathElement>(null);
  const stationDistRef = useRef<number[]>([]);
  const trainDistRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const pendingTargetRef = useRef<number | null>(null);

  const train: HistoryTrain = HISTORY_TRAINS[trainIdx];
  const stations = train.stations;
  const active: TrainStation = stations[stationIdx] ?? stations[0];
  const isCleared = !gateEnabled || !!cleared[active.id];

  const stationRiddles = useMemo(
    () => getStationRiddles(active, train),
    [active, train],
  );
  const activeAttempts = attemptsMap[active.id] ?? 0;
  const currentRiddle =
    stationRiddles[Math.min(activeAttempts, stationRiddles.length - 1)];

  const shuffledOptions = useMemo(
    () => shuffle(currentRiddle.options),
    [active.id, activeAttempts, currentRiddle.options],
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
    if (!playing || isMoving || periodModalOpen) return;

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
    }, 1200 / speed);

    return () => window.clearTimeout(timer);
  }, [
    playing,
    isMoving,
    periodModalOpen,
    activeWayside,
    isCleared,
    stationIdx,
    stations.length,
    speed,
    continueFromWayside,
    moveToStation,
  ]);

  // 3-minute countdown timer when period overview modal is open
  useEffect(() => {
    if (!periodModalOpen) return;
    if (modalSecondsLeft <= 0) return;
    const t = window.setInterval(() => {
      setModalSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [periodModalOpen, modalSecondsLeft]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(autoDepartRef.current);
    };
  }, []);

  const switchTrain = (nextTrainIdx: number, targetStationIdx = 0, banner?: string) => {
    cancelAnimationFrame(rafRef.current);
    window.clearTimeout(autoDepartRef.current);
    setPlaying(false);
    setIsMoving(false);
    setActiveWayside(null);
    setPickedOption(null);
    setWrongFeedback(null);
    setPeriodModalOpen(false);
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
    if (cleared[active.id] || wrongFeedback || periodModalOpen) return;
    setPickedOption(opt);
    if (opt === currentRiddle.answer) {
      setCleared((prev) => ({ ...prev, [active.id]: true }));
      setWrongFeedback(null);
      // Auto-depart to next station even if Play wasn't toggled on
      if (!playing && stationIdx + 1 < stations.length) {
        window.clearTimeout(autoDepartRef.current);
        autoDepartRef.current = window.setTimeout(() => {
          moveToStation(stationIdx + 1, true);
        }, 1100);
      }
    } else {
      const nextAttempts = activeAttempts + 1;
      if (nextAttempts >= 3) {
        setAttemptsMap((prev) => ({ ...prev, [active.id]: 3 }));
        setPlaying(false);
        setModalSecondsLeft(180);
        setPeriodModalOpen(true);
      } else {
        setWrongFeedback({
          correctAnswer: currentRiddle.answer,
          explain: currentRiddle.explain,
          attemptsUsed: nextAttempts,
        });
      }
    }
  };

  const advanceToNextQuestion = () => {
    if (!wrongFeedback) return;
    setAttemptsMap((prev) => ({
      ...prev,
      [active.id]: wrongFeedback.attemptsUsed,
    }));
    setWrongFeedback(null);
    setPickedOption(null);
  };

  const completePeriodModal = () => {
    if (modalSecondsLeft > 0) return;
    setPeriodModalOpen(false);
    setWrongFeedback(null);
    setPickedOption(null);
    setCleared((prev) => ({ ...prev, [active.id]: true }));
    if (stationIdx + 1 < stations.length) {
      window.clearTimeout(autoDepartRef.current);
      autoDepartRef.current = window.setTimeout(() => {
        moveToStation(stationIdx + 1, true);
      }, 600);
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

        {/* Know The Period — Station Chart Board on top of Map */}
        <section
          aria-label="Know The Period Station Chart"
          className="rounded-2xl border-2 border-stone-800 bg-[#fffdf7] shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-amber-50/70 px-3.5 py-2 rounded-t-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Know The Period
              </span>
              <h3 className="font-marker text-base font-bold text-slate-900 sm:text-lg">
                {train.name} — Station Chart
              </h3>
              <span className="hidden text-xs font-semibold text-stone-600 md:inline">
                ({train.subtitle})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPeriodChart((v) => !v)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-800 hover:bg-amber-100"
            >
              {showPeriodChart ? "Hide Chart ▲" : "Show Chart ▼"}
            </button>
          </div>

          {showPeriodChart && (
            <div className="space-y-3 p-3.5 text-xs">
              {/* Chronological Multi-Dynasty / Phase Sequence */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Chronological Dynasties & Phases
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
                  {train.knowThePeriod.dynasties.map((d, i) => (
                    <div
                      key={d.dynasty}
                      className="rounded-xl border border-stone-300 bg-white px-2.5 py-2"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-slate-900">
                          {i + 1}. {d.dynasty}
                        </span>
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                          {d.span}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] font-semibold text-blue-900">
                        {d.keyRulers}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-stone-700">
                        {d.note}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5 Station Chart Columns */}
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-xl border border-stone-200 bg-white p-2.5">
                  <div className="mb-1 font-bold text-slate-900">👑 Kings / Figures</div>
                  <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-stone-800">
                    {train.knowThePeriod.kings.map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-stone-200 bg-white p-2.5">
                  <div className="mb-1 font-bold text-slate-900">📖 Terminologies</div>
                  <ul className="space-y-1 text-[11px] text-stone-800">
                    {train.knowThePeriod.terminologies.map((t) => (
                      <li key={t.term}>
                        <strong className="text-slate-900">{t.term}:</strong> {t.meaning}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-stone-200 bg-white p-2.5">
                  <div className="mb-1 font-bold text-slate-900">🏛️ Architecture</div>
                  <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-stone-800">
                    {train.knowThePeriod.architecture.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-stone-200 bg-white p-2.5">
                  <div className="mb-1 font-bold text-slate-900">📜 Literature</div>
                  <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-stone-800">
                    {train.knowThePeriod.literature.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-stone-200 bg-white p-2.5">
                  <div className="mb-1 font-bold text-slate-900">⚙️ Practices</div>
                  <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-stone-800">
                    {train.knowThePeriod.practices.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>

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
                    onMouseEnter={() => setHoveredStationId(station.id)}
                    onMouseLeave={() =>
                      setHoveredStationId((prev) =>
                        prev === station.id ? null : prev,
                      )
                    }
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

                    {/* Creative Site / Artifact Icon Badge (hidden on base layer when hovered so enlarged overlay takes over) */}
                    {hoveredStationId !== station.id && (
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
                    )}

                    {isActive && (
                      <g transform={`translate(${pt[0]}, ${pt[1] - (isJunc ? 8 : 4)})`}>
                        <circle
                          cx={0}
                          cy={isJunc ? 8 : 4}
                          r={16}
                          fill="#dc2626"
                          fillOpacity={0.18}
                          stroke="#dc2626"
                          strokeWidth={1.2}
                          strokeDasharray="3 2"
                        />
                        <path
                          d="M 0 0 C -6 -8 -8.5 -13 -8.5 -17.5 A 8.5 8.5 0 1 1 8.5 -17.5 C 8.5 -13 6 -8 0 0 Z"
                          fill="#dc2626"
                          stroke="#fff"
                          strokeWidth={1.5}
                        />
                        <circle cx={0} cy={-17.5} r={3.2} fill="#fff" />
                        <g
                          transform={`translate(${Math.max(
                            120 + (Math.max(88, `${station.order}. ${station.name}`.length * 5.2 + 18) / 2) - pt[0],
                            Math.min(
                              580 - (Math.max(88, `${station.order}. ${station.name}`.length * 5.2 + 18) / 2) - pt[0],
                              0,
                            ),
                          )}, -31)`}
                        >
                          {(() => {
                            const label = `${station.order}. ${station.name}`;
                            const pillW = Math.max(88, label.length * 5.2 + 18);
                            return (
                              <>
                                <rect
                                  x={-pillW / 2}
                                  y={-14}
                                  width={pillW}
                                  height={15}
                                  rx={4}
                                  fill="#181613"
                                />
                                <text
                                  textAnchor="middle"
                                  y={-4}
                                  fill="#fff"
                                  fontSize="8.5"
                                  fontWeight="700"
                                >
                                  {label}
                                </text>
                              </>
                            );
                          })()}
                        </g>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Enlarged Hovered Artifact Icon & Label Overlay */}
              {hoveredStationId &&
                (() => {
                  const hit = projected.find(
                    (p) => p.station.id === hoveredStationId,
                  );
                  if (!hit) return null;
                  const { station, pt } = hit;
                  const isJunc = !!station.isJunction;
                  const ix = pt[0] + (isJunc ? 12 : 8.5);
                  const iy = pt[1] - (isJunc ? 9 : 6);
                  const label = `${station.order}. ${station.name}`;
                  const pillW = Math.max(88, label.length * 5.2 + 18);
                  const dx = Math.max(
                    120 + pillW / 2 - ix,
                    Math.min(580 - pillW / 2 - ix, 0),
                  );
                  return (
                    <g
                      transform={`translate(${ix}, ${iy})`}
                      style={{ pointerEvents: "none" }}
                    >
                      <circle
                        cx={0}
                        cy={0}
                        r={15}
                        fill="#fffdf7"
                        stroke={train.accent}
                        strokeWidth={1.8}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="17"
                        y={0.5}
                      >
                        {ICON_EMOJI[station.icon]}
                      </text>
                      <g transform={`translate(${dx}, -20)`}>
                        <rect
                          x={-pillW / 2}
                          y={-13}
                          width={pillW}
                          height={14}
                          rx={4}
                          fill="#181613"
                        />
                        <text
                          textAnchor="middle"
                          y={-3.5}
                          fill="#fff"
                          fontSize="8.2"
                          fontWeight="700"
                        >
                          {label}
                        </text>
                      </g>
                    </g>
                  );
                })()}

              {/* Wayside Halt Map Pins (highlights exact locations on the map) */}
              {activeWayside &&
                (activeWayside.board.pins && activeWayside.board.pins.length > 0
                  ? activeWayside.board.pins.map((pin) => {
                      const [px, py] = projectSite(pin.lon, pin.lat);
                      return (
                        <g key={pin.name} transform={`translate(${px}, ${py})`}>
                          <circle
                            cx={0}
                            cy={0}
                            r={16}
                            fill="#f59e0b"
                            fillOpacity={0.28}
                            stroke="#d97706"
                            strokeWidth={1.4}
                          />
                          <circle cx={0} cy={0} r={4} fill="#b45309" stroke="#fff" strokeWidth={1.2} />
                          <path
                            d="M 0 -2 C -6 -10 -8.5 -15 -8.5 -19.5 A 8.5 8.5 0 1 1 8.5 -19.5 C 8.5 -15 6 -10 0 -2 Z"
                            fill="#d97706"
                            stroke="#fff"
                            strokeWidth={1.5}
                          />
                          <circle cx={0} cy={-19.5} r={3} fill="#fffdf7" />
                          {(() => {
                            const pillW = Math.max(76, pin.name.length * 5.1 + 18);
                            const dx = Math.max(
                              120 + pillW / 2 - px,
                              Math.min(580 - pillW / 2 - px, 0),
                            );
                            return (
                              <g transform={`translate(${dx}, -33)`}>
                                <rect
                                  x={-pillW / 2}
                                  y={-14}
                                  width={pillW}
                                  height={15}
                                  rx={4}
                                  fill="#92400e"
                                  stroke="#fde68a"
                                  strokeWidth={0.9}
                                />
                                <text
                                  textAnchor="middle"
                                  y={-4}
                                  fill="#fff"
                                  fontSize="8.2"
                                  fontWeight="700"
                                >
                                  {pin.name}
                                </text>
                              </g>
                            );
                          })()}
                        </g>
                      );
                    })
                  : (
                    <g transform={`translate(${trainPose.x}, ${trainPose.y})`}>
                      <circle cx={0} cy={0} r={16} fill="#f59e0b" fillOpacity={0.28} stroke="#d97706" strokeWidth={1.4} />
                      <path
                        d="M 0 -4 C -6 -12 -8.5 -17 -8.5 -21.5 A 8.5 8.5 0 1 1 8.5 -21.5 C 8.5 -17 6 -12 0 -4 Z"
                        fill="#d97706"
                        stroke="#fff"
                        strokeWidth={1.5}
                      />
                      <circle cx={0} cy={-21.5} r={3} fill="#fffdf7" />
                    </g>
                  ))}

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
                    ? "🟢 Green Signal — Departing!"
                    : `🚦 Station Departure Riddle (Attempt ${Math.min(activeAttempts + 1, 3)}/3)`}
                </span>
                {gateEnabled && !cleared[active.id] && (
                  <span className="text-[11px] text-amber-800">
                    {3 - activeAttempts} attempts left
                  </span>
                )}
              </div>

              <p className="mb-2 text-xs font-semibold text-stone-800">
                {currentRiddle.question}
              </p>

              <div className="grid grid-cols-1 gap-1.5">
                {shuffledOptions.map((opt) => {
                  const isAns = opt === currentRiddle.answer;
                  const isPicked = opt === pickedOption;
                  const showResult = cleared[active.id] || !!wrongFeedback || isPicked;
                  let cls =
                    "border-stone-300 bg-[#fffdf7] text-stone-800 hover:border-blue-600 hover:bg-blue-50/40";
                  if (showResult) {
                    if (isAns && (cleared[active.id] || !!wrongFeedback)) {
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
                      disabled={!!cleared[active.id] || !!wrongFeedback || periodModalOpen}
                      onClick={() => onAnswerRiddle(opt)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {cleared[active.id] && (
                <div
                  aria-live="polite"
                  className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-950"
                >
                  ✓ {currentRiddle.explain}
                </div>
              )}

              {wrongFeedback && !cleared[active.id] && (
                <div
                  aria-live="polite"
                  className="mt-2 space-y-2 rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs text-red-950"
                >
                  <div>
                    <strong>✗ Incorrect ({wrongFeedback.attemptsUsed}/3).</strong>{" "}
                    Correct answer:{" "}
                    <span className="font-bold text-emerald-900">
                      {wrongFeedback.correctAnswer}
                    </span>
                    <p className="mt-0.5 text-[11px] text-stone-700">
                      {wrongFeedback.explain}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={advanceToNextQuestion}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    Ask Different Question (Attempt {wrongFeedback.attemptsUsed + 1}/3) →
                  </button>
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
          <span>{HISTORY_TRAINS.length} Era Trains · Chronological Junctions & Stations</span>
        </div>
      </div>

      {/* 3-Fail Mandatory Period Overview Modal (3-Minute Reading Lock) */}
      {periodModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="period-lock-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-amber-500 bg-[#fffdf7] p-5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
              <div>
                <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-900">
                  🚦 3 Attempts Failed · Signal Held
                </span>
                <h3
                  id="period-lock-title"
                  className="mt-1 font-marker text-2xl font-bold text-slate-900"
                >
                  {train.name} — Period Overview
                </h3>
                <p className="text-xs font-semibold text-stone-600">
                  {train.subtitle}
                </p>
              </div>
              <div className="rounded-xl border-2 border-amber-400 bg-amber-50 px-3.5 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                  Reading Timer
                </div>
                <div className="font-mono text-xl font-black text-slate-900">
                  {String(Math.floor(modalSecondsLeft / 60)).padStart(2, "0")}:
                  {String(modalSecondsLeft % 60).padStart(2, "0")}
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-950">
              <strong>Last Question Answer:</strong>{" "}
              <span className="font-bold text-emerald-900">
                {currentRiddle.answer}
              </span>{" "}
              — {currentRiddle.explain}
            </div>

            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-stone-300 bg-white p-3">
                <h4 className="text-sm font-bold text-slate-900">
                  {ICON_EMOJI[active.icon]} Focus Station: {active.name} ({active.period})
                </h4>
                <p className="mt-0.5 text-xs font-semibold text-blue-900">
                  {active.headline}
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-stone-800">
                  {active.facts.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <p className="mt-2 text-xs font-bold text-amber-950">
                  Hook: {active.hook}
                </p>
              </div>

              <div>
                <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-stone-600">
                  Full Chronological Sequence ({train.name})
                </h4>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {stations.map((s) => (
                    <div
                      key={s.id}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                        s.id === active.id
                          ? "border-amber-500 bg-amber-50"
                          : "border-stone-200 bg-white"
                      }`}
                    >
                      <div className="font-bold text-slate-900">
                        {s.order}. {ICON_EMOJI[s.icon]} {s.name}{" "}
                        <span className="font-normal text-stone-500">
                          ({s.period})
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-700">
                        {s.headline}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3">
              <span className="text-xs font-semibold text-stone-600">
                {modalSecondsLeft > 0
                  ? "Read this period overview until the 3-minute timer ends to unlock your train."
                  : "Reading complete! Your train is cleared to move forward."}
              </span>
              <button
                type="button"
                disabled={modalSecondsLeft > 0}
                onClick={completePeriodModal}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-600"
              >
                {modalSecondsLeft > 0
                  ? `Locked (${Math.floor(modalSecondsLeft / 60)}m ${modalSecondsLeft % 60}s)`
                  : "Unlock & Move Train Forward →"}
              </button>
            </div>
          </div>
        </div>
      )}
    </SheetFrame>
  );
}
