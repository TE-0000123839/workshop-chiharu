export const WORK_MS = 25 * 60 * 1000;
export const BREAK_MS = 5 * 60 * 1000;

export function durationForPhase(phase) {
  if (phase === "work") return WORK_MS;
  if (phase === "break") return BREAK_MS;
  throw new Error(`Unknown phase: ${phase}`);
}

export function createTimer(phase = "work") {
  return { phase, status: "idle", remainingMs: durationForPhase(phase), deadline: null };
}

export function createState() {
  return { timer: createTimer(), completions: {} };
}

export function remainingTime(timer, now) {
  if (timer.status !== "running") return timer.remainingMs;
  return Math.max(0, Math.min(timer.remainingMs, timer.deadline - now));
}

export function localDate(timestamp) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function advanceState(state, now) {
  const { timer } = state;
  if (timer.status !== "running" || remainingTime(timer, now) !== 0) return state;
  const completions = { ...state.completions };
  if (timer.phase === "work") {
    const date = localDate(timer.deadline);
    completions[date] = (completions[date] || 0) + 1;
  }
  return {
    timer: createTimer(timer.phase === "work" ? "break" : "work"),
    completions,
  };
}

export function startTimer(timer, now) {
  if (timer.status !== "idle" && timer.status !== "paused") return timer;
  return { ...timer, status: "running", deadline: now + timer.remainingMs };
}

export function pauseTimer(timer, now) {
  if (timer.status !== "running") return timer;
  return { ...timer, status: "paused", remainingMs: remainingTime(timer, now), deadline: null };
}

export function resetTimer(timer) {
  return createTimer(timer.phase);
}

export function formatTime(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
