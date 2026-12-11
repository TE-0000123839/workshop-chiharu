import { createState, durationForPhase } from "./timer.mjs";

const STORAGE_KEY = "pomodoro-state-v1";

function isValidDate(value) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!parts) return false;
  const [, year, month, day] = parts.map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isValidState(state) {
  if (!state || typeof state !== "object" || state.version !== 1) return false;
  const { timer, completions } = state;
  if (!timer || typeof timer !== "object" || !["work", "break"].includes(timer.phase)) return false;
  if (!["idle", "running", "paused"].includes(timer.status)) return false;
  if (!Number.isSafeInteger(timer.remainingMs) || timer.remainingMs <= 0 ||
      timer.remainingMs > durationForPhase(timer.phase)) return false;
  if (timer.status === "idle" && timer.remainingMs !== durationForPhase(timer.phase)) return false;
  if (timer.status === "running") {
    if (!Number.isSafeInteger(timer.deadline) || !Number.isFinite(new Date(timer.deadline).getTime())) return false;
  } else if (timer.deadline !== null) {
    return false;
  }
  if (!completions || typeof completions !== "object" || Array.isArray(completions)) return false;
  return Object.entries(completions).every(([date, count]) =>
    isValidDate(date) && Number.isSafeInteger(count) && count > 0 &&
    count <= Math.floor(Number.MAX_SAFE_INTEGER / 25));
}

export function loadState(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return createState();
  const saved = JSON.parse(raw);
  if (!isValidState(saved)) throw new Error("Invalid saved timer state");
  return { timer: saved.timer, completions: saved.completions };
}

export function saveState(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ...state }));
}
