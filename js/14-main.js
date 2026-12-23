// ================================================================
// 14. 게임 루프
// ================================================================
let lastTime = performance.now();
// 블룸은 화면 전체를 한 번 더 읽어서 무거움: 느린 컴퓨터(약 40fps 밑)가 2초쯤 이어지면 끔
let bloomOn = CONFIG.bloom;
let slowFrames = 0;
function loop(now) {
  const frameMs = now - lastTime;
  const dt = Math.min(CONFIG.maxDeltaTime, Math.max(0, frameMs / 1000));
  lastTime = now;
  if (bloomOn) {
    if (frameMs > 25 && frameMs < 200) slowFrames = slowFrames + 1;    // 200ms 넘게 멈춘 건 탭 전환 등이라 셈하지 않음
    else if (frameMs <= 20) slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 90) bloomOn = false;
  }
  update(dt);
  clearPressed();
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
