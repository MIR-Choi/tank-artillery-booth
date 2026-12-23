// ================================================================
// 6. 포탄과 폭발
//   무기(WEAPONS, 01-config.js)에 따라 한 번에 여러 발이 날아갈 수 있어요.
//   (산탄은 3발, 분열탄은 꼭대기에서 여러 개로 갈라짐)
//   날아가는 포탄이 모두 사라지면 다음 차례로 넘어가요.
// ================================================================
let shells = [];         // 날아가는 포탄들 { x, y, vx, vy, age, owner(쏜 탱크), trail, path, primary, radius, damage, size, splitInto }
const TRAIL_LENGTH = 90; // 포탄 뒤에 남는 궤적 길이 (점 개수)
const TRAIL_FADE_TIME = 1.2;   // 포탄이 사라진 뒤 궤적이 남아 있는 시간 (초)
let fadingTrails = [];   // 사라진 포탄의 궤적 { points, t(남은 시간) }
let volleyHit = false;   // 이번에 쏜 포탄 중 하나라도 적을 맞혔는지 (명중률 계산용)
let volleyWarp = false;  // 이번에 쏜 게 순간이동탄인지 (연속 명중이 끊기지 않게)

function weaponIndex(id) {
  for (let i = 0; i < WEAPONS.length; i++) {
    if (WEAPONS[i].id === id) return i;
  }
  return 0;
}
// 이 무기를 지금 쓸 수 있는지 (기본탄은 무제한)
function hasAmmo(t, i) {
  const w = WEAPONS[i];
  return w.count < 0 || t.ammo[w.id] > 0;
}
// 다음으로 쓸 수 있는 무기로 바꾸기
function cycleWeapon(t) {
  for (let k = 1; k <= WEAPONS.length; k++) {
    const i = (t.weapon + k) % WEAPONS.length;
    if (hasAmmo(t, i)) {
      t.weapon = i;
      return;
    }
  }
}

// 포탄이 사라질 때: 궤적을 잠깐 남겨 둠
function removeShell(s) {
  const i = shells.indexOf(s);
  if (i >= 0) shells.splice(i, 1);
  fadingTrails.push({ points: s.trail, t: TRAIL_FADE_TIME });
  if (s.primary) {
    // 쏜 탱크가 다음 차례에 참고하도록 날아간 길과 떨어진 곳을 기억 (가운데 포탄 기준)
    s.path.push({ x: s.x, y: s.y });
    s.owner.lastPath = s.path;
    s.owner.lastHit = s.x >= 0 && s.x <= WORLD_W ? { x: s.x, y: s.y } : null;
  }
}

function makeShell(x, y, vx, vy, owner, o) {
  return {
    x: x, y: y, vx: vx, vy: vy, age: 0, owner: owner,
    trail: o.trail || [],
    path: o.path || [{ x: x, y: y }],      // 처음부터 끝까지 날아간 길 (지난번 궤적 표시용)
    primary: o.primary === true,
    radius: o.radius, damage: o.damage, size: o.size || 1,
    splitInto: o.splitInto || 0, weapon: o.weapon,
    bounces: o.bounces || 0
  };
}

function fireShell(t) {
  const w = WEAPONS[t.weapon];
  const m = tankMuzzle(t);
  const a = barrelAngle(t);
  const speed = CONFIG.shotSpeedMax * t.power / 100;
  const n = w.shells || 1;
  for (let k = 0; k < n; k++) {
    const off = (k - (n - 1) / 2) * (w.spread || 0) * Math.PI / 180;   // 산탄: 조금씩 다른 각도로
    shells.push(makeShell(m.x, m.y, Math.cos(a + off) * speed, -Math.sin(a + off) * speed, t, {
      primary: k === Math.floor(n / 2), radius: w.radius, damage: w.damage, size: w.size,
      splitInto: w.splitInto || 0, weapon: w, bounces: w.bounces || 0
    }));
  }
  volleyHit = false;
  volleyWarp = w.warp === true;
  if (w.count > 0) {
    t.ammo[w.id] = t.ammo[w.id] - 1;
    showFloater(t.x, t.y - 80 * t.scale, w.name + "!", w.color);
  }
  t.lastPower = t.power;
  t.lastAngle = t.angle;
  t.charging = false;
  t.recoil = 1;
  camKick(-Math.cos(a) * 7, Math.sin(a) * 7);          // 쏜 반대쪽으로 화면이 툭
  shake(0.12, 3);
  soundFire();
  if (w.id === "heavy") tone(70, 0.4, "sine", 0.5, 35);
  // 포구 불꽃
  for (let i = 0; i < 10; i++) {
    addParticle(m.x, m.y, Math.cos(a) * rand(60, 180) + rand(-40, 40), -Math.sin(a) * rand(60, 180) + rand(-40, 40),
      rand(0.15, 0.35), rand(3, 6), i % 2 === 0 ? "#ffd60a" : "#ff8a00", 0, true);
  }
  // 포구 연기
  for (let i = 0; i < 6; i++) {
    addSmoke(m.x, m.y, Math.cos(a) * rand(20, 70) + rand(-15, 15), -Math.sin(a) * rand(20, 70) - rand(5, 25),
      rand(0.6, 1.0), rand(6, 11), "rgba(170, 170, 185, 0.45)");
  }
  // 다 쓴 무기면 다음 차례엔 기본탄으로
  if (!hasAmmo(t, t.weapon)) t.weapon = 0;
}

// 날아가는 포탄을 모두 움직임. 다 사라지면 다음 차례 준비
function updateShells(dt) {
  const list = shells.slice();
  for (let i = 0; i < list.length; i++) updateShell(list[i], dt);
  if (shells.length === 0) {
    if (volleyHit && gameMode === "pve" && lastShooter !== null && lastShooter.team === "blue") pveHits = pveHits + 1;
    if (!volleyWarp) eventsOnVolleyEnd(lastShooter, volleyHit);
    breakShields();
    startSettle();
  }
}

// 포탄 하나를 조금씩 나눠 움직이며 땅·탱크에 닿았는지 검사
function updateShell(s, dt) {
  const steps = 6;
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    s.vx = s.vx + wind * h;
    s.vy = s.vy + gravityNow() * h;
    if (vortex !== null) {                         // 중력 소용돌이가 끌어당김
      if (computePull(s.x, s.y)) {
        swallowShell(s);
        return;
      }
      s.vx = s.vx + pullX * h;
      s.vy = s.vy + pullY * h;
    }
    s.x = s.x + s.vx * h;
    s.y = s.y + s.vy * h;
    s.age = s.age + h;
    if (portals !== null) {                        // 포탈에 들어가면 반대쪽 포탈로
      if (s.portalCool > 0) s.portalCool = s.portalCool - h;
      else {
        const p = portalHit(s.x, s.y);
        if (p !== 0) teleportShell(s, p);
      }
    }

    if (s.splitInto > 0 && s.vy >= 0) {          // 분열탄: 가장 높은 곳에서 갈라짐
      splitShell(s);
      return;
    }
    if (s.x < -60 || s.x > WORLD_W + 60) {
      if (s.primary) showFloater(clamp(s.x, 60, WORLD_W - 60), Math.min(groundY(clamp(s.x, 0, WORLD_W)) - 60, 400), "장외!", COLORS.white);
      removeShell(s);
      return;
    }
    if (s.y >= groundY(s.x)) {
      if (s.bounces > 0 && bounceShell(s)) continue;       // 튕김탄: 땅에서 튕겨 오름
      explode(s);
      return;
    }
    for (let k = 0; k < tanks.length; k++) {
      const t = tanks[k];
      if (t.dead) continue;
      if (t === s.owner && s.age < 0.15) continue;        // 쏘자마자 자기 포구에 닿는 것 무시
      const dx = s.x - t.x;
      const dy = s.y - tankCenterY(t);
      const r = tankHitRadius(t);
      if (dx * dx + dy * dy < r * r) {
        s.directTank = t;                                // 몸통에 바로 맞음 (직격)
        explode(s);
        return;
      }
    }
    if (shellHitsCrate(s)) {                              // 보급 상자에 닿으면 거기서 터짐
      explode(s);
      return;
    }
  }
  s.trail.push({ x: s.x, y: s.y });
  if (s.trail.length > TRAIL_LENGTH) s.trail.shift();
  if (s.primary && s.path.length < 2000) s.path.push({ x: s.x, y: s.y });
  if (Math.random() < 0.35) addParticle(s.x, s.y, rand(-25, 25) - s.vx * 0.05, rand(-25, 25) - s.vy * 0.05, rand(0.2, 0.45), rand(1.4, 2.4), "#ffcf70", 0, true);   // 뒤로 흩날리는 불씨
  if (Math.random() < 0.6 / shells.length + 0.1) addSmoke(s.x, s.y, rand(-8, 8), rand(-8, 8), rand(0.4, 0.7), rand(3, 5) * s.size, "rgba(200, 200, 215, 0.3)");
}

// 분열탄이 꼭대기에서 작은 포탄 여러 개로 갈라짐 (가운데 것이 궤적 기록을 이어받음)
function splitShell(s) {
  const w = s.weapon;
  const n = s.splitInto;
  const i = shells.indexOf(s);
  if (i >= 0) shells.splice(i, 1);
  for (let k = 0; k < n; k++) {
    const mid = k === Math.floor(n / 2);
    shells.push(makeShell(s.x, s.y, s.vx + (k - (n - 1) / 2) * w.splitSpread, s.vy - 30, s.owner, {
      primary: mid && s.primary, radius: w.childRadius, damage: w.childDamage, size: 0.7,
      trail: mid ? s.trail : [], path: mid ? s.path : undefined, weapon: w
    }));
  }
  if (s.trail.length > 1) fadingTrails.push({ points: s.trail.slice(), t: TRAIL_FADE_TIME });
  addBlast(s.x, s.y, 40);
  for (let k = 0; k < 14; k++) {
    const a = rand(0, Math.PI * 2), sp = rand(40, 160);
    addParticle(s.x, s.y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.2, 0.4), rand(2, 4), k % 2 === 0 ? "#ffffff" : w.color, 0, true);
  }
  tone(900, 0.12, "triangle", 0.12, 400);
}

// 튕김탄: 땅의 기울기에 맞춰 튕겨 나감 (너무 느리면 그냥 터짐)
function bounceShell(s) {
  const slope = (groundY(s.x + 4) - groundY(s.x - 4)) / 8;
  const len = Math.sqrt(slope * slope + 1);
  const nx = slope / len, ny = -1 / len;                       // 땅에서 위로 향하는 방향
  const dot = s.vx * nx + s.vy * ny;
  if (dot >= 0) return false;
  let vx = (s.vx - 2 * dot * nx) * 0.62;
  let vy = (s.vy - 2 * dot * ny) * 0.62;
  if (vx * vx + vy * vy < 110 * 110) return false;
  s.vx = vx;
  s.vy = vy;
  s.y = groundY(s.x) - 2;
  s.bounces = s.bounces - 1;
  carveCrater(s.x, s.y + 2, 10);
  for (let k = 0; k < 10; k++) {
    const a = rand(-Math.PI, 0), sp = rand(60, 200);
    addParticle(s.x, s.y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.25, 0.5), rand(2, 3.5), k % 2 === 0 ? "#ffd166" : currentTheme().dirtTop, CONFIG.gravity * 0.5, k % 2 === 0);
  }
  addBlast(s.x, s.y, 26);
  tone(520 + s.bounces * 180, 0.1, "triangle", 0.2, 900);
  return true;
}

// 순간이동탄: 쏜 탱크가 떨어진 곳으로 (다른 탱크와 겹치지 않게 조금 비켜서, 살짝 위에서 떨어짐)
function warpShell(s) {
  const t = s.owner;
  let x = clamp(s.x, 24, WORLD_W - 24);
  for (let k = 0; k < tanks.length; k++) {
    const o = tanks[k];
    if (o === t || o.dead) continue;
    const gap = (24 + 22) * Math.max(o.scale, t.scale) + 6;
    if (Math.abs(o.x - x) < gap) x = clamp(o.x + (t.x < o.x ? -gap : gap), 24, WORLD_W - 24);
  }
  warpPuff(t.x, tankCenterY(t));
  t.x = x;
  t.y = groundY(x) - 50;
  t.vy = 0;
  t.vx = 0;
  t.facing = foeDirection(t);
  warpPuff(t.x, tankCenterY(t));
  showFloater(t.x, t.y - 70 * t.scale, "순간이동!", "#c39bff");
  tone(300, 0.35, "sine", 0.3, 1400);
  tone(1400, 0.25, "triangle", 0.12, 500);
  camTargetX = x;
}
function warpPuff(x, y) {
  addBlast(x, y, 70);
  for (let k = 0; k < 22; k++) {
    const a = rand(0, Math.PI * 2), sp = rand(40, 200);
    addParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.3, 0.7), rand(2, 4), k % 2 === 0 ? "#c39bff" : "#ffffff", 0, true);
  }
}
// 가장 가까운 적 쪽 방향 (1 오른쪽, -1 왼쪽)
function foeDirection(t) {
  let near = null;
  for (let k = 0; k < tanks.length; k++) {
    const o = tanks[k];
    if (o.dead || o.team === t.team) continue;
    if (near === null || Math.abs(o.x - t.x) < Math.abs(near.x - t.x)) near = o;
  }
  if (near === null) return t.facing;
  return near.x >= t.x ? 1 : -1;
}

function explode(s) {
  if (s.weapon !== undefined && s.weapon.warp) {             // 순간이동탄은 터지지 않음
    removeShell(s);
    warpShell(s);
    return;
  }
  const x = s.x, y = s.y;
  removeShell(s);
  const r = CONFIG.blastRadius * s.radius * blastScale();
  const maxDmg = CONFIG.maxDamage * s.damage * damageScale();
  const big = s.radius * blastScale();                          // 폭발 크기 비율 (연출 양도 여기에 맞춤)
  carveCrater(x, y, r);
  blastCrates(x, y, r, lastShooter);
  soundExplosion(0.5 + 0.5 * big);
  shake(0.25 + 0.15 * big, 6 + 7 * big);
  flashTime = 0.12;
  addBlast(x, y, r * 1.8);
  camKick(0, 4 + 5 * big);                              // 쾅 하고 화면이 아래로 눌림
  if (x >= 0 && x <= WORLD_W && y >= groundY(x) - 30) {  // 땅을 따라 양옆으로 퍼지는 흙먼지 물결
    for (let i = 0; i < 12 * clamp(big, 0.5, 1.6); i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const gx = clamp(x + side * rand(0, r * 0.5), 0, WORLD_W);
      addSmoke(gx, groundY(gx) - 4, side * rand(160, 340) * Math.sqrt(big), rand(-22, -4), rand(0.5, 0.9), rand(7, 13) * Math.sqrt(big), "rgba(125, 110, 100, 0.42)");
    }
  }

  // 흙과 불꽃 (작은 폭발은 조금만)
  const theme = currentTheme();
  const amount = clamp(big, 0.4, 1.8);
  for (let i = 0; i < 46 * amount; i++) {
    const a = rand(0, Math.PI * 2);
    const sp = rand(80, 360) * Math.sqrt(big);
    addParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 120, rand(0.5, 1.1), rand(3, 7),
      i % 3 === 0 ? theme.grass : theme.dirtTop, CONFIG.gravity);
  }
  // 불덩이 (가운데에서 부풀어 오름) + 사방으로 튀는 불꽃 줄기
  for (let i = 0; i < 14 * amount; i++) {
    const a = rand(0, Math.PI * 2);
    const sp = rand(20, 150) * Math.sqrt(big);
    addFire(x + rand(-6, 6), y - rand(0, 8), Math.cos(a) * sp, Math.sin(a) * sp * 0.7 - 30, rand(0.35, 0.7), rand(14, 26) * Math.sqrt(big));
  }
  for (let i = 0; i < 18 * amount; i++) {
    const a = rand(-Math.PI, 0);
    const sp = rand(220, 520) * Math.sqrt(big);
    addSpark(x, y - 3, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.3, 0.7));
  }
  for (let i = 0; i < 14 * amount; i++) {
    addSmoke(x + rand(-r * 0.5, r * 0.5), y + rand(-r * 0.4, r * 0.2), rand(-25, 25) + wind * 0.15, rand(-60, -15),
      rand(1.2, 2.2), rand(12, 24) * Math.sqrt(big), i % 2 === 0 ? "rgba(55, 52, 60, 0.55)" : "rgba(90, 80, 75, 0.45)");
  }
  for (let i = 0; i < 12 * amount; i++) {          // 날아가는 흙덩이 (빙글빙글)
    const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
    const sp = rand(180, 420);
    addChunk(x, y - 4, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.8, 1.4), rand(3, 6), i % 2 === 0 ? theme.dirtTop : theme.dirtBottom);
  }

  // 데미지
  let hitEnemy = false;
  let kills = 0;
  for (let k = 0; k < tanks.length; k++) {
    const t = tanks[k];
    if (t.dead) continue;
    const dx = t.x - x;
    const dy = tankCenterY(t) - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const reach = r + 22 * t.scale;
    if (d < reach) {
      const ratio = clamp((d - 10) / (reach - 10), 0, 1);
      // 직격 보너스: 둘이 하기는 둘 다, 혼자 하기는 내가 쏜 것만 (컴퓨터는 늘 정확히 노려서)
      const direct = s.directTank === t && t !== lastShooter && lastShooter !== null && (gameMode === "pvp" || lastShooter.ai === null);
      let dmg = Math.max(1, Math.round(maxDmg * (1 - ratio) * (direct ? EVENTS.directBonus : 1)));
      if (t.shield) {                                  // 방어막: 이번 발사 동안 데미지 절반 (발사가 끝나면 깨짐)
        dmg = Math.max(1, Math.round(dmg * EVENTS.shieldCut));
        t.shieldHit = true;
      }
      // 폭발에 밀려남 (가운데일수록 세게, 살짝 튀어 오름)
      if (EVENTS.knockback > 0) {
        let dir = Math.sign(dx);
        if (Math.abs(dx) < 3) dir = lastShooter !== null && lastShooter !== t ? Math.sign(t.x - lastShooter.x) || 1 : (Math.random() < 0.5 ? -1 : 1);
        let push = EVENTS.knockback * (1 - ratio) * Math.sqrt(big);
        // 전장 끝 쪽으로 밀릴 때는 끝에 가까울수록 약하게 (두 탱크가 양 끝으로 밀려 서로 포탄이 안 닿는 일이 없게)
        const toEdge = dir < 0 ? t.x : WORLD_W - t.x;
        push = push * clamp((toEdge - 150) / 250, 0, 1);
        t.vx = clamp(t.vx + dir * push, -420, 420);
        if (t.y >= groundY(t.x) - 0.5) {
          t.y = t.y - 1;
          t.vy = -push * 0.4;
        }
      }
      const before = t.hp;
      t.hp = Math.max(0, t.hp - dmg);
      if (gameMode === "pve" && lastShooter !== null && lastShooter.team === "blue" && t.team === "red") {
        pveDamage = pveDamage + (before - t.hp);
      }
      if (lastShooter !== null && t.team !== lastShooter.team) hitEnemy = true;
      // 같은 탱크가 여러 발에 연달아 맞으면 숫자를 하나로 합쳐서 보여 줌 (산탄·분열탄)
      const f = t.dmgFloater;
      const merge = f !== undefined && f !== null && floaters.indexOf(f) >= 0 && f.t < 0.8;
      const total = merge ? t.volleyDmg + dmg : dmg;
      t.volleyDmg = total;
      let text = "-" + total;
      if (direct) text = "직격! -" + total;
      else if (dmg >= maxDmg - 3 && maxDmg >= 30) text = "명중! -" + total;
      let color = t === lastShooter ? "#ffffff" : COLORS.yellow;
      if (t.hp <= 0) {
        text = "격파! -" + total;
        color = "#ff9f1c";
      }
      const fsize = t.hp <= 0 ? 58 : clamp(24 + total * 0.6, 26, 54);   // 많이 깎일수록 큰 숫자
      if (merge) {
        f.text = text;
        f.color = color;
        f.size = fsize;
        f.t = 0;                                   // 다시 톡 튀어 오르게
      } else {
        showFloater(t.x, t.y - 60 * t.scale, text, color, fsize);
        t.dmgFloater = floaters[floaters.length - 1];
      }
      t.hitFlash = 1;
      // 타격감: 잠깐 멈춤 + 충격선 + 화면이 맞은 쪽으로 툭 + 살짝 확대
      hitPause(t.hp <= 0 ? 0.2 : clamp(0.04 + dmg * 0.0025, 0.05, 0.13));
      addImpact(t.x, tankCenterY(t), clamp(40 + dmg * 1.6, 45, 120) * t.scale);
      const away = Math.sign(t.x - x) || 1;
      camKick(away * clamp(dmg * 0.3, 3, 14), clamp(dmg * 0.2, 2, 10));
      cam.zoom = cam.zoom * (1 + clamp(dmg / 600, 0.02, 0.08));
      shake(0.3 + dmg * 0.006, 6 + dmg * 0.25);
      soundHit(dmg, direct);
      if (t.hp <= 0) {
        destroyTank(t);
        if (lastShooter !== null && t.team !== lastShooter.team) kills = kills + 1;
      }
    }
  }
  if (hitEnemy) volleyHit = true;
  if (kills >= 2) {
    showFloater(x, y - 150, "더블 격파!", "#ff5ad1");
  } else if (!hitEnemy && !volleyHit && s.primary && lastShooter !== null) {
    // 빗나가면 알려 줌: 아슬아슬하면 "아깝다!", 사람이 쏜 거면 짧았는지 멀었는지도 (가운데 포탄 기준)
    const foes = aliveTanks(lastShooter.team === "blue" ? "red" : "blue");
    let near = null;
    for (let k = 0; k < foes.length; k++) {
      if (near === null || Math.abs(foes[k].x - x) < Math.abs(near.x - x)) near = foes[k];
    }
    if (near !== null) {
      const off = Math.abs(near.x - x);
      if (off < r + 22 * near.scale + 55) {
        showFloater(x, y - 50, "아깝다!", "#9be7ff");
      } else if (lastShooter.ai === null) {
        const toward = near.x >= lastShooter.x ? 1 : -1;
        const short = (x - near.x) * toward < 0;
        const word = off > 320 ? "너무 " : "조금 ";
        showFloater(x, y - 50, word + (short ? "짧아요" : "멀어요"), "#9be7ff");
      }
    }
  }
}

function destroyTank(t) {
  t.dead = true;
  if (aliveTanks(t.team).length === 0) {        // 라운드가 끝나는 한 방: 느리게 + 카메라가 다가감
    slowMoTime = SLOW_MO_TIME;
    camTargetX = t.x;
    camTargetZoom = 1.15;
  }
  soundExplosion(1.6);
  shake(0.6, 20);
  addBlast(t.x, tankCenterY(t), 120 * t.scale);
  for (let i = 0; i < 16; i++) {                  // 큰 불덩이 + 불꽃 줄기
    const a = rand(0, Math.PI * 2), s = rand(30, 200);
    addFire(t.x + rand(-10, 10), tankCenterY(t), Math.cos(a) * s, Math.sin(a) * s * 0.7 - 50, rand(0.5, 0.9), rand(22, 38) * t.scale);
  }
  for (let i = 0; i < 26; i++) {
    const a = rand(-Math.PI, 0), s = rand(260, 600);
    addSpark(t.x, tankCenterY(t), Math.cos(a) * s, Math.sin(a) * s, rand(0.4, 0.9));
  }
  for (let i = 0; i < 24; i++) {                  // 탱크 색 금속 파편 (빙글빙글)
    const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
    const s = rand(150, 460);
    addChunk(t.x, tankCenterY(t), Math.cos(a) * s, Math.sin(a) * s, rand(0.9, 1.6), rand(2.5, 5), i % 3 === 0 ? t.dark : (i % 3 === 1 ? t.color : "#3a3d48"));
  }
}
