import { describe, expect, it } from "vitest";
import { BANK, isRight, readAnswer } from "../engine/questions";
import { rngFromSeed } from "../engine/rng";
import { SAMPLE_SKILLS } from "../lib/skills";

describe("the question bank", () => {
  it("covers every sample skill with whole, finite answers", () => {
    for (const s of SAMPLE_SKILLS) {
      const rng = rngFromSeed(s.id);
      for (let i = 0; i < 400; i++) {
        const q = BANK[s.id](rng);
        expect(q.answer.every(Number.isInteger)).toBe(true);
        expect(q.answer[1]).toBeGreaterThan(0);
        expect(isRight(q, `${q.answer[0]}/${q.answer[1]}`)).toBe(true);
        expect(isRight(q, `${q.answer[0] + 1}/${q.answer[1]}`)).toBe(false);
      }
    }
  });
  it("agrees with an independent reading of the arithmetic", () => {
    for (const id of ["negatives", "powers", "order", "fractions"]) {
      const rng = rngFromSeed(`check-${id}`);
      for (let i = 0; i < 300; i++) {
        const q = BANK[id](rng);
        const sup = "\u2070\u00b9\u00b2\u00b3\u2074\u2075";
        const js = q.en.replace(/\u2212/g, "-").replace(/×/g, "*").replace(/÷/g, "/").replace(/[\u2070\u00b9\u00b2\u00b3\u2074\u2075]/g, (c) => `**${sup.indexOf(c)}`);
        expect(Function(`return ${js}`)()).toBeCloseTo(q.answer[0] / q.answer[1], 10);
      }
    }
    const rng = rngFromSeed("average");
    for (let i = 0; i < 300; i++) {
      const q = BANK.average(rng);
      const n = q.en.match(/\d+/g)!.map(Number);
      expect(n.reduce((a, b) => a + b) / 3).toBe(q.answer[0]);
    }
  });
  it("reads the ways students write numbers", () => {
    expect(readAnswer(" 0,5 ")).toEqual([5, 10]);
    expect(readAnswer("\u22123")).toEqual([-3, 1]);
    expect(readAnswer("40%")).toEqual([40, 1]);
    expect(readAnswer("6/8")).toEqual([6, 8]);
    for (const bad of ["", "x", "1/0", "1e9", "--2", "1.2.3", "9".repeat(30)]) expect(readAnswer(bad)).toBeNull();
  });
  it("accepts equal fractions and decimals", () => {
    const q = { en: "", vi: "", answer: [3, 4] as const };
    expect(["3/4", "6/8", "0.75", "0,75"].every((a) => isRight(q, a))).toBe(true);
    expect(isRight(q, "0.7")).toBe(false);
  });
});
