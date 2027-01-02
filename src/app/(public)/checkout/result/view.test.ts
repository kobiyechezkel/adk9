import { describe, expect, it } from "vitest";
import { viewFor } from "./view";

const pending = { status: "pending" as const, needs_review: false, review_reasons: [] as string[] };

describe("viewFor (design step 11)", () => {
  it("follows the stored order first", () => {
    expect(viewFor({ status: "paid", needs_review: false, review_reasons: [] }, null)).toBe("paid");
    expect(viewFor({ status: "paid", needs_review: true, review_reasons: ["duplicate_purchase"] }, "already_paid")).toBe("paid");
    expect(viewFor({ status: "refunded", needs_review: false, review_reasons: [] }, "refunded")).toBe("refunded");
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

  it("never says the course is open when it was unpublished during the payment", () => {
    expect(viewFor({ status: "paid", needs_review: true, review_reasons: ["course_unavailable"] }, "paid")).toBe("review");
    // Still true after Kobi marks it handled: the course may still be unpublished.
    expect(viewFor({ status: "paid", needs_review: false, review_reasons: ["no_document", "course_unavailable"] }, null)).toBe("review");
  });

  it("shows a pending order that Kobi marked handled as review, not as awaiting confirmation", () => {
    expect(viewFor({ ...pending, review_reasons: ["mismatch"] }, "unfinished")).toBe("review");
  });

  it("keeps the paid view for a paid order flagged for another reason", () => {
    expect(viewFor({ status: "paid", needs_review: true, review_reasons: ["no_document"] }, "paid")).toBe("paid");
  });

  it("shows a pending order with no check as unfinished", () => {
    expect(viewFor(pending, null)).toBe("unfinished");
  });
});
