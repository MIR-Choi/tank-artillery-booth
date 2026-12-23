// ================================================================
// 13. 화면 그리기 (점수판, 조준 정보, 타이틀·라운드·결과 화면)
//   미니멀 스타일: 상자 없이 글자와 얇은 선만. 글자가 잘 보이도록 화면 위·아래만 살짝 어둡게.
//   숫자·영문은 가는 글꼴(NUM_FONT), 한글은 맑은 고딕.
// ================================================================

const NUM_FONT = '"Segoe UI Variable Display", "Segoe UI", "Helvetica Neue", ' + FONT;
const ACCENT = "#f2c14e";                        // 강조색 (부드러운 금색)
const UI_TEXT = "rgba(255, 255, 255, 0.92)";
const UI_DIM = "rgba(255, 255, 255, 0.55)";      // 작은 설명 글자
const UI_FAINT = "rgba(255, 255, 255, 0.32)";
const UI_LINE = "rgba(255, 255, 255, 0.16)";     // 빈 막대, 구분선

// 글자 쓰기. weight: 숫자(300 = 가늘게, 600 = 굵게) 또는 true(굵게) / false(보통)
//   family: "num"이면 숫자·영문용 가는 글꼴. spacing = 글자 사이 간격(px)
//   테두리 대신 부드러운 그림자로 배경 위에서도 읽히게
function setUIFont(size, weight, family) {
  const w = weight === false ? 400 : (weight === true || weight === undefined ? 700 : weight);
  ctx.font = w + " " + size + "px " + (family === "num" ? NUM_FONT : FONT);
}
function txt(text, x, y, size, color, align, weight, spacing, family) {
  setUIFont(size, weight, family);
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  if (spacing) ctx.letterSpacing = spacing + "px";
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = size > 24 ? 12 : 6;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowColor = "rgba(0, 0, 0, 0)";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  if (spacing) ctx.letterSpacing = "0px";
}
// 숫자·영문 (가는 글꼴)
function num(text, x, y, size, color, align, weight, spacing) {
  txt(text, x, y, size, color, align, weight === undefined ? 300 : weight, spacing, "num");
}
// 작은 영문 머리말 (대문자, 넓은 간격)
function caps(text, x, y, color, align, size) {
  txt(text, x, y, size || 11, color || UI_DIM, align || "center", 600, 3, "num");
}
function txtWidth(text, size, weight, spacing, family) {
  setUIFont(size, weight, family);
  if (spacing) ctx.letterSpacing = spacing + "px";
  const w = ctx.measureText(text).width;
  if (spacing) ctx.letterSpacing = "0px";
  return w;
}

// 밝기가 섞인 한 줄: parts = [["A D", true], [" 이동", false], ...] (true = 밝게). 가운데 정렬
function richLine(parts, cx, y, size) {
  let total = 0;
  for (let i = 0; i < parts.length; i++) total = total + txtWidth(parts[i][0], size, parts[i][1] ? 600 : false);
  let x = cx - total / 2;
  for (let i = 0; i < parts.length; i++) {
    const bright = parts[i][1];
    txt(parts[i][0], x, y, size, bright ? UI_TEXT : UI_DIM, "left", bright ? 600 : false);
    x = x + txtWidth(parts[i][0], size, bright ? 600 : false);
  }
}

// 얇은 막대 (빈 곳 → 깎인 잔상 → 채움). alignRight면 오른쪽에서부터 참
function thinBar(x, y, w, h, ratio, lag, color, alignRight) {
  function part(r, style) {
    if (r <= 0) return;
    ctx.fillStyle = style;
    if (alignRight) roundRect(x + w - w * r, y, w * r, h, h / 2);
    else roundRect(x, y, w * r, h, h / 2);
    ctx.fill();
  }
  ctx.fillStyle = UI_LINE;
  roundRect(x, y, w, h, h / 2);
  ctx.fill();
  if (lag > ratio + 0.003) part(lag, "rgba(255, 255, 255, 0.7)");
  part(ratio, color);
}

function dot(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function ring(x, y, r, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}
// 세로 구분선 (위아래가 흐려짐)
function divider(x, y, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(255, 255, 255, 0)");
  g.addColorStop(0.5, "rgba(255, 255, 255, 0.22)");
  g.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 0.5, y, 1, h);
}

// 화면 위·아래를 살짝 어둡게 (글자가 잘 보이게)
let topScrim = null, bottomScrim = null;
function drawScrims(top, bottom) {
  if (topScrim === null) {
    topScrim = ctx.createLinearGradient(0, 0, 0, 130);
    topScrim.addColorStop(0, "rgba(0, 0, 0, 0.5)");
    topScrim.addColorStop(1, "rgba(0, 0, 0, 0)");
    bottomScrim = ctx.createLinearGradient(0, SCREEN_H - 160, 0, SCREEN_H);
    bottomScrim.addColorStop(0, "rgba(0, 0, 0, 0)");
    bottomScrim.addColorStop(1, "rgba(0, 0, 0, 0.62)");
  }
  if (top) {
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, SCREEN_W, 130);
  }
  if (bottom) {
    ctx.fillStyle = bottomScrim;
    ctx.fillRect(0, SCREEN_H - 160, SCREEN_W, 160);
  }
}

function dimScreen(alpha) {
  ctx.fillStyle = "rgba(4, 6, 16, " + alpha + ")";
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
}

function isTurnOf(t) {
  return state === "play" && phase === "aim" && turnTank === t;
}
function easeOut(t) {
  t = clamp(t, 0, 1);
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

// ----------------------------------------------------------------
// 위쪽: 양쪽 이름·체력, 가운데 라운드·바람
// ----------------------------------------------------------------
const HUD_X = 44, HUD_BAR_W = 270;

function drawHUD() {
  drawScrims(true, false);
  if (gameMode === "pvp") {
    drawPlayerInfo(tanks[0], HUD_X, false);
    drawPlayerInfo(tanks[1], SCREEN_W - HUD_X, true);
  } else {
    drawPlayerInfo(tanks[0], HUD_X, false);
    const enemies = tanks.filter(function (t) { return t.team === "red"; });
    if (enemies.length === 1) drawPlayerInfo(enemies[0], SCREEN_W - HUD_X, true);
    else drawEnemyList(enemies, SCREEN_W - HUD_X);
  }

  // 가운데: ROUND 2 / 4 · 장소
  const round = gameMode === "pve" ? "ROUND " + roundNumber + " / " + PVE.stages.length : "ROUND " + roundNumber;
  const place = currentTheme().name;
  const rw = txtWidth(round, 11, 600, 3, "num"), pw = txtWidth(place, 13, false);
  const sx = SCREEN_W / 2 - (rw + 22 + pw) / 2;
  caps(round, sx, 30, UI_DIM, "left");
  dot(sx + rw + 9, 30, 1.5, UI_FAINT);
  txt(place, sx + rw + 22, 30, 13, UI_DIM, "left", false);
  drawWind(SCREEN_W / 2, 64);
  drawEventTags(SCREEN_W / 2, 108);
}

// 이름 + (이긴/깬 라운드 점) + 체력 숫자, 아래에 얇은 체력바. right = 오른쪽 정렬
function drawPlayerInfo(t, x, right) {
  ctx.save();
  if (t.hitFlash > 0) ctx.translate(Math.sin(performance.now() * 0.09) * t.hitFlash * 6, t.hitFlash * 2);   // 맞으면 부르르
  drawPlayerInfoBody(t, x, right);
  ctx.restore();
}
function drawPlayerInfoBody(t, x, right) {
  const active = isTurnOf(t);
  const dim = state === "play" && phase === "aim" && !active;
  ctx.globalAlpha = dim ? 0.5 : 1;
  const dir = right ? -1 : 1;

  // 팀 색 점 (차례면 금색 고리가 숨쉼)
  dot(x + dir * 4, 33, 4, t.dead ? "#5c6078" : t.color);
  if (active) ring(x + dir * 4, 33, 8.5 + Math.sin(performance.now() / 220) * 1.2, ACCENT, 1.5);

  const nameX = x + dir * 18;
  txt(t.name, nameX, 33, 18, t.dead ? UI_FAINT : UI_TEXT, right ? "right" : "left", 700);
  const nameW = txtWidth(t.name, 18, 700);

  let marks = 0, filled = 0;
  if (gameMode === "pvp") { marks = CONFIG.roundsToWin; filled = t.team === "blue" ? blueWins : redWins; }
  else if (t.team === "blue") { marks = PVE.stages.length; filled = roundNumber - 1; }
  for (let i = 0; i < marks; i++) {
    const mx = nameX + dir * (nameW + 16 + i * 12);
    if (i < filled) dot(mx, 34, 3.5, ACCENT);
    else ring(mx, 34, 3, UI_FAINT, 1.2);
  }

  // 체력 숫자 (막대 끝 위)
  const barEnd = x + dir * HUD_BAR_W;
  if (t.dead) txt("격파", barEnd, 33, 13, "#ff7a70", right ? "left" : "right", 600);
  else num(String(Math.ceil(t.hp)), barEnd, 32, 18, UI_DIM, right ? "left" : "right", 400);

  const ratio = clamp(t.hp / t.maxHP, 0, 1);
  const lag = clamp(t.shownHP / t.maxHP, 0, 1);
  let color = t.light;
  if (ratio < 0.3 && !t.dead) color = Math.sin(performance.now() / 140) > 0 ? "#ff7a70" : t.light;
  thinBar(right ? x - HUD_BAR_W : x, 51, HUD_BAR_W, 3, ratio, lag, color, right);
  ctx.globalAlpha = 1;
}

// 혼자 하기에서 적이 여럿일 때: 작은 줄 여러 개
function drawEnemyList(enemies, x) {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const y = 26 + i * 34;
    const active = isTurnOf(e);
    ctx.globalAlpha = state === "play" && phase === "aim" && !active ? 0.5 : 1;
    dot(x - 4, y, 3.5, e.dead ? "#5c6078" : e.color);
    if (active) ring(x - 4, y, 8, ACCENT, 1.5);
    txt(e.name, x - 16, y, 14, e.dead ? UI_FAINT : UI_TEXT, "right", 700);
    if (e.dead) txt("격파", x - 200, y, 12, "#ff7a70", "left", 600);
    else num(String(Math.ceil(e.hp)), x - 200, y, 15, UI_DIM, "left", 400);
    const ratio = clamp(e.hp / e.maxHP, 0, 1), lag = clamp(e.shownHP / e.maxHP, 0, 1);
    thinBar(x - 200, y + 12, 200, 2.5, ratio, lag, e.light, true);
  }
  ctx.globalAlpha = 1;
}

// 바람: 눈금 자 위로 바람 쪽으로 뻗는 선 + WIND 숫자
function drawWind(cx, y) {
  const half = 96;
  const ratio = clamp(Math.abs(wind) / CONFIG.windMax, 0, 1);
  const level = Math.round(ratio * 10);
  const color = level >= 7 ? "#ff8a80" : (level >= 4 ? ACCENT : UI_TEXT);
  // 눈금 (가운데가 길고 양끝으로 갈수록 흐림)
  for (let i = -10; i <= 10; i++) {
    const tx = cx + i * half / 10;
    const a = 0.1 + 0.18 * (1 - Math.abs(i) / 10);
    ctx.fillStyle = "rgba(255, 255, 255, " + a + ")";
    const h = i === 0 ? 10 : (i % 5 === 0 ? 6 : 3);
    ctx.fillRect(tx - 0.5, y - h / 2, 1, h);
  }
  if (level > 0) {
    const dir = wind > 0 ? 1 : -1;
    const len = Math.max(12, half * ratio);
    ctx.fillStyle = color;
    ctx.fillRect(dir > 0 ? cx : cx - len, y - 1, len, 2);
    const tip = cx + dir * len;
    ctx.beginPath();
    ctx.moveTo(tip + dir * 7, y);
    ctx.lineTo(tip - dir * 1, y - 4.5);
    ctx.lineTo(tip - dir * 1, y + 4.5);
    ctx.closePath();
    ctx.fill();
  }
  const label = "WIND", value = String(level);
  const lw = txtWidth(label, 10, 600, 3, "num"), vw = txtWidth(value, 16, 600, 0, "num");
  const sx = cx - (lw + 8 + vw) / 2;
  caps(label, sx, y + 20, UI_FAINT, "left", 10);
  num(value, sx + lw + 8, y + 20, 16, level === 0 ? UI_DIM : color, "left", 600);
}

// ----------------------------------------------------------------
// 아래쪽: 각도 · 힘 · 남은 시간 (상자 없이 숫자와 얇은 막대, 구분선)
// ----------------------------------------------------------------
let powerGradient = null;

function drawAimPanel() {
  if (state !== "play" || phase !== "aim") return;
  const t = turnTank;
  const isAI = t.ai !== null;
  drawScrims(false, true);

  const labelY = 626, valueY = 660;
  ctx.save();
  ctx.translate(-78, 0);                           // 무기 칸이 들어갈 자리만큼 전체를 왼쪽으로

  // 누구 차례
  const who = gameMode === "pve" && !isAI ? "내 차례" : t.name;
  txt(who, 404, valueY, 17, UI_TEXT, "right", 700);
  dot(404 - txtWidth(who, 17, 700) - 13, valueY, 4, t.color);
  caps("TURN", 404, labelY, UI_FAINT, "right", 10);
  divider(428, 616, 64);

  // 각도
  caps("ANGLE", 484, labelY, UI_FAINT, "center", 10);
  num(Math.round(t.angle) + "°", 488, valueY, 36, UI_TEXT, "center", 300);
  divider(540, 616, 64);

  // 힘: 얇은 막대 + 지난번 표시
  const bx = 568, bw = 260, by = valueY - 1;
  caps("POWER", bx, labelY, UI_FAINT, "left", 10);
  ctx.fillStyle = UI_LINE;
  roundRect(bx, by, bw, 3, 1.5);
  ctx.fill();
  if (t.power > 0) {
    if (powerGradient === null) {
      powerGradient = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      powerGradient.addColorStop(0, "#8ff0b4");
      powerGradient.addColorStop(0.55, ACCENT);
      powerGradient.addColorStop(1, "#ff8a80");
    }
    ctx.fillStyle = t.charging ? powerGradient : UI_TEXT;
    roundRect(bx, by, bw * t.power / 100, 3, 1.5);
    ctx.fill();
    if (t.charging) dot(bx + bw * t.power / 100, by + 1.5, 4.5, "#ffffff");
  }
  if (t.lastPower >= 0) {
    const mx = bx + bw * t.lastPower / 100;
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.fillRect(mx - 0.75, by - 8, 1.5, 19);
    num("LAST " + Math.round(t.lastPower), mx, by - 16, 10, UI_FAINT, "center", 600);
  }
  // 이동 연료 (아주 얇게)
  const fuel = clamp(t.fuel / CONFIG.moveFuel, 0, 1);
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fillRect(bx, by + 14, bw, 1.5);
  ctx.fillStyle = "rgba(140, 220, 255, 0.65)";
  ctx.fillRect(bx, by + 14, bw * fuel, 1.5);
  txt("이동", bx + bw, by + 25, 10, UI_FAINT, "right", false);
  num(String(Math.round(t.power)), 872, valueY, 36, t.charging ? ACCENT : UI_TEXT, "center", 300);
  divider(916, 616, 64);

  // 남은 시간 / 컴퓨터는 생각 중
  if (isAI) {
    caps("THINKING", 966, labelY, UI_FAINT, "center", 10);
    for (let i = 0; i < 3; i++) {
      const a = 0.25 + 0.75 * Math.max(0, Math.sin(performance.now() / 180 - i * 0.7));
      dot(954 + i * 12, valueY, 3, "rgba(255, 255, 255, " + a + ")");
    }
  } else {
    const hurry = turnTimeLeft <= 5;
    caps("TIME", 966, labelY, UI_FAINT, "center", 10);
    num(String(Math.max(0, Math.ceil(turnTimeLeft))), 966, valueY, 36, hurry ? "#ff8a80" : UI_TEXT, "center", 300);
  }
  divider(1012, 616, 64);

  // 무기: 이름 + 남은 횟수, 아래에 무기 4개 점 (고른 것 = 무기 색, 다 쓴 것 = 빈 고리)
  const w = WEAPONS[t.weapon];
  caps("WEAPON", 1036, labelY, UI_FAINT, "left", 10);
  txt(w.name, 1036, valueY - 2, 18, w.color, "left", 700);
  const left = w.count < 0 ? "∞" : "×" + t.ammo[w.id];
  num(left, 1036 + txtWidth(w.name, 18, 700) + 8, valueY - 2, 16, UI_DIM, "left", 400);
  for (let i = 0; i < WEAPONS.length; i++) {
    const px = 1040 + i * 14, py = valueY + 18;
    if (i === t.weapon) dot(px, py, 3.5, WEAPONS[i].color);
    else if (hasAmmo(t, i)) dot(px, py, 2.5, UI_DIM);
    else ring(px, py, 2.5, UI_FAINT, 1);
  }
  txt(w.desc, 1040 + WEAPONS.length * 14 + 2, valueY + 18, 10, UI_FAINT, "left", false);
  ctx.restore();

  // 조작 안내 (맨 아래 한 줄)
  let parts;
  if (isAI) {
    parts = [[t.name + " 조준 중" + ".".repeat(1 + Math.floor(performance.now() / 300) % 3), false]];
  } else if (gameMode === "pve") {
    parts = [["A D", true], ["  이동      ", false], ["W S", true], ["  각도      ", false], ["Q", true], ["  꾹 눌렀다 떼면 발사      ", false], ["E", true], ["  무기 바꾸기      ", false], ["방향키 · Enter · Shift도 돼요", false]];
  } else {
    const k = t.keys;
    parts = [[keyLabel(k.left[0]) + " " + keyLabel(k.right[0]), true], ["  이동        ", false],
      [keyLabel(k.up[0]) + " " + keyLabel(k.down[0]), true], ["  각도        ", false],
      [keyLabel(k.fire[0]), true], ["  꾹 눌렀다 떼면 발사        ", false],
      [keyLabel(k.weapon[0]), true], ["  무기 바꾸기", false]];
  }
  ctx.globalAlpha = 0.85;
  richLine(parts, SCREEN_W / 2, 703, 12);
  ctx.globalAlpha = 1;

  drawTurnNotice(gameMode === "pve" && !isAI ? "내 차례" : t.name + " 차례", t);
}

// 차례가 바뀔 때 가운데에 잠깐 뜨는 글자 (작은 머리말 + 양옆 얇은 선)
function drawTurnNotice(text, t) {
  const time = phaseTime;
  if (time > 1.4) return;
  const a = Math.min(easeOut(time / 0.25), clamp((1.4 - time) / 0.35, 0, 1));
  const y = 205 - (1 - easeOut(time / 0.3)) * 10;
  ctx.globalAlpha = a;
  const w = txtWidth(text, 30, 700);
  const lineW = 40 * easeOut(time / 0.4);
  ctx.fillStyle = t.light;
  ctx.fillRect(SCREEN_W / 2 - w / 2 - 24 - lineW, y, lineW, 1.5);
  ctx.fillRect(SCREEN_W / 2 + w / 2 + 24, y, lineW, 1.5);
  caps("NEXT TURN", SCREEN_W / 2, y - 30, UI_DIM, "center", 10);
  txt(text, SCREEN_W / 2, y, 30, UI_TEXT, "center", 700);
  ctx.globalAlpha = 1;
}

// ----------------------------------------------------------------
// 화면별 그리기
// ----------------------------------------------------------------
// hideHud: 결과 화면에서는 위쪽 체력·바람·맵 이름 등을 숨겨서 깔끔하게
function drawPlayScene(hideHud) {
  const theme = currentTheme();
  drawBackground(theme);
  beginWorld();
  drawTerrain(theme);
  drawGrass(theme);
  drawCrates();
  drawFieldWorld();
  const aiming = state === "play" && phase === "aim" ? turnTank : null;
  if (aiming !== null && aiming.ai === null) {
    drawLastShot(aiming);
    drawGuide(aiming);
  }
  for (let i = 0; i < tanks.length; i++) drawTank(tanks[i], tanks[i] === aiming);
  drawShields();
  drawShell();
  drawParticles();
  drawBlasts();
  drawImpacts();
  endWorld();
  drawAmbient();
  drawWindStreaks();
  if (bloomOn) drawBloom(0.55);        // 밝은 것(폭발·용암·포탄·불빛)이 은은하게 번짐
  drawVignette();

  if (flashTime > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, " + (flashTime / 0.12 * 0.35) + ")";
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  }
  drawFloaters();
  if (hideHud === true) return;
  drawShellMarker();
  drawHUD();
  drawAimPanel();
  drawSuddenDeathBanner();
  drawFieldBanner();
}

// 작은 영문 머리말 + 큰 제목 + 설명 (가운데). 라운드·결과 화면에서 같이 씀
function headline(label, title, sub, y, labelColor, titleColor, size) {
  if (label) {
    caps(label, SCREEN_W / 2, y - size * 0.98, labelColor || UI_DIM, "center", 12);
  }
  txt(title, SCREEN_W / 2, y, size, titleColor || UI_TEXT, "center", 700, 1);
  if (sub) txt(sub, SCREEN_W / 2, y + size * 0.85, 16, UI_DIM, "center", false);
}

function drawRoundIntro() {
  drawPlayScene();
  const t = stateTime / introTime();
  const fade = t < 0.8 ? 1 : clamp((1 - t) / 0.2, 0, 1);
  if (stateTime < 0.45) dimScreen(1 - stateTime / 0.45 * 0.6);         // 검은 화면에서 밝아짐
  else dimScreen(0.4 * fade);
  const boss = gameMode === "pve" && pveStage().enemies.some(function (e) { return e.boss; });
  if (boss) drawBossWarning(fade);

  ctx.globalAlpha = fade * easeOut(stateTime / 0.4);
  const rise = (1 - easeOut(stateTime / 0.5)) * 14;
  const lineW = 60 * easeOut((stateTime - 0.15) / 0.5);
  if (gameMode === "pve") {
    const label = boss ? "BOSS ROUND" : "ROUND " + roundNumber + " / " + PVE.stages.length;
    headline(label, pveStage().title, null, 340 + rise, boss ? "#ff8a80" : UI_DIM, UI_TEXT, 52);
    ctx.fillStyle = boss ? "#ff8a80" : ACCENT;
    ctx.fillRect(SCREEN_W / 2 - lineW / 2, 382 + rise, lineW, 1.5);
    const enemies = pveStage().enemies.map(function (e) { return e.name; }).join("  ·  ");
    txt(currentTheme().name + "      상대  " + enemies, SCREEN_W / 2, 410 + rise, 15, UI_DIM, "center", false);
    if (pveHealed > 0 && roundNumber > 1) txt("체력 +" + pveHealed + " 회복", SCREEN_W / 2, 440 + rise, 15, "#8ff0b4", "center", 600);
  } else {
    headline("ROUND " + roundNumber, currentTheme().name, null, 340 + rise, UI_DIM, UI_TEXT, 52);
    ctx.fillStyle = ACCENT;
    ctx.fillRect(SCREEN_W / 2 - lineW / 2, 382 + rise, lineW, 1.5);
    const sub = "먼저 " + CONFIG.roundsToWin + "판 이기면 승리" + (roundNumber > 1 ? "      바람이 더 세졌어요" : "");
    txt(sub, SCREEN_W / 2, 410 + rise, 15, UI_DIM, "center", false);
    if (twist !== null) {
      // 이번 라운드 특별 규칙
      caps("SPECIAL RULE", SCREEN_W / 2, 456 + rise, ACCENT, "center", 11);
      txt(twist.name, SCREEN_W / 2, 486 + rise, 26, ACCENT, "center", 700);
      txt(twist.desc, SCREEN_W / 2, 516 + rise, 15, UI_TEXT, "center", false);
    }
  }
  ctx.globalAlpha = 1;
}

// 보스 라운드: 화면 가장자리가 붉게 숨쉼
function drawBossWarning(fade) {
  const blink = 0.5 + 0.5 * Math.sin(stateTime * 8);
  const edge = ctx.createRadialGradient(SCREEN_W / 2, SCREEN_H / 2, SCREEN_H * 0.4, SCREEN_W / 2, SCREEN_H / 2, SCREEN_W * 0.7);
  edge.addColorStop(0, "rgba(255, 0, 0, 0)");
  edge.addColorStop(1, "rgba(255, 30, 30, " + (0.15 + 0.25 * blink) * fade + ")");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
}

function drawRoundEnd() {
  drawPlayScene();
  dimScreen(0.42 * easeOut(stateTime / 0.3));
  drawCelebration();
  ctx.globalAlpha = easeOut(stateTime / 0.3);
  const rise = (1 - easeOut(stateTime / 0.4)) * 12;
  if (gameMode === "pve") {
    if (roundWinner === "blue") {
      const sub = roundNumber >= PVE.stages.length ? "모든 적을 물리쳤어요" : "다음 라운드에서 체력 +" + diff().heal + " 회복";
      headline("ROUND CLEAR", "라운드 클리어", sub, 350 + rise, ACCENT, UI_TEXT, 54);
    } else {
      headline("DEFEATED", "격파당했어요", "라운드 " + roundNumber + "에서 멈췄어요", 350 + rise, "#ff8a80", UI_TEXT, 54);
    }
  } else if (roundWinner === "draw") {
    headline("ROUND " + roundNumber, "무승부", "같은 라운드를 다시 해요", 350 + rise, UI_DIM, UI_TEXT, 54);
  } else {
    headline("ROUND " + roundNumber, teamName(roundWinner) + " 승리", null, 350 + rise, UI_DIM, LOOKS[roundWinner].light, 54);
    drawScoreLine(SCREEN_W / 2, 414 + rise, 30);
  }
  ctx.globalAlpha = 1;
}

// "2 : 1" (숫자는 팀 색, 가는 글꼴)
function drawScoreLine(cx, cy, size) {
  num(":", cx, cy - size * 0.06, size, UI_FAINT, "center", 300);
  num(String(blueWins), cx - size * 0.6, cy, size, LOOKS.blue.light, "right", 300);
  num(String(redWins), cx + size * 0.6, cy, size, LOOKS.red.light, "left", 300);
}

// ----------------------------------------------------------------
// 타이틀 (모드 고르기)
// ----------------------------------------------------------------
// 클릭으로 고를 수 있는 영역 (모드 글자 덩어리)
const TITLE_CARDS = [
  { x: 290, y: 330, w: 340, h: 210 },
  { x: 650, y: 330, w: 340, h: 210 }
];
// 혼자 하기 아래 난이도 네 칸 (가운데 x, 폭). 그리기와 클릭이 같은 자리를 씀
const DIFF_ROW_Y = TITLE_CARDS[0].y + 210;
function difficultySlots() {
  const c = TITLE_CARDS[0], cx = c.x + c.w / 2, gap = 76;
  const out = [];
  for (let i = 0; i < DIFFICULTIES.length; i++) out.push({ x: cx + (i - (DIFFICULTIES.length - 1) / 2) * gap, w: gap });
  return out;
}
function difficultyAt(x, y) {
  if (Math.abs(y - DIFF_ROW_Y) > 14) return -1;
  const s = difficultySlots();
  for (let i = 0; i < s.length; i++) if (Math.abs(x - s[i].x) <= s[i].w / 2) return i;
  return -1;
}
function difficultyColor(i) {
  return ["#7fd8a8", "#f2c14e", "#ff9f6b", "#ff5d6c"][i];
}

function titleCardAt(x, y) {
  for (let i = 0; i < TITLE_CARDS.length; i++) {
    const c = TITLE_CARDS[i];
    if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return i;
  }
  return -1;
}

let titleUnderline = 0;          // 고른 모드 밑줄이 미끄러지듯 따라가는 위치 (0 ~ 1)
let lastTitleDraw = 0;
function drawTitle() {
  const theme = THEMES[4];
  cam.zoom = 0.75;
  drawBackground(theme);
  // 장식용 땅
  ctx.fillStyle = theme.dirtTop;
  ctx.beginPath();
  ctx.moveTo(0, SCREEN_H);
  for (let x = 0; x <= SCREEN_W; x += 8) ctx.lineTo(x, titleGroundY(x));
  ctx.lineTo(SCREEN_W, SCREEN_H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = theme.grass;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= SCREEN_W; x += 8) {
    const y = titleGroundY(x) + 1;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  drawAmbient();
  // 서로 포탄을 주고받는 탱크
  if (demoTanks !== null) {
    drawFadingTrails();
    if (demoShell !== null) {
      drawTrail(demoShell.trail, 1);
      drawShellBody(demoShell.x, demoShell.y, demoShell.vx, demoShell.vy);
    }
    drawTank(demoTanks[0], false);
    drawTank(demoTanks[1], false);
    drawParticles();
    drawBlasts();
  }
  drawVignette();
  dimScreen(0.3);

  // 제목
  caps("TURN-BASED ARTILLERY", SCREEN_W / 2, 128, UI_DIM, "center", 12);
  txt("탱크 러시", SCREEN_W / 2, 192, 80, "#ffffff", "center", 700, 6);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(SCREEN_W / 2 - 20, 246, 40, 2);
  txt("각도와 힘, 바람까지 읽어서 상대 탱크를 맞혀라", SCREEN_W / 2, 276, 16, UI_DIM, "center", false);

  // 모드 두 개 + 미끄러지는 밑줄
  const now = performance.now();
  const dt = Math.min(0.05, (now - lastTitleDraw) / 1000);
  lastTitleDraw = now;
  titleUnderline = titleUnderline + (titleChoice - titleUnderline) * (1 - Math.exp(-dt * 14));
  drawModeOption(0, "혼자 하기", "컴퓨터 상대로 " + PVE.stages.length + "라운드 버티기", "체력이 다음 라운드로 이어져요",
    [["A D", true], ["  이동    ", false], ["W S", true], ["  각도    ", false], ["Q", true], ["  발사    ", false], ["E", true], ["  무기", false]]);
  drawModeOption(1, "둘이 하기", (CONFIG.roundsToWin * 2 - 1) + "판 " + CONFIG.roundsToWin + "선승, 번갈아 한 발씩", "라운드마다 지형과 바람이 바뀌어요",
    [["파랑  ", false], ["A D W S Q E", true], ["      빨강  ", false], ["방향키 Enter Shift", true]]);
  const c0 = TITLE_CARDS[0], c1 = TITLE_CARDS[1];
  const ux = (c0.x + c0.w / 2) + ((c1.x + c1.w / 2) - (c0.x + c0.w / 2)) * titleUnderline;
  ctx.fillStyle = ACCENT;
  ctx.fillRect(ux - 26, c0.y + 92, 52, 2);

  drawTitleRanking();

  const pulse = 0.55 + 0.45 * Math.sin(now / 320);
  ctx.globalAlpha = pulse;
  richLine([["← →", true], ["  고르기            ", false], ["↑ ↓", true], ["  난이도            ", false], ["Space", true], ["  시작", false]], SCREEN_W / 2, 604, 15);
  ctx.globalAlpha = 1;
  txt("1 · 2 키나 클릭으로도 시작        F 전체화면        M 소리        P 일시정지", SCREEN_W / 2, 690, 11, UI_FAINT, "center", false);
}

// 타이틀 왼쪽: 오늘의 랭킹 TOP 5 (지나가던 사람도 보고 도전하고 싶게)
function drawTitleRanking() {
  const x = 84, right = 330, y0 = 150;
  caps("TODAY TOP 5", x, y0, UI_DIM, "left", 11);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(x, y0 + 14, 24, 2);
  if (ranking.length === 0) {
    txt("아직 기록이 없어요", x, y0 + 46, 14, UI_TEXT, "left", 600);
    txt("혼자 하기로 첫 1등이 되어 보세요", x, y0 + 70, 12, UI_DIM, "left", false);
    return;
  }
  const n = Math.min(5, ranking.length);
  for (let i = 0; i < n; i++) {
    const r = ranking[i];
    const y = y0 + 46 + i * 30;
    const top = i === 0;
    num(String(i + 1), x, y, top ? 17 : 14, top ? ACCENT : UI_FAINT, "left", 600);
    txt(r.name, x + 30, y, top ? 16 : 15, top ? "#ffffff" : UI_TEXT, "left", top ? 700 : 600);
    let tx = x + 38 + txtWidth(r.name, top ? 16 : 15, top ? 700 : 600);
    if (r.diff !== undefined && DIFFICULTIES[r.diff]) {                // 어떤 난이도로 세운 기록인지
      txt(DIFFICULTIES[r.diff].name, tx, y + 1, 10, difficultyColor(r.diff), "left", 600);
      tx = tx + txtWidth(DIFFICULTIES[r.diff].name, 10, 600) + 6;
    }
    if (r.clear) caps("CLEAR", tx, y + 1, ACCENT, "left", 8);
    num(String(r.score), right, y, top ? 17 : 15, top ? ACCENT : UI_DIM, "right", top ? 600 : 300);
    if (i < n - 1) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
      ctx.fillRect(x, y + 15, right - x, 1);
    }
  }
}

function drawModeOption(i, title, line1, line2, keys) {
  const c = TITLE_CARDS[i];
  const cx = c.x + c.w / 2;
  const near = 1 - Math.min(1, Math.abs(titleUnderline - i));        // 밑줄이 가까울수록 밝게
  ctx.globalAlpha = 0.35 + 0.65 * near;
  num("0" + (i + 1), cx, c.y + 20, 12, titleChoice === i ? ACCENT : UI_DIM, "center", 600, 3);
  txt(title, cx, c.y + 60, 36, "#ffffff", "center", 700, 2);
  ctx.fillStyle = UI_LINE;
  ctx.fillRect(cx - 12, c.y + 92, 24, 2);
  txt(line1, cx, c.y + 122, 15, UI_TEXT, "center", false);
  txt(line2, cx, c.y + 145, 13, UI_DIM, "center", false);
  richLine(keys, cx, c.y + 180, 12);
  if (i === 0) {                                     // 난이도 네 칸: 고른 것만 밝게 + 밑줄
    const s = difficultySlots();
    for (let d = 0; d < s.length; d++) {
      const on = d === difficulty;
      txt(DIFFICULTIES[d].name, s[d].x, DIFF_ROW_Y, 14, on ? difficultyColor(d) : UI_FAINT, "center", on ? 700 : 600);
      if (on) {
        ctx.fillStyle = difficultyColor(d);
        ctx.fillRect(s[d].x - 14, DIFF_ROW_Y + 13, 28, 1.5);
      }
    }
    const mult = "점수 ×" + DIFFICULTIES[difficulty].score;
    if (bestScore > 0) {                             // "점수 ×2    TODAY BEST 9230" 을 한 줄 가운데에
      const y = DIFF_ROW_Y + 32;
      const w1 = txtWidth(mult, 11, false), w2 = txtWidth("TODAY BEST", 10, 600, 3, "num"), w3 = txtWidth(String(bestScore), 14, 600, 0, "num");
      let x = cx - (w1 + 22 + w2 + 8 + w3) / 2;
      txt(mult, x, y, 11, UI_DIM, "left", false);
      x = x + w1 + 22;
      caps("TODAY BEST", x, y, UI_FAINT, "left", 10);
      num(String(bestScore), x + w2 + 8, y, 14, ACCENT, "left", 600);
    } else {
      txt(mult, cx, DIFF_ROW_Y + 32, 11, UI_DIM, "center", false);
    }
  }
  ctx.globalAlpha = 1;
}

// ----------------------------------------------------------------
// 결과
// ----------------------------------------------------------------
function drawResult() {
  drawPlayScene(true);
  dimScreen(0.64);
  drawCelebration();
  const a = easeOut(stateTime / 0.35);
  const rise = (1 - a) * 16;
  ctx.globalAlpha = a;
  const mid = SCREEN_W / 2;

  if (gameMode === "pve") {
    if (pveCleared) headline("ALL CLEAR", PVE.stages.length + "라운드 모두 버텼다", "보스까지 물리쳤어요. 대단해요!", 206 + rise, ACCENT, UI_TEXT, 54);
    else headline("GAME OVER", "라운드 " + roundNumber + "에서 격파", "다시 도전해서 " + PVE.stages.length + "라운드까지 버텨 보세요", 206 + rise, "#ff8a80", UI_TEXT, 54);

    // 라운드 진행: 점 4개를 얇은 선으로 이음
    const n = PVE.stages.length, gap = 56, sx = mid - (n - 1) * gap / 2, py = 314 + rise;
    const done = pveCleared ? n : roundNumber - 1;
    ctx.fillStyle = UI_LINE;
    ctx.fillRect(sx, py - 0.75, (n - 1) * gap, 1.5);
    if (done > 1) {
      ctx.fillStyle = ACCENT;
      ctx.fillRect(sx, py - 0.75, (done - 1) * gap, 1.5);
    }
    for (let i = 0; i < n; i++) {
      const px = sx + i * gap;
      if (i < done) dot(px, py, 5, ACCENT);
      else if (!pveCleared && i === roundNumber - 1) dot(px, py, 5, "#ff8a80");
      else { dot(px, py, 5, "#141726"); ring(px, py, 5, UI_FAINT, 1.2); }
      num(String(i + 1), px, py + 18, 10, UI_FAINT, "center", 600);
    }

    // 기록 세 칸 (구분선)
    const rate = pveShots > 0 ? Math.round(pveHits / pveShots * 100) : 0;
    const shown = pveScore !== null ? Math.round(pveScore.total * clamp((stateTime - 0.3) / 1.2, 0, 1)) : 0;
    const colW = 210, cy = 416 + rise;
    const cols = [["SHOTS", String(pveShots), "쏜 포탄"], ["ACCURACY", rate + "%", pveHits + "발 명중"], ["SCORE", String(shown), ""]];
    for (let i = 0; i < 3; i++) {
      const x = mid + (i - 1) * colW;
      caps(cols[i][0], x, cy - 30, UI_FAINT, "center", 10);
      num(cols[i][1], x, cy + 4, i === 2 ? 42 : 38, i === 2 ? ACCENT : UI_TEXT, "center", 300);
      if (cols[i][2]) txt(cols[i][2], x, cy + 34, 12, UI_DIM, "center", false);
      if (i > 0) divider(x - colW / 2, cy - 38, 80);
    }
    if (pveScore !== null) {
      let detail = "피해 " + pveScore.damage + "  +  명중률 " + pveScore.accuracy;
      if (pveScore.clear > 0) detail = detail + "  +  클리어 " + pveScore.clear + "  +  남은 체력 " + pveScore.hp;
      if (pveScore.mult !== 1) detail = "(" + detail + ")  ×  " + DIFFICULTIES[difficulty].name + " " + pveScore.mult;
      txt(detail, mid, cy + 64, 11, UI_FAINT, "center", false);
      if (pveNewBest && stateTime > 1.5) {
        ctx.globalAlpha = a * (0.7 + 0.3 * Math.sin(performance.now() / 150));
        caps("NEW BEST  ·  TODAY", mid, cy + 92, ACCENT, "center", 12);
        ctx.globalAlpha = a;
      } else if (!pveNewBest) {
        caps("TODAY BEST  " + bestScore, mid, cy + 92, UI_FAINT, "center", 11);
      }
    }
    // 오늘 TOP 10에 들었으면 이름 적기 → 적고 나면 몇 위인지
    if (nameOpen) {
      txt("오늘 " + (rankSlot + 1) + "위!  랭킹에 올릴 이름을 적어 주세요", mid, 538, 16, ACCENT, "center", 700);
      const blink = 0.5 + 0.5 * Math.sin(performance.now() / 260);
      ctx.fillStyle = UI_LINE;
      ctx.fillRect(mid - 130, 598, 260, 1.5);
      ctx.globalAlpha = a * (0.5 + 0.5 * blink);
      ctx.fillStyle = ACCENT;
      ctx.fillRect(mid - 40, 598, 80, 1.5);
      ctx.globalAlpha = a;
    } else if (rankPlaced >= 0) {
      const r = ranking[rankPlaced];
      const pop = easeOut(clamp((stateTime - nameClosedAt) / 0.3, 0, 1));
      ctx.globalAlpha = a * pop;
      caps("TODAY RANK", mid, 548, UI_FAINT, "center", 10);
      txt((rankPlaced + 1) + "위   " + (r ? r.name : ""), mid, 576, 26 + (1 - pop) * 8, ACCENT, "center", 700, 1);
      ctx.globalAlpha = a;
    }
  } else {
    headline("WINNER", teamName(matchWinner) + " 최종 승리", null, 226 + rise, ACCENT, LOOKS[matchWinner].light, 58);
    drawScoreLine(mid, 330 + rise, 76);
    const n = roundHistory.length, gap = 36, sx = mid - (n - 1) * gap / 2, py = 434 + rise;
    caps("ROUNDS", mid, py - 28, UI_FAINT, "center", 10);
    for (let i = 0; i < n; i++) {
      const r = roundHistory[i];
      dot(sx + i * gap, py, 6, r === "draw" ? "#5c6078" : LOOKS[r].color);
      num(String(i + 1), sx + i * gap, py + 20, 10, UI_FAINT, "center", 600);
    }
  }

  if (nameOpen) {
    richLine([["Enter", true], ["  저장              ", false], ["Esc", true], ["  건너뛰기", false]], mid, 628, 13);
  } else if (stateTime - nameClosedAt > CONFIG.inputLockTime) {
    ctx.globalAlpha = a * (0.55 + 0.45 * Math.sin(performance.now() / 320));
    richLine([["Space", true], ["  다시 하기              ", false], ["Esc", true], ["  처음 화면", false]], mid, rankPlaced >= 0 ? 628 : 614, 15);
  }
  ctx.globalAlpha = 1;
}

function drawPause() {
  dimScreen(0.66);
  caps("PAUSED", SCREEN_W / 2, 300, UI_DIM, "center", 12);
  txt("일시정지", SCREEN_W / 2, 346, 46, UI_TEXT, "center", 700, 2);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(SCREEN_W / 2 - 20, 380, 40, 1.5);
  richLine([["Space", true], ["  또는  ", false], ["P", true], ["  계속하기", false]], SCREEN_W / 2, 414, 15);
  richLine([["Esc", true], ["  한 번 더 누르면 처음 화면으로", false]], SCREEN_W / 2, 442, 13);
}

function draw() {
  ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
  if (state === "title") drawTitle();
  else if (state === "roundIntro") drawRoundIntro();
  else if (state === "play") drawPlayScene();
  else if (state === "roundEnd") drawRoundEnd();
  else if (state === "result") drawResult();
  if (paused) drawPause();
  if (muted) txt("소리 꺼짐 (M)", SCREEN_W - 24, SCREEN_H - 20, 11, UI_DIM, "right", false);
}
