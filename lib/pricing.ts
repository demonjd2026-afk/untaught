/** Proposed price in Vietnamese dong, per student per month. */
export const PRICE = 12_000;
export const FREE_STUDENTS = 20;

export interface Bill {
  monthly: number;
  /** Share of one month's fees. */
  share: number;
  /** Families who must stay one extra month to cover one month's bill. */
  breakEven: number;
}

export function bill(students: number, fee: number): Bill {
  const monthly = students <= FREE_STUDENTS ? 0 : students * PRICE;
  return { monthly, share: monthly / (students * fee), breakEven: Math.ceil(monthly / fee) };
}
