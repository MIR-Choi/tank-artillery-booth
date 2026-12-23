// ================================================================
// 7. 효과음 (파일 없이 소리를 직접 만들어서 냄)
// ================================================================
let audio = null;
let muted = false;
let audioOut = null;     // 모든 소리가 모이는 곳 (큰 소리가 겹쳐도 찢어지지 않게 눌러 줌)

function unlockAudio() {
  if (audio === null) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC === undefined) return;
    audio = new AC();
    audioOut = audio.createDynamicsCompressor();
    audioOut.threshold.value = -14;
    audioOut.ratio.value = 6;
    audioOut.connect(audio.destination);
  }
  if (audio.state === "suspended") audio.resume();
}

function tone(freq, duration, type, volume, slideTo, delay) {
  if (audio === null || muted || CONFIG.soundVolume <= 0) return;
  const start = audio.currentTime + (delay || 0);
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  gain.gain.setValueAtTime(volume * CONFIG.soundVolume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain);
  gain.connect(audioOut);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

// 최적화: 지지직 소리(흰 잡음)는 처음 한 번만 만들어 두고, 소리를 낼 때마다 다시 씀
let noiseBuffer = null;
function makeNoiseBuffer() {
  if (noiseBuffer === null) {
    const len = Math.floor(audio.sampleRate * 2);
    noiseBuffer = audio.createBuffer(1, len, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
}
function noise(duration, volume, filterFreq, filterType) {
  if (audio === null || muted || CONFIG.soundVolume <= 0) return;
  makeNoiseBuffer();
  const start = audio.currentTime;
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = audio.createBiquadFilter();
  filter.type = filterType || "lowpass";
  filter.frequency.value = filterFreq;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(volume * CONFIG.soundVolume, start);
  gain.gain.linearRampToValueAtTime(0, start + duration);     // 점점 작아지게
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audioOut);
  src.start(start, Math.random() * (2 - Math.min(duration, 2)), duration);
}

function soundFire()            { noise(0.3, 0.55, 2200); tone(150, 0.28, "sine", 0.4, 45); tone(320, 0.08, "square", 0.08, 90); }
function soundExplosion(size)   {
  noise(0.7 * size, 0.9, 800);                    // 쾅
  noise(0.25 * size, 0.3, 3000, "highpass");      // 파편 튀는 소리
  tone(75, 0.7 * size, "sine", 0.6, 26);          // 낮게 울리는 소리
}
// 탱크가 맞았을 때: 데미지가 클수록 묵직하게 (direct = 직격이면 쇠 울리는 소리)
let lastHitSound = 0;
function soundHit(dmg, direct) {
  const k = clamp((dmg || 20) / 45, 0.3, 1.4);
  const now = performance.now();
  if (now - lastHitSound < 60) return;                         // 산탄·분열탄이 한꺼번에 맞으면 한 번만 (소리가 찢어지지 않게)
  lastHitSound = now;
  tone(820, 0.14, "square", 0.05, 560);
  tone(1240, 0.1, "triangle", 0.06, 900);
  tone(62, 0.18 + 0.25 * k, "sine", 0.45 + 0.35 * k, 28);     // 쿵
  noise(0.1 + 0.08 * k, 0.35 * k, 1600);                       // 퍽
  if (direct) { tone(2300, 0.35, "triangle", 0.07, 2100); tone(1720, 0.3, "sine", 0.06, 1650); }
}
function soundSelect()          { tone(520, 0.06, "triangle", 0.14); }
function soundStart()           { tone(523, 0.08, "triangle", 0.2); tone(784, 0.08, "triangle", 0.2, null, 0.07); tone(1047, 0.16, "triangle", 0.2, null, 0.14); }

// 힘 모으는 소리: 힘이 셀수록 높아지는 '위잉' 소리 (누르고 있는 동안 계속)
let chargeOsc = null, chargeGain = null;
function updateChargeSound(power) {
  if (audio === null || muted || CONFIG.soundVolume <= 0) { stopChargeSound(); return; }
  if (chargeOsc === null) {
    chargeOsc = audio.createOscillator();
    chargeGain = audio.createGain();
    chargeOsc.type = "triangle";
    chargeGain.gain.value = 0.07 * CONFIG.soundVolume;
    chargeOsc.connect(chargeGain);
    chargeGain.connect(audioOut);
    chargeOsc.start();
  }
  chargeOsc.frequency.setTargetAtTime(180 + power * 6, audio.currentTime, 0.02);
}
function stopChargeSound() {
  if (chargeOsc === null) return;
  chargeGain.gain.setTargetAtTime(0, audio.currentTime, 0.02);
  chargeOsc.stop(audio.currentTime + 0.1);
  chargeOsc = null;
  chargeGain = null;
}
function soundTurn()            { tone(660, 0.08, "sine", 0.15); tone(880, 0.1, "sine", 0.15, null, 0.08); }
function soundTick()            { tone(1000, 0.04, "square", 0.06); }
function soundRoundWin()        { tone(523, 0.15, "triangle", 0.25); tone(659, 0.15, "triangle", 0.25, null, 0.15); tone(784, 0.3, "triangle", 0.25, null, 0.3); }
function soundMatchWin() {
  const notes = [523, 659, 784, 1047];
  for (let i = 0; i < notes.length; i++) tone(notes[i], 0.25, "triangle", 0.28, null, i * 0.16);
}

// 보급 상자가 떨어지기 시작할 때 (띵-동)
function soundCrate()           { tone(1175, 0.12, "sine", 0.12); tone(1568, 0.2, "sine", 0.12, null, 0.11); }
// 보급 상자를 얻었을 때 (반짝이는 3음)
function soundPickup()          { tone(784, 0.08, "triangle", 0.2); tone(1047, 0.08, "triangle", 0.2, null, 0.07); tone(1568, 0.18, "triangle", 0.2, null, 0.14); }
// 연속 명중 (연속일수록 높은 음)
function soundStreak(n) {
  const base = 520 * Math.pow(1.12, Math.min(n, 8));
  tone(base, 0.09, "square", 0.08);
  tone(base * 1.5, 0.16, "square", 0.08, null, 0.08);
}

// 필드 이벤트 시작 (삐-삐- 경보)
function soundFieldAlarm()      { tone(880, 0.12, "square", 0.07); tone(660, 0.12, "square", 0.07, null, 0.16); tone(880, 0.12, "square", 0.07, null, 0.32); }
// 번개 (콰직 + 우르릉)
function soundThunder()         { noise(0.25, 0.8, 4000, "highpass"); noise(1.2, 0.6, 300); tone(60, 1.0, "sine", 0.4, 30); }

// 보스 등장 경고음 (위잉- 위잉-)
function soundSiren() {
  for (let i = 0; i < 3; i++) {
    tone(520, 0.32, "sawtooth", 0.07, 880, i * 0.4);
    tone(880, 0.06, "sine", 0.0001, null, i * 0.4 + 0.32);
  }
}

// ================================================================
// 배경음악: 파일 없이 박자에 맞춰 음을 미리 예약해 둠 (매 프레임 0.15초 앞까지)
//   "title" 잔잔한 아르페지오 / "battle" 둥둥 베이스와 드럼 / "" 조용히
// ================================================================
let musicMode = "";
let musicNext = 0;
let musicStep = 0;
let musicGain = null;
// 화음 4개를 한 마디씩 (가단조: A - F - C - G), MIDI 번호
const MUSIC_CHORDS = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];
function midiFreq(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}
function musicNote(freq, t, dur, type, vol) {
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(musicGain);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}
function musicKick(t) {
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.frequency.setValueAtTime(130, t);
  osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  osc.connect(g);
  g.connect(musicGain);
  osc.start(t);
  osc.stop(t + 0.2);
}
function musicHat(t, vol) {
  makeNoiseBuffer();
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer;
  const f = audio.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 7000;
  const g = audio.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(f);
  f.connect(g);
  g.connect(musicGain);
  src.start(t, Math.random(), 0.06);
}
function scheduleMusicStep(mode, step, t, stepTime) {
  const chord = MUSIC_CHORDS[Math.floor(step / 16) % 4];
  const s = step % 16;
  if (mode === "title") {
    // 8분음표 아르페지오 + 마디 첫 박에 낮은 음
    if (s % 2 === 0) {
      const order = [0, 1, 2, 1, 0, 2, 1, 2];
      const n = chord[order[s / 2]] + (s >= 8 ? 12 : 0);
      musicNote(midiFreq(n), t, stepTime * 3, "triangle", 0.12);
    }
    if (s === 0) musicNote(midiFreq(chord[0] - 24), t, stepTime * 14, "sine", 0.22);
    return;
  }
  // battle
  if (s === 0 || s === 8 || s === 11) musicKick(t);
  if (s % 4 === 2) musicHat(t, 0.16);
  if (s % 2 === 1) musicHat(t, 0.05);
  const bassPat = [0, -1, 0, 12, -1, 0, 12, -1, 0, -1, 0, 12, -1, 7, 12, -1];
  if (bassPat[s] >= 0) musicNote(midiFreq(chord[0] - 24 + bassPat[s]), t, stepTime * 1.6, "triangle", 0.3);
  if (s === 0 || s === 6 || s === 12) musicNote(midiFreq(chord[(s / 6) % 3] + 12), t, stepTime * 2, "square", 0.025);
}
function updateMusic(mode) {
  if (audio === null) return;
  if (muted || CONFIG.musicVolume <= 0 || CONFIG.soundVolume <= 0) mode = "";
  if (musicGain === null) {
    musicGain = audio.createGain();
    musicGain.connect(audioOut);
  }
  musicGain.gain.value = 0.35 * CONFIG.musicVolume * CONFIG.soundVolume;
  if (mode !== musicMode) {
    musicMode = mode;
    musicStep = 0;
    musicNext = audio.currentTime + 0.1;
  }
  if (mode === "") return;
  const stepTime = 60 / (mode === "battle" ? 116 : 92) / 4;
  if (musicNext < audio.currentTime - 0.1) musicNext = audio.currentTime + 0.05;   // 창이 숨겨졌다 돌아오면 밀린 음은 건너뜀
  while (musicNext < audio.currentTime + 0.15) {
    scheduleMusicStep(mode, musicStep, musicNext, stepTime);
    musicNext = musicNext + stepTime;
    musicStep = (musicStep + 1) % 64;
  }
}
