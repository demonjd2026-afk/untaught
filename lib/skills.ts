import type { Skill } from "@/engine/plan";

/** Sample Grade 7 maths plan. Two skills wait for an earlier one. */
export const SAMPLE_SKILLS: Skill[] = [
  { id: "negatives", name: "Adding negative numbers", needs: [] },
  { id: "fractions", name: "Adding fractions", needs: [] },
  { id: "percent", name: "Fractions to percent", needs: ["fractions"] },
  { id: "area", name: "Area of a triangle", needs: [] },
  { id: "powers", name: "Powers", needs: [] },
  { id: "order", name: "Order of operations", needs: [] },
  { id: "equations", name: "One-step equations", needs: ["order"] },
  { id: "average", name: "Finding an average", needs: [] },
];
