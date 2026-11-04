import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_VISIBLE_TOASTS, TOAST_ENTER_MILLISECONDS, TOAST_LIFETIME_SECONDS } from "@/lib/constants";
import { ToastStackProvider, useShowToast, type ToastRequest } from "./ToastStack";

// The shared toast stack (UI-B8, UI-B9, D-70). Placement by width is CSS and is checked by hand.

const LIFETIME = TOAST_LIFETIME_SECONDS * 1000;

function Trigger({ request }: { request: ToastRequest }) {
  const showToast = useShowToast();
  return (
    <button type="button" onClick={() => showToast(request)}>
      Show {request.title}
    </button>
  );
}

function renderStack(requests: ToastRequest[]) {
  render(
    <ToastStackProvider>
      {requests.map((request) => (
        <Trigger key={request.title} request={request} />
      ))}
    </ToastStackProvider>,
  );
}

function show(title: string) {
  fireEvent.click(screen.getByRole("button", { name: `Show ${title}` }));
}

function toastTitled(title: string): HTMLElement {
  return screen.getByText(title).closest("[role='status'], [role='alert']") as HTMLElement;
}

function advance(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

const success: ToastRequest = { kind: "success", title: "Link copied", body: "https://talentlens.app/apply/abc" };
const failure: ToastRequest = {
  kind: "error",
  title: "Applications couldn’t be updated",
  body: "Check your connection and try again. The setting hasn’t changed.",
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Toast lifetime (UI-AC10)", () => {
  it("closes after TOAST_LIFETIME_SECONDS and not before", () => {
    renderStack([success]);
    show(success.title);

    advance(LIFETIME - 1);
    expect(screen.queryByText(success.title)).not.toBeNull();

    advance(1);
    expect(screen.queryByText(success.title)).toBeNull();
  });

  it("stops the time while hovered and resumes from where it stopped", () => {
    renderStack([success]);
    show(success.title);
    advance(4000);

    fireEvent.mouseEnter(toastTitled(success.title));
    advance(LIFETIME * 2);
    expect(screen.queryByText(success.title)).not.toBeNull();
    expect(toastTitled(success.title).hasAttribute("data-held")).toBe(true);

    fireEvent.mouseLeave(toastTitled(success.title));
    advance(LIFETIME - 4000 - 1);
    expect(screen.queryByText(success.title)).not.toBeNull();
    advance(1);
    expect(screen.queryByText(success.title)).toBeNull();
  });

  it("stops the time while keyboard focus is inside, also when focus moves within the toast", () => {
    renderStack([success]);
    show(success.title);
    const toast = toastTitled(success.title);
    const dismiss = within(toast).getByRole("button", { name: "Dismiss notification" });

    fireEvent.focus(dismiss);
    fireEvent.blur(dismiss, { relatedTarget: toast });
    advance(LIFETIME * 2);
    expect(screen.queryByText(success.title)).not.toBeNull();

    fireEvent.blur(dismiss, { relatedTarget: null });
    advance(LIFETIME);
    expect(screen.queryByText(success.title)).toBeNull();
  });

  it("stays while hovered and focused until both have left", () => {
    renderStack([success]);
    show(success.title);
    const toast = toastTitled(success.title);
    const dismiss = within(toast).getByRole("button", { name: "Dismiss notification" });

    fireEvent.mouseEnter(toast);
    fireEvent.focus(dismiss);
    fireEvent.mouseLeave(toast);
    advance(LIFETIME * 2);
    expect(screen.queryByText(success.title)).not.toBeNull();
  });

  it("sets the progress bar and the entrance from the constants, not from the design token", () => {
    renderStack([success]);
    show(success.title);
    const toast = toastTitled(success.title);

    expect(toast.style.getPropertyValue("--tl-toast-lifetime")).toBe(`${LIFETIME}ms`);
    expect(toast.style.getPropertyValue("--tl-toast-enter")).toBe(`${TOAST_ENTER_MILLISECONDS}ms`);
    expect(within(toast).getByTestId("toast-progress").getAttribute("aria-hidden")).toBe("true");
  });
});

describe("Dismiss (UI-AC10)", () => {
  it("is on every toast and closes it at once", () => {
    renderStack([success, failure]);
    show(success.title);
    show(failure.title);

    expect(screen.getAllByRole("button", { name: "Dismiss notification" })).toHaveLength(2);

    fireEvent.click(within(toastTitled(success.title)).getByRole("button", { name: "Dismiss notification" }));

    expect(screen.queryByText(success.title)).toBeNull();
    expect(screen.queryByText(failure.title)).not.toBeNull();
  });
});

describe("Stack (UI-AC10)", () => {
  const requests: ToastRequest[] = Array.from({ length: MAX_VISIBLE_TOASTS + 1 }, (_, index) => ({
    kind: "notice",
    title: `Toast ${index + 1}`,
  }));

  it("keeps at most MAX_VISIBLE_TOASTS, newest first; one more makes the oldest leave", () => {
    renderStack(requests);
    requests.slice(0, MAX_VISIBLE_TOASTS).forEach((request) => show(request.title));
    expect(screen.getAllByRole("status").map((toast) => within(toast).getByText(/Toast/).textContent)).toEqual(
      requests.slice(0, MAX_VISIBLE_TOASTS).map((request) => request.title).reverse(),
    );

    show(requests[MAX_VISIBLE_TOASTS].title);

    expect(screen.getAllByRole("status")).toHaveLength(MAX_VISIBLE_TOASTS);
    expect(screen.queryByText(requests[0].title)).toBeNull();
    expect(screen.getAllByRole("status")[0].textContent).toContain(requests[MAX_VISIBLE_TOASTS].title);
  });

  it("gives each toast its own lifetime", () => {
    renderStack(requests);
    show(requests[0].title);
    advance(3000);
    show(requests[1].title);

    advance(LIFETIME - 3000);
    expect(screen.queryByText(requests[0].title)).toBeNull();
    expect(screen.queryByText(requests[1].title)).not.toBeNull();
  });
});

describe("Announcements (UI-B9)", () => {
  it("announces an error as an alert, in the polite region", () => {
    renderStack([success, failure]);
    show(success.title);
    show(failure.title);

    expect(screen.getByRole("alert").textContent).toContain(failure.title);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("alert").parentElement?.getAttribute("aria-live")).toBe("polite");
  });

  it("announces the notices as a status", () => {
    const notices: ToastRequest[] = [
      { kind: "full", title: "Data Analyst is full" },
      { kind: "paused", title: "Support Lead isn’t accepting applications" },
      { kind: "notice", title: "Notice" },
    ];
    renderStack(notices);
    notices.forEach((request) => show(request.title));

    expect(screen.getAllByRole("status")).toHaveLength(notices.length);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the title and the body", () => {
    renderStack([failure]);
    show(failure.title);

    const toast = toastTitled(failure.title);
    expect(within(toast).getByText(failure.body as string)).toBeTruthy();
  });
});

describe("useShowToast", () => {
  it("throws outside the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<Trigger request={success} />)).toThrow("useShowToast must be used inside ToastStackProvider.");
  });
});
