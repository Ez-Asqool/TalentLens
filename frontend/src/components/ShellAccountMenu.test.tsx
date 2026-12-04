import { describe, expect, it } from "vitest";
import { accountInitials } from "./ShellAccountMenu";

describe("accountInitials (Top Bar.dc.html)", () => {
  it.each([
    ["Sara Lindqvist", "SL"],
    ["José O’Brien-Smith", "JO"],
    ["Anne Marie van Dijk", "AD"],
    ["Cher", "C"],
  ])("%s gives %s", (fullName, initials) => {
    expect(accountInitials(fullName, "x@example.com")).toBe(initials);
  });

  it("uses the email's name part without a full name", () => {
    expect(accountInitials(null, "amara.osei@example.com")).toBe("AO");
    expect(accountInitials(null, "recruiter@example.com")).toBe("R");
  });
});
