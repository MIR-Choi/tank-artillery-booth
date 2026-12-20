// ================================================================
// 3. 입력
// ================================================================
const keysDown = {};
const keysPressed = {};
let mouseClicked = false;
let mouseX = -1;           // 마지막으로 클릭한 곳 (게임 좌표 1280 × 720)
let mouseY = -1;

const BLOCKED_KEYS = ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "NumpadEnter", "Tab"];

window.addEventListener("keydown", function (event) {
  if (BLOCKED_KEYS.indexOf(event.code) >= 0) {
    event.preventDefault();
  }
  if (keysDown[event.code] !== true) {
    keysPressed[event.code] = true;
  }
  keysDown[event.code] = true;
  unlockAudio();
});
window.addEventListener("keyup", function (event) {
  keysDown[event.code] = false;
});
canvas.addEventListener("mousedown", function (event) {
  if (event.button === 0) {
    mouseClicked = true;
    const box = canvas.getBoundingClientRect();
    mouseX = (event.clientX - box.left) / box.width * SCREEN_W;
    mouseY = (event.clientY - box.top) / box.height * SCREEN_H;
  }
  unlockAudio();
});
window.addEventListener("blur", function () {
  for (const code in keysDown) {
    keysDown[code] = false;
  }
  if (state === "play") {
    paused = true;
    if (shooter() !== null) {
      shooter().charging = false;      // 힘 모으던 중이면 취소 (창이 바뀌어서 실수로 쏘지 않게)
    }
  }
});

function anyDown(list) {
  for (let i = 0; i < list.length; i++) {
    if (keysDown[list[i]] === true) return true;
  }
  return false;
}
function anyPressed(list) {
  for (let i = 0; i < list.length; i++) {
    if (keysPressed[list[i]] === true) return true;
  }
  return false;
}
function clearPressed() {
  for (const code in keysPressed) {
    delete keysPressed[code];
  }
  mouseClicked = false;
}
// 키 이름을 화면에 보여 줄 글자로
function keyLabel(code) {
  const names = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Enter: "Enter", Space: "Space", ShiftRight: "Shift", Numpad0: "Num0" };
  if (names[code] !== undefined) return names[code];
  if (code.indexOf("Key") === 0) return code.slice(3);
  if (code.indexOf("Digit") === 0) return code.slice(5);
  return code;
}
