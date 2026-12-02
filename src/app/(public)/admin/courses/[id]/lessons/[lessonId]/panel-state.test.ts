import { describe, expect, it } from "vitest";
import { panelState } from "./panel-state";

const CURRENT = { id: "v1" };
const pending = { status: "pending" as const };
const failed = { status: "failed" as const };
const ready = { status: "ready" as const };

describe("panelState", () => {
  it("uploading wins over everything", () => {
    expect(panelState(CURRENT, failed, true)).toBe("uploading");
    expect(panelState(null, null, true)).toBe("uploading");
  });

  it("a failed latest attempt is failed, and keeps a live video in the player", () => {
    expect(panelState(null, failed, false)).toBe("failed");
    expect(panelState(CURRENT, failed, false)).toBe("failed");
  });

  it("a pending attempt is replacing with a live video, processing without one", () => {
    expect(panelState(CURRENT, pending, false)).toBe("replacing");
    expect(panelState(null, pending, false)).toBe("processing");
  });

  it("a live video is ready, also when it isn't the latest attempt", () => {
    expect(panelState(CURRENT, ready, false)).toBe("ready");
    expect(panelState({ id: "older" }, ready, false)).toBe("ready");
  });

  it("nothing at all is none", () => {
    expect(panelState(null, null, false)).toBe("none");
  });
});
