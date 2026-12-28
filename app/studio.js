import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { colorValue, legFinishes, studioFile } from '../lib/catalog.mjs';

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
  object.traverse((child) => {
    if (!child.isMesh) return;
    geometries.add(child.geometry);
    for (const material of [child.material].flat()) {
      materials.add(material);
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  const textures = new Set();
  for (const material of materials) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
    texture.image?.close?.();
  }
}

function contactShadow() {
  const surface = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 positionUv; void main() { positionUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 positionUv; void main() { vec2 p = abs(positionUv - 0.5) * 2.0; float falloff = pow(p.x, 3.0) + pow(p.y, 3.0); gl_FragColor = vec4(0.20, 0.17, 0.14, (1.0 - smoothstep(0.18, 1.0, falloff)) * 0.19); }',
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), surface);
  plane.rotation.x = -Math.PI / 2;
  plane.visible = false;
  return plane;
}

function placeContact(plane, group) {
  plane.visible = Boolean(group);
  if (!group) return;
  const bounds = new THREE.Box3().setFromObject(group);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  plane.position.set(center.x, -.005, center.z);
  plane.scale.set(size.x * 1.23, size.z * 1.35, 1);
}

export function createStudio(container, onContextLost) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f9f9f8');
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

  // Broad studio reflections reveal the fabric nap and polished hardware.
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, .06);
  room.dispose();
  generator.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .52;
  scene.add(new THREE.HemisphereLight('#ffffff', '#b1a99e', 1.15));
  const key = new THREE.DirectionalLight('#fff5e8', 2.4);
  key.position.set(-4.5, 5, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, far: 14 });
  key.shadow.normalBias = .009;
  key.shadow.bias = -.00013;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#f4f7ff', 1.28);
  fill.position.set(3, 2, -5);
  scene.add(fill);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .105 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.008;
  ground.receiveShadow = true;
  scene.add(ground);

  const contact = [contactShadow(), contactShadow()];
  scene.add(...contact);
  const loader = new GLTFLoader();
  let current, pending, request = 0;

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
    // Fit the projected silhouette, including the footstool, at any aspect ratio.
    const eye = new THREE.Vector3(...cameraAngles[view]).normalize();
    const right = new THREE.Vector3().crossVectors(camera.up, eye).normalize();
    const up = new THREE.Vector3().crossVectors(eye, right);
    const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const point = new THREE.Vector3();
    let distance = controls.minDistance;
    model.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).sub(focus);
        const extent = Math.max(Math.abs(point.dot(right)) / (camera.aspect * .84),
          Math.abs(point.dot(up)) / .76);
        distance = Math.max(distance, point.dot(eye) + extent / slope);
      }
    });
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

  async function loadProduct(file) {
    const {scene:product, parser} = await loader.loadAsync('/seating/' + file);
    const accessories = [];
    product.traverse(parent => {
      for (const id of parent.userData.optional ?? []) accessories.push({parent,id});
    });
    const items = await Promise.all(accessories.map(async ({parent,id}) => ({
      parent, object:await parser.getDependency('node',id),
    })));
    for (const {parent,object} of items) parent.add(object);
    const materials = new Set();
    product.traverse(child => {
      if (!child.isMesh) return;
      child.castShadow = child.receiveShadow = true;
      materials.add(child.material);
      for(const map of [child.material.map,child.material.normalMap,child.material.roughnessMap]){
        if(map) map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      }
    });
    const timber = [...materials].find(m=>m.name==='Legs and frame')?.map;
    return {file,product,items,materials,timber};
  }

  function release(asset) {
    if (!asset) return;
    for (const {parent,object} of asset.items) parent.add(object);
    for (const m of asset.materials) if (m.name==='Legs and frame') m.map=asset.timber;
    asset.product.removeFromParent();
    disposeObject(asset.product);
  }

  async function apply(next) {
    if (contextLost) return false;
    const serial = ++request;
    const file = studioFile(next);
    if (file !== current?.file) {
      if (pending?.file !== file) {
        const task = {file};
        pending = task;
        task.promise = loadProduct(file).then(asset => {
          if (pending !== task || contextLost) { release(asset); return null; }
          return asset;
        }).finally(()=>{ if (pending===task) pending=null; });
      }
      const asset = await pending.promise;
      if (!asset || serial !== request || contextLost) return false;
      release(current);
      current = asset;
      model = asset.product;
      scene.add(model);
    } else pending = null;

    const finish = legFinishes.find(item=>item.id===next.legFinish);
    for (const m of current.materials) {
      if (m.name==='Upholstery' || m.name==='Piping') {
        m.color.set(colorValue(next.color));
        if (m.name==='Piping') m.color.multiplyScalar(.69);
      }
      if (m.name==='Legs and frame') {
        m.color.set(finish.color);
        m.metalness = next.legs==='metal' ? Math.max(.58,finish.metalness) : finish.metalness;
        const map = finish.metalness ? null : current.timber;
        if (m.map !== map) { m.map=map; m.needsUpdate=true; }
      }
    }
    for (const {parent,object} of current.items) {
      const enabled = object.name==='Pillows' ? next.pillows : next.ottoman;
      if (enabled && !object.parent) parent.add(object);
      if (!enabled) object.removeFromParent();
    }
    const reframe = !config || framingKeys.some(key=>config[key]!==next[key]);
    config = next;
    placeContact(contact[0], model.getObjectByName('Sofa'));
    placeContact(contact[1], model.getObjectByName('Ottoman'));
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
      contextLost = true;
      controls.removeEventListener('change', scheduleDraw);
      observer.disconnect();
      pending=null;
      release(current);
      cancelAnimationFrame(frame);
      clock.dispose();
      controls.dispose();
      disposeObject(ground);
      contact.forEach(disposeObject);
      environment.dispose();
      key.shadow.dispose();
      renderer.dispose();
      canvas.removeEventListener('webglcontextlost', markContextLost);
      canvas.remove();
    },
  };
}
