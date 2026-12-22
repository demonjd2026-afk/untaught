import { describe, expect, it } from "vitest";
import { assertNeeds, countOrders, drawOrder, orderSet, positionsOf, respects } from "../engine/order";
import { fingerprint, makePlan, quizTimes, readiness, type Skill } from "../engine/plan";
import { rngFromSeed } from "../engine/rng";
import { beforeAfter, simulate, TYPICAL } from "../engine/simulate";
import { chanceAbove, describeStudent } from "../engine/student";
import { judge, type Study } from "../engine/verdict";
import { summary } from "../lib/words";

const free = (k: number) => Array.from({ length: k }, () => [] as number[]);

describe("teaching orders", () => {
  it("counts orders", () => {
    expect(countOrders(free(8))).toBe(40320);
    expect(countOrders([[], [0], [1], [2]])).toBe(1);
    expect(countOrders([[], [0], [], [2]])).toBe(6);
  });
  it("rejects loops, unknown skills and oversized plans", () => {
    expect(() => assertNeeds([[1], [0]])).toThrow(/loop/);
    expect(() => assertNeeds([[], [7]])).toThrow(/does not exist/);
    expect(() => assertNeeds(free(11))).toThrow(/2 to 10/);
  });
  it("draws every valid order equally often and never a wrong one", () => {
    const needs = [[], [0], [], [2]];
    const rng = rngFromSeed("uniform");
    const seen = new Map<string, number>();
    for (let i = 0; i < 12000; i++) {
      const o = drawOrder(needs, rng);
      expect(respects(needs, o)).toBe(true);
      seen.set(o.join(), (seen.get(o.join()) ?? 0) + 1);
    }
    expect(seen.size).toBe(6);
    const chi = [...seen.values()].reduce((a, n) => a + (n - 2000) ** 2 / 2000, 0);
    expect(chi).toBeLessThan(20.5); // 0.1% point, 5 df
  });
  it("lists each order once", () => {
    const set = orderSet([[], [0], [], [], []], rngFromSeed("x"));
    const rows = new Set<string>();
    for (let i = 0; i < set.size; i++) rows.add(set.positions.slice(i * 5, i * 5 + 5).join());
    expect(set.size).toBe(60);
    expect(rows.size).toBe(60);
  });
  it("samples when there are too many to list", () => {
    const set = orderSet(free(10), rngFromSeed("x"), 500);
    expect(set).toMatchObject({ exact: false, size: 500, total: 3628800 });
  });
});

/** Slow, literal version of the test, written separately to check the fast one. */
function slow(study: Study, needs: number[][]) {
  const k = study.order.length;
  const all: number[][] = [];
  const walk = (o: number[]) => {
    if (o.length === k) return void (respects(needs, o) && all.push(o));
    for (let j = 0; j < k; j++) if (!o.includes(j)) walk([...o, j]);
  };
  walk([]);
  const real = positionsOf(study.order);
  const gapFor = (order: number[], effect: number) => {
    const pos = positionsOf(order);
    let sum = 0;
    let weight = 0;
    study.lessonsBefore.forEach((n, round) => {
      if (n === 0 || n === k) return;
      const y = pos.map((_, j) => {
        const d = study.scores.filter((s) => s[round][j] !== null).map((s) => s[round][j]! - s[0][j]!);
        return (100 * d.reduce((a, b) => a + b, 0)) / d.length / study.itemsPerSkill - (real[j] < n ? effect : 0);
      });
      const mean = (keep: (j: number) => boolean) => {
        const v = y.filter((_, j) => keep(j));
        return v.reduce((a, b) => a + b, 0) / v.length;
      };
      const w = (n * (k - n)) / k;
      sum += w * (mean((j) => pos[j] < n) - mean((j) => pos[j] >= n));
      weight += w;
    });
    return sum / weight;
  };
  const p = (effect: number, side: 1 | -1) => {
    const t = gapFor([...study.order], effect);
    return all.filter((o) => side * (gapFor(o, effect) - t) >= -1e-7).length / all.length;
  };
  return { gap: gapFor([...study.order], 0), p };
}

describe("the verdict", () => {
  const needs = [[], [0], [], [], [], []];
  const study = (teaching: number, seed: string) => {
    const rng = rngFromSeed(seed);
    const order = drawOrder(needs, rng);
    return simulate({ ...TYPICAL, teaching }, { order, lessonsBefore: [0, 2, 4, 6], itemsPerSkill: 3 }, rng);
  };

  it("matches a slow, separately written version", () => {
    for (const [teaching, seed] of [[25, "a"], [0, "b"], [10, "c"]] as const) {
      const s = study(teaching, seed);
      const fast = judge(s, orderSet(needs, rngFromSeed("o")));
      const check = slow(s, needs);
      expect(fast.gap).toBeCloseTo(check.gap, 8);
      expect(fast.p).toBeCloseTo(check.p(0, 1), 10);
      // Just inside the range is accepted, just outside is rejected.
      expect(check.p(fast.low + 0.01, 1)).toBeGreaterThan(0.025);
      expect(check.p(fast.low - 0.01, 1)).toBeLessThanOrEqual(0.025);
      expect(check.p(fast.high - 0.01, -1)).toBeGreaterThan(0.025);
      expect(check.p(fast.high + 0.01, -1)).toBeLessThanOrEqual(0.025);
    }
  }, 60000);

  it("ignores improvement that is the same on every skill", () => {
    const s = study(0, "flat");
    const flat = { ...s, scores: s.scores.map((r) => r.map((_, t) => r[0].map(() => Math.min(3, t)))) };
    const v = judge(flat, orderSet(needs, rngFromSeed("o")));
    expect(v.gap).toBeCloseTo(0);
    expect(v.kind).not.toBe("worked");
    expect(beforeAfter(flat).gain).toBe(100);
  });

  it("cannot claim success when prerequisites allow too few orders", () => {
    const chain = [[], [0], [1], [2], [3], [4]];
    const s = { ...study(60, "chain"), order: [0, 1, 2, 3, 4, 5] };
    const v = judge(s, orderSet(chain, rngFromSeed("o")));
    expect(v.p).toBe(1);
    expect(v.kind).toBe("not-proven");
    expect(v.low).toBe(-Infinity);
  });

  it("rejects bad input", () => {
    const s = study(0, "bad");
    const set = orderSet(needs, rngFromSeed("o"));
    const withScore = (v: number) => ({ ...s, scores: s.scores.map((r) => r.map((q) => q.map(() => v))) });
    expect(() => judge(withScore(4), set)).toThrow(/0 to 3/);
    expect(() => judge(withScore(1.5), set)).toThrow(/whole/);
    expect(() => judge(withScore(NaN), set)).toThrow(/whole/);
    expect(() => judge({ ...s, scores: s.scores.slice(0, 4) }, set)).toThrow(/At least 5/);
    expect(() => judge({ ...s, lessonsBefore: [1, 2, 4, 6] }, set)).toThrow(/before any lesson/);
  });
});

describe("one student", () => {
  it("computes the chance a skill is held", () => {
    expect(chanceAbove(0.6, 3, 3)).toBeCloseTo(1 - 0.6 ** 4, 10);
    expect(chanceAbove(0.6, 0, 3)).toBeCloseTo(0.4 ** 4, 10);
  });
  it("sorts skills into states, and says unsure when it is", () => {
    const s: Study = {
      order: [0, 1, 2, 3, 4],
      lessonsBefore: [0, 5],
      itemsPerSkill: 4,
      scores: [[[4, 0, 0, 0, 2], [4, 4, 0, 2, 4]]],
    };
    expect(describeStudent(s, 0).map((r) => r.state)).toEqual(["already-knew", "learned", "not-yet", "unsure", "can-now"]);
  });
});

describe("report wording", () => {
  it("does not call a missing student unable", () => {
    const s: Study = { order: [0, 1], lessonsBefore: [0, 2], itemsPerSkill: 3, scores: [[[0, 3], [null, null]]] };
    const text = summary(describeStudent(s, 0), "Linh", "en");
    expect(text).toMatch(/took no quiz after/);
    expect(text).not.toMatch(/0 of 2/);
  });
});

describe("plans", () => {
  const skills: Skill[] = "abcdefgh".split("").map((id) => ({ id, name: id, needs: [] }));
  it("spaces quizzes and always ends after the last lesson", () => {
    expect(quizTimes(8)).toEqual([0, 2, 4, 6, 8]);
    expect(quizTimes(5)).toEqual([0, 2, 4, 5]);
  });
  it("refuses a plan that could never prove anything", () => {
    const chain = skills.map((s, i) => ({ ...s, needs: i ? [skills[i - 1].id] : [] }));
    expect(readiness(chain, 20)).toMatchObject({ ok: false, orders: 1 });
    expect(readiness(skills, 20).ok).toBe(true);
  });
  it("gives the same order for the same seed and a new fingerprint for any change", async () => {
    const a = makePlan(skills, 20, "s1");
    expect(makePlan(skills, 20, "s1").order).toEqual(a.order);
    const f = await fingerprint(a);
    expect(f).toMatch(/^[0-9a-f]{64}$/);
    expect(await fingerprint({ ...a, order: [...a.order].reverse() })).not.toBe(f);
    expect(await fingerprint({ ...a, students: 21 })).not.toBe(f);
  });
});
