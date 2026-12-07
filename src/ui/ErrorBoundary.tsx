import { Component, type ErrorInfo, type ReactNode } from "react";
import styles from "./ErrorBoundary.module.css";

interface Props {
  /** Human name of the panel, shown in the fallback ("Rail could not be shown…"). */
  panel: string;
  children: ReactNode;
  /** Told once the panel has crashed, so the app can move its controls elsewhere (PK-100). */
  onError?: (() => void) | undefined;
}

interface State {
  failed: boolean;
}

/**
 * Wraps one panel so a crash there leaves the rest of the app working
 * (spec FR-054: never blank, never crash).
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[${this.props.panel}] panel crashed`, error, info.componentStack);
    this.props.onError?.();
  }

  override render(): ReactNode {
    if (this.state.failed) {
      return (
        <div role="alert" className={styles["fallback"]}>
          {this.props.panel} could not be shown. Reload the page to try again, or use Start over
          (top right) if it keeps happening.
        </div>
      );
    }
    return this.props.children;
  }
}
