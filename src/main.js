import * as THREE from 'three';

// ---------- Сцена ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070d);
scene.fog = new THREE.FogExp2(0x05070d, 0.012);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// ---------- Свет ----------
scene.add(new THREE.HemisphereLight(0x223355, 0x0a0a12, 0.6));
const moon = new THREE.DirectionalLight(0x8899cc, 0.4);
moon.position.set(-30, 50, 20);
scene.add(moon);

// ---------- Земля (асфальт) ----------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ---------- Разметка парковки ----------
const lineMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa });
for (let i = -10; i <= 10; i++) {
  for (let j = -10; j <= 10; j++) {
    if (i % 2 === 0) continue;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 5), lineMat);
    line.position.set(i * 3, 0.01, j * 6);
    scene.add(line);
  }
}

// ---------- Фонари ----------
function makeLamp(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.2, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x333333 })
  );
  pole.position.y = 5;
  g.add(pole);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.3, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x222222 })
  );
  head.position.y = 10;
  g.add(head);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.35),
    new THREE.MeshBasicMaterial({ color: 0xffdd88 })
  );
  bulb.position.y = 9.7;
  g.add(bulb);

  const light = new THREE.PointLight(0xffcc66, 25, 30, 2);
  light.position.set(0, 9.5, 0);
  light.castShadow = true;
  g.add(light);

  g.position.set(x, 0, z);
  return g;
}

for (let x = -12; x <= 12; x += 8) {
  for (let z = -18; z <= 18; z += 12) {
    if (Math.random() < 0.5) scene.add(makeLamp(x, z));
  }
}

// ---------- Машина (заглушка в стиле шестёрки) ----------
const car = new THREE.Group();

const body = new THREE.Mesh(
  new THREE.BoxGeometry(2.0, 0.7, 4.4),
  new THREE.MeshStandardMaterial({ color: 0x8a8f2a, roughness: 0.5, metalness: 0.4 })
);
body.position.y = 0.75;
body.castShadow = true;
car.add(body);

const cabin = new THREE.Mesh(
  new THREE.BoxGeometry(1.8, 0.7, 2.2),
  new THREE.MeshStandardMaterial({ color: 0x6a6f1a, roughness: 0.6 })
);
cabin.position.set(0, 1.4, -0.2);
cabin.castShadow = true;
car.add(cabin);

const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12);
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
const wheelPositions = [
  [-1.05, 0.4, 1.4], [1.05, 0.4, 1.4],
  [-1.05, 0.4, -1.4], [1.05, 0.4, -1.4]
];
for (const [x, y, z] of wheelPositions) {
  const w = new THREE.Mesh(wheelGeo, wheelMat);
  w.rotation.z = Math.PI / 2;
  w.position.set(x, y, z);
  w.castShadow = true;
  car.add(w);
}

scene.add(car);

// ---------- Физика ----------
const carState = {
  pos: new THREE.Vector3(0, 0, 8),
  angle: 0,          // направление кузова
  velocity: new THREE.Vector3(),
  speed: 0,
  driftAngle: 0,
  steer: 0
};

const keys = {};
addEventListener('keydown', e => keys[e.code] = true);
addEventListener('keyup', e => keys[e.code] = false);

function resetCar() {
  carState.pos.set(0, 0, 8);
  carState.angle = 0;
  carState.velocity.set(0, 0, 0);
  carState.speed = 0;
  carState.driftAngle = 0;
}
addEventListener('keydown', e => { if (e.code === 'KeyR') resetCar(); });

// ---------- Снег ----------
const snowCount = 3000;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(snowCount * 3);
const snowVel = new Float32Array(snowCount);
for (let i = 0; i < snowCount; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 120;
  snowPos[i * 3 + 1] = Math.random() * 40;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
  snowVel[i] = 2 + Math.random() * 3;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snow = new THREE.Points(
  snowGeo,
  new THREE.PointsMaterial({ color: 0xffffff, size: 0.25, transparent: true, opacity: 0.85 })
);
scene.add(snow);

// ---------- Камера от третьего лица ----------
const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3(0, 6, 18);

// ---------- Цикл ----------
const clock = new THREE.Clock();

function updateCar(dt) {
  const accel = keys.KeyW ? 1 : keys.KeyS ? -0.6 : 0;
  const steerInput = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
  const handbrake = keys.Space;

  carState.steer += (steerInput - carState.steer) * Math.min(1, dt * 8);

  // тяга
  carState.speed += accel * 25 * dt;
  carState.speed *= (1 - dt * 0.8); // сопротивление
  carState.speed = THREE.MathUtils.clamp(carState.speed, -18, 35);

  // поворот
  const turnRate = carState.steer * 2.2 * dt * Math.min(1, Math.abs(carState.speed) / 8);
  if (carState.speed >= 0) carState.angle += turnRate;
  else carState.angle -= turnRate;

  // дрифт: ручник уменьшает сцепление и добавляет угловую скорость
  if (handbrake && Math.abs(carState.speed) > 5) {
    carState.driftAngle += carState.steer * 3 * dt;
    carState.speed *= (1 - dt * 0.4);
  } else {
    carState.driftAngle *= (1 - dt * 3);
  }
  carState.driftAngle = THREE.MathUtils.clamp(carState.driftAngle, -0.8, 0.8);

  // движение
  const dir = new THREE.Vector3(Math.sin(carState.angle), 0, Math.cos(carState.angle));
  carState.pos.addScaledVector(dir, carState.speed * dt);

  // границы
  carState.pos.x = THREE.MathUtils.clamp(carState.pos.x, -80, 80);
  carState.pos.z = THREE.MathUtils.clamp(carState.pos.z, -80, 80);

  // применяем к мешу
  car.position.copy(carState.pos);
  car.rotation.y = carState.angle + carState.driftAngle;
}

function updateCamera(dt) {
  const back = new THREE.Vector3(
    -Math.sin(carState.angle) * 9,
    6,
    -Math.cos(carState.angle) * 9
  );
  camTarget.set(
    carState.pos.x + back.x,
    6,
    carState.pos.z + back.z
  );
  camPos.lerp(camTarget, Math.min(1, dt * 3));
  camera.position.copy(camPos);
  camera.lookAt(carState.pos.x, 1.5, carState.pos.z);
}

function updateSnow(dt) {
  const arr = snowGeo.attributes.position.array;
  for (let i = 0; i < snowCount; i++) {
    arr[i * 3 + 1] -= snowVel[i] * dt;
    arr[i * 3] += Math.sin(performance.now() * 0.0005 + i) * 0.02;
    if (arr[i * 3 + 1] < 0) {
      arr[i * 3 + 1] = 40;
      arr[i * 3] = (Math.random() - 0.5) * 120;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 120;
    }
  }
  snowGeo.attributes.position.needsUpdate = true;
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  updateCar(dt);
  updateCamera(dt);
  updateSnow(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
