import * as THREE from 'three';
import { OrbitControls } from './assets/three/OrbitControls.js';
import { GLTFLoader } from './assets/three/loaders/GLTFLoader.js';
import { clamp, RAD, signedAngle } from './solar.js';
import { baseAzimuth, panelElevation } from './tracker.js';

const cube = new THREE.BoxGeometry(1, 1, 1);
const materials = new Map();
const standard = color => {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .83 }));
  return materials.get(color);
};

function box(parent, color, x, y, z, w, h, d, cast = true) {
  const mesh = new THREE.Mesh(cube, typeof color === 'string' ? standard(color) : color);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeTerrain(scene) {
  const random = randomGenerator(812);
  const turf = ['#7d9a53', '#76924d', '#83a157', '#86a561', '#71904a', '#91ab60'];
  const path = ['#a69d82', '#b6aa8e', '#bdb196', '#c5b99c', '#a79d86'];
  const earth = ['#6a5542', '#7b624c', '#80634b', '#745b45', '#917253', '#685442'];
  const terrain = new THREE.Group();
  const tiles = [];
  for (let x = -10; x <= 10; x++) {
    for (let z = -7; z <= 7; z++) {
      if ((Math.abs(x) === 10 && Math.abs(z) >= 6) || (Math.abs(x) >= 9 && Math.abs(z) === 7)) continue;
      const paved = (Math.abs(x) <= 3 && Math.abs(z) <= 3) || (Math.abs(x) <= 1 && z >= 4);
      const colors = paved ? path : turf;
      const edge = Math.abs(x) > 7 || Math.abs(z) > 5;
      const rise = edge && !paved ? (Math.abs(x * 3 + z * 5) % 4 === 0 ? .24 : 0) : 0;
      const bottom = -1.55 + (edge ? .25 : 0);
      const capHeight = .26;
      const capBottom = rise - capHeight;
      tiles.push([x, (bottom + capBottom) / 2, z, 1, capBottom - bottom, 1, earth[Math.floor(random() * earth.length)]]);
      tiles.push([x, rise - capHeight / 2, z, 1, capHeight, 1, colors[Math.floor(random() * colors.length)]]);
      if (!paved && !edge && random() > .91) {
        const stems = random() > .5 ? '#bfd071' : '#b0c467';
        for (let stem = -1; stem <= 1; stem++) {
          const height = .13 + random() * .22;
          tiles.push([x + stem * .12, height / 2 + rise, z + stem * .065, .065, height, .065, stems]);
        }
      }
    }
  }
  const blocks = new THREE.InstancedMesh(cube, standard('#ffffff'), tiles.length);
  const transform = new THREE.Object3D();
  tiles.forEach(([x, y, z, w, h, d, color], index) => {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    blocks.setMatrixAt(index, transform.matrix);
    blocks.setColorAt(index, new THREE.Color(color));
  });
  blocks.receiveShadow = true;
  terrain.add(blocks);
  scene.add(terrain);

  function tree(x, z, size) {
    const canopy = ['#6a8b40', '#779b4a', '#8dab51', '#587e3d', '#98b153'];
    const group = new THREE.Group();
    group.position.set(x, .06, z);
    group.scale.setScalar(size);
    terrain.add(group);
    box(group, '#72513c', 0, 1.05, 0, .52, 2.1, .52);
    box(group, '#a27c50', .18, 1.04, .24, .11, 1.99, .06);
    for (let y = 0; y < 3; y++) {
      for (let cx = -1; cx <= 1; cx++) {
        for (let cz = -1; cz <= 1; cz++) {
          if (Math.abs(cx) + Math.abs(cz) === 2 && (y > 0 || random() > .4)) continue;
          if (y === 2 && Math.abs(cx) + Math.abs(cz) > 0) continue;
          box(group, canopy[Math.floor(random() * canopy.length)], cx * .72, 2.02 + y * .63, cz * .72, .72, .63, .72);
        }
      }
    }
  }
  tree(-8, -4, 1.14);
  tree(-6, -6, .82);
  tree(8, -5, 1.09);
  tree(9, -2, .73);
  tree(-8, 3, .74);
  for (const [x, z] of [[-5,3],[-4,-5],[5,1],[7,5],[-7,5],[5,-5],[7,-3]]) {
    box(terrain, '#b8bd9c', x, .19, z, .82, .38, .6);
    box(terrain, '#cbc9ac', x - .26, .32, z - .13, .48, .27, .38);
  }
  for (const [x, z] of [[-4,5],[4,4],[5,-3],[-6,-1]]) {
    for (const [dx, dz, height] of [[0,0,.34],[.38,.23,.24],[-.25,.38,.28]]) {
      box(terrain, '#65964b', x + dx, height / 2, z + dz, .075, height, .075);
      box(terrain, '#ecd376', x + dx, height, z + dz, .17, .14, .17);
    }
  }

  box(terrain, '#49525a', 0, .16, 0, 4.4, .32, 4.4);
  box(terrain, '#79868a', 0, .42, 0, 3.86, .22, 3.86);
  for (const x of [-1.59, 1.59]) for (const z of [-1.59, 1.59]) {
    box(terrain, '#a9b7b5', x, .55, z, .22, .065, .22);
  }
  for (let mark = -1; mark <= 1; mark++) {
    box(terrain, '#e0a947', mark * .19, .42, 1.938, .1, .10, .02);
  }
}

function marker(text, tint, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  context.beginPath();
  context.roundRect(22, 22, 84, 84, 18);
  context.fillStyle = '#16263bd9';
  context.fill();
  context.lineWidth = 3;
  context.strokeStyle = '#e3f8ed58';
  context.stroke();
  context.font = 'bold 52px system-ui';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = tint;
  context.fillText(text, 64, 63);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  sprite.scale.set(size, size, 1);
  return sprite;
}

function makeClouds(scene) {
  const clouds = new THREE.Group();
  const cloud = new THREE.MeshBasicMaterial({ color: '#e2f5ee', transparent: true, opacity: .51 });
  const underside = new THREE.MeshBasicMaterial({ color: '#bad9d9', transparent: true, opacity: .5 });
  for (const [x,y,z,scale] of [[-15,8,-12,1],[14,10,-14,1.25],[-20,13,-19,.7],[5,13,-19,.72]]) {
    const group = new THREE.Group();
    group.position.set(x,y,z);
    group.scale.setScalar(scale);
    box(group, cloud, 0, 0, 0, 5, .48, 1.45, false);
    box(group, cloud, -.56, .45, -.15, 2.78, .45, 1.18, false);
    box(group, underside, .77, -.32, .12, 3.95, .17, 1.19, false);
    clouds.add(group);
  }
  scene.add(clouds);
  return clouds;
}

function makeStars(scene) {
  const random = randomGenerator(719);
  const points = [];
  for (let index = 0; index < 160; index++) {
    const angle = random() * Math.PI * 2;
    const height = 5 + random() * 50;
    points.push(Math.sin(angle) * 49, height, Math.cos(angle) * 49);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#e7f0ff', size: .12, sizeAttenuation: true }));
  scene.add(stars);
  return stars;
}

function makeSun(scene) {
  const sun = new THREE.Group();
  const core = new THREE.MeshBasicMaterial({ color: '#ffeb95' });
  const rim = new THREE.MeshBasicMaterial({ color: '#ffc751' });
  for (const [x,y,w,h,color] of [[0,0,1.46,1.30,core],[0,0,1.12,1.66,core],[0,0,1.62,1.03,core],[-.99,0,.24,.102,rim],[.99,0,.24,.102,rim],[0,1.02,.10,.24,rim],[0,-1.02,.10,.24,rim],[-.86,.83,.14,.14,rim],[.86,.83,.14,.14,rim],[-.86,-.83,.14,.14,rim],[.86,-.83,.14,.14,rim]]) {
    box(sun, color, x, y, 0, w, h, .045, false);
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const halo = context.createRadialGradient(64,64,12,64,64,64);
  halo.addColorStop(0, '#ffcb4890');
  halo.addColorStop(.5, '#ffdc4f44');
  halo.addColorStop(1, '#ffe27300');
  context.fillStyle = halo;
  context.fillRect(0,0,128,128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  glow.position.z = -.08;
  glow.scale.set(4.9,4.9,1);
  sun.add(glow);
  scene.add(sun);
  return sun;
}

async function loadPrototype(scene) {
  const url = new URL('./assets/cad/solaris-montado.glb', import.meta.url).href;
  const { scene: model } = await new GLTFLoader().loadAsync(url);
  const yaw = model.getObjectByName('SolarisAzimuth');
  const pitch = model.getObjectByName('SolarisElevation');
  if (!yaw || !pitch || pitch.parent !== yaw) {
    throw new Error('O modelo Solaris precisa dos dois eixos de rotação.');
  }
  model.position.y = .54;
  model.traverse(obj => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  scene.add(model);
  return { yaw, pitch };
}

const direction = (azimuth, elevation, radius = 1) => {
  const az = azimuth * RAD;
  const el = elevation * RAD;
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(radius);
};

export async function createWorld(container, northArrow, ready) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(43, 1, .2, 130);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 12;
  controls.maxDistance = 57;
  controls.maxPolarAngle = Math.PI * .54;
  const fit = () => container.clientWidth < 520;
  let dirty = true;
  function home() {
    camera.position.set(...(fit() ? [17, 17, 31] : [13.7, 12.7, 25]));
    controls.target.set(0, fit() ? 3.15 : 3.9, 0);
    controls.update();
    dirty = true;
  }
  home();
  const resize = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = container;
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
    dirty = true;
  });
  resize.observe(container);
  makeTerrain(scene);
  const clouds = makeClouds(scene);
  const stars = makeStars(scene);
  const sunlight = makeSun(scene);
  const ambient = new THREE.HemisphereLight('#c1e0f6', '#a99367', 1.9);
  scene.add(ambient);
  const sunLight = new THREE.DirectionalLight('#fff0c8', 2.45);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  Object.assign(sunLight.shadow.camera, {left: -13, right: 13, top: 12, bottom: -12, near: .5, far: 70});
  sunLight.shadow.normalBias = .08;
  sunLight.shadow.bias = -.0002;
  scene.add(sunLight);
  const fill = new THREE.DirectionalLight('#c4dfff', .33);
  fill.position.set(-8, 15, 11);
  scene.add(fill);

  for (const [letter, x, z] of [['N',0,-8.6],['L',11.2,0],['S',0,8.6],['O',-11.2,0]]) {
    const sign = marker(letter, letter === 'N' ? '#b8f2e9' : '#f1f8fd', 1.4);
    sign.position.set(x, .36, z);
    scene.add(sign);
  }
  const arcMaterial = new THREE.LineDashedMaterial({ color: '#fff6d3', dashSize: .28, gapSize: .26, opacity: .69, transparent: true });
  const arc = new THREE.Line(new THREE.BufferGeometry(), arcMaterial);
  scene.add(arc);
  function setTrack(positions) {
    arc.geometry.dispose();
    arc.geometry = new THREE.BufferGeometry().setFromPoints(positions.map(data => direction(data.azimuth, Math.max(0, data.elevation), 13.1).add(new THREE.Vector3(0,.3,0))));
    arc.computeLineDistances();
  }
  let nextBase = 0;
  let nextPitch = -Math.PI / 4;
  let currentBase = nextBase;
  let currentPitch = nextPitch;
  let prototype;
  let azSun = 0;
  let elevationSun = 30;
  let renderedAz = NaN;
  let renderedElevation = NaN;
  function setSun(sun, track) {
    if (track || Math.abs(renderedAz - sun.azimuth) > .04 || Math.abs(renderedElevation - sun.elevation) > .04 || sun.above !== sunlight.visible) dirty = true;
    azSun = sun.azimuth;
    elevationSun = sun.elevation;
    if (track) setTrack(track);
    sunlight.visible = sun.above;
    sunlight.position.copy(direction(sun.azimuth, Math.max(-.2, sun.elevation), 13.1));
    sunlight.position.y += .3;
    sunLight.position.copy(direction(sun.azimuth, Math.max(3, sun.elevation), 34));
    const day = clamp((sun.elevation + 6) / 13, 0, 1);
    ambient.intensity = .58 + 1.35 * day;
    ambient.color.set(day > .45 ? '#c9e6fa' : '#6f8ed2');
    ambient.groundColor.set(day > .45 ? '#b9a47b' : '#555280');
    sunLight.intensity = sun.above ? .83 + 1.52 * day : 0;
    sunLight.color.set(day > .84 ? '#fff0ce' : '#ffb27d');
    fill.intensity = .38;
    clouds.visible = sun.elevation > -10;
    stars.visible = sun.elevation <= -5;
    arcMaterial.opacity = sun.elevation > -6 ? .71 : .31;
  }
  function setTracker(angles) {
    nextBase = -baseAzimuth(angles.base) * RAD;
    nextPitch = (panelElevation(angles.vertical) - 90) * RAD;
  }
  function zoom(factor) {
    const offset = camera.position.clone().sub(controls.target);
    offset.setLength(clamp(offset.length() * factor, controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(offset);
    controls.update();
    dirty = true;
  }
  function aimAtSun() {
    const position = direction(azSun, Math.max(12, elevationSun * .33), fit() ? 35 : 30);
    position.x *= -1;
    position.z *= -1;
    camera.position.copy(position).add(new THREE.Vector3(0, 6, 0));
    controls.target.set(0, 5.1, 0);
    controls.update();
    dirty = true;
  }
  function handleKeyboard(event) {
    const directionByKey = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 };
    if (event.key === '+' || event.key === '=') zoom(.84);
    else if (event.key === '-') zoom(1.19);
    else if (event.key in directionByKey) {
      const orbit = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') orbit.theta += .14 * directionByKey[event.key];
      else orbit.phi = clamp(orbit.phi - .11 * directionByKey[event.key], .08, controls.maxPolarAngle);
      camera.position.setFromSpherical(orbit).add(controls.target);
      controls.update();
      dirty = true;
    } else return;
    event.preventDefault();
  }
  container.addEventListener('keydown', handleKeyboard);
  let prev = performance.now();
  controls.addEventListener('change', () => { dirty = true; });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setAnimationLoop(time => {
    const alpha = reducedMotion ? 1 : 1 - Math.exp(-Math.min(80, time - prev) / 125);
    prev = time;
    controls.update();
    const baseDelta = signedAngle((nextBase - currentBase) / RAD) * RAD;
    const pitchDelta = nextPitch - currentPitch;
    if (!dirty && !(prototype && (Math.abs(baseDelta) > .0007 || Math.abs(pitchDelta) > .0007))) return;
    dirty = false;
    renderedAz = azSun;
    renderedElevation = elevationSun;
    sunlight.quaternion.copy(camera.quaternion);
    northArrow.style.transform = `rotate(${controls.getAzimuthalAngle() / RAD}deg)`;
    if (prototype) {
      currentBase += baseDelta * alpha;
      currentPitch += pitchDelta * alpha;
      prototype.yaw.rotation.y = currentBase;
      prototype.pitch.rotation.x = currentPitch;
    }
    renderer.render(scene, camera);
  });
  loadPrototype(scene).then(result => {
    prototype = result;
    dirty = true;
    ready();
  }, error => ready(error));
  return { setSun, setTracker, home, zoom, aimAtSun };
}
