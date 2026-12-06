# Project Rules & Smart Workflow Guide (`CLAUDE.md`)

> **Keep this file lean (< 100 lines).** Detailed stage instructions live in `.workflow/stages/` and are loaded ONE stage at a time via `/next` to keep context under 30–40%.

## 1. Communication & Beginner-Friendly Mode
- The user is learning many of these engineering and tooling concepts.
- Whenever you ask clarifying questions, explain a trade-off, or introduce a technical term (e.g., *worktree*, *V8 isolate*, *WCAG AA*, *ADR*, *B-rep*, *workflow_dispatch*), include a **1-sentence plain-English explanation** of what it means and why it matters.
- Ask questions in small batches (3–5 questions max) and **always wait for iterative feedback** before finalizing any deliverable.

## 2. Smart Staggered Workflow & Rewind Rules
- **Single source of truth:** `.workflow/state.json` tracks our current stage, safety lock, Linear tickets, and rewind stack (`return_stage`).
- **Never skip stages or start coding early.** Casual replies like *"looks good"* or *"plan is fine"* do **NOT** advance the stage or unlock coding. Only `/advance` transitions stages, and `/revisit <stage> "<reason>"` lets the user jump back to refine an earlier stage (like UI/UX) and `/resume` cleanly.
- **Progressive disclosure (< 35% context):** Read ONLY the active stage file via `/next`. Delegate heavy repo scans and code reviews to subagents. After `/advance`, always instruct the user to run `/clear`.
- **Mechanical enforcement:** `.claude/hooks/stage-gate.sh` physically blocks app code during Stages 0–5 and blocks editing directly on `main`/`master` during Stages 6–13 & `/bug`. Never bypass hooks.
- **Live Links Always:** Whenever starting work in an external interactive tool (OpenDesign, Stitch, preview deployments, PRs, Linear), **immediately post the clickable URL** so the user can watch and review live.

## 3. Research, References, Best-Current-Tool & VM Resilience
- Save ALL research under `docs/research/` (registered in `docs/research/INDEX.md`) and ALL user/curated visual references (screenshots, videos, mockups) under `docs/research/references/`.
- **VM / IP-Block Rule:** On remote VMs (or whenever direct fetches hit `403`/`429`/WAF), route web/gov/municipal research through **`treg.to`** first (and **`Context7`** for library docs). Never fabricate facts if a fetch fails—stop and ask the user.
- **Best-Current-Tool Discovery Rule:** Whenever a project needs a specialized capability (3D modeling, image/video asset gen, scraping, GIS, PDFs, auth), **do NOT blindly default to legacy tools from old training data** (e.g., heavy Blender). First research the latest fast, lightweight, agent-native / MCP-ready options (e.g., `wrong-nebula/forma` (`forma-mcp`) for parametric 3D, `fal.ai` MCP for 2D/3D/video/audio assets), compare 2–3 options in plain English, and **get user confirmation** before installing/using.
- **Remote Compute Offload Rule (Agent 37 & Modal):** Whenever the user mentions **Agent 37** / **Modal** / **GPU** / **VM**—OR whenever the repo needs heavy compute (Blender Cycles/3D renders, CUDA/ML/video/batch fan-out -> **Modal**; Docker/Compose, full Linux VM, Android 14 emulator, XFCE browser, or heavy Rust/C++ builds -> **Agent 37**)—load `.workflow/compute-offload.md` (or use `/offload`), execute via `.workflow/scripts/agent37-run.py` or `uv run --with modal .workflow/scripts/modal-run.py`, pull artifacts back locally, and always clean up ephemeral instances.

## 4. Linear-First SDLC Traceability
- **Create Linear work items FIRST**, before executing work.
- Move the active ticket to **In Progress** when starting, add concise checkpoint comments (including live design/PR links) as work evolves, move to **In Review** on PR creation, and **Done** only after verification/merge.
- Post-build issues must always go through `/bug` (Linear Bug -> failing test -> minimal fix -> PR).

## 5. Deployment Confirmation Gate (Never Auto-Deploy)
- **NEVER trigger a production deployment** (`wrangler deploy`, `vercel --prod`, `modal deploy`, `gh workflow run deploy-*`) automatically. Always ask for explicit user confirmation first. CI/CD deploy workflows must require manual dispatch / GitHub Environment approval.

## 6. Engineering Discipline (Karpathy Principles)
1. **Think before coding:** State assumptions and verify against `spec.md`, `plan.md`, and `DESIGN.md`.
2. **Simplicity first:** Write the minimum clean code needed for the active story.
3. **Surgical changes:** Touch ONLY files relevant to the active Linear ticket.
4. **Goal-driven verification:** Prove every change with fresh command output and browser checks.

## 7. Project Tech Commands (Node 26, pnpm 11 via `packageManager`)
- **Install:** `pnpm install --frozen-lockfile` (build scripts allowed only for esbuild/workerd in `pnpm-workspace.yaml`)
- **Dev server:** `pnpm dev` → http://localhost:5173
- **Typecheck:** `pnpm typecheck` · **Lint (incl. ADR-003 domain boundary):** `pnpm lint` · **Format:** `pnpm format` / `pnpm format:check`
- **Unit/property tests:** `pnpm test` (Vitest projects: `domain` = node, `ui` = jsdom, `tooling`) · **G11 speed gate (runs alone):** `pnpm test:speed` · **Bench:** `pnpm bench`
- **E2E tests:** `pnpm e2e` (Playwright, builds then serves `vite preview` on :4173; first run `pnpm exec playwright install chromium`)
- **Build:** `pnpm build` · **Local Cloudflare preview:** `pnpm preview:cf` (`wrangler dev`, serves `dist/`, unknown path → 404)
- **Deploy (manual confirmation required):** `pnpm run deploy` (asks you to type DEPLOY; note `pnpm deploy` is pnpm's own built-in, NOT this) or GitHub Actions → "Deploy to Cloudflare (manual approval)".
