import { positionsOf, type OrderSet } from "./order";

/**
 * The decision. No model is involved anywhere in this file.
 *
 * Question: in the weeks when some skills had been taught and others had not,
 * did scores rise more on the taught ones than chance ordering can explain?
 *
 * If teaching did nothing, the scores would have been the same whatever order
 * had been drawn. So we hold the scores fixed, recompute the taught-minus-
 * untaught gap under every order that could have been drawn, and see how
 * unusual the real one is (a randomisation test). The 95% range comes from
 * inverting the same test, assuming teaching adds a constant number of points.
 */

/** scores[student][round][skill] = correct answers, or null when the student was absent. */
export type Scores = readonly (readonly (readonly (number | null)[])[])[];

export interface Study {
  /** Lessons already given when each quiz is taken. The first must be 0 (the baseline). */
  lessonsBefore: readonly number[];
  itemsPerSkill: number;
  /** Skill indexes in the order they were taught. */
  order: readonly number[];
  scores: Scores;
}

export type VerdictKind = "worked" | "no-real-gain" | "not-proven";

export interface Verdict {
  kind: VerdictKind;
  /** Extra points (0-100 scale) on taught skills over untaught skills. */
  gap: number;
  low: number;
  high: number;
  /** One-sided: share of possible orders with a gap at least this large. */
  p: number;
  orders: number;
  exact: boolean;
  students: number;
}

/** Below this many points an extra gain is treated as too small to pay for. */
export const USEFUL_GAIN = 10;
/** One-sided level, which matches a two-sided 95% range. */
export const ALPHA = 0.025;
/** Below 1/ALPHA orders even a perfect result cannot reach the level. */
export const MIN_ORDERS = Math.ceil(1 / ALPHA);
export const MIN_STUDENTS = 5;

/** Mean change since baseline in points, [round][skill]; baseline round is dropped. */
export function classChange(study: Study): number[][] {
  const { scores, itemsPerSkill, lessonsBefore, order } = study;
  return lessonsBefore.slice(1).map((_, i) =>
    order.map((_, k) => {
      let sum = 0;
      let n = 0;
      for (const s of scores) {
        const before = s[0]?.[k];
        const now = s[i + 1]?.[k];
        if (before == null || now == null) continue;
        sum += now - before;
        n++;
      }
      return n ? (100 * sum) / (n * itemsPerSkill) : 0;
    }),
  );
}

/**
 * The gap is a sum over skills of a value that depends only on the slot the
 * skill was taught in, so one table makes each order cost k additions.
 */
function slotTable(change: number[][], lessonsBefore: readonly number[], k: number): Float64Array {
  const table = new Float64Array(k * k);
  let total = 0;
  const w = lessonsBefore.map((n) => (n > 0 && n < k ? (n * (k - n)) / k : 0));
  w.forEach((x) => (total += x));
  if (!total) throw new Error("No quiz falls between the first and last lesson.");
  change.forEach((row, i) => {
    const taught = lessonsBefore[i + 1];
    const weight = w[i + 1] / total;
    if (!weight) return;
    for (let j = 0; j < k; j++) {
      for (let slot = 0; slot < k; slot++) {
        table[j * k + slot] += slot < taught ? (weight * row[j]) / taught : (-weight * row[j]) / (k - taught);
      }
    }
  });
  return table;
}

export function judge(study: Study, orders: OrderSet): Verdict {
  assertStudy(study);
  const k = study.order.length;
  if (orders.skills !== k) throw new Error("Order set does not match the plan.");
  const pos = positionsOf(study.order);

  const real = slotTable(classChange(study), study.lessonsBefore, k);
  // The same statistic applied to a pure 1-point effect of the real order.
  const unit = slotTable(
    study.lessonsBefore.slice(1).map((n) => pos.map((slot) => (slot < n ? 1 : 0))),
    study.lessonsBefore,
    k,
  );
  let gap = 0;
  for (let j = 0; j < k; j++) gap += real[j * k + pos[j]];

  // For each order, the effect size at which it stops looking less extreme than the real one.
  const cut = new Float64Array(orders.size + (orders.exact ? 0 : 1));
  let n = 0;
  let always = orders.exact ? 0 : 1; // a sampled set must also count the real order
  let asLarge = 0;
  const P = orders.positions;
  for (let i = 0, at = 0; i < orders.size; i++) {
    let t = 0;
    let u = 0;
    for (let j = 0; j < k; j++, at++) {
      const c = j * k + P[at];
      t += real[c];
      u += unit[c];
    }
    if (u > 1 - 1e-9) {
      always++;
      continue;
    }
    const r = (gap - t) / (1 - u);
    if (r <= 1e-9) asLarge++;
    cut[n++] = r;
  }
  const size = n + always;
  const p = (asLarge + always) / size;
  const sorted = cut.subarray(0, n).sort();
  // Smallest effect not rejected from below, largest not rejected from above.
  const reject = Math.floor(ALPHA * size + 1e-9) - always;
  const low = reject >= 0 && reject < n ? sorted[reject] : -Infinity;
  const high = reject >= 0 && reject < n ? sorted[n - 1 - reject] : Infinity;

  const kind: VerdictKind = p <= ALPHA ? "worked" : high < USEFUL_GAIN ? "no-real-gain" : "not-proven";
  return { kind, gap, low, high, p, orders: orders.total, exact: orders.exact, students: study.scores.length };
}

export function assertStudy(study: Study): void {
  const k = study.order.length;
  const { lessonsBefore, itemsPerSkill, scores } = study;
  if (lessonsBefore[0] !== 0) throw new Error("The first quiz must happen before any lesson.");
  if (lessonsBefore.some((n, i) => !Number.isInteger(n) || n > k || (i > 0 && n <= lessonsBefore[i - 1]))) {
    throw new Error("Quizzes must be in order and within the plan.");
  }
  if (!Number.isInteger(itemsPerSkill) || itemsPerSkill < 1) throw new Error("Each skill needs at least one question.");
  if (scores.length < MIN_STUDENTS) throw new Error(`At least ${MIN_STUDENTS} students are needed.`);
  for (const s of scores) {
    if (s.length !== lessonsBefore.length) throw new Error("A student is missing a quiz row.");
    for (const round of s) {
      if (round.length !== k) throw new Error("A quiz row is missing a skill.");
      for (const v of round) {
        if (v !== null && (!Number.isInteger(v) || v < 0 || v > itemsPerSkill)) {
          throw new Error(`Scores must be whole numbers from 0 to ${itemsPerSkill}.`);
        }
      }
    }
  }
}

export interface QuizGap {
  lessons: number;
  taught: number;
  untaught: number;
}

/** Average rise since the baseline on taught and untaught skills, for each quiz that has both. */
export function gapByQuiz(study: Study): QuizGap[] {
  const k = study.order.length;
  const pos = positionsOf(study.order);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  return classChange(study).flatMap((row, i) => {
    const lessons = study.lessonsBefore[i + 1];
    if (lessons >= k) return [];
    return [
      {
        lessons,
        taught: mean(row.filter((_, j) => pos[j] < lessons)),
        untaught: mean(row.filter((_, j) => pos[j] >= lessons)),
      },
    ];
  });
}

/** Class average on a whole quiz, 0-100: the number an ordinary report shows. */
export function classAverage(study: Study, round: number): number {
  let right = 0;
  let asked = 0;
  for (const s of study.scores)
    for (const v of s[round])
      if (v !== null) {
        right += v;
        asked += study.itemsPerSkill;
      }
  return asked ? (100 * right) / asked : 0;
}

/** Rise since the baseline for every skill, [quiz][lesson slot], starting with a row of zeros. */
export function riseBySlot(study: Study): number[][] {
  const zero = study.order.map(() => 0);
  return [zero, ...classChange(study).map((row) => study.order.map((skill) => row[skill]))];
}
