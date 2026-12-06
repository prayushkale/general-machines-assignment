# Architecture Decision Records

| # | Decision | Status |
|---|---|---|
| [001](001-static-client-only-app-on-cloudflare.md) | Static, client-only app on Cloudflare Workers static assets; data snapshotted, never fetched from BMA at runtime | Accepted (amended by 006, 007) |
| [002](002-maplibre-with-threejs-custom-layer.md) | MapLibre GL JS 6 + Three.js custom layer for 3D | Accepted |
| [003](003-pure-domain-core-with-cited-rule-data.md) | Pure deterministic domain core; rules as cited, typed data | Accepted |
| [004](004-react-zustand-shell-and-url-state.md) | React 19 + zustand shell; scenario in URL fragment; one evaluation per frame | Accepted |
| [005](005-exact-envelope-and-strip-based-typologies.md) | Exact sky-plane envelope, per-edge setbacks, strip-based typologies | Accepted |
| [006](006-ai-worker-for-ask-about-this-plot.md) | One Worker route `/api/ai` (Claude, key server-side, rate limited) for "Ask about this plot"; amends 001 | Accepted |
| [007](007-public-referrer-locked-esri-key-for-satellite.md) | One public, referrer-locked Esri key for a Map / Satellite toggle; Google Maps / Street View as link-outs; amends 001 | Accepted |

Plan: [`specs/001-plot-feasibility-tool/plan.md`](../../specs/001-plot-feasibility-tool/plan.md).
