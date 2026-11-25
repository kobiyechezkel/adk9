import { describe, expect, it } from "vitest";
import { readSupabasePublicEnv } from "./env";

describe("readSupabasePublicEnv", () => {
  it("returns null when variables are missing or blank", () => {
    expect(readSupabasePublicEnv({})).toBeNull();
    expect(readSupabasePublicEnv({ url: "https://x.supabase.co", anonKey: "  " })).toBeNull();
  });

  it("returns trimmed values when both are set", () => {
    expect(readSupabasePublicEnv({ url: " https://x.supabase.co ", anonKey: "key" })).toEqual({
      url: "https://x.supabase.co",
      anonKey: "key",
    });
  });
});
