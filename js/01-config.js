// ================================================================
// 1. 설정값
// ================================================================
const CONFIG = {
  // ----- 전장 -----
  worldWidth: 1900,       // 전장 가로 길이 (화면 1280보다 넓어서 카메라가 옆으로 따라가요)
  gravity: 500,           // 중력 (클수록 포탄이 빨리 떨어짐)

  // ----- 탱크 -----
  tankHP: 75,             // 체력 (둘이 하기). 낮을수록 한 라운드가 빨리 끝남
  moveSpeed: 70,          // 이동 속도 (1초에 움직이는 픽셀)
  moveFuel: 230,          // 한 턴에 움직일 수 있는 거리 (픽셀)
  maxClimb: 2.0,          // 오를 수 있는 가장 가파른 경사 (탱크 앞 12픽셀 평균. 1이면 45도, 2면 약 63도. 그보다 가파르면 벽처럼 막힘)
  angleSpeed: 36,         // 포신 각도가 바뀌는 속도 (1초에 몇 도). 느릴수록 세밀하게 맞추기 쉬움
  angleMin: 0,            // 가장 낮은 각도
  angleMax: 90,           // 가장 높은 각도

  // ----- 발사 -----
  shotSpeedMax: 860,      // 힘 100일 때 포탄 속도
  powerChargeSpeed: 28,   // 발사 키를 누르고 있을 때 힘이 차는 속도 (1초에 몇). 느릴수록 원하는 힘에서 떼기 쉬움
  blastRadius: 56,        // 폭발 반지름 (땅이 이만큼 파임. 클수록 빗맞아도 데미지가 들어감)
  maxDamage: 45,          // 정통으로 맞았을 때 데미지
  showGuide: true,        // 포신 앞에 조준선 보이기
  guideTime: 1.1,         // 조준선 길이 (포탄이 날아가는 처음 몇 초만큼). 길수록 쉬움
  guideWind: true,        // 조준선이 바람에 휘는 것까지 보여 주기 (false면 바람 무시)

  // ----- 바람 -----
  windMax: 130,           // 가장 센 바람 (마지막 라운드 기준)
  windStartRatio: 0.35,   // 1라운드 바람 세기 비율 (라운드마다 점점 세짐)

  // ----- 라운드 -----
  roundsToWin: 3,         // 둘이 하기(PvP): 먼저 이겨야 하는 라운드 수 (3 = 5판 3선승)
  turnTime: 25,           // 한 턴 제한 시간 (초)
  roundIntroTime: 1.8,    // 라운드 시작 안내 시간 (초)
  roundEndTime: 2.5,      // 라운드 결과를 보여 주는 시간 (초)

  // ----- 속도 (부스에서 한 판이 너무 길지 않게) -----
  flightSpeed: 1.35,      // 포탄이 날아가는 빠르기 (1 = 원래 속도. 길은 똑같고 빨리 감기만)
  settleTime: 0.9,        // 폭발 뒤 다음 차례까지 기다리는 시간 (초)
  aiThinkTime: [0.4, 0.7],// 컴퓨터가 생각하는 척하는 시간 (초)
  aiSpeed: 2,             // 컴퓨터가 포신을 돌리고 힘을 모으는 빠르기 (사람 기준 몇 배)

  // ----- 부스 운영 -----
  inputLockTime: 1,       // 결과 화면에서 연타로 넘어가지 않게 입력을 무시하는 시간
  resultIdleTime: 30,     // 결과 화면에서 입력이 없으면 타이틀로 (초)

  // ----- 연출 -----
  soundVolume: 0.6,       // 효과음 크기 (0 ~ 1). M 키로 음소거
  musicVolume: 0.5,       // 배경음악 크기 (효과음 크기에 곱해짐. 0이면 음악 끔)
  screenShake: true,      // 폭발할 때 화면 흔들림
  bloom: true,            // 밝은 것이 은은하게 번지는 효과 + 흔들리는 풀잎 (컴퓨터가 느리면 저절로 꺼짐)
  renderScaleMax: 2,      // 큰 화면에서 최대 몇 배 픽셀로 선명하게 그릴지
  maxDeltaTime: 0.05,

  // ----- 조작 키 (KeyboardEvent.code) -----
  blueKeys: {
    left:  ["KeyA"],
    right: ["KeyD"],
    up:    ["KeyW"],               // 포신 올리기
    down:  ["KeyS"],               // 포신 내리기
    fire:  ["KeyQ"],               // 꾹 누르면 힘이 차고, 떼면 발사
    weapon: ["KeyE"]               // 무기 바꾸기
  },
  redKeys: {
    left:  ["ArrowLeft"],
    right: ["ArrowRight"],
    up:    ["ArrowUp"],
    down:  ["ArrowDown"],
    fire:  ["Enter", "NumpadEnter"],
    weapon: ["ShiftRight", "Numpad0"]
  },
  startKeys: ["Space"],
  titleLeftKeys: ["KeyA", "ArrowLeft"],      // 타이틀: 모드 고르기
  titleRightKeys: ["KeyD", "ArrowRight"],
  titleHarderKeys: ["KeyW", "ArrowUp"],      // 타이틀: 혼자 하기 난이도 올리기 / 내리기
  titleEasierKeys: ["KeyS", "ArrowDown"],
  titleStartKeys: ["Space", "Enter", "NumpadEnter", "KeyQ"],
  backKeys: ["Escape"],                      // 결과 화면: 처음 화면으로
  fullscreenKeys: ["KeyF"],
  muteKeys: ["KeyM"],
  pauseKeys: ["KeyP", "Escape"]
};

// ----- 무기 (포탄 종류) -----
//   count: 한 라운드에 쓸 수 있는 횟수 (-1 = 무제한)
//   radius / damage: 기본 폭발 크기(blastRadius)·데미지(maxDamage)에 곱하는 값
//   shells + spread: 한 번에 여러 발을 몇 도씩 벌려 쏨
//   splitInto: 가장 높이 올라갔을 때 이만큼 작은 포탄으로 갈라짐 (childRadius / childDamage / splitSpread)
//   bounces: 땅에 닿으면 이만큼 튕긴 뒤에 터짐,  warp: 터지지 않고 쏜 탱크가 떨어진 곳으로 순간이동
//   차례일 때 숫자 1 ~ 6 키로 바로 고를 수도 있어요.
const WEAPONS = [
  { id: "basic",  name: "기본탄", desc: "무제한",            count: -1, color: "#ffffff", radius: 1,   damage: 1 },
  { id: "spread", name: "산탄",   desc: "3발이 부채꼴로",    count: 2,  color: "#8ff0b4", radius: 0.65, damage: 0.55, shells: 3, spread: 5, size: 0.8 },
  { id: "split",  name: "분열탄", desc: "꼭대기에서 5개로",  count: 1,  color: "#9fd3ff", radius: 0.8, damage: 0.8, size: 1.1,
    splitInto: 5, splitSpread: 55, childRadius: 0.55, childDamage: 0.4 },
  { id: "heavy",  name: "대형탄", desc: "아주 큰 폭발",      count: 1,  color: "#ff8a80", radius: 1.6, damage: 1.3, size: 1.5 },
  { id: "bounce", name: "튕김탄", desc: "땅에서 두 번 튕김",  count: 1,  color: "#ffd166", radius: 0.9, damage: 0.9, bounces: 2 },
  { id: "warp",   name: "순간이동탄", desc: "떨어진 곳으로 이동", count: 1, color: "#c39bff", radius: 0, damage: 0, size: 0.9, warp: true }
];

// ----- 재미 요소 (js/15-events.js) -----
const EVENTS = {
  // 보급 상자: 하늘에서 낙하산을 달고 떨어짐. 포탄으로 맞히거나 탱크로 밟으면 아이템
  crateFirstTurn: 3,      // 라운드의 몇 번째 차례에 첫 상자가 떨어지는지
  crateEvery: 4,          // 그 뒤로 상자가 없으면 몇 차례마다 새로 떨어지는지
  crateFallSpeed: 190,    // 낙하산 상자가 내려오는 속도
  crateHeal: 25,          // 체력 상자가 회복해 주는 양
  crateItems: [           // 상자에서 나오는 것과 나올 확률 비율
    { item: "heavy", weight: 3 }, { item: "split", weight: 2 }, { item: "spread", weight: 2 }, { item: "heal", weight: 2 },
    { item: "bounce", weight: 2 }, { item: "warp", weight: 1 }, { item: "shield", weight: 2 }
  ],
  shieldCut: 0.5,         // 방어막: 다음에 맞는 한 번(한 발사)의 데미지에 곱함
  knockback: 300,         // 폭발이 탱크를 밀어내는 세기 (0이면 안 밀림. 한가운데 맞으면 약 75픽셀 밀려남)
  // 맞혔을 때
  directBonus: 1.25,      // 포탄이 탱크 몸통에 바로 맞으면(직격) 데미지 배수
  // 둘이 하기 전용
  twistFromRound: 2,      // 이 라운드부터 매 라운드 특별 규칙(TWISTS)이 하나씩 붙음
  suddenDeathTurn: 10,    // 한 라운드에서 이만큼 차례가 지나면 서든 데스 (0이면 끔. 10 = 한 사람당 5번씩 쏜 뒤)
  suddenDeathDamage: 1.5, // 서든 데스 동안 데미지 배수
  suddenDeath2Turn: 20,   // 이만큼 차례가 지나면 서든 데스 2단계 (0이면 끔. 라운드가 너무 길어지지 않게)
  suddenDeath2Damage: 2   // 2단계 데미지 배수
};

// ----- 필드 이벤트 (js/16-field.js): 차례가 시작될 때 가끔 전장에 일어나는 일 (두 모드 모두) -----
const FIELD = {
  firstTurn: 3,           // 라운드의 이 차례부터 일어날 수 있음
  chance: 0.5,            // 차례마다 일어날 확률 (0이면 끔)
  gap: 2,                 // 한 번 일어나면 적어도 이만큼 차례가 지나야 다시
  events: [               // 종류와 나올 확률 비율
    { kind: "meteor", weight: 3 },     // 운석 소나기
    { kind: "lightning", weight: 3 },  // 낙뢰
    { kind: "quake", weight: 5 },      // 지진 (7가지: 융기·함몰·단층·대격변·땅 물결·기울어짐·대지진)
    { kind: "vortex", weight: 2 },     // 중력 소용돌이
    { kind: "portal", weight: 2 }      // 포탈
  ],
  meteorCount: [3, 5],    // 운석 개수 (최소, 최대)
  meteorRadius: 0.75,     // 운석 폭발 크기 (기본 폭발에 곱함)
  meteorDamage: 0.45,     // 운석 데미지 (기본 데미지에 곱함. 0.45면 최대 약 20)
  lightningCount: 2,      // 번개 개수
  lightningRadius: 0.5,
  lightningDamage: 0.4,
  quakeHeight: 130,       // 지진으로 땅이 오르내리는 정도 (픽셀). 큰 물결 + 단층 절벽 + 새 봉우리(또는 꺼진 구덩이)가 함께 생김
  vortexTurns: 4,         // 중력 소용돌이가 남아 있는 차례 수
  vortexPower: 9000000,   // 소용돌이가 끌어당기는 힘
  portalTurns: 4          // 포탈이 남아 있는 차례 수
};

// 둘이 하기 라운드 특별 규칙 (바로 전 라운드와 같은 건 안 나옴)
//   gravity: 중력 배수, wind: 바람 배수, blast: 폭발 크기 배수, ammo: 특수탄 개수 배수, crates: 보급 상자 자주
const TWISTS = [
  { id: "lowgrav", name: "저중력",      desc: "포탄이 둥실둥실 멀리 날아가요", gravity: 0.6 },
  { id: "storm",   name: "폭풍",        desc: "바람이 아주 세게 불어요",       wind: 1.7 },
  { id: "mega",    name: "메가 폭발",   desc: "모든 폭발이 1.4배로 커져요",    blast: 1.4 },
  { id: "supply",  name: "보급 대잔치", desc: "보급 상자가 자주 떨어져요",     crates: true },
  { id: "arsenal", name: "무기고 개방", desc: "특수탄을 두 배로 받아요",       ammo: 2 }
];

// 맵: 라운드마다 하나씩 (게임을 새로 시작할 때마다 순서가 섞여요. 라운드 수가 더 많으면 처음부터 다시)
//   포탄 궤적이 잘 보이도록 하늘은 모두 어두운 색이에요.
//   shape: 땅 모양
//     hill 가운데 큰 언덕 / dunes 모래 언덕 여러 개 / valley 가운데 깊은 골짜기 / mesa 가운데 높은 절벽 기둥
//     craters 운석 구덩이 / volcano 꼭대기가 파인 화산 / terraces 계단 모양 / twin 봉우리 두 개
//   hills: 가장 큰 언덕(골짜기)의 높이 범위, rough: 지형이 얼마나 울퉁불퉁한지, moon: 달 그리기
//   props: 먼 산 위 실루엣 (pine 뾰족한 나무, round 둥근 나무, cactus 선인장, spire 바위 기둥, rock 바위)
//   ambient: 바람에 날리는 것 (firefly 반딧불, dust 모래, snow 눈, ember 불씨)
const THEMES = [
  { name: "해 진 초원", skyTop: "#0b1326", skyBottom: "#22385a", far1: "#1d3046", far2: "#16263a",
    dirtTop: "#5a3d22", dirtBottom: "#24180c", grass: "#4caf50", glow: "rgba(90, 150, 255, 0.28)", tufts: true, moon: false, hills: [60, 150], rough: 1.0, ambient: "firefly", shape: "hill", props: "round" },
  { name: "사막의 밤", skyTop: "#140d24", skyBottom: "#3d2845", far1: "#3a2840", far2: "#2c1e32",
    dirtTop: "#8e6238", dirtBottom: "#3e2614", grass: "#cfa45c", glow: "rgba(255, 140, 100, 0.26)", tufts: true, moon: false, hills: [70, 110], rough: 0.5, ambient: "dust", shape: "dunes", props: "cactus" },
  { name: "얼어붙은 설원", skyTop: "#08121f", skyBottom: "#1f3350", far1: "#263a52", far2: "#1c2d42",
    dirtTop: "#56677d", dirtBottom: "#232d3b", grass: "#dfe9f5", glow: "rgba(120, 200, 255, 0.26)", tufts: false, moon: false, hills: [140, 200], rough: 0.8, ambient: "snow", shape: "valley", props: "pine" },
  { name: "붉은 협곡", skyTop: "#170a14", skyBottom: "#4a1f22", far1: "#3d1b1e", far2: "#2e1316",
    dirtTop: "#6a3022", dirtBottom: "#28100b", grass: "#b05a34", glow: "rgba(255, 80, 50, 0.30)", tufts: false, moon: false, hills: [200, 260], rough: 0.9, ambient: "ember", shape: "mesa", props: "spire" },
  { name: "달밤", skyTop: "#05081c", skyBottom: "#1c2656", far1: "#1d2550", far2: "#151b3d",
    dirtTop: "#433d5e", dirtBottom: "#1a1729", grass: "#8a86c4", glow: "rgba(120, 130, 255, 0.24)", tufts: true, moon: true, hills: [70, 110], rough: 0.35, ambient: "firefly", shape: "craters", props: "rock" },
  { name: "화산섬", skyTop: "#120607", skyBottom: "#3f1410", far1: "#2e1210", far2: "#200b0a",
    dirtTop: "#3b3236", dirtBottom: "#141013", grass: "#e0683a", glow: "rgba(255, 90, 40, 0.34)", tufts: false, moon: false, hills: [200, 250], rough: 0.7, ambient: "ember", shape: "volcano", props: "rock" },
  { name: "계단 고원", skyTop: "#04141a", skyBottom: "#16404a", far1: "#173a42", far2: "#112c33",
    dirtTop: "#6b5a3e", dirtBottom: "#2a2216", grass: "#6fc28a", glow: "rgba(90, 220, 200, 0.24)", tufts: true, moon: false, hills: [180, 230], rough: 0.2, ambient: "firefly", shape: "terraces", props: "round" },
  { name: "쌍둥이 봉우리", skyTop: "#070b1a", skyBottom: "#26304f", far1: "#252d4a", far2: "#1b2139",
    dirtTop: "#5c6273", dirtBottom: "#22252f", grass: "#c9d6ea", glow: "rgba(170, 190, 255, 0.24)", tufts: false, moon: true, hills: [150, 200], rough: 0.8, ambient: "snow", shape: "twin", props: "pine" }
];

// ----- 혼자 하기(PvE): 컴퓨터 탱크를 상대로 4라운드 버티기 -----
//   체력은 다음 라운드로 이어지고, 라운드를 깰 때마다 pveHeal만큼 회복해요.
//   적 설정  x: 시작 위치 (전장 가로의 비율, 0 = 왼쪽 끝, 1 = 오른쪽 끝)
//           hp: 체력,  aim: 조준 실력 (작을수록 정확. 각도·힘이 이만큼 흔들림)
//           boss: true면 크고 보라색인 보스 탱크
//   컴퓨터는 같은 자리를 계속 쏘면 점점 정확해져요. 내가 움직이면 다시 처음 실력으로!
// 혼자 하기 난이도 (타이틀에서 ↑ ↓ 로 고름. 중간 = 기본 밸런스)
//   aim: 컴퓨터 조준 흔들림 배율 (작을수록 정확), enemyHP: 적 체력 배율,
//   playerHP: 내 체력, heal: 라운드를 깰 때 회복, score: 점수 배율 (랭킹에서 어려운 난이도가 손해 보지 않게)
const DIFFICULTIES = [
  { name: "쉬움",     aim: 1.6,  enemyHP: 0.75, playerHP: 200, heal: 70, score: 0.6 },
  { name: "중간",     aim: 1,    enemyHP: 1,    playerHP: 150, heal: 50, score: 1 },
  { name: "어려움",   aim: 0.7,  enemyHP: 1.25, playerHP: 130, heal: 35, score: 1.4 },
  { name: "하드코어", aim: 0.7,  enemyHP: 1.4,  playerHP: 110, heal: 30, score: 2 }
];
const DEFAULT_DIFFICULTY = 1;

const PVE = {
  // 내 체력과 라운드 회복량은 난이도마다 다름 (위 DIFFICULTIES)
  focusStep: 0.8,         // 컴퓨터가 같은 자리를 다시 쏠 때마다 흔들림이 이만큼 곱해짐 (작을수록 빨리 정확해짐)
  focusMin: 0.45,         // 아무리 정확해져도 처음 흔들림의 이 비율 밑으로는 안 줄어듦
  aiHeavyChance: 0.25,    // 컴퓨터가 대형탄을 쓸 확률 (남아 있을 때)
  aiSpreadChance: 0.25,   // 컴퓨터가 산탄을 쓸 확률 (남아 있을 때)
  stages: [
    { title: "정찰 탱크 등장",    enemies: [{ name: "정찰 탱크", x: 0.88, hp: 45,  aim: 15 }] },
    { title: "포병 탱크 등장",    enemies: [{ name: "포병 탱크", x: 0.88, hp: 70,  aim: 12 }] },
    { title: "쌍둥이 탱크의 협공", enemies: [{ name: "쌍둥이 A", x: 0.66, hp: 45, aim: 14 },
                                           { name: "쌍둥이 B", x: 0.90, hp: 45, aim: 14 }] },
    { title: "최종 보스 출현!",   enemies: [{ name: "호위 탱크", x: 0.64, hp: 30,  aim: 16 },
                                           { name: "보스 전차", x: 0.90, hp: 70,  aim: 10, boss: true }] }
  ]
};

const COLORS = {
  blue: "#1f7bff", blueDark: "#0b45ad", blueLight: "#8fc1ff",
  red: "#ff3b2f", redDark: "#a3150c", redLight: "#ffa59e",
  yellow: "#ffd60a", white: "#ffffff", ink: "#1a1d33", hud: "rgba(11, 14, 32, 0.82)"
};
const FONT = '"Malgun Gothic", "맑은 고딕", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
