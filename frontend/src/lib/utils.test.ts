import { describe, expect, it } from "vitest";

import { formatCurrency, formatDate, initials, titleCase, whatsappLink } from "./utils";

describe("formatting helpers", () => {
  it("formats currency", () => {
    expect(formatCurrency(1500)).toContain("1,500");
    expect(formatCurrency(null)).toBe("-");
  });

  it("formats dates safely", () => {
    expect(formatDate("2026-01-15")).toMatch(/2026/);
    expect(formatDate("not-a-date")).toBe("-");
  });

  it("builds initials", () => {
    expect(initials("Asha Kumar")).toBe("AK");
    expect(initials("")).toBe("GU");
  });

  it("title cases statuses", () => {
    expect(titleCase("no_show")).toBe("No Show");
  });

  it("creates whatsapp links only with a number", () => {
    expect(whatsappLink("")).toBe("");
    expect(whatsappLink("+91 90000 00000", "Hi")).toBe("https://wa.me/919000000000?text=Hi");
  });
});
