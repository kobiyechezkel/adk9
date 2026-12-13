import { beforeEach, expect, it, vi } from "vitest";
import { fakeSupabase } from "@/lib/test-utils/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn() }));
const publicClient = vi.fn();
vi.mock("@/lib/supabase/public", () => ({ createSupabasePublicClient: () => publicClient() }));

import { getPublishedContentFlags } from "./content-flags";

let db: ReturnType<typeof fakeSupabase>;
beforeEach(() => {
  db = fakeSupabase();
  publicClient.mockReturnValue(db.client);
});

it("shows articles once one is published", async () => {
  db.queue("articles", { count: 0 });
  expect(await getPublishedContentFlags()).toEqual({ hasArticles: false, hasStories: false });
  db.queue("articles", { count: 2 });
  expect(await getPublishedContentFlags()).toEqual({ hasArticles: true, hasStories: false });
});

it("hides articles instead of failing the page when the read fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.queue("articles", { error: { message: "down" } });
  expect(await getPublishedContentFlags()).toEqual({ hasArticles: false, hasStories: false });
  expect(console.error).toHaveBeenCalled();
});
