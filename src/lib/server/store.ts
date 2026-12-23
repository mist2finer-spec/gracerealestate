import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import postgres from "postgres";

/**
 * Tiny key → JSON document store for everything the admin can edit
 * (listings, site content, guide toggles) plus the inquiry inbox.
 *
 * Two drivers, picked automatically:
 *   - Postgres  when DATABASE_URL is a postgres:// URL (Vercel + Neon, Supabase, RDS…)
 *   - JSON file otherwise (local dev, Docker / a single server with a volume)
 *
 * The data is small (a few documents, one admin), so a document store keeps
 * the moving parts to a minimum — no migrations, no ORM, no build step.
 */
export interface KeyValueStore {
  readonly driver: "postgres" | "file";
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  /** Atomic read-modify-write. `fn` must be synchronous and side-effect free. */
  update<T>(key: string, fn: (current: T | null) => T): Promise<T>;
}

const KEY_PATTERN = /^[a-z][a-z0-9-]{0,63}$/;

function assertKey(key: string) {
  if (!KEY_PATTERN.test(key)) throw new Error(`Invalid store key: ${key}`);
}

// ------------------------------------------------------------------
// File driver
// ------------------------------------------------------------------
function createFileStore(dir: string): KeyValueStore {
  // Serialise writes per process so concurrent requests can't interleave.
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <R>(task: () => Promise<R>): Promise<R> => {
    const run = queue.then(task, task);
    queue = run.catch(() => undefined);
    return run;
  };

  const fileFor = (key: string) => path.join(dir, `${key}.json`);

  const read = async <T>(key: string): Promise<T | null> => {
    try {
      return JSON.parse(await fs.readFile(fileFor(key), "utf8")) as T;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  };

  const write = async <T>(key: string, value: T) => {
    await fs.mkdir(dir, { recursive: true });
    const target = fileFor(key);
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(value), "utf8");
    await fs.rename(tmp, target); // atomic on the same filesystem
  };

  return {
    driver: "file",
    async get(key) {
      assertKey(key);
      return read(key);
    },
    async set(key, value) {
      assertKey(key);
      await enqueue(() => write(key, value));
    },
    async update<T>(key: string, fn: (current: T | null) => T) {
      assertKey(key);
      return enqueue(async () => {
        const next = fn(await read<T>(key));
        await write(key, next);
        return next;
      });
    },
  };
}

// ------------------------------------------------------------------
// Postgres driver
// ------------------------------------------------------------------
function createPostgresStore(url: string): KeyValueStore {
  const sql = postgres(url, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    // Required for pooled connections (Neon / Supabase pgbouncer).
    prepare: false,
    onnotice: () => {},
  });

  let ready: Promise<void> | null = null;
  const ensureTable = () => {
    ready ??= sql`
      create table if not exists site_kv (
        key        text primary key,
        value      jsonb not null,
        updated_at timestamptz not null default now()
      )
    `.then(
      () => undefined,
      (err) => {
        ready = null; // retry on the next call
        throw err;
      }
    );
    return ready;
  };

  // postgres.js wants its own JSON type; our values are plain JSON already.
  const json = (value: unknown) => sql.json(value as never);

  return {
    driver: "postgres",
    async get<T>(key: string) {
      assertKey(key);
      await ensureTable();
      const rows = await sql<{ value: T }[]>`
        select value from site_kv where key = ${key}
      `;
      return rows.length ? rows[0].value : null;
    },
    async set(key, value) {
      assertKey(key);
      await ensureTable();
      await sql`
        insert into site_kv (key, value) values (${key}, ${json(value)})
        on conflict (key) do update
          set value = excluded.value, updated_at = now()
      `;
    },
    async update<T>(key: string, fn: (current: T | null) => T) {
      assertKey(key);
      await ensureTable();
      const result = await sql.begin(async (tx) => {
        // Row may not exist yet, so lock on the key itself.
        await tx`select pg_advisory_xact_lock(hashtext(${key}))`;
        const rows = await tx<{ value: T }[]>`
          select value from site_kv where key = ${key}
        `;
        const next = fn(rows.length ? rows[0].value : null);
        await tx`
          insert into site_kv (key, value) values (${key}, ${tx.json(next as never)})
          on conflict (key) do update
            set value = excluded.value, updated_at = now()
        `;
        return next;
      });
      return result as T;
    },
  };
}

// ------------------------------------------------------------------
// Singleton (survives dev hot reloads)
// ------------------------------------------------------------------
const globalForStore = globalThis as unknown as { __gcStore?: KeyValueStore };

export function getStore(): KeyValueStore {
  if (globalForStore.__gcStore) return globalForStore.__gcStore;

  const url = process.env.DATABASE_URL?.trim();
  const store =
    url && /^postgres(ql)?:\/\//i.test(url)
      ? createPostgresStore(url)
      : createFileStore(
          path.resolve(process.env.DATA_DIR?.trim() || path.join(process.cwd(), ".data"))
        );

  globalForStore.__gcStore = store;
  return store;
}
