import { expect, test } from "vitest";
import { SAMPLE_SKILLS } from "@/lib/skills";
import { skillName } from "@/lib/words";

test("every built-in skill has a Vietnamese name, and a centre's own skill is left alone", () => {
  for (const s of SAMPLE_SKILLS) {
    expect(skillName(s.name, "vi")).not.toBe(s.name);
    expect(skillName(s.name, "en")).toBe(s.name);
  }
  expect(skillName("Reading maps", "vi")).toBe("Reading maps");
});
