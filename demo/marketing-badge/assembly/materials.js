// The same black metal, white lettering and reflected brand motion as the approved badge.
export async function createAssemblyMaterials(THREE, renderer, scene) {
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
const environmentMap = pmrem.fromScene(environment, 0.02);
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

const frame = new THREE.MeshPhysicalMaterial({ color: '#9ba2ac', metalness: 1, roughness: 0.2, clearcoat: 0.25 });
const face = new THREE.MeshPhysicalMaterial({ color: '#08090c', metalness: 0.2, roughness: 0.48, clearcoat: 0.08, envMapIntensity: 0.25 });
const lettering = new THREE.MeshPhysicalMaterial({ color: '#f7f7f5', metalness: 0.3, roughness: 0.22, clearcoat: 0.4, clearcoatRoughness: 0.12, envMapIntensity: 0.6 });
const poster = await new THREE.TextureLoader().loadAsync('/gallery/motion-4.webp');
poster.colorSpace = THREE.SRGBColorSpace;
const video = document.createElement('video');
video.hidden = true; video.setAttribute('aria-hidden', 'true'); video.dataset.badgeGradient = 'assembly';
video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true;
video.preload = 'auto'; video.disablePictureInPicture = true;
video.src = '/gallery/motion-4-960.mp4';
document.body.append(video);
const texture = new THREE.VideoTexture(video);
texture.colorSpace = THREE.SRGBColorSpace;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const brandReflection = {
  uBrandReflection: { value: poster }, uBrandVideoDecode: { value: 0 }, uBrandReflectionBlur: { value: 0.12 },
};
function updateTexture() {
  const moving = !reducedMotion.matches && video.readyState >= 2;
  brandReflection.uBrandReflection.value = moving ? texture : poster;
  brandReflection.uBrandVideoDecode.value = moving ? 1 : 0;
}
video.addEventListener('loadeddata', updateTexture);
reducedMotion.addEventListener('change', updateTexture);
face.onBeforeCompile = shader => {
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
face.customProgramCacheKey = () => 'lovable-assembly-reflection-v1';

let pending = false, blocked = false;
return {
  frame, face, lettering,
  allowPlayback() { blocked = false; },
  setPlayback(playing) {
    if (!playing || reducedMotion.matches || document.hidden) { if (!video.paused) video.pause(); return; }
    if (video.paused && !pending && !blocked) {
      pending = true;
      video.play().catch(() => { blocked = true; }).finally(() => { pending = false; });
    }
  },
};
}
