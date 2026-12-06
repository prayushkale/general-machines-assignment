import styles from "./App.module.css";
import { Disclaimer } from "./Disclaimer.tsx";
import { ErrorBoundary } from "./ErrorBoundary.tsx";

/**
 * App shell (DESIGN.md §6). Story 0 shows every region in its Empty state (DESIGN.md §8);
 * later stories fill the rail, the stage (map + 3D) and the design dock.
 */
export function App() {
  return (
    <div className={styles["app"]}>
      <header className={styles["topbar"]}>
        <p className={styles["wordmark"]}>
          Buildable Bangkok <span className={styles["byline"]}>· GM assignment</span>
        </p>
      </header>

      <aside className={styles["rail"]} aria-label="Plot and rules">
        <ErrorBoundary panel="Rail">
          <h1 className={styles["title"]}>Your plot</h1>
          <p className={styles["caption"]}>No plot yet.</p>
        </ErrorBoundary>
      </aside>

      <section className={styles["stage"]} aria-label="Map and 3D view">
        <ErrorBoundary panel="Stage">
          <div className={styles["emptyCard"]}>
            <h2 className={styles["cardTitle"]}>Draw your plot</h2>
            <p>Click the corners of your plot. Or start from a preset.</p>
          </div>
        </ErrorBoundary>
      </section>

      <ErrorBoundary panel="Disclaimer">
        <Disclaimer />
      </ErrorBoundary>
    </div>
  );
}
