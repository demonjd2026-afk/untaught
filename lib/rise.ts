/** Rise at any moment between quizzes. Quizzes sit after every second lesson. */
export function riseAt(rise: number[][], slot: number, lesson: number): number {
  const q = Math.min(rise.length - 1, lesson / 2);
  const i = Math.floor(q);
  const a = rise[i][slot];
  const b = rise[Math.min(rise.length - 1, i + 1)][slot];
  return a + (b - a) * (q - i);
}
