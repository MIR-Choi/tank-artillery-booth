// ================================================================
// 4. 지형
//    ground[x] = x 위치의 땅 표면 높이(화면 y). 숫자가 클수록 낮은 곳.
// ================================================================
const GROUND_LIMIT = SCREEN_H - 8;            // 땅이 아무리 파여도 이 아래로는 안 내려감
const ground = new Float32Array(WORLD_W + 1);
const groundOriginal = new Float32Array(WORLD_W + 1);   // 파이기 전 모양 (지층 무늬·돌 위치용)

// 최적화: 땅 그림은 미리 그려 두고(11-draw-world.js의 terrainCanvas), 바뀐 가로 범위만 다시 그린다.
// 바뀐 범위가 없으면 terrainDirtyX0 > terrainDirtyX1
let terrainDirtyX0 = 0;
let terrainDirtyX1 = WORLD_W;
let scorches = [];          // 폭발로 그을린 자국 { x, y, r }
function markTerrainDirty(x0, x1) {
  terrainDirtyX0 = Math.min(terrainDirtyX0, Math.max(0, Math.floor(x0)));
  terrainDirtyX1 = Math.max(terrainDirtyX1, Math.min(WORLD_W, Math.ceil(x1)));
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}
function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}
function smoothstep(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

// spawnXs: 탱크들이 시작할 x 위치 목록 (그 자리는 평평하게 만듦)
function makeTerrain(theme, spawnXs) {
  const r = theme.rough;
  const a1 = rand(30, 70) * r, f1 = rand(1.0, 2.2), p1 = rand(0, Math.PI * 2);
  const a2 = rand(12, 30) * r, f2 = rand(3.0, 6.0), p2 = rand(0, Math.PI * 2);
  const a3 = rand(3, 8) * r,   f3 = rand(10, 18),   p3 = rand(0, Math.PI * 2);
  const hillH = rand(theme.hills[0], theme.hills[1]);
  const hillX = WORLD_W * rand(0.42, 0.58);
  const hillW = WORLD_W * rand(0.08, 0.14);

  for (let x = 0; x <= WORLD_W; x++) {
    const u = x / WORLD_W * Math.PI * 2;
    let y = 540
      - a1 * Math.sin(u * f1 + p1)
      - a2 * Math.sin(u * f2 + p2)
      - a3 * Math.sin(u * f3 + p3);
    const d = (x - hillX) / hillW;
    y = y - hillH * Math.exp(-d * d);           // 가운데 큰 언덕 (곧게 쏘면 막히게)
    ground[x] = clamp(y, 230, 660);
  }

  // 탱크가 시작하는 자리는 평평하게
  for (let s = 0; s < spawnXs.length; s++) {
    const cx = Math.round(clamp(spawnXs[s], 40, WORLD_W - 40));
    let sum = 0;
    for (let x = cx - 30; x <= cx + 30; x++) sum += ground[x];
    const flat = sum / 61;
    for (let x = cx - 110; x <= cx + 110; x++) {
      if (x < 0 || x > WORLD_W) continue;
      const t = 1 - smoothstep((Math.abs(x - cx) - 40) / 70);
      ground[x] = ground[x] * (1 - t) + flat * t;
    }
  }
  groundOriginal.set(ground);
  scorches = [];
  markTerrainDirty(0, WORLD_W);
}

function groundY(x) {
  const i = clamp(Math.round(x), 0, WORLD_W);
  return ground[i];
}

// (cx, cy)를 중심으로 반지름 r만큼 땅을 파기.
// 원보다 위에 있던 흙은 아래로 무너져 내린 것처럼 처리한다.
function carveCrater(cx, cy, r) {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(WORLD_W, Math.ceil(cx + r));
  for (let x = x0; x <= x1; x++) {
    const dx = x - cx;
    const dy = Math.sqrt(Math.max(0, r * r - dx * dx));
    const top = cy - dy;
    const bottom = cy + dy;
    if (ground[x] < bottom) {
      const removed = bottom - Math.max(top, ground[x]);
      ground[x] = Math.min(GROUND_LIMIT, ground[x] + removed);
    }
  }
  scorches.push({ x: cx, y: cy, r: r });
  markTerrainDirty(x0 - r * 0.5, x1 + r * 0.5);
}
