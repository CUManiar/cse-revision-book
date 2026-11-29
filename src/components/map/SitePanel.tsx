import type { MapSite } from "../../lib/preparePage";

/**
 * Study panel: what the selected site is, where it is, the facts worth
 * remembering, what it is confused with, and a numbered list of every site.
 */
export default function SitePanel({
  sites,
  visible,
  selected,
  colourOf,
  note,
  className = "",
  onSelect,
  onStep,
}: {
  /** Every site on the map, in pin-number order. */
  sites: MapSite[];
  /** Sites in the current filter. */
  visible: MapSite[];
  selected: MapSite | undefined;
  colourOf: (group: string) => string;
  /** Small print under the list (data source and accuracy). */
  note: string;
  className?: string;
  onSelect: (site: MapSite) => void;
  onStep: (delta: number) => void;
}) {
  const numberOf = (site: MapSite) => sites.indexOf(site) + 1;

  return (
    <div className={`map-panel ${className}`}>
      {selected && (
        <article className="map-card" aria-live="polite">
          <header className="map-card-head">
            <span
              className="map-site-number"
              style={{ backgroundColor: colourOf(selected.group) }}
            >
              {numberOf(selected)}
            </span>
            <div className="map-card-title">
              <h3>{selected.name}</h3>
              <p className="map-region">
                {selected.region}
                {selected.period && selected.period !== "Other"
                  ? ` · ${selected.period}`
                  : ""}
              </p>
            </div>
            {selected.pyq && (
              <span className="map-pyq">PYQ {selected.pyq}</span>
            )}
          </header>

          <p className="map-importance">{selected.importance}</p>

          {selected.facts.length > 0 && (
            <dl className="map-facts">
              {selected.facts.map((fact) => (
                <div key={fact.label + fact.value}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {selected.confuse && (
            <p className="map-confuse">
              <b>Do not confuse</b>
              {selected.confuse}
            </p>
          )}

          {visible.length > 1 && (
            <div className="map-stepper no-print">
              <button type="button" onClick={() => onStep(-1)}>
                ← Previous
              </button>
              <span>
                {visible.indexOf(selected) + 1} of {visible.length}
              </span>
              <button type="button" onClick={() => onStep(1)}>
                Next →
              </button>
            </div>
          )}
        </article>
      )}

      <div
        className="map-list no-print"
        role="group"
        aria-label="All sites on this map"
      >
        {visible.map((site) => (
          <button
            key={site.id}
            type="button"
            aria-pressed={site.id === selected?.id}
            onClick={() => onSelect(site)}
          >
            <i style={{ backgroundColor: colourOf(site.group) }}>
              {numberOf(site)}
            </i>
            {site.name}
          </button>
        ))}
      </div>

      <p className="map-disclaimer">{note}</p>
    </div>
  );
}
