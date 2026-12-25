import { createClient, type Client, type InValue, type Transaction } from "@libsql/client";

const g = globalThis as unknown as { asalaDb?: Client; asalaLock?: Promise<unknown> };

export function db(): Client {
  if (!g.asalaDb) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error("TURSO_DATABASE_URL غير مضبوط");
    g.asalaDb = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });
  }
  return g.asalaDb;
}

// الكتابات تمر في طابور واحد حتى لا تتعارض المعاملات (خصوصًا مع ملف SQLite المحلي)
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const next = (g.asalaLock ?? Promise.resolve()).then(fn, fn);
  g.asalaLock = next.catch(() => {});
  return next;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
const plain = (rows: unknown[], columns: string[]): Row[] =>
  rows.map((r) => Object.fromEntries(columns.map((c, i) => [c, (r as Record<number, unknown>)[i]])));

export async function all<T = Row>(sql: string, args: InValue[] = []): Promise<T[]> {
  const r = await db().execute({ sql, args });
  return plain(r.rows, r.columns) as T[];
}
export async function one<T = Row>(sql: string, args: InValue[] = []): Promise<T | undefined> {
  return (await all<T>(sql, args))[0];
}
export function run(sql: string, args: InValue[] = []) {
  return locked(() => db().execute({ sql, args }));
}

export interface Tx {
  all<T = Row>(sql: string, args?: InValue[]): Promise<T[]>;
  one<T = Row>(sql: string, args?: InValue[]): Promise<T | undefined>;
  run(sql: string, args?: InValue[]): Promise<{ rowsAffected: number; id: number }>;
}
const wrap = (t: Transaction): Tx => ({
  async all<T>(sql: string, args: InValue[] = []) {
    const r = await t.execute({ sql, args });
    return plain(r.rows, r.columns) as T[];
  },
  async one<T>(sql: string, args: InValue[] = []) {
    return (await this.all<T>(sql, args))[0];
  },
  async run(sql: string, args: InValue[] = []) {
    const r = await t.execute({ sql, args });
    return { rowsAffected: r.rowsAffected, id: Number(r.lastInsertRowid ?? 0) };
  },
});

export function tx<T>(fn: (t: Tx) => Promise<T>): Promise<T> {
  return locked(async () => {
    const t = await db().transaction("write");
    try {
      const out = await fn(wrap(t));
      await t.commit();
      return out;
    } finally {
      t.close();
    }
  });
}

export const now = () => new Date().toISOString();
