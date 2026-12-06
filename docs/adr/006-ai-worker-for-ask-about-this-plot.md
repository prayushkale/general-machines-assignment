# ADR-006: One small Worker route, /api/ai, for "Ask about this plot" (amends ADR-001)

**In plain English:** The app is still files served by Cloudflare, but one address, `/api/ai`,
now runs a few lines of our code on Cloudflare. That code holds the Claude key (the browser never
sees it), limits each visitor to 10 questions a minute, and sends Claude only this plot's numbers
and the clauses behind them. With no key set, the app hides the "Ask ✦" button and works as before.

- **Status:** Accepted · 2026-12-06 · Linear PK-70 · amends [ADR-001](001-static-client-only-app-on-cloudflare.md)
- **Context:** Spec 002 § S16 asks for a Claude-backed "Ask about this plot" drawer. A Claude API
  key in a client bundle is public, so the call needs a server. ADR-001 chose static assets only.

## Decision

- `wrangler.jsonc` gains `main: "worker/index.ts"`, an `ASSETS` binding and
  `run_worker_first: ["/api/*"]`. Every other path is still served straight from `dist/` with
  `not_found_handling: "none"`, so ADR-001's routing and real 404s are unchanged.
- `GET /api/ai` → `{ enabled }` (is `ANTHROPIC_API_KEY` set?). The app shows **Ask ✦** only on
  `true`; the plain Vite dev server has no Worker, so it reads as off.
- `POST /api/ai` `{ question, facts }` → `{ answer }`. Checks in order, cheapest first:
  - The key is set (503 if not).
  - `content-type: application/json` (415 if not). Another site's page would then need a CORS
    preflight, which this route never grants.
  - An `Origin` header, if sent, is this site (403 if not).
  - The body is at most 20 kB (413 if larger).
  - The Workers Rate Limiting bindings allow it (429 if not):
    - `AI_RATE_LIMITER`: 10 per 60 s per visitor, keyed by `CF-Connecting-IP`. IPv6 is keyed by its
      /64, so one connection cannot rotate addresses.
    - `AI_GLOBAL_LIMITER`: 60 per 60 s site-wide, key `"global"`.
    - Both count per Cloudflare location.
  - The question is 1–500 characters, and `facts` has exactly the six keys `buildFacts` sends (400
    if not).
  - Upstream failures return a plain 502 with no detail.
- Claude call (`worker/claude.ts`): `@anthropic-ai/sdk`, model `claude-sonnet-5-5`,
  `max_tokens` 2048, effort `low`, no tools, one user turn, server-side refusal fallback
  (`fallbacks: "default"`). The system prompt asks for current numbers and clause labels copied
  from the facts; the drawer links every quoted label to its source page.
- Facts (`src/ui/aiFacts.ts`) are the current results only: plot area and frontage, zone, envelope
  heights, limits rows, the three designs and their checklists, with clause labels. No coordinates,
  geometry or place names leave the browser. The URL-fragment state (ADR-001) still never reaches
  a server; only the question and these facts do, and only when the visitor asks.
- Secrets: production `wrangler secret put ANTHROPIC_API_KEY` (by hand, see
  `docs/guides/anthropic-api-key.md`); local `wrangler dev` / `pnpm preview:cf` reads the
  git-ignored `.dev.vars`.

## Alternatives rejected

| Option | Why not |
|---|---|
| Call Claude from the browser | The key would be public |
| Cloudflare AI Gateway in front | Another account setting for the human; the binding's rate limit is enough for one route |
| Streaming answers | Answers are ≤ 150 words; one JSON response keeps the Worker and drawer simple |
| `@cloudflare/vite-plugin` so `pnpm dev` runs the Worker | Changes the dev server for every story; `pnpm preview:cf` already runs it |

## Consequences

- (+) The key stays server-side; per-visitor and per-answer cost is capped.
- (−) There is now server code to secure and a paid API behind it (spend cap in the key guide).
- (−) The limits are per Cloudflare location, so they are brakes, not quotas. Inside the
  facts' six keys a script can still write its own text, so `/api/ai` can be used as a small,
  rate-limited Claude proxy. The Anthropic monthly spend limit is the real backstop, and the
  key guide makes it a required step. If abuse shows up, add Turnstile (a bot check) next.
- (−) Answers depend on Claude reading the facts well; the drawer says it is a concept check.
