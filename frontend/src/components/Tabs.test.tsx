import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Tabs, type TabItem } from "./Tabs";
import styles from "./Tabs.module.css";

// The shared tabs (D-63, S4-B30): the tab keyboard pattern and ARIA of NFR-21. The page keeps the
// open tab; the address handling (?tab=) is not part of this component.

type Section = "evaluation" | "cv" | "evaluations" | "candidate";

const SECTIONS: TabItem<Section>[] = [
  { key: "evaluation", label: "Evaluation" },
  { key: "cv", label: "CV" },
  { key: "evaluations", label: "Evaluations" },
  { key: "candidate", label: "Candidate" },
];

function Host({ onSelect = vi.fn() }: { onSelect?: (key: Section) => void }) {
  const [selected, setSelected] = useState<Section>("evaluation");
  return (
    <Tabs
      label="Candidate sections"
      tabs={SECTIONS}
      selectedKey={selected}
      onSelect={(key) => {
        onSelect(key);
        setSelected(key);
      }}
    >
      <p>Panel of {selected}</p>
    </Tabs>
  );
}

function tab(name: string): HTMLElement {
  return screen.getByRole("tab", { name });
}

describe("Tabs ARIA", () => {
  it("names the tab list and marks the selected tab", () => {
    render(<Host />);

    expect(screen.getByRole("tablist", { name: "Candidate sections" })).toBeTruthy();
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(tab("Evaluation").getAttribute("aria-selected")).toBe("true");
    expect(tab("CV").getAttribute("aria-selected")).toBe("false");
  });

  it("links the selected tab and its panel both ways", () => {
    render(<Host />);
    const panel = screen.getByRole("tabpanel", { name: "Evaluation" });

    expect(tab("Evaluation").getAttribute("aria-controls")).toBe(panel.id);
    expect(tab("CV").getAttribute("aria-controls")).toBeNull();
    expect(panel.getAttribute("tabindex")).toBe("0");
    expect(panel.textContent).toBe("Panel of evaluation");
  });

  it("keeps only the selected tab in the tab order (roving tabindex)", () => {
    render(<Host />);

    expect(tab("Evaluation").tabIndex).toBe(0);
    expect(["CV", "Evaluations", "Candidate"].map((name) => tab(name).tabIndex)).toEqual([-1, -1, -1]);
  });
});

describe("Tabs selection", () => {
  it("selects a tab on click and shows its panel", () => {
    const onSelect = vi.fn();
    render(<Host onSelect={onSelect} />);

    fireEvent.click(tab("CV"));

    expect(onSelect).toHaveBeenCalledWith("cv");
    expect(tab("CV").getAttribute("aria-selected")).toBe("true");
    expect(tab("CV").tabIndex).toBe(0);
    expect(screen.getByRole("tabpanel", { name: "CV" }).textContent).toBe("Panel of cv");
  });

  it("does not report a click on the selected tab", () => {
    const onSelect = vi.fn();
    render(<Host onSelect={onSelect} />);

    fireEvent.click(tab("Evaluation"));

    expect(onSelect).not.toHaveBeenCalled();
  });

  it("animates the panel only after a switch, not on first show", () => {
    render(<Host />);
    expect(screen.getByRole("tabpanel").className).toBe("");

    fireEvent.click(tab("CV"));
    expect(screen.getByRole("tabpanel").className).toBe(styles.panelEnter);
  });
});

describe("Tabs keyboard (NFR-21, NFR-22)", () => {
  it("moves focus and selection with the arrow keys, wrapping at both ends", () => {
    render(<Host />);
    tab("Evaluation").focus();

    fireEvent.keyDown(tab("Evaluation"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(tab("CV"));
    expect(tab("CV").getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(tab("CV"), { key: "ArrowLeft" });
    fireEvent.keyDown(tab("Evaluation"), { key: "ArrowLeft" });
    expect(document.activeElement).toBe(tab("Candidate"));

    fireEvent.keyDown(tab("Candidate"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(tab("Evaluation"));
  });

  it("goes to the first tab with Home and the last with End", () => {
    render(<Host />);
    tab("Evaluation").focus();

    fireEvent.keyDown(tab("Evaluation"), { key: "End" });
    expect(document.activeElement).toBe(tab("Candidate"));
    expect(tab("Candidate").getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(tab("Candidate"), { key: "Home" });
    expect(document.activeElement).toBe(tab("Evaluation"));
  });

  it("ignores other keys", () => {
    const onSelect = vi.fn();
    render(<Host onSelect={onSelect} />);

    fireEvent.keyDown(tab("Evaluation"), { key: "ArrowDown" });
    fireEvent.keyDown(tab("Evaluation"), { key: "a" });

    expect(onSelect).not.toHaveBeenCalled();
  });
});

// A panel that counts its mounts, so a test can tell "kept" from "mounted again".
let keptMounts = 0;
function KeptContent() {
  const [mountNumber] = useState(() => ++keptMounts);
  return <p>Kept panel, mount {mountNumber}</p>;
}

function KeptHost({ initial = "evaluation" }: { initial?: Section }) {
  const [selected, setSelected] = useState<Section>(initial);
  return (
    <Tabs label="Candidate sections" tabs={SECTIONS} selectedKey={selected} onSelect={setSelected} keptPanels={{ cv: <KeptContent /> }}>
      <p>Panel of {selected}</p>
    </Tabs>
  );
}

describe("Tabs kept panels (optional keptPanels)", () => {
  it("mounts a kept panel only when it is first opened", () => {
    keptMounts = 0;
    render(<KeptHost />);

    expect(screen.queryByText(/Kept panel/)).toBeNull();
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    fireEvent.click(tab("CV"));

    const panel = screen.getByRole("tabpanel", { name: "CV" });
    expect(panel.textContent).toBe("Kept panel, mount 1");
    expect(tab("CV").getAttribute("aria-controls")).toBe(panel.id);
    expect(screen.queryByText("Panel of cv")).toBeNull();
  });

  it("keeps it mounted but hidden, out of the accessibility tree and not focusable, while another tab is open", () => {
    keptMounts = 0;
    const { container } = render(<KeptHost initial="cv" />);
    fireEvent.click(tab("Evaluations"));

    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getByRole("tabpanel", { name: "Evaluations" }).textContent).toBe("Panel of evaluations");
    const hiddenPanel = container.querySelector<HTMLElement>("[role='tabpanel'][hidden]");
    expect(hiddenPanel?.textContent).toBe("Kept panel, mount 1");
    expect(hiddenPanel?.hasAttribute("inert")).toBe(true);
    expect(hiddenPanel?.tabIndex).toBe(-1);

    fireEvent.click(tab("CV"));
    expect(screen.getByRole("tabpanel", { name: "CV" }).textContent).toBe("Kept panel, mount 1");
    expect(keptMounts).toBe(1);
  });
});

describe("Tabs layout values", () => {
  it("gives the CSS the tab count and the selected index for the equal columns and the pill", () => {
    const { container } = render(<Host />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.style.getPropertyValue("--tl-tab-count")).toBe("4");
    expect(root.style.getPropertyValue("--tl-tab-index")).toBe("0");

    fireEvent.click(tab("Evaluations"));
    expect(root.style.getPropertyValue("--tl-tab-index")).toBe("2");
  });
});
