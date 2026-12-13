import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShareButton } from "./share-button";

function stub(nav: Partial<Navigator>) {
  for (const [k, v] of Object.entries(nav)) Object.defineProperty(navigator, k, { configurable: true, value: v });
}

afterEach(() => {
  cleanup();
  stub({ share: undefined, clipboard: undefined });
});

async function press() {
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "שיתוף המאמר" })));
}

describe("ShareButton", () => {
  it("opens the share sheet where there is one", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    stub({ share, clipboard: { writeText } as unknown as Clipboard });
    render(<ShareButton title="ישיבה" />);
    await press();
    expect(share).toHaveBeenCalledWith({ title: "ישיבה", url: window.location.href });
    expect(writeText).not.toHaveBeenCalled();
  });

  it("says nothing when the share sheet is closed", async () => {
    stub({ share: vi.fn().mockRejectedValue(Object.assign(new Error("x"), { name: "AbortError" })) });
    render(<ShareButton title="ישיבה" />);
    await press();
    expect(screen.queryByText(/לא ניתן/)).toBeNull();
  });

  it("copies the address and announces it without a share sheet", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub({ share: undefined, clipboard: { writeText } as unknown as Clipboard });
    render(<ShareButton title="ישיבה" />);
    await press();
    expect(writeText).toHaveBeenCalledWith(window.location.href);
    expect(screen.getByText("הקישור הועתק").getAttribute("aria-live")).toBe("polite");
  });

  it("explains when copying fails", async () => {
    stub({ share: undefined, clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } as unknown as Clipboard });
    render(<ShareButton title="ישיבה" />);
    await press();
    expect(screen.getByText(/לא ניתן להעתיק/)).toBeTruthy();
  });
});
