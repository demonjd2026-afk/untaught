import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { needsOf } from "../engine/plan";
import { orderSet } from "../engine/order";
import { rngFromSeed } from "../engine/rng";
import { judge } from "../engine/verdict";
import { SCHEMA, type Db, type Row } from "../lib/server/db";
import { act, createClass, join, limit, recordView, studentView, submit, teacherView } from "../lib/server/live";

let d: Db;
beforeAll(async () => {
  const pg = new PGlite();
  await pg.exec(SCHEMA);
  d = {
    query: async (t, p) => (await pg.query<Row>(t, p)).rows,
    tx: (work) => pg.transaction((t) => work(async (s, p) => (await t.query<Row>(s, p)).rows)) as never,
  };
}, 60000);

const start = () => createClass(d, { students: 20, itemsPerSkill: 1 });
const next = async (code: string, key: string) => act(d, code, key, { type: "next", step: (await teacherView(d, code, key)).step });

describe("live classes", () => {
  it("runs from joining to a verdict", async () => {
    const { code, key } = await start();
    const { token } = await join(d, code, "Linh");
    expect((await studentView(d, code, token)).items).toBeNull();
    await next(code, key);
    const v = await studentView(d, code, token);
    expect(v.items).toHaveLength(8);
    expect(JSON.stringify(v)).not.toContain("answer\"");
    await submit(d, code, token, { quiz: 0, answers: v.items!.map(() => "1") });
    expect(await teacherView(d, code, key)).toMatchObject({ results: null, students: [{ name: "Linh", answered: true }] });
    await act(d, code, key, { type: "fill", teaching: true });
    const t = await teacherView(d, code, key);
    expect(t).toMatchObject({ phase: "done", results: { simulated: 19 } });
    const verdict = judge({ ...t.plan, scores: t.results!.scores }, orderSet(needsOf(t.plan.skills), rngFromSeed("o")));
    expect(verdict.students).toBe(20);
  });

  it("keeps results back until the last quiz closes", async () => {
    const { code, key } = await start();
    for (let i = 0; i < 13; i++) {
      expect((await teacherView(d, code, key)).results).toBeNull();
      await next(code, key);
    }
    expect((await teacherView(d, code, key)).phase).toBe("open");
    await next(code, key);
    expect((await teacherView(d, code, key)).results).not.toBeNull();
    await expect(next(code, key)).rejects.toThrow(/already closed/);
  });

  it("ignores a double tap", async () => {
    const { code, key } = await start();
    await act(d, code, key, { type: "next", step: 0 });
    await act(d, code, key, { type: "next", step: 0 });
    expect((await teacherView(d, code, key)).step).toBe(1);
  });

  it("records every redraw and locks the order when the first quiz opens", async () => {
    const { code, key } = await start();
    const before = (await recordView(d, code)).print;
    await act(d, code, key, { type: "redraw" });
    const r = await recordView(d, code);
    expect(r.draws).toHaveLength(2);
    expect(r.draws[0].print).toBe(before);
    expect(r.print).not.toBe(before);
    await next(code, key);
    await expect(act(d, code, key, { type: "redraw" })).rejects.toThrow(/locked/);
  });

  it("puts no names or scores in the public record", async () => {
    const { code } = await start();
    await join(d, code, "Secret Name");
    expect(JSON.stringify(await recordView(d, code))).not.toMatch(/Secret|score|seed/i);
  });

  it("keeps teachers, students and classes apart", async () => {
    const a = await start();
    const b = await start();
    const { token } = await join(d, a.code, "Minh");
    await expect(teacherView(d, a.code, b.key)).rejects.toMatchObject({ status: 403 });
    await expect(teacherView(d, a.code, token)).rejects.toMatchObject({ status: 403 });
    await expect(teacherView(d, a.code, "")).rejects.toMatchObject({ status: 403 });
    await expect(studentView(d, b.code, token)).rejects.toMatchObject({ status: 403 });
    await expect(act(d, a.code, b.key, { type: "delete" })).rejects.toMatchObject({ status: 403 });
    await expect(teacherView(d, "' OR 1", a.key)).rejects.toMatchObject({ status: 404 });
  });

  it("takes one paper per quiz, only while it is open", async () => {
    const { code, key } = await start();
    const { token } = await join(d, code, "An");
    const answers = Array(8).fill("0");
    await expect(submit(d, code, token, { quiz: 0, answers })).rejects.toThrow(/closed/);
    await next(code, key);
    await expect(submit(d, code, token, { quiz: 0, answers: ["1"] })).rejects.toThrow(/could not be read/);
    await expect(submit(d, code, token, { quiz: 0, answers: Array(8).fill({}) })).rejects.toThrow(/could not be read/);
    await submit(d, code, token, { quiz: 0, answers });
    await expect(submit(d, code, token, { quiz: 0, answers })).rejects.toThrow(/already answered/);
    await next(code, key);
    await expect(join(d, code, "Late")).rejects.toThrow(/no longer/);
  });

  it("gives each student different numbers", async () => {
    const { code, key } = await start();
    const x = await join(d, code, "A");
    const y = await join(d, code, "B");
    await next(code, key);
    const [p, q] = [await studentView(d, code, x.token), await studentView(d, code, y.token)];
    expect(p.items).not.toEqual(q.items);
    expect((await studentView(d, code, x.token)).items).toEqual(p.items);
  });

  it("checks names, sizes and duplicates", async () => {
    const { code } = await start();
    await join(d, code, "  Hoa \n Mai ");
    await expect(join(d, code, "Hoa Mai")).rejects.toThrow(/already uses/);
    await expect(join(d, code, "Simulated 1")).rejects.toThrow(/different name/);
    await expect(join(d, code, "x".repeat(41))).rejects.toThrow(/40/);
    await expect(createClass(d, { students: 4, itemsPerSkill: 1 })).rejects.toThrow(/5 to 60/);
    await expect(createClass(d, { students: 20, itemsPerSkill: 9 })).rejects.toThrow(/1, 2 or 3/);
  });

  it("deletes everything about a class", async () => {
    const { code, key } = await start();
    await act(d, code, key, { type: "fill", teaching: false });
    await act(d, code, key, { type: "delete" });
    await expect(recordView(d, code)).rejects.toMatchObject({ status: 404 });
    expect(await d.query("select 1 from live_students where code = $1", [code])).toHaveLength(0);
  });

  it("limits repeated requests", async () => {
    for (let i = 0; i < 3; i++) await limit(d, "x", 3, 3600);
    await expect(limit(d, "x", 3, 3600)).rejects.toMatchObject({ status: 429 });
  });
});
