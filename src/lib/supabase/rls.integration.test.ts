// @vitest-environment node
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "./database.types";

/**
 * RLS integration test against the hosted Supabase project (there is no local stack).
 * Creates three throwaway users (two students, one admin), checks what each can read and write,
 * then deletes them. Skipped unless the project URL, publishable key and service-role key are set,
 * read from the environment or from .env.local.
 */
try {
  process.loadEnvFile(".env.local");
} catch {
  // no .env.local: rely on the real environment
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const enabled = Boolean(url && publishableKey && serviceKey);

const PERMISSION_DENIED = "42501";
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

type Who = "a" | "b" | "admin";
type Client = SupabaseClient<Database>;

describe.skipIf(!enabled)("RLS: profiles and entitlements", () => {
  const run = randomUUID().slice(0, 8);
  const password = `Rls-${randomUUID()}`;
  const ids = {} as Record<Who, string>;
  const clients = {} as Record<Who, Client>;
  let service: Client;

  beforeAll(async () => {
    service = createClient<Database>(url!, serviceKey!, noSession);

    for (const who of ["a", "b", "admin"] as const) {
      const { data, error } = await service.auth.admin.createUser({
        email: `rls-test-${run}-${who}@example.com`,
        password,
        email_confirm: true,
        // Every user tries to make themselves admin through sign-up metadata. It must be ignored.
        user_metadata: { full_name: `RLS ${who}`, role: "admin" },
      });
      if (error || !data.user) throw error ?? new Error("createUser failed");
      ids[who] = data.user.id;
    }

    // The only way to become admin: the database owner or the server (service role) changes the role.
    const promoted = await service.from("profiles").update({ role: "admin" }).eq("id", ids.admin);
    if (promoted.error) throw promoted.error;

    const seeded = await service.from("entitlements").insert([
      { user_id: ids.a, kind: "trial" },
      { user_id: ids.b, kind: "purchase" },
    ]);
    if (seeded.error) throw seeded.error;

    for (const who of ["a", "b", "admin"] as const) {
      const client = createClient<Database>(url!, publishableKey!, noSession);
      const { error } = await client.auth.signInWithPassword({
        email: `rls-test-${run}-${who}@example.com`,
        password,
      });
      if (error) throw error;
      clients[who] = client;
    }
  }, 60_000);

  afterAll(async () => {
    // Deleting the auth user cascades to its profile and entitlements.
    await Promise.all(Object.values(ids).map((id) => service.auth.admin.deleteUser(id)));
  }, 60_000);

  it("ignores a role passed in sign-up metadata: new users are students", async () => {
    const { data } = await service.from("profiles").select("id, role, full_name").in("id", [ids.a, ids.b]);
    expect(data).toHaveLength(2);
    expect(data!.every((p) => p.role === "student")).toBe(true);
    expect(data!.map((p) => p.full_name).sort()).toEqual(["RLS a", "RLS b"]);
  });

  it("a student sees only their own profile and entitlements", async () => {
    const profiles = await clients.a.from("profiles").select("id");
    expect(profiles.error).toBeNull();
    expect(profiles.data).toEqual([{ id: ids.a }]);

    const entitlements = await clients.a.from("entitlements").select("user_id, kind");
    expect(entitlements.error).toBeNull();
    expect(entitlements.data).toEqual([{ user_id: ids.a, kind: "trial" }]);

    const other = await clients.a.from("profiles").select("id").eq("id", ids.b);
    expect(other.data).toEqual([]);
    const otherEntitlements = await clients.a.from("entitlements").select("id").eq("user_id", ids.b);
    expect(otherEntitlements.data).toEqual([]);
  });

  it("a student cannot change their own role", async () => {
    const { error } = await clients.a.from("profiles").update({ role: "admin" }).eq("id", ids.a);
    expect(error?.code).toBe(PERMISSION_DENIED);
    const { data } = await service.from("profiles").select("role").eq("id", ids.a).single();
    expect(data?.role).toBe("student");
  });

  it("a student can change their own name but not someone else's", async () => {
    const own = await clients.a.from("profiles").update({ full_name: "Renamed" }).eq("id", ids.a).select("full_name");
    expect(own.error).toBeNull();
    expect(own.data).toEqual([{ full_name: "Renamed" }]);

    const theirs = await clients.a.from("profiles").update({ full_name: "Hacked" }).eq("id", ids.b).select("full_name");
    expect(theirs.data ?? []).toEqual([]);
    const { data } = await service.from("profiles").select("full_name").eq("id", ids.b).single();
    expect(data?.full_name).toBe("RLS b");
  });

  it("a student cannot insert or delete profiles", async () => {
    const insert = await clients.a.from("profiles").insert({ id: randomUUID() });
    expect(insert.error?.code).toBe(PERMISSION_DENIED);
    const del = await clients.a.from("profiles").delete().eq("id", ids.a);
    expect(del.error?.code).toBe(PERMISSION_DENIED);
  });

  it("a student cannot write entitlements", async () => {
    const insert = await clients.a.from("entitlements").insert({ user_id: ids.a, kind: "purchase" });
    expect(insert.error?.code).toBe(PERMISSION_DENIED);
    const update = await clients.a.from("entitlements").update({ kind: "subscription" }).eq("user_id", ids.a);
    expect(update.error?.code).toBe(PERMISSION_DENIED);
    const del = await clients.a.from("entitlements").delete().eq("user_id", ids.a);
    expect(del.error?.code).toBe(PERMISSION_DENIED);
  });

  it("the other student is isolated in the same way", async () => {
    const profiles = await clients.b.from("profiles").select("id");
    expect(profiles.data).toEqual([{ id: ids.b }]);
    const entitlements = await clients.b.from("entitlements").select("kind");
    expect(entitlements.data).toEqual([{ kind: "purchase" }]);
  });

  it("an admin sees every profile and entitlement", async () => {
    const all = Object.values(ids);
    const profiles = await clients.admin.from("profiles").select("id, role").in("id", all);
    expect(profiles.error).toBeNull();
    expect(profiles.data).toHaveLength(3);

    const entitlements = await clients.admin.from("entitlements").select("user_id").in("user_id", all);
    expect(entitlements.data).toHaveLength(2);
  });

  it("an admin still cannot change roles through the API", async () => {
    const { error } = await clients.admin.from("profiles").update({ role: "student" }).eq("id", ids.admin);
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("a guest (no session) cannot read either table", async () => {
    const guest = createClient<Database>(url!, publishableKey!, noSession);
    const profiles = await guest.from("profiles").select("id");
    expect(profiles.error?.code).toBe(PERMISSION_DENIED);
    const entitlements = await guest.from("entitlements").select("id");
    expect(entitlements.error?.code).toBe(PERMISSION_DENIED);
  });

  it("is_admin() is not callable as an API function", async () => {
    const { error } = await (clients.a as unknown as SupabaseClient).rpc("is_admin");
    expect(error).not.toBeNull();
  });
});
