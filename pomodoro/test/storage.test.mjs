import test from "node:test";
import assert from "node:assert/strict";
import { advanceState, createState, localDate, pauseTimer, startTimer, WORK_MS } from "../web/timer.mjs";
import { loadState, saveState } from "../web/storage.mjs";

function memoryStorage(initial = null) {
  let value = initial;
  return {
    getItem() { return value; },
    setItem(key, next) { value = next; },
  };
}

test("running and paused timers and progress round-trip together", () => {
  const storage = memoryStorage();
  const state = { timer: pauseTimer(startTimer(createState().timer, 1000), 2000), completions: { "2026-12-11": 2 } };
  saveState(storage, state);
  assert.deepEqual(loadState(storage), state);
  const running = { ...state, timer: startTimer(state.timer, 3000) };
  saveState(storage, running);
  assert.deepEqual(loadState(storage), running);
});

test("expired work is persisted once with the following break", () => {
  const storage = memoryStorage();
  const start = new Date(2026, 0, 1, 23, 50).getTime();
  const running = { ...createState(), timer: startTimer(createState().timer, start) };
  saveState(storage, running);
  const restored = advanceState(loadState(storage), start + WORK_MS + 1000);
  saveState(storage, restored);
  const reloaded = advanceState(loadState(storage), start + WORK_MS + 2000);
  assert.deepEqual(reloaded, restored);
  assert.equal(reloaded.timer.phase, "break");
  assert.equal(reloaded.completions[localDate(start + WORK_MS)], 1);
});

test("invalid saved data and storage failures are reported", () => {
  const invalidDate = { version: 1, ...createState(), completions: { "2026-02-30": 1 } };
  const invalidDeadline = { version: 1, timer: { ...startTimer(createState().timer, 0), deadline: -Number.MAX_SAFE_INTEGER }, completions: {} };
  for (const raw of ["{", "null", "{}", JSON.stringify({ version: 1, timer: { phase: "work", status: "running", remainingMs: 1, deadline: null }, completions: {} }), JSON.stringify(invalidDate), JSON.stringify(invalidDeadline)]) {
    assert.throws(() => loadState(memoryStorage(raw)));
  }
  assert.throws(() => loadState({ getItem() { throw new Error("read denied"); } }), /read denied/);
  assert.throws(() => saveState({ setItem() { throw new Error("write denied"); } }, createState()), /write denied/);
});
