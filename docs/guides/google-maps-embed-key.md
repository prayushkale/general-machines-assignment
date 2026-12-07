# Create a Google Maps Embed API Key for the In-App Map Preview

**What:** One Google Maps Platform API key, restricted to the **Maps Embed API** and to our website addresses.
**Why the project needs it:** Story PK-105 shows Google's satellite map and Street View of the plot in a small floating card inside the app, instead of sending you to a new tab. The browser reads this key (it is in the frame's address), so it is public by design. It stays safe because you lock it to our domains and to the Embed API only. Without it, the **Google Maps** and **Street View** buttons still work: they open Google Maps in a new tab.
**Time:** ~10 minutes · **Cost:** Google lists Maps Embed usage as "available at no charge" with no daily limits. Google still asks for a Cloud project **with billing enabled** (a card on file) before it will issue a key.

## Steps
1. Open https://console.cloud.google.com/ and sign in. Create a project (top bar → project picker → **New project**, e.g. `buildable-bangkok`), or pick an existing one.
2. Make sure billing is on: https://console.cloud.google.com/billing → link a billing account to the project. (Embed use costs nothing, but Google requires this.)
3. Enable the API: https://console.cloud.google.com/apis/library/maps-embed-backend.googleapis.com → **Enable**.
4. Create the key: https://console.cloud.google.com/google/maps-apis/credentials → **Create credentials → API key**. Copy it when shown (it starts with `AIza…`).
5. Restrict the key (important). Open the key → **Edit API key**:
   - **Application restrictions → Websites**, and add: `http://localhost:5173/*`, `http://localhost:4173/*`, `http://127.0.0.1:*/*`, and your Cloudflare site, for example `https://<your-worker>.workers.dev/*` plus any custom domain.
   - **API restrictions → Restrict key**, and tick only **Maps Embed API**.
   - **Save**. (Changes can take a few minutes to apply.)
6. Save it **locally** (never in chat, never in git). In Terminal, from the project folder:
   ```bash
   printf 'VITE_GOOGLE_MAPS_KEY=%s\n' "PASTE_KEY_HERE" >> .env.local
   ```
   `.env.local` is git-ignored and is copied into every story worktree automatically.
7. Save it for **deploys**: GitHub repo → **Settings → Secrets and variables → Actions → New repository secret** → Name `VITE_GOOGLE_MAPS_KEY`, value = the key → **Add secret**. The next deploy builds it in.

## Check it worked
- `.workflow/scripts/check-env.sh` reports `VITE_GOOGLE_MAPS_KEY` as set (or `grep -c VITE_GOOGLE_MAPS_KEY .env.local` prints `1`).
- `pnpm dev`, open http://localhost:5173, choose a plot, click **Street View**: a card opens at the bottom-right showing Google's panorama facing the plot.

## Send back to Claude
- Reply `done: google maps embed key saved` (never paste the key).

## If something goes wrong
- **The card shows a grey Google error ("This page can't load Google Maps correctly" / RefererNotAllowedMapError):** the website list doesn't match the address you are on, or the Maps Embed API isn't enabled or ticked. Fix the key's restrictions and wait a few minutes.
- **Street View says no imagery:** Google has no panorama near that road. Switch to **Satellite**, or use **Open in new tab ↗**.
- **No time tonight:** skip it. Everything still works with new-tab links; add the key later and rebuild.
