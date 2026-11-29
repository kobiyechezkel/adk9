import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getNavItems } from "@/config/site";
import { NavMenu } from "./nav-menu";

afterEach(cleanup);

function setup() {
  render(
    <NavMenu
      items={getNavItems({ hasArticles: false, hasStories: false, launch: "full" })}
      account={<a href="/login">התחברות</a>}
      drawerAccount={<a href="/login">התחברות</a>}
      cta={<a href="/training-assessment">CTA</a>}
    />,
  );
}

describe("NavMenu", () => {
  it("toggles a dropdown and closes it with Escape, returning focus to its trigger", () => {
    setup();
    const trigger = screen.getByRole("button", { name: "אודות" });
    const menu = document.getElementById("nav-about-menu")!;
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(menu.hidden).toBe(true);

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(menu.hidden).toBe(false);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(menu.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
  });

  it("keeps only one dropdown open at a time", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "אודות" }));
    fireEvent.click(screen.getByRole("button", { name: "קורסים ותוכניות" }));
    expect(document.getElementById("nav-about-menu")!.hidden).toBe(true);
    expect(document.getElementById("nav-courses-menu")!.hidden).toBe(false);
  });

  it("opens the mobile drawer and closes it with Escape, returning focus to the toggle", () => {
    setup();
    const toggle = screen.getByRole("button", { name: "פתיחת תפריט" });
    fireEvent.click(toggle);
    expect(document.getElementById("nav-drawer")!.dataset.open).toBe("true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.getElementById("nav-drawer")!.dataset.open).toBe("false"); // closed: hidden by visibility in CSS
    expect(document.activeElement).toBe(toggle);
  });
});
