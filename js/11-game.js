// ================================================================
// 11. 게임 흐름
//   state: "title" → "roundIntro" → "play" → "roundEnd" → (다음 라운드 또는) "result"
//   play 안의 phase: "aim"(조준) → "fly"(포탄 비행) → "settle"(폭발 뒤 정리) → 다음 차례
//
//   gameMode
//     "pve" 혼자 하기: 컴퓨터 탱크를 상대로 PVE.stages 라운드 버티기 (체력이 이어짐)
//     "pvp" 둘이 하기: 먼저 CONFIG.roundsToWin 라운드를 이기면 승리
// ================================================================
let state = "title";
let stateTime = 0;
let paused = false;

let gameMode = "pve";
let difficulty = DEFAULT_DIFFICULTY;   // 혼자 하기 난이도 (DIFFICULTIES 번호)
function diff() { return DIFFICULTIES[difficulty]; }
let titleChoice = 0;           // 타이틀에서 고른 모드 (0 = 혼자 하기, 1 = 둘이 하기)
const TITLE_MODES = ["pve", "pvp"];

let phase = "aim";
let phaseTime = 0;
let turnTank = null;           // 지금 차례인 탱크
let lastShooter = null;
let enemyCursor = 0;           // 혼자 하기: 적이 여럿이면 번갈아 가며 쏨
let turnTimeLeft = CONFIG.turnTime;
let lastTickSecond = -1;
let wind = 0;

let roundNumber = 1;
let themeIndex = 0;
let blueWins = 0;
let redWins = 0;
let roundWinner = "";          // "blue" / "red" / "draw"  (혼자 하기에서 blue = 나)
let roundHistory = [];
let firstTurnTeam = "blue";
let matchWinner = "";

// 혼자 하기 기록
let pveCleared = false;
let pveHP = DIFFICULTIES[DEFAULT_DIFFICULTY].playerHP;      // 다음 라운드로 이어지는 내 체력
let pveHealed = 0;             // 방금 회복한 양 (라운드 안내에 표시)
let pveShots = 0;
let pveHits = 0;
let pveDamage = 0;             // 적에게 준 피해 합계 (점수 계산용)
let pveScore = null;           // 끝났을 때 점수 { total, damage, accuracy, clear, hp }
let pveNewBest = false;

// ----- 혼자 하기 점수와 '오늘 최고 점수' (이 컴퓨터의 브라우저에 저장, 날짜가 바뀌면 새로 시작) -----
//   점수 = 준 피해 × 10 + 명중률(%) × 10 + (모두 버티면) 클리어 보너스 + 남은 체력 × 10
const SCORE_CLEAR_BONUS = 2000;
const BEST_KEY = "tankArtillery.best";
function todayText() {
  const d = new Date();
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}
function loadBest() {
  try {
    const saved = JSON.parse(localStorage.getItem(BEST_KEY));
    if (saved !== null && saved.day === todayText()) return saved.score;
  } catch (e) {}
  return 0;
}
let bestScore = loadBest();

function finishPveScore() {
  const rate = pveShots > 0 ? Math.round(pveHits / pveShots * 100) : 0;
  const s = { damage: pveDamage * 10, accuracy: rate * 10, clear: 0, hp: 0 };
  if (pveCleared) {
    s.clear = SCORE_CLEAR_BONUS;
    s.hp = Math.ceil(tanks[0].hp) * 10;
  }
  s.mult = diff().score;                                       // 난이도 점수 배율
  s.total = Math.round((s.damage + s.accuracy + s.clear + s.hp) * s.mult);
  pveScore = s;
  ranking = loadRanking();
  const place = placeInRanking(s.total);
  rankSlot = s.total > 0 && place < RANK_SIZE ? place : -1;
  rankPlaced = -1;
  nameClosedAt = 0;
  bestScore = Math.max(loadBest(), ranking.length > 0 ? ranking[0].score : 0);   // 날짜가 바뀌었으면 0부터
  pveNewBest = s.total > bestScore;
  if (pveNewBest) {
    bestScore = s.total;
    try { localStorage.setItem(BEST_KEY, JSON.stringify({ day: todayText(), score: s.total })); } catch (e) {}
  }
}

// ----- 오늘의 랭킹: 혼자 하기 점수 TOP 10을 이름과 함께 (이 컴퓨터의 브라우저에 저장, 날짜가 바뀌면 새로 시작) -----
const RANK_KEY = "tankRush.rank";
const RANK_SIZE = 10;
const NAME_IDLE_TIME = 45;     // 이름을 적다가 이만큼(초) 아무것도 안 하면 건너뜀
function loadRanking() {
  try {
    const saved = JSON.parse(localStorage.getItem(RANK_KEY));
    if (saved !== null && saved.day === todayText() && Array.isArray(saved.list)) return saved.list;
  } catch (e) {}
  return [];
}
let ranking = loadRanking();
let rankSlot = -1;             // 이번 점수가 들어갈 순위 (0 = 1위). 순위 밖이거나 건너뛰면 -1
let rankPlaced = -1;           // 이름을 적어서 실제로 들어간 순위
let nameOpen = false;          // 이름 입력칸이 떠 있는지
let nameIdle = 0;
let nameClosedAt = 0;          // 이름 입력을 끝낸 결과 화면 시각 (이때부터 다시 키를 받음)
function placeInRanking(score) {
  let i = 0;
  while (i < ranking.length && ranking[i].score >= score) i++;
  return i;
}
function openNameInput() {
  nameOpen = true;
  nameIdle = 0;
  nameInput.value = "";
  layoutNameInput();
  nameInput.style.display = "block";
  nameInput.focus();
}
function closeNameInput() {
  nameOpen = false;
  nameEnterPending = false;
  nameInput.style.display = "none";
  nameInput.blur();
  nameClosedAt = stateTime;
}
function submitName() {
  if (!nameOpen) return;
  const name = nameInput.value.replace(/\s+/g, " ").trim().slice(0, 8) || "익명";
  ranking = loadRanking();
  const i = placeInRanking(pveScore.total);
  ranking.splice(i, 0, { name: name, score: pveScore.total, clear: pveCleared, diff: difficulty });
  if (ranking.length > RANK_SIZE) ranking.length = RANK_SIZE;
  try { localStorage.setItem(RANK_KEY, JSON.stringify({ day: todayText(), list: ranking })); } catch (e) {}
  rankPlaced = i < RANK_SIZE ? i : -1;
  closeNameInput();
  soundSelect();
}
function skipName() {
  if (!nameOpen) return;
  rankSlot = -1;
  closeNameInput();
}

// 맵 순서: 게임마다 섞음 (같은 맵이 연달아 나오지 않고, 몇 판 해도 골고루)
let themeOrder = THEMES.map(function (t, i) { return i; });
function shuffleThemes() {
  for (let i = themeOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = themeOrder[i];
    themeOrder[i] = themeOrder[j];
    themeOrder[j] = tmp;
  }
}
function currentTheme() {
  return THEMES[themeOrder[themeIndex % themeOrder.length]];
}
function pveStage() {
  return PVE.stages[Math.min(roundNumber, PVE.stages.length) - 1];
}
function shooter() {
  if (state !== "play" || phase !== "aim") return null;
  return turnTank;
}

function setState(s) {
  if (nameOpen) closeNameInput();
  state = s;
  stateTime = 0;
  resetCelebration();
  if (s === "title") {             // 게임에서 쓰던 연출은 지움 (타이틀은 화면 좌표라 섞이면 이상해 보임)
    ranking = loadRanking();       // 날짜가 바뀌었으면 빈 랭킹
    particles = [];
    windStreaks = [];
    rings = [];
    impacts = [];
    hitStop = 0;
    floaters = [];
    fadingTrails = [];
    demoShell = null;
    crates = [];
    twist = null;
    mists = [];
    terrainFeature = null;
    fieldEvent = null;
    vortex = null;
    portals = null;
    suddenDeath = false;
    suddenDeathLevel = 0;
  }
}

function startMatch(mode) {
  gameMode = mode;
  if (state === "title") soundStart();
  blueWins = 0;
  redWins = 0;
  roundNumber = 1;
  themeIndex = 0;
  shuffleThemes();
  roundHistory = [];
  // 둘이 하기: 첫 라운드는 누가 먼저 쏠지 랜덤 (혼자 하기는 늘 내가 먼저)
  firstTurnTeam = mode === "pvp" && Math.random() < 0.5 ? "red" : "blue";
  pveCleared = false;
  pveHP = diff().playerHP;
  pveHealed = 0;
  pveShots = 0;
  pveHits = 0;
  pveDamage = 0;
  pveScore = null;
  pveNewBest = false;
  slowMoTime = 0;
  startRound();
}

// 혼자 하기에서 나는 두 조작 키 묶음을 모두 쓸 수 있음
function soloKeys() {
  const b = CONFIG.blueKeys, r = CONFIG.redKeys;
  return {
    left: b.left.concat(r.left), right: b.right.concat(r.right),
    up: b.up.concat(r.up), down: b.down.concat(r.down), fire: b.fire.concat(r.fire),
    weapon: b.weapon.concat(r.weapon)
  };
}

function buildTanks() {
  if (gameMode === "pvp") {
    tanks = [
      makeTank({ team: "blue", name: "파랑", look: "blue", x: WORLD_W * 0.12, hp: CONFIG.tankHP, keys: CONFIG.blueKeys }),
      makeTank({ team: "red",  name: "빨강", look: "red",  x: WORLD_W * 0.88, hp: CONFIG.tankHP, keys: CONFIG.redKeys })
    ];
    return;
  }
  tanks = [makeTank({ team: "blue", name: "나", look: "blue", x: WORLD_W * 0.1, hp: pveHP, maxHP: diff().playerHP, keys: soloKeys() })];
  const list = pveStage().enemies;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    tanks.push(makeTank({
      team: "red", name: e.name, look: e.boss ? "boss" : "red", x: WORLD_W * e.x, hp: Math.round(e.hp * diff().enemyHP),
      scale: e.boss ? 1.35 : 1,
      ai: { aim: e.aim * diff().aim, focus: 1, lastTargetX: null }
    }));
  }
}

function startRound() {
  resetEvents();                       // 특별 규칙을 먼저 정함 (탄약 수에 들어감)
  buildTanks();
  makeTerrain(currentTheme(), tanks.map(function (t) { return t.x; }));
  makeMists();
  for (let i = 0; i < tanks.length; i++) {
    tanks[i].y = groundY(tanks[i].x);
    updateTilt(tanks[i]);
  }
  shells = [];
  fadingTrails = [];
  particles = [];
  windStreaks = [];
  rings = [];
  impacts = [];
  hitStop = 0;
  floaters = [];
  enemyCursor = 0;
  makeClouds();
  if (gameMode === "pve" && pveStage().enemies.some(function (e) { return e.boss; })) soundSiren();
  aimCameraAtAll();
  cam.x = camTargetX;
  cam.zoom = camTargetZoom;
  setState("roundIntro");
}

// 라운드가 올라갈수록 바람이 세짐
function windLimit() {
  const lastRound = gameMode === "pve" ? PVE.stages.length : CONFIG.roundsToWin * 2 - 1;
  const t = clamp((roundNumber - 1) / Math.max(1, lastRound - 1), 0, 1);
  return CONFIG.windMax * (CONFIG.windStartRatio + (1 - CONFIG.windStartRatio) * t) * windScale();
}

function startTurn(t) {
  turnTank = t;
  phase = "aim";
  phaseTime = 0;
  turnTimeLeft = CONFIG.turnTime;
  lastTickSecond = -1;
  t.fuel = CONFIG.moveFuel;
  t.charging = false;
  t.power = 0;
  wind = Math.round(rand(-1, 1) * windLimit());
  aimCameraAtAll();
  soundTurn();
  eventsOnTurn();                      // 보급 상자, 서든 데스
  if (startFieldEvent()) return;       // 필드 이벤트가 일어나면 끝난 뒤에 조준 시작
  if (t.ai !== null) startAITurn(t);
}

// 다음 차례 탱크 고르기
//   둘이 하기: 번갈아
//   혼자 하기: 나 → 적1 → 나 → 적2 → … (적이 여럿이어도 나는 매번 한 번씩)
function nextTurnTank() {
  if (gameMode === "pvp") {
    return aliveTanks(turnTank.team === "blue" ? "red" : "blue")[0];
  }
  if (turnTank.team === "red") {
    return aliveTanks("blue")[0];
  }
  const enemies = tanks.filter(function (t) { return t.team === "red"; });
  for (let k = 0; k < enemies.length; k++) {
    const e = enemies[(enemyCursor + k) % enemies.length];
    if (!e.dead) {
      enemyCursor = (enemies.indexOf(e) + 1) % enemies.length;
      return e;
    }
  }
  return aliveTanks("blue")[0];
}

function startSettle() {
  phase = "settle";
  phaseTime = 0;
}

function finishSettle() {
  const blueLeft = aliveTanks("blue").length;
  const redLeft = aliveTanks("red").length;
  if (blueLeft > 0 && redLeft > 0) {
    startTurn(nextTurnTank());
    return;
  }

  if (gameMode === "pve") {
    roundWinner = blueLeft === 0 ? "red" : "blue";     // 나와 적이 함께 터지면 내가 진 것
  } else if (blueLeft === 0 && redLeft === 0) {
    roundWinner = "draw";
  } else if (blueLeft === 0) {
    roundWinner = "red";
    redWins = redWins + 1;
  } else {
    roundWinner = "blue";
    blueWins = blueWins + 1;
  }
  roundHistory.push(roundWinner);
  if (roundWinner === "blue" || gameMode === "pvp") soundRoundWin();
  setState("roundEnd");
}

function afterRoundEnd() {
  if (gameMode === "pve") {
    if (roundWinner === "red") {
      pveCleared = false;
      finishPveScore();
      setState("result");
      return;
    }
    if (roundNumber >= PVE.stages.length) {
      pveCleared = true;
      finishPveScore();
      soundMatchWin();
      setState("result");
      return;
    }
    const before = tanks[0].hp;
    pveHP = Math.min(diff().playerHP, before + diff().heal);
    pveHealed = pveHP - before;
    roundNumber = roundNumber + 1;
    themeIndex = themeIndex + 1;
    startRound();
    return;
  }

  if (blueWins >= CONFIG.roundsToWin || redWins >= CONFIG.roundsToWin) {
    matchWinner = blueWins > redWins ? "blue" : "red";
    soundMatchWin();
    setState("result");
    return;
  }
  // 진 사람이 다음 라운드에 먼저 쏨. 무승부면 같은 라운드 번호로 다시.
  if (roundWinner !== "draw") {
    firstTurnTeam = roundWinner === "blue" ? "red" : "blue";
    roundNumber = roundNumber + 1;
    themeIndex = themeIndex + 1;
  }
  startRound();
}

function update(dt) {
  // 공통 단축키
  if (anyPressed(CONFIG.fullscreenKeys)) toggleFullscreen();
  if (anyPressed(CONFIG.muteKeys)) muted = !muted;

  // 일시정지 중에 Esc를 한 번 더 누르면 처음 화면으로 (부스에서 하다 만 게임 정리용)
  if (state === "play" && paused && anyPressed(CONFIG.backKeys)) {
    paused = false;
    slowMoTime = 0;
    setState("title");
    return;
  }
  if (state === "play" && anyPressed(CONFIG.pauseKeys)) {
    paused = !paused;
    if (paused && shooter() !== null && shooter().ai === null) shooter().charging = false;
  }
  // 배경음악 (일시정지 중엔 조용히)
  if (paused) updateMusic("");
  else if (state === "title" || state === "result") updateMusic("title");
  else updateMusic("battle");

  if (paused) {
    stopChargeSound();
    if (anyPressed(CONFIG.startKeys) || mouseClicked) paused = false;
    return;
  }

  // 히트 스톱: 맞는 순간 아주 잠깐 화면이 멈춤 (흔들림은 계속)
  if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - dt);
    if (flashTime > 0) flashTime = Math.max(0, flashTime - dt);   // 하얀 번쩍임은 멈춰 있는 동안에도 사라지게 (화면이 뿌옇게 남지 않게)
    return;
  }
  updateKick(dt);

  // 라운드를 끝내는 격파 순간 잠깐 느리게 (카메라는 원래 속도로 다가감)
  const realDt = dt;
  if (slowMoTime > 0) {
    slowMoTime = Math.max(0, slowMoTime - dt);
    dt = dt * SLOW_MO_SPEED;
  }

  stateTime = stateTime + dt;
  updateParticles(dt);
  updateClouds(dt);
  updateShootingStar(dt);
  updateAmbient(dt, state === "title" ? THEMES[4].ambient : currentTheme().ambient);
  // 힘 모으는 소리 (차례인 탱크가 힘을 모으는 동안만)
  if (state === "play" && phase === "aim" && turnTank !== null && turnTank.charging) updateChargeSound(turnTank.power);
  else stopChargeSound();
  if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
  if (flashTime > 0) flashTime = Math.max(0, flashTime - dt);

  if (state === "title") {
    updateTitle(dt);
    updateTitleDemo(dt);
    return;
  }

  // 체력바 부드럽게, 땅이 파이면 떨어지기
  for (let i = 0; i < tanks.length; i++) {
    const t = tanks[i];
    t.shownHP = t.shownHP + (t.hp - t.shownHP) * (1 - Math.exp(-dt * 3));
    t.recoil = Math.max(0, t.recoil - dt * 4);
    t.hitFlash = Math.max(0, t.hitFlash - dt * 5);
    updateTankSlide(t, dt);               // 폭발에 밀려 미끄러짐
    updateTankFall(t, dt);                // 부서진 탱크도 땅이 파이면 떨어짐
    updateWreckSmoke(t, dt);
  }
  updateEvents(dt);
  updateWindStreaks(dt);
  updateMapFeature(dt);

  if (state === "roundIntro") {
    updateCamera(realDt);
    if (stateTime >= introTime()) {
      setState("play");
      startTurn(aliveTanks(firstTurnTeam)[0]);
    }
    return;
  }

  if (state === "play") {
    updatePlay(dt);
    updateCamera(realDt);
    return;
  }

  if (state === "roundEnd") {
    updateCelebration(dt);
    updateCamera(realDt);
    if (stateTime >= CONFIG.roundEndTime) afterRoundEnd();
    return;
  }

  if (state === "result") {
    updateCelebration(dt);
    updateCamera(realDt);
    if (gameMode === "pvp" || pveCleared) updateConfetti(dt);
    // 오늘 TOP 10에 들면 점수가 다 올라간 뒤 이름을 물어봄
    if (gameMode === "pve" && rankSlot >= 0 && rankPlaced < 0 && !nameOpen && stateTime > 1.6) openNameInput();
    if (nameOpen) {
      if (document.activeElement !== nameInput) nameInput.focus();     // 화면을 눌러도 계속 적을 수 있게
      nameIdle = nameIdle + realDt;
      if (nameIdle > NAME_IDLE_TIME) skipName();
      return;
    }
    const since = stateTime - nameClosedAt;
    if (since > CONFIG.inputLockTime && (anyPressed(CONFIG.startKeys) || mouseClicked)) {
      startMatch(gameMode);
    } else if (anyPressed(CONFIG.backKeys) || since > CONFIG.resultIdleTime) {
      setState("title");
    }
  }
}

// 타이틀: 모드 고르기
function updateTitle(dt) {
  titleScroll = titleScroll + dt * 40;
  const before = titleChoice;
  if (anyPressed(CONFIG.titleLeftKeys)) titleChoice = 0;
  if (anyPressed(CONFIG.titleRightKeys)) titleChoice = 1;
  if (titleChoice !== before) soundSelect();
  if (titleChoice === 0) {                                     // 혼자 하기를 고르고 있을 때만 난이도 바꿈
    const d0 = difficulty;
    if (anyPressed(CONFIG.titleHarderKeys)) difficulty = Math.min(DIFFICULTIES.length - 1, difficulty + 1);
    if (anyPressed(CONFIG.titleEasierKeys)) difficulty = Math.max(0, difficulty - 1);
    if (difficulty !== d0) soundSelect();
  }
  if (anyDown(["ControlLeft", "ControlRight"]) && anyPressed(["Delete"])) {   // 부스 여는 날 연습 기록 지우기: Ctrl + Delete
    ranking = [];
    bestScore = 0;
    try { localStorage.removeItem(RANK_KEY); localStorage.removeItem(BEST_KEY); } catch (e) {}
    soundSelect();
  }
  if (anyPressed(["Digit1", "Numpad1"])) { titleChoice = 0; startMatch("pve"); return; }
  if (anyPressed(["Digit2", "Numpad2"])) { titleChoice = 1; startMatch("pvp"); return; }
  if (mouseClicked) {
    const d = difficultyAt(mouseX, mouseY);                    // 난이도 글자를 누르면 그 난이도로 고르기만 함
    if (d >= 0) {
      titleChoice = 0;
      if (d !== difficulty) soundSelect();
      difficulty = d;
      return;
    }
    const card = titleCardAt(mouseX, mouseY);
    if (card >= 0) {
      titleChoice = card;
      startMatch(TITLE_MODES[card]);
    }
    return;
  }
  if (anyPressed(CONFIG.titleStartKeys)) startMatch(TITLE_MODES[titleChoice]);
}

function updatePlay(dt) {
  phaseTime = phaseTime + dt;

  if (phase === "event") {             // 필드 이벤트 구경 중 (아무도 못 움직임)
    updateFieldEvent(dt);
    return;
  }

  if (phase === "aim") {
    const t = turnTank;
    if (t.ai !== null) {
      updateAI(t, dt);
      return;
    }
    const keys = t.keys;

    // 이동 (힘 모으는 중에는 못 움직임)
    if (!t.charging && !isTankFalling(t)) {
      if (anyDown(keys.left) && !anyDown(keys.right)) moveTank(t, -1, dt);
      if (anyDown(keys.right) && !anyDown(keys.left)) moveTank(t, 1, dt);
    }
    // 무기 바꾸기 (힘 모으는 중에는 안 됨): 바꾸기 키로 차례대로, 숫자 1 ~ 6으로 바로
    if (!t.charging) {
      const before = t.weapon;
      if (anyPressed(keys.weapon)) cycleWeapon(t);
      for (let i = 0; i < WEAPONS.length; i++) {
        if (anyPressed(["Digit" + (i + 1), "Numpad" + (i + 1)]) && hasAmmo(t, i)) t.weapon = i;
      }
      if (t.weapon !== before) soundSelect();
    }
    // 각도
    if (anyDown(keys.up)) t.angle = clamp(t.angle + CONFIG.angleSpeed * dt, CONFIG.angleMin, CONFIG.angleMax);
    if (anyDown(keys.down)) t.angle = clamp(t.angle - CONFIG.angleSpeed * dt, CONFIG.angleMin, CONFIG.angleMax);

    // 힘 모으기: 누르기 시작 → 힘이 0→100→0 으로 오르내림 → 떼면 발사
    if (!t.charging && anyPressed(keys.fire)) {
      t.charging = true;
      t.power = 0;
      t.powerDir = 1;
    }
    if (t.charging) {
      t.power = t.power + t.powerDir * CONFIG.powerChargeSpeed * dt;
      if (t.power >= 100) { t.power = 100; t.powerDir = -1; }
      if (t.power <= 0) { t.power = 0; t.powerDir = 1; }
      if (!anyDown(keys.fire)) {
        launch(t);
        return;
      }
    }

    // 제한 시간
    turnTimeLeft = turnTimeLeft - dt;
    const sec = Math.ceil(turnTimeLeft);
    if (sec <= 5 && sec !== lastTickSecond && sec > 0) {
      lastTickSecond = sec;
      soundTick();
    }
    if (turnTimeLeft <= 0) {
      if (t.charging) {
        launch(t);                                     // 힘 모으던 중이면 그대로 발사
      } else {
        showFloater(t.x, t.y - 70, "시간 초과!", COLORS.white);
        startSettle(false);
      }
    }
    return;
  }

  if (phase === "fly") {
    if (shells.length > 0) updateShells(dt * CONFIG.flightSpeed);
    if (shells.length > 0 && slowMoTime <= 0) {          // 격파 순간에는 카메라를 탱크 쪽에 둠
      // 카메라가 포탄들을 따라감 (가운데 포탄 기준). 높이 올라가면 화면을 넓혀서 계속 보이게
      let follow = shells[0];
      for (let i = 0; i < shells.length; i++) if (shells[i].primary) follow = shells[i];
      let top = follow.y;
      for (let i = 0; i < shells.length; i++) top = Math.min(top, shells[i].y);
      camTargetX = follow.x;
      camTargetZoom = clamp(Math.min(1, 600 / Math.max(1, SCREEN_H - top + 40)), 0.5, 1);
    }
    return;
  }

  if (phase === "settle") {
    let falling = false;
    for (let i = 0; i < tanks.length; i++) {
      if (!tanks[i].dead && isTankFalling(tanks[i])) falling = true;
    }
    if (phaseTime > CONFIG.settleTime * 0.5 && !falling && slowMoTime <= 0) {
      aimCameraAtAll();
    }
    if (phaseTime > CONFIG.settleTime && !falling) {
      finishSettle();
    }
  }
}

function launch(t) {
  lastShooter = t;
  if (gameMode === "pve" && t.team === "blue" && !WEAPONS[t.weapon].warp) pveShots = pveShots + 1;   // 순간이동은 명중률에 안 셈
  fireShell(t);
  phase = "fly";
  phaseTime = 0;
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else if (document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(function () {});
  }
}

// ================================================================
// 타이틀 배경 연출: 양쪽 탱크가 언덕을 달리며 서로 포탄을 주고받음 (화면 좌표)
// ================================================================
let demoTanks = null;
let demoShell = null;
let demoTimer = 1.2;
let demoTurn = 0;
function titleGroundY(x) {
  const u = x + titleScroll;
  return 600 - 40 * Math.sin(u / 210) - 18 * Math.sin(u / 77);
}
function updateTitleDemo(dt) {
  if (demoTanks === null) {
    demoTanks = [
      makeTank({ team: "blue", name: "", look: "blue", x: 70, hp: 100 }),
      makeTank({ team: "red", name: "", look: "red", x: SCREEN_W - 70, hp: 100 })
    ];
    demoTanks[0].facing = 1;
    demoTanks[1].facing = -1;
    for (let i = 0; i < 2; i++) demoTanks[i].noBar = true;
  }
  for (let i = 0; i < 2; i++) {
    const t = demoTanks[i];
    t.y = titleGroundY(t.x);
    t.tilt = Math.atan2(titleGroundY(t.x + 14) - titleGroundY(t.x - 14), 28);
    t.recoil = Math.max(0, t.recoil - dt * 4);
    t.hitFlash = Math.max(0, t.hitFlash - dt * 5);
  }
  if (demoShell === null) {
    demoTimer = demoTimer - dt;
    if (demoTimer <= 0) {
      // 정해진 시간(T) 만에 상대 근처에 떨어지도록 속도 계산
      const from = demoTanks[demoTurn], to = demoTanks[1 - demoTurn];
      const m = tankMuzzle(from);
      const T = 2.5;
      const tx = to.x + rand(-50, 50);
      const ty = titleGroundY(tx);
      const vx = (tx - m.x) / T;
      const vy = (ty - m.y - 0.5 * CONFIG.gravity * T * T) / T;
      from.angle = Math.atan2(-vy, Math.abs(vx)) * 180 / Math.PI;
      const mm = tankMuzzle(from);
      demoShell = { x: mm.x, y: mm.y, vx: vx, vy: vy, trail: [], target: to };
      from.recoil = 1;
      demoTurn = 1 - demoTurn;
    }
  } else {
    const sh = demoShell;
    sh.vy = sh.vy + CONFIG.gravity * dt;
    sh.x = sh.x + sh.vx * dt;
    sh.y = sh.y + sh.vy * dt;
    sh.trail.push({ x: sh.x, y: sh.y });
    if (sh.trail.length > 60) sh.trail.shift();
    if (sh.vy > 0 && sh.y >= titleGroundY(sh.x)) {
      addBlast(sh.x, sh.y, 70);
      for (let i = 0; i < 20; i++) {
        const a = rand(0, Math.PI * 2), s = rand(30, 180);
        addParticle(sh.x, sh.y, Math.cos(a) * s, Math.sin(a) * s - 40, rand(0.25, 0.55), rand(4, 9), i % 2 === 0 ? "#ffd60a" : "#ff6a00", 0, true);
      }
      for (let i = 0; i < 6; i++) addSmoke(sh.x + rand(-15, 15), sh.y - 5, rand(-15, 15), rand(-40, -10), rand(0.8, 1.4), rand(8, 14), "rgba(40, 38, 60, 0.5)");
      if (Math.abs(sh.x - sh.target.x) < 40) sh.target.hitFlash = 1;
      fadingTrails.push({ points: sh.trail, t: TRAIL_FADE_TIME });
      demoShell = null;
      demoTimer = rand(1.0, 1.8);
    }
  }
}
