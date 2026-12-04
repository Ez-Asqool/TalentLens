import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Without Vitest globals, Testing Library cannot register its own cleanup. resetAllMocks, not
// clearAllMocks: in Vitest 4 clearing keeps unused "once" answers, which would shift the answers
// of the next test (Day 22).
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
