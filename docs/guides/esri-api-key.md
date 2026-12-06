# Create an Esri (ArcGIS Location Platform) API Key for Satellite Imagery

**What:** A free Esri developer account and one API key that lets the map show Esri World Imagery (satellite photos, ~0.5 m over Bangkok, March 2026).
**Why the project needs it:** Story PK-65 adds a Map / Satellite toggle. A map-tile key is read by the browser, so it is public by design; it stays safe because you lock it to our domain and `localhost`. Without it, the Satellite button is simply hidden.
**Time:** ~10 minutes · **Cost:** free up to 2,000,000 basemap tiles a month (then $0.15 per 1,000). Keys expire after at most 1 year.

## Steps
1. Open https://location.arcgis.com/sign-up/ and create a free **ArcGIS Location Platform** account (labels may differ slightly). Confirm your email.
2. Follow Esri's official tutorial **"Create an API key"**: https://developers.arcgis.com/documentation/security-and-authentication/api-key-authentication/tutorials/create-an-api-key/location-platform/
   - Create new **API key credentials**.
   - **Privileges:** tick only the **basemap** privilege (Location services → Basemaps). Nothing else.
   - **Referrer restrictions (important):** add `http://localhost:*`, `http://127.0.0.1:*`, and your Cloudflare site URL (for example `https://<your-worker>.workers.dev/*` and any custom domain).
   - **Expiration:** the longest allowed (up to 1 year).
3. Copy the key once it is shown (it starts with `AAPT…`).
4. Save it **locally** (never in chat, never in git). In Terminal, from the project folder:
   ```bash
   printf 'VITE_ESRI_KEY=%s\n' "PASTE_KEY_HERE" >> .env.local
   ```
   `.env.local` is git-ignored and is copied into every story worktree automatically.
5. Save it for **deploys**: GitHub repo → **Settings → Secrets and variables → Actions → New repository secret** → Name `VITE_ESRI_KEY`, value = the key → **Add secret**.

## Check it worked
- `grep -c VITE_ESRI_KEY .env.local` prints `1`.
- After PK-65 merges: `pnpm dev`, open http://localhost:5173: the **Satellite** button appears and shows imagery.

## Send back to Claude
- Reply `done: esri key saved` (never paste the key).

## If something goes wrong
- **Tiles show 403 / "Invalid token":** the referrer list doesn't match the URL you are on, or the basemap privilege wasn't ticked. Edit the key's settings.
- **No time tonight:** skip it. PK-65 still merges with the Satellite button hidden; add the key tomorrow and rebuild.
