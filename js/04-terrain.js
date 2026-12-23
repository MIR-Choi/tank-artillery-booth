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
let terrainFeature = null;  // 맵 특별 장식 자리 (화산 분화구 등)
let scorches = [];          // 폭발로 그을린 자국 { x, y, r, born(생긴 시각) }
let trackMarks = [];        // 탱크가 지나간 바퀴 자국 (x 위치들)
function addTrackMark(x) {
  x = Math.round(x);
  if (x < 1 || x > WORLD_W - 1) return;
  if (trackMarks.length > 900) trackMarks.shift();
  trackMarks.push(x);
  markTerrainDirty(x - 3, x + 3);
}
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
  const shape = theme.shape || "hill";
  hillWidth = rand(0.08, 0.14);                          // 가운데 언덕 너비 (hill 맵)
  const H = rand(theme.hills[0], theme.hills[1]);         // 가장 큰 모양의 높이
  const midX = WORLD_W * rand(0.45, 0.55);                 // 가운데 모양의 위치
  const pd = rand(0, Math.PI * 2);
  // 운석 구덩이 맵: 구덩이 자리 미리 정하기
  const pits = [];
  if (shape === "craters") {
    for (let i = 0; i < 4; i++) pits.push({ x: WORLD_W * (0.26 + i * 0.16 + rand(-0.02, 0.02)), r: rand(70, 110), d: rand(0.6, 1) });
  }

  for (let x = 0; x <= WORLD_W; x++) {
    const u = x / WORLD_W * Math.PI * 2;
    let y = 540
      - a1 * Math.sin(u * f1 + p1)
      - a2 * Math.sin(u * f2 + p2)
      - a3 * Math.sin(u * f3 + p3);
    y = y - shapeHeight(shape, x, H, midX, pd, pits);
    ground[x] = clamp(y, 180, 660);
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
  relaxSlopes(0, WORLD_W);                                   // 너무 가파른 벽은 비탈로 (어느 맵이든 탱크가 오를 수 있게)
  groundOriginal.set(ground);
  terrainFeature = shape === "volcano" ? { kind: "volcano", x: midX } : null;
  scorches = [];
  trackMarks = [];
  markTerrainDirty(0, WORLD_W);
}

// 맵 모양마다 땅을 얼마나 올릴지 (+면 높아짐, -면 파임)
function shapeHeight(shape, x, H, midX, pd, pits) {
  const d = (x - midX) / WORLD_W;                           // 가운데에서 떨어진 정도 (-0.5 ~ 0.5)
  const ad = Math.abs(d);
  if (shape === "dunes") {                                  // 모래 언덕 여러 개 (뾰족하지 않게 둥글게)
    const s = 0.5 + 0.5 * Math.sin(x / WORLD_W * Math.PI * 2 * 4.5 + pd);
    return H * s * s - H * 0.4;
  }
  if (shape === "valley") {                                 // 양쪽은 높은 언덕, 가운데는 깊은 골짜기
    return H * 0.55 - H * 1.3 * Math.exp(-(d / 0.13) * (d / 0.13));
  }
  if (shape === "mesa") {                                   // 가운데 꼭대기가 평평한 높은 절벽 기둥
    return H * smoothstep((0.075 - ad) / 0.035);
  }
  if (shape === "craters") {                                // 평평한 땅에 테두리가 솟은 구덩이들
    let h = 0;
    for (let i = 0; i < pits.length; i++) {
      const p = pits[i];
      const k = (x - p.x) / p.r;
      const bowl = Math.abs(k) < 1 ? Math.sqrt(1 - k * k) : 0;            // 둥근 그릇 모양
      const rim = Math.exp(-(Math.abs(k) - 1.1) * (Math.abs(k) - 1.1) * 12); // 테두리가 살짝 솟음
      h = h - H * p.d * bowl + H * 0.3 * rim;
    }
    return h;
  }
  if (shape === "volcano") {                                // 넓은 원뿔 + 꼭대기 분화구
    const cone = H * smoothstep(1 - ad / 0.3);
    const pit = H * 0.4 * smoothstep(1 - ad / 0.045);
    return cone - pit;
  }
  if (shape === "terraces") {                               // 가운데로 갈수록 한 칸씩 높아지는 계단
    const raw = Math.min(H, H * 1.1 * Math.max(0, 1 - ad / 0.32));     // 꼭대기는 평평하게
    const step = H / 4;
    const lv = Math.floor(raw / step);
    const frac = raw / step - lv;
    return (lv + smoothstep((frac - 0.85) / 0.15)) * step;
  }
  if (shape === "twin") {                                   // 봉우리 두 개, 가운데는 움푹
    const k1 = (d + 0.12) / 0.07, k2 = (d - 0.12) / 0.07;
    return H * (Math.exp(-k1 * k1) + Math.exp(-k2 * k2)) - H * 0.15;
  }
  // hill: 가운데 큰 언덕 (곧게 쏘면 막히게)
  const k = d / hillWidth;
  return H * Math.exp(-k * k);
}
let hillWidth = 0.11;

function groundY(x) {
  const i = clamp(Math.round(x), 0, WORLD_W);
  return ground[i];
}

// (cx, cy)를 중심으로 반지름 r만큼 땅을 파기.
// 원보다 위에 있던 흙은 아래로 무너져 내린 것처럼 처리한다.
// 흙 미끄러짐: 옆 칸과 높이 차이가 maxD보다 크면(너무 가파르면) 높은 쪽 흙이 낮은 쪽으로 흘러내림.
// 흙 양은 그대로라서 구덩이 가장자리가 수직 벽 대신 가파른 비탈이 됨 → 탱크가 기어 올라갈 수 있음
const SOIL_MAX_SLOPE = 1.9;     // 약 62도 (탱크가 오를 수 있는 경사 CONFIG.maxClimb보다 조금 낮게)
function relaxSlopes(x0, x1) {
  x0 = Math.max(0, Math.floor(x0));
  x1 = Math.min(WORLD_W - 1, Math.ceil(x1));
  const m = SOIL_MAX_SLOPE;
  for (let it = 0; it < 120; it++) {
    let moved = false;
    const forward = it % 2 === 0;                           // 앞뒤로 번갈아 훑으면 빨리 고르게 됨
    for (let k = x0; k <= x1; k++) {
      const x = forward ? k : x0 + x1 - k;
      const d = ground[x + 1] - ground[x];                  // + = 오른쪽이 더 낮음
      if (d > m + 0.01) {
        const e = (d - m) / 2;
        ground[x] = ground[x] + e;
        ground[x + 1] = ground[x + 1] - e;
        moved = true;
      } else if (d < -m - 0.01) {
        const e = (-d - m) / 2;
        ground[x] = ground[x] - e;
        ground[x + 1] = ground[x + 1] + e;
        moved = true;
      }
    }
    if (!moved) break;
  }
  // 마무리: 그래도 남은 가파른 곳은 낮은 쪽을 살짝 메워서 어디든 경사가 m 이하가 되게 (아주 깊은 구덩이용)
  for (let x = x0 + 1; x <= x1 + 1; x++) ground[x] = Math.min(ground[x], ground[x - 1] + m);
  for (let x = x1; x >= x0; x--) ground[x] = Math.min(ground[x], ground[x + 1] + m);
}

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
  relaxSlopes(x0 - 40, x1 + 40);
  scorches.push({ x: cx, y: cy, r: r, born: performance.now() });
  markTerrainDirty(x0 - Math.max(r * 0.5, 44), x1 + Math.max(r * 0.5, 44));
}
