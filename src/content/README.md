# Content Architecture

Folders are the subject index. A subject can optionally have sub-parts, but
**every chapter is still one HTML file**:

```
src/content/<subject>/<chapter>.html
src/content/<subject>/<sub-part>/<chapter>.html
```

Current library:

- `src/content/polity/01-historical-background.html` … `10-fundamental-duties.html`
- `src/content/economy/01-an-introduction-to-economy.html`
- `src/content/economy/08-inflation-and-business-cycle.html`
- `src/content/history/ancient/01-prehistoric-cultures.html`
- `src/content/history/ancient/02-indus-valley-civilization.html`
- `src/content/history/ancient/03-vedic-age.html`
- `src/content/history/ancient/04-jainism-and-ajivikas.html`

## Adding a Subject or Chapter

1. **Subject**: Create a folder under `src/content/`, e.g. `src/content/geography/`.
2. **Optional sub-part**: Inside a subject create a folder, e.g. `history/ancient/`, `history/medieval/`, or `history/modern/`. Only sub-parts containing chapters appear in the index.
3. **Chapter**: Add one `.html` file per chapter inside a subject or sub-part folder, prefixed with its chapter number, e.g. `ancient/01-prehistoric-cultures.html`.

No TypeScript registration is needed — the Cover, Subject Index, quick-jump selector, edge-hover navigation, and page numbers update automatically.

## Uniform Chapter HTML Format

Do not include `<html>` or `<h1>` tags; the notebook sheet supplies the header, title, and footer. Use these four uniform `<section>` blocks:

```html
<!-- Conceptual spine / arrow chain (spans full width) -->
<section class="flow">
  <h2>Chapter spine</h2>
  <ol>
    <li>Step one</li>
    <li>Step two</li>
  </ol>
</section>

<!-- Regular notes (flow across responsive columns) -->
<section class="notes">
  <h2>Must-know</h2>
  <ul>
    <li class="star"><mark>Key term</mark> · point one · point two</li>
    <li>Context with an inline <mark>blank</mark> inside the sentence</li>
  </ul>
</section>

<!-- Dated or numbered strip (spans full width) -->
<section class="strip">
  <h2>Timeline</h2>
  <ol>
    <li><b>1946</b> Cabinet Mission Plan</li>
  </ol>
</section>

<!-- Side-by-side comparison cards (spans full width) -->
<section class="cards">
  <h2>Micro vs Macro</h2>
  <article>
    <h3>Microeconomics</h3>
    <p><mark>Focus</mark>: individual consumers and firms</p>
  </article>
</section>
```

## Optional Site Map and Identification Quiz

The History chapter demonstrates an interactive map. Site locations and quiz
clues stay **in that same chapter HTML**. Add a `<section class="site-map">`
with an initially hidden `<ul class="site-data">` and a map mount:

```html
<section class="site-map">
  <h2>Map practice</h2>
  <ul class="site-data" hidden>
    <li
      data-site-id="pallavaram"
      data-lat="12.97"
      data-lon="80.15"
      data-period="Palaeolithic"
      data-region="Tamil Nadu"
      data-importance="Foote's 1863 handaxe."
      data-clue="Where did Foote find the handaxe in 1863?"
      data-quiz="true"
    >
      Pallavaram
    </li>
  </ul>
  <div data-map-root></div>
</section>
```

- `data-quiz="true"` puts the site into the Identify quiz; omit it for a map-only site.
  Write each clue so exactly one site on that map fits it: wrong options are drawn from
  the same state or cluster, so a vague clue will have two right answers.
- `data-group` colours the pin and drives the legend and filter (for example a geographic
  cluster). Without it the `data-period` value is used.
- On the `<section class="site-map">` element:
  `data-filter-label="Cluster"` renames the filter, and `data-layers="palaeochannels"`
  adds the dashed, schematic Ravi and Ghaggar–Hakra lines. Natural Earth rivers
  (Indus, Sutlej, Chenab, Ganga, Yamuna, Narmada, Brahmaputra) always show.
- Map extent is 60°E–100°E and 5°N–38°N; sites outside it are ignored.
- Coordinates are approximate and use WGS84 latitude/longitude. The map outline
  comes from Natural Earth public-domain country polygons; site placement must
  be checked before publication.
- The other site associations and notes remain ordinary HTML on the same page.
- In recall mode, cells in `section.comparison` tables hide individually while
  the first (name) column stays visible. A cell containing `·` hides each part separately.
  Add `data-compact` to a three-column table so it needs less horizontal scrolling.

## End-of-chapter quiz (no code needed)

Add a quiz to any chapter with a `section.exercise`. Questions live in a hidden
list; the app renders them as an interactive quiz with a score and review.

```html
<section class="exercise">
  <h2>Revision quiz</h2>
  <p class="exercise-intro">A line of instructions.</p>
  <ul class="exercise-data" hidden>
    <li
      data-question="Which Veda is the melody collection?"
      data-options="Samaveda | Yajurveda | Atharvaveda | Rigveda"
      data-answer="Samaveda"
      data-explain="Saman means melody; the Udgatri sings it."
    ></li>
  </ul>
  <div data-exercise-root></div>
</section>
```

- Separate options with `|`; the answer must match one option exactly.
- A question with fewer than two options, or with an answer not in the options,
  is skipped (so a typo never breaks the page).
- Any chapter can carry a quiz; no component or TypeScript change is needed.
- The quiz is interactive on screen. Printing includes every question and a full
  answer key, regardless of which question is currently on screen.

## Chapter navigation and worked examples

Long chapters can use a small `<nav class="chapter-nav">` with links to section
IDs in that same HTML file. Clicking them scrolls inside the chapter without
changing its app route. The Inflation chapter is an example.

Use `section.study-wide` for a full-width worked example, or `section.sources`
for source links. Keep dates next to current-affairs statistics; do not silently
substitute new base-year figures into old questions.

## Shared palette and recall

`src/index.css` defines the paper, saffron accents and `--recall-mask` (solid
black). `src/styles/page.css` applies the mask only to hidden answers. Visible
cues remain readable and revealed answers use a saffron highlighter. Print
styles always remove the masks. No chapter-specific styling is required.

## In-page section links

A chapter can link to its own section IDs:

```html
<nav class="chapter-nav"><a href="#policy-area">Policy</a></nav>
<section id="policy-area">
  <h2>Policy</h2>
  ...
</section>
```

The click scrolls within the chapter and never changes the application route.

## Navigation model (kept deliberately small)

- **Cover** (`#/`): what the notebook is, its subjects, and one way in.
- **Index** (`#/index`): plain contents, generated from the folders.
- **Chapter** (`#/<subject>[/<part>]/<chapter>`): one sheet.
- Left and right screen edges turn sheets; the bottom bar repeats that in words.
- On a phone, the edge zones are hidden; use the bottom bar.

## Richer maps (all optional)

Each site `<li>` can carry extra attributes. A site without them still works.

- `data-facts="Label: value | Label: value"` adds detail lines to the site card.
- `data-confuse="..."` adds a "Do not confuse" note (also shown after a quiz answer).
- `data-pyq="2013"` shows a PYQ tag on the card.
- `data-group="..."` sets the colour and the theme filter; choosing a theme zooms to its sites.

Extra place names (ancient regions, kingdoms) go in a second hidden list in the
same `section.site-map`:

```html
<ul class="map-labels" hidden>
  <li data-lat="24.25" data-lon="84.55">Magadha</li>
</ul>
```

The map always draws country outlines, Indian state boundaries and major rivers.
State names appear once the reader zooms in. Readers can zoom, drag, step through
sites, show all names, and take two quizzes: Identify (clue to name) and Locate
(name to pin). All of it is generated from the `<li>` data above.

Map code lives in `src/components/map/`: `geometry.ts` (zoom, pan, pin spacing),
`MapCanvas.tsx` (drawing), `SitePanel.tsx` (details), `MapQuiz.tsx` (quizzes) and
`SiteMap.tsx` (state). Colours shared across the app are CSS variables in `src/index.css`.
