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
  if (event.target === nameInput) return;          // 이름 적는 중에는 게임 키로 쓰지 않음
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

// ----- 랭킹 이름 입력칸 (한글 입력이 되도록 진짜 입력칸을 캔버스 위에 띄움) -----
const nameInput = document.createElement("input");
nameInput.id = "nameInput";
nameInput.maxLength = 8;
nameInput.autocomplete = "off";
nameInput.spellcheck = false;
nameInput.placeholder = "이름";
screenBox.appendChild(nameInput);
let nameEnterPending = false;                      // 한글을 조합하던 중에 Enter를 누름 → 조합이 끝나면 저장
nameInput.addEventListener("keydown", function (event) {
  const enter = event.key === "Enter" || event.code === "Enter" || event.code === "NumpadEnter";
  if (event.isComposing || event.keyCode === 229) {
    if (enter) nameEnterPending = true;
    return;
  }
  if (enter) { event.preventDefault(); submitName(); }
  else if (event.key === "Escape") { event.preventDefault(); skipName(); }
});
nameInput.addEventListener("compositionend", function () {
  if (nameEnterPending) {
    nameEnterPending = false;
    setTimeout(submitName, 0);
  }
});
nameInput.addEventListener("input", function () { nameIdle = 0; });
// 입력칸 자리·글자 크기를 화면 크기에 맞춤 (게임 좌표 x 510~770, y 554~598)
function layoutNameInput() {
  nameInput.style.left = (510 / SCREEN_W * 100) + "%";
  nameInput.style.top = (554 / SCREEN_H * 100) + "%";
  nameInput.style.width = (260 / SCREEN_W * 100) + "%";
  nameInput.style.height = (44 / SCREEN_H * 100) + "%";
  nameInput.style.fontSize = (screenBox.clientHeight * 26 / SCREEN_H) + "px";
}
window.addEventListener("resize", layoutNameInput);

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
