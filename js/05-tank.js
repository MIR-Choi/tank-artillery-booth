// ================================================================
// 5. 탱크
//    tanks 배열에 이번 라운드의 탱크가 모두 들어 있어요.
//    둘이 하기: [파랑, 빨강]   혼자 하기: [나, 적1, (적2)]
// ================================================================
let tanks = [];

// 탱크 색 묶음
const LOOKS = {
  blue: { color: "#1f7bff", dark: "#0b45ad", light: "#8fc1ff" },
  red:  { color: "#ff3b2f", dark: "#a3150c", light: "#ffa59e" },
  boss: { color: "#9b5de5", dark: "#4f2490", light: "#d9c2ff" }
};

// o = { team: "blue"/"red", name, look, x, hp, keys(사람이면), ai(컴퓨터면), scale }
function makeTank(o) {
  const look = LOOKS[o.look];
  return {
    team: o.team,                           // 같은 편끼리는 이기고 지는 것을 함께 셈
    name: o.name,
    color: look.color, dark: look.dark, light: look.light,
    keys: o.keys || null,                   // 사람이 조종하면 조작 키
    ai: o.ai || null,                       // 컴퓨터가 조종하면 조준 실력 등
    scale: o.scale || 1,                    // 크기 (보스는 더 큼)
    x: o.x,
    y: 0,
    vx: 0,                                  // 폭발에 밀려 미끄러지는 속도
    vy: 0,
    tilt: 0,                                // 땅 경사에 맞춰 기울어진 각도 (라디안)
    facing: o.x < WORLD_W / 2 ? 1 : -1,     // 1 = 오른쪽, -1 = 왼쪽
    angle: 45,                              // 포신 각도 (0 = 수평, 90 = 똑바로 위)
    power: 0,
    powerDir: 1,
    charging: false,
    lastPower: -1,                          // 지난번에 쏜 힘 (게이지에 표시)
    lastAngle: -1,
    lastPath: null,                         // 지난번 포탄이 날아간 길 (다음 차례에 흐리게 보여 줌)
    lastHit: null,                          // 지난번 포탄이 떨어진 곳
    fuel: CONFIG.moveFuel,
    weapon: 0,                              // 지금 고른 무기 (WEAPONS 번호)
    ammo: startAmmo(),                      // 무기별 남은 횟수 (라운드마다 새로)
    maxHP: o.maxHP || o.hp,
    hp: o.hp,
    shownHP: o.hp,                          // 체력바가 부드럽게 줄어드는 연출용
    recoil: 0,                              // 쏜 직후 포신이 뒤로 밀리는 정도 (1 → 0)
    hitFlash: 0,                            // 맞은 직후 하얗게 번쩍이는 정도 (1 → 0)
    streak: 0,                              // 연달아 맞힌 횟수
    shield: false,                          // 방어막 (보급 상자)
    dead: false
  };
}

function startAmmo() {
  const ammo = {};
  const more = state === "title" ? 1 : ammoScale();       // 무기고 개방 라운드면 특수탄 두 배
  for (let i = 0; i < WEAPONS.length; i++) ammo[WEAPONS[i].id] = WEAPONS[i].count < 0 ? -1 : WEAPONS[i].count * more;
  return ammo;
}

function aliveTanks(team) {
  return tanks.filter(function (t) { return !t.dead && (team === undefined || t.team === team); });
}
function teamName(team) {
  return team === "blue" ? "파랑" : "빨강";
}
function teamColor(team) {
  return team === "blue" ? LOOKS.blue.color : LOOKS.red.color;
}
// 충돌 반지름과 몸통 중심 높이 (보스는 크기만큼 커짐)
function tankHitRadius(t) {
  return 26 * t.scale;
}
function tankCenterY(t) {
  return t.y - 14 * t.scale;
}

function updateTilt(t) {
  const half = 14 * t.scale;
  const a = groundY(t.x - half);
  const b = groundY(t.x + half);
  t.tilt = Math.atan2(b - a, half * 2);
}

// 포신이 붙은 점 (탱크가 기울어진 것까지 반영)
function tankPivot(t) {
  const h = 25 * t.scale;
  return { x: t.x + Math.sin(t.tilt) * h, y: t.y - Math.cos(t.tilt) * h };
}
// 각도(도)와 방향으로 포신이 가리키는 화면 각도 (라디안. 0 = 오른쪽, 위쪽이 +)
function aimToRadians(angleDeg, facing) {
  const a = angleDeg * Math.PI / 180;
  return facing === 1 ? a : Math.PI - a;
}
function barrelAngle(t) {
  return aimToRadians(t.angle, t.facing);
}
function tankMuzzle(t) {
  const p = tankPivot(t);
  const a = barrelAngle(t);
  return { x: p.x + Math.cos(a) * TANK_BARREL * t.scale, y: p.y - Math.sin(a) * TANK_BARREL * t.scale };   // 포신 끝 (포신 길이는 12-draw-world.js)
}

// 땅이 파이면 떨어지기
function updateTankFall(t, dt) {
  const g = groundY(t.x);
  if (t.y < g - 0.5) {
    t.vy = t.vy + CONFIG.gravity * dt;
    t.y = Math.min(g, t.y + t.vy * dt);
  } else {
    t.y = g;
    t.vy = 0;
  }
  updateTilt(t);
}

function isTankFalling(t) {
  return t.y < groundY(t.x) - 0.5 || Math.abs(t.vx) > 4;
}

// 폭발에 밀려 옆으로 미끄러짐 (가파른 벽에 막히면 멈춤, 낭떠러지면 떨어짐)
function updateTankSlide(t, dt) {
  if (t.vx === 0) return;
  const onGround = t.y >= groundY(t.x) - 0.5;
  const step = t.vx * dt;
  const newX = clamp(t.x + step, 20, WORLD_W - 20);
  if (onGround && Math.abs(step) > 0 && climbSlope(t, Math.sign(t.vx)) > CONFIG.maxClimb * 1.3) {
    t.vx = 0;                                                 // 벽에 쿵
    return;
  }
  const wasOnGround = onGround;
  t.x = newX;
  if (wasOnGround && t.y >= groundY(t.x) - 4) t.y = groundY(t.x);
  if (newX <= 20 || newX >= WORLD_W - 20) t.vx = 0;
  t.vx = t.vx * Math.exp(-dt * (wasOnGround ? 4 : 0.6));    // 땅에선 마찰로 금방 멈춤
  if (wasOnGround && Math.random() < dt * 30) {
    addSmoke(t.x - Math.sign(t.vx) * 18 * t.scale, t.y - 3, -t.vx * 0.2, rand(-30, -10), rand(0.4, 0.7), rand(4, 7), "rgba(150, 130, 110, 0.45)");
  }
  if (Math.abs(t.vx) < 4) t.vx = 0;
  updateTilt(t);
}

// 탱크 앞쪽 경사 (앞 12픽셀 평균, + = 오르막)
function climbSlope(t, dir) {
  const look = 12 * t.scale;
  return (groundY(t.x) - groundY(t.x + dir * look)) / look;
}

// 지금 차례인 탱크가 좌우로 움직이기
function moveTank(t, dir, dt) {
  if (t.fuel <= 0) return;
  t.facing = dir;
  // 앞쪽 경사는 몇 픽셀 앞까지의 '평균'으로 봄 (폭발 자국 등으로 울퉁불퉁한 픽셀 하나에 걸려 멈추지 않게)
  const slope = climbSlope(t, dir);                          // +면 오르막
  if (slope > CONFIG.maxClimb) return;                       // 너무 가팔라서 못 올라감 (거의 벽)
  const slow = slope > 0 ? 1 / (1 + slope * 0.45) : 1;       // 오르막은 조금 느리게
  const step = Math.min(CONFIG.moveSpeed * slow * dt, t.fuel);
  const newX = clamp(t.x + dir * step, 20, WORLD_W - 20);
  t.fuel = t.fuel - Math.abs(newX - t.x);
  t.x = newX;
  if (state === "play" && Math.abs(t.x - (t.lastMarkX || -99)) >= 5) {     // 바퀴 자국 (탱크 앞뒤 궤도 자리)
    t.lastMarkX = t.x;
    addTrackMark(t.x - 20 * t.scale);
    addTrackMark(t.x + 20 * t.scale);
  }
  if (Math.random() < dt * 14) {                             // 궤도 뒤로 흙먼지
    addSmoke(t.x - dir * 24 * t.scale, t.y - 3, -dir * rand(15, 40), rand(-25, -8), rand(0.4, 0.7), rand(4, 7), "rgba(150, 130, 110, 0.4)");
  }
  if (t.y >= groundY(t.x) - 4) {
    t.y = groundY(t.x);                                      // 땅에 붙어서 이동 (낭떠러지면 떨어짐)
  }
  updateTilt(t);
}
