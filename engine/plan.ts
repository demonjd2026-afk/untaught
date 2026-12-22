import { countOrders, drawOrder, orderSet, type Needs } from "./order";
import { rngFromSeed } from "./rng";
import { simulate, TYPICAL } from "./simulate";
import { judge, MIN_ORDERS } from "./verdict";

export interface Skill {
  id: string;
  name: string;
  needs: readonly string[];
}

export interface Plan {
  version: 1;
  skills: readonly Skill[];
  lessonsBefore: readonly number[];
  itemsPerSkill: number;
  students: number;
  seed: string;
  order: readonly number[];
}

export function needsOf(skills: readonly Skill[]): Needs {
  const at = new Map(skills.map((s, i) => [s.id, i]));
  return skills.map((s) =>
    s.needs.map((id) => {
      const i = at.get(id);
      if (i === undefined) throw new Error(`"${s.name}" needs a skill that is not in the plan.`);
      return i;
    }),
  );
}

/** A quiz before lesson 1, then after every second lesson, and one at the end. */
export function quizTimes(skillCount: number): number[] {
  const times: number[] = [];
  for (let n = 0; n < skillCount; n += 2) times.push(n);
  times.push(skillCount);
  return times;
}

export interface Readiness {
  ok: boolean;
  orders: number;
  /** Share of simulated classes where a real 20-point gain would be proven. */
  detects: number;
  reason: string | null;
}

/** Asked before any teaching starts: could this plan prove anything at all? */
export function readiness(skills: readonly Skill[], students: number, itemsPerSkill = 3, runs = 200): Readiness {
  const needs = needsOf(skills);
  const orders = countOrders(needs);
  if (orders < MIN_ORDERS) {
    return {
      ok: false,
      orders,
      detects: 0,
      reason: `Only ${orders} teaching order${orders === 1 ? " is" : "s are"} possible, and at least ${MIN_ORDERS} are needed. Remove a prerequisite or add a skill.`,
    };
  }
  const rng = rngFromSeed(`readiness:${students}:${itemsPerSkill}:${JSON.stringify(needs)}`);
  const lessonsBefore = quizTimes(skills.length);
  const full = orderSet(needs, rng, 2000);
  const set = full.size > 2000 ? sample(full, rng, 2000) : full;
  let hits = 0;
  for (let i = 0; i < runs; i++) {
    const order = drawOrder(needs, rng);
    const study = simulate({ ...TYPICAL, students, teaching: 20 }, { order, lessonsBefore, itemsPerSkill }, rng);
    if (judge(study, set).kind === "worked") hits++;
  }
  const detects = hits / runs;
  return {
    ok: detects >= 0.5,
    orders,
    detects,
    reason: detects >= 0.5 ? null : "This class would miss a real 20-point gain more often than it would find it. Add students or skills.",
  };
}

function sample(set: ReturnType<typeof orderSet>, rng: () => number, size: number): ReturnType<typeof orderSet> {
  const k = set.skills;
  const positions = new Uint8Array(size * k);
  for (let i = 0; i < size; i++) {
    const r = Math.floor(rng() * set.size) * k;
    positions.set(set.positions.subarray(r, r + k), i * k);
  }
  return { skills: k, size, positions, exact: false, total: set.total };
}

export function makePlan(skills: readonly Skill[], students: number, seed: string, itemsPerSkill = 3): Plan {
  const needs = needsOf(skills);
  return {
    version: 1,
    skills,
    lessonsBefore: quizTimes(skills.length),
    itemsPerSkill,
    students,
    seed,
    order: drawOrder(needs, rngFromSeed(seed)),
  };
}

/** Fingerprint taken before teaching starts, so the plan cannot be changed to suit the result. */
export async function fingerprint(plan: Plan): Promise<string> {
  const text = JSON.stringify([
    plan.version,
    plan.skills.map((s) => [s.id, s.name, [...s.needs].sort()]),
    plan.lessonsBefore,
    plan.itemsPerSkill,
    plan.students,
    plan.seed,
    plan.order,
  ]);
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
