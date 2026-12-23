// ================================================================
// 16. 필드 이벤트 (설정은 01-config.js의 FIELD)
//   차례가 시작될 때 가끔 전장에 특별한 일이 일어나요. 그동안은 아무도 못 움직이고 구경!
//     meteor 운석 소나기 : 빨간 표시가 뜬 자리에 운석이 떨어짐
//     lightning 낙뢰    : 노란 표시가 뜬 자리에 번개가 내리침
//     quake 지진        : 땅이 울렁이며 모양이 바뀜
//     vortex 중력 소용돌이: 하늘에 소용돌이가 생겨 몇 차례 동안 포탄을 끌어당김 (가운데에 닿으면 빨려 들어감)
//     portal 포탈       : 하늘에 포탈 두 개가 생김. 한쪽에 들어간 포탄은 다른 쪽에서 같은 방향·속도로 나옴
//   운석·번개는 아무 편도 아니라서 점수·명중률에 안 들어가요.
// ================================================================
let fieldEvent = null;         // 지금 벌어지는 이벤트 { kind, t, ... }
let vortex = null;             // 중력 소용돌이 { x, y, until(이 차례까지), t, grow, fading }
let turnsSinceField = 0;
let pullX = 0, pullY = 0;      // computePull 결과 (매번 새 객체를 만들지 않으려고 전역에 둠)
const VORTEX_CORE = 20;        // 이만큼 가까이 가면 포탄이 빨려 들어감
let portals = null;            // 포탈 한 쌍 { a: {x, y}, b: {x, y}, until, t, grow, fading }
const PORTAL_RX = 30, PORTAL_RY = 30;    // 포탈 크기 (동그라미)
const PORTAL_COOL = 0.25;      // 포탈에서 나온 직후 이 시간(초) 동안은 다시 안 빨려 들어감

const FIELD_INFO = {
  meteor:    { name: "운석 소나기",    label: "METEOR SHOWER", desc: "빨간 표시를 조심하세요!",      color: "#ff8a5c" },
  lightning: { name: "낙뢰",          label: "LIGHTNING",     desc: "번개가 내리쳐요!",              color: "#ffe066" },
  quake:     { name: "지진",          label: "EARTHQUAKE",    desc: "땅 모양이 바뀌어요!",           color: "#d9b38c" },
  vortex:    { name: "중력 소용돌이",  label: "GRAVITY VORTEX", desc: "포탄이 소용돌이 쪽으로 휘어요!", color: "#c39bff" },
  portal:    { name: "포탈",          label: "PORTALS",       desc: "들어간 포탄이 다른 포탈에서 나와요!", color: "#5ce1e6" }
};

function resetField() {
  fieldEvent = null;
  vortex = null;
  portals = null;
  turnsSinceField = 0;
}

// 차례가 시작될 때 불림. 이벤트를 시작했으면 true (그 차례는 이벤트가 끝난 뒤 시작)
function startFieldEvent() {
  turnsSinceField = turnsSinceField + 1;
  if (vortex !== null && !vortex.fading && turnCount > vortex.until) {
    vortex.fading = true;
  }
  if (portals !== null && !portals.fading && turnCount > portals.until) {
    portals.fading = true;
  }
  if (FIELD.chance <= 0 || turnCount < FIELD.firstTurn || turnsSinceField <= FIELD.gap) return false;
  if (Math.random() >= FIELD.chance) return false;

  const options = FIELD.events.filter(function (e) {
    return !(e.kind === "vortex" && vortex !== null) && !(e.kind === "portal" && portals !== null);
  });
  if (options.length === 0) return false;
  let total = 0;
  for (let i = 0; i < options.length; i++) total = total + options[i].weight;
  let r = Math.random() * total;
  let kind = options[0].kind;
  for (let i = 0; i < options.length; i++) {
    r = r - options[i].weight;
    if (r <= 0) { kind = options[i].kind; break; }
  }

  turnsSinceField = 0;
  fieldEvent = { kind: kind, t: 0, done: false };
  if (kind === "meteor") setupMeteors();
  if (kind === "lightning") setupLightning();
  if (kind === "quake") setupQuake();
  if (kind === "vortex") setupVortex();
  if (kind === "portal") setupPortals();
  phase = "event";
  phaseTime = 0;
  soundFieldAlarm();
  return true;
}

// 이벤트 진행 (phase가 "event"일 때 매 프레임)
function updateFieldEvent(dt) {
  const e = fieldEvent;
  e.t = e.t + dt;
  if (e.kind === "meteor") updateMeteors(e, dt);
  if (e.kind === "lightning") updateLightning(e, dt);
  if (e.kind === "quake") updateQuake(e, dt);
  if ((e.kind === "vortex" || e.kind === "portal") && e.t > 1.8) e.done = true;

  if (e.done && !tanks.some(function (t) { return !t.dead && isTankFalling(t); })) {   // 밀려나거나 떨어지는 탱크가 멈춘 뒤에
    fieldEvent = null;
    // 이벤트로 한 편이 모두 부서졌거나 차례인 탱크가 부서졌으면 정리 단계로
    if (turnTank.dead || aliveTanks("blue").length === 0 || aliveTanks("red").length === 0) {
      startSettle();
      return;
    }
    phase = "aim";
    phaseTime = 0;
    aimCameraAtAll();
    if (turnTank.ai !== null) startAITurn(turnTank);      // 바뀐 땅·소용돌이를 보고 조준
  }
}

// 운석·번개 폭발 (쏜 탱크가 없는 폭발)
function fieldExplode(x, y, radius, damage, size) {
  const keep = lastShooter;
  lastShooter = null;
  explode({ x: x, y: y, radius: radius, damage: damage, size: size, trail: [], path: [], primary: false, owner: null });
  lastShooter = keep;
}

// 겹치지 않게 x 자리 n개 고르기
function pickSpots(n, gapX) {
  const xs = [];
  for (let tries = 0; tries < 200 && xs.length < n; tries++) {
    const x = rand(WORLD_W * 0.06, WORLD_W * 0.94);
    if (xs.every(function (o) { return Math.abs(o - x) > gapX; })) xs.push(x);
  }
  return xs;
}

// ----- 운석 소나기 -----
function setupMeteors() {
  const n = Math.round(rand(FIELD.meteorCount[0], FIELD.meteorCount[1]));
  const xs = pickSpots(n, 110);
  const dir = Math.random() < 0.5 ? 1 : -1;
  fieldEvent.meteors = xs.map(function (x, i) {
    return { tx: x, delay: 1.1 + i * 0.4, vx: dir * 260, vy: 760, x: 0, y: 0, started: false, hit: false };
  });
}
function updateMeteors(e, dt) {
  let left = 0;
  for (let i = 0; i < e.meteors.length; i++) {
    const m = e.meteors[i];
    if (m.hit) continue;
    left = left + 1;
    if (e.t < m.delay) continue;
    if (!m.started) {
      // 1초 뒤에 목표에 닿도록 거꾸로 계산한 자리에서 출발
      m.started = true;
      m.x = m.tx - m.vx * 1.0;
      m.y = groundY(m.tx) - m.vy * 1.0;
      tone(1400, 0.9, "sine", 0.06, 300);
    }
    const steps = 4;
    for (let k = 0; k < steps && !m.hit; k++) {
      m.x = m.x + m.vx * dt / steps;
      m.y = m.y + m.vy * dt / steps;
      let hitTank = false;
      for (let j = 0; j < tanks.length; j++) {
        const t = tanks[j];
        if (t.dead) continue;
        const dx = m.x - t.x, dy = m.y - tankCenterY(t), r = tankHitRadius(t);
        if (dx * dx + dy * dy < r * r) hitTank = true;
      }
      if (hitTank || m.y >= groundY(m.x)) {
        m.hit = true;
        fieldExplode(m.x, Math.min(m.y, groundY(m.x)), FIELD.meteorRadius, FIELD.meteorDamage, 1.1);
      }
    }
    if (!m.hit) {
      // 불꼬리
      addParticle(m.x, m.y, rand(-30, 30) - m.vx * 0.1, rand(-30, 30) - m.vy * 0.1, rand(0.25, 0.5), rand(4, 8), Math.random() < 0.5 ? "#ffb347" : "#ff5a1f", 0, true);
      if (Math.random() < 0.5) addSmoke(m.x, m.y, rand(-10, 10), rand(-20, 0), rand(0.6, 1), rand(5, 9), "rgba(70, 60, 60, 0.45)");
    }
  }
  if (left === 0 && e.t > e.meteors[e.meteors.length - 1].delay + 1.6) e.done = true;
  if (e.meteors.length === 0) e.done = true;
}

// ----- 낙뢰 -----
function setupLightning() {
  const n = FIELD.lightningCount;
  const alive = tanks.filter(function (t) { return !t.dead; });
  const xs = [];
  for (let i = 0; i < n; i++) {
    // 절반은 아무 탱크 근처, 나머지는 아무 데나 (피할 수는 없지만 빗나갈 수도 있음)
    let x;
    if (alive.length > 0 && Math.random() < 0.6) x = alive[Math.floor(Math.random() * alive.length)].x + rand(-170, 170);
    else x = rand(WORLD_W * 0.06, WORLD_W * 0.94);
    xs.push(clamp(x, 30, WORLD_W - 30));
  }
  fieldEvent.bolts = xs.map(function (x, i) {
    return { x: x, delay: 1.3 + i * 0.55, struck: false, life: 0, points: null };
  });
}
function updateLightning(e, dt) {
  let lastTime = 0;
  for (let i = 0; i < e.bolts.length; i++) {
    const b = e.bolts[i];
    lastTime = Math.max(lastTime, b.delay);
    if (b.struck) {
      b.life = b.life - dt;
      continue;
    }
    if (e.t < b.delay) continue;
    b.struck = true;
    b.life = 0.4;
    // 하늘 맨 위부터 땅까지 지그재그 선
    const gy = groundY(b.x);
    const top = SCREEN_H - SCREEN_H / cam.zoom - 20;
    const pts = [];
    let x = b.x + rand(-60, 60);
    const n = 14;
    for (let k = 0; k <= n; k++) {
      const y = top + (gy - top) * k / n;
      const toward = b.x + (x - b.x) * (1 - k / n);
      pts.push({ x: k === n ? b.x : toward + rand(-22, 22), y: y });
    }
    b.points = pts;
    flashTime = 0.15;
    soundThunder();
    fieldExplode(b.x, gy, FIELD.lightningRadius, FIELD.lightningDamage, 0.8);
  }
  if (e.t > lastTime + 1.0) e.done = true;
}

// ----- 지진 -----
function setupQuake() {
  // 땅 전체를 더하고 뺄 모양 (부드러운 물결 3개를 겹침)
  const d = new Float32Array(WORLD_W + 1);
  const waves = [];
  for (let i = 0; i < 3; i++) waves.push({ a: rand(0.4, 1), f: rand(2, 6), p: rand(0, Math.PI * 2) });
  for (let x = 0; x <= WORLD_W; x++) {
    let v = 0;
    for (let i = 0; i < waves.length; i++) v = v + waves[i].a * Math.sin(x / WORLD_W * Math.PI * 2 * waves[i].f + waves[i].p);
    d[x] = v / 2 * FIELD.quakeHeight;
  }
  fieldEvent.delta = d;
  fieldEvent.applied = 0;
  fieldEvent.steps = 6;
}
function updateQuake(e, dt) {
  // 1초 동안 여섯 번에 나눠서 땅을 움직임 (흔들릴 때마다 우르릉)
  const due = Math.min(e.steps, Math.floor((e.t - 0.9) / 0.18) + 1);
  while (e.applied < due) {
    e.applied = e.applied + 1;
    for (let x = 0; x <= WORLD_W; x++) {
      const v = e.delta[x] / e.steps;
      ground[x] = clamp(ground[x] - v, 170, GROUND_LIMIT);
      groundOriginal[x] = groundOriginal[x] - v;
    }
    markTerrainDirty(0, WORLD_W);
    shake(0.3, 9);
    noise(0.35, 0.35, 180);
    for (let k = 0; k < 10; k++) {
      const x = rand(0, WORLD_W);
      addSmoke(x, groundY(x) - 2, rand(-20, 20), rand(-30, -8), rand(0.6, 1.1), rand(6, 11), "rgba(150, 130, 110, 0.35)");
    }
  }
  if (e.applied >= e.steps && e.t > 0.9 + e.steps * 0.18 + 0.6) e.done = true;
}

// ----- 중력 소용돌이 -----
function setupVortex() {
  // 탱크들 사이 하늘 어딘가
  const blue = aliveTanks("blue"), red = aliveTanks("red");
  const a = blue.length > 0 ? blue[0].x : WORLD_W * 0.2;
  const b = red.length > 0 ? red[0].x : WORLD_W * 0.8;
  const x = clamp((a + b) / 2 + rand(-0.18, 0.18) * Math.abs(b - a), WORLD_W * 0.25, WORLD_W * 0.75);
  let top = SCREEN_H;
  for (let k = -100; k <= 100; k += 20) top = Math.min(top, groundY(x + k));
  vortex = { x: x, y: Math.max(-60, top - rand(170, 250)), until: turnCount + FIELD.vortexTurns - 1, t: 0, grow: 0, fading: false };
  tone(90, 1.4, "sine", 0.35, 45);
  tone(600, 1.2, "triangle", 0.05, 150);
}
// 소용돌이 세기 (생길 때 커지고, 끝날 때 작아짐)
function vortexStrength() {
  return vortex === null ? 0 : vortex.grow;
}
// (x, y)에서 소용돌이가 끌어당기는 힘 → pullX, pullY. 가운데에 닿으면 true
function computePull(x, y) {
  pullX = 0;
  pullY = 0;
  if (vortex === null) return false;
  const s = vortex.grow;
  const dx = vortex.x - x, dy = vortex.y - y;
  const d2 = dx * dx + dy * dy;
  const inv = FIELD.vortexPower * s / (d2 + 3600) / Math.sqrt(d2 + 1);
  pullX = dx * inv;
  pullY = dy * inv;
  return s > 0.5 && d2 < VORTEX_CORE * VORTEX_CORE;
}
// 포탄이 소용돌이 가운데로 빨려 들어감
function swallowShell(s) {
  removeShell(s);
  for (let k = 0; k < 16; k++) {
    const a = rand(0, Math.PI * 2), sp = rand(40, 140);
    addParticle(vortex.x, vortex.y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.3, 0.6), rand(2, 4), k % 2 === 0 ? "#c39bff" : "#ffffff", 0, true);
  }
  if (s.primary) showFloater(vortex.x, vortex.y - 40, "빨려 들어갔다!", "#c39bff");
  tone(500, 0.35, "sine", 0.15, 60);
}
function updateVortex(dt) {
  if (vortex === null) return;
  vortex.t = vortex.t + dt;
  if (vortex.fading) {
    vortex.grow = Math.max(0, vortex.grow - dt);
    if (vortex.grow <= 0) vortex = null;
  } else {
    vortex.grow = Math.min(1, vortex.grow + dt / 1.2);
  }
}

// ----- 포탈 -----
// 이 x 근처 하늘의 높이 (땅에서 h만큼 위)
function skyAbove(x, h) {
  let top = SCREEN_H;
  for (let k = -80; k <= 80; k += 20) top = Math.min(top, groundY(x + k));
  return Math.max(-80, top - h);
}
function setupPortals() {
  // 맵 가운데 하늘에 동그라미 두 개 (하나는 낮게, 하나는 높게. 소용돌이와는 떨어지게)
  let best = null;
  for (let tries = 0; tries < 40; tries++) {
    const ax = rand(WORLD_W * 0.36, WORLD_W * 0.46), bx = rand(WORLD_W * 0.54, WORLD_W * 0.64);
    const low = rand(110, 160), high = rand(260, 340);
    const lowFirst = Math.random() < 0.5;
    const a = { x: ax, y: skyAbove(ax, lowFirst ? low : high) }, b = { x: bx, y: skyAbove(bx, lowFirst ? high : low) };
    if (vortex !== null && (Math.hypot(a.x - vortex.x, a.y - vortex.y) < 220 || Math.hypot(b.x - vortex.x, b.y - vortex.y) < 220)) continue;
    best = Math.random() < 0.5 ? { a: a, b: b } : { a: b, b: a };
    break;
  }
  if (best === null) best = { a: { x: WORLD_W * 0.42, y: skyAbove(WORLD_W * 0.42, 130) }, b: { x: WORLD_W * 0.58, y: skyAbove(WORLD_W * 0.58, 300) } };
  portals = { a: best.a, b: best.b, until: turnCount + FIELD.portalTurns - 1, t: 0, grow: 0, fading: false };
  tone(300, 0.5, "sine", 0.15, 900);
  tone(450, 0.5, "triangle", 0.08, 1350, 0.1);
}
// (x, y)가 포탈 안이면 1(a) 또는 2(b), 아니면 0
function portalHit(x, y) {
  if (portals === null || portals.grow < 0.6) return 0;
  let dx = (x - portals.a.x) / PORTAL_RX, dy = (y - portals.a.y) / PORTAL_RY;
  if (dx * dx + dy * dy < 1) return 1;
  dx = (x - portals.b.x) / PORTAL_RX;
  dy = (y - portals.b.y) / PORTAL_RY;
  if (dx * dx + dy * dy < 1) return 2;
  return 0;
}
// 포탄을 반대쪽 포탈로 옮김 (속도는 그대로)
function teleportShell(s, which) {
  const from = which === 1 ? portals.a : portals.b;
  const to = which === 1 ? portals.b : portals.a;
  s.x = to.x;
  s.y = to.y;
  s.portalCool = PORTAL_COOL;
  // 궤적은 끊어서 (화면을 가로지르는 선이 안 생기게)
  if (s.trail.length > 1) fadingTrails.push({ points: s.trail, t: TRAIL_FADE_TIME });
  s.trail = [];
  if (s.primary) {
    s.path.push({ x: from.x, y: from.y });
    s.path.push({ br: true });                 // 지난번 궤적 그릴 때 여기서 끊김
    s.path.push({ x: to.x, y: to.y });
  }
  const colors = ["#5ce1e6", "#ff6ad5"];
  for (let k = 0; k < 14; k++) {
    const a = rand(0, Math.PI * 2), sp = rand(40, 160);
    addParticle(from.x, from.y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.3, 0.5), rand(2, 4), colors[which - 1], 0, true);
    addParticle(to.x, to.y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.3, 0.5), rand(2, 4), colors[2 - which], 0, true);
  }
  tone(500, 0.18, "sine", 0.15, 1400);
}
function updatePortals(dt) {
  if (portals === null) return;
  portals.t = portals.t + dt;
  if (portals.fading) {
    portals.grow = Math.max(0, portals.grow - dt);
    if (portals.grow <= 0) portals = null;
  } else {
    portals.grow = Math.min(1, portals.grow + dt / 1.0);
  }
}

// ----------------------------------------------------------------
// 그리기
// ----------------------------------------------------------------
// 월드 좌표: 소용돌이, 운석·번개 경고 표시, 운석, 번개
function drawFieldWorld() {
  if (vortex !== null) drawVortex();
  if (portals !== null) {
    drawPortal(portals.a, "92, 225, 230", 0);
    drawPortal(portals.b, "255, 106, 213", 1);
  }
  const e = fieldEvent;
  if (e === null) return;
  const blink = 0.5 + 0.5 * Math.sin(e.t * 14);
  if (e.kind === "meteor") {
    for (let i = 0; i < e.meteors.length; i++) {
      const m = e.meteors[i];
      if (m.hit) continue;
      drawWarnMarker(m.tx, "#ff6a4d", blink, (FIELD.meteorRadius * CONFIG.blastRadius));
      if (m.started) {
        drawGlow("255, 150, 60", m.x, m.y, 34, 0.8);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#5a4036";
        ctx.beginPath();
        ctx.arc(m.x, m.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffcf7a";
        ctx.beginPath();
        ctx.arc(m.x - 2, m.y - 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (e.kind === "lightning") {
    for (let i = 0; i < e.bolts.length; i++) {
      const b = e.bolts[i];
      if (!b.struck) {
        if (e.t > b.delay - 1.2) drawWarnMarker(b.x, "#ffe066", blink, FIELD.lightningRadius * CONFIG.blastRadius);
        continue;
      }
      if (b.life <= 0 || b.points === null) continue;
      const a = b.life / 0.4;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0 ? "rgba(255, 240, 150, " + (0.35 * a) + ")" : "rgba(255, 255, 255, " + a + ")";
        ctx.lineWidth = pass === 0 ? 10 : 3;
        ctx.beginPath();
        ctx.moveTo(b.points[0].x, b.points[0].y);
        for (let k = 1; k < b.points.length; k++) ctx.lineTo(b.points[k].x, b.points[k].y);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
    }
  }
}

// 땅 위 경고 표시: 깜박이는 고리 + 느낌표
function drawWarnMarker(x, color, blink, r) {
  const y = groundY(x);
  ctx.globalAlpha = 0.35 + 0.55 * blink;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y - 2, r, r * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  drawText("!", x, y - 34, 30, color, "center", "rgba(0, 0, 0, 0.6)");
}

function drawVortex() {
  const v = vortex;
  const s = v.grow;
  if (s <= 0) return;
  drawGlow("150, 90, 255", v.x, v.y, 120 * s, 0.45 * s);
  ctx.globalAlpha = 1;
  // 빙글빙글 도는 팔 4개
  ctx.lineCap = "round";
  for (let arm = 0; arm < 4; arm++) {
    const base = arm * Math.PI / 2 - v.t * 2.2;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const r = (14 + k * 3.6) * s;
      const a = base + k * 0.16;
      const x = v.x + Math.cos(a) * r, y = v.y + Math.sin(a) * r * 0.85;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(205, 175, 255, " + (0.55 * s) + ")";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  ctx.lineCap = "butt";
  // 가운데 검은 구멍
  ctx.fillStyle = "#07030f";
  ctx.beginPath();
  ctx.arc(v.x, v.y, 13 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(220, 200, 255, " + (0.9 * s) + ")";
  ctx.lineWidth = 2;
  ctx.stroke();
}

// 포탈 하나: 빛나는 동그라미 테두리 + 안쪽으로 빨려 드는 고리
function drawPortal(p, rgb, side) {
  const s = portals.grow;
  if (s <= 0) return;
  const rx = PORTAL_RX * s, ry = PORTAL_RY * s;
  drawGlow(rgb, p.x, p.y, 70 * s, 0.45 * s);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(6, 8, 20, " + (0.85 * s) + ")";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // 안쪽 고리 (작아지면서 안으로 빨려 드는 느낌)
  for (let k = 0; k < 3; k++) {
    const f = ((portals.t * 0.8 + k / 3 + side * 0.5) % 1);
    const r = 1 - f;
    ctx.strokeStyle = "rgba(" + rgb + ", " + (0.7 * f * s) + ")";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * r, ry * r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(" + rgb + ", " + s + ")";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, " + (0.7 * s) + ")";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

// 화면 좌표: 이벤트가 시작될 때 가운데에 큰 글자
function drawFieldBanner() {
  const e = fieldEvent;
  if (e === null || e.t > 2.0) return;
  const info = FIELD_INFO[e.kind];
  const fade = Math.min(easeOut(e.t / 0.25), clamp((2.0 - e.t) / 0.4, 0, 1));
  ctx.globalAlpha = fade;
  const rise = (1 - easeOut(e.t / 0.4)) * 12;
  headline(info.label, info.name, info.desc, 250 + rise, info.color, UI_TEXT, 46);
  ctx.globalAlpha = 1;
}
