import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fabrics, finishes } from '../lib/catalog.mjs';

const cameraAngles = {
  perspective: [1.05, .52, 1.6],
  front: [0, .18, 1],
  side: [1, .22, 0],
  top: [0, 1, .001],
};

export const loader = new GLTFLoader();

export function disposeObject(object) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  object.traverse((child) => {
    if (!child.isMesh) return;
    geometries.add(child.geometry);
    for (const material of [child.material].flat()) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  const images = new Set();
  textures.forEach((texture) => {
    images.add(texture.image);
    texture.dispose();
  });
  images.forEach((image) => image?.close?.());
}

export function createStudio(container, onContextLost) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#eae4db');
  const camera = new THREE.PerspectiveCamera(38, 1, .025, 60);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', 'Interactive 3D sofa preview');
  canvas.addEventListener('webglcontextlost', onContextLost);
  container.appendChild(canvas);

  scene.add(new THREE.HemisphereLight('#ffffff', '#aa9280', 2.2));
  const key = new THREE.DirectionalLight('#fff4e5', 2.45);
  key.position.set(-3, 6, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, far: 14 });
  key.shadow.normalBias = .022;
  key.shadow.bias = -.0002;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#faf4fe', .85);
  fill.position.set(3, 2, -5);
  scene.add(fill);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .24 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.012;
  ground.receiveShadow = true;
  scene.add(ground);

  const sofaGroup = new THREE.Group();
  scene.add(sofaGroup);

  const ottomanColor = new THREE.MeshPhysicalMaterial({ roughness: .95 });
  const footGeometry = new THREE.CylinderGeometry(.035, .023, .09, 12);
  const footMaterial = new THREE.MeshStandardMaterial({ color: '#42332a', roughness: .7 });
  const ottoman = new THREE.Group();
  const cushion = new THREE.Mesh(new RoundedBoxGeometry(.64, .26, .55, 3, .075), ottomanColor);
  cushion.position.y = .22;
  ottoman.add(cushion);
  for (const x of [-.24, .24]) {
    for (const z of [-.19, .19]) {
      const foot = new THREE.Mesh(footGeometry, footMaterial);
      foot.position.set(x, .045, z);
      ottoman.add(foot);
    }
  }
  ottoman.traverse((object) => { object.castShadow = true; });
  scene.add(ottoman);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.autoRotateSpeed = 1.1;
  controls.maxPolarAngle = Math.PI * .54;
  controls.minDistance = .5;
  controls.maxDistance = 18;

  let model;
  let upholstery = [];
  let frame = 0;
  let angle = 'perspective';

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
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function fit(view = angle) {
    angle = view;
    if (!model) return;
    const bounds = new THREE.Box3().setFromObject(sofaGroup);
    if (ottoman.visible) bounds.expandByObject(ottoman);
    const focus = bounds.getCenter(new THREE.Vector3());
    const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
    const vertical = THREE.MathUtils.degToRad(camera.fov / 2);
    const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
    const distance = radius / Math.sin(Math.min(vertical, horizontal)) * 1.11;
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
    sofaGroup.remove(model);
    disposeObject(model);
    model = null;
    upholstery = [];
    ottoman.visible = false;
    scheduleDraw();
  }

  function setModel(object, product) {
    clearModel();
    const bounds = new THREE.Box3().setFromObject(object);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = product.file ? (product.seats === 1 ? 1.1 : 2.25) / size.x : 1;
    if (!Number.isFinite(scale) || scale <= 0 || size.lengthSq() === 0) {
      disposeObject(object);
      throw new Error('The model has empty or invalid dimensions.');
    }

    model = object;
    sofaGroup.scale.setScalar(scale);
    sofaGroup.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    sofaGroup.add(model);
    ottoman.position.set(size.x * scale * .33, 0, size.z * scale * .5 + .41);
    const materials = new Set();
    model.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
      for (const material of [child.material].flat()) {
        if (product.file ? material.color : material.name === 'Upholstery') materials.add(material);
      }
    });
    upholstery = [...materials];
  }

  function apply(config, refit = false) {
    const color = fabrics.find(({ id }) => id === config.color).color;
    const finish = finishes.find(({ id }) => id === config.finish);
    const ottomanVisible = Boolean(model && config.ottoman);
    const visibilityChanged = ottoman.visible !== ottomanVisible;
    ottoman.visible = ottomanVisible;
    ottomanColor.color.set(fabrics.find(({ id }) => id === config.ottomanColor).color);
    for (const material of [...upholstery, ottomanColor]) {
      if (material !== ottomanColor) material.color.set(color);
      material.roughness = finish.roughness;
      if (material.isMeshPhysicalMaterial) {
        const hadSheen = material.sheen > 0;
        material.sheen = finish.sheen;
        material.sheenColor.set(material.color).lerp(new THREE.Color('#f4e0ce'), .33);
        if (hadSheen !== (material.sheen > 0)) material.needsUpdate = true;
      }
    }
    if (refit || visibilityChanged) fit();
    scheduleDraw();
  }

  function snapshot() {
    renderer.render(scene, camera);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }

  return {
    apply,
    clearModel,
    fit,
    setModel,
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
      disposeObject(ottoman);
      disposeObject(ground);
      key.shadow.dispose();
      renderer.dispose();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.remove();
    },
  };
}
