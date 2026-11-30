import { prepareTypography } from '../../src/badges.js';
import { makeExportSvg } from '../../src/export.js';

// Standalone local demo, deliberately absent from the production build entries.
const threeUrl = new URL('/ambassadors/scene/vendor/three.module.js', location.origin).href;
const THREE = await import(/* @vite-ignore */ threeUrl);
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-4, 4, 3, -3, 0.1, 60);
camera.position.z = 14;
let viewHeight = 5.9;

// Large photographic softboxes give the bevel a real reflection as it turns.
const environment = new THREE.Scene();
environment.background = new THREE.Color('#030405');
for (const [position, size, color, intensity] of [
  [[-4, 4, 5], [2, 6], '#ffffff', 6],
  [[4, 1, 3], [1, 5], '#dce7ff', 2],
  [[0, 5, -3], [5, 2], '#ffffff', 5],
  [[-4, -1, -4], [1, 5], '#cbd6ff', 2],
]) {
  const light = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  light.material.color.multiplyScalar(intensity);
  light.position.set(...position);
  light.lookAt(0, 0, 0);
  environment.add(light);
}
const pmrem = new THREE.PMREMGenerator(renderer);
const environmentMap = pmrem.fromScene(environment, 0.06);
scene.environment = environmentMap.texture;
environment.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
pmrem.dispose();
scene.add(new THREE.HemisphereLight('#edf2ff', '#090a0d', 0.65));
for (const [position, color, intensity] of [
  [[-3, 5, 7], '#ffffff', 3], [[4, 0, 4], '#dae6ff', 0.65], [[0, 3, -6], '#ffffff', 2],
]) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...position);
  scene.add(light);
}

const badge = new THREE.Group();
scene.add(badge);

function smoothBevels(geometry) {
  const positions = geometry.attributes.position, normals = geometry.attributes.normal;
  const sums = new Map(), keys = [];
  for (let i = 0; i < positions.count; i++) {
    const key = [positions.getX(i), positions.getY(i), positions.getZ(i)].map(v => v.toFixed(5)).join(',');
    keys.push(key);
    const sum = sums.get(key) || new THREE.Vector3();
    sum.add(new THREE.Vector3(normals.getX(i), normals.getY(i), normals.getZ(i)));
    sums.set(key, sum);
  }
  for (const sum of sums.values()) sum.normalize();
  for (let i = 0; i < positions.count; i++) { const n = sums.get(keys[i]); normals.setXYZ(i, n.x, n.y, n.z); }
  return geometry;
}

function roundedSquare(size, radius) {
  const h = size / 2, r = radius, shape = new THREE.Shape();
  shape.moveTo(-h + r, -h);
  shape.lineTo(h - r, -h);
  shape.quadraticCurveTo(h, -h, h, -h + r);
  shape.lineTo(h, h - r);
  shape.quadraticCurveTo(h, h, h - r, h);
  shape.lineTo(-h + r, h);
  shape.quadraticCurveTo(-h, h, -h, h - r);
  shape.lineTo(-h, -h + r);
  shape.quadraticCurveTo(-h, -h, -h + r, -h);
  return shape;
}
function plate(size, radius, depth, bevel, material, z = 0) {
  const geometry = new THREE.ExtrudeGeometry(roundedSquare(size, radius), {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 10, curveSegments: 48, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(smoothBevels(geometry), material);
  mesh.position.z = z;
  badge.add(mesh);
  return mesh;
}
const titanium = new THREE.MeshPhysicalMaterial({ color: '#9ba2ac', metalness: 1, roughness: 0.2, clearcoat: 0.25 });
plate(3.6, 0.88, 0.2, 0.07, titanium);
const enamel = new THREE.MeshPhysicalMaterial({ color: '#08090c', metalness: 0.2, roughness: 0.48, clearcoat: 0.08, envMapIntensity: 0.25 });
plate(3.5, 0.82, 0.01, 0.028, enamel, 0.15);
plate(3.5, 0.82, 0.01, 0.028, enamel, -0.15);

// Original Lovable heart path from brand/outlined/1-713-imgVector1.svg.
const heart = new THREE.Shape();
heart.moveTo(24.6746, 0);
heart.bezierCurveTo(38.3019, 0, 49.3493, 11.0419, 49.3493, 24.6628);
heart.lineTo(49.3493, 34.0361); heart.lineTo(57.5613, 34.0361);
heart.bezierCurveTo(71.1884, 34.0361, 82.2357, 45.0781, 82.2357, 58.6989);
heart.bezierCurveTo(82.2357, 72.32, 71.1884, 83.3616, 57.5613, 83.3616);
heart.lineTo(0, 83.3616); heart.lineTo(0, 24.6628);
heart.bezierCurveTo(0, 11.0419, 11.0472, 0, 24.6746, 0); heart.closePath();
const heartGeometry = new THREE.ExtrudeGeometry(heart, { depth: 3, bevelEnabled: true, bevelThickness: 3, bevelSize: 3, bevelSegments: 12, curveSegments: 64 });
heartGeometry.translate(-82.2357 / 2, -83.3616 / 2, 0);
heartGeometry.scale(0.024, -0.024, 0.024);
// Reflecting Y reverses winding; repair it so the front remains lit and visible.
const indices = heartGeometry.index;
if (indices) {
  for (let i = 0; i < indices.count; i += 3) { const b = indices.getX(i + 1); indices.setX(i + 1, indices.getX(i + 2)); indices.setX(i + 2, b); }
} else {
  for (const attribute of Object.values(heartGeometry.attributes)) {
    for (let i = 0; i < attribute.count; i += 3) {
      for (let j = 0; j < attribute.itemSize; j++) {
        const a = (i + 1) * attribute.itemSize + j, b = (i + 2) * attribute.itemSize + j;
        [attribute.array[a], attribute.array[b]] = [attribute.array[b], attribute.array[a]];
      }
    }
  }
}
heartGeometry.computeVertexNormals();
smoothBevels(heartGeometry);
const heartMesh = new THREE.Mesh(heartGeometry, new THREE.MeshPhysicalMaterial({ color: '#e9edf2', metalness: 0.88, roughness: 0.24, clearcoat: 0.35 }));
heartMesh.position.set(0, 0, 0.24);
badge.add(heartMesh);

await prepareTypography();
function textureFromCanvas(draw, width = 2048, height = 2048) {
  const surface = document.createElement('canvas'); surface.width = width; surface.height = height;
  draw(surface.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(surface);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}
function decal(texture, width, height, z, back = false) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.position.z = z; if (back) mesh.rotation.y = Math.PI;
  badge.add(mesh); return mesh;
}
// Keep the original identity/Expert modules. Fit the certification subject's
// lower module to its lettering, with the same x inset as the top row.
// This adjustment is local to the medal; the shared badge masters stay intact.
const backSource = await makeExportSvg('expert-symbol', { year: '2026', partnerName: 'Marketing' });
const backDocument = new DOMParser().parseFromString(backSource, 'image/svg+xml');
const backRoot = backDocument.documentElement;
const subject = backRoot.querySelector('[data-module="partner"]');
const subjectFrame = subject.querySelector('rect');
const subjectArt = subject.querySelector('g');
const [, , sourceWidth] = backRoot.getAttribute('viewBox').split(' ').map(Number);
const unit = 21, stroke = unit / 8, subjectY = 5 * unit - stroke;
const subjectHeight = 3.4 * unit;
subjectFrame.setAttribute('height', String(subjectHeight - stroke));
subjectArt.setAttribute('transform', `translate(0 ${-(5 * unit - subjectHeight) / 2}) ${subjectArt.getAttribute('transform')}`);
const backHeight = subjectY + subjectHeight;
backRoot.setAttribute('viewBox', `0 0 ${sourceWidth} ${backHeight}`);
backRoot.setAttribute('width', String(sourceWidth));
backRoot.setAttribute('height', String(backHeight));
const backSvg = new XMLSerializer().serializeToString(backRoot);
const backImage = new Image();
backImage.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(backSvg)}`;
await backImage.decode();
const backTexture = textureFromCanvas((ctx, w, h) => {
  const width = 1550, height = width * backHeight / sourceWidth;
  ctx.drawImage(backImage, (w - width) / 2, (h - height) / 2, width, height);
});
decal(backTexture, 3.4, 3.4, -0.19, true);

let yaw = -0.28, pitch = 0.1, targetYaw = yaw, targetPitch = pitch;
let dragging = false, lastX = 0, lastY = 0, resumeAt = 0;
let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let previous = performance.now(), frame;
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  const aspect = innerWidth / innerHeight;
  const halfHeight = viewHeight / 2 * Math.max(1, 0.85 / aspect);
  camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect;
  camera.top = halfHeight; camera.bottom = -halfHeight;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);
canvas.addEventListener('pointerdown', event => {
  dragging = true; lastX = event.clientX; lastY = event.clientY;
  canvas.setPointerCapture(event.pointerId); canvas.focus({ preventScroll: true });
});
canvas.addEventListener('pointermove', event => {
  if (!dragging) return;
  targetYaw += (event.clientX - lastX) * 0.009;
  targetPitch = THREE.MathUtils.clamp(targetPitch + (event.clientY - lastY) * 0.006, -1.15, 1.15);
  lastX = event.clientX; lastY = event.clientY;
});
function release() { dragging = false; resumeAt = performance.now() + 3500; }
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
canvas.addEventListener('wheel', event => {
  event.preventDefault(); viewHeight = THREE.MathUtils.clamp(viewHeight + event.deltaY * 0.003, 4.5, 9); resize();
}, { passive: false });
canvas.addEventListener('keydown', event => {
  if (event.code === 'Space') { event.preventDefault(); paused = !paused; }
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); targetYaw += event.key === 'ArrowRight' ? 0.22 : -0.22; resumeAt = performance.now() + 3500; }
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); targetPitch = THREE.MathUtils.clamp(targetPitch + (event.key === 'ArrowUp' ? -0.12 : 0.12), -1.15, 1.15); }
  if (event.key === 'Home') { targetYaw = -0.28; targetPitch = 0.1; viewHeight = 5.9; resumeAt = performance.now() + 3500; resize(); }
});
function animate(now) {
  const dt = Math.min((now - previous) / 1000, 0.05); previous = now;
  if (!paused && !dragging && now > resumeAt) targetYaw += dt * 0.23;
  const damping = 1 - Math.exp(-12 * dt);
  yaw += (targetYaw - yaw) * damping; pitch += (targetPitch - pitch) * damping;
  badge.rotation.set(pitch, yaw, 0);
  renderer.render(scene, camera);
  frame = requestAnimationFrame(animate);
}
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(frame);
  if (!document.hidden) { previous = performance.now(); frame = requestAnimationFrame(animate); }
});
// An initial front-facing hold makes the demo immediately legible.
resumeAt = performance.now() + 2600;
document.documentElement.dataset.ready = 'true';
frame = requestAnimationFrame(animate);
