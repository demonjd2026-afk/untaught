import "server-only";
import { db, hasStorage, type Db } from "./db";
import { limit, Refusal } from "./live";

const MAX_BODY = 20_000;

export async function body(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new Refusal("That request is too large.", 413);
  try {
    const v: unknown = JSON.parse(text);
    if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch {
    // handled below
  }
  throw new Refusal("The request could not be read.");
}

export const addressOf = (h: Pick<Headers, "get">) => (h.get("x-vercel-forwarded-for") ?? h.get("x-forwarded-for") ?? "local").split(",")[0].trim();

/** Runs one API call: storage check, rate limit, then safe error text. */
export async function handle(req: Request, rule: { name: string; max: number; seconds: number }, work: (d: Db) => Promise<unknown>): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    if (!hasStorage()) throw new Refusal("Live classes are not switched on for this site.", 503);
    const d = await db();
    await limit(d, `${rule.name}:${addressOf(req.headers)}`, rule.max, rule.seconds);
    return Response.json((await work(d)) ?? { ok: true }, { headers });
  } catch (e) {
    if (e instanceof Refusal) return Response.json({ error: e.message }, { status: e.status, headers });
    console.error("live api failed", e instanceof Error ? e.message : "unknown");
    return Response.json({ error: "Something went wrong on the server. Try again." }, { status: 500, headers });
  }
}

export const bearer = (req: Request) => /^Bearer ([\w-]{20,64})$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
export type Ctx = { params: Promise<{ code: string }> };
export const codeOf = async (ctx: Ctx) => (await ctx.params).code.toUpperCase();
