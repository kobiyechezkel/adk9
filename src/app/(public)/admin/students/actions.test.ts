// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "@/lib/test-utils/fake-supabase";

vi.mock("server-only", () => ({}));

let db = fakeSupabase();
const listUsers = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ ...db.client, auth: { admin: { listUsers } } }),
}));

const getCurrentUser = vi.fn();
vi.mock("@/lib/auth/session", () => ({ getCurrentUser }));

const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh }));

const { grantAccess, revokeAccess } = await import("./actions");
const { accessEnd, loadGrants } = await import("./students");

const COURSE = "22222222-2222-4222-8222-222222222222";
const GRANT = "33333333-3333-4333-8333-333333333333";
const EMPTY = { ok: false };

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}
const valid = () => form({ email: " Dana@Example.com ", courseId: COURSE, months: "24" });

beforeEach(() => {
  vi.clearAllMocks();
  db = fakeSupabase();
  getCurrentUser.mockResolvedValue({ id: "admin-1", role: "admin" });
  listUsers.mockResolvedValue({ data: { users: [{ id: "user-1", email: "dana@example.com" }] }, error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("admin check", () => {
  it("refuses a student or a guest before touching the database", async () => {
    for (const user of [{ id: "u", role: "student" }, null]) {
      getCurrentUser.mockResolvedValue(user);
      expect(await grantAccess(EMPTY, valid())).toEqual({ ok: false, message: "אין הרשאה" });
      expect(await revokeAccess(GRANT)).toEqual({ ok: false, message: "אין הרשאה" });
    }
    expect(db.calls).toEqual([]);
    expect(listUsers).not.toHaveBeenCalled();
  });
});

describe("grantAccess", () => {
  it("validates email, course and months on the server", async () => {
    const r = await grantAccess(EMPTY, form({ email: "x", courseId: "nope", months: "0" }));
    expect(r.fieldErrors).toEqual({ email: expect.any(String), courseId: expect.any(String), months: expect.any(String) });
    expect(await grantAccess(EMPTY, form({ email: "a@b.co", courseId: COURSE, months: "1.5" }))).toMatchObject({ fieldErrors: { months: expect.any(String) } });
    expect(db.calls).toEqual([]);
  });

  it("asks for registration first when no user has the email", async () => {
    listUsers.mockResolvedValue({ data: { users: [] }, error: null });
    const r = await grantAccess(EMPTY, valid());
    expect(r.fieldErrors?.email).toContain("להירשם");
    expect(db.writes("entitlements", "insert")).toEqual([]);
  });

  it("does not add a second active grant for the same course", async () => {
    db.queue("courses", { data: { id: COURSE } });
    db.queue("entitlements", { data: { ends_at: "2028-12-21T10:00:00+00:00" } });
    const r = await grantAccess(EMPTY, valid());
    expect(r.ok).toBe(false);
    expect(r.message).toContain("כבר יש גישה");
    expect(db.writes("entitlements", "insert")).toEqual([]);
  });

  it("adds nothing when the check for existing access fails", async () => {
    db.queue("courses", { data: { id: COURSE } });
    db.queue("entitlements", { error: { message: "timeout" } });
    expect((await grantAccess(EMPTY, valid())).ok).toBe(false);
    expect(db.writes("entitlements", "insert")).toEqual([]);
  });

  it("inserts a purchase for the found user, ending after the given months, with the admin as source", async () => {
    db.queue("courses", { data: { id: COURSE } });
    db.queue("entitlements", { data: null }, { error: null });
    const r = await grantAccess(EMPTY, valid());
    expect(r.ok).toBe(true);
    const [row] = db.writes("entitlements", "insert") as Record<string, string>[];
    expect(row).toMatchObject({ user_id: "user-1", course_id: COURSE, kind: "purchase", source: "admin-grant:admin-1" });
    expect(row.ends_at).toBe(accessEnd(new Date(row.starts_at), 24).toISOString());
    expect(refresh).toHaveBeenCalled();
  });

  it("reports a database failure without losing the input", async () => {
    db.queue("courses", { data: { id: COURSE } });
    db.queue("entitlements", { data: null }, { error: { message: "down" } });
    const r = await grantAccess(EMPTY, valid());
    expect(r).toMatchObject({ ok: false, values: { email: "dana@example.com", courseId: COURSE, months: "24" } });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("revokeAccess", () => {
  const purchase = { data: { user_id: "user-1", course_id: COURSE, kind: "purchase", order_id: null } };
  const filters = () => db.calls[1].ops.filter(([op]) => op === "eq").map(([, args]) => args);
  const nullFilters = () => db.calls[1].ops.filter(([op]) => op === "is").map(([, args]) => args);

  it("ends every active purchase of that course for the student, and keeps the rows", async () => {
    db.queue("entitlements", purchase, { data: [{ id: GRANT }, { id: "duplicate" }] });
    expect(await revokeAccess(GRANT)).toEqual({ ok: true });
    expect(filters()).toEqual([["user_id", "user-1"], ["course_id", COURSE], ["kind", "purchase"]]);
    // Manual grants only: a paid purchase of the same course stays open.
    expect(nullFilters()).toEqual([["order_id", null]]);
    expect(db.writes("entitlements", "update")).toEqual([{ ends_at: expect.any(String) }]);
    expect(db.writes("entitlements", "delete")).toEqual([]);
  });

  it("ends only the row itself when it is not a course purchase", async () => {
    db.queue("entitlements", { data: { user_id: "user-1", course_id: null, kind: "subscription" } }, { data: [{ id: GRANT }] });
    expect(await revokeAccess(GRANT)).toEqual({ ok: true });
    expect(filters()).toEqual([["id", GRANT]]);
  });

  it("writes nothing when the grant is missing or cannot be read", async () => {
    db.queue("entitlements", { data: null }, { error: { message: "down" } });
    expect((await revokeAccess(GRANT)).ok).toBe(false);
    expect((await revokeAccess(GRANT)).ok).toBe(false);
    expect(db.writes("entitlements", "update")).toEqual([]);
  });

  it("refuses a paid purchase and changes nothing", async () => {
    db.queue("entitlements", { data: { user_id: "user-1", course_id: COURSE, kind: "purchase", order_id: "order-1" } });
    expect(await revokeAccess(GRANT)).toEqual({ ok: false, message: "זו רכישה. ביטול דרך רכישות." });
    expect(db.writes("entitlements", "update")).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("says so when the grant had already ended", async () => {
    db.queue("entitlements", purchase, { data: [] });
    expect((await revokeAccess(GRANT)).ok).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("loadGrants", () => {
  it("reads every page of open grants, then the ended ones", async () => {
    const page = Array.from({ length: 1000 }, (_, i) => ({ id: `open-${i}` }));
    db.queue("entitlements", { data: page }, { data: [{ id: "oldest-open" }] }, { data: [{ id: "ended" }] });
    const rows = await loadGrants(db.client as never, "2026-12-28T00:00:00.000Z");
    expect(rows).toHaveLength(1002);
    expect(rows.slice(-2).map((r) => r.id)).toEqual(["oldest-open", "ended"]);
    expect(db.calls.slice(0, 2).map((c) => c.ops.find(([op]) => op === "range")?.[1])).toEqual([[0, 999], [1000, 1999]]);
  });
});

describe("accessEnd", () => {
  it("adds calendar months and clamps to the last day of a shorter month", () => {
    expect(accessEnd(new Date("2026-12-21T10:00:00Z"), 24).toISOString()).toBe("2028-12-21T10:00:00.000Z");
    expect(accessEnd(new Date("2027-01-31T10:00:00Z"), 1).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(accessEnd(new Date("2027-12-31T10:00:00Z"), 2).toISOString()).toBe("2028-02-29T10:00:00.000Z");
  });
});
