# UX: Stage 4a design boards

- `opendesign-boards.html`: a snapshot of the OpenDesign project "Buildable Bangkok — Carved Air design system" (`buildable-bangkok-carved-air`), taken 2026-12-06 after 3 passes + a manual font/chip edit (Thai Looped; "Zone พ.5 (commercial)"). Open it straight in a browser. It is self-contained; fonts load from Google Fonts.
- Boards: 1 Main screen · 2 Drawers · 3 Compare · 4 States · 5 System.
- The normative spec is `/DESIGN.md`. These boards illustrate it. **Every figure except 64,000 m², 72 m, 208 m and 6 m is sample content.**
- QA (2026-12-06): web-craft-studio `slop-scan.py --strict` PASS (0 findings); no horizontal overflow at 1440×900; IBM Plex Sans / Condensed / Sans Thai Looped load. Checked visually in Chrome (the skill's Playwright runner was unavailable: no browser installed, and installs are blocked in docs-only stages).
- Known limits of the mock: the 3D view is a fixed SVG illustration, not the live MapLibre + Three scene; the boards are drawn at 1440×900 only (DESIGN.md §6 defines the breakpoints); the Thai ข้อ 49 quote's vowel marks were restored by hand after PDF text extraction dropped them, so verify it against the PDF scan in Stage 7.
