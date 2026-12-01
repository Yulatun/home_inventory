import { vi } from "vitest";

type Result = { data?: unknown; error: { message: string; code?: string } | null };

/**
 * A fake Supabase query. Like the real one it is lazy: nothing "runs" until
 * it's awaited (`then` is called), and `executed` records whether that
 * happened — so tests catch saves that are built but never sent.
 * Every builder method (`insert`, `eq`, `select`, ...) is recorded in `calls`.
 */
export function fakeQuery(result: Result | Promise<Result> = { data: null, error: null }) {
  const query = {
    calls: [] as { method: string; args: unknown[] }[],
    executed: false,
    then(resolve: (value: Result) => unknown, reject?: (reason: unknown) => unknown) {
      query.executed = true;
      return Promise.resolve(result).then(resolve, reject);
    },
  };
  return new Proxy(query, {
    get(target, prop, receiver) {
      if (prop in target) return Reflect.get(target, prop, receiver);
      return (...args: unknown[]) => {
        target.calls.push({ method: String(prop), args });
        return receiver;
      };
    },
  });
}

export type FakeQuery = ReturnType<typeof fakeQuery>;

/** The argument a recorded builder method was called with, e.g. the row passed to `insert`. */
export function callArg(query: FakeQuery, method: string) {
  return query.calls.find((call) => call.method === method)?.args[0];
}

/** A promise you resolve by hand, to control when a fake save "comes back". */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

/**
 * Stands in for the real Supabase client in every test (see setup.ts). In a
 * test, make `vi.mocked(supabase.from)` return a fakeQuery; for photos, make
 * `vi.mocked(supabase.storage.from)` return a fakeStorage.
 */
export const supabaseModuleMock = {
  supabase: { from: vi.fn(), rpc: vi.fn(), storage: { from: vi.fn() } },
};

/** A fake Storage bucket: every call succeeds unless given another result. */
export function fakeStorage({
  upload = { data: {}, error: null },
  remove = { data: [], error: null },
  createSignedUrls = { data: [], error: null },
}: Partial<Record<"upload" | "remove" | "createSignedUrls", Result>> = {}) {
  return {
    upload: vi.fn(async () => upload),
    remove: vi.fn(async () => remove),
    createSignedUrls: vi.fn(async () => createSignedUrls),
  };
}
