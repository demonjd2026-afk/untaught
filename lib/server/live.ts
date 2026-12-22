import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { fingerprint, makePlan, type Plan } from "@/engine/plan";
import { BANK, isRight, type Question } from "@/engine/questions";
import { rngFromSeed } from "@/engine/rng";
import { simulate, TYPICAL } from "@/engine/simulate";
import { MIN_STUDENTS } from "@/engine/verdict";
import { phaseOf, type RecordView, type StudentView, type TeacherView } from "@/lib/live";
import { SAMPLE_SKILLS } from "@/lib/skills";
import type { Db, Query } from "./db";

/** An error whose message is safe to show. */
export class Refusal extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const KEEP_DAYS = 60;
const MAX_STUDENTS = 60;
const LETTERS = "BCDFGHJKLMNPQRSTVWXZ23456789"; // no vowels or look-alikes
const secret = (bytes = 24) => randomBytes(bytes).toString("base64url");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const matches = (given: string, stored: string) => timingSafeEqual(Buffer.from(hash(given), "hex"), Buffer.from(stored, "hex"));

interface ClassRow {
  code: string;
  key_hash: string;
  plan: Plan;
  print: string;
  quiz_seed: string;
  step: number;
  approvals: Record<string, string>;
  created_at: Date;
}

/** Fixed-window limit kept in the database, because server instances share nothing else. */
export async function limit(db: Db, who: string, max: number, seconds: number): Promise<void> {
  const slot = Math.floor(Date.now() / 1000 / seconds);
  const [row] = await db.query(
    "insert into live_limits (who, slot) values ($1, $2) on conflict (who, slot) do update set n = live_limits.n + 1 returning n",
    [hash(who), slot],
  );
  if (Number(row.n) > max) throw new Refusal("Too many tries. Wait a few minutes and try again.", 429);
}

async function find(q: Query, code: string, lock = false): Promise<ClassRow> {
  const rows = /^[A-Z0-9]{6}$/.test(code) ? await q(`select * from live_classes where code = $1${lock ? " for update" : ""}`, [code]) : [];
  if (!rows.length) throw new Refusal("No class has that code.", 404);
  return rows[0] as unknown as ClassRow;
}

async function asTeacher(q: Query, code: string, key: string, lock = false): Promise<ClassRow> {
  const c = await find(q, code, lock);
  if (!key || !matches(key, c.key_hash)) throw new Refusal("This key does not open that class.", 403);
  return c;
}

const newPlan = (students: number, itemsPerSkill: number) => makePlan(SAMPLE_SKILLS, students, secret(), itemsPerSkill);

export async function createClass(db: Db, input: { students: unknown; itemsPerSkill: unknown }): Promise<{ code: string; key: string }> {
  const { students, itemsPerSkill } = input;
  if (!Number.isInteger(students) || (students as number) < MIN_STUDENTS || (students as number) > MAX_STUDENTS)
    throw new Refusal(`Class size must be from ${MIN_STUDENTS} to ${MAX_STUDENTS}.`);
  if (itemsPerSkill !== 1 && itemsPerSkill !== 2 && itemsPerSkill !== 3) throw new Refusal("Choose 1, 2 or 3 questions for each skill.");
  await db.query(`delete from live_classes where created_at < now() - interval '${KEEP_DAYS} days'`);
  await db.query("delete from live_limits where slot < $1", [Math.floor(Date.now() / 1000 / 3600) - 48]);

  const key = secret();
  const plan = newPlan(students as number, itemsPerSkill);
  const print = await fingerprint(plan);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
    const made = await db.tx(async (q) => {
      const rows = await q(
        "insert into live_classes (code, key_hash, plan, print, quiz_seed) values ($1,$2,$3,$4,$5) on conflict do nothing returning code",
        [code, hash(key), JSON.stringify(plan), print, secret()],
      );
      if (rows.length) await q("insert into live_draws (code, n, print) values ($1, 1, $2)", [code, print]);
      return rows.length > 0;
    });
    if (made) return { code, key };
  }
  throw new Refusal("Could not start a class. Try again.", 503);
}

export async function teacherView(db: Db, code: string, key: string): Promise<TeacherView> {
  const c = await asTeacher(db.query, code, key);
  const quizzes = c.plan.lessonsBefore.length;
  const { phase, quiz } = phaseOf(c.step, quizzes);
  const [{ n }] = await db.query("select count(*) as n from live_draws where code = $1", [code]);
  const students = await db.query("select id, name, simulated from live_students where code = $1 order by joined_at, length(name), name", [code]);
  const papers = await db.query(
    "select p.student, p.quiz, p.scores from live_papers p join live_students s on s.id = p.student where s.code = $1",
    [code],
  );
  const got = new Map(papers.map((p) => [`${p.student}:${p.quiz}`, p.scores as number[]]));
  const blank = c.plan.skills.map(() => null);
  return {
    code,
    plan: c.plan,
    print: c.print,
    draws: Number(n),
    step: c.step,
    phase,
    quiz,
    students: students.map((s) => ({ id: s.id as string, name: s.name as string, simulated: s.simulated as boolean, answered: got.has(`${s.id}:${quiz}`) })),
    results:
      phase === "done"
        ? {
            names: students.map((s) => s.name as string),
            scores: students.map((s) => c.plan.lessonsBefore.map((_, i) => got.get(`${s.id}:${i}`) ?? blank)),
            simulated: students.filter((s) => s.simulated).length,
          }
        : null,
    approved: c.approvals,
  };
}

export type Action =
  | { type: "next"; step: number }
  | { type: "redraw" }
  | { type: "fill"; teaching: boolean }
  | { type: "approve"; name: string; teacher: string }
  | { type: "withdraw"; name: string }
  | { type: "delete" };

export async function act(db: Db, code: string, key: string, a: Action): Promise<void> {
  await db.tx(async (q) => {
    const c = await asTeacher(q, code, key, true);
    const { phase } = phaseOf(c.step, c.plan.lessonsBefore.length);
    switch (a.type) {
      case "next": {
        if (phase === "done") throw new Refusal("The last quiz has already closed.", 409);
        // The caller says which step it saw, so a double tap cannot skip a quiz.
        if (a.step !== c.step) return;
        await setStep(q, code, c.step + 1);
        return;
      }
      case "redraw": {
        if (c.step !== 0) throw new Refusal("The order is locked once the first quiz has opened.", 409);
        const plan = newPlan(c.plan.students, c.plan.itemsPerSkill);
        const print = await fingerprint(plan);
        await q("update live_classes set plan = $2, print = $3 where code = $1", [code, JSON.stringify(plan), print]);
        await q("insert into live_draws (code, n, print) select $1, max(n) + 1, $2 from live_draws where code = $1", [code, print]);
        return;
      }
      case "fill": {
        if (phase === "done") throw new Refusal("The last quiz has already closed.", 409);
        const [{ n }] = await q("select count(*) as n from live_students where code = $1", [code]);
        const students = Math.max(MIN_STUDENTS, c.plan.students - Number(n));
        const world = { ...TYPICAL, students, teaching: a.teaching ? 25 : 0 };
        const study = simulate(world, c.plan, rngFromSeed(secret()));
        const people = study.scores.map((_, i) => ({ id: secret(12), name: `Simulated ${i + 1}` }));
        await q(
          `insert into live_students (id, code, name, token_hash, simulated)
           select x.id, $1, x.name, '', true from jsonb_to_recordset($2::jsonb) as x(id text, name text)`,
          [code, JSON.stringify(people)],
        );
        const papers = study.scores.flatMap((rounds, i) => rounds.flatMap((r, quiz) => (r[0] === null ? [] : [{ student: people[i].id, quiz, scores: r }])));
        await q(
          `insert into live_papers (student, quiz, scores)
           select x.student, x.quiz, x.scores from jsonb_to_recordset($1::jsonb) as x(student text, quiz int, scores jsonb)`,
          [JSON.stringify(papers)],
        );
        await setStep(q, code, 3 * c.plan.lessonsBefore.length - 1);
        return;
      }
      case "approve":
      case "withdraw": {
        if (phase !== "done") throw new Refusal("Reports can be approved after the last quiz.", 409);
        const known = await q("select 1 from live_students where code = $1 and name = $2", [code, a.name]);
        if (!known.length) throw new Refusal("That student is not in this class.", 404);
        const next = { ...c.approvals };
        delete next[a.name];
        if (a.type === "approve") next[a.name] = cleanName(a.teacher);
        await q("update live_classes set approvals = $2 where code = $1", [code, JSON.stringify(next)]);
        return;
      }
      case "delete":
        await q("delete from live_classes where code = $1", [code]);
    }
  });
}

async function setStep(q: Query, code: string, step: number) {
  await q("update live_classes set step = $2 where code = $1", [code, step]);
  await q("insert into live_steps (code, step) values ($1, $2) on conflict do nothing", [code, step]);
}

function cleanName(name: unknown): string {
  const n = typeof name === "string" ? name.normalize("NFC").replace(/[\p{C}\s]+/gu, " ").trim() : "";
  if (!n || n.length > 40) throw new Refusal("Enter a name of up to 40 characters.");
  return n;
}

export async function join(db: Db, code: string, rawName: unknown): Promise<{ token: string }> {
  const name = cleanName(rawName);
  if (/^simulated\b/i.test(name)) throw new Refusal("Choose a different name.");
  return db.tx(async (q) => {
    const c = await find(q, code, true);
    // A student who misses the first quiz has no starting point to compare with.
    if (c.step > 1) throw new Refusal("The first quiz has closed, so this class is no longer taking students.", 409);
    const [{ n }] = await q("select count(*) as n from live_students where code = $1", [code]);
    if (Number(n) >= MAX_STUDENTS) throw new Refusal("This class is full.", 409);
    const token = secret();
    const rows = await q("insert into live_students (id, code, name, token_hash) values ($1,$2,$3,$4) on conflict (code, name) do nothing returning id", [secret(12), code, name, hash(token)]);
    if (!rows.length) throw new Refusal("Someone in this class already uses that name.", 409);
    return { token };
  });
}

async function asStudent(q: Query, code: string, token: string) {
  const c = await find(q, code);
  const [s] = token ? await q("select id, name from live_students where code = $1 and token_hash = $2 and not simulated", [code, hash(token)]) : [];
  if (!s) throw new Refusal("Join the class first.", 403);
  return { c, id: s.id as string, name: s.name as string };
}

/** Same seed, same questions: nothing needs storing, and answers never leave the server. */
function questionsFor(c: ClassRow, student: string, quiz: number): { skill: number; q: Question }[] {
  const rng = rngFromSeed(`${c.quiz_seed}:${student}:${quiz}`);
  const list = c.plan.skills.flatMap((s, skill) => {
    const seen = new Set<string>();
    return Array.from({ length: c.plan.itemsPerSkill }, () => {
      let q = BANK[s.id](rng);
      for (let i = 0; i < 20 && seen.has(JSON.stringify(q)); i++) q = BANK[s.id](rng);
      seen.add(JSON.stringify(q));
      return { skill, q };
    });
  });
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export async function studentView(db: Db, code: string, token: string): Promise<StudentView> {
  const { c, id, name } = await asStudent(db.query, code, token);
  const { phase, quiz } = phaseOf(c.step, c.plan.lessonsBefore.length);
  const answered = (await db.query("select 1 from live_papers where student = $1 and quiz = $2", [id, quiz])).length > 0;
  return {
    name,
    phase,
    quiz,
    quizzes: c.plan.lessonsBefore.length,
    answered,
    items: phase === "open" && !answered ? questionsFor(c, id, quiz).map(({ q: { answer: _, ...shown } }) => shown) : null,
  };
}

export async function submit(db: Db, code: string, token: string, input: { quiz: unknown; answers: unknown }): Promise<void> {
  await db.tx(async (q) => {
    await find(q, code, true); // wait for any change of step to finish
    const { c, id } = await asStudent(q, code, token);
    const { phase, quiz } = phaseOf(c.step, c.plan.lessonsBefore.length);
    if (phase !== "open" || input.quiz !== quiz) throw new Refusal("This quiz has closed.", 409);
    const items = questionsFor(c, id, quiz);
    const { answers } = input;
    if (!Array.isArray(answers) || answers.length !== items.length || answers.some((a) => typeof a !== "string" || a.length > 20))
      throw new Refusal("The answers could not be read.");
    const scores = c.plan.skills.map(() => 0);
    items.forEach((it, i) => {
      if (isRight(it.q, answers[i])) scores[it.skill]++;
    });
    const rows = await q("insert into live_papers (student, quiz, scores, answers) values ($1,$2,$3,$4) on conflict do nothing returning quiz", [id, quiz, JSON.stringify(scores), JSON.stringify(answers)]);
    if (!rows.length) throw new Refusal("You have already answered this quiz.", 409);
  });
}

/** Public: lets a parent check when the order was fixed. Holds no names and no scores. */
export async function recordView(db: Db, code: string): Promise<RecordView> {
  const c = await find(db.query, code);
  const draws = await db.query("select n, print, at from live_draws where code = $1 order by n", [code]);
  const steps = await db.query("select step, at from live_steps where code = $1 order by step", [code]);
  const [n] = await db.query("select count(*) as all, count(*) filter (where simulated) as sim from live_students where code = $1", [code]);
  return {
    code,
    print: c.print,
    createdAt: new Date(c.created_at).toISOString(),
    draws: draws.map((d) => ({ n: d.n as number, print: d.print as string, at: new Date(d.at as string).toISOString() })),
    steps: steps.map((s) => ({ step: s.step as number, at: new Date(s.at as string).toISOString() })),
    skills: c.plan.order.map((k) => c.plan.skills[k].name),
    itemsPerSkill: c.plan.itemsPerSkill,
    lessonsBefore: [...c.plan.lessonsBefore],
    students: Number(n.all),
    simulated: Number(n.sim),
    phase: phaseOf(c.step, c.plan.lessonsBefore.length).phase,
  };
}
