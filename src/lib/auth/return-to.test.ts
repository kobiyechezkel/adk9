import { describe, expect, it } from "vitest";
import { safeReturnTo } from "./return-to";

const FALLBACK = "/learn";

describe("safeReturnTo", () => {
  it("keeps allowed internal paths, query included", () => {
    expect(safeReturnTo("/learn/puppy-training/lesson-1", FALLBACK)).toBe("/learn/puppy-training/lesson-1");
    expect(safeReturnTo("/checkout/puppy-training?plan=one", "/x")).toBe("/checkout/puppy-training?plan=one");
    expect(safeReturnTo("/account", "/x")).toBe("/account");
    expect(safeReturnTo("/admin/leads", "/x")).toBe("/admin/leads");
  });

  it("falls back for missing or non-string input", () => {
    expect(safeReturnTo(undefined, FALLBACK)).toBe(FALLBACK);
    expect(safeReturnTo(null, FALLBACK)).toBe(FALLBACK);
    expect(safeReturnTo(["/learn"], FALLBACK)).toBe(FALLBACK);
    expect(safeReturnTo("", FALLBACK)).toBe(FALLBACK);
  });

  it("blocks open redirects", () => {
    for (const bad of [
      "https://evil.com",
      "//evil.com",
      "///evil.com",
      "/\\evil.com",
      "/learn\\..\\evil",
      "javascript:alert(1)",
      "evil.com/learn",
      "/%2f%2fevil.com",
      "/learn\n/evil",
      "/learn\t",
    ]) {
      expect(safeReturnTo(bad, FALLBACK), bad).toBe(FALLBACK);
    }
  });

  it("resolves dot segments before checking the area", () => {
    expect(safeReturnTo("/learn/../login", FALLBACK)).toBe(FALLBACK);
    expect(safeReturnTo("/learn/../account", FALLBACK)).toBe("/account");
  });

  it("rejects areas that are not on the list, including the auth pages", () => {
    expect(safeReturnTo("/login", FALLBACK)).toBe(FALLBACK);
    expect(safeReturnTo("/register", FALLBACK)).toBe(FALLBACK);
    expect(safeReturnTo("/auth/callback", FALLBACK)).toBe(FALLBACK);
    expect(safeReturnTo("/learnmore", FALLBACK)).toBe(FALLBACK);
    expect(safeReturnTo("/api/anything", FALLBACK)).toBe(FALLBACK);
  });
});
