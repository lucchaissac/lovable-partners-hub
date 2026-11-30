import { prepareTypography, badgeGeometry } from '../../src/badges.js';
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
// Original Lovable motion lights a virtual studio panel reflected by the black
// front face. The white heart stays independent of the colored reflection.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const gradientPoster = await new THREE.TextureLoader().loadAsync('/gallery/motion-4.webp');
gradientPoster.colorSpace = THREE.SRGBColorSpace;
const gradientVideo = document.createElement('video');
gradientVideo.hidden = true;
gradientVideo.setAttribute('aria-hidden', 'true');
gradientVideo.dataset.badgeGradient = 'lovable-motion-4';
gradientVideo.muted = true; gradientVideo.defaultMuted = true;
gradientVideo.loop = true; gradientVideo.playsInline = true;
gradientVideo.preload = 'auto';
gradientVideo.disablePictureInPicture = true;
gradientVideo.src = '/gallery/motion-4-960.mp4';
document.body.append(gradientVideo);
const gradientTexture = new THREE.VideoTexture(gradientVideo);
gradientTexture.colorSpace = THREE.SRGBColorSpace;
const brandReflection = {
  uBrandReflection: { value: gradientPoster },
  uBrandVideoDecode: { value: 0 },
  uBrandReflectionBlur: { value: 0.04 * 3 },
};
const frontMaterial = enamel.clone();
plate(3.5, 0.82, 0.01, 0.028, frontMaterial, 0.15);
function updateGradientTexture() {
  const texture = !reducedMotion.matches && gradientVideo.readyState >= 2 ? gradientTexture : gradientPoster;
  brandReflection.uBrandReflection.value = texture;
  brandReflection.uBrandVideoDecode.value = texture === gradientTexture ? 1 : 0;
}
gradientVideo.addEventListener('loadeddata', updateGradientTexture);
reducedMotion.addEventListener('change', updateGradientTexture);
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
function fitHeartGeometry(geometry) {
  geometry.translate(-82.2357 / 2, -83.3616 / 2, 0);
  geometry.scale(0.024, -0.024, 0.024);
  // Reflecting Y reverses winding; repair it for both enamel and metal.
  const indices = geometry.index;
  if (indices) {
    for (let i = 0; i < indices.count; i += 3) { const b = indices.getX(i + 1); indices.setX(i + 1, indices.getX(i + 2)); indices.setX(i + 2, b); }
  } else {
    for (const attribute of Object.values(geometry.attributes)) {
      for (let i = 0; i < attribute.count; i += 3) {
        for (let j = 0; j < attribute.itemSize; j++) {
          const a = (i + 1) * attribute.itemSize + j, b = (i + 2) * attribute.itemSize + j;
          [attribute.array[a], attribute.array[b]] = [attribute.array[b], attribute.array[a]];
        }
      }
    }
  }
  geometry.computeVertexNormals();
  return smoothBevels(geometry);
}
const heartGeometry = fitHeartGeometry(new THREE.ExtrudeGeometry(heart, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 3, bevelSegments: 12, curveSegments: 64 }));
const heartMaterial = new THREE.MeshPhysicalMaterial({
  color: '#f7f7f5', metalness: 0.3, roughness: 0.22,
  clearcoat: 0.4, clearcoatRoughness: 0.12, envMapIntensity: 0.6,
});
// Trace the reflected viewing ray to a fixed colored softbox. The color slides
// over the curved surface as the badge turns, rather than sticking to its UVs.
frontMaterial.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, brandReflection);
  shader.vertexShader = `varying vec3 vBrandWorldPosition;\n${shader.vertexShader}`.replace(
    '#include <project_vertex>',
    '#include <project_vertex>\nvBrandWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;',
  );
  shader.fragmentShader = `
    uniform sampler2D uBrandReflection;
    uniform float uBrandVideoDecode;
    uniform float uBrandReflectionBlur;
    varying vec3 vBrandWorldPosition;
    vec3 sampleBrandPanel(vec2 panelUV) {
      vec2 inside = smoothstep(vec2(0.0), vec2(0.16), panelUV)
        * (1.0 - smoothstep(vec2(0.84), vec2(1.0), panelUV));
      // Keep the centered 2x crop inside the reflected light source.
      vec3 color = texture2D(uBrandReflection, clamp(panelUV, 0.0, 1.0) * 0.5 + 0.25).rgb;
      if (uBrandVideoDecode > 0.5) {
        color = mix(pow((color + 0.055) / 1.055, vec3(2.4)), color / 12.92, lessThanEqual(color, vec3(0.04045)));
      }
      return color * inside.x * inside.y;
    }
    ${shader.fragmentShader}
  `.replace('#include <opaque_fragment>', `
    vec3 brandRay = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
    float brandDistance = (4.0 - vBrandWorldPosition.z) / max(brandRay.z, 0.001);
    vec3 brandHit = vBrandWorldPosition + brandRay * brandDistance;
    vec2 brandPanelUV = (brandHit.xy - vec2(-0.35, 0.35)) / vec2(6.4, 5.0) + 0.5;
    float brandMask = smoothstep(0.05, 0.3, brandRay.z);
    vec2 blurX = vec2(uBrandReflectionBlur, 0.0), blurY = vec2(0.0, uBrandReflectionBlur);
    vec3 brandColor = sampleBrandPanel(brandPanelUV) * 4.0;
    brandColor += (sampleBrandPanel(brandPanelUV + blurX) + sampleBrandPanel(brandPanelUV - blurX)
      + sampleBrandPanel(brandPanelUV + blurY) + sampleBrandPanel(brandPanelUV - blurY)) * 2.0;
    brandColor += sampleBrandPanel(brandPanelUV + blurX + blurY) + sampleBrandPanel(brandPanelUV + blurX - blurY)
      + sampleBrandPanel(brandPanelUV - blurX + blurY) + sampleBrandPanel(brandPanelUV - blurX - blurY);
    brandColor /= 16.0;
    float brandFresnel = 0.16 + 0.84 * pow(1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0), 4.0);
    outgoingLight += brandColor * brandMask * brandFresnel * 2.2;
    #include <opaque_fragment>
  `);
};
frontMaterial.customProgramCacheKey = () => 'lovable-face-reflection-v3';
const heartMesh = new THREE.Mesh(heartGeometry, heartMaterial);
heartMesh.position.set(0, 0, 0.1835);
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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, color: '#505156', transparent: true, depthWrite: false, toneMapped: false }));
  mesh.position.z = z; if (back) mesh.rotation.y = Math.PI;
  badge.add(mesh); return mesh;
}
// Keep the original identity/Expert modules. Fit Marketing to the same x inset
// on all four sides, measuring vertical padding against the capital M.
// This adjustment is local to the medal; the shared badge masters stay intact.
const backSource = await makeExportSvg('expert-symbol', { year: '2026', partnerName: 'Marketing' });
const backDocument = new DOMParser().parseFromString(backSource, 'image/svg+xml');
const backRoot = backDocument.documentElement;
const subject = backRoot.querySelector('[data-module="partner"]');
const subjectFrame = subject.querySelector('rect');
const [, , sourceWidth] = backRoot.getAttribute('viewBox').split(' ').map(Number);
const unit = 21, stroke = unit / 8, subjectY = 5 * unit - stroke;
const marketing = badgeGeometry('expert-symbol', 'Select', { roleLines: ['Marketing'] }).role;
const capital = badgeGeometry('expert-symbol', 'Select', { roleLines: ['M'] }).role.bounds;
const typeScale = (sourceWidth - 2 * unit) / (marketing.bounds.x2 - marketing.bounds.x1);
const subjectHeight = (capital.y2 - capital.y1) * typeScale + 2 * unit;
subjectFrame.setAttribute('height', String(subjectHeight - stroke));
const subjectArt = backDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
subjectArt.setAttribute('fill', 'white');
subjectArt.setAttribute('transform', `translate(${unit - marketing.bounds.x1 * typeScale} ${subjectY + unit - capital.y1 * typeScale}) scale(${typeScale})`);
for (const d of marketing.paths) {
  const path = backDocument.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d); subjectArt.append(path);
}
subject.querySelector('g').replaceWith(subjectArt);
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

// Bend the whole assembly together, including its raised heart and rear ink.
// Subdivide broad face triangles first: moving only an extruded shape's outline
// would leave a flat cap, and a two-triangle decal would cut through the curve.
function curveBadgeMesh(mesh) {
  mesh.updateMatrix();
  const original = mesh.geometry;
  const source = original.index ? original.toNonIndexed() : original.clone();
  source.applyMatrix4(mesh.matrix);
  const p = source.attributes.position, n = source.attributes.normal, uv = source.attributes.uv;
  const positions = [], normals = [], uvs = [];
  const read = i => [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), uv.getX(i), uv.getY(i)];
  const edgeLength = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  const emit = v => {
    const [x, y, z, nx, ny, nz, u, t] = v;
    // A shallow continuous bow; X/Y and the square silhouette stay intact.
    positions.push(x, y, z - 0.115 * x * x - 0.025 * y * y);
    const normal = new THREE.Vector3(nx + 0.23 * x * nz, ny + 0.05 * y * nz, nz).normalize();
    normals.push(normal.x, normal.y, normal.z); uvs.push(u, t);
  };
  for (let i = 0; i < p.count; i += 3) {
    const pending = [[read(i), read(i + 1), read(i + 2)]];
    while (pending.length) {
      const vertices = pending.pop();
      const lengths = [0, 1, 2].map(j => edgeLength(vertices[j], vertices[(j + 1) % 3]));
      const longest = Math.max(...lengths);
      if (longest <= 0.12 ** 2) { vertices.forEach(emit); continue; }
      const index = lengths.indexOf(longest);
      const a = vertices[index], b = vertices[(index + 1) % 3], c = vertices[(index + 2) % 3];
      const midpoint = a.map((value, j) => (value + b[j]) / 2);
      pending.push([a, midpoint, c], [midpoint, b, c]);
    }
  }
  const curved = new THREE.BufferGeometry();
  curved.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  curved.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  curved.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  curved.computeBoundingSphere();
  mesh.geometry = curved;
  mesh.position.set(0, 0, 0); mesh.rotation.set(0, 0, 0); mesh.scale.set(1, 1, 1);
  source.dispose(); original.dispose();
}
badge.children.forEach(curveBadgeMesh);

let yaw = -0.28, pitch = 0.1, targetYaw = yaw, targetPitch = pitch;
let dragging = false, lastX = 0, lastY = 0, resumeAt = 0;
let paused = reducedMotion.matches;
let videoPlayPending = false, videoAutoplayBlocked = false;
function updateGradientPlayback() {
  const shouldPlay = !document.hidden && !paused && !reducedMotion.matches && Math.cos(yaw) > 0.03;
  if (!shouldPlay) { if (!gradientVideo.paused) gradientVideo.pause(); return; }
  if (gradientVideo.paused && !videoPlayPending && !videoAutoplayBlocked) {
    videoPlayPending = true;
    gradientVideo.play().catch(() => { videoAutoplayBlocked = true; }).finally(() => { videoPlayPending = false; });
  }
}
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
  videoAutoplayBlocked = false;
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
  videoAutoplayBlocked = false;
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
  updateGradientPlayback();
  renderer.render(scene, camera);
  frame = requestAnimationFrame(animate);
}
document.addEventListener('visibilitychange', () => {
  gradientVideo.pause();
  cancelAnimationFrame(frame);
  if (!document.hidden) { previous = performance.now(); frame = requestAnimationFrame(animate); }
});
// An initial front-facing hold makes the demo immediately legible.
resumeAt = performance.now() + 2600;
document.documentElement.dataset.ready = 'true';
frame = requestAnimationFrame(animate);
