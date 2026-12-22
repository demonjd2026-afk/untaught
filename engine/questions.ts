import type { Rng } from "./rng";

/**
 * Question bank. Each question is built from a seed, so every student gets
 * different numbers of the same kind, and code marks the answer exactly.
 */
export interface Question {
  en: string;
  vi: string;
  /** Exact answer as a fraction. */
  answer: readonly [number, number];
  triangle?: { base: number; height: number };
}

const M = "\u2212";
const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = <T,>(rng: Rng, list: readonly T[]) => list[Math.floor(rng() * list.length)];
const sign = (n: number) => (n < 0 ? `${M}${-n}` : `${n}`);
const same = (text: string, answer: number): Question => ({ en: text, vi: text, answer: [answer, 1] });
const SUP = ["\u2070", "\u00b9", "\u00b2", "\u00b3", "\u2074", "\u2075"];

export const BANK: Record<string, (rng: Rng) => Question> = {
  negatives: (rng) => {
    const a = -int(rng, 3, 12);
    const b = pick(rng, [int(rng, 2, 14), -int(rng, 2, 9)]);
    return same(`${sign(a)} + ${b < 0 ? `(${sign(b)})` : b}`, a + b);
  },
  fractions: (rng) => {
    const [b, d] = pick(rng, [[2, 3], [2, 5], [3, 4], [3, 5], [4, 5], [2, 7]] as const);
    const a = int(rng, 1, b - 1);
    const c = int(rng, 1, d - 1);
    const text = `${a}/${b} + ${c}/${d}`;
    return { en: text, vi: text, answer: [a * d + c * b, b * d] };
  },
  percent: (rng) => {
    const d = pick(rng, [4, 5, 10, 20, 25] as const);
    const n = int(rng, 1, d - 1);
    return { en: `Write ${n}/${d} as a percent`, vi: `Viết ${n}/${d} dưới dạng phần trăm`, answer: [(100 * n) / d, 1] };
  },
  area: (rng) => {
    const base = 2 * int(rng, 2, 7);
    const height = int(rng, 3, 9);
    return { en: "Area of this triangle, in cm²", vi: "Diện tích tam giác này, tính bằng cm²", answer: [(base * height) / 2, 1], triangle: { base, height } };
  },
  powers: (rng) => {
    const [b, e] = pick(rng, [[2, 3], [2, 4], [2, 5], [3, 2], [3, 3], [4, 2], [4, 3], [5, 2], [5, 3], [6, 2]] as const);
    return same(`${b}${SUP[e]}`, b ** e);
  },
  order: (rng) => {
    const a = int(rng, 2, 9);
    const b = int(rng, 2, 6);
    const c = int(rng, 2, 6);
    return pick(rng, [
      () => same(`${a} + ${b} × ${c}`, a + b * c),
      () => same(`${a + b * c} ${M} ${b} × ${c}`, a),
      () => same(`${a} + ${b * c} ÷ ${c}`, a + b),
    ])();
  },
  equations: (rng) => {
    const x = int(rng, 2, 12);
    const k = int(rng, 2, 9);
    const line = pick(rng, [`x + ${k} = ${x + k}`, `x ${M} ${k} = ${x - k < 0 ? sign(x - k) : x - k}`, `${k}x = ${k * x}`]);
    return { en: `Find x: ${line}`, vi: `Tìm x: ${line}`, answer: [x, 1] };
  },
  average: (rng) => {
    const mean = int(rng, 5, 14);
    const a = int(rng, 1, 4);
    const b = int(rng, 1, 4);
    const list = `${mean - a}, ${mean + a + b}, ${mean - b}`;
    return { en: `Average of ${list}`, vi: `Trung bình cộng của ${list}`, answer: [mean, 1] };
  },
};

/** Reads 12, -3, 0.5, 0,5, 3/4 or 40%. Returns null for anything else. */
export function readAnswer(text: string): [number, number] | null {
  const t = text.trim().replace(/\u2212/g, "-").replace(/%$/, "").replace(",", ".").replace(/\s+/g, "");
  if (t.length > 12) return null;
  const frac = /^(-?\d{1,5})\/(\d{1,5})$/.exec(t);
  if (frac) return Number(frac[2]) === 0 ? null : [Number(frac[1]), Number(frac[2])];
  const dec = /^(-?)(\d{1,6})(?:\.(\d{1,4}))?$/.exec(t);
  if (!dec) return null;
  const scale = 10 ** (dec[3]?.length ?? 0);
  const n = Number(dec[2]) * scale + Number(dec[3] ?? 0);
  return [dec[1] ? -n : n, scale];
}

export function isRight(q: Question, text: string): boolean {
  const a = readAnswer(text);
  return a !== null && a[0] * q.answer[1] === q.answer[0] * a[1];
}
