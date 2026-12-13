/**
 * A stand-in for the Supabase server client in action tests. Every query chain records its calls and
 * resolves (on await, .single() or .maybeSingle()) to the next result queued for its table.
 * Storage methods resolve to the result set per method name.
 */
type Result = { data?: unknown; error?: unknown; count?: number | null };
type Call = { table: string; ops: [string, unknown[]][] };

export function fakeSupabase() {
  const results: Record<string, Result[]> = {};
  const storage: Record<string, Result> = {};
  const calls: Call[] = [];
  const storageCalls: [string, unknown[]][] = [];

  const next = (table: string) => Promise.resolve({ data: null, error: null, ...results[table]?.shift() });

  function from(table: string) {
    const call: Call = { table, ops: [] };
    calls.push(call);
    const builder: object = new Proxy(
      {},
      {
        get(_, prop: string) {
          if (prop === "then") {
            const p = next(table);
            return p.then.bind(p);
          }
          return (...args: unknown[]) => {
            call.ops.push([prop, args]);
            return prop === "single" || prop === "maybeSingle" ? next(table) : builder;
          };
        },
      },
    );
    return builder;
  }

  const bucket = new Proxy(
    {},
    {
      get:
        (_, method: string) =>
        async (...args: unknown[]) => {
          storageCalls.push([method, args]);
          return { data: null, error: null, ...storage[method] };
        },
    },
  );

  return {
    client: { from, storage: { from: () => bucket } },
    /** Queue the results for a table's queries, in call order. */
    queue(table: string, ...r: Result[]) {
      (results[table] ??= []).push(...r);
    },
    storage,
    calls,
    storageCalls,
    /** The calls of one kind (update, insert, upsert, delete) on a table, with their first argument. */
    writes(table: string, op: string) {
      return calls.filter((c) => c.table === table).flatMap((c) => c.ops.filter(([o]) => o === op).map(([, a]) => a[0]));
    },
  };
}
