import { positionsOf } from "./order";
import { normal, type Rng } from "./rng";
import type { Study } from "./verdict";

/**
 * Made-up classes for the demo, the planner and the evaluation. Children
 * improve for reasons that have nothing to do with the centre: general growth,
 * and their school covering some of the same skills in the same weeks.
 */
export interface World {
  students: number;
  /** Points the lessons really add. 0 = the centre teaches nothing. */
  teaching: number;
  /** Points every skill gains by the last lesson with no help from the centre. */
  growth: number;
  /** Chance that school teaches a given skill during the plan, and what it adds. */
  schoolChance: number;
  schoolGain: number;
  /** Average starting level, 0-100. */
  start: number;
  absence: number;
  /** Share of the lessons' effect that leaks into skills not taught yet, once all others are taught. */
  spill?: number;
  /** Share of what was learned that is lost with each later lesson. */
  fade?: number;
  /** Half the lessons do twice as much and half do nothing. */
  patchy?: boolean;
}

export const TYPICAL: World = {
  students: 20,
  teaching: 20,
  growth: 12,
  schoolChance: 0.35,
  schoolGain: 20,
  start: 38,
  absence: 0.05,
};

export function simulate(
  world: World,
  plan: { order: readonly number[]; lessonsBefore: readonly number[]; itemsPerSkill: number },
  rng: Rng,
): Study {
  const k = plan.order.length;
  const pos = positionsOf(plan.order);
  const skills = pos.map(() => ({
    ease: 10 * normal(rng),
    lift: world.teaching === 0 ? 0 : world.patchy ? (rng() < 0.5 ? 2 * world.teaching : 0) : world.teaching + 4 * normal(rng),
    schoolWeek: rng() < world.schoolChance ? 1 + Math.floor(rng() * k) : Infinity,
  }));
  const scores = Array.from({ length: world.students }, () => {
    const ability = 14 * normal(rng);
    return plan.lessonsBefore.map((lessons, round) => {
      const absent = round > 0 && rng() < world.absence;
      return skills.map((s, j) => {
        const level =
          world.start +
          ability +
          s.ease +
          (world.growth * lessons) / k +
          (lessons >= s.schoolWeek ? world.schoolGain : 0) +
          (pos[j] < lessons
            ? s.lift * (1 - (world.fade ?? 0)) ** (lessons - pos[j] - 1)
            : ((world.spill ?? 0) * world.teaching * lessons) / (k - 1));
        const chance = Math.min(0.97, Math.max(0.03, level / 100));
        let right = 0;
        for (let q = 0; q < plan.itemsPerSkill; q++) if (rng() < chance) right++;
        return absent ? null : right;
      });
    });
  });
  return { ...plan, scores };
}

/** The usual report: last quiz minus first quiz, tested as if nothing else could explain it. */
export function beforeAfter(study: Study): { gain: number; claimsSuccess: boolean } {
  const max = study.itemsPerSkill * study.order.length;
  const diffs: number[] = [];
  for (const s of study.scores) {
    const first = s[0];
    const last = s[s.length - 1];
    if (first.includes(null) || last.includes(null)) continue;
    const sum = (r: readonly (number | null)[]) => r.reduce<number>((a, b) => a + (b ?? 0), 0);
    diffs.push((100 * (sum(last) - sum(first))) / max);
  }
  const n = diffs.length;
  if (n < 2) return { gain: 0, claimsSuccess: false };
  const mean = diffs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(diffs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  // 2.1 is about the 2.5% t cut-off for 20 students.
  return { gain: mean, claimsSuccess: mean > 0 && mean / (sd / Math.sqrt(n)) > 2.1 };
}
