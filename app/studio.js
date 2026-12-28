import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeFurniture } from '../lib/furniture.mjs';

const cameraAngles = {
  perspective: [.70, .34, 1.6],
  front: [0, .18, 1],
  side: [1, .22, 0],
  top: [0, 1, .001],
};

const framingKeys = ['model', 'width', 'height', 'depth', 'ottoman', 'chaise'];

function disposeObject(object) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  object.traverse((child) => {
    if (!child.isMesh) return;
    geometries.add(child.geometry);
    for (const material of [child.material].flat()) {
      materials.add(material);
      if (material.bumpMap) textures.add(material.bumpMap);
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  textures.forEach((texture) => texture.dispose());
}

export function createStudio(container, onContextLost) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f0efec');
  const camera = new THREE.PerspectiveCamera(35, 1, .025, 60);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', 'Interactive 3D sofa preview');
  container.appendChild(canvas);

  scene.add(new THREE.HemisphereLight('#ffffff', '#b5aa9c', 2.15));
  const key = new THREE.DirectionalLight('#fff5e8', 2.4);
  key.position.set(-2.8, 6, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, far: 14 });
  key.shadow.normalBias = .009;
  key.shadow.bias = -.00013;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#f4f7ff', .72);
  fill.position.set(3, 2, -5);
  scene.add(fill);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .22 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.008;
  ground.receiveShadow = true;
  scene.add(ground);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.autoRotateSpeed = 1.1;
  controls.maxPolarAngle = Math.PI * .50;
  controls.minDistance = .5;
  controls.maxDistance = 18;

  let model;
  let config;
  let frame = 0;
  let angle = 'perspective';
  let contextLost = false;

  const clock = new THREE.Timer();
  clock.connect(document);

  function animate(timestamp) {
    frame = 0;
    clock.update(timestamp);
    controls.update(Math.min(clock.getDelta(), .05));
    renderer.render(scene, camera);
    if (controls.autoRotate) scheduleDraw();
  }

  function scheduleDraw() {
    if (!frame && !contextLost) frame = requestAnimationFrame(animate);
  }

  function markContextLost(event) {
    contextLost = true;
    cancelAnimationFrame(frame);
    onContextLost(event);
  }
  canvas.addEventListener('webglcontextlost', markContextLost);

  function fit(view = angle) {
    angle = view;
    if (!model) return;
    const bounds = new THREE.Box3().setFromObject(model);
    const focus = bounds.getCenter(new THREE.Vector3());
    const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
    const vertical = THREE.MathUtils.degToRad(camera.fov / 2);
    const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
    const distance = radius / Math.sin(Math.min(vertical, horizontal)) * (camera.aspect > 1 ? .93 : 1.04);
    controls.reset();
    controls.target.copy(focus);
    camera.position.copy(focus).add(new THREE.Vector3(...cameraAngles[view]).setLength(distance));
    controls.update(0);
    scheduleDraw();
  }

  function resize() {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const aspect = width / height;
    const aspectChanged = Math.abs(camera.aspect - aspect) > .01;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (model && aspectChanged) fit();
    scheduleDraw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  controls.addEventListener('change', scheduleDraw);
  camera.position.set(3, 2, 5);
  controls.update(0);
  resize();

  function clearModel() {
    if (!model) return;
    scene.remove(model);
    disposeObject(model);
    model = null;
  }

  function apply(next) {
    if (contextLost) return false;
    const furniture = makeFurniture(next, { textured: true });
    furniture.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
    });
    const reframe = !config || framingKeys.some((key) => config[key] !== next[key]);
    clearModel();
    model = furniture;
    config = next;
    scene.add(furniture);
    if (reframe) fit();
    scheduleDraw();
    return true;
  }

  function snapshot() {
    renderer.render(scene, camera);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }

  return {
    apply,
    fit,
    snapshot,
    rotate(value) {
      controls.autoRotate = value;
      scheduleDraw();
    },
    dispose() {
      controls.removeEventListener('change', scheduleDraw);
      observer.disconnect();
      clearModel();
      cancelAnimationFrame(frame);
      clock.dispose();
      controls.dispose();
      disposeObject(ground);
        key.shadow.dispose();
      renderer.dispose();
      canvas.removeEventListener('webglcontextlost', markContextLost);
      canvas.remove();
    },
  };
}
