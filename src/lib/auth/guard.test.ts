import { describe, expect, it } from "vitest";
import { isGuardedPath, loginRedirectPath } from "./guard";
import { safeReturnTo } from "./return-to";

describe("isGuardedPath", () => {
  it("guards the student and admin areas, including nested pages", () => {
    for (const p of ["/learn", "/learn/puppy-training/intro", "/account", "/account/purchases", "/checkout/puppy-training", "/admin", "/admin/leads"]) {
      expect(isGuardedPath(p), p).toBe(true);
    }
  });

  it("leaves public pages and look-alike paths open", () => {
    for (const p of ["/", "/login", "/courses", "/free", "/learning", "/administrator", "/accounts"]) {
      expect(isGuardedPath(p), p).toBe(false);
    }
  });
});

describe("loginRedirectPath", () => {
  it("encodes the requested page and its query", () => {
    expect(loginRedirectPath("/admin/leads", "?page=2")).toBe("/login?next=%2Fadmin%2Fleads%3Fpage%3D2");
    expect(loginRedirectPath("/learn")).toBe("/login?next=%2Flearn");
  });

  it("produces a next value that safeReturnTo accepts after login", () => {
    const next = new URLSearchParams(loginRedirectPath("/account/purchases", "?x=1").split("?")[1]).get("next");
    expect(safeReturnTo(next, "/learn")).toBe("/account/purchases?x=1");
  });
});
