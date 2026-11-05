import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoadingTitle, PageHeader } from "./PageHeader";
import styles from "./PageHeader.module.css";

// The page's one h1 (UI-B10, UI-AC11, D-73). The title font, colour, and sizes per width are CSS
// and are checked by hand.

describe("PageHeader variants", () => {
  it("title only: one h1 and nothing above it", () => {
    render(<PageHeader title="Good morning, Sara" />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Good morning, Sara");
    expect(screen.getByRole("heading", { level: 1 }).className).toBe(styles.title);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("context above: the role title as a line before the h1, not a heading", () => {
    const { container } = render(<PageHeader title="Candidates" context="Senior Backend Engineer" />);

    expect(screen.getAllByRole("heading")).toHaveLength(1);
    const context = screen.getByText("Senior Backend Engineer");
    expect(context.compareDocumentPosition(screen.getByRole("heading")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector("header")).not.toBeNull();
  });

  it("back plus context: the back link first, then the context, then the h1", () => {
    render(
      <PageHeader
        title="Tomás Herrera"
        context="Senior Backend Engineer"
        back={{ href: "/roles/r1/candidates?page=2", label: "Back to candidates" }}
      />,
    );

    const back = screen.getByRole("link", { name: "Back to candidates" });
    expect(back.getAttribute("href")).toBe("/roles/r1/candidates?page=2");
    expect(back.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(back.compareDocumentPosition(screen.getByText("Senior Backend Engineer")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("gives the h1 the id the page asks for", () => {
    render(<PageHeader title="History" titleId="history-title" />);

    expect(screen.getByRole("heading", { level: 1 }).id).toBe("history-title");
  });
});

describe("PageHeader actions", () => {
  it("puts the actions beside the title block, outside the h1", () => {
    render(<PageHeader title="Role" actions={<button type="button">Edit role</button>} />);

    const action = screen.getByRole("button", { name: "Edit role" });
    expect(action.parentElement?.className).toBe(styles.actions);
    expect(screen.getByRole("heading", { level: 1 }).contains(action)).toBe(false);
  });

  it("puts the meta line under the h1, inside the title block, outside the h1", () => {
    render(<PageHeader title="Role" meta={<span>Created 2 Oct 2026</span>} actions={<button type="button">Edit</button>} />);

    const heading = screen.getByRole("heading", { level: 1 });
    const meta = screen.getByText("Created 2 Oct 2026");
    expect(heading.contains(meta)).toBe(false);
    expect(heading.compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(meta.parentElement?.className).toBe(styles.meta);
    expect(meta.parentElement?.parentElement).toBe(heading.parentElement);
  });

  it("draws no actions container without actions", () => {
    const { container } = render(<PageHeader title="Role" />);

    expect(container.querySelector(`.${styles.actions}`)).toBeNull();
  });

  it("title link: the whole title is a link inside the one h1 (S6-B12)", () => {
    render(<PageHeader title="Priya Raman" titleHref="/roles/r1/candidates/c1" context="Evaluation" />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toBe("Priya Raman");
    const link = screen.getByRole("link", { name: "Priya Raman" });
    expect(link.getAttribute("href")).toBe("/roles/r1/candidates/c1");
    expect(link.parentElement).toBe(headings[0]);
    expect(link.className).toBe(styles.titleLink);
  });
});

describe("LoadingTitle", () => {
  it("is a visually hidden, busy h1 with the loading text", () => {
    render(<LoadingTitle>Loading candidate</LoadingTitle>);

    const heading = screen.getByRole("heading", { level: 1, name: "Loading candidate" });
    expect(heading.className).toBe("visually-hidden");
    expect(heading.getAttribute("aria-busy")).toBe("true");
  });
});
