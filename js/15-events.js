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
let suddenDeathTime = 0;       // 서든 데스가 시작된 뒤 지난 시간 (안내 글자용)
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
  return suddenDeath ? EVENTS.suddenDeathDamage : 1;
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
    suddenDeathTime = 0;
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
    parts.push({ text: "서든 데스  데미지 ×" + EVENTS.suddenDeathDamage, color: "rgba(255, 138, 128, " + blink + ")" });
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
  headline("SUDDEN DEATH", "서든 데스", "이제부터 데미지 " + EVENTS.suddenDeathDamage + "배", 320 + rise, "#ff8a80", UI_TEXT, 50);
  ctx.globalAlpha = 1;
}
