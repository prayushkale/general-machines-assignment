# Catalog picks: Web Craft Vault candidates for every UI element (PK-54)

> 2026-12-06 · Source: web-craft-studio vault (`catalog.sqlite`, 14,669 items), filtered to `tier=code`, `license_policy=commercial_ok`, light/adaptive colour mode, ranked by full-text match + `craft_score`. Every preview URL below was opened and returned HTTP 200 on 2026-12-06 (5 dead links were dropped).
> Identity guardrails (DESIGN.md §1): functional product UI, light theme, 4 px radii, red = only "the law's line", no custom cursor, no preloader, ≤ 1 signature effect per view. Most vault items are React + Tailwind (21st.dev, kokonut, cult, magic) or CSS + GSAP (animorio); every pick is **ported to our CSS Modules + tokens** (no Tailwind; GSAP effects re-done in CSS/WAAPI; `motion` only if unavoidable).
> ★ = my recommendation. **Pick column = yours**: write ★, an alternative's number, or "keep" (keep what we have).

| # | UI element (where) | ★ Recommended | Alternatives | Pick |
|---|---|---|---|---|
| 1 | **Wordmark** "Buildable Bangkok" (top bar) | [Set-square logo](https://animorio.com/en/animations/set-square-logo/): a hairline draws, then snaps into a drafting set square | 1b [Blueprint ink reveal](https://21st.dev/@kedhareswer/components/blueprint-ink-reveal) · 1c [Folding-rule logo](https://animorio.com/en/animations/folding-rule-logo/) | |
| 2 | **Headings** "Your plot", "The cuts", drawer titles | [Soft blur in](https://21st.dev/@educalvolpz/components/soft-blur-in): subtle per-character focus-in | 2b [Masked reveal](https://github.com/MengTo/Skills/tree/main/agent-skills/web-design/masked-reveal) · 2c [Dia text reveal](https://magicui.design/docs/components/dia-text-reveal) | |
| 3 | **Place search** (combobox) | [Beam search](https://21st.dev/@arihantcodes_1f7b8c4d/components/beam-search): a light beam runs along the bottom border on focus | 3b [Kibo combobox (with states)](https://www.kibo-ui.com/components/combobox) · 3c [Halo search](https://www.cult-ui.com/docs/components/halo-search) | |
| 4 | **Select** "Zone rules" | [Thin drum select](https://animorio.com/en/animations/thin-drum-select/): ultra-slim inline select, options roll into place | 4b [Wheel picker](https://kokonutui.com/docs/components/wheel-picker) | |
| 5 | **Primary button** "Draw a plot" | [Tape-measure button](https://animorio.com/en/animations/get-a-quote-button-with-the-tape-measure-that-unrolls/): a tape measure unrolls on hover (on-domain) | 5b [Magnetic button](https://21st.dev/@ibelick/components/magnetic/nested) | |
| 6 | **Destructive confirm** "Clear plot" / "Start over" | [Hold button](https://kokonutui.com/docs/components/hold-button): hold-to-confirm ring | 6b [Hold to delete](https://animorio.com/en/animations/hold-to-delete-button/) | |
| 7 | **Segmented controls** Plan / 3D, Neighbours, Map / Satellite | [Segmented control with a sliding pill](https://animorio.com/en/animations/segmented-control-with-a-sliding-pill/) | 7b [Smooth tab](https://kokonutui.com/docs/components/smooth-tab) · 7c [Animated tabs](https://21st.dev/@educalvolpz/components/animated-tabs) | |
| 8 | **Radio group** "Building type" (6 types), "Rail station" | [Size picker](https://animorio.com/en/animations/size-picker/): chosen option widens (variable font) | 8b [Radio group](https://21st.dev/@ebnsina/components/radio-group) | |
| 9 | **Switch** "Show what the law removes" | [Haptics switch](https://animorio.com/en/animations/haptics-switch/) | 9b [Pull cord](https://kokonutui.com/docs/components/pull-cord) | |
| 10 | **Stepper** road width (Narrower / Wider) | [Quantity stepper with rolling digits](https://animorio.com/en/animations/quantity-stepper-with-rolling-digits/) | 10b [Wire stepper](https://animorio.com/en/animations/wire-stepper/) · 10c [Abacus stepper](https://animorio.com/en/animations/abacus-stepper/) | |
| 11 | **Slider / ruler** (road width, assumptions numbers) | [Unit converter's analog ruler](https://animorio.com/en/animations/unit-converter/): drag a drafting ruler to set metres | 11b [Liquid slider](https://kokonutui.com/docs/components/liquid-slider) | |
| 12 | **Design cards** A / B / C (dock) | [Room card that stands up](https://animorio.com/en/animations/room-card-that-stands-up/): floor-plan card pops up in perspective | 12b [Scrambled stats](https://21st.dev/@cnippet-dev/components/text-scramble/scrambled-stats) · 12c [Metric card](https://kokonutui.com/docs/components/metric-card) | |
| 13 | **Animated numbers** m², heights, result line | [Number Flow](https://21st.dev/@barvian/components/number-flow): accessible rolling digits | 13b [Rolling number](https://www.cult-ui.com/docs/components/rolling-number) · 13c [Number ticker](https://magicui.design/docs/components/number-ticker) | |
| 14 | **Map callout chips** height labels, site chip | [Label-maker tags](https://animorio.com/en/animations/label-maker-tags/): labels "print" out | 14b [Lamp tooltip](https://21st.dev/@fanoflix/components/lamp-tooltip) | |
| 15 | **Drawers** Rule / Checklist / Assumptions (+ AI, Sources later) | [Dialog drawn on a thread](https://animorio.com/en/animations/dialog-drawn-on-a-thread/): a crimson thread traces the panel's edge (= our red law line) | 15b [Side panel](https://www.cult-ui.com/docs/components/side-panel) · 15c [Morphing dialog](https://21st.dev/@ibelick/components/morphing-dialog/video-preview) | |
| 16 | **Accordion / details** assumptions list | [Accordion](https://motion-primitives.com/docs/accordion) | 16b [Disclosure](https://motion-primitives.com/docs/disclosure) | |
| 17 | **Verdict bar** pass / fail summary | [Radial progress (custom label)](https://21st.dev/@kanchanasw/components/radial-progress/custom-label) | 17b [Animated circular progress](https://magicui.design/docs/components/animated-circular-progress-bar) · 17c [Liquid gauge](https://kokonutui.com/docs/components/liquid-gauge) | |
| 18 | **Compare table** designs side by side | [Weekly chart with last week to compare](https://animorio.com/en/animations/weekly-sales-chart-with-last-week-to-compare/): paired bars per row | 18b [Pricing columns](https://21st.dev/@Codehagen/components/pricing) | |
| 19 | **Empty state** "No plot yet" | [Queue empty state (animated illustration)](https://21st.dev/@navedux/components/illos-queue-empty-state) | 19b [Empty state 04](https://21st.dev/@shadcnui-blocks/components/empty-state-04) · 19c [Kokonut empty state](https://kokonutui.com/docs/components/empty-state) | |
| 20 | **Loading** map / data | [Ring](https://21st.dev/@pedrolunet/components/ring) | 20b [Loading indicator](https://21st.dev/@properui/components/loading-indicator/sizes) · 20c [Modern loader](https://21st.dev/@scrollxui/components/modern-loader) | |
| 21 | **Map controls** recentre, north arrow | [Compass button](https://animorio.com/en/animations/compass-button/) | 21b [Compass that divides the circle](https://animorio.com/en/animations/compass-that-divides-the-circle/) | |
| 22 | **Toast** (new: "Saved", "Plot cleared · Undo") | [Undo toast with a countdown](https://animorio.com/en/animations/undo-toast-with-a-countdown/) | 22b [Halo notification](https://www.cult-ui.com/docs/components/halo-notification) | |
| 23 | **Narration captions** (new, PK-68) | [Line typed on the ruler](https://animorio.com/en/animations/line-typed-on-the-ruler/): characters step onto a drafting ruler | 23b [Streaming text](https://21st.dev/@ddoemonn/components/streaming-text) · 23c [Typing effect](https://21st.dev/@Shatlyk1011/components/typing-effect) | |
| 24 | **Missions step tracker** (new, PK-69) | [Steps with the advancing line](https://animorio.com/en/animations/steps-with-the-advancing-line/) | 24b [Steps that share the line](https://animorio.com/en/animations/steps-that-share-the-line/) · 24c [Waxing-moon steps](https://animorio.com/en/animations/waxing-moon-steps/) | |
| 25 | **Tooltips** rule hover, icon buttons | [Tooltip with custom delay](https://21st.dev/@felipemenezes098/components/flexnative-tooltip/custom-delay) | 25b [Dark tooltip](https://21st.dev/@originui/components/tooltip/dark-tooltip) | |
| – | Cursor | **None**: DESIGN.md bans custom cursors on this tool (the drawing crosshair stays native) | | |

## Signature moment (be-creative pass)

**Default it destroys:** "map tool with a polygon and a stats panel": numbers appear, the shape is static, the law is a table.

**One thread, the law's red line.** The red `--limit` line becomes a *physical surveyor's string* throughout the app, so one idea ties every interaction together:
1. **String line (the signature moment):** when a plot is confirmed, a red survey string runs peg to peg around the plot and **snaps taut** (one short overshoot, ~350 ms), and only then does the Carve begin. This is the moment the land becomes a legal plot.
2. The same thread **draws each drawer's edge** as it opens (pick #15), and **ticks under each rule row** as its cut lands.
3. Numbers land on a **drafting ruler** (pick #23) in captions.

*Why it passes the critique:* it is literal to the domain (builders really peg and string a plot), it reveals the rule ("this line is the law"), it costs one SVG stroke animation, and it stays inside the 15 % "one unmistakable idea" budget.
*Alternatives:* (b) **Section sweep**: a horizontal cutting plane sweeps up through the finished building and counts the floors. (c) **Ruler readout**: every key number types onto a ruler.
★ Recommend **String line** (b can join PK-67's cinematic build later).

## Licences and porting
All candidates are `commercial_ok` in the vault. Before porting, each pick's upstream licence is re-checked with `vault.py inspect <id>` and credited in `docs/research/assets/ASSETS.md` when it asks for attribution. Ports copy **behaviour and timing**, not brand marks or copy.
