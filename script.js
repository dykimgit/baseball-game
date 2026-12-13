'use strict';

// ===================== 게임 상태 =====================
const game = {
  timeLimit: 0,
  difficulty: 'easy',
  playerSecret: '',
  computerSecret: '',
  computerCandidates: [],
  usedFirstGuess: false,
  round: 1,
  status: 'setup',
  timerInterval: null,
  timeLeft: 0,
  playerGuesses: [],   // { round, guess, s, b }
  pendingGuess: null,
};

// ===================== 유틸리티 =====================

// 1~9, 중복 없는 4자리 전체 목록 (3024개)
function generateCandidates() {
  const list = [];
  for (let a = 1; a <= 9; a++)
    for (let b = 1; b <= 9; b++) if (b !== a)
      for (let c = 1; c <= 9; c++) if (c !== a && c !== b)
        for (let d = 1; d <= 9; d++) if (d !== a && d !== b && d !== c)
          list.push(`${a}${b}${c}${d}`);
  return list;
}

function randomSecret() {
  const d = [...'123456789'];
  for (let i = 8; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d.slice(0, 4).join('');
}

function calcSB(secret, guess) {
  let s = 0, b = 0;
  for (let i = 0; i < 4; i++) {
    if (guess[i] === secret[i]) s++;
    else if (secret.includes(guess[i])) b++;
  }
  return { s, b };
}

function isValidInput(str) {
  return str.length === 4 && /^[1-9]{4}$/.test(str) && new Set(str).size === 4;
}

function formatTime(sec) {
  if (sec <= 0) return '00:00';
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// ===================== 컴퓨터 AI =====================

// 고수: minimax — 남은 후보에서 최대 파티션 크기를 최소화하는 추측 선택
function minimaxGuess(candidates) {
  if (candidates.length <= 2) return candidates[0];
  let bestGuess = candidates[0];
  let bestMaxPart = Infinity;
  for (const guess of candidates) {
    const parts = {};
    for (const ans of candidates) {
      const r = calcSB(ans, guess);
      const key = r.s * 10 + r.b;
      parts[key] = (parts[key] || 0) + 1;
    }
    const maxPart = Math.max(...Object.values(parts));
    if (maxPart < bestMaxPart) {
      bestMaxPart = maxPart;
      bestGuess = guess;
    }
  }
  return bestGuess;
}

function getComputerGuess() {
  const { difficulty, computerCandidates, usedFirstGuess, playerSecret } = game;

  if (!usedFirstGuess) {
    game.usedFirstGuess = true;
    if (difficulty === 'easy') {
      // 초보: 처음부터 랜덤
      return computerCandidates[Math.floor(Math.random() * computerCandidates.length)];
    }
    // 중수/고수: '1234'로 시작 (본인 번호와 같으면 두 번째 후보)
    const first = '1234';
    return (computerCandidates.includes(first) && first !== playerSecret)
      ? first
      : computerCandidates[0];
  }

  if (computerCandidates.length === 0) return randomSecret();

  if (difficulty === 'easy') {
    // 초보: 남은 후보 중 랜덤
    return computerCandidates[Math.floor(Math.random() * computerCandidates.length)];
  }
  if (difficulty === 'medium') {
    // 중수: 남은 후보 중 첫 번째
    return computerCandidates[0];
  }
  // 고수: minimax
  return minimaxGuess(computerCandidates);
}

function updateCandidates(guess, s, b) {
  game.computerCandidates = game.computerCandidates.filter(c => {
    const r = calcSB(c, guess);
    return r.s === s && r.b === b;
  });
}

// ===================== 타이머 =====================
function startTimer() {
  const display = document.getElementById('timer-display');
  if (game.timeLimit === 0) { display.textContent = '∞'; return; }
  game.timeLeft = game.timeLimit;
  display.textContent = formatTime(game.timeLeft);
  display.classList.remove('urgent');
  game.timerInterval = setInterval(() => {
    if (game.status !== 'playing') { clearInterval(game.timerInterval); return; }
    game.timeLeft--;
    display.textContent = formatTime(game.timeLeft);
    if (game.timeLeft <= 10) display.classList.add('urgent');
    if (game.timeLeft <= 0) { clearInterval(game.timerInterval); endGame('timeout'); }
  }, 1000);
}

function stopTimer() { clearInterval(game.timerInterval); }

// ===================== DOM 헬퍼 =====================
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function getDigits(cls) {
  return Array.from(document.querySelectorAll(`.${cls}`)).map(el => el.value.trim());
}

function clearDigits(cls) {
  document.querySelectorAll(`.${cls}`).forEach(el => (el.value = ''));
}

function focusFirst(cls) {
  const inputs = document.querySelectorAll(`.${cls}`);
  if (inputs[0]) inputs[0].focus();
}

function setStatus(text, cls) {
  const bar = document.getElementById('status-bar');
  bar.className = `status-bar ${cls}`;
  document.getElementById('status-text').textContent = text;
}

// ===================== 기록 행 =====================
function addHistoryRow(r) {
  const tbody = document.getElementById('history-body');
  const tr = document.createElement('tr');
  const pClass = r.pS === 4 ? 'perfect' : '';
  const cClass = r.cS === 4 ? 'perfect' : '';
  tr.innerHTML = `
    <td class="round-cell">${r.round}</td>
    <td class="mono ${pClass}">${r.pGuess}</td>
    <td><span class="strike-badge">${r.pS}S</span> <span class="ball-badge">${r.pB}B</span></td>
    <td class="mono ${cClass}">${r.cGuess}</td>
    <td><span class="strike-badge">${r.cS}S</span> <span class="ball-badge">${r.cB}B</span></td>
  `;
  tbody.appendChild(tr);
  document.getElementById('history-empty').style.display = 'none';
  const hc = document.getElementById('history-container');
  hc.scrollTop = hc.scrollHeight;
}

// ===================== 번호 메모판 =====================
function resetNumberMarks() {
  document.querySelectorAll('.num-mark').forEach(btn => {
    btn.dataset.state = '0';
  });
}

function setupNumberMarks() {
  document.querySelectorAll('.num-mark').forEach(btn => {
    btn.addEventListener('click', () => {
      const cur = parseInt(btn.dataset.state);
      btn.dataset.state = String((cur + 1) % 3); // 0→1→2→0
    });
  });
}

// ===================== 게임 시작 =====================
function startGame() {
  const digits = getDigits('secret-digit');
  const secretErr = document.getElementById('secret-error');
  if (digits.some(d => d === '')) { secretErr.textContent = '4자리를 모두 입력해주세요.'; return; }
  const secret = digits.join('');
  if (!/^[1-9]{4}$/.test(secret)) { secretErr.textContent = '1~9 숫자만 입력할 수 있습니다.'; return; }
  if (new Set(secret).size !== 4) { secretErr.textContent = '중복된 숫자가 있습니다. 모두 다른 숫자를 입력해주세요.'; return; }
  secretErr.textContent = '';

  game.playerSecret = secret;
  game.computerSecret = randomSecret();
  game.computerCandidates = generateCandidates();
  game.usedFirstGuess = false;
  game.round = 1;
  game.status = 'playing';
  game.playerGuesses = [];
  game.pendingGuess = null;

  document.getElementById('history-body').innerHTML = '';
  document.getElementById('history-empty').style.display = 'block';
  clearDigits('guess-digit');
  document.getElementById('guess-error').textContent = '';
  document.getElementById('my-secret').textContent = game.playerSecret;
  document.getElementById('round-num').textContent = '1';

  // 입력 영역 표시, 결과/경고 패널 숨김
  document.getElementById('input-area').style.display = 'block';
  document.getElementById('result-panel').style.display = 'none';
  document.getElementById('duplicate-warning').style.display = 'none';
  document.getElementById('result-panel').className = '';

  resetNumberMarks();
  showScreen('game-screen');
  setStatus('🎯 추측하세요', 'status-playing');
  startTimer();
  focusFirst('guess-digit');
}

// ===================== 중복 경고 =====================
function showDuplicateWarning(guess, prev) {
  game.pendingGuess = guess;
  const warn = document.getElementById('duplicate-warning');

  warn.querySelector('.dup-msg').textContent =
    `${prev.round}라운드에서 이미 사용한 번호입니다 (결과: ${prev.s}S ${prev.b}B)`;

  // 자리별 비교: 이전 추측과 현재 추측 비교 (identical이므로 모두 same)
  const digitsEl = warn.querySelector('.dup-digits');
  digitsEl.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const span = document.createElement('span');
    const changed = guess[i] !== prev.guess[i]; // 항상 false (동일 번호)
    span.className = `dup-digit ${changed ? 'changed' : 'same'}`;
    span.textContent = guess[i];
    span.title = changed ? '변경됨' : '동일';
    digitsEl.appendChild(span);
  }

  warn.style.display = 'block';
  document.getElementById('guess-error').textContent = '';
}

function hideDuplicateWarning() {
  document.getElementById('duplicate-warning').style.display = 'none';
  game.pendingGuess = null;
}

// ===================== 추측 처리 (실제 로직) =====================
function processGuess(guess) {
  hideDuplicateWarning();

  const pResult = calcSB(game.computerSecret, guess);
  const cGuess  = getComputerGuess();
  const cResult = calcSB(game.playerSecret, cGuess);

  game.playerGuesses.push({ round: game.round, guess, s: pResult.s, b: pResult.b });
  updateCandidates(cGuess, cResult.s, cResult.b);

  addHistoryRow({
    round: game.round,
    pGuess: guess, pS: pResult.s, pB: pResult.b,
    cGuess,        cS: cResult.s, cB: cResult.b,
  });

  clearDigits('guess-digit');

  const pWon = pResult.s === 4;
  const cWon = cResult.s === 4;
  if (pWon && cWon) { endGame('draw'); return; }
  if (pWon)         { endGame('player-win'); return; }
  if (cWon)         { endGame('computer-win'); return; }

  game.round++;
  document.getElementById('round-num').textContent = game.round;
  setStatus(`💬 ${game.round - 1}라운드: ${pResult.s}S ${pResult.b}B`, 'status-hint');
  setTimeout(() => {
    if (game.status === 'playing') setStatus('🎯 추측하세요', 'status-playing');
  }, 1800);
  focusFirst('guess-digit');
}

// ===================== 추측 제출 =====================
function submitGuess() {
  if (game.status !== 'playing') return;
  const digits = getDigits('guess-digit');
  const guessErr = document.getElementById('guess-error');
  if (digits.some(d => d === '')) { guessErr.textContent = '4자리를 모두 입력해주세요.'; return; }
  const guess = digits.join('');
  if (!/^[1-9]{4}$/.test(guess)) { guessErr.textContent = '1~9 숫자만 입력할 수 있습니다.'; return; }
  if (new Set(guess).size !== 4) { guessErr.textContent = '중복된 숫자가 있습니다! 모두 다른 숫자를 입력해주세요.'; return; }
  guessErr.textContent = '';

  // 이전 라운드와 동일한 번호 확인
  const prev = game.playerGuesses.find(g => g.guess === guess);
  if (prev) {
    showDuplicateWarning(guess, prev);
    return;
  }

  processGuess(guess);
}

// ===================== 게임 종료 =====================
function endGame(result) {
  game.status = 'ended';
  stopTimer();

  const configs = {
    'player-win':   { icon: '🏆', title: '승리!',     detail: `${game.round}라운드 만에 맞췄습니다!`,          cls: 'rp-win' },
    'computer-win': { icon: '😢', title: '패배!',     detail: `컴퓨터가 ${game.round}라운드 만에 맞췄습니다.`, cls: 'rp-lose' },
    'draw':         { icon: '🤝', title: '무승부!',   detail: '같은 라운드에 동시에 맞혔습니다!',              cls: 'rp-draw' },
    'timeout':      { icon: '⏰', title: '시간 초과!', detail: '제한 시간 내에 맞추지 못했습니다.',             cls: 'rp-timeout' },
    'forfeit':      { icon: '🏳️', title: '포기!',     detail: `${game.round}라운드에서 포기했습니다.`,         cls: 'rp-lose' },
  };
  const cfg = configs[result];

  document.getElementById('rp-icon').textContent   = cfg.icon;
  document.getElementById('rp-title').textContent  = cfg.title;
  document.getElementById('rp-detail').textContent = cfg.detail;
  document.getElementById('rp-computer').textContent = game.computerSecret;
  document.getElementById('rp-player').textContent   = game.playerSecret;
  document.getElementById('rp-rounds').textContent   = `${game.round}라운드`;

  // 입력 영역 숨기고 결과 패널 표시 (기록은 그대로)
  document.getElementById('input-area').style.display = 'none';
  const rp = document.getElementById('result-panel');
  rp.className = cfg.cls;
  rp.style.display = 'block';
  rp.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  setStatus(result === 'player-win' ? '🏆 승리!' : result === 'draw' ? '🤝 무승부!' : '😢 게임 종료', 'status-hint');
}

// ===================== 다시하기 =====================
function restartGame() {
  stopTimer();
  game.status = 'setup';
  clearDigits('secret-digit');
  document.getElementById('secret-error').textContent = '';
  showScreen('setup-screen');
  focusFirst('secret-digit');
}

// ===================== 숫자 입력 칸 =====================
function setupDigitInputs(cls, onLastEnter) {
  const inputs = document.querySelectorAll(`.${cls}`);
  inputs.forEach((input, idx) => {
    input.addEventListener('input', () => {
      const val = input.value.replace(/[^1-9]/g, '');
      input.value = val.slice(-1);
      if (input.value && idx < inputs.length - 1) {
        inputs[idx + 1].focus();
        inputs[idx + 1].select();
      }
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !input.value && idx > 0) {
        e.preventDefault();
        inputs[idx - 1].focus();
        inputs[idx - 1].select();
      }
      if (e.key === 'Enter') {
        if (idx === inputs.length - 1) onLastEnter();
        else { inputs[idx + 1].focus(); inputs[idx + 1].select(); }
      }
    });
    input.addEventListener('focus', () => input.select());
  });
}

// ===================== 초기화 =====================
document.addEventListener('DOMContentLoaded', () => {
  // 난이도 버튼
  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      game.difficulty = btn.dataset.diff;
    });
  });
  game.difficulty = 'easy';

  // 시간 버튼
  document.querySelectorAll('.time-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      game.timeLimit = parseInt(btn.dataset.time);
    });
  });
  game.timeLimit = 0;

  document.getElementById('start-btn').addEventListener('click', startGame);
  document.getElementById('submit-btn').addEventListener('click', submitGuess);
  document.getElementById('forfeit-btn').addEventListener('click', () => endGame('forfeit'));
  document.getElementById('ingame-restart-btn').addEventListener('click', restartGame);
  document.getElementById('play-again-btn').addEventListener('click', restartGame);
  document.getElementById('dup-cancel-btn').addEventListener('click', () => {
    hideDuplicateWarning();
    focusFirst('guess-digit');
  });
  document.getElementById('dup-confirm-btn').addEventListener('click', () => {
    if (game.pendingGuess) processGuess(game.pendingGuess);
  });

  setupDigitInputs('secret-digit', startGame);
  setupDigitInputs('guess-digit', submitGuess);
  setupNumberMarks();
});
