import { prepareTypography, badgeGeometry } from '../../../src/badges.js';
import { createAssemblyMaterials } from './materials.js';
import { assemblyPose, presentationPose, cycleDuration, assemblyComplete, departureStart } from './motion.js';

// A separate local exploration; the original curved medal remains untouched.
const threeUrl = new URL('/ambassadors/scene/vendor/three.module.js', location.origin).href;
const THREE = await import(/* @vite-ignore */ threeUrl);
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setClearColor(0x000000, 1);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-5, 5, 3.5, -3.5, 0.1, 60);
camera.position.z = 16;
const orbit = new THREE.Group(), assembly = new THREE.Group();
scene.add(orbit); orbit.add(assembly);
const materials = await createAssemblyMaterials(THREE, renderer, scene);
const [lettering] = await Promise.all([
  fetch(new URL('./lettering.json', import.meta.url)).then(response => response.json()), prepareTypography(),
]);
const model = badgeGeometry('expert-symbol', 'Select', { year: '2026' });
const { u, h, stroke, width, role, roleWidth } = model;
const marketing = badgeGeometry('expert-symbol', 'Select', { roleLines: ['Marketing'] }).role;
const capital = badgeGeometry('expert-symbol', 'Select', { roleLines: ['M'] }).role.bounds;
const marketingScale = (width - 2 * u) / (marketing.bounds.x2 - marketing.bounds.x1);
const marketingHeight = (capital.y2 - capital.y1) * marketingScale + 2 * u;
const height = h - stroke + marketingHeight;
const unitScale = 5.3 / width;

function smoothNormals(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, sums = new Map(), keys = [];
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map(value => value.toFixed(5)).join(',');
    keys.push(key);
    const sum = sums.get(key) || new THREE.Vector3();
    sum.add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i))); sums.set(key, sum);
  }
  for (const sum of sums.values()) sum.normalize();
  for (let i = 0; i < p.count; i++) { const normal = sums.get(keys[i]); n.setXYZ(i, normal.x, normal.y, normal.z); }
  return geometry;
}
function roundedRectangle(w, h, radius) {
  const x = -w / 2, y = -h / 2, r = Math.min(radius, w / 2, h / 2), shape = new THREE.Shape();
  shape.moveTo(x + r, y); shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r); shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h); shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r); shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y); shape.closePath(); return shape;
}
function roundedSolid(w, h, radius, depth, bevel, material) {
  const geometry = new THREE.ExtrudeGeometry(roundedRectangle(w - 2 * bevel, h - 2 * bevel, radius - bevel), {
    depth: depth - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 8, curveSegments: 32,
  });
  geometry.translate(0, 0, -(depth - 2 * bevel) / 2);
  return new THREE.Mesh(smoothNormals(geometry), material);
}
function createModule(x, y, w, h, name) {
  const group = new THREE.Group(); group.name = name;
  const target = new THREE.Vector3((x + w / 2 - width / 2) * unitScale, (height / 2 - y - h / 2) * unitScale, 0);
  const physicalWidth = (w - stroke) * unitScale, physicalHeight = (h - stroke) * unitScale;
  const radius = (u * 1.125 - stroke / 2) * unitScale;
  const body = roundedSolid(physicalWidth, physicalHeight, radius, 0.44, 0.055, materials.frame);
  group.add(body);
  const inset = 0.037;
  const face = roundedSolid(physicalWidth - inset * 2, physicalHeight - inset * 2, radius - inset, 0.024, 0.008, materials.face);
  face.position.z = 0.221;
  group.add(face);
  // A finished black reverse also makes the tumbling pieces read as solid objects.
  const back = face.clone(); back.position.z = -0.221; group.add(back);
  assembly.add(group);
  return { group, target, width: w * unitScale, height: h * unitScale };
}
const modules = [
  createModule(0, 0, h, h, 'Heart'),
  createModule(h - stroke, 0, roleWidth, h, 'Expert 2026'),
  createModule(0, h - stroke, width, marketingHeight, 'Marketing'),
];

function shapesFromCommands(commands) {
  const path = new THREE.ShapePath();
  for (const command of commands) {
    if (command.type === 'M') path.moveTo(command.x, command.y);
    if (command.type === 'L') path.lineTo(command.x, command.y);
    if (command.type === 'C') path.bezierCurveTo(command.x1, command.y1, command.x2, command.y2, command.x, command.y);
    if (command.type === 'Q') path.quadraticCurveTo(command.x1, command.y1, command.x, command.y);
    if (command.type === 'Z') path.currentPath.closePath();
  }
  // Camera Plain's font outlines run counterclockwise in its SVG coordinates.
  return path.toShapes(true);
}
function addArtwork(module, shapes, scale, left, top, bounds) {
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: 0.008 / scale, bevelEnabled: true, bevelThickness: 0.0025 / scale, bevelSize: 0.0025 / scale, bevelSegments: 3, curveSegments: 24,
  });
  geometry.translate(-bounds.x1, -bounds.y1, 0);
  geometry.scale(scale, -scale, scale);
  // A reflected SVG coordinate system needs its triangle winding reversed.
  for (const attribute of Object.values(geometry.attributes)) {
    for (let i = 0; i < attribute.count; i += 3) {
      for (let j = 0; j < attribute.itemSize; j++) {
        const a = (i + 1) * attribute.itemSize + j, b = (i + 2) * attribute.itemSize + j;
        [attribute.array[a], attribute.array[b]] = [attribute.array[b], attribute.array[a]];
      }
    }
  }
  geometry.computeVertexNormals(); smoothNormals(geometry);
  const mesh = new THREE.Mesh(geometry, materials.lettering);
  mesh.position.set(left, top, 0.234); module.group.add(mesh);
}
const heart = new THREE.Shape();
heart.moveTo(24.6746, 0); heart.bezierCurveTo(38.3019, 0, 49.3493, 11.0419, 49.3493, 24.6628);
heart.lineTo(49.3493, 34.0361); heart.lineTo(57.5613, 34.0361);
heart.bezierCurveTo(71.1884, 34.0361, 82.2357, 45.0781, 82.2357, 58.6989);
heart.bezierCurveTo(82.2357, 72.32, 71.1884, 83.3616, 57.5613, 83.3616);
heart.lineTo(0, 83.3616); heart.lineTo(0, 24.6628); heart.bezierCurveTo(0, 11.0419, 11.0472, 0, 24.6746, 0); heart.closePath();
const heartScale = 3 * u / 83.3616 * unitScale;
addArtwork(modules[0], [heart], heartScale, -82.2357 * heartScale / 2, 83.3616 * heartScale / 2, { x1: 0, y1: 0 });
const expertShapes = shapesFromCommands(lettering.expert);
addArtwork(modules[1], expertShapes, role.scale * unitScale, -modules[1].width / 2 + u * unitScale, modules[1].height / 2 - u * unitScale, role.bounds);
const marketingShapes = shapesFromCommands(lettering.marketing);
addArtwork(modules[2], marketingShapes, marketingScale * unitScale, -modules[2].width / 2 + u * unitScale, modules[2].height / 2 - u * unitScale, { x1: marketing.bounds.x1, y1: capital.y1 });

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const requestedTime = new URLSearchParams(location.search).get('t');
const reviewTime = requestedTime !== null && Number.isFinite(Number(requestedTime)) ? Math.max(0, Math.min(cycleDuration, Number(requestedTime))) : null;
let paused = reducedMotion.matches || reviewTime !== null;
let time = reviewTime ?? 0, previous = performance.now(), frame;
let viewHeight = 6.6, yaw = 0, pitch = 0, targetYaw = 0, targetPitch = 0;
let dragging = false, lastX = 0, lastY = 0, travel = 0, priorPaused = false;
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  const aspect = innerWidth / innerHeight, halfHeight = viewHeight / 2 * Math.max(1, 0.94 / aspect);
  camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect;
  camera.top = halfHeight; camera.bottom = -halfHeight; camera.updateProjectionMatrix();
}
resize(); addEventListener('resize', resize);
function replay() { time = 0; paused = reducedMotion.matches; targetYaw = 0; targetPitch = 0; materials.allowPlayback(); }
canvas.addEventListener('pointerdown', event => {
  dragging = true; lastX = event.clientX; lastY = event.clientY; travel = 0; priorPaused = paused; paused = true;
  canvas.setPointerCapture(event.pointerId); canvas.focus({ preventScroll: true });
});
canvas.addEventListener('pointermove', event => {
  if (!dragging) return;
  const dx = event.clientX - lastX, dy = event.clientY - lastY;
  travel += Math.abs(dx) + Math.abs(dy); targetYaw += dx * 0.008;
  targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.006, -1, 1);
  lastX = event.clientX; lastY = event.clientY;
});
canvas.addEventListener('pointerup', () => {
  if (!dragging) return; dragging = false;
  if (travel < 5) replay(); else paused = priorPaused;
});
function cancelDrag() { if (dragging) { dragging = false; paused = priorPaused; } }
canvas.addEventListener('pointercancel', cancelDrag);
canvas.addEventListener('lostpointercapture', cancelDrag);
canvas.addEventListener('wheel', event => {
  event.preventDefault(); viewHeight = THREE.MathUtils.clamp(viewHeight + event.deltaY * 0.004, 5.8, 11); resize();
}, { passive: false });
canvas.addEventListener('keydown', event => {
  if (event.code === 'Space') { event.preventDefault(); paused = !paused; materials.allowPlayback(); }
  if (event.key.toLowerCase() === 'r') replay();
  if (event.key === 'Home') { viewHeight = 6.6; resize(); replay(); }
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); targetYaw += event.key === 'ArrowRight' ? 0.2 : -0.2; }
});
reducedMotion.addEventListener('change', () => { paused = reducedMotion.matches; if (reducedMotion.matches) time = 5; });
let phase = '';
function animate(now) {
  const dt = Math.min((now - previous) / 1000, 0.05); previous = now;
  if (!paused && !dragging && !reducedMotion.matches) time = (time + dt) % cycleDuration;
  const poseTime = reducedMotion.matches ? 5 : time;
  modules.forEach((module, index) => {
    const pose = assemblyPose(poseTime, index, reducedMotion.matches);
    module.group.position.copy(module.target).add(new THREE.Vector3(pose.x, pose.y, pose.z));
    module.group.rotation.set(pose.rx, pose.ry, pose.rz);
    module.group.scale.setScalar(pose.scale); module.group.visible = pose.visible;
  });
  const presentation = presentationPose(poseTime, reducedMotion.matches);
  assembly.rotation.set(presentation.x, presentation.y, presentation.z);
  const damping = 1 - Math.exp(-12 * dt);
  yaw += (targetYaw - yaw) * damping; pitch += (targetPitch - pitch) * damping;
  orbit.rotation.set(pitch, yaw, 0);
  const nextPhase = reducedMotion.matches ? 'still' : time < assemblyComplete ? 'assembly' : time < departureStart ? 'complete' : 'departure';
  if (phase !== nextPhase) { phase = nextPhase; document.documentElement.dataset.phase = phase; }
  materials.setPlayback(!paused && !reducedMotion.matches);
  renderer.render(scene, camera); frame = requestAnimationFrame(animate);
}
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(frame); materials.setPlayback(false);
  if (!document.hidden) { previous = performance.now(); frame = requestAnimationFrame(animate); }
});
document.documentElement.dataset.ready = 'true';
frame = requestAnimationFrame(animate);
