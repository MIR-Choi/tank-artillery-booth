// ================================================================
// 10. 컴퓨터 탱크 (혼자 하기)
//   1) 게임과 똑같은 물리로 여러 각도·힘을 미리 쏴 보고(시뮬레이션) 가장 가까운 것을 고른다
//   2) 거기에 실력(aim)만큼 흔들림을 더한다
//   3) 같은 목표를 계속 쏘면 흔들림이 점점 줄어든다 (영점 조절).
//      목표가 40픽셀 넘게 움직이면 다시 처음 실력으로
// ================================================================

// 대략 평균 0, 표준편차 1인 무작위 수 (가운데 값이 잘 나옴)
function randomNormal() {
  return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73;
}

// t가 angleDeg, power로 쏘면 target에서 얼마나 떨어진 곳에 떨어지는지 (0 = 명중)
function simulateMiss(t, angleDeg, power, facing, target) {
  const a = aimToRadians(angleDeg, facing);
  const p = tankPivot(t);
  let x = p.x + Math.cos(a) * TANK_BARREL * t.scale;
  let y = p.y - Math.sin(a) * TANK_BARREL * t.scale;
  const speed = CONFIG.shotSpeedMax * power / 100;
  let vx = Math.cos(a) * speed;
  let vy = -Math.sin(a) * speed;
  const tx = target.x;
  const ty = tankCenterY(target);
  const hitR = tankHitRadius(target);
  const h = 1 / 120;
  let cool = 0;                                   // 포탈에서 나온 직후
  for (let i = 0; i < 120 * 8; i++) {
    vx = vx + wind * h;
    vy = vy + gravityNow() * h;
    if (vortex !== null) {
      if (computePull(x, y)) return 99999;
      vx = vx + pullX * h;
      vy = vy + pullY * h;
    }
    x = x + vx * h;
    y = y + vy * h;
    if (portals !== null) {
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
    if (x < -60 || x > WORLD_W + 60) return 99999;
    const dx = x - tx;
    const dy = y - ty;
    if (dx * dx + dy * dy < hitR * hitR) return 0;
    if (y >= groundY(x)) {
      let miss = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(x - t.x) < CONFIG.blastRadius + 30) miss = miss + 3000;   // 자기 발밑은 피함
      return miss;
    }
  }
  return 99999;
}

// 가장 좋은 각도와 힘 찾기 (넓게 한 번 → 가장 좋은 곳 주변을 촘촘하게 한 번)
function findBestShot(t, target) {
  const facing = target.x >= t.x ? 1 : -1;
  let best = { angle: 45, power: 70, miss: Infinity };
  for (let ang = 15; ang <= 85; ang += 2.5) {
    for (let pw = 20; pw <= 100; pw += 2) {
      const m = simulateMiss(t, ang, pw, facing, target);
      if (m < best.miss) best = { angle: ang, power: pw, miss: m };
    }
  }
  const coarse = best;
  for (let ang = coarse.angle - 2.5; ang <= coarse.angle + 2.5; ang += 0.5) {
    for (let pw = coarse.power - 2; pw <= coarse.power + 2; pw += 0.25) {
      const m = simulateMiss(t, ang, clamp(pw, 1, 100), facing, target);
      if (m < best.miss) best = { angle: ang, power: clamp(pw, 1, 100), miss: m };
    }
  }
  best.facing = facing;
  return best;
}

// 컴퓨터 차례가 시작될 때: 쏠 각도와 힘을 정해 둠
function startAITurn(t) {
  const targets = aliveTanks(t.team === "blue" ? "red" : "blue");
  if (targets.length === 0) return;
  const target = targets[0];
  const ai = t.ai;

  // 영점 조절: 같은 목표가 거의 그 자리에 있으면 점점 정확해짐
  if (ai.lastTargetX === null || Math.abs(target.x - ai.lastTargetX) > 40) {
    ai.focus = 1;
  } else {
    ai.focus = Math.max(PVE.focusMin, ai.focus * PVE.focusStep);
  }
  ai.lastTargetX = target.x;

  const best = findBestShot(t, target);
  const err = ai.aim * ai.focus;

  // 무기 고르기: 가끔 대형탄·산탄을 씀 (분열탄은 안 씀)
  t.weapon = 0;
  const roll = Math.random();
  if (hasAmmo(t, weaponIndex("heavy")) && roll < PVE.aiHeavyChance) t.weapon = weaponIndex("heavy");
  else if (hasAmmo(t, weaponIndex("spread")) && roll < PVE.aiHeavyChance + PVE.aiSpreadChance) t.weapon = weaponIndex("spread");
  t.facing = best.facing;
  t.aiPlan = {
    angle: clamp(best.angle + randomNormal() * err * 0.6, CONFIG.angleMin, CONFIG.angleMax),
    power: clamp(best.power + randomNormal() * err, 5, 100),
    stage: "think",
    timer: rand(CONFIG.aiThinkTime[0], CONFIG.aiThinkTime[1])   // 잠깐 생각하는 척
  };
}

// 컴퓨터 차례 동안 매 프레임: 생각 → 포신 돌리기 → 힘 모으기 → 발사
function updateAI(t, dt) {
  const plan = t.aiPlan;
  if (plan === undefined || plan === null) {
    startSettle(false);
    return;
  }
  if (plan.stage === "think") {
    plan.timer = plan.timer - dt;
    if (plan.timer <= 0) plan.stage = "aim";
    return;
  }
  if (plan.stage === "aim") {
    const diff = plan.angle - t.angle;
    const step = CONFIG.angleSpeed * CONFIG.aiSpeed * dt;
    if (Math.abs(diff) <= step) {
      t.angle = plan.angle;
      plan.stage = "charge";
      t.charging = true;
      t.power = 0;
      t.powerDir = 1;
    } else {
      t.angle = t.angle + Math.sign(diff) * step;
    }
    return;
  }
  if (plan.stage === "charge") {
    t.power = t.power + CONFIG.powerChargeSpeed * CONFIG.aiSpeed * dt;
    if (t.power >= plan.power) {
      t.power = plan.power;
      t.aiPlan = null;
      launch(t);
    }
  }
}
