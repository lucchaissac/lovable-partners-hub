export const cycleDuration = 11.5;
export const assemblyComplete = 3.7;
export const departureStart = 7.6;
const clamp = value => Math.max(0, Math.min(1, value));
// Zero velocity and acceleration at each end, with no overshoot or rebound.
const smooth = value => { const t = clamp(value); return t * t * t * (t * (t * 6 - 15) + 10); };
const starts = [
  { delay: 0, duration: 2.6, x: -3.1, y: 7.6, z: 2.4, rx: -0.8, ry: 1.1, rz: -0.32 },
  { delay: 0.35, duration: 2.8, x: 3.2, y: 7.6, z: 3.0, rx: 0.55, ry: -1.1, rz: 0.25 },
  { delay: 0.7, duration: 3.0, x: -1.2, y: -7.6, z: 3.6, rx: -0.7, ry: 0.55, rz: -0.18 },
];

// One uninterrupted curved approach per piece. The reverse path closes the loop.
// All pieces keep their size and remain present, including at the cycle boundary.
export function assemblyPose(time, index, reducedMotion = false) {
  if (reducedMotion) return { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1, visible: true };
  const entry = starts[index];
  const arrive = smooth((time - entry.delay) / entry.duration);
  const depart = smooth((time - departureStart - index * 0.18) / 2.8);
  const t = 1 - arrive + depart, inverse = 1 - t;
  // Cubic Bézier, measured outwards from the assembled position.
  const curve = (near, far, end) => 3 * inverse * inverse * t * near + 3 * inverse * t * t * far + t * t * t * end;
  return {
    x: curve(entry.x * 0.15, entry.x * 0.8, entry.x),
    y: curve(Math.sign(entry.y) * 0.28, entry.y * 0.75, entry.y),
    z: curve(0.9, entry.z * 1.15, entry.z),
    rx: entry.rx * t, ry: entry.ry * t, rz: entry.rz * t,
    scale: 1, visible: true,
  };
}

export function presentationPose(time, reducedMotion = false) {
  if (reducedMotion) return { x: 0.08, y: -0.12, z: 0 };
  const phase = time / cycleDuration * Math.PI * 2;
  return {
    x: 0.14 + Math.cos(phase) * 0.05,
    y: -0.24 + Math.sin(phase) * 0.18,
    z: Math.sin(phase) * 0.012,
  };
}
