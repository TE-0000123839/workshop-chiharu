import test from "node:test";
import assert from "node:assert/strict";
import { createState, localDate, startTimer, WORK_MS } from "../web/timer.mjs";
import { saveState } from "../web/storage.mjs";

let importNumber = 0;

async function boot(storage, now) {
  const elements = new Map();
  for (const selector of ["#timer-time", "#timer-toggle", "#timer-reset", "#timer-phase", "#timer-progress", "#completed-count", "#focus-time", "#storage-error"]) {
    elements.set(selector, {
      textContent: "",
      disabled: true,
      hidden: true,
      addEventListener(event, callback) { this[event] = callback; },
      setAttribute(name, value) { this[name] = value; },
      style: { setProperty(name, value) { this[name] = value; } },
    });
  }
  globalThis.document = {
    querySelector(selector) { return elements.get(selector); },
    addEventListener() {},
  };
  globalThis.localStorage = storage;
  globalThis.setInterval = () => {};
  Date.now = () => now;
  await import(`../web/app.mjs?test=${importNumber++}`);
  return elements;
}

function restoreGlobals(t) {
  const originals = { document: globalThis.document, storage: globalThis.localStorage, interval: globalThis.setInterval, now: Date.now, error: console.error };
  console.error = () => {};
  t.after(() => {
    globalThis.document = originals.document;
    globalThis.localStorage = originals.storage;
    globalThis.setInterval = originals.interval;
    Date.now = originals.now;
    console.error = originals.error;
  });
}

test("reloading expired work saves its completion without double counting", async (t) => {
  restoreGlobals(t);
  let saved = null;
  const storage = { getItem() { return saved; }, setItem(key, value) { saved = value; } };
  const start = new Date(2026, 0, 1, 12).getTime();
  saveState(storage, { ...createState(), timer: startTimer(createState().timer, start) });
  const first = await boot(storage, start + WORK_MS + 1000);
  assert.equal(first.get("#timer-phase").textContent, "作業完了（次は休憩）");
  assert.equal(first.get("#timer-progress").style["--progress"], "100%");
  assert.equal(first.get("#completed-count").textContent, "1");
  const second = await boot(storage, start + WORK_MS + 2000);
  assert.equal(second.get("#completed-count").textContent, "1");
  assert.equal(second.get("#timer-time").textContent, "05:00");
});

test("today's completed work is displayed as hours and minutes", async (t) => {
  restoreGlobals(t);
  let saved = null;
  const storage = { getItem() { return saved; }, setItem(key, value) { saved = value; } };
  const now = new Date(2026, 0, 1, 12).getTime();
  saveState(storage, { ...createState(), completions: { [localDate(now)]: 4 } });
  const elements = await boot(storage, now);
  assert.equal(elements.get("#completed-count").textContent, "4");
  assert.equal(elements.get("#focus-time").textContent, "1時間40分");
});

test("storage write failure is visible and a later successful save clears it", async (t) => {
  restoreGlobals(t);
  let fail = true;
  const storage = {
    getItem() { return null; },
    setItem() { if (fail) throw new Error("quota exceeded"); },
  };
  const elements = await boot(storage, 1000);
  elements.get("#timer-toggle").click();
  assert.equal(elements.get("#storage-error").hidden, false);
  assert.match(elements.get("#storage-error").textContent, /保存できません/);
  fail = false;
  elements.get("#timer-reset").click();
  assert.equal(elements.get("#storage-error").hidden, true);
});

test("invalid data is reported and never overwritten", async (t) => {
  restoreGlobals(t);
  let writes = 0;
  const storage = { getItem() { return "invalid"; }, setItem() { writes++; } };
  const elements = await boot(storage, 1000);
  assert.equal(elements.get("#storage-error").hidden, false);
  assert.match(elements.get("#storage-error").textContent, /読み込めません/);
  elements.get("#timer-toggle").click();
  assert.equal(writes, 0);
});
