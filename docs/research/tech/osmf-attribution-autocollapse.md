# Map credits on phones: when may they fold away? (PK-53)

**Question.** MapLibre's compact credits open on load and, on a 375 px phone, cover about the bottom
third of the stage until the first drag. May we start them collapsed, or fold them sooner?

**Source.** OpenStreetMap Foundation, *Licence/Attribution Guidelines*,
<https://osmfoundation.org/wiki/Licence/Attribution_Guidelines> (adopted 2021-06-25; page last edited
2026-09-10; read 2026-12-06, quotes re-checked 2026-12-07).

| Section | Text (verbatim) | What it means for us |
| --- | --- | --- |
| §1.3 Requirements to fit within OSMF's safe harbour | "The attribution format should not require individuals to interact with the map or produced work to see the attribution." | The credits may **not** start hidden behind ⓘ. |
| §1.5.2 Interactive maps | "You may use a mechanism to fade/collapse the attribution under certain conditions:" · "immediately with a dismiss interaction, for example clicking an 'x' in the corner of a dialog" · "automatically on map interaction such as panning, clicking, or zooming" · "automatically after five seconds. This also applies to splash screens or pop-ups." | Folding them **after five seconds** or **on the first map interaction** is allowed. |
| §1.5.2 Interactive maps | "If the attribution has been collapsed, the user must still be able to find the licence information if they look for it, for example from an ‘(i)’ button in the corner of the map …" | MapLibre's ⓘ button is enough once folded. |

OpenFreeMap's Terms of Service and Quick Start add no attribution rules beyond OSM's (read 2026-12-06).

**Decision (2026-12-06, PK-53).** On maps up to 640 px wide (MapLibre's own compact breakpoint), the
credits open as they do today and fold to ⓘ five seconds after they open, or on the first drag
(MapLibre's default), whichever comes first. Tapping ⓘ shows them again and the timer never folds
credits the user opened. Wider maps are unchanged. Code: `src/map/credits.ts`.
