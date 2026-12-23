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
// 같은 x에는 늘 같은 값이 나오는 0~1 사이 '가짜 무작위' 수 (돌·풀 위치가 다시 그려도 그대로 있게)
function hash01(n) {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

// 테마마다 한 번만 만드는 안개 그라데이션 (먼 산 사이)
const themeGfx = new Map();
function themeGradients(theme) {
  let g = themeGfx.get(theme);
  if (g === undefined) {
    const mist = ctx.createLinearGradient(0, SCREEN_H * 0.35, 0, SCREEN_H);
    mist.addColorStop(0, "rgba(0, 0, 0, 0)");
    mist.addColorStop(1, theme.skyBottom);
    g = { mist: mist };
    themeGfx.set(theme, g);
  }
  return g;
}

// 하늘 한 장: 그라데이션 + 지평선 빛 + 은하수(희미한 빛 구름과 별 먼지)를 테마마다 한 번만 그려 둠
const skyCanvases = new Map();
function skyCanvas(theme) {
  let c = skyCanvases.get(theme);
  if (c !== undefined) return c;
  c = document.createElement("canvas");
  c.width = SCREEN_W;
  c.height = SCREEN_H;
  const g = c.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, SCREEN_H);
  sky.addColorStop(0, theme.skyTop);
  sky.addColorStop(1, theme.skyBottom);
  g.fillStyle = sky;
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  const glow = g.createRadialGradient(SCREEN_W / 2, SCREEN_H + 120, 50, SCREEN_W / 2, SCREEN_H + 120, 900);
  glow.addColorStop(0, theme.glow);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // 은하수: 왼쪽 아래에서 오른쪽 위로 비스듬한 띠
  const rgb = theme.glow.replace(/rgba?\(|\)/g, "").split(",").slice(0, 3).join(",");
  let seed = theme.name.length * 7.3;
  function rnd() { seed = seed + 1; return hash01(seed * 3.17); }
  function bandY(x) { return 330 - x * 0.2 + Math.sin(x / 210) * 30; }
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 46; i++) {
    const x = rnd() * (SCREEN_W + 200) - 100;
    const y = bandY(x) + (rnd() - 0.5) * 90;
    const r = 50 + rnd() * 120;
    const puff = g.createRadialGradient(x, y, 0, x, y, r);
    const core = i % 3 === 0 ? "255, 255, 255" : rgb;
    puff.addColorStop(0, "rgba(" + core + ", " + (0.035 + rnd() * 0.04) + ")");
    puff.addColorStop(1, "rgba(" + core + ", 0)");
    g.fillStyle = puff;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 별 먼지 (띠 가운데에 몰려 있음)
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 900; i++) {
    const x = rnd() * SCREEN_W;
    const spread = (rnd() + rnd() + rnd() - 1.5) * 80;
    const y = bandY(x) + spread;
    g.globalAlpha = (0.08 + rnd() * 0.35) * (1 - Math.min(1, Math.abs(spread) / 120));
    g.fillRect(x, y, rnd() < 0.85 ? 1 : 1.6, rnd() < 0.85 ? 1 : 1.6);
  }
  g.globalAlpha = 1;
  // 띠 가운데 어두운 먼지 줄
  g.globalCompositeOperation = "source-over";
  for (let i = 0; i < 14; i++) {
    const x = rnd() * SCREEN_W;
    const y = bandY(x) + (rnd() - 0.5) * 24;
    const r = 30 + rnd() * 60;
    const dust = g.createRadialGradient(x, y, 0, x, y, r);
    dust.addColorStop(0, "rgba(0, 0, 0, 0.12)");
    dust.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = dust;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  skyCanvases.set(theme, c);
  return c;
}

// 구름 그림: 부드러운 덩어리 여러 개, 위쪽이 달빛을 받아 밝음 (세 가지 모양을 한 번만 그려 둠)
const cloudSprites = [];
function cloudSprite(i) {
  if (cloudSprites.length === 0) {
    for (let v = 0; v < 3; v++) {
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 140;
      const g = c.getContext("2d");
      for (let k = 0; k < 9; k++) {
        const x = 60 + hash01(v * 31 + k * 7.7) * 200;
        const y = 70 + (hash01(v * 13 + k * 3.1) - 0.5) * 34 - Math.sin((x - 60) / 200 * Math.PI) * 16;
        const r = 26 + hash01(v * 17 + k * 5.3) * 30;
        const puff = g.createRadialGradient(x, y - r * 0.35, 0, x, y, r);
        puff.addColorStop(0, "rgba(235, 240, 255, 0.9)");
        puff.addColorStop(0.55, "rgba(190, 200, 235, 0.55)");
        puff.addColorStop(1, "rgba(150, 160, 210, 0)");
        g.fillStyle = puff;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      cloudSprites.push(c);
    }
  }
  return cloudSprites[i % 3];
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
  ctx.drawImage(skyCanvas(theme), 0, 0, SCREEN_W, SCREEN_H);   // 하늘·지평선 빛·은하수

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
    face.addColorStop(0, "#f4eed6");                 // 너무 하얗면 빛 번짐에 묻혀 무늬가 안 보여서 살짝 낮춤
    face.addColorStop(1, "#d8ca98");
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(1050, 170, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(160, 145, 105, 0.55)";
    ctx.beginPath();
    ctx.arc(1036, 160, 9, 0, Math.PI * 2);
    ctx.moveTo(1069, 182);
    ctx.arc(1062, 182, 7, 0, Math.PI * 2);
    ctx.moveTo(1053, 196);
    ctx.arc(1048, 196, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 구름 (희미하게, 먼 산 뒤. 위쪽이 달빛에 밝음)
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const k = c.s;
    ctx.globalAlpha = 0.13 + 0.05 * (i % 2);
    ctx.drawImage(cloudSprite(i), c.x - 200 - 160 * k, c.y - 70 * k, 320 * k, 140 * k);
  }
  ctx.globalAlpha = 1;

  if (theme.moon) drawMoonRays(now);

  // 먼 산 세 겹 (멀수록 천천히 움직이고 안개에 묻힘) — 가장 가까운 겹에는 나무
  drawFarHills(theme.far1, 0.12, 360, 80, farSeed[0], farSeed[1], null);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = gfx.mist;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.globalAlpha = 1;
  drawFarHills(theme.far1, 0.25, 290, 60, farSeed[2], farSeed[0], null);
  drawFarHills(theme.far2, 0.45, 220, 45, farSeed[3], farSeed[1], theme.props || "pine");
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = gfx.mist;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.globalAlpha = 1;
}

// 색 섞기: "#rrggbb" 와 "r, g, b" 를 t 비율로 → "rgb(...)"
function hexRGB(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function glowRGB(theme) {
  const m = theme.glow.match(/[\d.]+/g);
  return [+m[0], +m[1], +m[2]];
}
function mixRGB(a, b, t) {
  return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * t) + ", " + Math.round(a[1] + (b[1] - a[1]) * t) + ", " + Math.round(a[2] + (b[2] - a[2]) * t) + ")";
}
// 먼 산 색: 능선 쪽은 지평선 빛을 받아 밝고, 아래로 갈수록 어두움 (산마다 겹이 또렷하게 구분됨)
const farHillColors = new Map();
function farHillShade(color, lift) {
  const theme = state === "title" ? THEMES[4] : currentTheme();
  const key = color + theme.glow + lift;
  let c = farHillColors.get(key);
  if (c === undefined) {
    const base = hexRGB(color);
    c = { top: mixRGB(base, glowRGB(theme), lift), bottom: mixRGB(base, [0, 0, 0], 0.3), rim: "rgba(" + glowRGB(theme).join(", ") + ", 0.35)" };
    farHillColors.set(key, c);
  }
  return c;
}

// 달빛 줄기: 달에서 아래로 퍼지는 희미한 빛 기둥 몇 개 (산 뒤에 그려서 산에 가려짐)
function drawMoonRays(now) {
  const mx = 1050, my = 170;
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.56 + i * 0.075) + Math.sin(now * 0.15 + i * 1.7) * 0.02;   // 아래 왼쪽으로
    const w = 0.035 + 0.02 * ((i * 7) % 3);
    const len = 900;
    const alpha = 0.022 + 0.012 * Math.sin(now * 0.4 + i * 2.3);
    const sx = mx + Math.cos(a) * 60, sy = my + Math.sin(a) * 60;   // 달 가장자리 밖에서 시작 (달 둘레가 하얗게 뭉치지 않게)
    const g = ctx.createLinearGradient(sx, sy, mx + Math.cos(a) * len, my + Math.sin(a) * len);
    g.addColorStop(0, "rgba(255, 246, 210, 0)");
    g.addColorStop(0.15, "rgba(255, 246, 210, " + alpha + ")");
    g.addColorStop(1, "rgba(255, 246, 210, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a + Math.PI / 2) * 14, sy + Math.sin(a + Math.PI / 2) * 14);
    ctx.lineTo(mx + Math.cos(a - w) * len, my + Math.sin(a - w) * len);
    ctx.lineTo(mx + Math.cos(a + w) * len, my + Math.sin(a + w) * len);
    ctx.lineTo(sx + Math.cos(a - Math.PI / 2) * 14, sy + Math.sin(a - Math.PI / 2) * 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

function drawFarHills(color, parallax, base, amp, s1, s2, props) {
  const yScale = 0.4 + 0.6 * cam.zoom;
  const shade = farHillShade(color, 0.12 + (0.45 - parallax) * 0.35);   // 멀수록 지평선 빛을 더 받음
  const grad = ctx.createLinearGradient(0, SCREEN_H - (base + amp * 1.5) * yScale, 0, SCREEN_H - (base - amp * 2.5) * yScale);
  grad.addColorStop(0, shade.top);
  grad.addColorStop(1, shade.bottom);
  ctx.fillStyle = grad;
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
  // 능선을 따라 희미한 빛 테두리 (하늘빛을 받는 느낌)
  ctx.beginPath();
  for (let sx = 0; sx <= SCREEN_W; sx += 8) {
    const u = (sx - SCREEN_W / 2) / cam.zoom * parallax + cam.x * parallax + titleScroll * parallax;
    const h = base + amp * Math.sin(u / 180 + s1) + amp * 0.5 * Math.sin(u / 67 + s2);
    if (sx === 0) ctx.moveTo(sx, SCREEN_H - h * yScale); else ctx.lineTo(sx, SCREEN_H - h * yScale);
  }
  ctx.strokeStyle = shade.rim;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = shade.bottom;                         // 나무 실루엣은 산 아래쪽 색 (또렷한 그림자)
  if (props === null) return;
  // 맵마다 다른 실루엣: 산 위 일정 간격마다 '가짜 무작위'로 심기 (카메라가 움직여도 같은 자리)
  const density = { pine: 0.45, round: 0.4, cactus: 0.16, spire: 0.14, rock: 0.3 }[props] || 0.45;
  const step = 26;
  const u0 = (0 - SCREEN_W / 2) / cam.zoom * parallax + cam.x * parallax + titleScroll * parallax;
  const du = parallax / cam.zoom;                       // 화면 1픽셀당 u 변화
  const first = Math.floor(u0 / step) * step;
  ctx.beginPath();
  for (let u = first; u < u0 + SCREEN_W * du + step; u += step) {
    const r = hash01(u * 0.37 + s1);
    if (r > density) continue;
    const sx = (u - u0) / du;
    const h = base + amp * Math.sin(u / 180 + s1) + amp * 0.5 * Math.sin(u / 67 + s2);
    const gy = SCREEN_H - h * yScale + 3;
    const sz = (0.6 + r / density * 0.8) * yScale;      // 크기 (0.6 ~ 1.4배)
    drawProp(props, sx, gy, sz, r);
  }
  ctx.fill();
}

// 실루엣 하나를 지금 그리는 길(path)에 더함 (마지막에 한꺼번에 칠함)
function drawProp(kind, x, gy, k, r) {
  if (kind === "round") {                        // 둥근 나무: 줄기 + 동그란 잎 두세 덩이
    ctx.rect(x - 1.5 * k, gy - 14 * k, 3 * k, 14 * k);
    ctx.moveTo(x + 11 * k, gy - 20 * k);
    ctx.arc(x, gy - 20 * k, 11 * k, 0, Math.PI * 2);
    ctx.moveTo(x + 7 * k + 7 * k, gy - 15 * k);
    ctx.arc(x + 7 * k, gy - 15 * k, 7 * k, 0, Math.PI * 2);
    return;
  }
  if (kind === "cactus") {                       // 선인장: 기둥 + 양팔
    const h = 34 * k, w = 5 * k;
    ctx.rect(x - w / 2, gy - h, w, h);
    ctx.moveTo(x + w / 2, gy - h);
    ctx.arc(x, gy - h, w / 2, 0, Math.PI, true);
    ctx.rect(x - 11 * k, gy - 22 * k, 7 * k, 3.5 * k);
    ctx.rect(x - 11 * k, gy - 30 * k, 3.5 * k, 9 * k);
    ctx.rect(x + w / 2, gy - 17 * k, 6 * k, 3.5 * k);
    ctx.rect(x + 7 * k, gy - 27 * k, 3.5 * k, 13 * k);
    return;
  }
  if (kind === "spire") {                        // 바위 기둥: 위가 좁고 울퉁불퉁
    const h = (40 + r * 120) * k, w = 12 * k;
    ctx.moveTo(x - w, gy);
    ctx.lineTo(x - w * 0.55, gy - h * 0.6);
    ctx.lineTo(x - w * 0.7, gy - h * 0.75);
    ctx.lineTo(x - w * 0.35, gy - h);
    ctx.lineTo(x + w * 0.4, gy - h * 0.96);
    ctx.lineTo(x + w * 0.6, gy - h * 0.7);
    ctx.lineTo(x + w * 0.5, gy - h * 0.5);
    ctx.lineTo(x + w, gy);
    ctx.closePath();
    return;
  }
  if (kind === "rock") {                         // 바위: 납작한 덩어리
    const w = (10 + r * 30) * k;
    ctx.moveTo(x - w, gy);
    ctx.quadraticCurveTo(x - w * 0.8, gy - w * 0.7, x - w * 0.1, gy - w * 0.65);
    ctx.quadraticCurveTo(x + w * 0.7, gy - w * 0.6, x + w, gy);
    ctx.closePath();
    return;
  }
  // pine: 뾰족한 나무 (층 두 개)
  const th = 30 * k, tw = th * 0.34;
  ctx.moveTo(x - tw, gy);
  ctx.lineTo(x, gy - th);
  ctx.lineTo(x + tw, gy);
  ctx.closePath();
  ctx.moveTo(x - tw * 0.75, gy - th * 0.35);
  ctx.lineTo(x, gy - th * 1.15);
  ctx.lineTo(x + tw * 0.75, gy - th * 0.35);
  ctx.closePath();
}

// 연기 한 뭉치 그림 (색마다 한 번만): 가운데는 진하고 가장자리로 갈수록 부드럽게 사라짐, 아래쪽이 살짝 어두움
const smokeSprites = new Map();
function smokeSprite(color) {
  let c = smokeSprites.get(color);
  if (c !== undefined) return c;
  const m = color.match(/[\d.]+/g);                       // "rgba(r, g, b, a)" → 숫자들
  const rgb = m[0] + ", " + m[1] + ", " + m[2];
  const a = m.length > 3 ? parseFloat(m[3]) : 1;
  c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  const puff = g.createRadialGradient(30, 28, 0, 32, 32, 32);
  puff.addColorStop(0, "rgba(" + rgb + ", " + a + ")");
  puff.addColorStop(0.45, "rgba(" + rgb + ", " + (a * 0.7) + ")");
  puff.addColorStop(1, "rgba(" + rgb + ", 0)");
  g.fillStyle = puff;
  g.fillRect(0, 0, 64, 64);
  const shade = g.createLinearGradient(0, 16, 0, 60);        // 아래쪽 그늘
  shade.addColorStop(0, "rgba(0, 0, 0, 0)");
  shade.addColorStop(1, "rgba(0, 0, 0, " + (a * 0.35) + ")");
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = shade;
  g.fillRect(0, 0, 64, 64);
  smokeSprites.set(color, c);
  return c;
}

// 화면 전체 은은한 빛 번짐 (블룸): 작게 줄인 화면을 몇 번 곱해서 밝은 곳만 남기고, 크게 늘려 더함
const bloomA = document.createElement("canvas");
const bloomB = document.createElement("canvas");
bloomA.width = 320; bloomA.height = 180;
bloomB.width = 160; bloomB.height = 90;
const bloomACtx = bloomA.getContext("2d");
const bloomBCtx = bloomB.getContext("2d");
function drawBloom(strength) {
  bloomBCtx.globalCompositeOperation = "copy";
  bloomBCtx.drawImage(canvas, 0, 0, 160, 90);               // 줄이면서 흐리게
  bloomACtx.globalCompositeOperation = "copy";
  bloomACtx.drawImage(bloomB, 0, 0, 320, 180);
  bloomACtx.globalCompositeOperation = "multiply";          // 곱할수록 어두운 곳은 사라지고 밝은 곳만 남음
  bloomACtx.drawImage(bloomB, 0, 0, 320, 180);
  bloomACtx.drawImage(bloomB, 0, 0, 320, 180);
  bloomBCtx.drawImage(bloomA, 0, 0, 160, 90);               // 한 번 더 흐리게
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = strength;
  ctx.drawImage(bloomB, 0, 0, canvas.width, canvas.height);
  ctx.restore();
}

// 땅 흙 결 (작은 알갱이 무늬, 한 번만 만들어 반복해서 칠함)
let soilPattern = null;
function soilTexture(c) {
  if (soilPattern !== null) return soilPattern;
  const t = document.createElement("canvas");
  t.width = 128;
  t.height = 128;
  const g = t.getContext("2d");
  for (let i = 0; i < 900; i++) {
    const x = hash01(i * 1.37) * 128, y = hash01(i * 2.71 + 9) * 128;
    const light = hash01(i * 5.3) < 0.5;
    g.fillStyle = light ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.09)";
    const s = 1 + hash01(i * 7.7) * 2;
    g.fillRect(x, y, s, s * 0.7);
  }
  soilPattern = c.createPattern(t, "repeat");
  return soilPattern;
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
      const al = (0.2 + 0.7 * blink) * (a.d / 1.3);
      drawGlow(rgb, a.x, a.y, 2.5 + a.d * 3.5, al * 0.8);            // 작은 빛 번짐 + 또렷한 심
      ctx.globalAlpha = al;
      ctx.fillStyle = kind === "ember" ? "#ffd2a0" : "#f4ffd8";
      ctx.fillRect(a.x - 0.8, a.y - 0.8, 1.6, 1.6);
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
  let sx = 0, sy = 0, rot = 0;
  if (shakeTime > 0) {
    const p = shakePower * (shakeTime / shakeTotal);
    sx = rand(-p, p);
    sy = rand(-p, p);
    rot = rand(-p, p) * 0.0008;                      // 세게 흔들릴 땐 화면이 살짝 기울기도
  }
  ctx.save();
  ctx.translate(SCREEN_W / 2 + sx + kickX, SCREEN_H + sy + kickY);
  if (rot !== 0) ctx.rotate(rot);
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

// 땅 표면을 2px 조각으로 나눠 기울기별로 묶음: 0~5 = 빛 받는 비탈(약→강), 6~11 = 그늘 비탈(약→강)
const SLOPE_LEVELS = 6;
function slopeBuckets(px0, px1) {
  const out = [];
  for (let i = 0; i < SLOPE_LEVELS * 2; i++) out.push([]);
  for (let x = px0; x < px1; x += 2) {
    const sl = (ground[Math.min(WORLD_W, x + 13)] - ground[Math.max(0, x - 11)]) / 24;   // +: 오른쪽으로 내려감 = 오른쪽 위를 봄 (넓게 재서 울퉁불퉁해도 고르게)
    const v = clamp(sl / 1.4, -1, 1);
    const lvl = Math.min(SLOPE_LEVELS, Math.floor(Math.abs(v) * (SLOPE_LEVELS + 1))) - 1;
    if (lvl < 0) continue;                         // 거의 평평한 곳은 그대로
    out[(v > 0 ? 0 : SLOPE_LEVELS) + lvl].push(x);
  }
  return out;
}
function slopePath(c, xs, dy) {
  c.beginPath();
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    if (i === 0 || xs[i - 1] !== x - 2) c.moveTo(x, ground[x] + dy);    // 이어진 조각은 한 줄로
    c.lineTo(x + 2, ground[Math.min(WORLD_W, x + 2)] + dy);
  }
  c.lineJoin = "round";
}
const slopeLights = new Map();
function slopeLight(theme) {                       // 비탈 빛 색: 지평선 빛과 흰색을 반씩
  let v = slopeLights.get(theme);
  if (v === undefined) {
    const g = glowRGB(theme);
    v = [0, 1, 2].map(i => Math.round(g[i] + (255 - g[i]) * 0.5)).join(", ");
    slopeLights.set(theme, v);
  }
  return v;
}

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

  // (1-1) 흙 결
  c.fillStyle = soilTexture(c);
  c.fillRect(px0, 0, px1 - px0 + 1, SCREEN_H);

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

  // (2-1) 깊이 그늘: 표면에서 멀어질수록 조금씩 어두워짐 (표면 모양을 따라감)
  const depths = [80, 160, 250, 350];
  for (let i = 0; i < depths.length; i++) {
    c.beginPath();
    for (let x = px0; x <= px1; x += 3) {
      const y = ground[x] + depths[i];
      if (x === px0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.strokeStyle = "rgba(0, 0, 0, 0.09)";
    c.lineWidth = 110;
    c.stroke();
  }

  // (2-2) 하늘빛: 표면 가까운 흙이 하늘(지평선) 색을 은은하게 받음
  c.beginPath();
  for (let x = px0; x <= px1; x += 3) {
    const y = ground[x] + 24;
    if (x === px0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.strokeStyle = "rgba(" + glowRGB(theme).join(", ") + ", 0.05)";
  c.lineWidth = 30;
  c.stroke();

  // (2-3) 비탈 빛: 오른쪽 위(달·하늘빛 쪽)를 보는 비탈은 밝게, 반대쪽 비탈은 그늘지게 → 언덕이 입체로 보임
  const slopes = slopeBuckets(px0, px1);
  const lit = slopeLight(theme);
  c.globalCompositeOperation = "lighter";
  for (let b = 0; b < SLOPE_LEVELS; b++) {
    const f = (b + 1) / SLOPE_LEVELS;
    slopePath(c, slopes[b], 30);
    c.strokeStyle = "rgba(" + lit + ", " + (0.075 * f) + ")";
    c.lineWidth = 60;
    c.stroke();
    slopePath(c, slopes[b], 9);
    c.strokeStyle = "rgba(" + lit + ", " + (0.13 * f) + ")";
    c.lineWidth = 20;
    c.stroke();
  }
  c.globalCompositeOperation = "source-over";
  for (let b = 0; b < SLOPE_LEVELS; b++) {
    slopePath(c, slopes[SLOPE_LEVELS + b], 26);
    c.strokeStyle = "rgba(0, 0, 0, " + (0.18 * (b + 1) / SLOPE_LEVELS) + ")";
    c.lineWidth = 56;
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
  // 풀 띠 아래쪽은 그늘, 위쪽은 빛 (두 가지 색으로 입체감)
  c.beginPath();
  c.moveTo(px0, ground[px0] + 6);
  for (let x = px0 + 1; x <= px1; x++) c.lineTo(x, ground[x] + 6);
  c.strokeStyle = "rgba(0, 0, 0, 0.28)";
  c.lineWidth = 3;
  c.stroke();
  c.beginPath();
  c.moveTo(px0, ground[px0] + 1.5);
  for (let x = px0 + 1; x <= px1; x++) c.lineTo(x, ground[x] + 1.5);
  c.strokeStyle = "rgba(255, 255, 255, 0.16)";
  c.lineWidth = 2.5;
  c.stroke();
  c.beginPath();
  c.moveTo(px0, ground[px0]);
  for (let x = px0 + 1; x <= px1; x++) c.lineTo(x, ground[x]);
  c.strokeStyle = "rgba(255, 255, 255, 0.35)";
  c.lineWidth = 1.5;
  c.stroke();

  // 빛 받는 비탈은 풀 띠 윗모서리가 더 반짝임
  for (let b = 0; b < SLOPE_LEVELS; b++) {
    slopePath(c, slopes[b], 0.6);
    c.strokeStyle = "rgba(255, 255, 255, " + (0.3 * (b + 1) / SLOPE_LEVELS) + ")";
    c.lineWidth = 1.8;
    c.stroke();
  }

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

  // (6-0) 바퀴 자국: 풀이 눌려 어둡게 (같은 x에 여러 번 지나가면 더 진해짐)
  c.fillStyle = "rgba(15, 10, 6, 0.28)";
  for (let i = 0; i < trackMarks.length; i++) {
    const x = trackMarks[i];
    if (x < px0 || x > px1) continue;
    c.fillRect(x - 1.5, ground[x] - 0.5, 3, 4.5);
  }

  // (6-1) 땅 위에 놓인 바위 (평평한 곳에만. 같은 x에는 늘 같은 바위라 일부만 다시 그려도 이어짐)
  for (let x = px0 - (px0 % 9); x <= px1; x += 9) {
    if (x < 20 || x > WORLD_W - 20) continue;
    if (hash01(x * 2.31 + 5) > 0.08) continue;
    if (Math.abs(ground[x + 6] - ground[x - 6]) > 9) continue;
    const bw = 5 + hash01(x * 5.1) * 9;
    const bh = bw * (0.6 + hash01(x * 1.7) * 0.3);
    const gy = ground[x] + 5;
    c.beginPath();
    c.moveTo(x - bw, gy);
    c.quadraticCurveTo(x - bw * 0.9, gy - bh, x - bw * 0.1, gy - bh);
    c.quadraticCurveTo(x + bw * 0.85, gy - bh * 0.95, x + bw, gy);
    c.closePath();
    c.fillStyle = theme.dirtTop;
    c.fill();
    const shade = c.createLinearGradient(0, gy - bh, 0, gy);
    shade.addColorStop(0, "rgba(255, 255, 255, 0.28)");
    shade.addColorStop(0.5, "rgba(255, 255, 255, 0.05)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0.4)");
    c.fillStyle = shade;
    c.fill();
    c.strokeStyle = "rgba(0, 0, 0, 0.35)";
    c.lineWidth = 1;
    c.stroke();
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

// 바람에 흔들리는 풀잎과 작은 꽃 (풀이 있는 맵만. 매 프레임 지금 땅 높이에 맞춰 그려서 파이면 같이 사라짐)
const FLOWER_COLORS = ["#fff4d6", "#ffd166", "#ff9ecb", "#b8e0ff"];
const grassShades = new Map();
function grassShade(theme) {                                // 어두운 풀잎 색 (풀색을 35% 어둡게)
  let c = grassShades.get(theme.grass);
  if (c === undefined) {
    c = mixRGB(hexRGB(theme.grass), [0, 0, 0], 0.35);
    grassShades.set(theme.grass, c);
  }
  return c;
}
function drawGrass(theme) {
  if (!theme.tufts || !bloomOn) return;                     // 느린 컴퓨터라 블룸이 저절로 꺼지면 이것도 같이 끔
  const half = SCREEN_W / 2 / cam.zoom;
  const step = cam.zoom < 0.85 ? 10 : 7;                    // 멀리서 볼 땐 듬성듬성 (작아서 차이가 안 보이고 빠름)
  const x0 = Math.max(3, Math.floor((cam.x - half) / step) * step);
  const x1 = Math.min(WORLD_W - 3, cam.x + half);
  const now = performance.now() / 1000;
  const lean = clamp(wind / CONFIG.windMax, -1, 1);        // 바람 쪽으로 눕는 정도
  const flowers = theme.ambient === "firefly" && !theme.moon;
  const light = [], dark = [], blooms = [];
  for (let x = x0; x <= x1; x += step) {
    const r = hash01(x * 3.31 + 1.7);
    if (r > 0.42) continue;
    const g0 = ground[x - 3], g1 = ground[x + 3];
    if (Math.abs(g1 - g0) > 7) continue;                   // 가파른 곳은 풀이 없음
    const gy = ground[x] + 1;
    const n = 2 + Math.floor(r * 5) % 2;
    for (let k = 0; k < n; k++) {
      const bx = x + (k - 1) * 2.2;
      const h = 7 + hash01(x * 1.3 + k * 7.1) * 9;
      const sway = Math.sin(now * 2.4 + x * 0.045 + k) * (0.15 + Math.abs(lean) * 0.25);
      const tipX = bx + (lean * 0.65 + sway) * h;
      (k % 2 === 0 ? light : dark).push(bx, gy, bx + (lean * 0.2 + sway * 0.4) * h, gy - h * 0.6, tipX, gy - h * (1 - Math.abs(lean) * 0.25));
      if (flowers && k === 0 && r < 0.05) blooms.push(tipX, gy - h * (1 - Math.abs(lean) * 0.25), FLOWER_COLORS[Math.floor(hash01(x * 9.7) * 4)]);
    }
  }
  ctx.lineWidth = 1.4;
  const sets = [[light, theme.grass], [dark, grassShade(theme)]];
  for (let s = 0; s < 2; s++) {
    const a = sets[s][0];
    ctx.strokeStyle = sets[s][1];
    ctx.beginPath();
    for (let i = 0; i < a.length; i += 6) { ctx.moveTo(a[i], a[i + 1]); ctx.quadraticCurveTo(a[i + 2], a[i + 3], a[i + 4], a[i + 5]); }
    ctx.stroke();
  }
  for (let i = 0; i < blooms.length; i += 3) {
    ctx.fillStyle = blooms[i + 2];
    ctx.beginPath();
    ctx.arc(blooms[i], blooms[i + 1], 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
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
  drawVolcano();
  drawCraterGlow();
  drawMists();
  // 전장 끝 표시 (바깥은 어둡게)
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.fillRect(-2000, -2000, 2000, 4000);
  ctx.fillRect(WORLD_W + 1, -2000, 2000, 4000);
}

// 화산섬: 분화구 바닥의 용암이 숨쉬듯 빛남
function drawVolcano() {
  const b = volcanoCrater();
  if (b === null) return;
  const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 600);
  ctx.globalCompositeOperation = "lighter";
  drawGlow("255, 90, 20", b.x, b.y, 120 * pulse, 0.55);
  drawGlow("255, 170, 60", b.x, b.y + 4, 46, 0.7 * pulse);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

// 골짜기에 낮게 깔린 안개 (천천히 일렁임)
function drawMists() {
  if (mists.length === 0) return;
  const now = performance.now() / 1000;
  for (let i = 0; i < mists.length; i++) {
    const m = mists[i];
    const x = m.x + Math.sin(now * 0.15 + m.ph) * 30;
    ctx.globalAlpha = 0.11 + 0.03 * Math.sin(now * 0.3 + m.ph);
    ctx.drawImage(cloudSprite(i), x - m.w / 2, m.y - m.w * 0.16, m.w, m.w * 0.44);
  }
  ctx.globalAlpha = 1;
}

// 방금 파인 구덩이의 바닥이 뜨겁게 빛나다가 천천히 식음 (3초)
const CRATER_GLOW_TIME = 3000;
function drawCraterGlow() {
  const now = performance.now();
  let any = false;
  for (let i = scorches.length - 1; i >= 0; i--) {
    const s = scorches[i];
    const age = now - s.born;
    if (age > CRATER_GLOW_TIME) break;            // 뒤쪽이 최신이라 오래된 것부터는 볼 필요 없음
    if (!any) { ctx.globalCompositeOperation = "lighter"; any = true; }
    const heat = 1 - age / CRATER_GLOW_TIME;
    const step = Math.max(6, s.r / 5);
    for (let x = s.x - s.r * 0.85; x <= s.x + s.r * 0.85; x += step) {
      const edge = 1 - Math.abs(x - s.x) / s.r;
      drawGlow(heat > 0.6 ? "255, 170, 70" : "255, 90, 30", x, groundY(x) + 2, 10 + s.r * 0.22, heat * heat * 0.7 * (0.4 + edge));
    }
  }
  if (any) {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}

// 탱크 색마다 한 번만 만드는 그라데이션 (탱크 자기 좌표 기준이라 계속 다시 써도 됨)
const tankGfx = new Map();
function tankGradients(look) {
  let g = tankGfx.get(look.color);
  if (g === undefined) {
    const hull = ctx.createLinearGradient(0, -18, 0, -9);           // 경사 장갑: 위가 빛 받고 아래로 어두워짐
    hull.addColorStop(0, mixRGB(hexRGB(look.color), [255, 255, 255], 0.12));
    hull.addColorStop(0.45, look.color);
    hull.addColorStop(1, look.dark);
    const turret = ctx.createLinearGradient(0, -31, 0, -18);
    turret.addColorStop(0, look.light);
    turret.addColorStop(0.35, look.color);
    turret.addColorStop(1, look.dark);
    const skirt = mixRGB(hexRGB(look.dark), [0, 0, 0], 0.15);
    const barrel = ctx.createLinearGradient(0, -2.2, 0, 2.2);        // 둥근 금속 포신
    barrel.addColorStop(0, "#9aa1b0");
    barrel.addColorStop(0.4, "#555b69");
    barrel.addColorStop(1, "#1f222b");
    const lt = hexRGB(look.light);
    const glow = lt.join(", ");                                     // 빛나는 선 색 (팀 색)
    const core = mixRGB(lt, [255, 255, 255], 0.4);                 // 네온 심: 거의 하얗게 밝은 팀 색
    g = { hull: hull, turret: turret, skirt: skirt, barrel: barrel, glow: glow, core: core };
    tankGfx.set(look.color, g);
  }
  return g;
}
const WRECK_LOOK = { color: "#3a3c44", dark: "#1e1f25", light: "#5a5c66" };
const TANK_BARREL = 50;          // 포신 길이 (포탄이 나오는 곳, 05-tank.js tankMuzzle)

// 차체 모양 (오른쪽이 앞, 낮고 매끈한 경사 장갑 + 뾰족한 앞코) — 맞았을 때 하얗게 덮을 때도 같은 모양을 씀
function hullPath() {
  ctx.beginPath();
  ctx.moveTo(-32, -11);
  ctx.lineTo(-28, -18.5);
  ctx.lineTo(-6, -20);
  ctx.lineTo(18, -19.5);
  ctx.lineTo(34, -12.5);
  ctx.lineTo(32, -11);
  ctx.closePath();
}
// 포탑: 낮고 각진 쐐기 (앞쪽에 어두운 유리 바이저)
function turretPath() {
  ctx.beginPath();
  ctx.moveTo(-20, -18.5);
  ctx.lineTo(-18, -25);
  ctx.lineTo(-11, -31);
  ctx.lineTo(9, -31.5);
  ctx.lineTo(21, -25);
  ctx.lineTo(17, -18.5);
  ctx.closePath();
}
// 궤도: 앞뒤가 둥근 캡슐 모양
function trackPath() {
  ctx.beginPath();
  ctx.moveTo(-27, -9);
  ctx.lineTo(27, -9);
  ctx.quadraticCurveTo(32, -9, 31, -5);
  ctx.quadraticCurveTo(30, -0.5, 25, -0.5);
  ctx.lineTo(-25, -0.5);
  ctx.quadraticCurveTo(-30, -0.5, -31, -5);
  ctx.quadraticCurveTo(-32, -9, -27, -9);
  ctx.closePath();
}
// 궤도를 덮는 장갑 덮개
function podPath() {
  ctx.beginPath();
  ctx.moveTo(-31, -13);
  ctx.lineTo(27, -13);
  ctx.lineTo(32.5, -8);
  ctx.lineTo(29, -3.8);
  ctx.lineTo(-28, -3.8);
  ctx.lineTo(-32.5, -8);
  ctx.closePath();
}
// 네온: 지금 그려 둔 길(path)을 넓은 빛 번짐 두 겹 + 하얗게 밝은 심으로 그음 (a: 숨쉬듯 밝기)
function neonStroke(g, a, core) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = "rgba(" + g.glow + ", " + (0.1 * a) + ")";
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = "rgba(" + g.glow + ", " + (0.24 * a) + ")";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = g.core;
  ctx.globalAlpha = 0.55 + 0.45 * a;
  ctx.lineWidth = core || 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
}
function neonLine(g, x0, y0, x1, y1, a) {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  neonStroke(g, a);
}
function glowAt(rgb, x, y, r, a) {
  ctx.globalCompositeOperation = "lighter";
  drawGlow(rgb, x, y, r, a);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

// 궤도 (tread: 궤도 무늬가 흐른 거리) + 그 위를 덮는 장갑 덮개와 빛나는 에너지 칸
function drawTracks(tread, wreck, g, a) {
  ctx.fillStyle = wreck ? "#121216" : "#13151b";
  trackPath();
  ctx.fill();
  ctx.fillStyle = wreck ? "#242429" : "#323846";                  // 아래로 드러난 궤도 마디 (움직이면 흐름)
  const off = ((tread % 4) + 4) % 4;
  for (let i = -26 + off; i <= 25; i += 4) ctx.fillRect(i, -2.4, 2, 1.5);
  podPath();
  ctx.fillStyle = wreck ? "#1d1e23" : g.skirt;
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, " + (wreck ? 0.04 : 0.12) + ")";   // 덮개 윗면 빛
  ctx.fillRect(-30, -13, 56.5, 1.2);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.4)";                         // 판 이음선
  ctx.beginPath();
  ctx.moveTo(-24, -13); ctx.lineTo(-26, -3.8);
  ctx.moveTo(17, -13); ctx.lineTo(19, -3.8);
  ctx.stroke();
  // 에너지 칸 세 개 (어두운 홈 안이 팀 색으로 빛남)
  for (let i = 0; i < 3; i++) {
    const x = -19 + i * 13;
    ctx.fillStyle = "#0b0d13";
    roundRect(x, -9.6, 10, 2.6, 1.3);
    ctx.fill();
    if (!wreck) {
      const fl = a * (0.85 + 0.15 * Math.sin(performance.now() / 140 + i * 2));
      glowAt(g.glow, x + 5, -8.3, 7, 0.55 * fl);
      ctx.fillStyle = g.core;
      ctx.globalAlpha = 0.6 + 0.4 * fl;
      roundRect(x + 1, -8.9, 8, 1.2, 0.6);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawTank(t, isTurn) {
  const k = t.scale;
  const wreck = t.dead;
  const look = wreck ? WRECK_LOOK : t;
  const g = tankGradients(look);
  const f = t.facing;
  const kick = wreck ? 0 : -f * t.recoil * t.recoil * 5 * k;      // 쏜 직후 살짝 뒤로 밀림
  const sq = wreck ? 0 : t.hitFlash * t.hitFlash * 0.22;          // 맞은 직후 납작하게 찌그러졌다 돌아옴
  const now = performance.now();
  const breathe = 0.7 + 0.3 * Math.sin(now / 420 + t.x * 0.01);   // 빛나는 선이 숨쉬듯

  // ---- 몸통 (기울어진 좌표, 앞쪽이 +x가 되게 뒤집음) ----
  ctx.save();
  ctx.translate(t.x + kick, t.y);
  ctx.rotate(t.tilt);
  ctx.scale(k * (1 + sq), k * (1 - sq));

  // 땅에 닿는 그림자 (부드럽게 두 겹) + 팀 색 불빛이 땅에 살짝 비침
  ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
  ctx.beginPath(); ctx.ellipse(0, 1.5, 38, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath(); ctx.ellipse(0, 0.5, 31, 3, 0, 0, Math.PI * 2); ctx.fill();
  if (!wreck) glowAt(g.glow, 0, -2, 36, 0.2 * breathe);

  ctx.scale(f, 1);

  // 센서 마스트 (포탑 뒤쪽): 가는 기둥 + 깜빡이는 끝 불빛
  if (!wreck) {
    ctx.strokeStyle = "#1c1f29";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-13, -30); ctx.lineTo(-15.5, -42);
    ctx.moveTo(-17.5, -37.5); ctx.lineTo(-12, -38.5);
    ctx.stroke();
    const blink = 0.35 + 0.65 * Math.max(0, Math.sin(now / 260 + t.x * 0.02));
    glowAt(g.glow, -15.6, -42.5, 7, 0.9 * blink);
    ctx.fillStyle = g.core;
    ctx.beginPath(); ctx.arc(-15.6, -42.5, 1.4, 0, Math.PI * 2); ctx.fill();
  }

  // 궤도 + 장갑 덮개
  drawTracks(t.x / k * f * 0.8, wreck, g, breathe);

  // 차체 (경사 장갑)
  hullPath();
  ctx.fillStyle = g.hull;
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";             // 앞 경사판 그늘 (면이 꺾여 보이게)
  ctx.beginPath(); ctx.moveTo(18, -19.5); ctx.lineTo(34, -12.5); ctx.lineTo(32, -11); ctx.lineTo(23, -11); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";            // 판 이음선
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-6, -20); ctx.lineTo(-8, -13); ctx.stroke();
  // 뒤 추진구
  ctx.fillStyle = "#101219";
  roundRect(-33, -17.5, 4, 4, 1.2);
  ctx.fill();
  if (t.scale > 1 && !wreck) {                       // 보스: 금색 띠
    ctx.fillStyle = "#ffd60a";
    ctx.fillRect(-24, -16.4, 40, 1.8);
  }
  if (!wreck) {
    ctx.beginPath();                                   // 차체 윗모서리와 뾰족한 앞코를 따라 네온
    ctx.moveTo(-32, -11.5); ctx.lineTo(-28, -18.5); ctx.lineTo(-6, -20); ctx.lineTo(18, -19.5); ctx.lineTo(34, -12.5);
    neonStroke(g, breathe);
    glowAt(g.glow, -32.5, -15.5, 8, 0.85 * breathe);   // 추진구 불빛
    ctx.fillStyle = g.core;
    ctx.fillRect(-33, -16.4, 1.6, 2);
  }
  // 앞 LED 전조등 + 앞으로 뻗는 불빛
  if (!wreck) {
    let beam = tankGfx.get("_beam");
    if (beam === undefined) {
      beam = ctx.createLinearGradient(30, 0, 140, 0);
      beam.addColorStop(0, "rgba(220, 240, 255, 0.22)");
      beam.addColorStop(1, "rgba(220, 240, 255, 0)");
      tankGfx.set("_beam", beam);
    }
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(31, -13.5);
    ctx.lineTo(140, -30);
    ctx.lineTo(140, 4);
    ctx.lineTo(31, -11.5);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    glowAt("220, 240, 255", 31.5, -12.6, 6, 0.6);
    ctx.strokeStyle = "#f2f8ff";
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(27.5, -14.3); ctx.lineTo(32.5, -12.2); ctx.stroke();
    ctx.lineCap = "butt";
  }
  ctx.restore();

  // ---- 포신 (월드 각도): 레일건 — 위아래 레일 사이로 팀 색 에너지가 흐름 ----
  const p = tankPivot(t);
  const pull = wreck ? 0 : -t.recoil * t.recoil * 8;        // 포신이 뒤로 쑥 들어갔다 나옴
  const L = TANK_BARREL;
  ctx.save();
  ctx.translate(p.x + kick, p.y);
  if (wreck) ctx.rotate(t.tilt + (f > 0 ? 0.55 : Math.PI - 0.55));   // 부서지면 포신이 축 처짐
  else ctx.rotate(-barrelAngle(t));
  ctx.scale(k, k);
  ctx.fillStyle = wreck ? "#15161a" : "#0c0f16";             // 레일 사이 홈
  ctx.fillRect(9 + pull, -1.2, L - 13, 2.4);
  ctx.fillStyle = wreck ? "#2a2b31" : g.barrel;              // 위아래 레일
  ctx.fillRect(9 + pull, -2.8, L - 13, 1.7);
  ctx.fillRect(9 + pull, 1.1, L - 13, 1.7);
  ctx.fillStyle = wreck ? "#222328" : "#454b5a";             // 레일을 잡아 주는 고리
  ctx.fillRect(22 + pull, -3.2, 2.2, 6.4);
  ctx.fillRect(34 + pull, -3.2, 2.2, 6.4);
  ctx.fillStyle = wreck ? "#26272d" : "#353a47";             // 뿌리 쪽 덮개
  roundRect(1 + pull, -3.8, 10, 7.6, 1.8);
  ctx.fill();
  ctx.fillStyle = wreck ? "#1c1d22" : "#1d2029";             // 포구 발사기
  ctx.beginPath();
  ctx.moveTo(L - 5 + pull, -3.6); ctx.lineTo(L + pull, -2.6); ctx.lineTo(L + pull, 2.6); ctx.lineTo(L - 5 + pull, 3.6);
  ctx.closePath();
  ctx.fill();
  if (!wreck) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.fillRect(10 + pull, -2.8, L - 15, 0.7);
    neonLine(g, 11 + pull, 0, L - 4 + pull, 0, breathe);               // 가운데 에너지 줄
    ctx.beginPath();                                                   // 포구 고리
    ctx.moveTo(L - 0.5 + pull, -2.8); ctx.lineTo(L - 0.5 + pull, 2.8);
    neonStroke(g, breathe);
    glowAt(g.glow, L + pull, 0, 8, 0.6 * breathe);
  }
  if (!wreck && t.recoil > 0.75) {                           // 쏜 순간 포구 불빛
    glowAt("255, 190, 90", L + 6, 0, 24, (t.recoil - 0.75) * 3.6);
  }
  ctx.restore();

  // ---- 포탑 ----
  ctx.save();
  ctx.translate(t.x + kick, t.y);
  ctx.rotate(t.tilt);
  ctx.scale(k * f, k);
  if (wreck) ctx.translate(-3, 2);                           // 부서지면 포탑이 살짝 내려앉음
  turretPath();
  ctx.fillStyle = g.turret;
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
  ctx.lineWidth = 1;
  ctx.stroke();
  // 위쪽 빛 받는 면
  ctx.fillStyle = "rgba(255, 255, 255, " + (wreck ? 0.05 : 0.2) + ")";
  ctx.beginPath(); ctx.moveTo(-18, -25); ctx.lineTo(-11, -31); ctx.lineTo(9, -31.5); ctx.lineTo(10.5, -30.2); ctx.lineTo(-10, -29.6); ctx.lineTo(-16.5, -24.2); ctx.closePath(); ctx.fill();
  // 앞쪽 어두운 유리 바이저 + 빛 반사
  ctx.fillStyle = wreck ? "#141519" : "#0a0d15";
  ctx.beginPath(); ctx.moveTo(0, -29.6); ctx.lineTo(10.5, -29.8); ctx.lineTo(19.5, -25); ctx.lineTo(8, -25.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, " + (wreck ? 0.04 : 0.18) + ")";
  ctx.beginPath(); ctx.moveTo(2.5, -29.2); ctx.lineTo(6, -29.3); ctx.lineTo(9.5, -25.6); ctx.lineTo(7.5, -25.6); ctx.closePath(); ctx.fill();
  // 뒤쪽 에너지 팩
  ctx.fillStyle = wreck ? "#1e1f25" : look.dark;
  roundRect(-17, -30, 8, 3.2, 1);
  ctx.fill();
  if (!wreck) {
    turretPath();                                          // 포탑 테두리 전체가 네온
    neonStroke(g, breathe);
    neonLine(g, 3, -27.6, 15.5, -26, breathe);             // 바이저 안 빛나는 줄
    neonLine(g, -16, -22, 16, -22, breathe * 0.8);         // 포탑 옆 빛나는 틈
  }
  if (wreck) {                                                // 불씨
    glowAt("255, 110, 30", -4, -24, 10, 0.35 + 0.3 * Math.sin(now / 90));
  }
  if (!wreck && t.hitFlash > 0) {                             // 맞은 직후 몸 전체가 하얗게 번쩍
    ctx.globalAlpha = t.hitFlash * 0.85;
    ctx.fillStyle = "#ffffff";
    turretPath();
    ctx.fill();
    hullPath();
    ctx.fill();
    podPath();
    ctx.fill();
    trackPath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  if (wreck) return;

  if (t.noBar) return;                         // 타이틀 장식용 탱크

  // ---- 머리 위 체력바 (혼자 하기에서는 이름도) ----
  const top = t.y - 58 * k;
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
    // 땅 가까이 날 때 포탄 불빛이 땅을 비춤
    const gap = groundY(s.x) - s.y;
    if (gap < 170 && gap > 0) {
      ctx.globalCompositeOperation = "lighter";
      drawGlow("255, 150, 60", s.x, groundY(s.x) + 2, 60, (1 - gap / 170) * 0.35);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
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
      if (p.fire) {                           // 불덩이: 식을수록 색이 바뀌고 커짐 ("screen"으로 섞어 부드럽게 밝아짐)
        const r = p.size * (0.7 + (1 - life) * 1.1);
        ctx.globalCompositeOperation = "screen";
        drawGlow(life > 0.6 ? "255, 200, 90" : (life > 0.3 ? "255, 120, 30" : "190, 50, 20"), p.x, p.y, r * 1.25, Math.min(1, life * 1.5) * 0.85);
        ctx.globalCompositeOperation = "source-over";
        continue;
      }
      if (p.spark) {                          // 불꽃 줄기: 속도 방향으로 늘어진 선
        ctx.strokeStyle = life > 0.5 ? "#fff3c4" : "#ffab40";
        ctx.globalAlpha = clamp(life * 1.5, 0, 1);
        ctx.lineWidth = p.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = p.color;
      if (p.smoke) {                          // 연기: 가장자리가 부드러운 뭉게구름, 점점 커지며 옅어짐
        const r = p.size * (1 + (1 - life) * 1.3) * 1.7;
        ctx.globalAlpha = clamp(life * 1.4, 0, 1);
        ctx.drawImage(smokeSprite(p.color), p.x - r, p.y - r, r * 2, r * 2);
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
      light.addColorStop(0, "rgba(255, 235, 190, " + (0.6 * (1 - f * 2)) + ")");
      light.addColorStop(0.4, "rgba(255, 150, 40, " + (0.35 * (1 - f * 2)) + ")");
      light.addColorStop(1, "rgba(255, 80, 0, 0)");
      ctx.globalCompositeOperation = "screen";      // 여러 빛이 겹쳐도 하얀 원판처럼 타지 않게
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

// 맞은 자리에서 사방으로 뻗는 하얀 충격선 (아주 잠깐)
function drawImpacts() {
  for (let i = 0; i < impacts.length; i++) {
    const m = impacts[i];
    const f = m.t / IMPACT_TIME;
    const ease = 1 - (1 - f) * (1 - f);
    ctx.fillStyle = "rgba(255, 255, 255, " + (1 - f) + ")";
    for (let k = 0; k < 12; k++) {
      const a = m.rot + k * Math.PI / 6 + (k % 3) * 0.15;
      const len = m.size * (k % 2 === 0 ? 1 : 0.65);
      const r0 = m.size * 0.25 + len * 0.5 * ease, r1 = m.size * 0.35 + len * (0.6 + 0.8 * ease);
      const w = 0.07 * (1 - f * 0.6);
      ctx.beginPath();
      ctx.moveTo(m.x + Math.cos(a - w) * r0, m.y + Math.sin(a - w) * r0);
      ctx.lineTo(m.x + Math.cos(a) * r1, m.y + Math.sin(a) * r1);
      ctx.lineTo(m.x + Math.cos(a + w) * r0, m.y + Math.sin(a + w) * r0);
      ctx.closePath();
      ctx.fill();
    }
    if (f < 0.45) {
      ctx.globalAlpha = 1 - f / 0.45;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size * 0.28 * (1 - f), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawFloaters() {
  for (let i = 0; i < floaters.length; i++) {
    const f = floaters[i];
    const s = worldToScreen(f.x, f.y);
    ctx.globalAlpha = clamp(1.6 - f.t, 0, 1);
    // 톡 튀어나와 크게 부풀었다가 제자리로 (큰 숫자는 처음에 부르르 떨림)
    let pop = 1;
    if (f.t < 0.08) pop = 0.5 + f.t / 0.08 * 0.85;
    else if (f.t < 0.22) pop = 1.35 - (f.t - 0.08) / 0.14 * 0.35;
    const size = f.size || 30;
    const jit = size > 36 && f.t < 0.3 ? (0.3 - f.t) * (size - 30) * 0.25 : 0;
    bigText(f.text, s.x + rand(-jit, jit), s.y - f.t * 50 + rand(-jit, jit), size * pop, f.color, "center", "rgba(0, 0, 0, 0.55)", 5);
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

