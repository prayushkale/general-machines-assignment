# Create an Anthropic API Key for the App's AI Features (server-side only)

**What:** One Claude API key, used only by our Cloudflare Worker (the small server behind the app), plus a monthly spending cap.
**Why the project needs it:** Stories PK-70 ("Ask about this plot") and PK-71 ("Describe it in words") call Claude from the Worker. The key must never reach the browser. Without it, both AI controls stay hidden and everything else works.
**Time:** ~10 minutes · **Cost:** pay-per-use API credit. The spending cap in step 3 is your safety net.

> ⚠️ **Do NOT `export ANTHROPIC_API_KEY` in your shell (`~/.zshrc`).** If it is set in your shell, autopilot's headless Claude sessions bill this API key instead of your Claude subscription. Put it **only** in the project's `.dev.vars` file (step 4).

## Steps
1. Open https://platform.claude.com and sign in (create an organization if asked). Add credits under **Billing** if you have none.
2. Go to **API keys** (Settings → API keys) → **Create key** → name it `buildable-bangkok-worker` → copy it (starts with `sk-ant-`). Labels may differ slightly.
3. Go to **Limits** (Settings → Limits) and set a **monthly spend limit** you are comfortable with (for example $20).
4. Save it **locally for the Worker** (git-ignored, copied into every story worktree automatically). From the project folder:
   ```bash
   printf 'ANTHROPIC_API_KEY=%s\n' "PASTE_KEY_HERE" >> .dev.vars
   ```
5. **Production** (only when you deploy, tomorrow, by hand): `pnpm exec wrangler secret put ANTHROPIC_API_KEY` and paste the key when asked. Autopilot never does this.

## Check it worked
- `grep -c ANTHROPIC_API_KEY .dev.vars` prints `1`.
- `.workflow/scripts/check-env.sh` does **not** show a `NOTE: ANTHROPIC_API_KEY is set` line (it must not be in your shell).
- After PK-70 merges: `pnpm preview:cf`: the **Ask ✦** button appears and answers a question.

## Send back to Claude
- Reply `done: anthropic key saved in .dev.vars, spend cap set` (never paste the key).

## If something goes wrong
- **Ask ✦ is missing:** the Worker can't see the key: check `.dev.vars` is in the project root, then restart `pnpm preview:cf`.
- **No time tonight:** skip it. PK-70/71 still merge with the AI hidden (tested with a mocked Claude).
