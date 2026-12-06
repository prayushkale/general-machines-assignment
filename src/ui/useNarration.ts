// Feeds the narrator (spec 002 § S14): plot and prompt lines from store changes, the building
// line on the stage's "build ready" event (PK-67 AC4).
import { useEffect } from "react";
import { captionOf } from "../audio/lines.ts";
import type { Narrator } from "../audio/narrator.ts";
import { onBuildReady } from "../state/build.ts";
import type { AppStore } from "../state/store.ts";
import { buildCue, subscribeCues } from "./narrationCues.ts";

export function useNarration(store: AppStore, narrator: Narrator): void {
  useEffect(() => {
    /** The last building line spoken: a build that lands again unchanged is not repeated. */
    let lastBuild = "";
    const offStore = subscribeCues(
      store,
      (line) => {
        if (line.kind === "plot") lastBuild = "";
        narrator.say(line);
      },
      () => {
        // The plot is gone (Start over, Clear, a new drawing): stop talking about it.
        lastBuild = "";
        narrator.hush();
      },
    );
    const offBuild = onBuildReady(() => {
      const line = buildCue(store.getState());
      if (!line) return;
      const text = captionOf(line);
      if (text === lastBuild) return;
      lastBuild = text;
      narrator.say(line);
    });
    return () => {
      offStore();
      offBuild();
    };
  }, [store, narrator]);
}
