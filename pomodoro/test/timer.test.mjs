import test from "node:test";
import assert from "node:assert/strict";
import { advanceState, BREAK_MS, createState, createTimer, formatTime, localDate, pauseTimer, remainingTime, resetTimer, startTimer, WORK_MS } from "../web/timer.mjs";

test("start, pause and resume use elapsed time rather than tick counts", () => {
  const started = startTimer(createTimer(), 1000);
  assert.equal(remainingTime(started, 11000), WORK_MS - 10000);
  const paused = pauseTimer(started, 11000);
  assert.equal(paused.status, "paused");
  assert.equal(remainingTime(paused, 100000), WORK_MS - 10000);
  const resumed = startTimer(paused, 100000);
  assert.equal(remainingTime(resumed, 105000), WORK_MS - 15000);
  assert.equal(startTimer(resumed, 106000), resumed);
});

test("deadline boundaries complete work once and prepare a manual break", () => {
  const started = startTimer(createTimer(), 1000);
  const state = { timer: started, completions: {} };
  assert.equal(remainingTime(started, 1000 + WORK_MS - 1), 1);
  assert.equal(advanceState(state, 1000 + WORK_MS - 1), state);
  const complete = advanceState(state, 1000 + WORK_MS);
  assert.equal(complete.timer.phase, "break");
  assert.equal(complete.timer.status, "idle");
  assert.equal(complete.timer.remainingMs, BREAK_MS);
  assert.equal(complete.completions[localDate(started.deadline)], 1);
  assert.equal(advanceState(complete, 1000 + WORK_MS + 100), complete);
  const afterBreak = advanceState({ ...complete, timer: startTimer(complete.timer, 1000 + WORK_MS) }, 1000 + WORK_MS + BREAK_MS);
  assert.equal(afterBreak.timer.phase, "work");
  assert.deepEqual(afterBreak.completions, complete.completions);
});

test("late completion counts against the scheduled local date", () => {
  const deadline = new Date(2026, 0, 1, 23, 59, 59).getTime();
  const state = { ...createState(), timer: startTimer(createTimer(), deadline - WORK_MS) };
  const result = advanceState(state, deadline + 10000);
  assert.equal(result.completions[localDate(deadline)], 1);
  assert.equal(result.completions[localDate(deadline + 10000)], undefined);
});

test("reset cancels the timer and formatting rounds up partial seconds", () => {
  const paused = pauseTimer(startTimer(createTimer(), 0), 61001);
  assert.equal(formatTime(remainingTime(paused, 999999)), "23:59");
  assert.deepEqual(resetTimer(paused), createTimer());
  assert.deepEqual(resetTimer(startTimer(createTimer("break"), 0)), createTimer("break"));
  assert.equal(formatTime(1), "00:01");
  assert.equal(formatTime(0), "00:00");
});
