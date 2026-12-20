// ================================================================
// 9. 카메라 (전장이 화면보다 넓어서 옆으로 따라감)
//    화면 x = (월드 x - cam.x) × zoom + 640
//    화면 y = 720 - (720 - 월드 y) × zoom   ← 땅 바닥은 늘 화면 아래쪽에 붙어 있음
// ================================================================
const cam = { x: WORLD_W / 2, zoom: 0.7 };
let camTargetX = WORLD_W / 2;
let camTargetZoom = 0.7;

// 모든 탱크가 한 화면에 다 들어오게
function aimCameraAtAll() {
  let minX = WORLD_W, maxX = 0;
  for (let i = 0; i < tanks.length; i++) {
    minX = Math.min(minX, tanks[i].x);
    maxX = Math.max(maxX, tanks[i].x);
  }
  if (maxX < minX) { minX = 0; maxX = WORLD_W; }
  const span = maxX - minX + 380;
  camTargetZoom = clamp(SCREEN_W / span, 0.55, 1);
  camTargetX = (minX + maxX) / 2;
}
function clampCamX(x, zoom) {
  const half = SCREEN_W / 2 / zoom;
  if (half * 2 >= WORLD_W) return WORLD_W / 2;
  return clamp(x, half, WORLD_W - half);
}
function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 4);
  cam.zoom = cam.zoom + (camTargetZoom - cam.zoom) * k;
  cam.x = cam.x + (clampCamX(camTargetX, cam.zoom) - cam.x) * k;
  cam.x = clampCamX(cam.x, cam.zoom);
}
function worldToScreen(x, y) {
  return { x: (x - cam.x) * cam.zoom + SCREEN_W / 2, y: SCREEN_H - (SCREEN_H - y) * cam.zoom };
}
