// ================================================================
// 14. 게임 루프
// ================================================================
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(CONFIG.maxDeltaTime, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  update(dt);
  clearPressed();
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
