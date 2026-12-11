import test from "node:test";
import assert from "node:assert/strict";

test("timer controls update the displayed time and button state", async (t) => {
  const elements = new Map();
  for (const selector of ["#timer-time", "#timer-toggle", "#timer-reset", "#timer-phase", "#timer-progress", "#completed-count", "#focus-time", "#storage-error"]) {
    elements.set(selector, {
      textContent: "",
      disabled: true,
      addEventListener(event, callback) { this[event] = callback; },
      setAttribute(name, value) { this[name] = value; },
      style: { setProperty(name, value) { this[name] = value; } },
    });
  }
  const originalDocument = globalThis.document;
  const originalInterval = globalThis.setInterval;
  const originalStorage = globalThis.localStorage;
  const originalNow = Date.now;
  let now = 1000;
  let tick;
  globalThis.document = {
    querySelector(selector) { return elements.get(selector); },
    addEventListener() {},
  };
  globalThis.setInterval = (callback) => { tick = callback; };
  let saved = null;
  globalThis.localStorage = {
    getItem() { return saved; },
    setItem(key, value) { saved = value; },
  };
  Date.now = () => now;
  t.after(() => {
    globalThis.document = originalDocument;
    globalThis.setInterval = originalInterval;
    globalThis.localStorage = originalStorage;
    Date.now = originalNow;
  });

  await import("../web/app.mjs");
  const time = elements.get("#timer-time");
  const toggle = elements.get("#timer-toggle");
  const reset = elements.get("#timer-reset");
  assert.equal(toggle.disabled, false);
  assert.equal(elements.get("#timer-progress").style["--progress"], "0%");
  toggle.click();
  assert.equal(toggle.textContent, "一時停止");
  now += 10000;
  tick();
  assert.equal(time.textContent, "24:50");
  toggle.click();
  assert.equal(toggle.textContent, "再開");
  now += 30000;
  tick();
  assert.equal(time.textContent, "24:50");
  toggle.click();
  now += 5000;
  tick();
  assert.equal(time.textContent, "24:45");
  reset.click();
  assert.equal(time.textContent, "25:00");
  assert.equal(toggle.textContent, "開始");
  toggle.click();
  now += 12.5 * 60 * 1000;
  tick();
  assert.equal(elements.get("#timer-progress").style["--progress"], "50%");
  now += 12.5 * 60 * 1000;
  tick();
  assert.equal(elements.get("#timer-phase").textContent, "作業完了（次は休憩）");
  assert.equal(time.textContent, "00:00");
  assert.equal(elements.get("#timer-progress").style["--progress"], "100%");
  assert.equal(toggle.textContent, "休憩を開始");
  assert.equal(elements.get("#completed-count").textContent, "1");
  assert.equal(elements.get("#focus-time").textContent, "25分");
  toggle.click();
  assert.equal(time.textContent, "05:00");
  assert.equal(elements.get("#timer-progress").style["--progress"], "0%");
  now += 5 * 60 * 1000;
  toggle.click();
  assert.equal(elements.get("#timer-phase").textContent, "休憩完了（次は作業）");
  assert.equal(toggle.textContent, "作業を開始");
  assert.equal(elements.get("#completed-count").textContent, "1");
  now += 24 * 60 * 60 * 1000;
  tick();
  assert.equal(elements.get("#completed-count").textContent, "0");
});
