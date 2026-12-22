/** Small seeded generator (sfc32). Used for reproducible draws and simulation, never for secrets. */
export type Rng = () => number;

export function rngFromSeed(seed: string): Rng {
  // Four FNV-1a hashes with different offsets give the 128-bit state.
  const h = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b];
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    for (let j = 0; j < 4; j++) h[j] = Math.imul(h[j] ^ (c + j * 97), 0x01000193) >>> 0;
  }
  let [a, b, c, d] = h;
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 20; i++) next();
  return next;
}

export function normal(rng: Rng): number {
  const u = 1 - rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}
