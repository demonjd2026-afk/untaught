import { describe, expect, it } from "vitest";
import { makePlan } from "../engine/plan";
import { parse, template } from "../lib/csv";

const plan = makePlan([{ id: "a", name: "=cmd()", needs: [] }, { id: "b", name: 'Say "hi", twice', needs: [] }], 5, "s");
const head = "student,quiz,A,B\n";

describe("score files", () => {
  it("reads its own template back", () => {
    const got = parse(template(plan), plan);
    expect(got.names).toEqual(["Example student"]);
    expect(got.scores[0]).toEqual([[0, 0], [0, 0]]);
  });
  it("stops skill names from running as spreadsheet formulas", () => {
    expect(template(plan)).toContain("'=cmd()");
  });
  it("treats blanks and missing rows as absent", () => {
    expect(parse(head + "Linh,1,2,\n", plan).scores[0]).toEqual([[2, null], [null, null]]);
  });
  it("names the line that is wrong", () => {
    expect(() => parse(head + "Linh,1,2,3\nMinh,1,2\n", plan)).toThrow(/Line 3 has 3 columns/);
    expect(() => parse(head + "Linh,1,2,9\n", plan)).toThrow(/Line 2.*0 to 3/);
    expect(() => parse(head + "Linh,7,2,1\n", plan)).toThrow(/quiz must be/);
    expect(() => parse(head + "Linh,1,2,1\nLinh,1,2,1\n", plan)).toThrow(/repeats quiz 1/);
    expect(() => parse(head, plan)).toThrow(/no student rows/);
  });
});
