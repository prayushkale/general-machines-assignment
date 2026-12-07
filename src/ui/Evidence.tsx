// Gazette evidence (US5, PK-46; DESIGN §7.6, §8): a crop of the source page with the cited
// sentence boxed in --limit red, linking to the full page. The image loads only when the drawer
// opens (it mounts then) and lazily; width and height reserve its box while it loads.
import { useState } from "react";
import { evidenceFor } from "../domain/rules/evidence.ts";
import { SOURCES, sourcePageUrl, type Citation } from "../domain/index.ts";
import styles from "./Evidence.module.css";

export function Evidence({ citation }: { citation: Citation }) {
  const [failed, setFailed] = useState(false);
  const crop = evidenceFor(citation);
  if (!crop) return null;

  const page = `page ${String(citation.page)} of ${SOURCES[citation.source].short}`;
  return (
    <figure className={styles["evidence"]}>
      {failed ? (
        <p className={styles["failed"]}>The page image could not load; use the page link above.</p>
      ) : (
        <a
          className={styles["link"]}
          href={sourcePageUrl(citation.source, citation.page)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            className={styles["image"]}
            src={crop.src}
            width={crop.width}
            height={crop.height}
            alt={citation.thai}
            lang="th"
            loading="lazy"
            decoding="async"
            onError={() => {
              setFailed(true);
            }}
          />
        </a>
      )}
      <figcaption className={styles["caption"]}>
        The source, {page}, with the cited sentence boxed in red.
      </figcaption>
    </figure>
  );
}
