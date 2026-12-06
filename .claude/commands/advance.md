---
description: Verify current stage deliverables, commit cleanly, update Linear, and unlock the next workflow stage
argument-hint: "[optional-target-stage, e.g. 14-release or 05-stories-and-linear]"
---

# Stage Gate Transition (`/advance`)

This command is the **only** authorized way to move forward to the next workflow stage.

1. Read `.workflow/state.json` and `.workflow/models.json`.
2. Run `.workflow/stage-check.sh verify` via Bash and inspect the output:
   - If any **required files are missing**, STOP immediately and list what still needs to be finished. Do NOT advance.
3. **Branch Check: never leave an unpushed commit on local `main`/`master`:**
   - Run `git branch --show-current` and `git ls-remote --heads origin main master`.
   - **On a feature branch:** commit in steps 4 and 6 as normal, then `git push` so the open PR includes the commit.
   - **On `main`/`master` while `origin` has that branch** (e.g. right after a story's squash-merge):
     - First sync: `git fetch origin` then `git pull --ff-only`. If that fails, STOP. Show `git log --oneline origin/main..main` and ask the user before you reset or rebase anything.
     - Make **no** commits on `main`. In step 6, leave `.workflow/state.json` modified but uncommitted. The next stage's `git switch -c <story-branch>` carries it onto the new branch, and it goes in that branch's first commit. Tell the user this.
     - If step 4 finds other uncommitted stage work, STOP and ask the user to choose: move it to a `chore/workflow-<stage>` branch with its own PR, or discard it.
   - **On `main`/`master` with no matching branch on `origin`** (early docs stages before GitHub is set up): committing on `main` is fine.
   - *Why:* a commit left on local `main` never reaches GitHub. When the next PR is squash-merged, local `main` and GitHub's `main` then differ, and `git pull` refuses to update. This happened after PK-38.
4. **Commit Stage Work (if there are uncommitted changes):**
   - Inspect `git status` and `git diff --stat` to confirm no secrets, junk files, or out-of-scope edits exist.
   - Create a clean conventional commit for this stage (e.g. `design(stage-04a): finalize OpenDesign system and DESIGN.md`), unless step 3 says not to commit here.
5. **Update Linear (SDLC Traceability):**
   - If the current stage has a Linear ticket in `stage_tickets[current_stage]` (or `active_ticket`), post a completion comment with commit hash, artifact paths, and any live links (OpenDesign/Stitch/PR), and move the ticket to **Done** (unless waiting on PR merge).
6. **Advance State:**
   - Run `.workflow/stage-check.sh advance $ARGUMENTS` via Bash.
   - Commit the updated `.workflow/state.json` (`chore(workflow): advance state to <next_stage>`) and push it, unless step 3 says to leave it uncommitted on `main`.
7. **Print Clear Handoff Instructions & HARD STOP:**
   - Show the newly unlocked stage name, recommended model (`/model <model>`), and safety lock.
   - If `.workflow/state.json` was left uncommitted on `main` (step 3), say so, and say it will go in the next story branch's first commit.
   - Tell the user:
     > *"Stage complete and committed! To keep context under 30–40%, run `/clear` now, optionally switch model with `/model <recommended>`, and type `/next`. (Need to refine an earlier stage later? Run `/revisit <stage> \"<reason>\"` anytime.)"*
   - Do **NOT** begin executing the next stage in this session.
