// ================================================================
// 15. 재미 요소 (설정은 01-config.js의 EVENTS · TWISTS)
//   - 보급 상자: 낙하산을 달고 떨어짐. 포탄으로 맞히거나 탱크로 밟으면 특수탄·체력
//   - 라운드 특별 규칙 (둘이 하기): 저중력, 폭풍, 메가 폭발 …
//   - 서든 데스 (둘이 하기): 라운드가 길어지면 데미지가 커짐
//   - 연속 명중: 같은 탱크가 연달아 맞히면 "3연속 명중!"
// ================================================================
let twist = null;              // 이번 라운드 특별 규칙 (TWISTS 중 하나, 없으면 null)
let lastTwistId = "";
let turnCount = 0;             // 이번 라운드에서 지나간 차례 수
let suddenDeath = false;
let suddenDeathTime = 0;       // 서든 데스(또는 2단계)가 시작된 뒤 지난 시간 (안내 글자용)
let suddenDeathLevel = 0;      // 0 없음, 1 서든 데스, 2 서든 데스 2단계
let crates = [];               // 보급 상자 { x, y, vy, landed, item, t, swing }
let turnsSinceCrate = 0;
const CRATE_SCALE = 1.4;       // 상자 크기 (멀리서도 잘 보이게)

// ----- 규칙에 따라 바뀌는 값 -----
function gravityNow() {
  return CONFIG.gravity * (twist !== null && twist.gravity ? twist.gravity : 1);
}
function windScale() {
  return twist !== null && twist.wind ? twist.wind : 1;
}
function blastScale() {
  return twist !== null && twist.blast ? twist.blast : 1;
}
function ammoScale() {
  return twist !== null && twist.ammo ? twist.ammo : 1;
}
function damageScale() {
  if (!suddenDeath) return 1;
  return suddenDeathLevel >= 2 ? EVENTS.suddenDeath2Damage : EVENTS.suddenDeathDamage;
}
// 라운드 시작 안내 시간 (특별 규칙이 있으면 읽을 시간을 조금 더)
function introTime() {
  return CONFIG.roundIntroTime + (twist !== null ? 0.8 : 0);
}

// 라운드가 시작될 때 (탱크를 만들기 전에 불림: 무기고 개방이 탄약 수에 들어가야 해서)
function resetEvents() {
  twist = null;
  if (gameMode === "pvp" && roundNumber >= EVENTS.twistFromRound) {
    const list = TWISTS.filter(function (w) { return w.id !== lastTwistId; });
    twist = list[Math.floor(Math.random() * list.length)];
    lastTwistId = twist.id;
  }
  if (roundNumber === 1) lastTwistId = "";
  turnCount = 0;
  suddenDeath = false;
  suddenDeathLevel = 0;
  suddenDeathTime = 0;
  crates = [];
  turnsSinceCrate = 0;
  resetField();
}

// 차례가 시작될 때마다
function eventsOnTurn() {
  turnCount = turnCount + 1;
  turnsSinceCrate = turnsSinceCrate + 1;

  // 서든 데스
  if (gameMode === "pvp" && EVENTS.suddenDeathTurn > 0 && turnCount === EVENTS.suddenDeathTurn + 1) {
    suddenDeath = true;
    suddenDeathLevel = 1;
    suddenDeathTime = 0;
    soundSiren();
  }

  // 서든 데스 2단계 (데미지가 더 커져서 라운드가 끝없이 길어지지 않음)
  if (suddenDeath && EVENTS.suddenDeath2Turn > 0 && turnCount === EVENTS.suddenDeath2Turn + 1) {
    suddenDeathLevel = 2;
    suddenDeathTime = 0;                                         // 큰 안내를 한 번 더 보여 줌
    soundSiren();
  }

  // 보급 상자 (보급 대잔치면 2차례마다, 2개까지)
  const plenty = twist !== null && twist.crates;
  const every = plenty ? 2 : EVENTS.crateEvery;
  const max = plenty ? 2 : 1;
  const first = plenty ? 2 : EVENTS.crateFirstTurn;
  if (turnCount >= first && crates.length < max && (turnCount === first || turnsSinceCrate >= every)) {
    spawnCrate();
  }
}

// ----------------------------------------------------------------
// 보급 상자
// ----------------------------------------------------------------
function pickCrateItem() {
  let total = 0;
  for (let i = 0; i < EVENTS.crateItems.length; i++) total = total + EVENTS.crateItems[i].weight;
  let r = Math.random() * total;
  for (let i = 0; i < EVENTS.crateItems.length; i++) {
    r = r - EVENTS.crateItems[i].weight;
    if (r <= 0) return EVENTS.crateItems[i].item;
  }
  return "heavy";
}

function spawnCrate() {
  for (let tries = 0; tries < 30; tries++) {
    const x = rand(WORLD_W * 0.2, WORLD_W * 0.8);                 // 가운데 쪽, 탱크·다른 상자와 떨어진 곳
    if (tanks.some(function (t) { return !t.dead && Math.abs(t.x - x) < 120; })) continue;
    if (crates.some(function (c) { return Math.abs(c.x - x) < 150; })) continue;
    const topY = SCREEN_H - SCREEN_H / Math.min(cam.zoom, camTargetZoom) - 40;   // 화면 맨 위보다 조금 위
    crates.push({ x: x, y: Math.min(topY, groundY(x) - 300), vy: 0, landed: false, item: pickCrateItem(), t: 0, swing: rand(0, 6) });
    turnsSinceCrate = 0;
    soundCrate();
    return;
  }
}

// 상자 몸통 가운데
function crateCenterY(c) {
  return c.y - 13 * CRATE_SCALE;
}

function updateCrates(dt) {
  for (let i = crates.length - 1; i >= 0; i--) {
    const c = crates[i];
    c.t = c.t + dt;
    const g = groundY(c.x);
    if (!c.landed) {
      c.y = c.y + EVENTS.crateFallSpeed * dt;                     // 낙하산이라 천천히, 일정하게
      if (c.y >= g) {
        c.y = g;
        c.landed = true;
        c.t = 0;
        for (let k = 0; k < 8; k++) addSmoke(c.x + rand(-16, 16), g - 2, rand(-40, 40), rand(-25, -5), rand(0.4, 0.7), rand(4, 7), "rgba(150, 130, 110, 0.4)");
        tone(140, 0.12, "sine", 0.25, 70);
      }
    } else if (c.y < g - 0.5) {                                   // 땅이 파이면 떨어짐
      c.vy = c.vy + CONFIG.gravity * dt;
      c.y = Math.min(g, c.y + c.vy * dt);
    } else {
      c.y = g;
      c.vy = 0;
    }
    if (c.y > SCREEN_H + 100) crates.splice(i, 1);

    // 탱크가 밟거나, 떨어지던 상자가 탱크에 닿으면 그 탱크가 가져감
    if (state !== "play") continue;
    for (let k = 0; k < tanks.length; k++) {
      const t = tanks[k];
      if (t.dead) continue;
      if (Math.abs(t.x - c.x) < 22 * t.scale + 14 && Math.abs(tankCenterY(t) - crateCenterY(c)) < 30 * t.scale) {
        collectCrate(c, t);
        break;
      }
    }
  }
}

// 포탄이 상자에 닿았는지 (닿으면 거기서 터짐)
function shellHitsCrate(s) {
  for (let i = 0; i < crates.length; i++) {
    const c = crates[i];
    if (Math.abs(s.x - c.x) < 16 * CRATE_SCALE && Math.abs(s.y - crateCenterY(c)) < 16 * CRATE_SCALE) return true;
  }
  return false;
}

// 폭발이 상자에 닿으면 쏜 탱크가 가져감
function blastCrates(x, y, r, who) {
  for (let i = crates.length - 1; i >= 0; i--) {
    const c = crates[i];
    const dx = c.x - x, dy = crateCenterY(c) - y;
    if (dx * dx + dy * dy < (r + 16 * CRATE_SCALE) * (r + 16 * CRATE_SCALE)) {
      if (who !== null) collectCrate(c, who);
      else crates.splice(i, 1);
    }
  }
}

function collectCrate(c, t) {
  const i = crates.indexOf(c);
  if (i < 0) return;
  crates.splice(i, 1);
  let item = c.item;
  if (item === "heal" && t.hp >= t.maxHP) item = "heavy";       // 체력이 가득이면 대신 대형탄
  if (item === "shield" && t.shield) item = "heavy";            // 이미 방어막이 있으면 대신 대형탄
  let text, color;
  if (item === "shield") {
    t.shield = true;
    t.shieldHit = false;
    t.shieldT = 0;
    text = "방어막!";
    color = "#7fdcff";
  } else if (item === "heal") {
    const before = t.hp;
    t.hp = Math.min(t.maxHP, t.hp + EVENTS.crateHeal);
    text = "체력 +" + Math.round(t.hp - before);
    color = "#8ff0b4";
  } else {
    const w = WEAPONS[weaponIndex(item)];
    t.ammo[item] = (t.ammo[item] || 0) + 1;
    text = w.name + " +1";
    color = w.color;
  }
  showFloater(t.x, t.y - 100 * t.scale, text, color);
  soundPickup();
  const cy = crateCenterY(c);
  addBlast(c.x, cy, 50);
  for (let k = 0; k < 18; k++) {
    const a = rand(0, Math.PI * 2), sp = rand(60, 220);
    addParticle(c.x, cy, Math.cos(a) * sp, Math.sin(a) * sp - 60, rand(0.4, 0.8), rand(2, 4), k % 2 === 0 ? "#ffe08a" : color, CONFIG.gravity * 0.4, true);
  }
  for (let k = 0; k < 6; k++) {                                   // 부서진 나무 조각
    const a = rand(-Math.PI * 0.9, -Math.PI * 0.1), sp = rand(120, 260);
    addChunk(c.x, cy, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.7, 1.1), rand(3, 5), k % 2 === 0 ? "#b98545" : "#7a5228");
  }
}

// 발사가 끝났을 때: 이번에 맞은 방어막은 깨짐
function breakShields() {
  for (let k = 0; k < tanks.length; k++) {
    const t = tanks[k];
    if (!t.shield || !t.shieldHit) continue;
    t.shield = false;
    t.shieldHit = false;
    const cy = tankCenterY(t);
    showFloater(t.x, t.y - 100 * t.scale, "방어막 깨짐", "#7fdcff");
    tone(1800, 0.25, "triangle", 0.15, 600);
    for (let i = 0; i < 20; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(80, 240);
      addParticle(t.x + Math.cos(a) * 34 * t.scale, cy + Math.sin(a) * 30 * t.scale, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.3, 0.6), rand(2, 3.5), i % 2 === 0 ? "#7fdcff" : "#ffffff", CONFIG.gravity * 0.3, true);
    }
  }
}

// 방어막 (월드 좌표, 탱크 위에 투명한 비눗방울)
function drawShields() {
  const now = performance.now() / 1000;
  for (let k = 0; k < tanks.length; k++) {
    const t = tanks[k];
    if (!t.shield || t.dead) continue;
    const cy = tankCenterY(t) - 6 * t.scale;
    const rx = 40 * t.scale, ry = 34 * t.scale;
    const pulse = 1 + Math.sin(now * 3 + k) * 0.03;
    drawGlow("127, 220, 255", t.x, cy, rx * 1.6, 0.22);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(t.x, cy);
    ctx.scale(pulse, pulse);
    const fill = ctx.createRadialGradient(-rx * 0.3, -ry * 0.4, 0, 0, 0, rx);
    fill.addColorStop(0, "rgba(200, 245, 255, 0.10)");
    fill.addColorStop(0.75, "rgba(127, 220, 255, 0.06)");
    fill.addColorStop(1, "rgba(127, 220, 255, 0.28)");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(160, 235, 255, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 둘레를 도는 반짝임
    const a = now * 2.2 + k;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, a, a + 0.6);
    ctx.stroke();
    ctx.restore();
  }
}

// 연속 명중: 쏜 포탄이 모두 사라졌을 때 불림
function eventsOnVolleyEnd(t, hit) {
  if (t === null) return;
  if (!hit) {
    t.streak = 0;
    return;
  }
  t.streak = (t.streak || 0) + 1;
  if (t.streak >= 2) {
    showFloater(t.x, t.y - 100 * t.scale, t.streak + "연속 명중!", "#ff5ad1");
    soundStreak(t.streak);
  }
}

function updateEvents(dt) {
  if (suddenDeath) suddenDeathTime = suddenDeathTime + dt;
  updateCrates(dt);
  updateVortex(dt);
  updatePortals(dt);
}

// ----------------------------------------------------------------
// 그리기
// ----------------------------------------------------------------
// 보급 상자 (월드 좌표)
function drawCrates() {
  for (let i = 0; i < crates.length; i++) {
    const c = crates[i];
    const cy = crateCenterY(c);
    const tilt = c.landed ? 0 : Math.sin(c.t * 2.4 + c.swing) * 0.12;
    if (c.landed) {
      // 바닥에 놓인 상자: 은은하게 숨쉬는 빛
      drawGlow("255, 214, 120", c.x, cy, 60 + Math.sin(c.t * 3) * 6, 0.3);
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.translate(c.x, cy);
    ctx.rotate(tilt);
    ctx.scale(CRATE_SCALE, CRATE_SCALE);
    if (!c.landed) {
      // 낙하산
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-12, -12); ctx.lineTo(-30, -52);
      ctx.moveTo(12, -12); ctx.lineTo(30, -52);
      ctx.moveTo(-4, -12); ctx.lineTo(-10, -56);
      ctx.moveTo(4, -12); ctx.lineTo(10, -56);
      ctx.stroke();
      const panels = ["#f2f2f2", "#f2c14e", "#f2f2f2", "#f2c14e"];
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = panels[k];
        ctx.beginPath();
        ctx.moveTo(0, -50);
        ctx.arc(0, -50, 34, Math.PI + k * Math.PI / 4, Math.PI + (k + 1) * Math.PI / 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      ctx.fillRect(-34, -51, 68, 3);
    }
    // 나무 상자
    ctx.fillStyle = "#a8743a";
    roundRect(-13, -13, 26, 26, 3);
    ctx.fill();
    ctx.fillStyle = "#7a5228";
    ctx.fillRect(-13, -13, 26, 4);
    ctx.fillRect(-13, 9, 26, 4);
    ctx.strokeStyle = "#5c3c1b";
    ctx.lineWidth = 1.5;
    roundRect(-13, -13, 26, 26, 3);
    ctx.stroke();
    drawText("?", 0, 0.5, 15, "#ffe08a", "center", "rgba(60, 35, 10, 0.9)");
    ctx.restore();
  }
}

// 위쪽 가운데 바람 밑: 이번 라운드 특별 규칙 / 서든 데스 표시 (화면 좌표)
function drawEventTags(cx, y) {
  const parts = [];
  if (twist !== null) parts.push({ text: twist.name, color: ACCENT });
  if (vortex !== null && !vortex.fading) {
    const left = Math.max(1, vortex.until - turnCount + 1);
    parts.push({ text: "중력 소용돌이  " + left + "차례", color: "#c39bff" });
  }
  if (portals !== null && !portals.fading) {
    const left = Math.max(1, portals.until - turnCount + 1);
    parts.push({ text: "포탈  " + left + "차례", color: "#5ce1e6" });
  }
  if (suddenDeath) {
    const blink = 0.65 + 0.35 * Math.sin(performance.now() / 180);
    parts.push({ text: "서든 데스" + (suddenDeathLevel >= 2 ? " 2단계" : "") + "  데미지 ×" + damageScale(), color: "rgba(255, 138, 128, " + blink + ")" });
  }
  if (parts.length === 0) return;
  let total = 0;
  for (let i = 0; i < parts.length; i++) total = total + txtWidth(parts[i].text, 13, 600) + (i > 0 ? 22 : 0);
  let x = cx - total / 2;
  for (let i = 0; i < parts.length; i++) {
    if (i > 0) {
      dot(x + 11, y, 1.5, UI_FAINT);
      x = x + 22;
    }
    txt(parts[i].text, x, y, 13, parts[i].color, "left", 600);
    x = x + txtWidth(parts[i].text, 13, 600);
  }
}

// 서든 데스가 시작될 때 가운데에 크게 (2.4초)
function drawSuddenDeathBanner() {
  if (!suddenDeath || suddenDeathTime > 2.4) return;
  const time = suddenDeathTime;
  const fade = Math.min(easeOut(time / 0.25), clamp((2.4 - time) / 0.5, 0, 1));
  const edge = ctx.createRadialGradient(SCREEN_W / 2, SCREEN_H / 2, SCREEN_H * 0.4, SCREEN_W / 2, SCREEN_H / 2, SCREEN_W * 0.7);
  edge.addColorStop(0, "rgba(255, 0, 0, 0)");
  edge.addColorStop(1, "rgba(255, 30, 30, " + (0.2 + 0.2 * Math.sin(time * 9)) * fade + ")");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.globalAlpha = fade;
  const rise = (1 - easeOut(time / 0.4)) * 12;
  if (suddenDeathLevel >= 2) headline("SUDDEN DEATH II", "서든 데스 2단계", "이제부터 데미지 " + EVENTS.suddenDeath2Damage + "배", 320 + rise, "#ff5a4e", UI_TEXT, 50);
  else headline("SUDDEN DEATH", "서든 데스", "이제부터 데미지 " + EVENTS.suddenDeathDamage + "배", 320 + rise, "#ff8a80", UI_TEXT, 50);
  ctx.globalAlpha = 1;
}

// ----------------------------------------------------------------
// 승리 축하 (라운드 끝·결과 화면): 이긴 탱크가 폴짝폴짝 뛰며 포신으로 불꽃놀이
// ----------------------------------------------------------------
let rockets = [];              // 올라가는 불꽃 { x, y, vx, vy, t, fuse, rgb }
let sparkles = [];             // 터진 불꽃 조각 { x, y, vx, vy, life, maxLife, rgb, size }
let celebrateTimer = 0;
let confetti = [];             // 결과 화면 색종이 { x, y, vy, t, sway, swayF, rot, spin, flip, flipF, w, h, color }
const GOLD_RGB = "255, 214, 120";

// 지금 축하할 팀 (없으면 null)
function celebrateTeam() {
  if (state === "roundEnd") {
    if (roundWinner === "draw") return null;
    if (gameMode === "pve" && roundWinner !== "blue") return null;
    return roundWinner;
  }
  if (state === "result") {
    if (gameMode === "pvp") return matchWinner;
    return pveCleared ? "blue" : null;
  }
  return null;
}

function resetCelebration() {
  rockets = [];
  sparkles = [];
  confetti = [];
  celebrateTimer = 0;
}

function launchRocket(t) {
  const m = tankMuzzle(t);
  // 화면 가운데 위쪽 하늘(제목 글자 둘레)에서 터지도록 거꾸로 계산해서 쏨
  const fuse = rand(0.8, 1.0);
  const g = CONFIG.gravity * 0.35;
  const tx = cam.x + rand(-380, 380) / cam.zoom;
  const ty = SCREEN_H - (SCREEN_H - rand(110, 280)) / cam.zoom;
  rockets.push({ x: m.x, y: m.y, vx: (tx - m.x) / fuse, vy: (ty - m.y - 0.5 * g * fuse * fuse) / fuse, t: 0, fuse: fuse,
    rgb: Math.random() < 0.65 ? hexRGB(t.light).join(", ") : GOLD_RGB });
  t.recoil = 0.6;
  tone(700, 0.35, "sine", 0.06, 1500);
}

function burstRocket(r) {
  const n = 46;
  const ringShape = Math.random() < 0.4;                 // 동그란 고리 모양 / 꽉 찬 공 모양
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2 + rand(-0.05, 0.05);
    const sp = ringShape ? rand(210, 240) : rand(60, 250);
    const rgb = k % 5 === 0 ? "255, 255, 255" : r.rgb;
    sparkles.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(1.0, 1.5), maxLife: 1.5, rgb: rgb, size: rand(1.6, 2.6) });
  }
  sparkles.push({ x: r.x, y: r.y, vx: 0, vy: 0, life: 0.25, maxLife: 0.25, rgb: r.rgb, size: 30, flash: true });   // 터지는 순간 번쩍
  noise(0.3, 0.22, 1400);
  tone(160, 0.25, "sine", 0.18, 60);
}

function updateCelebration(dt) {
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.t = c.t + dt;
    c.y = c.y + c.vy * dt;
    c.x = c.x + (Math.cos(c.t * c.swayF) * c.sway + wind * 0.2) * dt;
    c.rot = c.rot + c.spin * dt;
    c.flip = c.flip + c.flipF * dt;
    if (c.y > groundY(clamp(c.x, 0, WORLD_W)) + 2) confetti.splice(i, 1);   // 땅에 닿으면 사라짐
  }
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.vy = r.vy + CONFIG.gravity * 0.35 * dt;
    r.x = r.x + r.vx * dt;
    r.y = r.y + r.vy * dt;
    r.t = r.t + dt;
    if (Math.random() < dt * 40) sparkles.push({ x: r.x, y: r.y, vx: rand(-20, 20), vy: rand(10, 40), life: 0.35, maxLife: 0.35, rgb: GOLD_RGB, size: 1.4 });
    if (r.t >= r.fuse) {
      burstRocket(r);
      rockets.splice(i, 1);
    }
  }
  for (let i = sparkles.length - 1; i >= 0; i--) {
    const p = sparkles[i];
    p.life = p.life - dt;
    if (p.life <= 0) { sparkles.splice(i, 1); continue; }
    p.vx = p.vx * (1 - dt * 1.6);
    p.vy = p.vy * (1 - dt * 1.6) + 110 * dt;
    p.x = p.x + p.vx * dt;
    p.y = p.y + p.vy * dt;
  }

  const team = celebrateTeam();
  if (team === null) return;
  const winners = aliveTanks(team);
  if (winners.length === 0) return;
  const begin = state === "roundEnd" ? 0.6 : 0;          // 격파 장면을 잠깐 보여 준 뒤에 시작
  if (stateTime < begin || slowMoTime > 0) return;

  // 카메라가 이긴 탱크에게
  let sx = 0;
  for (let i = 0; i < winners.length; i++) sx = sx + winners[i].x;
  camTargetX = sx / winners.length;
  camTargetZoom = 1.25;

  // 폴짝폴짝 + 포신을 위로 흔들흔들
  for (let i = 0; i < winners.length; i++) {
    const w = winners[i];
    w.celebrate = (w.celebrate || 0) + dt;
    w.angle = w.angle + (72 + Math.sin(stateTime * 3 + i) * 10 - w.angle) * (1 - Math.exp(-dt * 6));
    if (w.celebrate > 0.75 + i * 0.15 && !isTankFalling(w)) {
      w.celebrate = 0;
      w.y = w.y - 1;
      w.vy = -230;
      for (let k = 0; k < 6; k++) addSmoke(w.x + rand(-22, 22) * w.scale, w.y, rand(-40, 40), rand(-20, -5), rand(0.4, 0.6), rand(4, 6), "rgba(150, 130, 110, 0.4)");
    }
  }

  // 불꽃놀이
  celebrateTimer = celebrateTimer - dt;
  if (celebrateTimer <= 0) {
    launchRocket(winners[Math.floor(Math.random() * winners.length)]);
    celebrateTimer = state === "result" ? rand(0.4, 0.75) : rand(0.55, 0.8);
  }
}

// 화면을 어둡게 한 뒤에 그려서 불꽃은 밝게 보임
function drawCelebration() {
  if (rockets.length === 0 && sparkles.length === 0 && confetti.length === 0) return;
  beginWorld();
  for (let i = 0; i < confetti.length; i++) {               // 색종이: 뒤집힐 때 얇아지고 뒷면은 살짝 어둡게
    const c = confetti[i];
    const f = Math.cos(c.flip);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.scale(1, Math.max(0.08, Math.abs(f)));
    ctx.fillStyle = c.color;
    ctx.globalAlpha = f > 0 ? 1 : 0.7;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < rockets.length; i++) {
    const r = rockets[i];
    drawGlow(r.rgb, r.x, r.y, 12, 0.8);
  }
  for (let i = 0; i < sparkles.length; i++) {
    const p = sparkles[i];
    const f = p.life / p.maxLife;
    if (p.flash) {
      drawGlow(p.rgb, p.x, p.y, p.size * (2 - f) * 2, f * 0.7);
      continue;
    }
    const twinkle = f < 0.35 && Math.random() < 0.4 ? 0.2 : 1;    // 꺼져 갈 때 반짝반짝
    drawGlow(p.rgb, p.x, p.y, p.size * 3.2, Math.min(1, f * 1.4) * 0.55 * twinkle);
    ctx.globalAlpha = Math.min(1, f * 1.6) * twinkle;
    ctx.fillStyle = "rgb(" + p.rgb + ")";
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  endWorld();
}
