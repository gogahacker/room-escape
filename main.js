
import * as THREE from 'three';

// ======================================
// THE LAST ROOM — STAGE 1
// ======================================

const game = document.getElementById('game');
const hud = document.getElementById('hud');
const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');

const message = document.getElementById('message');
const objectLabel = document.getElementById('object-label');
const infoPanel = document.getElementById('info-panel');
const infoText = document.getElementById('info-text');
const inventoryLabel = document.getElementById('inventory');

let hasBrassKey = false;
let doorOpened = false;

let started = false;
let paused = false;
let running = false;
let lastTime = 0;
let frames = 0;
let fpsTime = 0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171513);
scene.fog = new THREE.Fog(0x171513, 7, 17);

const camera = new THREE.PerspectiveCamera(
  75,
  innerWidth / innerHeight,
  0.1,
  40
);

camera.position.set(0, 1.65, 3.8);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'low-power',
  alpha: false
});

renderer.setPixelRatio(
  Math.min(window.devicePixelRatio || 1, 1.35)
);

renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;

game.prepend(renderer.domElement);

// ======================================

function makeSurfaceTexture(kind, base, accent, repeatX, repeatY) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  if (kind === 'plaster') {
    for (let i = 0; i < 6000; i++) {
      const a = Math.random() * 0.1;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,230,195,${a})` : `rgba(20,12,8,${a})`;
      const s = Math.random() * 2.5 + 0.4;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, s, s);
    }
  } else {
    const plank = kind === 'floor' ? 64 : 128;
    for (let y = 0; y < 512; y += plank) {
      ctx.fillStyle = accent;
      ctx.fillRect(0, y, 512, 2);
      for (let i = 0; i < 140; i++) {
        const yy = y + Math.random() * plank;
        ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(235,190,135,.10)' : 'rgba(12,7,4,.13)';
        ctx.lineWidth = Math.random() * 2 + 0.4;
        const x = Math.random() * 512;
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x + 18 + Math.random() * 95, yy + (Math.random() - .5) * 3);
        ctx.stroke();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return texture;
}

// MATERIALS
// ======================================

const wallTexture = makeSurfaceTexture('plaster', '#51443a', '#3e332b', 2, 1);
const floorTexture = makeSurfaceTexture('floor', '#38271d', '#24180f', 3, 3);
const woodTexture = makeSurfaceTexture('wood', '#604027', '#382316', 2, 1);

const materials = {
  wall: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallTexture,
    roughness: 0.98
  }),
  floor: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorTexture,
    roughness: 0.9
  }),
  wood: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodTexture,
    roughness: 0.78
  }),
  darkWood: new THREE.MeshStandardMaterial({
    color: 0x302017,
    roughness: 0.8
  }),
  metal: new THREE.MeshStandardMaterial({
    color: 0x92734c,
    metalness: 0.7,
    roughness: 0.35
  }),
  fabric: new THREE.MeshStandardMaterial({
    color: 0x777064,
    roughness: 1
  }),
  black: new THREE.MeshStandardMaterial({
    color: 0x171411,
    roughness: 0.9
  })
};

// ======================================
// ROOM HELPERS
// ======================================

const colliders = [];
const interactables = [];

function box(name, x, y, z, sx, sy, sz, material, options = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    material
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = name;
  mesh.userData.interactive = options.interactive || false;
  mesh.userData.description = options.description || name;

  scene.add(mesh);

  if (options.collision !== false) {
    colliders.push({
      x: x,
      z: z,
      hx: sx / 2,
      hz: sz / 2
    });
  }

  if (options.interactive) {
    interactables.push(mesh);
  }

  return mesh;
}

function cylinder(x, y, z, radius, height, material) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 12),
    material
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// ======================================
// ROOM
// ======================================

function createRoom() {
  // Floor
  box('floor', 0, -0.15, 0, 10, 0.3, 10,
    materials.floor, { collision: false });

  // Ceiling
  box('ceiling', 0, 3.2, 0, 10, 0.25, 10,
    materials.darkWood, { collision: false });

  // Walls
  box('left wall', -5, 1.5, 0, 0.2, 3, 10,
    materials.wall);

  box('right wall', 5, 1.5, 0, 0.2, 3, 10,
    materials.wall);

  box('back wall', 0, 1.5, -5, 10, 3, 0.2,
    materials.wall);

  // Front wall with opening
  box('front left', -3.8, 1.5, 5, 2.4, 3, 0.2,
    materials.wall);

  box('front right', 3.8, 1.5, 5, 2.4, 3, 0.2,
    materials.wall);

  box('front top', 0, 2.55, 5, 5.2, 0.9, 0.2,
    materials.wall);

  // Door
  const door = box(
    'Закрытая дверь',
    0, 1.15, 4.92,
    2.7, 2.3, 0.12,
    materials.darkWood,
    {
      interactive: true,
      collision: false,
      description: 'Старая деревянная дверь. Она заперта.'
    }
  );

  // Door details
  box('door frame', -1.42, 1.15, 4.82,
    0.12, 2.5, 0.2, materials.wood,
    { collision: false });

  box('door frame', 1.42, 1.15, 4.82,
    0.12, 2.5, 0.2, materials.wood,
    { collision: false });

  cylinder(1.0, 1.05, 4.82, 0.07, 0.1,
    materials.metal).rotation.x = Math.PI / 2;

  // Table
  box('Стол', -2.6, 0.95, -1.0,
    2.0, 0.16, 1.0,
    materials.wood,
    {
      interactive: true,
      description: 'Старый письменный стол. В ящиках что-то может быть.'
    });

  for (const x of [-3.35, -1.85]) {
    for (const z of [-1.35, -0.65]) {
      box('table leg', x, 0.43, z,
        0.12, 0.9, 0.12, materials.darkWood);
    }
  }

  // Drawer
  box('Выдвижной ящик', -2.6, 0.75, -0.42,
    0.75, 0.28, 0.08,
    materials.darkWood,
    {
      interactive: true,
      description: 'Закрытый деревянный ящик.'
    });

  // Wardrobe
  box('Шкаф', 3.8, 1.25, -2.3,
    1.3, 2.5, 0.8,
    materials.darkWood,
    {
      interactive: true,
      description: 'Высокий старый шкаф. Дверцы закрыты.'
    });

  // Wardrobe handles
  cylinder(3.35, 1.3, -1.87, 0.035, 0.12,
    materials.metal).rotation.x = Math.PI / 2;

  // Bed
  box('Кровать', 2.6, 0.38, 1.5,
    2.4, 0.35, 1.6,
    materials.wood);

  box('Матрас', 2.6, 0.65, 1.5,
    2.25, 0.25, 1.45,
    materials.fabric);

  box('Подушка', 2.6, 0.83, 0.95,
    0.8, 0.15, 0.45,
    materials.fabric);

  // Shelves
  for (let i = 0; i < 3; i++) {
    box('Полка', -2.5, 1.1 + i * 0.65, -4.75,
      2.3, 0.12, 0.4,
      materials.wood);
  }

  // Books on shelves
  for (let i = 0; i < 5; i++) {
    box('Книга', -3.25 + i * 0.32,
      1.32, -4.65,
      0.22, 0.3 + (i % 2) * 0.12, 0.2,
      materials.fabric,
      { collision: false });
  }

  // Clock
  cylinder(-0.2, 2.15, -4.78, 0.42, 0.1,
    materials.darkWood).rotation.x = Math.PI / 2;

  cylinder(-0.2, 2.15, -4.71, 0.35, 0.04,
    materials.fabric).rotation.x = Math.PI / 2;

  // Picture
  box('Картина', 2.0, 2.0, -4.78,
    1.2, 0.9, 0.08,
    materials.darkWood,
    {
      interactive: true,
      collision: false,
      description: 'Старая картина. На ней изображены странные символы.'
    });

  box('Canvas', 2.0, 2.0, -4.72,
    1.0, 0.7, 0.025,
    new THREE.MeshStandardMaterial({
      color: 0x746044,
      roughness: 1
    }),
    { collision: false });

  // Small objects
  box('Шкатулка', -2.7, 1.12, -1.0,
    0.35, 0.22, 0.3,
    materials.metal,
    {
      interactive: true,
      collision: false,
      description: 'Небольшая металлическая шкатулка.'
    });

  box('Тумбочка', -3.8, 0.5, 2.1,
    0.8, 1.0, 0.8,
    materials.wood);

  // Decorative lamp
  cylinder(-2.6, 1.25, -1.0,
    0.1, 0.35, materials.metal);

  // Light source geometry
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffc77d })
  );

  bulb.position.set(0, 2.85, 0);
  scene.add(bulb);

  // Central light
  const mainLight = new THREE.PointLight(
    0xffc98c, 30, 13, 2
  );
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(512, 512);
  mainLight.position.set(0, 2.75, 0);
  scene.add(mainLight);

  // Secondary light
  const sideLight = new THREE.PointLight(
    0x8c9bb4, 9, 8, 2
  );
  sideLight.position.set(-3.5, 2.5, -3);
  scene.add(sideLight);

  // Ambient light
  scene.add(new THREE.HemisphereLight(0xc9d8e8, 0x39271b, 1.25));
  scene.add(new THREE.AmbientLight(0xb2a28b, 0.45));


  // Visual upgrade: room trim, beams, rug and furniture detailing
  for (const x of [-4.86, 4.86]) {
    box('wooden skirting', x, 0.16, 0, 0.07, 0.28, 9.5, materials.darkWood, { collision: false });
    box('wall trim', x, 1.35, 0, 0.06, 0.045, 9.5, materials.wood, { collision: false });
  }
  for (const z of [-4.84, 4.82]) {
    box('wooden skirting', 0, 0.16, z, 9.5, 0.28, 0.07, materials.darkWood, { collision: false });
  }
  for (const x of [-3.3, 0, 3.3]) {
    box('ceiling beam', x, 3.02, 0, 0.16, 0.18, 9.5, materials.darkWood, { collision: false });
  }
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x594337, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.012, 0.55);
  scene.add(rug);
  for (const x of [-0.62, 0.62]) {
    box('door upper inset', x, 1.55, 4.845, 0.9, 0.78, 0.035, materials.wood, { collision: false });
    box('door lower inset', x, 0.58, 4.845, 0.9, 0.58, 0.035, materials.wood, { collision: false });
  }
  box('bed headboard', 2.6, 1.0, 2.28, 2.45, 0.82, 0.16, materials.darkWood, { collision: false });
  box('bed blanket', 2.6, 0.81, 1.72, 2.15, 0.1, 0.92, materials.fabric, { collision: false });
  box('desk drawer trim', -2.6, 0.79, -0.43, 1.75, 0.07, 0.06, materials.wood, { collision: false });
  cylinder(0, 2.94, 0, 0.035, 0.34, materials.metal);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x98754e, roughness: 0.75, side: THREE.DoubleSide }));
  shade.position.set(0, 2.72, 0);
  scene.add(shade);
  const lampGlow = new THREE.PointLight(0xffbd78, 30, 10, 2);
  lampGlow.position.set(0, 2.55, 0);
  scene.add(lampGlow);

  return door;
}

const door = createRoom();

// ======================================
// PLAYER
// ======================================

const player = {
  x: 0,
  z: 3.8,
  yaw: 0,
  pitch: 0,
  speed: 2.2,
  radius: 0.28
};

const keys = {
  forward: 0,
  side: 0
};

function updateCamera() {
  camera.position.set(player.x, 1.65, player.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
}

function blocked(x, z) {
  const r = player.radius;

  if (x < -4.55 || x > 4.55 ||
      z < -4.55 || z > 4.55) {
    return true;
  }

  // Keep the doorway opening accessible
  if (z > 4.55 && (x < -1.35 || x > 1.35)) {
    return true;
  }

  for (const c of colliders) {
    const closestX = THREE.MathUtils.clamp(
      x, c.x - c.hx, c.x + c.hx
    );

    const closestZ = THREE.MathUtils.clamp(
      z, c.z - c.hz, c.z + c.hz
    );

    const dx = x - closestX;
    const dz = z - closestZ;

    if (dx * dx + dz * dz < r * r) {
      return true;
    }
  }

  return false;
}

function movePlayer(dt) {
  if (!started || paused) return;

  const forward = keys.forward;
  const side = keys.side;

  if (!forward && !side) return;

  const speed = player.speed * (running ? 1.7 : 1);

  const dx = (
    -Math.sin(player.yaw) * forward +
    Math.cos(player.yaw) * side
  ) * speed * dt;

  const dz = (
    -Math.cos(player.yaw) * forward -
    Math.sin(player.yaw) * side
  ) * speed * dt;

  if (!blocked(player.x + dx, player.z)) {
    player.x += dx;
  }

  if (!blocked(player.x, player.z + dz)) {
    player.z += dz;
  }

  // Exit zone
  if (player.z > 5.5) {
    player.z = 5.5;
    message.textContent = 'Ты вышел из комнаты!';
  }

  updateCamera();
}

// ======================================
// MOBILE JOYSTICK
// ======================================

const joystick = document.getElementById('joystick');
const stick = document.getElementById('stick');

let joyPointer = null;

function joystickMove(e) {
  const rect = joystick.getBoundingClientRect();

  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let dx = e.clientX - cx;
  let dy = e.clientY - cy;

  const max = rect.width * 0.34;
  const length = Math.hypot(dx, dy);

  if (length > max) {
    dx = dx / length * max;
    dy = dy / length * max;
  }

  stick.style.transform =
    `translate(${dx}px, ${dy}px)`;

  keys.side = dx / max;
  keys.forward = -dy / max;
}

joystick.addEventListener('pointerdown', e => {
  if (!started || paused) return;

  joyPointer = e.pointerId;
  joystick.setPointerCapture(e.pointerId);
  joystickMove(e);
});

joystick.addEventListener('pointermove', e => {
  if (e.pointerId === joyPointer) {
    joystickMove(e);
  }
});

function resetJoystick(e) {
  if (e.pointerId !== joyPointer) return;

  joyPointer = null;
  keys.forward = 0;
  keys.side = 0;
  stick.style.transform = 'translate(0,0)';
}

joystick.addEventListener('pointerup', resetJoystick);
joystick.addEventListener('pointercancel', resetJoystick);

// ======================================
// CAMERA TOUCH CONTROL
// ======================================

const lookPointers = new Map();

renderer.domElement.addEventListener('pointerdown', e => {
  if (!started || paused || joyPointer === e.pointerId) return;

  lookPointers.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY
  });

  renderer.domElement.setPointerCapture(e.pointerId);
});

renderer.domElement.addEventListener('pointermove', e => {
  if (!lookPointers.has(e.pointerId) || paused) return;

  const previous = lookPointers.get(e.pointerId);

  const dx = e.clientX - previous.x;
  const dy = e.clientY - previous.y;

  player.yaw -= dx * 0.004;
  player.pitch -= dy * 0.0035;

  player.pitch = THREE.MathUtils.clamp(
    player.pitch, -1.35, 1.35
  );

  lookPointers.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY
  });

  updateCamera();
});

function clearLook(e) {
  lookPointers.delete(e.pointerId);
}

renderer.domElement.addEventListener('pointerup', clearLook);
renderer.domElement.addEventListener('pointercancel', clearLook);

// ======================================
// RUN BUTTON
// ======================================

const runButton = document.getElementById('run-button');

runButton.addEventListener('pointerdown', e => {
  e.preventDefault();
  running = true;
  runButton.style.background = '#806344';
});

function stopRun() {
  running = false;
  runButton.style.background = '';
}

runButton.addEventListener('pointerup', stopRun);
runButton.addEventListener('pointercancel', stopRun);
runButton.addEventListener('pointerleave', stopRun);

// ======================================
// INTERACTION
// ======================================

const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);

let targetObject = null;

function findTarget() {
  raycaster.setFromCamera(center, camera);

  const hits = raycaster.intersectObjects(
    interactables, false
  );

  targetObject = null;

  if (hits.length && hits[0].distance < 3.2) {
    targetObject = hits[0].object;

    objectLabel.textContent =
      'Нажми «ОСМОТРЕТЬ» — ' +
      targetObject.name;

    return;
  }

  objectLabel.textContent = '';
}

function interact() {
  if (!targetObject || paused || !infoPanel.classList.contains('hidden')) return;

  if (targetObject.name === 'Выдвижной ящик') {
    if (!hasBrassKey) {
      hasBrassKey = true;
      inventoryLabel.textContent = 'ИНВЕНТАРЬ: 🗝 латунный ключ';
      message.textContent = 'Найден латунный ключ';
      infoText.textContent = 'Внутри ящика лежал старый латунный ключ. Забираю его. Возможно, он подходит к двери.';
    } else {
      infoText.textContent = 'Пустой ящик. Здесь больше ничего нет.';
    }
  } else if (targetObject.name === 'Закрытая дверь') {
    if (!hasBrassKey) {
      message.textContent = 'Дверь заперта';
      infoText.textContent = 'На замке необычная скважина. Нужен ключ. Стоит внимательно осмотреть стол и его ящики.';
    } else if (!doorOpened) {
      doorOpened = true;
      door.rotation.y = -Math.PI / 2;
      message.textContent = 'Дверь открыта';
      infoText.textContent = 'Ключ подошёл. Дверь медленно открывается... Ты нашёл выход из THE LAST ROOM. Но что ждёт за порогом?';
    } else {
      infoText.textContent = 'Дверь открыта. Путь наружу свободен.';
    }
  } else {
    infoText.textContent = targetObject.userData.description;
  }

  infoPanel.classList.remove('hidden');
}

document.getElementById('interact-button')
  .addEventListener('click', interact);

document.getElementById('close-info')
  .addEventListener('click', () => {
    infoPanel.classList.add('hidden');
  });

// ======================================
// PAUSE
// ======================================

function pauseGame() {
  if (!started) return;

  paused = true;
  pauseScreen.classList.remove('hidden');
  lookPointers.clear();
  keys.forward = 0;
  keys.side = 0;
  stopRun();
}

function resumeGame() {
  paused = false;
  pauseScreen.classList.add('hidden');
}

document.getElementById('pause-button')
  .addEventListener('click', pauseGame);

document.getElementById('resume-button')
  .addEventListener('click', resumeGame);

document.getElementById('restart-button')
  .addEventListener('click', () => {
    location.reload();
  });

// ======================================
// START
// ======================================

document.getElementById('start-button')
  .addEventListener('click', () => {
    started = true;
    paused = false;

    startScreen.classList.add('hidden');
    hud.classList.remove('hidden');

    updateCamera();
  });

// ======================================
// RESIZE
// ======================================

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, 1.5)
  );

  renderer.setSize(innerWidth, innerHeight);
}

window.addEventListener('resize', resize);

// ======================================
// GAME LOOP
// ======================================

function animate(time) {
  requestAnimationFrame(animate);

  const dt = Math.min(
    (time - lastTime) / 1000 || 0,
    0.05
  );

  lastTime = time;

  if (started && !paused) {
    movePlayer(dt);
    findTarget();
  }

  renderer.render(scene, camera);

  frames++;

  if (time - fpsTime > 1000) {
    document.getElementById('fps').textContent =
      frames + ' FPS';

    frames = 0;
    fpsTime = time;
  }
}

updateCamera();
window.__gameBooted = true;
requestAnimationFrame(animate);
