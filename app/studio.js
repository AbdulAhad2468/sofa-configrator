import { studioEffects } from './studio-effects';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { colorValue, legFinishes, studioFile } from '../lib/catalog.mjs';

const cameraAngles = {
  perspective: [.83, .49, 1.6],
  front: [0, .055, 1],
  left: [-1, .09, 0],
  side: [1, .09, 0],
  rear: [0, .08, -1],
  top: [0, 1, .001],
};

// Match the viewing side and lens height of each collection photo.
const catalogueViews = {
  briar:[.46,.30,1.6], marlow:[.69,.34,1.6], ellis:[.48,.26,1.6],
  celine:[.65,.32,1.6], aster:[.6,.36,1.6], flora:[.64,.28,1.6],
  arden:[.66,.29,1.6], meridian:[.7,.26,1.6], linden:[.56,.29,1.6],
  wren:[.67,.27,1.6], axis:[-.83,.32,1.6], director:[-.79,.32,1.6], lumi:[-.81,.33,1.6],
};
const framingKeys = ['model', 'pillows', 'width', 'height', 'depth', 'ottoman', 'chaise'];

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

// Capture distance to the floor from below. Three height bands keep the feet
// crisp and spread the shadow progressively under raised cushions and shells.
function floorShadow(renderer, scene, model) {
  const bounds = new THREE.Box3().setFromObject(model,true);
  const center = bounds.getCenter(new THREE.Vector3());
  const span = Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z) + 1.1;
  const size = 512;
  const eye = new THREE.OrthographicCamera(-span/2,span/2,span/2,-span/2,.01,1.5);
  eye.position.set(center.x,-.1,center.z);
  eye.up.set(0,0,1);
  eye.lookAt(center.x,0,center.z);
  const target = new THREE.WebGLRenderTarget(size,size);
  const depth = new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    vertexShader:`varying float height;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        height=max(0.,p.y);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`varying float height;
      void main(){gl_FragColor=vec4(exp(-height*vec3(46.,7.,2.6)),1.);}`,
  });
  const pixels = new Uint8Array(size*size*4);
  const background = scene.background;
  const shadowEnabled = renderer.shadowMap.enabled;
  try {
    scene.overrideMaterial=depth;
    scene.background=new THREE.Color(0);
    renderer.shadowMap.enabled=false;
    renderer.setRenderTarget(target);
    renderer.render(scene,eye);
    renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
  } finally {
    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled=shadowEnabled;
    scene.overrideMaterial=null;
    scene.background=background;
    depth.dispose();
    target.dispose();
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const layer=canvas.cloneNode();
  const ctx=canvas.getContext('2d'), source=layer.getContext('2d');
  const mask=source.createImageData(size,size);
  for(const [channel,blur,opacity] of [[2,.135,.43],[1,.052,.38],[0,.009,.78]]){
    for(let i=0;i<pixels.length;i+=4) mask.data[i+3]=pixels[i+channel];
    source.putImageData(mask,0,0);
    ctx.filter='blur('+blur*size/span+'px)';
    ctx.globalAlpha=opacity;
    ctx.drawImage(layer,0,0);
  }
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(span,span),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(canvas),color:0x241c15,transparent:true,depthWrite:false,toneMapped:false,
  }));
  plane.rotation.x=-Math.PI/2;
  plane.position.set(center.x,-.002,center.z);
  return plane;
}

export function createStudio(container, onContextLost) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f9f9f8');
  const camera = new THREE.PerspectiveCamera(22, 1, .025, 60);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .96;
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
  scene.environmentIntensity = .43;
  scene.add(new THREE.HemisphereLight('#ffffff', '#b1a99e', .77));
  const key = new THREE.DirectionalLight('#fff5e8', 2.4);
  key.position.set(-4.5, 6, 3.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 12;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, far: 14 });
  key.shadow.normalBias = .009;
  key.shadow.bias = -.00013;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#f4f7ff', 1.53);
  fill.position.set(4.5, 4, -2.8);
  scene.add(fill);

  let ground;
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

  const effects = studioEffects(renderer,scene,camera,scheduleDraw);
  const clock = new THREE.Timer();
  clock.connect(document);

  // Retain the user's zoom ratio while the silhouette widens on rotation.
  const silhouette=[];
  let fitRadius=0;
  const eyeDir=new THREE.Vector3(), axisX=new THREE.Vector3(), axisY=new THREE.Vector3();
  function distanceFor(eye) {
    axisX.crossVectors(camera.up,eye).normalize();
    axisY.crossVectors(eye,axisX).normalize();
    const slope=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    const vertical=Math.max(.51,1-150/Math.max(1,container.clientHeight));
    let radius=controls.minDistance;
    for (const p of silhouette) {
      const extent=Math.max(Math.abs(p.dot(axisX))/(camera.aspect*.84),Math.abs(p.dot(axisY))/vertical);
      radius=Math.max(radius,p.dot(eye)+extent/slope);
    }
    return radius;
  }

  function animate(timestamp) {
    frame = 0;
    clock.update(timestamp);
    controls.update(Math.min(clock.getDelta(), .05));
    if (fitRadius) {
      eyeDir.subVectors(camera.position,controls.target).normalize();
      const nextRadius=distanceFor(eyeDir);
      if (Math.abs(nextRadius-fitRadius)>.0001) {
        const distance=controls.getDistance()*nextRadius/fitRadius;
        camera.position.copy(controls.target).addScaledVector(eyeDir,THREE.MathUtils.clamp(distance,controls.minDistance,controls.maxDistance));
        fitRadius=nextRadius;
      }
    }
    effects.render(timestamp);
    if (controls.autoRotate || effects.moving) scheduleDraw();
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
    const viewVector=view==='perspective' ? catalogueViews[config.model] : cameraAngles[view];
    const eye=new THREE.Vector3(...viewVector).normalize();
    silhouette.length=0;
    model.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const positions=mesh.geometry.attributes.position;
      const stride=Math.max(1,Math.ceil(positions.count/320));
      for(let i=0;i<positions.count;i+=stride) {
        silhouette.push(new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).sub(focus));
      }
    });
    fitRadius=distanceFor(eye);
    controls.enableDamping=false;
    controls.reset();
    controls.target.copy(focus);
    camera.position.copy(focus).addScaledVector(eye,fitRadius);
    controls.update(0);
    controls.enableDamping=true;
    scheduleDraw();
  }

  function resize() {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const aspect = width / height;
    const aspectChanged = Math.abs(camera.aspect - aspect) > .01 || Math.round(canvas.height / renderer.getPixelRatio()) !== height;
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
    if (reframe || ground?.userData.file !== file) {
      if (ground) {
        scene.remove(ground);
        disposeObject(ground);
      }
      ground=floorShadow(renderer,scene,model);
      ground.userData.file=file;
      scene.add(ground);
      fit();
    }
    scheduleDraw();
    return true;
  }

  function snapshot() {
    effects.render(performance.now());
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }

  return {
    apply,
    fit,
    snapshot,
    effects: effects.update,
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
      if (ground) disposeObject(ground);
      effects.dispose();
      environment.dispose();
      key.shadow.dispose();
      renderer.dispose();
      canvas.removeEventListener('webglcontextlost', markContextLost);
      canvas.remove();
    },
  };
}
