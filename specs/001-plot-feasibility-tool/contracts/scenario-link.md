# Contract: Share link (FR-051, US4)

**Format:** `https://<host>/#s=<payload>` where `payload = base64url(utf8(JSON.stringify(ScenarioV1)))`.
The state is in the URL **fragment**, so it never reaches the server or its logs.

```jsonc
// ScenarioV1: keys are short to keep links compact
{
  "v": 1,                                  // schema version; unknown → LINK_UNREADABLE
  "p": [[100.5405123, 13.7448021], ...],   // plot corners [lng, lat], 3–100 items, 7 decimals
  "f": 0,                                  // frontage edge index
  "w": 30,                                 // road width m, integer 1–200
  "ws": "preset",                          // "preset" | "estimate" | "user"
  "z": null,                               // zone override: "พ.5" | "ย.10" | null
  "st": true,                              // near station
  "t": "hotel-retail",                     // building type
  "a": { "basementLevels": 3 },            // assumption overrides only (may be {})
  "d": "podium-tower",                     // selected design
  "g": true                                // "Show what the law removes" toggle (DESIGN §2); optional, default true
}
```

## Reading rules

1. Missing / empty fragment → default preset, no notice.
2. Base64 or JSON fails, `v` ≠ 1, or Valibot `safeParse` fails (wrong type, out of range, corner
   count outside 3–100, edge index out of range, lng/lat outside −180..180 / −90..90) →
   **default preset + `LINK_UNREADABLE` notice** (US4-2). Never a partial load.
3. Passes the schema but the plot crosses itself, etc. → loaded as is; the domain reports the
   issue in place (same as a hand-drawn bad plot).
4. Payload > 16 KB → rejected before decoding (guards against hostile links).

## Writing rules

- The link is rewritten with `history.replaceState` (no history spam) at most once per 500 ms
  while inputs change, and immediately when "Copy link" is pressed.
- Round trip: `decode(encode(s))` deep-equals `s` (property test).
