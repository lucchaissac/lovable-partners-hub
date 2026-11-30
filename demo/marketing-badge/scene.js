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
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
let distance = 14;

// Large photographic softboxes give the bevel a real reflection as it turns.
const environment = new THREE.Scene();
environment.background = new THREE.Color('#161820');
for (const [position, size, color, intensity] of [
  [[-4, 4, 5], [4, 7], '#fff3e3', 5],
  [[4, 1, 3], [2, 6], '#dce7ff', 3],
  [[0, 5, -3], [6, 3], '#ffffff', 4],
  [[-4, -1, -4], [3, 5], '#cbd6ff', 2],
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
scene.add(new THREE.HemisphereLight('#edf2ff', '#3e3248', 2.2));
for (const [position, color, intensity] of [
  [[-3, 5, 7], '#fff3df', 4], [[4, 0, 4], '#dae6ff', 2], [[0, 3, -6], '#ffffff', 4],
]) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...position);
  scene.add(light);
}

const badge = new THREE.Group();
scene.add(badge);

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
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 32, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.z = z;
  badge.add(mesh);
  return mesh;
}
const titanium = new THREE.MeshPhysicalMaterial({ color: '#9ba2ac', metalness: 1, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.2 });
plate(3.6, 0.88, 0.24, 0.105, titanium);
const enamel = new THREE.MeshPhysicalMaterial({ color: '#17131f', metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.19 });
plate(3.39, 0.78, 0.018, 0.045, enamel, 0.175);
plate(3.39, 0.78, 0.018, 0.045, new THREE.MeshPhysicalMaterial({ color: '#15171b', metalness: 0.65, roughness: 0.36, clearcoat: 0.6 }), -0.175);

// An anodized, softly rounded halo, with genuine depth instead of a flat picture.
const halo = new THREE.TorusGeometry(1.04, 0.145, 20, 160);
const colors = [];
const p = halo.attributes.position;
const stops = ['#ffb45e', '#ff5c5f', '#dd62d1', '#8670f8', '#83abfb', '#ffb45e'].map(c => new THREE.Color(c));
for (let i = 0; i < p.count; i++) {
  const angle = (Math.atan2(p.getY(i), p.getX(i)) / (Math.PI * 2) + 1) % 1;
  const at = angle * (stops.length - 1), c = stops[Math.floor(at)].clone().lerp(stops[Math.min(Math.floor(at) + 1, stops.length - 1)], at % 1);
  colors.push(c.r, c.g, c.b);
}
halo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
const haloMesh = new THREE.Mesh(halo, new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.62, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 }));
haloMesh.position.set(0, 0.36, 0.25);
badge.add(haloMesh);

// Original Lovable heart path from brand/outlined/1-713-imgVector1.svg.
const heart = new THREE.Shape();
heart.moveTo(24.6746, 0);
heart.bezierCurveTo(38.3019, 0, 49.3493, 11.0419, 49.3493, 24.6628);
heart.lineTo(49.3493, 34.0361); heart.lineTo(57.5613, 34.0361);
heart.bezierCurveTo(71.1884, 34.0361, 82.2357, 45.0781, 82.2357, 58.6989);
heart.bezierCurveTo(82.2357, 72.32, 71.1884, 83.3616, 57.5613, 83.3616);
heart.lineTo(0, 83.3616); heart.lineTo(0, 24.6628);
heart.bezierCurveTo(0, 11.0419, 11.0472, 0, 24.6746, 0); heart.closePath();
const heartGeometry = new THREE.ExtrudeGeometry(heart, { depth: 5, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 5, curveSegments: 32 });
heartGeometry.translate(-82.2357 / 2, -83.3616 / 2, 0);
heartGeometry.scale(0.017, -0.017, 0.017);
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
const heartMesh = new THREE.Mesh(heartGeometry, new THREE.MeshPhysicalMaterial({ color: '#f4f1eb', metalness: 0.78, roughness: 0.21, clearcoat: 1 }));
heartMesh.position.set(0, 0.36, 0.26);
badge.add(heartMesh);

await Promise.all([
  prepareTypography(),
  new FontFace('Camera Plain', 'url(/fonts/CameraPlain-Bold.ttf)', { weight: '700' }).load().then(font => document.fonts.add(font)),
]);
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
const frontType = textureFromCanvas((ctx, w, h) => {
  ctx.textAlign = 'center'; ctx.fillStyle = '#f6f2ef';
  ctx.font = '700 141px "Camera Plain"'; ctx.fillText('Marketing', w / 2, 1720);
  ctx.fillStyle = '#a8a4ae'; ctx.font = '700 65px "Camera Plain"'; ctx.fillText('Expert · 2026', w / 2, 1830);
});
decal(frontType, 3.4, 3.4, 0.235);

// Use the same source generator as the hub: same modules, spacing and vector type.
const backSvg = await makeExportSvg('expert-symbol', { year: '2026', partnerName: 'Marketing' });
const backImage = new Image();
backImage.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(backSvg)}`;
await backImage.decode();
const backTexture = textureFromCanvas((ctx, w, h) => {
  const width = 1580, height = width * backImage.naturalHeight / backImage.naturalWidth;
  ctx.drawImage(backImage, (w - width) / 2, (h - height) / 2, width, height);
});
decal(backTexture, 3.4, 3.4, -0.235, true);

let yaw = -0.24, pitch = 0.12, targetYaw = yaw, targetPitch = pitch;
let dragging = false, lastX = 0, lastY = 0, resumeAt = 0;
let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let previous = performance.now(), frame;
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camera.position.z = distance * Math.max(1, 0.85 / camera.aspect);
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
  event.preventDefault(); distance = THREE.MathUtils.clamp(distance + event.deltaY * 0.008, 10.8, 22); resize();
}, { passive: false });
canvas.addEventListener('keydown', event => {
  if (event.code === 'Space') { event.preventDefault(); paused = !paused; }
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); targetYaw += event.key === 'ArrowRight' ? 0.22 : -0.22; resumeAt = performance.now() + 3500; }
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); targetPitch = THREE.MathUtils.clamp(targetPitch + (event.key === 'ArrowUp' ? -0.12 : 0.12), -1.15, 1.15); }
  if (event.key === 'Home') { targetYaw = -0.24; targetPitch = 0.12; distance = 14; resize(); }
});
function animate(now) {
  const dt = Math.min((now - previous) / 1000, 0.05); previous = now;
  if (!paused && !dragging && now > resumeAt) targetYaw += dt * 0.23;
  const damping = 1 - Math.exp(-12 * dt);
  yaw += (targetYaw - yaw) * damping; pitch += (targetPitch - pitch) * damping;
  badge.rotation.set(pitch, yaw, -0.025);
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
