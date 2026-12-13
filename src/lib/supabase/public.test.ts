import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createSupabasePublicClient } from "./public";

describe("createSupabasePublicClient", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns null when the public env is unset", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(createSupabasePublicClient()).toBeNull();
  });

  it("returns a client when the public env is set", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    expect(createSupabasePublicClient()).not.toBeNull();
  });
});
