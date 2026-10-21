import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatTime } from "./dates";

// The dates are built in the test machine's own time zone, so the checks hold in any zone: the
// display must use the viewer's local time, not UTC (NFR-2).
describe("dates in the viewer's time zone (NFR-2)", () => {
  const afternoon = new Date(2026, 9, 3, 14, 30).toISOString();
  const earlyMorning = new Date(2026, 0, 9, 7, 5).toISOString();

  it("formats the date", () => {
    expect(formatDate(afternoon)).toBe("3 Oct 2026");
  });

  it("formats the time on a 24-hour clock with two digits", () => {
    expect(formatTime(afternoon)).toBe("14:30");
    expect(formatTime(earlyMorning)).toBe("07:05");
  });

  it("formats date and time together", () => {
    expect(formatDateTime(afternoon)).toBe("3 Oct 2026, 14:30");
    expect(formatDateTime(earlyMorning)).toBe("9 Jan 2026, 07:05");
  });
});
