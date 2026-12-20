// 코드에 오류가 있으면 화면 위쪽에 빨간 상자로 알려 준다.
let codeErrorBox = null;
let codeErrorText = "";
let codeErrorCount = 0;
window.addEventListener("error", function (event) {
  codeErrorCount = codeErrorCount + 1;
  if (codeErrorBox === null) {
    codeErrorText = "코드 오류: " + event.message + "  (" + event.lineno + "번째 줄)";
    codeErrorBox = document.createElement("pre");
    codeErrorBox.style.cssText = "position:fixed; left:0; top:0; right:0; margin:0; padding:12px; z-index:10;"
      + "background:#b00020; color:#ffffff; font:bold 20px sans-serif; white-space:pre-wrap;";
    document.body.appendChild(codeErrorBox);
  }
  codeErrorBox.textContent = codeErrorText;
  if (codeErrorCount > 1) {
    codeErrorBox.textContent = codeErrorText + "  · 오류 " + codeErrorCount + "번";
  }
});
