import "server-only";
import { Pool } from "pg";

export type Row = Record<string, unknown>;
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;
export interface Db {
  query: Query;
  tx<T>(work: (q: Query) => Promise<T>): Promise<T>;
}

export const SCHEMA = `
create table if not exists live_classes (
  code text primary key,
  key_hash text not null,
  plan jsonb not null,
  print text not null,
  quiz_seed text not null,
  step int not null default 0,
  approvals jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table if not exists live_draws (
  code text not null references live_classes(code) on delete cascade,
  n int not null,
  print text not null,
  at timestamptz not null default now(),
  primary key (code, n)
);
create table if not exists live_steps (
  code text not null references live_classes(code) on delete cascade,
  step int not null,
  at timestamptz not null default now(),
  primary key (code, step)
);
create table if not exists live_students (
  id text primary key,
  code text not null references live_classes(code) on delete cascade,
  name text not null,
  token_hash text not null,
  simulated boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (code, name)
);
create table if not exists live_papers (
  student text not null references live_students(id) on delete cascade,
  quiz int not null,
  scores jsonb not null,
  answers jsonb,
  at timestamptz not null default now(),
  primary key (student, quiz)
);
create table if not exists live_limits (
  who text not null,
  slot bigint not null,
  n int not null default 1,
  primary key (who, slot)
);`;

const url = () => process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
export const hasStorage = () => !!url();

let ready: Promise<Db> | null = null;
export function db(): Promise<Db> {
  ready ??= connect().catch((e) => {
    ready = null; // let the next request try again
    throw e;
  });
  return ready;
}

async function connect(): Promise<Db> {
  const pool = new Pool({ connectionString: url(), max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 });
  pool.on("error", () => {}); // a dropped idle connection is replaced on next use
  await pool.query(SCHEMA);
  return {
    query: async (text, params) => (await pool.query(text, params)).rows,
    tx: async (work) => {
      const c = await pool.connect();
      try {
        await c.query("begin");
        const out = await work(async (text, params) => (await c.query(text, params)).rows);
        await c.query("commit");
        return out;
      } catch (e) {
        await c.query("rollback").catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
  };
}
