import type { Plan } from "@/engine/plan";
import type { Scores } from "@/engine/verdict";

/** What the server sends to each kind of visitor. */
export type Phase = "ready" | "open" | "teach" | "done";

export interface TeacherView {
  code: string;
  plan: Plan;
  print: string;
  draws: number;
  step: number;
  phase: Phase;
  quiz: number;
  students: { id: string; name: string; simulated: boolean; answered: boolean }[];
  /** Sent only when the last quiz has closed, so nobody can stop early on a good result. */
  results: { names: string[]; scores: Scores; simulated: number } | null;
  approved: Record<string, string>;
}

export interface QuizItem {
  en: string;
  vi: string;
  triangle?: { base: number; height: number };
}
export interface StudentView {
  name: string;
  phase: Phase;
  quiz: number;
  quizzes: number;
  answered: boolean;
  items: QuizItem[] | null;
}

export interface RecordView {
  code: string;
  print: string;
  createdAt: string;
  draws: { n: number; print: string; at: string }[];
  steps: { step: number; at: string }[];
  skills: string[];
  itemsPerSkill: number;
  lessonsBefore: number[];
  simulated: number;
  students: number;
  phase: Phase;
}

/** Each quiz goes ready, open, then (except the last) teach. */
export function phaseOf(step: number, quizzes: number): { phase: Phase; quiz: number } {
  if (step >= 3 * quizzes - 1) return { phase: "done", quiz: quizzes - 1 };
  return { phase: (["ready", "open", "teach"] as const)[step % 3], quiz: Math.floor(step / 3) };
}
