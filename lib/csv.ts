import type { Plan } from "@/engine/plan";
import type { Scores } from "@/engine/verdict";

const MAX_BYTES = 200_000;
const MAX_STUDENTS = 200;

export function template(plan: Plan): string {
  const head = ["student", "quiz", ...plan.skills.map((s) => quote(s.name))].join(",");
  const rows = plan.lessonsBefore.map((_, q) => ["Example student", q + 1, ...plan.skills.map(() => 0)].join(","));
  return [head, ...rows].join("\n") + "\n";
}

function quote(s: string): string {
  // A leading = + - @ would run as a formula when a spreadsheet opens the file.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function splitLine(line: string): string[] {
  const out: string[] = [];
  let cell = "";
  let inside = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inside) {
      if (c === '"' && line[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') inside = false;
      else cell += c;
    } else if (c === '"') inside = true;
    else if (c === ",") out.push(cell), (cell = "");
    else cell += c;
  }
  out.push(cell);
  return out.map((s) => s.trim());
}

/** One row per student per quiz. A blank cell or a missing row means absent. */
export function parse(text: string, plan: Plan): { names: string[]; scores: Scores } {
  if (text.length > MAX_BYTES) throw new Error("The file is too large. The limit is 200 KB.");
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const k = plan.skills.length;
  const rows = new Map<string, (number | null)[][]>();
  lines.slice(1).forEach((line, i) => {
    const cells = splitLine(line);
    const at = `Line ${i + 2}`;
    if (cells.length !== k + 2) throw new Error(`${at} has ${cells.length} columns. It should have ${k + 2}.`);
    const name = cells[0].slice(0, 60);
    if (!name) throw new Error(`${at} has no student name.`);
    const quiz = Number(cells[1]);
    if (!Number.isInteger(quiz) || quiz < 1 || quiz > plan.lessonsBefore.length)
      throw new Error(`${at}: quiz must be a number from 1 to ${plan.lessonsBefore.length}.`);
    const values = cells.slice(2).map((c) => {
      if (c === "") return null;
      const v = Number(c);
      if (!Number.isInteger(v) || v < 0 || v > plan.itemsPerSkill)
        throw new Error(`${at}: scores must be whole numbers from 0 to ${plan.itemsPerSkill}.`);
      return v;
    });
    if (!rows.has(name)) {
      if (rows.size >= MAX_STUDENTS) throw new Error(`The limit is ${MAX_STUDENTS} students.`);
      rows.set(name, plan.lessonsBefore.map(() => new Array<number | null>(k).fill(null)));
    }
    const mine = rows.get(name)!;
    if (mine[quiz - 1].some((v) => v !== null)) throw new Error(`${at} repeats quiz ${quiz} for ${name}.`);
    mine[quiz - 1] = values;
  });
  if (!rows.size) throw new Error("The file has no student rows.");
  return { names: [...rows.keys()], scores: [...rows.values()] };
}
