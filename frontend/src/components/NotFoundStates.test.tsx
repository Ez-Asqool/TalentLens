import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CandidateNotFound, PageNotFound, RoleNotFound } from "./NotFoundStates";
import styles from "./StateBlock.module.css";

describe("Not found pages (UI-B10, UI-AC11)", () => {
  it.each([
    ["Page not found", () => <PageNotFound />],
    ["Role not found", () => <RoleNotFound />],
    ["Candidate not found", () => <CandidateNotFound listHref="/roles/r1/candidates" />],
  ])("draws the h1 of %s in the page-title style", (name, NotFound) => {
    render(<NotFound />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings.map((heading) => heading.textContent)).toEqual([name]);
    expect(headings[0].className).toBe(styles.pageTitle);
  });
});
