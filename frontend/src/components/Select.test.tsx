import { fireEvent, render, screen } from "@testing-library/react";
import { useState, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SELECT_TYPEAHEAD_RESET_MILLISECONDS } from "@/lib/constants";
import { resetScreenWidth, setScreenWidth } from "@/test/candidates";
import { FitLabel } from "./FitLabel";
import { Select, type SelectOption } from "./Select";

// UI-B12, D-86: the shared Select replaces the native select.

const FIT_OPTIONS: SelectOption[] = [
  { value: "all", label: "All" },
  { value: "strong", label: "Strong match", display: <FitLabel fit="strong" /> },
  { value: "possible", label: "Possible match", display: <FitLabel fit="possible" /> },
  { value: "weak", label: "Weak match", display: <FitLabel fit="weak" /> },
];

// Words that share first letters, with a disabled option in the middle.
const FRUIT_OPTIONS: SelectOption[] = [
  { value: "apple", label: "Apple" },
  { value: "avocado", label: "Avocado" },
  { value: "banana", label: "Banana", disabled: true, disabledReason: "Sold out" },
  { value: "blueberry", label: "Blueberry" },
  { value: "cherry", label: "Cherry" },
];

const onChange = vi.fn();

type HarnessProps = Partial<ComponentProps<typeof Select>>;

// A field that keeps the chosen value, as the filter panel's draft does.
function Harness({ value: initialValue = "all", ...props }: HarnessProps) {
  const [value, setValue] = useState(initialValue);
  return (
    <Select
      id="fit"
      label="Fit label"
      options={FIT_OPTIONS}
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
      {...props}
    />
  );
}

function trigger(): HTMLElement {
  return screen.getByRole("button", { name: /^Fit label( |$)/ });
}

function listbox(): HTMLElement {
  return screen.getByRole("listbox");
}

// The words of the option the keyboard has reached (aria-activedescendant).
function activeOption(): string {
  const id = listbox().getAttribute("aria-activedescendant");
  return (id && document.getElementById(id)?.textContent) || "";
}

function press(element: Element, key: string, options: { shiftKey?: boolean } = {}) {
  fireEvent.keyDown(element, { key, ...options });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  resetScreenWidth();
});

describe("Select: trigger and listbox", () => {
  it("is a button that opens and closes a listbox (aria-haspopup, aria-expanded, aria-controls)", () => {
    render(<Harness />);
    const button = trigger();
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("aria-haspopup")).toBe("listbox");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe(listbox().id);
    expect(document.activeElement).toBe(listbox());

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("names the trigger by the label and the value, and the listbox by the label", () => {
    render(<Harness value="strong" />);
    expect(screen.getByRole("button", { name: "Fit label Strong match" })).toBeTruthy();
    fireEvent.click(trigger());
    expect(screen.getByRole("listbox", { name: "Fit label" })).toBeTruthy();
  });

  it("names each option by its words once, with the fit icon hidden (NFR-24)", () => {
    render(<Harness />);
    fireEvent.click(trigger());
    const names = screen.getAllByRole("option").map((option) => option.textContent);
    expect(names).toEqual(["All", "Strong match", "Possible match", "Weak match"]);
    const strong = screen.getByRole("option", { name: "Strong match" });
    for (const icon of strong.querySelectorAll("svg")) expect(icon.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows a Fit label option as the list's fit label: icon plus words", () => {
    render(<Harness value="weak" />);
    fireEvent.click(trigger());
    const weak = screen.getByRole("option", { name: "Weak match" });
    expect(weak.querySelector(".lucide-circle-minus")).not.toBeNull();
    expect(weak.textContent).toContain("Weak match");
    // The trigger shows the same label as its value.
    expect(trigger().querySelector(".lucide-circle-minus")).not.toBeNull();
  });

  it("exposes the selected option with aria-selected, and only that one", () => {
    render(<Harness value="possible" />);
    fireEvent.click(trigger());
    const selected = screen.getAllByRole("option").filter((option) => option.getAttribute("aria-selected") === "true");
    expect(selected.map((option) => option.textContent)).toEqual(["Possible match"]);
  });

  it("chooses an option on click, closes, and returns focus to the trigger", () => {
    render(<Harness />);
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole("option", { name: "Strong match" }));
    expect(onChange).toHaveBeenCalledWith("strong");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(trigger().textContent).toBe("Strong match");
  });

  it("does not report a change when the selected option is chosen again", () => {
    render(<Harness value="strong" />);
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole("option", { name: "Strong match" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes on a press outside, without taking focus back", () => {
    render(
      <>
        <Harness />
        <button type="button">Elsewhere</button>
      </>,
    );
    fireEvent.click(trigger());
    fireEvent.mouseDown(screen.getByRole("button", { name: "Elsewhere" }));
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).not.toBe(trigger());
  });

  it("does not open while disabled", () => {
    render(<Harness disabled />);
    const button = trigger() as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    press(button, "ArrowDown");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("links an error message to the trigger as its description", () => {
    render(<Harness error="Choose a fit label." />);
    const description = trigger().getAttribute("aria-describedby");
    expect(description && document.getElementById(description)?.textContent).toBe("Choose a fit label.");
  });

  it("uses a longer accessible name that contains the visible label (Label in Name)", () => {
    render(
      <Harness
        id="sort"
        label="Order"
        accessibleLabel="Sort order"
        value="newest"
        options={[
          { value: "newest", label: "Newest first" },
          { value: "score_desc", label: "Highest score first" },
        ]}
      />,
    );
    expect(screen.getByText("Order")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sort order Newest first" }));
    expect(screen.getByRole("listbox", { name: "Sort order" })).toBeTruthy();
  });
});

describe("Select: keyboard on the trigger", () => {
  it.each(["ArrowDown", "Enter", " "])("%j opens the list on the selected option", (key) => {
    render(<Harness value="possible" />);
    press(trigger(), key);
    expect(document.activeElement).toBe(listbox());
    expect(activeOption()).toBe("Possible match");
  });

  it("ArrowUp opens on the last option when none is selected, Home on the first, End on the last", () => {
    render(<Harness value="" options={FRUIT_OPTIONS} />);
    press(trigger(), "ArrowUp");
    expect(activeOption()).toBe("Cherry");
    press(listbox(), "Escape");

    press(trigger(), "Home");
    expect(activeOption()).toBe("Apple");
    press(listbox(), "Escape");

    press(trigger(), "End");
    expect(activeOption()).toBe("Cherry");
  });

  it("marks the reached option with the keyboard ring only after a key, not after a click", () => {
    render(<Harness />);
    fireEvent.click(trigger());
    expect(listbox().querySelector("[data-active]")).toBeNull();
    press(listbox(), "ArrowDown");
    expect(listbox().querySelector("[data-active]")?.textContent).toBe("Strong match");
  });
});

describe("Select: keyboard in the open list", () => {
  it("moves with Up and Down, skipping a disabled option and stopping at the ends", () => {
    render(<Harness value="avocado" options={FRUIT_OPTIONS} />);
    press(trigger(), "ArrowDown");
    press(listbox(), "ArrowDown");
    expect(activeOption()).toBe("Blueberry");
    press(listbox(), "ArrowUp");
    expect(activeOption()).toBe("Avocado");
    press(listbox(), "ArrowUp");
    press(listbox(), "ArrowUp");
    expect(activeOption()).toBe("Apple");
  });

  it("goes to the first option with Home and the last with End", () => {
    render(<Harness value="blueberry" options={FRUIT_OPTIONS} />);
    press(trigger(), "ArrowDown");
    press(listbox(), "End");
    expect(activeOption()).toBe("Cherry");
    press(listbox(), "Home");
    expect(activeOption()).toBe("Apple");
  });

  it.each(["Enter", " "])("%j chooses the reached option, closes, and returns focus", (key) => {
    render(<Harness />);
    press(trigger(), "ArrowDown");
    press(listbox(), "ArrowDown");
    press(listbox(), "ArrowDown");
    press(listbox(), key);
    expect(onChange).toHaveBeenCalledWith("possible");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("closes with Escape without a change and returns focus to the trigger", () => {
    render(<Harness />);
    press(trigger(), "ArrowDown");
    press(listbox(), "ArrowDown");
    press(listbox(), "Escape");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("closes with Tab, moving focus back to the trigger so Tab goes on from there", () => {
    render(<Harness />);
    press(trigger(), "ArrowDown");
    press(listbox(), "Tab");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("Select: typeahead", () => {
  it("opens from the trigger on the first option starting with the typed letter", () => {
    render(<Harness options={FRUIT_OPTIONS} value="apple" />);
    press(trigger(), "c");
    expect(document.activeElement).toBe(listbox());
    expect(activeOption()).toBe("Cherry");
  });

  it("joins letters typed within the reset time into one search, and starts over after it", () => {
    render(<Harness options={FRUIT_OPTIONS} value="cherry" />);
    press(trigger(), "ArrowDown");
    press(listbox(), "b");
    press(listbox(), "l");
    expect(activeOption()).toBe("Blueberry");

    press(listbox(), "a");
    expect(activeOption()).toBe("Blueberry");
    vi.advanceTimersByTime(SELECT_TYPEAHEAD_RESET_MILLISECONDS);
    press(listbox(), "a");
    expect(activeOption()).toBe("Apple");
  });

  it("cycles through the options starting with a repeated letter", () => {
    render(<Harness options={FRUIT_OPTIONS} value="cherry" />);
    press(trigger(), "ArrowDown");
    press(listbox(), "a");
    expect(activeOption()).toBe("Apple");
    press(listbox(), "a");
    expect(activeOption()).toBe("Avocado");
    press(listbox(), "a");
    expect(activeOption()).toBe("Apple");
  });

  it("never lands on a disabled option", () => {
    render(<Harness options={FRUIT_OPTIONS} value="apple" />);
    press(trigger(), "ArrowDown");
    press(listbox(), "b");
    expect(activeOption()).toBe("Blueberry");
  });
});

describe("Select: disabled option", () => {
  it("is exposed as disabled with its reason and cannot be chosen", () => {
    render(<Harness options={FRUIT_OPTIONS} value="apple" />);
    fireEvent.click(trigger());
    const banana = screen.getByRole("option", { name: "Banana Sold out" });
    expect(banana.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(banana);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("listbox")).toBeTruthy();
  });
});

describe("Select: floating panel placement", () => {
  const VIEWPORT_HEIGHT = window.innerHeight;
  const PANEL_HEIGHT = 200;
  const PANEL_WIDTH = 240;

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(PANEL_HEIGHT);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(PANEL_WIDTH);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function placeTrigger(top: number, left = 100, width = 200) {
    const height = 40;
    trigger().getBoundingClientRect = () => new DOMRect(left, top, width, height);
  }

  function panel(): HTMLElement {
    return listbox().parentElement as HTMLElement;
  }

  it("opens below the trigger with room below, at least as wide as the trigger", () => {
    render(<Harness />);
    placeTrigger(100);
    fireEvent.click(trigger());
    expect(panel().hasAttribute("data-up")).toBe(false);
    expect(panel().style.top).toBe("calc(140px + var(--tl-select-offset))");
    expect(panel().style.left).toBe("100px");
    expect(panel().style.minWidth).toBe("200px");
  });

  it("flips upward near the bottom of the viewport", () => {
    render(<Harness />);
    placeTrigger(VIEWPORT_HEIGHT - 100);
    fireEvent.click(trigger());
    expect(panel().hasAttribute("data-up")).toBe(true);
    expect(panel().style.bottom).toBe("calc(100px + var(--tl-select-offset))");
    expect(panel().style.top).toBe("");
  });

  it("aligns to the trigger's right edge when it would cross the viewport's right edge", () => {
    render(<Harness />);
    placeTrigger(100, window.innerWidth - 150, 140);
    fireEvent.click(trigger());
    expect(panel().hasAttribute("data-end")).toBe(true);
    expect(panel().style.right).toBe("10px");
    expect(panel().style.left).toBe("");
  });

  it("follows the trigger when the page scrolls", () => {
    render(
      <div data-testid="scroller">
        <Harness />
      </div>,
    );
    placeTrigger(100);
    fireEvent.click(trigger());
    placeTrigger(60);
    fireEvent.scroll(screen.getByTestId("scroller"));
    expect(panel().style.top).toBe("calc(100px + var(--tl-select-offset))");
  });

  it("follows the trigger when the window resizes", () => {
    render(<Harness />);
    placeTrigger(100, 100);
    fireEvent.click(trigger());
    placeTrigger(100, 300);
    fireEvent(window, new Event("resize"));
    expect(panel().style.left).toBe("300px");
  });

  it("closes when a scroll takes the trigger out of the viewport", () => {
    render(<Harness />);
    placeTrigger(100);
    fireEvent.click(trigger());
    placeTrigger(-80);
    fireEvent.scroll(document);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("ignores scrolling inside its own list", () => {
    render(<Harness />);
    placeTrigger(100);
    fireEvent.click(trigger());
    placeTrigger(-80);
    fireEvent.scroll(listbox());
    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(panel().style.top).toBe("calc(140px + var(--tl-select-offset))");
  });

  it("closes when the container holding it closes (isHidden)", () => {
    const { rerender } = render(<Harness />);
    fireEvent.click(trigger());
    rerender(<Harness isHidden />);
    expect(screen.queryByRole("listbox")).toBeNull();
    rerender(<Harness isHidden={false} />);
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("Select: phone bottom sheet", () => {
  beforeEach(() => {
    setScreenWidth(360);
  });

  function sheet(): HTMLElement {
    return screen.getByRole("dialog", { name: "Fit label" });
  }

  it("opens a modal sheet with the field label as title and a Close button", () => {
    render(<Harness />);
    fireEvent.click(trigger());
    expect(sheet().getAttribute("aria-modal")).toBe("true");
    expect(screen.getByRole("heading", { name: "Fit label" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
    expect(document.activeElement).toBe(listbox());
  });

  it("keeps focus inside: Tab and Shift+Tab move between Close and the list", () => {
    render(<Harness />);
    fireEvent.click(trigger());
    const close = screen.getByRole("button", { name: "Close" });

    press(listbox(), "Tab");
    expect(document.activeElement).toBe(close);
    press(close, "Tab");
    expect(document.activeElement).toBe(listbox());
    press(listbox(), "Tab", { shiftKey: true });
    expect(document.activeElement).toBe(close);
    expect(sheet()).toBeTruthy();
  });

  it("returns focus to the trigger when closed with Escape from Close", () => {
    render(<Harness />);
    fireEvent.click(trigger());
    press(listbox(), "Tab");
    press(screen.getByRole("button", { name: "Close" }), "Escape");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("returns focus to the trigger when closed with Close or the scrim", () => {
    render(<Harness />);
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger());

    fireEvent.click(trigger());
    fireEvent.click(sheet().previousElementSibling as HTMLElement);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("chooses an option and returns focus to the trigger", () => {
    render(<Harness />);
    press(trigger(), "ArrowDown");
    press(listbox(), "End");
    press(listbox(), "Enter");
    expect(onChange).toHaveBeenCalledWith("weak");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("uses the anchored panel on tablet, not the sheet", () => {
    setScreenWidth(800);
    render(<Harness />);
    fireEvent.click(trigger());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(listbox()).toBeTruthy();
  });
});
