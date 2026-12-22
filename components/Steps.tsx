const S = [0, 1, 2, 3, 4, 5, 6, 7];
const bar = (i: number, h: number, on: boolean, y = 88) => <rect key={i} x={10 + i * 24} y={y - h} width="15" height={h} rx="3" className={on ? "taught" : "untaught"} />;

/** Small drawings of the four steps, using the same slabs as the main scene. */
export function StepArt({ step }: { step: number }) {
  return (
    <svg viewBox="0 0 208 96" className="art" aria-hidden="true">
      {step === 0 && [5, 1, 7, 0, 3, 6, 2, 4].map((n, i) => (
        <g key={i}><rect x={10 + i * 24} y="36" width="15" height="52" rx="3" className="slab" /><text x={17.5 + i * 24} y="67" textAnchor="middle">{n + 1}</text></g>
      ))}
      {step === 1 && S.map((i) => <g key={i}><rect x={10 + i * 24} y="36" width="15" height="52" rx="3" className="slab" /><path d={`M${13.5 + i * 24} 62l3.4 4 5-8`} className="tick-mark" /></g>)}
      {step === 2 && S.map((i) => bar(i, i < 4 ? 68 - i * 3 : 22 + (i % 2) * 4, i < 4))}
      {step === 3 && (
        <g><rect x="44" y="6" width="120" height="82" rx="6" className="slab" /><path d="M58 26h60M58 40h92M58 52h78" className="lines" /><path d="M112 74c6-12 10-12 9-3s5 3 9-2 6 4 12 0 6-2 10-2" className="sign-mark" /></g>
      )}
    </svg>
  );
}
