export const cycleDuration = 10.6;
const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
const starts = [
  { delay: 0.12, duration: 1.32, x: -3.1, y: 4.2, z: 1.8, rx: -Math.PI / 2, ry: Math.PI, rz: -Math.PI / 2 },
  { delay: 0.86, duration: 1.4, x: 3.2, y: 4.6, z: 2.8, rx: Math.PI, ry: -Math.PI / 2, rz: Math.PI / 2 },
  { delay: 1.64, duration: 1.45, x: -1.2, y: 5.3, z: 3.5, rx: -Math.PI, ry: Math.PI / 2, rz: -Math.PI / 2 },
];

// Deterministic choreography: fall in front, quarter-turn, dock, rebound, hold.
export function assemblyPose(time, index, reducedMotion = false) {
  if (reducedMotion) return { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1, visible: true };
  const entry = starts[index], elapsed = time - entry.delay;
  if (elapsed < 0) return { x: entry.x, y: entry.y, z: entry.z, rx: entry.rx, ry: entry.ry, rz: entry.rz, scale: 1, visible: false };
  if (elapsed < entry.duration) {
    const u = elapsed / entry.duration, turn = smooth(u), fall = clamp(u / 0.78), dock = smooth((u - 0.78) / 0.22);
    return {
      x: entry.x * (1 - smooth(u / 0.82)),
      y: entry.y * (1 - fall * fall),
      z: (entry.z * (1 - fall) + 1.0 * fall + 0.8 * Math.sin(Math.PI * fall)) * (1 - dock),
      rx: entry.rx * (1 - turn), ry: entry.ry * (1 - turn), rz: entry.rz * (1 - turn),
      scale: 1, visible: true,
    };
  }
  const sinceImpact = elapsed - entry.duration;
  const rebound = sinceImpact < 0.85 ? Math.sin(sinceImpact * 18) * Math.exp(-sinceImpact * 6.5) : 0;
  const exit = smooth((time - 8.0 - index * 0.1) / 1.6);
  return {
    x: (index - 1) * 1.15 * exit,
    y: Math.abs(rebound) * 0.16 + 4.8 * exit * exit,
    z: rebound * 0.09 - exit * 2.5,
    rx: rebound * 0.035 + exit * Math.PI * (index === 1 ? -1 : 1),
    ry: exit * Math.PI / 2, rz: rebound * (index === 0 ? -0.04 : 0.04) + (index - 1) * exit * Math.PI / 2,
    scale: 1 - 0.32 * exit, visible: time < 9.9,
  };
}

export function presentationPose(time, reducedMotion = false) {
  if (reducedMotion) return { x: 0.08, y: -0.12, z: 0 };
  const settle = smooth((time - 2.7) / 1.35), hold = clamp((time - 4.05) / 3.95);
  return {
    x: 0.3 * (1 - settle) + 0.08 * settle,
    y: -0.48 * (1 - settle) + (-0.12 + Math.sin(hold * Math.PI * 2) * 0.13) * settle,
    z: -0.035 * (1 - settle),
  };
}
