import { describe, expect, it } from "vitest";
import { getNavItems } from "./site";

const labels = (opts: Parameters<typeof getNavItems>[0]) => getNavItems(opts).map((i) => i.label);
const allHrefs = (opts: Parameters<typeof getNavItems>[0]) =>
  getNavItems(opts).flatMap((i) => (i.kind === "group" ? i.links.map((l) => l.href) : [i.href]));

describe("getNavItems", () => {
  it("keeps the plan's order when every section has content", () => {
    expect(labels({ hasArticles: true, hasStories: true, launch: "full" })).toEqual([
      "אודות",
      "מאמרים",
      "התנסות חינם",
      "סיפורי תלמידים",
      "קורסים ותוכניות",
      "צור קשר",
    ]);
  });

  it("hides articles and stories until they have published content", () => {
    const hrefs = allHrefs({ hasArticles: false, hasStories: false, launch: "full" });
    expect(hrefs).not.toContain("/articles");
    expect(hrefs).not.toContain("/student-stories");
    expect(hrefs).toContain("/about#method");
    expect(hrefs).toContain("/free#lessons");
  });

  it("shows subscription plans only in the full launch", () => {
    expect(allHrefs({ hasArticles: false, hasStories: false, launch: "full" })).toContain("/plans");
    expect(allHrefs({ hasArticles: false, hasStories: false, launch: "puppy" })).not.toContain("/plans");
  });
});
