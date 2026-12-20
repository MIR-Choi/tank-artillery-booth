// ================================================================
// 2. 화면 준비 (게임 좌표는 언제나 1280 × 720)
// ================================================================
const SCREEN_W = 1280;
const SCREEN_H = 720;
const WORLD_W = CONFIG.worldWidth;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const screenBox = document.getElementById("screen");
let renderScale = 1;

function resizeScreen() {
  let scale = Math.min(window.innerWidth / SCREEN_W, window.innerHeight / SCREEN_H);
  screenBox.style.width = Math.floor(SCREEN_W * scale) + "px";
  screenBox.style.height = Math.floor(SCREEN_H * scale) + "px";
  const newScale = Math.max(1, Math.min(CONFIG.renderScaleMax, scale * (window.devicePixelRatio || 1)));
  if (Math.abs(newScale - renderScale) > 0.01) {
    renderScale = newScale;
    canvas.width = Math.round(SCREEN_W * renderScale);
    canvas.height = Math.round(SCREEN_H * renderScale);
  }
}
window.addEventListener("resize", resizeScreen);
resizeScreen();
