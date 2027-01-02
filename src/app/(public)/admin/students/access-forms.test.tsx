import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ grantAccess: vi.fn(), revokeAccess: vi.fn(async () => ({ ok: true as const })) }));
vi.mock("./actions", () => actions);
const { RevokeButton } = await import("./access-forms");

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  render(<RevokeButton id="e1" label="Course" />);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const press = () => act(async () => void fireEvent.click(screen.getByRole("button")));

it("a double click or a held key only asks for confirmation", async () => {
  await press();
  for (let i = 0; i < 40; i++) {
    vi.advanceTimersByTime(30);
    await press();
  }
  expect(actions.revokeAccess).not.toHaveBeenCalled();
  expect(screen.getByRole("button").textContent).toBe("ללחוץ שוב לאישור");
});

it("a separate second press revokes once", async () => {
  await press();
  vi.advanceTimersByTime(700);
  await press();
  expect(actions.revokeAccess).toHaveBeenCalledExactlyOnceWith("e1");
});
