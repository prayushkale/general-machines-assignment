// Production deploy guard (constitution, CLAUDE.md §5): a human must type DEPLOY.
// Used by `pnpm run deploy`. Exits non-zero (and nothing deploys) unless confirmed.
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

if (!stdin.isTTY) {
  console.error(
    "Refusing to deploy: no interactive terminal. Use the manual-approval GitHub workflow instead.",
  );
  process.exit(1);
}

console.log("\nYou are about to deploy Buildable Bangkok to Cloudflare PRODUCTION.");
const rl = createInterface({ input: stdin, output: stdout });
let answer = "";
try {
  answer = await rl.question("Type DEPLOY to continue, anything else to cancel: ");
} catch {
  // Ctrl+C / Ctrl+D abort the prompt: treat as "cancel".
} finally {
  rl.close();
}

if (answer.trim() !== "DEPLOY") {
  console.error("Deploy cancelled.");
  process.exit(1);
}
