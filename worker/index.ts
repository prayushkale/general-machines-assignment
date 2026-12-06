// Cloudflare Worker entry (ADR-006): runs first only for /api/* (wrangler.jsonc
// `run_worker_first`); every other path is served straight from the static assets.
import { handle, type Env } from "./ai.ts";
import { askClaude } from "./claude.ts";

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env, askClaude);
  },
};
