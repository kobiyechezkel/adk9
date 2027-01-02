import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => {
  const ok = () => vi.fn(async () => ({ ok: true as const, message: "done" }));
  return { markRefunded: ok(), markHandled: ok(), checkWithCardcom: ok() };
});
vi.mock("./actions", () => actions);
const { OrderAction } = await import("./order-actions");

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const press = () => act(async () => void fireEvent.click(screen.getByRole("button")));

describe.each([
  ["refund", actions.markRefunded],
  ["handled", actions.markHandled],
] as const)("%s", (kind, run) => {
  beforeEach(() => void render(<OrderAction kind={kind} orderId="o1" label="Course" />));

  it("a double click or a held key only asks for confirmation", async () => {
    await press();
    for (let i = 0; i < 40; i++) {
      vi.advanceTimersByTime(30);
      await press();
    }
    expect(run).not.toHaveBeenCalled();
    expect(screen.getByRole("button").textContent).toBe("ללחוץ שוב לאישור");
  });

  it("a held Enter key never confirms, however slow the key repeat", async () => {
    await press();
    vi.advanceTimersByTime(700);
    const button = screen.getByRole("button");
    // false: the handler cancelled the click that Enter would fire. A fresh press still counts.
    expect(fireEvent.keyDown(button, { key: "Enter", repeat: true })).toBe(false);
    expect(fireEvent.keyDown(button, { key: "Enter", repeat: false })).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it("a separate second press runs it once", async () => {
    await press();
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(700);
    await press();
    expect(run).toHaveBeenCalledExactlyOnceWith("o1");
  });

  it("leaving the button cancels the confirmation", async () => {
    await press();
    fireEvent.blur(screen.getByRole("button"));
    vi.advanceTimersByTime(700);
    await press();
    expect(run).not.toHaveBeenCalled();
  });
});

it("checking with Cardcom changes nothing by itself, so one press is enough", async () => {
  render(<OrderAction kind="check" orderId="o1" label="Course" />);
  await press();
  expect(actions.checkWithCardcom).toHaveBeenCalledExactlyOnceWith("o1");
});
