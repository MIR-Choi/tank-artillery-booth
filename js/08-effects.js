// ================================================================
// 8. 연출
// ================================================================
let particles = [];
let floaters = [];       // 떠오르는 글자 (데미지 숫자 등)
let shakeTime = 0, shakeTotal = 0, shakePower = 0;
let flashTime = 0;
const SLOW_MO_TIME = 0.9;   // 라운드를 끝내는 격파 순간 느려지는 시간 (실제 초)
const SLOW_MO_SPEED = 0.3;  // 그동안 게임 속도
let slowMoTime = 0;
// 타격감: 맞는 순간 잠깐 멈춤(히트 스톱), 화면이 한쪽으로 툭 밀렸다 돌아옴(킥), 맞은 자리에 번쩍이는 충격선
let hitStop = 0;
let kickX = 0, kickY = 0;
let impacts = [];
function hitPause(sec) {
  hitStop = Math.max(hitStop, sec);
}
function camKick(dx, dy) {
  if (!CONFIG.screenShake) return;
  kickX = clamp(kickX + dx, -24, 24);
  kickY = clamp(kickY + dy, -24, 24);
}
function addImpact(x, y, size) {
  impacts.push({ x: x, y: y, size: size, t: 0, rot: rand(0, Math.PI * 2) });
}
const IMPACT_TIME = 0.18;
function updateKick(dt) {
  const d = Math.exp(-dt * 11);
  kickX = kickX * d;
  kickY = kickY * d;
  for (let i = impacts.length - 1; i >= 0; i--) {
    impacts[i].t = impacts[i].t + dt;
    if (impacts[i].t > IMPACT_TIME) impacts.splice(i, 1);
  }
}

// glow = true면 빛나는 불꽃 (겹칠수록 밝아지게 그림)
function addParticle(x, y, vx, vy, life, size, color, gravity, glow) {
  if (particles.length > 600) return;
  particles.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, size: size, color: color, gravity: gravity, glow: glow === true });
}

// 연기: 점점 커지면서 옅어짐
function addSmoke(x, y, vx, vy, life, size, color) {
  if (particles.length > 600) return;
  particles.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, size: size, color: color, gravity: 0, glow: false, smoke: true });
}
// 흙덩이: 빙글빙글 돌며 날아가는 네모 조각
function addChunk(x, y, vx, vy, life, size, color) {
  if (particles.length > 600) return;
  particles.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, size: size, color: color, gravity: CONFIG.gravity, glow: false,
    chunk: true, rot: rand(0, 6), spin: rand(-14, 14) });
}

// 불덩이: 하얗게 뜨겁다가 노랑 → 주황 → 빨강으로 식으며 커지고 위로 떠오름
function addFire(x, y, vx, vy, life, size) {
  if (particles.length > 600) return;
  particles.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, size: size, color: "", gravity: -60, glow: false, fire: true });   // 그릴 때 "screen" 섞기 (겹쳐도 하얗게 타지 않음)
}
// 불꽃 줄기: 날아가는 방향으로 길게 늘어진 빛나는 선
function addSpark(x, y, vx, vy, life) {
  if (particles.length > 600) return;
  particles.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, size: 1.6, color: "", gravity: CONFIG.gravity * 0.6, glow: true, spark: true });
}

// 폭발 충격파 고리와 번쩍이는 빛
let rings = [];
function addBlast(x, y, radius) {
  rings.push({ x: x, y: y, r: radius, t: 0 });
}
const RING_TIME = 0.5;
function updateParticles(dt) {
  for (let i = rings.length - 1; i >= 0; i--) {
    rings[i].t = rings[i].t + dt;
    if (rings[i].t > RING_TIME) rings.splice(i, 1);
  }
  for (let i = fadingTrails.length - 1; i >= 0; i--) {
    fadingTrails[i].t = fadingTrails[i].t - dt;
    if (fadingTrails[i].t <= 0) fadingTrails.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life = p.life - dt;
    if (p.life <= 0) {
      // 최적화: 가운데에서 지우면(splice) 뒤가 전부 당겨지므로, 맨 끝 것을 이 자리로 옮기고 끝을 지움
      particles[i] = particles[particles.length - 1];
      particles.pop();
      continue;
    }
    p.vy = p.vy + p.gravity * dt;
    p.x = p.x + p.vx * dt;
    p.y = p.y + p.vy * dt;
    if (p.fire) {                                        // 불덩이는 빨리 느려짐
      p.vx = p.vx * (1 - dt * 3);
      p.vy = p.vy * (1 - dt * 3);
    }
    if (p.smoke) {                                       // 연기는 천천히 멈추며 바람에 밀림
      p.vx = p.vx * (1 - dt * 1.5) + wind * 0.12 * dt;
      p.vy = p.vy * (1 - dt * 1.5) - 6 * dt;
    }
    if (p.chunk) p.rot = p.rot + p.spin * dt;
    if (p.gravity > 0 && p.x >= 0 && p.x <= WORLD_W && p.y > groundY(p.x)) {
      p.y = groundY(p.x);
      p.vx = p.vx * 0.5;
      p.vy = -p.vy * 0.3;
    }
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    floaters[i].t = floaters[i].t + dt;
    if (floaters[i].t > 1.6) floaters.splice(i, 1);
  }
}
// 부서진 탱크에서 연기가 피어오름 (1초에 약 18개). 체력이 적은 탱크도 조금씩 연기가 남
function updateWreckSmoke(t, dt) {
  // 살아 있는 탱크: 뒤쪽 배기구에서 가끔 퐁퐁 (움직이는 차례면 더 자주)
  if (!t.dead && t.noBar !== true && Math.random() < dt * (t === turnTank && phase === "aim" ? 4 : 1.2)) {
    const bx = t.x - t.facing * 28 * t.scale, by = t.y - 25 * t.scale;
    addSmoke(bx, by, -t.facing * rand(10, 25), rand(-25, -10), rand(0.6, 1.0), rand(2.5, 4.5), "rgba(140, 140, 155, 0.3)");
  }
  if (t.dead && Math.random() < dt * 18) {
    addSmoke(t.x + rand(-10, 10), t.y - 20, rand(-10, 10), rand(-60, -30), rand(1.0, 1.8), rand(6, 12), "rgba(45, 45, 52, 0.55)");
  } else if (!t.dead && t.hp / t.maxHP < 0.35 && Math.random() < dt * 7) {
    addSmoke(t.x + rand(-8, 8) * t.scale, t.y - 26 * t.scale, rand(-6, 6), rand(-45, -25), rand(0.8, 1.3), rand(4, 8), "rgba(80, 80, 90, 0.45)");
    if (Math.random() < 0.25) addParticle(t.x + rand(-8, 8), t.y - 26 * t.scale, rand(-20, 20), rand(-70, -30), 0.4, 2.5, "#ff9f1c", 0, true);
  }
}

// ----- 바람에 날리는 것 (반딧불·모래·눈·불씨). 화면 좌표, 바람 방향과 세기가 눈에 보이게 -----
const AMBIENT_COUNT = 46;
let ambient = [];
let ambientKind = "";
function resetAmbient(kind) {
  ambientKind = kind;
  ambient = [];
  for (let i = 0; i < AMBIENT_COUNT; i++) {
    ambient.push({ x: rand(0, SCREEN_W), y: rand(100, SCREEN_H), d: rand(0.5, 1.3), ph: rand(0, 6.3), life: rand(0, 1) });
  }
}
function updateAmbient(dt, kind) {
  if (kind !== ambientKind) resetAmbient(kind);
  const now = performance.now() / 1000;
  for (let i = 0; i < ambient.length; i++) {
    const a = ambient[i];
    let vx = wind * 0.9 * a.d, vy = 0;
    if (kind === "snow")    { vx = vx + Math.sin(now + a.ph) * 12; vy = 35 * a.d + 10; }
    if (kind === "ember")   { vx = vx + Math.sin(now * 1.7 + a.ph) * 10; vy = -30 * a.d - 8; }
    if (kind === "dust")    { vx = vx * 1.6 + 12 * a.d; vy = Math.sin(now * 2 + a.ph) * 8; }
    if (kind === "firefly") { vx = vx * 0.5 + Math.sin(now * 0.8 + a.ph) * 18; vy = Math.cos(now * 0.6 + a.ph * 1.3) * 14; }
    a.x = a.x + vx * dt;
    a.y = a.y + vy * dt;
    a.life = a.life + dt * 0.15;
    if (a.x < -20) a.x = a.x + SCREEN_W + 40;
    if (a.x > SCREEN_W + 20) a.x = a.x - SCREEN_W - 40;
    if (a.y > SCREEN_H + 10) a.y = 90;
    if (a.y < 90) a.y = SCREEN_H + 5;
  }
}

// 바람 줄기: 바람 방향으로 휙 지나가는 가는 선 (화면 좌표). 바람이 셀수록 많고 빠르고 길게
let windStreaks = [];
let windSpawn = 0;
function updateWindStreaks(dt) {
  const strength = clamp(Math.abs(wind) / CONFIG.windMax, 0, 1.6);    // 폭풍 라운드는 1보다 커짐
  const dir = wind >= 0 ? 1 : -1;
  if (strength > 0.08) {
    // 한꺼번에 몰아쳤다 잦아드는 느낌 (돌풍)
    const gust = 0.55 + 0.45 * Math.sin(performance.now() / 1000 * 0.9);
    windSpawn = windSpawn + dt * strength * 22 * gust;
    while (windSpawn >= 1) {
      windSpawn = windSpawn - 1;
      const life = rand(0.7, 1.3);
      windStreaks.push({
        x: dir > 0 ? rand(-200, SCREEN_W * 0.8) : rand(SCREEN_W * 0.2, SCREEN_W + 200),
        y: rand(120, SCREEN_H - 120),
        len: rand(60, 140) * (0.6 + strength * 0.6),
        speed: dir * rand(500, 800) * (0.5 + strength * 0.6),
        amp: rand(3, 9), freq: rand(0.015, 0.03), ph: rand(0, 6.3),
        life: life, maxLife: life
      });
    }
  }
  for (let i = windStreaks.length - 1; i >= 0; i--) {
    const s = windStreaks[i];
    s.x = s.x + s.speed * dt;
    s.life = s.life - dt;
    if (s.life <= 0) windStreaks.splice(i, 1);
  }
}

// 골짜기 안개 (라운드마다 낮은 곳을 찾아 깔아 둠)
let mists = [];
function makeMists() {
  mists = [];
  for (let x = 160; x <= WORLD_W - 160; x += 130) {
    const around = (groundY(x - 220) + groundY(x + 220)) / 2;
    if (groundY(x) < around + 18) continue;                  // 주변보다 충분히 낮은 곳만
    mists.push({ x: x + rand(-30, 30), y: groundY(x) - 14, w: rand(260, 420), ph: rand(0, 6.3) });
  }
}

// 화산섬: 분화구 가장 낮은 곳 (땅이 파여도 다시 찾음)
function volcanoCrater() {
  if (terrainFeature === null || terrainFeature.kind !== "volcano") return null;
  let best = Math.round(terrainFeature.x);
  for (let x = Math.round(terrainFeature.x - WORLD_W * 0.04); x <= terrainFeature.x + WORLD_W * 0.04; x += 3) {
    if (groundY(x) > groundY(best)) best = x;
  }
  return { x: best, y: groundY(best) };
}
// 화산섬: 분화구에서 연기 기둥과 불씨가 올라감
function updateMapFeature(dt) {
  const b = volcanoCrater();
  if (b === null) return;
  if (Math.random() < dt * 9) addSmoke(b.x + rand(-14, 14), b.y - 8, rand(-8, 8) + wind * 0.1, rand(-55, -30), rand(2.2, 3.4), rand(10, 18), "rgba(60, 50, 52, 0.4)");
  if (Math.random() < dt * 6) addParticle(b.x + rand(-12, 12), b.y - 4, rand(-25, 25), rand(-160, -80), rand(0.7, 1.3), rand(1.5, 3), "#ffb04d", CONFIG.gravity * 0.25, true);
}

// 결과 화면 색종이 (1초에 약 30개, 지금 보이는 하늘 위쪽에서)
function updateConfetti(dt) {
  if (Math.random() < dt * 34 && confetti.length < 220) {   // 빙글빙글 돌며 팔랑팔랑 떨어지는 종이 조각 (그리기는 15-events.js)
    const wx = cam.x + rand(-SCREEN_W / 2, SCREEN_W / 2) / cam.zoom;
    const topY = SCREEN_H - SCREEN_H / cam.zoom - 20;      // 화면 맨 위의 월드 y
    confetti.push({ x: wx, y: topY, vy: rand(50, 90), t: rand(0, 6), sway: rand(20, 45), swayF: rand(1.5, 3),
      rot: rand(0, 6), spin: rand(-4, 4), flip: rand(0, 6), flipF: rand(5, 10), w: rand(5, 8), h: rand(3, 4.5),
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)] });
  }
}
const CONFETTI_COLORS = ["#ffd60a", "#ff3b2f", "#1f7bff", "#4cd964", "#ffffff"];

// size: 글자 크기 (데미지가 클수록 크게)
function showFloater(x, y, text, color, size) {
  floaters.push({ x: x, y: y, text: text, color: color, t: 0, size: size || 30 });
}
function shake(time, power) {
  if (!CONFIG.screenShake) return;
  if (shakeTime > 0 && shakePower * (shakeTime / shakeTotal) > power) return;   // 더 센 흔들림이 진행 중이면 그대로
  shakeTime = time;
  shakeTotal = time;
  shakePower = power;
}
