import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "./ErrorBoundary.tsx";

function Boom(): never {
  throw new Error("boom");
}

afterEach(cleanup);

describe("ErrorBoundary", () => {
  it("renders its children when nothing throws", () => {
    render(
      <ErrorBoundary panel="Rail">
        <p>fine</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText("fine")).toBeDefined();
  });

  it("contains a crashing panel and names it, so the page never goes blank", () => {
    const silence = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <div>
        <ErrorBoundary panel="Rail">
          <Boom />
        </ErrorBoundary>
        <p>sibling still here</p>
      </div>,
    );
    expect(screen.getByRole("alert").textContent).toContain("Rail could not be shown");
    expect(screen.getByText("sibling still here")).toBeDefined();
    silence.mockRestore();
  });
});
