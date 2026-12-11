import { advanceState, createState, durationForPhase, formatTime, localDate, pauseTimer, remainingTime, resetTimer, startTimer } from "./timer.mjs";
import { loadState, saveState } from "./storage.mjs";

const time = document.querySelector("#timer-time");
const phase = document.querySelector("#timer-phase");
const progress = document.querySelector("#timer-progress");
const toggle = document.querySelector("#timer-toggle");
const reset = document.querySelector("#timer-reset");
const count = document.querySelector("#completed-count");
const focus = document.querySelector("#focus-time");
const storageError = document.querySelector("#storage-error");
let state = createState();
let completedPhase = null;
let storage;
let canPersist = true;

function showStorageError(message, error) {
  console.error(message, error);
  storageError.textContent = message;
  storageError.hidden = false;
}

function persist() {
  if (!canPersist) return;
  try {
    saveState(storage, state);
    storageError.hidden = true;
  } catch (error) {
    showStorageError("保存できません。タイマーや進捗が保持されない場合があります。", error);
  }
}

try {
  storage = globalThis.localStorage;
  state = loadState(storage);
} catch (error) {
  canPersist = false;
  showStorageError("保存データを読み込めません。元のデータを保護するため、この画面では保存しません。", error);
}

function render(now) {
  const { timer, completions } = state;
  const phaseName = timer.phase === "work" ? "作業" : "休憩";
  const remaining = remainingTime(timer, now);
  const percentage = completedPhase ? 100 : Math.max(0, Math.min(100, (1 - remaining / durationForPhase(timer.phase)) * 100));
  time.textContent = completedPhase ? "00:00" : formatTime(remaining);
  phase.textContent = completedPhase ? `${completedPhase === "work" ? "作業" : "休憩"}完了（次は${phaseName}）` : phaseName;
  progress.style.setProperty("--progress", `${percentage}%`);
  progress.setAttribute("aria-valuenow", String(Math.round(percentage)));
  toggle.textContent = completedPhase ? `${phaseName}を開始` : timer.status === "running" ? "一時停止" : timer.status === "paused" ? "再開" : "開始";
  toggle.disabled = false;
  const completed = completions[localDate(now)] || 0;
  const minutes = completed * 25;
  count.textContent = String(completed);
  focus.textContent = minutes >= 60 ? `${Math.floor(minutes / 60)}時間${minutes % 60}分` : `${minutes}分`;
}

function refresh() {
  const now = Date.now();
  const next = advanceState(state, now);
  if (next !== state) {
    completedPhase = state.timer.phase;
    state = next;
    persist();
  }
  render(now);
}

toggle.addEventListener("click", () => {
  const now = Date.now();
  const current = advanceState(state, now);
  if (current !== state) {
    completedPhase = state.timer.phase;
    state = current;
  } else {
    completedPhase = null;
    const timer = state.timer.status === "running" ? pauseTimer(state.timer, now) : startTimer(state.timer, now);
    state = { ...state, timer };
  }
  persist();
  render(now);
});

reset.addEventListener("click", () => {
  const now = Date.now();
  state = advanceState(state, now);
  completedPhase = null;
  state = { ...state, timer: resetTimer(state.timer) };
  persist();
  render(now);
});

document.addEventListener("visibilitychange", refresh);
reset.disabled = false;
refresh();
setInterval(refresh, 250);
