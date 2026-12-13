import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: vi.fn() }));

import { metadataBaseUrl } from "./site-url";

describe("metadataBaseUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is null when unset, blank or malformed, so the root layout never throws", () => {
    for (const value of ["", "   ", "adk9.netlify.app", "https://"]) {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", value);
      expect(metadataBaseUrl(), value).toBeNull();
    }
  });

  it("parses a valid URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", " https://adk9.netlify.app ");
    expect(metadataBaseUrl()?.origin).toBe("https://adk9.netlify.app");
  });
});
