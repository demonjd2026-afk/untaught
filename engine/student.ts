import { positionsOf } from "./order";
import type { Study } from "./verdict";

/**
 * What one child can do. This is a description, never a claim about cause:
 * one child gives far too little data for that.
 */
export type SkillState = "already-knew" | "learned" | "can-now" | "not-yet" | "unsure";

/** A skill counts as held when the child would get more than this share right. */
export const HOLD = 0.6;
/** How sure we must be before saying yes or no. */
export const SURE = 0.8;

/** P(rate > x) for a uniform prior after `right` of `asked`: a binomial tail sum. */
export function chanceAbove(x: number, right: number, asked: number): number {
  const n = asked + 1;
  let term = Math.pow(1 - x, n);
  let sum = 0;
  for (let i = 0; i <= right; i++) {
    sum += term;
    term *= ((n - i) / (i + 1)) * (x / (1 - x));
  }
  return Math.min(1, sum);
}

export interface SkillReport {
  skill: number;
  state: SkillState;
  before: { right: number; asked: number };
  after: { right: number; asked: number };
}

export function describeStudent(study: Study, student: number): SkillReport[] {
  const pos = positionsOf(study.order);
  return study.order
    .map((_, k) => k)
    .map((skill) => {
      const before = { right: 0, asked: 0 };
      const after = { right: 0, asked: 0 };
      study.scores[student].forEach((round, i) => {
        const v = round[skill];
        if (v == null) return;
        const side = pos[skill] < study.lessonsBefore[i] ? after : before;
        side.right += v;
        side.asked += study.itemsPerSkill;
      });
      return { skill, before, after, state: classify(before, after) };
    });
}

function classify(before: { right: number; asked: number }, after: { right: number; asked: number }): SkillState {
  if (!before.asked || !after.asked) return "unsure";
  const pre = chanceAbove(HOLD, before.right, before.asked);
  const post = chanceAbove(HOLD, after.right, after.asked);
  if (post <= 1 - SURE) return "not-yet";
  if (post < SURE) return "unsure";
  if (pre >= SURE) return "already-knew";
  if (pre <= 1 - SURE) return "learned";
  return "can-now"; // holds it today, but the earlier answers do not show since when
}
