import type { Rng } from "./rng";

/**
 * Teaching orders that respect prerequisites.
 *
 * `needs[k]` lists the skills that must be taught before skill k. A valid
 * teaching order is a linear extension of that graph. We count, draw and
 * enumerate them exactly, because the test later compares the order that was
 * drawn with every other order that could have been drawn.
 */
export type Needs = readonly (readonly number[])[];

export const MAX_SKILLS = 10;
/** 8 skills with no prerequisites. Above this the test samples orders instead. */
export const ENUMERATE_LIMIT = 40320;

function masks(needs: Needs): number[] {
  return needs.map((list) => list.reduce((m, j) => m | (1 << j), 0));
}

/** ways[S] = number of valid ways to teach the remaining skills once S is taught. */
function completions(needs: Needs): Float64Array {
  const k = needs.length;
  const need = masks(needs);
  const full = (1 << k) - 1;
  const ways = new Float64Array(1 << k);
  ways[full] = 1;
  for (let s = full - 1; s >= 0; s--) {
    let sum = 0;
    for (let j = 0; j < k; j++) {
      if (!(s & (1 << j)) && (need[j] & s) === need[j]) sum += ways[s | (1 << j)];
    }
    ways[s] = sum;
  }
  return ways;
}

export function countOrders(needs: Needs): number {
  assertNeeds(needs);
  return completions(needs)[0];
}

export function assertNeeds(needs: Needs): void {
  const k = needs.length;
  if (k < 2 || k > MAX_SKILLS) throw new Error(`A plan needs 2 to ${MAX_SKILLS} skills.`);
  needs.forEach((list, i) =>
    list.forEach((j) => {
      if (!Number.isInteger(j) || j < 0 || j >= k || j === i) {
        throw new Error("A prerequisite points at a skill that does not exist.");
      }
    }),
  );
  if (completions(needs)[0] === 0) throw new Error("Prerequisites form a loop.");
}

/** Draws one order, each valid order being equally likely. Returns skill indexes in teaching order. */
export function drawOrder(needs: Needs, rng: Rng): number[] {
  assertNeeds(needs);
  return drawWith(needs, completions(needs), rng);
}

function drawWith(needs: Needs, ways: Float64Array, rng: Rng): number[] {
  const k = needs.length;
  const need = masks(needs);
  const order: number[] = [];
  let s = 0;
  while (order.length < k) {
    let r = rng() * ways[s];
    let pick = -1;
    for (let j = 0; j < k; j++) {
      if (s & (1 << j) || (need[j] & s) !== need[j]) continue;
      pick = j;
      r -= ways[s | (1 << j)];
      if (r < 0) break;
    }
    order.push(pick);
    s |= 1 << pick;
  }
  return order;
}

/**
 * Every order the test compares against, stored flat: positions[i*k + j] is the
 * lesson slot (0-based) of skill j in order i.
 */
export interface OrderSet {
  skills: number;
  size: number;
  positions: Uint8Array;
  /** true = every valid order; false = a random sample of them. */
  exact: boolean;
  total: number;
}

export function orderSet(needs: Needs, rng: Rng, sampleSize = 20000): OrderSet {
  assertNeeds(needs);
  const k = needs.length;
  const ways = completions(needs);
  const total = ways[0];

  if (total <= ENUMERATE_LIMIT) {
    const need = masks(needs);
    const positions = new Uint8Array(total * k);
    const pos = new Uint8Array(k);
    let row = 0;
    const walk = (s: number, depth: number) => {
      if (depth === k) {
        positions.set(pos, row * k);
        row++;
        return;
      }
      for (let j = 0; j < k; j++) {
        if (s & (1 << j) || (need[j] & s) !== need[j]) continue;
        pos[j] = depth;
        walk(s | (1 << j), depth + 1);
      }
    };
    walk(0, 0);
    return { skills: k, size: total, positions, exact: true, total };
  }

  const positions = new Uint8Array(sampleSize * k);
  for (let i = 0; i < sampleSize; i++) {
    drawWith(needs, ways, rng).forEach((skill, slot) => (positions[i * k + skill] = slot));
  }
  return { skills: k, size: sampleSize, positions, exact: false, total };
}

export function positionsOf(order: readonly number[]): number[] {
  const pos = new Array<number>(order.length).fill(-1);
  order.forEach((skill, slot) => (pos[skill] = slot));
  if (pos.includes(-1)) throw new Error("Order must contain every skill once.");
  return pos;
}

export function respects(needs: Needs, order: readonly number[]): boolean {
  const pos = positionsOf(order);
  return needs.every((list, i) => list.every((j) => pos[j] < pos[i]));
}
