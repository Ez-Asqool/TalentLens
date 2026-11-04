import { afterEach, describe, expect, it, vi } from "vitest";
import { readSidebarState, SIDEBAR_STORAGE_KEY, writeSidebarState } from "./sidebarStorage";

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("sidebar storage (UI-B4, NFR-14)", () => {
  it("uses the one key talentlens.sidebar", () => {
    expect(SIDEBAR_STORAGE_KEY).toBe("talentlens.sidebar");
  });

  it("starts expanded when nothing is stored", () => {
    expect(readSidebarState()).toBe("expanded");
  });

  it("reads back the stored choice", () => {
    writeSidebarState("collapsed");
    expect(window.localStorage.getItem("talentlens.sidebar")).toBe("collapsed");
    expect(readSidebarState()).toBe("collapsed");

    writeSidebarState("expanded");
    expect(readSidebarState()).toBe("expanded");
  });

  it("treats an unknown stored value as expanded", () => {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, "sideways");
    expect(readSidebarState()).toBe("expanded");
  });

  it("starts expanded and does not throw when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });

    expect(readSidebarState()).toBe("expanded");
    expect(() => writeSidebarState("collapsed")).not.toThrow();
  });
});
