import { expect, it } from "vitest";
import { bill } from "../lib/pricing";

it("works out the bill and the break-even point", () => {
  expect(bill(150, 800_000)).toEqual({ monthly: 1_800_000, share: 0.015, breakEven: 3 });
  expect(bill(20, 800_000)).toEqual({ monthly: 0, share: 0, breakEven: 0 });
  expect(bill(30, 800_000).breakEven).toBe(1);
});
