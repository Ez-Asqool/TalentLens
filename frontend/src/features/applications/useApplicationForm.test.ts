import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { useApplicationForm } from "./useApplicationForm";

const api = vi.hoisted(() => ({ submitApplication: vi.fn() }));
vi.mock("./api", () => api);

// A form with every field valid, ready to send.
function renderFilledForm() {
  const onOutcome = vi.fn();
  const view = renderHook(() => useApplicationForm("k7Q2mX9pR4", onOutcome));
  act(() => {
    view.result.current.setName("Mei Tanaka");
    view.result.current.setEmail("mei.tanaka@example.com");
    view.result.current.toggleConsent();
    view.result.current.chooseFiles([new File(["%PDF-1.7"], "CV - Mei Tanaka.pdf", { type: "application/pdf" })]);
  });
  return { ...view, onOutcome };
}

describe("useApplicationForm: one request per Submit (S3-E15, CR-11)", () => {
  it("sends once when Submit runs twice before the form re-renders", () => {
    api.submitApplication.mockReturnValue(new Promise(() => {}));
    const { result } = renderFilledForm();

    // Both calls read the same render, where isBusy is still false.
    act(() => {
      const { submit } = result.current;
      submit("");
      submit("");
    });

    expect(api.submitApplication).toHaveBeenCalledTimes(1);
    expect(result.current.isBusy).toBe(true);
  });

  it("can send again after a failed request", async () => {
    api.submitApplication.mockRejectedValueOnce(new ApiError("network")).mockReturnValue(new Promise(() => {}));
    const { result } = renderFilledForm();

    await act(async () => result.current.submit(""));
    expect(result.current.isBusy).toBe(false);
    expect(result.current.banner).toBe("unexpected");

    act(() => result.current.submit(""));
    expect(api.submitApplication).toHaveBeenCalledTimes(2);
  });

  it("sends nothing while a field is in error", () => {
    api.submitApplication.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useApplicationForm("k7Q2mX9pR4", vi.fn()));

    act(() => result.current.submit(""));
    expect(api.submitApplication).not.toHaveBeenCalled();
    expect(result.current.errorCount).toBeGreaterThan(0);
  });
});
