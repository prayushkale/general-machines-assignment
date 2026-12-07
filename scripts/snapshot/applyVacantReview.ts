// PK-106 (spec 004 §S7 AC4): `pnpm lots:apply <exported.geojson>`. Takes the file the
// Empty-Lots Review (`?review-lots=1`) exported, checks it against the lots schema, writes it to
// public/data/vacant-lots.geojson and brings that file's manifest entry up to date (featureCount,
// bytes, sha256, reviewedAt). Where the lots came from (source, layer, fetchedAt) is unchanged.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as v from "valibot";
import { ManifestSchema, VacantLotsSchema, type Manifest } from "../../src/data/schemas.ts";

const LOTS_FILE = "vacant-lots.geojson";

/** The new lots file (compact JSON, as the snapshot writes it) and the updated manifest. */
export function applyVacantReview(
  exportedText: string,
  manifest: Manifest,
): { geojson: string; manifest: Manifest; count: number } {
  let raw: unknown;
  try {
    raw = JSON.parse(exportedText);
  } catch (error) {
    throw new Error(`The export is not valid JSON: ${String(error)}`, { cause: error });
  }
  const r = v.safeParse(VacantLotsSchema, raw);
  if (!r.success) {
    const issue = r.issues[0];
    const where = issue.path?.map((p) => String(p.key)).join(".") ?? "(root)";
    throw new Error(`The export fails the lots schema at ${where}: ${issue.message}`);
  }
  const lots = r.output;
  if (lots.verifiedAt === undefined) {
    throw new Error("The export has no verifiedAt date: export it again from ?review-lots=1");
  }
  if (lots.features.length === 0) {
    throw new Error("The export has no Free lots: applying it would remove every lot from the app");
  }
  if (!manifest.files.some((f) => f.path === LOTS_FILE)) {
    throw new Error(`The manifest has no ${LOTS_FILE} entry`);
  }
  const geojson = JSON.stringify(lots);
  const files = manifest.files.map((f) =>
    f.path === LOTS_FILE
      ? {
          ...f,
          bytes: Buffer.byteLength(geojson),
          sha256: createHash("sha256").update(geojson).digest("hex"),
          featureCount: lots.features.length,
          reviewedAt: lots.verifiedAt,
        }
      : f,
  );
  return { geojson, manifest: { files }, count: lots.features.length };
}

/** Reads the export and `dataDir`/manifest.json, writes both files back. Returns a summary. */
export function runApply(exportPath: string, dataDir: string): string {
  const manifestPath = join(dataDir, "manifest.json");
  let manifest: Manifest;
  try {
    manifest = v.parse(ManifestSchema, JSON.parse(readFileSync(manifestPath, "utf8")));
  } catch (error) {
    throw new Error(`${manifestPath} could not be read: ${String(error)}`, { cause: error });
  }
  const out = applyVacantReview(readFileSync(exportPath, "utf8"), manifest);
  writeFileSync(join(dataDir, LOTS_FILE), out.geojson);
  writeFileSync(manifestPath, `${JSON.stringify(out.manifest, null, 2)}\n`);
  return `Wrote ${String(out.count)} lots to ${join(dataDir, LOTS_FILE)} and updated manifest.json`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: pnpm lots:apply <path-to-exported.geojson>");
    process.exit(1);
  }
  try {
    // pnpm runs scripts from the repo root; a relative path means where the command was typed.
    const input = resolve(process.env["INIT_CWD"] ?? process.cwd(), file);
    console.log(runApply(input, fileURLToPath(new URL("../../public/data/", import.meta.url))));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
