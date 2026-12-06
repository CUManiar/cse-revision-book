import {
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import {
  projectSite,
  stateLabels,
  subcontinentRivers,
  subcontinentShapes,
  subcontinentStates,
} from "../../data/subcontinent";
import type { MapLabel, MapSite } from "../../lib/preparePage";
import type { Frame, Point } from "./geometry";

/** Everything the canvas needs to draw one pin. */
export type PinView = {
  site: MapSite;
  number: number;
  /** Where the pin is drawn, in map units. */
  at: Point;
  /** The site's true location, in map units. */
  origin: Point;
  colour: string;
  state: "" | "selected" | "correct" | "wrong";
  dim: boolean;
  disabled: boolean;
  /** The name, or null while it must stay hidden (an unanswered quiz question). */
  name: string | null;
  /** Keep the name label visible without hovering. */
  showName: boolean;
};

type FixedLabel = {
  text: string;
  lon: number;
  lat: number;
  kind: "country" | "sea" | "river";
};

const FIXED_LABELS: FixedLabel[] = [
  { text: "INDIA", lon: 79.3, lat: 22.3, kind: "country" },
  { text: "PAKISTAN", lon: 66.2, lat: 28.6, kind: "country" },
  { text: "AFGHANISTAN", lon: 65.6, lat: 33.6, kind: "country" },
  { text: "NEPAL", lon: 84.1, lat: 28.55, kind: "country" },
  { text: "CHINA (TIBET)", lon: 88.5, lat: 32.6, kind: "country" },
  { text: "BANGLADESH", lon: 90.2, lat: 23.9, kind: "country" },
  { text: "MYANMAR", lon: 96.2, lat: 21.6, kind: "country" },
  { text: "SRI LANKA", lon: 80.7, lat: 7.3, kind: "country" },
  { text: "Arabian Sea", lon: 65.6, lat: 17.6, kind: "sea" },
  { text: "Bay of Bengal", lon: 89.0, lat: 15.0, kind: "sea" },
  { text: "Indus", lon: 69.5, lat: 25.3, kind: "river" },
  { text: "Ganga", lon: 80.6, lat: 26.9, kind: "river" },
  { text: "Narmada", lon: 77.6, lat: 22.25, kind: "river" },
  { text: "Godavari", lon: 79.4, lat: 18.45, kind: "river" },
  { text: "Krishna", lon: 77.9, lat: 15.95, kind: "river" },
  { text: "Brahmaputra", lon: 93.0, lat: 27.0, kind: "river" },
];
const LABEL_SIZE = {
  country: 11.5,
  sea: 13.5,
  river: 12,
  state: 9.6,
  region: 11,
};

export default function MapCanvas({
  canvasRef,
  frame,
  pins,
  labels,
  palaeochannels,
  pinPx,
  canPan,
  onPin,
  onZoom,
  onFit,
  onPan,
}: {
  canvasRef: RefObject<HTMLDivElement | null>;
  frame: Frame;
  pins: PinView[];
  labels: MapLabel[];
  palaeochannels: boolean;
  pinPx: number;
  /** True when zoomed in, so dragging moves the map instead of the page. */
  canPan: boolean;
  onPin: (site: MapSite) => void;
  onZoom: (factor: number, focus?: Point) => void;
  onFit: () => void;
  onPan: (dx: number, dy: number) => void;
}) {
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  // Text and dots are sized in map units; dividing out the zoom keeps them a
  // constant size on screen.
  const k = frame.w / 625;
  const showStates = frame.w <= 380;
  const toPercent = ([x, y]: Point): Point => [
    ((x - frame.x) / frame.w) * 100,
    ((y - frame.y) / frame.h) * 100,
  ];
  const visible = pins.filter((pin) => {
    const [left, top] = toPercent(pin.at);
    return left > -3 && left < 103 && top > -3 && top < 103;
  });
  const hiddenCount =
    pins.filter((pin) => !pin.dim).length -
    visible.filter((pin) => !pin.dim).length;

  const isControl = (target: EventTarget) =>
    (target as HTMLElement).closest("button") !== null;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!canPan || isControl(event.target)) return;
    drag.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    const unitsPerPx = frame.w / (event.currentTarget.clientWidth || 600);
    onPan(
      (event.clientX - start.x) * unitsPerPx,
      (event.clientY - start.y) * unitsPerPx,
    );
    drag.current = { x: event.clientX, y: event.clientY };
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };
  const onDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (isControl(event.target)) return;
    const box = event.currentTarget.getBoundingClientRect();
    onZoom(1.8, [
      frame.x + ((event.clientX - box.left) / box.width) * frame.w,
      frame.y + ((event.clientY - box.top) / box.height) * frame.h,
    ]);
  };

  const text = (
    label: { text: string; lon: number; lat: number },
    kind: keyof typeof LABEL_SIZE,
    key: string,
  ) => {
    const [x, y] = projectSite(label.lon, label.lat);
    return (
      <text
        key={key}
        x={x}
        y={y}
        textAnchor="middle"
        className={`map-label map-label-${kind}`}
        style={{ fontSize: LABEL_SIZE[kind] * k }}
      >
        {label.text}
      </text>
    );
  };

  return (
    <div
      ref={canvasRef}
      className={`map-canvas ${canPan ? "can-pan" : ""} ${dragging ? "is-dragging" : ""}`}
      style={{ "--pin": `${pinPx}px` } as React.CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onDoubleClick}
    >
      <svg
        viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <rect
          x="-600"
          y="-600"
          width="2200"
          height="2200"
          className="map-sea"
        />
        {[70, 80, 90].map((longitude) => (
          <path
            key={`lon${longitude}`}
            d={`M${projectSite(longitude, 0)[0]} -600V1600`}
            className="map-grid"
          />
        ))}
        {[10, 20, 30].map((latitude) => (
          <path
            key={`lat${latitude}`}
            d={`M-600 ${projectSite(0, latitude)[1]}H1600`}
            className="map-grid"
          />
        ))}
        {subcontinentShapes.map((shape, index) => (
          <path
            key={`${shape.name}${index}`}
            d={shape.path}
            fillRule="evenodd"
            className={
              shape.name === "India" ? "map-land map-land-home" : "map-land"
            }
          />
        ))}
        {subcontinentStates.map((path, index) => (
          <path key={index} d={path} className="map-state" />
        ))}
        {subcontinentRivers
          .filter((river) => !river.approximate || palaeochannels)
          .map((river, index) => (
            <path
              key={`${river.name}${index}`}
              d={river.path}
              className={`map-river ${river.approximate ? "map-river-approx" : ""}`}
            />
          ))}

        {FIXED_LABELS.map((label) => text(label, label.kind, label.text))}
        {showStates &&
          stateLabels.map((label) =>
            text(
              { text: label.name, lon: label.lon, lat: label.lat },
              "state",
              `state-${label.name}`,
            ),
          )}
        {labels.map((label) =>
          text(
            {
              text: label.text.toUpperCase(),
              lon: label.longitude,
              lat: label.latitude,
            },
            "region",
            `region-${label.text}`,
          ),
        )}

        {visible.map((pin) =>
          Math.hypot(pin.at[0] - pin.origin[0], pin.at[1] - pin.origin[1]) >
          4 * k ? (
            <g
              key={`leader-${pin.site.id}`}
              className={pin.dim ? "map-leader is-dim" : "map-leader"}
            >
              <path
                d={`M${pin.origin[0]} ${pin.origin[1]}L${pin.at[0]} ${pin.at[1]}`}
              />
              <circle cx={pin.origin[0]} cy={pin.origin[1]} r={2.6 * k} />
            </g>
          ) : null,
        )}
      </svg>

      {visible.map((pin) => {
        const [left, top] = toPercent(pin.at);
        return (
          <button
            key={pin.site.id}
            type="button"
            className={`map-pin ${pin.state ? `is-${pin.state}` : ""} ${pin.dim ? "is-dim" : ""} ${pin.showName ? "is-named" : ""} ${left > 64 ? "label-left" : ""} ${top < 12 ? "label-bottom" : ""}`}
            style={{
              left: `${left}%`,
              top: `${top}%`,
              backgroundColor: pin.colour,
            }}
            onClick={() => onPin(pin.site)}
            disabled={pin.disabled}
            aria-label={
              pin.name
                ? `${pin.name}, ${pin.site.region}`
                : `Map location ${pin.number}`
            }
          >
            <span className="map-pin-no">{pin.number}</span>
            {pin.name && <span className="map-pin-name">{pin.name}</span>}
          </button>
        );
      })}

      <div className="map-zoom no-print">
        <button type="button" aria-label="Zoom in" onClick={() => onZoom(1.6)}>
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => onZoom(1 / 1.6)}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Fit all sites"
          className="map-zoom-fit"
          onClick={onFit}
        >
          Fit
        </button>
      </div>

      {hiddenCount > 0 && (
        <button type="button" className="map-offview no-print" onClick={onFit}>
          {hiddenCount} {hiddenCount === 1 ? "site" : "sites"} outside this view
          · show all
        </button>
      )}
    </div>
  );
}
