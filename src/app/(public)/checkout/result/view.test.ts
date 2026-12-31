import { describe, expect, it } from "vitest";
import { viewFor } from "./view";

const pending = { status: "pending" as const, needs_review: false };

describe("viewFor (design step 11)", () => {
  it("follows the stored order first", () => {
    expect(viewFor({ status: "paid", needs_review: false }, null)).toBe("paid");
    expect(viewFor({ status: "paid", needs_review: true }, "already_paid")).toBe("paid");
    expect(viewFor({ status: "refunded", needs_review: false }, "refunded")).toBe("refunded");
    expect(viewFor({ ...pending, needs_review: true }, null)).toBe("review");
  });

  it.each([
    ["in_review", "review"],
    ["mismatch", "review"],
    ["conflict", "review"],
    ["not_paid", "not_paid"],
    ["unfinished", "unfinished"],
    ["other_terminal", "unfinished"],
  ] as const)("maps %s on a pending order to %s", (result, view) => {
    expect(viewFor(pending, result)).toBe(view);
  });

  it("shows a pending order with no check as unfinished", () => {
    expect(viewFor(pending, null)).toBe("unfinished");
  });
});
