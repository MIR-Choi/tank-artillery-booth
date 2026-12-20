// ================================================================
// 12. 월드 그리기 (하늘, 땅, 탱크, 포탄, 파티클)
// ================================================================
let titleScroll = 0;
let clouds = [];
let farSeed = [rand(0, 10), rand(0, 10), rand(0, 10), rand(0, 10)];
let stars = [];
for (let i = 0; i < 90; i++) {
  stars.push({ x: rand(0, SCREEN_W), y: rand(0, SCREEN_H * 0.6), s: rand(1, 2.6), tw: rand(0, 6) });
}

function makeClouds() {
  clouds = [];
  for (let i = 0; i < 7; i++) {
    clouds.push({ x: rand(0, SCREEN_W + 400), y: rand(110, 300), s: rand(0.6, 1.3) });
  }
  farSeed = [rand(0, 10), rand(0, 10), rand(0, 10), rand(0, 10)];
}
makeClouds();

function updateClouds(dt) {
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    c.x = c.x + (wind * 0.25 + 6) * dt * c.s;
    const span = SCREEN_W + 400;
    if (c.x > span - 200) c.x = c.x - span;
    if (c.x < -200) c.x = c.x + span;
  }
}

function setFont(size) {
  ctx.font = "bold " + size + "px " + FONT;
}
function drawText(text, x, y, size, color, align, outline) {
  setFont(size);
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  if (outline) {
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(3, size / 7);
    ctx.strokeStyle = outline;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
// 큰 글자 쓰기 (outlineWidth를 안 주면 크기에 맞춰 자동)
function bigText(text, x, y, size, color, align, outline, outlineWidth) {
  ctx.font = "bold " + size + "px " + FONT;
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  if (outline) {
    ctx.lineJoin = "round";
    ctx.lineWidth = outlineWidth || Math.max(3, size / 6);
    ctx.strokeStyle = outline;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function roundRect(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// ----- 배경 (하늘, 별, 먼 산, 구름) : 화면 좌표로 그림 -----
// 최적화: 하늘 그라데이션은 테마마다 한 번만 만들어 두고 계속 씀
const skyGradients = new Map();
function skyGradient(theme) {
  let g = skyGradients.get(theme);
  if (g === undefined) {
    g = ctx.createLinearGradient(0, 0, 0, SCREEN_H);
    g.addColorStop(0, theme.skyTop);
    g.addColorStop(1, theme.skyBottom);
    skyGradients.set(theme, g);
  }
  return g;
}

// 같은 x에는 늘 같은 값이 나오는 0~1 사이 '가짜 무작위' 수 (돌·풀 위치가 다시 그려도 그대로 있게)
function hash01(n) {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

// 테마마다 한 번만 만드는 그라데이션들 (지평선 빛, 안개)
const themeGfx = new Map();
function themeGradients(theme) {
  let g = themeGfx.get(theme);
  if (g === undefined) {
    const glow = ctx.createRadialGradient(SCREEN_W / 2, SCREEN_H + 120, 50, SCREEN_W / 2, SCREEN_H + 120, 900);
    glow.addColorStop(0, theme.glow);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    const mist = ctx.createLinearGradient(0, SCREEN_H * 0.35, 0, SCREEN_H);
    mist.addColorStop(0, "rgba(0, 0, 0, 0)");
    mist.addColorStop(1, theme.skyBottom);
    g = { glow: glow, mist: mist };
    themeGfx.set(theme, g);
  }
  return g;
}

// 별똥별 (가끔 하나씩)
let shootingStar = null;
function updateShootingStar(dt) {
  if (shootingStar === null) {
    if (Math.random() < dt * 0.12) {
      shootingStar = { x: rand(200, SCREEN_W), y: rand(20, 220), t: 0 };
    }
    return;
  }
  shootingStar.t = shootingStar.t + dt;
  if (shootingStar.t > 0.8) shootingStar = null;
}

function drawBackground(theme) {
  const gfx = themeGradients(theme);
  ctx.fillStyle = skyGradient(theme);
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.fillStyle = gfx.glow;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // 별 (큰 별은 살짝 빛 번짐)
  const now = performance.now() / 1000;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < stars.length; i++) {
    const st = stars[i];
    const tw = 0.45 + 0.55 * Math.sin(now * 2 + st.tw);
    ctx.globalAlpha = tw;
    ctx.fillRect(st.x, st.y, st.s, st.s);
    if (st.s > 2.3) {
      ctx.globalAlpha = tw * 0.25;
      ctx.fillRect(st.x - 3, st.y + st.s / 2 - 0.5, st.s + 6, 1);
      ctx.fillRect(st.x + st.s / 2 - 0.5, st.y - 3, 1, st.s + 6);
    }
  }
  ctx.globalAlpha = 1;

  if (shootingStar !== null) {
    const f = shootingStar.t / 0.8;
    const hx = shootingStar.x - f * 260, hy = shootingStar.y + f * 120;
    const tail = ctx.createLinearGradient(hx, hy, hx + 90, hy - 42);
    tail.addColorStop(0, "rgba(255, 255, 255, " + (1 - f) + ")");
    tail.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.strokeStyle = tail;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + 90, hy - 42);
    ctx.stroke();
  }

  if (theme.moon) {
    const halo = ctx.createRadialGradient(1050, 170, 30, 1050, 170, 140);
    halo.addColorStop(0, "rgba(255, 248, 214, 0.35)");
    halo.addColorStop(1, "rgba(255, 248, 214, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(900, 20, 300, 300);
    const face = ctx.createRadialGradient(1038, 158, 6, 1050, 170, 46);
    face.addColorStop(0, "#fffdf0");
    face.addColorStop(1, "#efe2b0");
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(1050, 170, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(190, 175, 130, 0.4)";
    ctx.beginPath();
    ctx.arc(1036, 160, 9, 0, Math.PI * 2);
    ctx.moveTo(1069, 182);
    ctx.arc(1062, 182, 7, 0, Math.PI * 2);
    ctx.moveTo(1053, 196);
    ctx.arc(1048, 196, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 구름 (아주 희미하게, 먼 산 뒤)
  ctx.fillStyle = "rgba(200, 210, 255, 0.07)";
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const x = c.x - 200;
    const y = c.y;
    const k = c.s;
    // 타원 세 개를 한 번에 칠함 (moveTo로 각 타원 시작점에 붙여야 타원끼리 선이 이어지지 않음)
    ctx.beginPath();
    ctx.moveTo(x + 60 * k, y);
    ctx.ellipse(x, y, 60 * k, 22 * k, 0, 0, Math.PI * 2);
    ctx.moveTo(x + 82 * k, y - 14 * k);
    ctx.ellipse(x + 40 * k, y - 14 * k, 42 * k, 24 * k, 0, 0, Math.PI * 2);
    ctx.moveTo(x - 4 * k, y - 6 * k);
    ctx.ellipse(x - 38 * k, y - 6 * k, 34 * k, 18 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 먼 산 세 겹 (멀수록 천천히 움직이고 안개에 묻힘) — 가장 가까운 겹에는 나무
  drawFarHills(theme.far1, 0.12, 360, 80, farSeed[0], farSeed[1], false);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = gfx.mist;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.globalAlpha = 1;
  drawFarHills(theme.far1, 0.25, 290, 60, farSeed[2], farSeed[0], false);
  drawFarHills(theme.far2, 0.45, 220, 45, farSeed[3], farSeed[1], true);
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = gfx.mist;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.globalAlpha = 1;
}

function drawFarHills(color, parallax, base, amp, s1, s2, trees) {
  const yScale = 0.4 + 0.6 * cam.zoom;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, SCREEN_H);
  for (let sx = 0; sx <= SCREEN_W; sx += 8) {
    const u = (sx - SCREEN_W / 2) / cam.zoom * parallax + cam.x * parallax + titleScroll * parallax;
    const h = base + amp * Math.sin(u / 180 + s1) + amp * 0.5 * Math.sin(u / 67 + s2);
    ctx.lineTo(sx, SCREEN_H - h * yScale);
  }
  ctx.lineTo(SCREEN_W, SCREEN_H);
  ctx.closePath();
  ctx.fill();
  if (!trees) return;
  // 뾰족한 나무 실루엣: 산 위 일정 간격마다 '가짜 무작위'로 심기 (카메라가 움직여도 같은 자리)
  const step = 26;
  const u0 = (0 - SCREEN_W / 2) / cam.zoom * parallax + cam.x * parallax + titleScroll * parallax;
  const du = parallax / cam.zoom;                       // 화면 1픽셀당 u 변화
  const first = Math.floor(u0 / step) * step;
  ctx.beginPath();
  for (let u = first; u < u0 + SCREEN_W * du + step; u += step) {
    const r = hash01(u * 0.37 + s1);
    if (r > 0.45) continue;
    const sx = (u - u0) / du;
    const h = base + amp * Math.sin(u / 180 + s1) + amp * 0.5 * Math.sin(u / 67 + s2);
    const gy = SCREEN_H - h * yScale + 3;
    const th = (14 + r * 30) * yScale;
    const tw = th * 0.32;
    ctx.moveTo(sx - tw, gy);
    ctx.lineTo(sx, gy - th);
    ctx.lineTo(sx + tw, gy);
  }
  ctx.fill();
}

// 부드럽게 퍼지는 빛 그림 (색마다 한 번만 만들어 두고 drawImage로 찍음 → 빠르고 예쁨)
const glowSprites = new Map();
function drawGlow(rgb, x, y, r, alpha) {
  let c = glowSprites.get(rgb);
  if (c === undefined) {
    c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(" + rgb + ", 1)");
    gr.addColorStop(0.3, "rgba(" + rgb + ", 0.5)");
    gr.addColorStop(1, "rgba(" + rgb + ", 0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    glowSprites.set(rgb, c);
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
}

// 바람에 날리는 것 (화면 좌표). 반딧불·불씨는 빛나게. 땅 앞에는 안 그림
function drawAmbient() {
  const kind = ambientKind;
  const now = performance.now() / 1000;
  const inGame = state !== "title";
  if (kind === "firefly" || kind === "ember") ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < ambient.length; i++) {
    const a = ambient[i];
    if (inGame) {
      const wx = (a.x - SCREEN_W / 2) / cam.zoom + cam.x;
      if (wx >= 0 && wx <= WORLD_W && a.y > SCREEN_H - (SCREEN_H - groundY(wx)) * cam.zoom) continue;
    }
    if (kind === "snow") {
      ctx.globalAlpha = 0.35 + 0.4 * a.d / 1.3;
      ctx.fillStyle = "#eef5ff";
      ctx.beginPath();
      ctx.arc(a.x, a.y, 1.2 + a.d * 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "dust") {
      // 바람이 셀수록 길게 늘어진 모래 줄
      const len = 4 + Math.min(40, Math.abs(wind) * 0.25) * a.d;
      ctx.globalAlpha = 0.18 + 0.2 * a.d / 1.3;
      ctx.strokeStyle = "#e8c48a";
      ctx.lineWidth = 1.2 + a.d;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x - Math.sign(wind || 1) * len, a.y);
      ctx.stroke();
    } else {
      const blink = 0.5 + 0.5 * Math.sin(now * (kind === "ember" ? 6 : 2.2) + a.ph * 3);
      const rgb = kind === "ember" ? "255, 130, 50" : (currentThemeIsMoon() ? "180, 205, 255" : "215, 255, 120");
      drawGlow(rgb, a.x, a.y, 4 + a.d * 5, (0.2 + 0.7 * blink) * (a.d / 1.3));
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
// 바람 줄기 그리기: 머리 쪽이 진하고 꼬리 쪽으로 사라지는 물결 선 (땅 앞에는 안 그림)
function drawWindStreaks() {
  if (windStreaks.length === 0) return;
  ctx.lineCap = "round";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < windStreaks.length; i++) {
    const s = windStreaks[i];
    const wx = (s.x - SCREEN_W / 2) / cam.zoom + cam.x;
    if (wx >= 0 && wx <= WORLD_W && s.y > SCREEN_H - (SCREEN_H - groundY(wx)) * cam.zoom - 6) continue;
    const k = s.life / s.maxLife;
    const fade = Math.min(1, (1 - k) / 0.2, k / 0.35);              // 서서히 나타났다 사라짐
    const dir = s.speed > 0 ? 1 : -1;
    const tail = s.x - dir * s.len;
    const g = ctx.createLinearGradient(tail, 0, s.x, 0);
    g.addColorStop(0, "rgba(255, 255, 255, 0)");
    g.addColorStop(1, "rgba(255, 255, 255, " + (0.32 * fade) + ")");
    ctx.strokeStyle = g;
    ctx.beginPath();
    for (let j = 0; j <= 10; j++) {
      const x = tail + (s.x - tail) * j / 10;
      const y = s.y + Math.sin(x * s.freq + s.ph) * s.amp;
      if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.lineCap = "butt";
}

function currentThemeIsMoon() {
  return state === "title" || currentTheme().moon;
}

// 화면 가장자리를 살짝 어둡게 (한 번만 만들어 두고 계속 씀)
let vignetteGradient = null;
function drawVignette() {
  if (vignetteGradient === null) {
    vignetteGradient = ctx.createRadialGradient(SCREEN_W / 2, SCREEN_H / 2, SCREEN_H * 0.45, SCREEN_W / 2, SCREEN_H / 2, SCREEN_W * 0.75);
    vignetteGradient.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignetteGradient.addColorStop(1, "rgba(0, 0, 0, 0.45)");
  }
  ctx.fillStyle = vignetteGradient;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
}

// ----- 월드 좌표로 그리기 시작/끝 -----
function beginWorld() {
  let sx = 0, sy = 0;
  if (shakeTime > 0) {
    const p = shakePower * (shakeTime / shakeTotal);
    sx = rand(-p, p);
    sy = rand(-p, p);
  }
  ctx.save();
  ctx.translate(SCREEN_W / 2 + sx, SCREEN_H + sy);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -SCREEN_H);
}
function endWorld() {
  ctx.restore();
}

// ----- 땅 -----
// 최적화: 땅은 전장 전체 크기의 숨은 캔버스에 미리 그려 두고, 매 프레임은 보이는 부분만 복사한다.
// 포탄으로 땅이 파이면 그 가로 범위만 다시 그린다. (markTerrainDirty)
const terrainCanvas = document.createElement("canvas");
const terrainCtx = terrainCanvas.getContext("2d");
let terrainScale = 0;          // 숨은 캔버스를 몇 배 픽셀로 그렸는지 (화면 선명도가 바뀌면 전부 다시)
let terrainTheme = null;       // 숨은 캔버스를 어떤 테마 색으로 그렸는지
let terrainDirtGradient = null;

function refreshTerrainCanvas(theme) {
  if (terrainScale !== renderScale || terrainTheme !== theme) {
    terrainScale = renderScale;
    terrainTheme = theme;
    terrainCanvas.width = Math.ceil((WORLD_W + 1) * terrainScale);
    terrainCanvas.height = Math.ceil(SCREEN_H * terrainScale);
    terrainDirtGradient = terrainCtx.createLinearGradient(0, 250, 0, SCREEN_H);
    terrainDirtGradient.addColorStop(0, theme.dirtTop);
    terrainDirtGradient.addColorStop(1, theme.dirtBottom);
    terrainDirtyX0 = 0;
    terrainDirtyX1 = WORLD_W;
  }
  if (terrainDirtyX0 > terrainDirtyX1) return;      // 바뀐 곳 없음

  // 풀 띠(두께 8)가 옆으로 번지는 만큼 여유를 두고 그 범위만 지우고 다시 그림
  const x0 = Math.max(0, terrainDirtyX0 - 12);
  const x1 = Math.min(WORLD_W, terrainDirtyX1 + 12);
  const c = terrainCtx;
  c.setTransform(terrainScale, 0, 0, terrainScale, 0, 0);
  c.save();
  c.beginPath();
  c.rect(x0, 0, x1 - x0 + 1, SCREEN_H);
  c.clip();
  c.clearRect(x0, 0, x1 - x0 + 1, SCREEN_H);

  const px0 = Math.max(0, x0 - 14);
  const px1 = Math.min(WORLD_W, x1 + 14);

  // (1) 흙 덩어리
  c.beginPath();
  c.moveTo(px0, SCREEN_H + 10);
  for (let x = px0; x <= px1; x++) c.lineTo(x, ground[x]);
  c.lineTo(px1, SCREEN_H + 10);
  c.closePath();
  c.fillStyle = terrainDirtGradient;
  c.fill();

  // 아래 그림들은 흙 안쪽에만 보이게
  c.save();
  c.clip();

  // (2) 지층 줄무늬: 땅 모양을 따라가는 어두운 띠
  c.lineJoin = "round";
  const layers = [38, 90, 160, 250];
  for (let i = 0; i < layers.length; i++) {
    c.beginPath();
    for (let x = px0; x <= px1; x += 2) {
      const y = groundOriginal[x] + layers[i] + Math.sin(x / 41 + i * 2) * 5 + Math.sin(x / 13 + i) * 2;
      if (x === px0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.strokeStyle = "rgba(0, 0, 0, " + (0.10 + i * 0.03) + ")";
    c.lineWidth = 7 + i * 3;
    c.stroke();
  }

  // (3) 박힌 돌멩이 (같은 x에는 늘 같은 돌 → 일부만 다시 그려도 이어짐)
  for (let x = px0 - (px0 % 5); x <= px1; x += 5) {
    const r = hash01(x);
    if (r > 0.33) continue;
    const y = groundOriginal[clamp(x, 0, WORLD_W)] + 22 + hash01(x * 7.13) * 420;
    if (y > SCREEN_H) continue;
    const rx = 2 + hash01(x * 3.7) * 6;
    c.fillStyle = "rgba(0, 0, 0, 0.22)";
    c.beginPath();
    c.ellipse(x, y, rx, rx * 0.65, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255, 255, 255, 0.07)";
    c.beginPath();
    c.ellipse(x - rx * 0.25, y - rx * 0.2, rx * 0.5, rx * 0.3, 0, 0, Math.PI * 2);
    c.fill();
  }

  // (4) 표면 바로 아래 그림자 (풀 띠가 떠 보이게)
  c.beginPath();
  c.moveTo(px0, ground[px0] + 12);
  for (let x = px0 + 1; x <= px1; x++) c.lineTo(x, ground[x] + 12);
  c.strokeStyle = "rgba(0, 0, 0, 0.3)";
  c.lineWidth = 14;
  c.stroke();
  c.restore();

  // (5) 풀(눈) 띠 + 위쪽 밝은 테두리
  c.beginPath();
  c.moveTo(px0, ground[px0] + 3);
  for (let x = px0 + 1; x <= px1; x++) c.lineTo(x, ground[x] + 3);
  c.strokeStyle = theme.grass;
  c.lineWidth = 8;
  c.lineJoin = "round";
  c.stroke();
  c.beginPath();
  c.moveTo(px0, ground[px0]);
  for (let x = px0 + 1; x <= px1; x++) c.lineTo(x, ground[x]);
  c.strokeStyle = "rgba(255, 255, 255, 0.35)";
  c.lineWidth = 1.5;
  c.stroke();

  // (6) 풀 포기 (경사가 심한 곳에는 안 남)
  if (theme.tufts) {
    c.fillStyle = theme.grass;
    c.beginPath();
    for (let x = px0 - (px0 % 6); x <= px1; x += 6) {
      if (x < 2 || x > WORLD_W - 2) continue;
      const r = hash01(x * 1.91);
      if (r > 0.5) continue;
      if (Math.abs(ground[x + 2] - ground[x - 2]) > 6) continue;
      const gy = ground[x] + 1;
      const h = 4 + r * 9;
      c.moveTo(x - 3, gy);
      c.lineTo(x - 1.5, gy - h);
      c.lineTo(x, gy);
      c.moveTo(x - 1, gy);
      c.lineTo(x + 2, gy - h * 0.7);
      c.lineTo(x + 3, gy);
    }
    c.fill();
  }

  // (7) 폭발로 그을린 자국: 이미 그려진 땅 위에만 칠함 (source-atop)
  c.globalCompositeOperation = "source-atop";
  for (let i = 0; i < scorches.length; i++) {
    const s = scorches[i];
    const outer = s.r * 1.5;
    if (s.x + outer < px0 || s.x - outer > px1) continue;
    const g = c.createRadialGradient(s.x, s.y, s.r * 0.75, s.x, s.y, outer);
    g.addColorStop(0, "rgba(18, 10, 6, 0.6)");
    g.addColorStop(1, "rgba(18, 10, 6, 0)");
    c.fillStyle = g;
    c.fillRect(s.x - outer, s.y - outer, outer * 2, outer * 2);
  }
  c.globalCompositeOperation = "source-over";
  c.restore();

  terrainDirtyX0 = WORLD_W + 1;
  terrainDirtyX1 = -1;
}

function drawTerrain(theme) {
  refreshTerrainCanvas(theme);
  // 화면에 보이는 가로 범위만 복사
  const half = SCREEN_W / 2 / cam.zoom;
  const x0 = Math.max(0, Math.floor(cam.x - half - 2));
  const x1 = Math.min(WORLD_W + 1, Math.ceil(cam.x + half + 2));
  if (x1 > x0) {
    ctx.drawImage(terrainCanvas, x0 * terrainScale, 0, (x1 - x0) * terrainScale, terrainCanvas.height,
      x0, 0, x1 - x0, SCREEN_H);
    ctx.fillStyle = theme.dirtBottom;            // 화면이 흔들릴 때 땅 아래가 비어 보이지 않게
    ctx.fillRect(x0, SCREEN_H, x1 - x0, 60);
  }
  // 전장 끝 표시 (바깥은 어둡게)
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.fillRect(-2000, -2000, 2000, 4000);
  ctx.fillRect(WORLD_W + 1, -2000, 2000, 4000);
}

// 탱크 색마다 한 번만 만드는 그라데이션 (탱크 자기 좌표 기준이라 계속 다시 써도 됨)
const tankGfx = new Map();
function tankGradients(t) {
  let g = tankGfx.get(t.color);
  if (g === undefined) {
    const hull = ctx.createLinearGradient(0, -27, 0, -14);
    hull.addColorStop(0, t.light);
    hull.addColorStop(0.45, t.color);
    hull.addColorStop(1, t.dark);
    const dome = ctx.createRadialGradient(-4, -33, 1, 0, -26, 13);
    dome.addColorStop(0, "#ffffff");
    dome.addColorStop(0.25, t.light);
    dome.addColorStop(1, t.color);
    const barrel = ctx.createLinearGradient(0, -4, 0, 4);
    barrel.addColorStop(0, t.light);
    barrel.addColorStop(0.5, t.dark);
    barrel.addColorStop(1, "#141726");
    g = { hull: hull, dome: dome, barrel: barrel };
    tankGfx.set(t.color, g);
  }
  return g;
}

function drawTank(t, isTurn) {
  const k = t.scale;
  const p = tankPivot(t);

  if (t.dead) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.tilt);
    ctx.scale(k, k);
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#24252b";
    roundRect(-27, -13, 54, 13, 6);
    ctx.fill();
    ctx.fillStyle = "#3a3b44";
    ctx.beginPath();
    ctx.moveTo(-22, -15); ctx.lineTo(20, -15); ctx.lineTo(14, -23); ctx.lineTo(-12, -21);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#2a2b31";              // 부러진 포신
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(2, -22); ctx.lineTo(18 * t.facing, -14);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 120, 40, " + (0.4 + 0.3 * Math.sin(performance.now() / 90)) + ")";
    ctx.beginPath();
    ctx.arc(-6, -20, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const g = tankGradients(t);

  // ---- 탱크 몸 (기울어진 좌표) ----
  const kick = -t.facing * t.recoil * t.recoil * 3 * k;     // 쏜 직후 살짝 뒤로 밀림
  ctx.save();
  ctx.translate(t.x + kick, t.y);
  ctx.rotate(t.tilt);
  ctx.scale(k, k);

  // 그림자
  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  ctx.beginPath();
  ctx.ellipse(0, 1, 31, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 안테나 + 작은 깃발 (뒤쪽에)
  const back = -t.facing;
  ctx.strokeStyle = "#20232e";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(back * 9, -30);
  ctx.lineTo(back * 13, -50);
  ctx.stroke();
  ctx.fillStyle = t.light;
  const wave = Math.sin(performance.now() / 180) * 2;
  ctx.beginPath();
  ctx.moveTo(back * 13, -50);
  ctx.lineTo(back * 13 + back * 11, -47 + wave);
  ctx.lineTo(back * 13, -43);
  ctx.closePath();
  ctx.fill();

  // 궤도
  ctx.fillStyle = "#1b1d24";
  roundRect(-28, -14, 56, 14, 7);
  ctx.fill();
  ctx.fillStyle = "#3b404d";                 // 궤도 무늬
  for (let i = -24; i <= 22; i += 6) {
    ctx.fillRect(i, -14, 3, 2);
    ctx.fillRect(i, -2, 3, 2);
  }
  const spin = t.x / 4.3 / k;                  // 움직인 만큼 바퀴가 돎
  const sc = Math.cos(spin) * 3.4, ss = Math.sin(spin) * 3.4;
  for (let i = -20; i <= 20; i += 10) {      // 바퀴
    ctx.fillStyle = "#717787";
    ctx.beginPath();
    ctx.arc(i, -7, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#3d4250";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(i - sc, -7 - ss); ctx.lineTo(i + sc, -7 + ss);
    ctx.moveTo(i + ss, -7 - sc); ctx.lineTo(i - ss, -7 + sc);
    ctx.stroke();
    ctx.fillStyle = "#2a2e39";
    ctx.beginPath();
    ctx.arc(i, -7, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 흙받이
  ctx.fillStyle = t.dark;
  roundRect(-30, -17, 60, 5, 2.5);
  ctx.fill();

  // 차체 (사다리꼴)
  ctx.beginPath();
  ctx.moveTo(-24, -16);
  ctx.lineTo(24, -16);
  ctx.lineTo(18, -27);
  ctx.lineTo(-17, -27);
  ctx.closePath();
  ctx.fillStyle = g.hull;
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.beginPath();
  ctx.moveTo(-15, -26);
  ctx.lineTo(16, -26);
  ctx.stroke();
  if (t.scale > 1) {                          // 보스: 금색 띠
    ctx.fillStyle = "#ffd60a";
    ctx.fillRect(-21, -21, 42, 2.5);
  }
  ctx.restore();

  // ---- 포신 (월드 각도) ----
  const a = barrelAngle(t);
  const pull = -t.recoil * t.recoil * 8;                      // 포신이 뒤로 쑥 들어갔다 나옴
  ctx.save();
  ctx.translate(p.x + kick, p.y);
  ctx.rotate(-a);
  ctx.scale(k, k);
  ctx.fillStyle = g.barrel;
  roundRect(2 + pull, -3.5, 28, 7, 3);
  ctx.fill();
  ctx.fillStyle = "#141726";
  roundRect(27 + pull, -5, 7, 10, 2);
  ctx.fill();
  if (t.recoil > 0.75) {                                      // 포구 불빛
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgba(255, 200, 90, " + ((t.recoil - 0.75) * 3.2) + ")";
    ctx.beginPath();
    ctx.arc(38, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();

  // ---- 포탑 돔 ----
  ctx.save();
  ctx.translate(t.x + kick, t.y);
  ctx.rotate(t.tilt);
  ctx.scale(k, k);
  ctx.fillStyle = g.dome;
  ctx.beginPath();
  ctx.arc(0, -26, 12, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = t.dark;                     // 해치
  ctx.beginPath();
  ctx.arc(-2 * t.facing, -34, 3.2, Math.PI, 0);
  ctx.fill();
  if (t.hitFlash > 0) {                       // 맞은 직후 몸 전체가 하얗게 번쩍
    ctx.globalAlpha = t.hitFlash * 0.85;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, -26, 12, Math.PI, 0);
    ctx.moveTo(-24, -16); ctx.lineTo(24, -16); ctx.lineTo(18, -27); ctx.lineTo(-17, -27);
    ctx.closePath();
    ctx.fill();
    roundRect(-30, -17, 60, 17, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  if (t.noBar) return;                         // 타이틀 장식용 탱크

  // ---- 머리 위 체력바 (혼자 하기에서는 이름도) ----
  const top = t.y - 54 * k;
  const bw = 52 * k;
  const ratio = clamp(t.hp / t.maxHP, 0, 1);
  const lag = clamp(t.shownHP / t.maxHP, 0, 1);
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  roundRect(t.x - bw / 2 - 2, top - 2, bw + 4, 9, 4.5);
  ctx.fill();
  if (lag > ratio + 0.005) {
    ctx.fillStyle = "#ffffff";
    roundRect(t.x - bw / 2, top, bw * lag, 5, 2.5);
    ctx.fill();
  }
  ctx.fillStyle = ratio > 0.5 ? "#4cd964" : (ratio > 0.25 ? "#ffcc00" : "#ff3b30");
  if (ratio > 0.01) {
    roundRect(t.x - bw / 2, top, bw * ratio, 5, 2.5);
    ctx.fill();
  }
  if (gameMode === "pve") {
    drawText(t.name, t.x, top - 13, 16, t.light, "center", "rgba(0, 0, 0, 0.75)");
  }

  // ---- 차례 표시 화살표 + 발밑 빛 ----
  if (isTurn) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 200);
    ctx.fillStyle = "rgba(255, 214, 10, " + (0.15 + pulse * 0.15) + ")";
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, 40 * k, 8 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = Math.sin(performance.now() / 160) * 5;
    const ay = top - (gameMode === "pve" ? 28 : 10) + bob;
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t.x - 12, ay - 16);
    ctx.lineTo(t.x + 12, ay - 16);
    ctx.lineTo(t.x, ay);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// 조준선 (바람 없이, 지금 힘 또는 지난번 힘 기준)
function drawGuide(t) {
  if (!CONFIG.showGuide) return;
  let power = t.charging ? t.power : (t.lastPower > 0 ? t.lastPower : 60);
  power = Math.max(power, 25);
  const m = tankMuzzle(t);
  const a = barrelAngle(t);
  const speed = CONFIG.shotSpeedMax * power / 100;
  let vx = Math.cos(a) * speed;
  let vy = -Math.sin(a) * speed;
  let x = m.x, y = m.y;
  const windX = CONFIG.guideWind ? wind : 0;
  const g = gravityNow();
  const dots = Math.max(8, Math.round(CONFIG.guideTime * 26));     // 길이에 맞춰 점 개수
  const sub = 4;                                                    // 점 사이를 몇 번 나눠 계산할지
  const h = CONFIG.guideTime / dots / sub;
  let cool = 0;
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  for (let i = 1; i <= dots; i++) {
    // 포탄과 같은 방법으로 조금씩 움직여 봄 (중력 소용돌이로 휘는 것까지)
    let swallowed = false;
    for (let k = 0; k < sub; k++) {
      vx = vx + windX * h;
      vy = vy + g * h;
      if (vortex !== null) {
        if (computePull(x, y)) swallowed = true;
        vx = vx + pullX * h;
        vy = vy + pullY * h;
      }
      x = x + vx * h;
      y = y + vy * h;
      if (portals !== null) {                                       // 포탈을 지나면 반대쪽에서 이어서
        if (cool > 0) cool = cool - h;
        else {
          const p = portalHit(x, y);
          if (p !== 0) {
            const to = p === 1 ? portals.b : portals.a;
            x = to.x;
            y = to.y;
            cool = PORTAL_COOL;
          }
        }
      }
    }
    if (swallowed) break;
    if (y > groundY(x) && x >= 0 && x <= WORLD_W) break;           // 땅에 닿으면 거기까지만
    ctx.globalAlpha = 0.95 - 0.75 * i / dots;
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// 지난번에 쏜 포탄의 길과 떨어진 곳 (내 차례에 흐리게 보여 줌 → 얼마나 고칠지 감 잡기)
function drawLastShot(t) {
  const path = t.lastPath;
  if (path === null || path.length < 2) return;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) {
    const p = path[i];
    if (p.br) {                                                     // 포탈로 순간이동한 곳: 선을 끊음
      i = i + 1;
      if (i < path.length) ctx.moveTo(path[i].x, path[i].y);
      continue;
    }
    if (i % 2 === 0 || i === path.length - 1) ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const h = t.lastHit;
  if (h === null) return;
  const y = groundY(h.x) - 4;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(h.x - 9, y - 9); ctx.lineTo(h.x + 9, y + 9);
  ctx.moveTo(h.x + 9, y - 9); ctx.lineTo(h.x - 9, y + 9);
  ctx.stroke();
  drawText("지난번", h.x, y - 24, 18, "rgba(255, 255, 255, 0.8)", "center", "rgba(0, 0, 0, 0.6)");
}

// 궤적: 어두운 하늘에서 잘 보이게 밝은 노란 선 + 바깥 빛
function drawTrail(points, alpha) {
  if (points.length < 2) return;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const n = points.length;
  // 뒤로 갈수록 흐려지게 몇 토막으로 나눠 그림
  const parts = 6;
  for (let part = 0; part < parts; part++) {
    const i0 = Math.floor(n * part / parts);
    const i1 = Math.min(n - 1, Math.floor(n * (part + 1) / parts));
    if (i1 <= i0) continue;
    const f = (part + 1) / parts;
    ctx.beginPath();
    ctx.moveTo(points[i0].x, points[i0].y);
    for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.globalAlpha = alpha * f * 0.35;
    ctx.strokeStyle = "#ff9f1c";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.globalAlpha = alpha * f;
    ctx.strokeStyle = "#fff1a8";
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// 터진 뒤에도 잠깐 남는 궤적들
function drawFadingTrails() {
  for (let i = 0; i < fadingTrails.length; i++) drawTrail(fadingTrails[i].points, fadingTrails[i].t / TRAIL_FADE_TIME);
}
function drawShell() {
  drawFadingTrails();
  for (let i = 0; i < shells.length; i++) drawTrail(shells[i].trail, 1);
  for (let i = 0; i < shells.length; i++) {
    const s = shells[i];
    drawShellBody(s.x, s.y, s.vx, s.vy, s.size);
  }
}
function drawShellBody(x, y, vx, vy, size) {
  const pulse = 1 + Math.sin(performance.now() / 40) * 0.12;
  const k = size || 1;
  ctx.globalCompositeOperation = "lighter";
  drawGlow("255, 160, 50", x, y, 26 * pulse * k, 0.75);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(vy, vx));
  ctx.scale(k, k);
  ctx.fillStyle = "#ffb347";                  // 몸통
  ctx.beginPath();
  ctx.ellipse(-2, 0, 11, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff4c2";                  // 뜨겁게 빛나는 앞부분
  ctx.beginPath();
  ctx.ellipse(3, 0, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(5, -1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles() {
  // 보통 조각 먼저, 빛나는 불꽃은 나중에 '더하기' 방식으로 (겹치면 더 밝아짐)
  for (let pass = 0; pass < 2; pass++) {
    const glowPass = pass === 1;
    if (glowPass) ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.glow !== glowPass) continue;
      const life = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      if (p.smoke) {                          // 연기: 점점 커지며 옅어짐
        ctx.globalAlpha = clamp(life * 1.4, 0, 1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (1 - life) * 1.3), 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.globalAlpha = clamp(life * 2, 0, 1);
      if (p.chunk) {                          // 흙덩이: 도는 네모
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size, -p.size * 0.7, p.size * 2, p.size * 1.4);
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = clamp(life, 0, 1);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * life), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

// 폭발 빛 + 충격파 고리
function drawBlasts() {
  for (let i = 0; i < rings.length; i++) {
    const b = rings[i];
    const f = b.t / RING_TIME;
    const ease = 1 - (1 - f) * (1 - f);
    if (f < 0.5) {
      const light = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 1.3);
      light.addColorStop(0, "rgba(255, 240, 200, " + (0.85 * (1 - f * 2)) + ")");
      light.addColorStop(0.4, "rgba(255, 150, 40, " + (0.45 * (1 - f * 2)) + ")");
      light.addColorStop(1, "rgba(255, 80, 0, 0)");
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.strokeStyle = "rgba(255, 230, 180, " + (1 - f) * 0.8 + ")";
    ctx.lineWidth = 6 * (1 - f) + 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * ease, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawFloaters() {
  for (let i = 0; i < floaters.length; i++) {
    const f = floaters[i];
    const s = worldToScreen(f.x, f.y);
    ctx.globalAlpha = clamp(1.6 - f.t, 0, 1);
    const pop = f.t < 0.15 ? 0.6 + f.t / 0.15 * 0.4 : 1;
    bigText(f.text, s.x, s.y - f.t * 50, 30 * pop, f.color, "center", "rgba(0, 0, 0, 0.55)", 5);
  }
  ctx.globalAlpha = 1;
}

// 포탄이 화면 위로 벗어났을 때 위치 화살표
function drawShellMarker() {
  for (let i = 0; i < shells.length; i++) {
    const s = worldToScreen(shells[i].x, shells[i].y);
    if (s.y > 110) continue;
    const x = clamp(s.x, 30, SCREEN_W - 30);
    ctx.fillStyle = COLORS.yellow;
    ctx.beginPath();
    ctx.moveTo(x, 104);
    ctx.lineTo(x - 10, 122);
    ctx.lineTo(x + 10, 122);
    ctx.closePath();
    ctx.fill();
  }
}

