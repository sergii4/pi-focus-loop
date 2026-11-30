import assert from "node:assert/strict";
import { test } from "node:test";
import { clearWidget, widget } from "./extensions/focus-loop/hold.ts";
import {
  clearState,
  setGateNotified,
  setIntent,
} from "./extensions/focus-loop/state.js";

test("widget uses real state at gate boundaries", () => {
  clearState();
  setIntent("finish the fix");
  const start = Date.now();

  assert.deepEqual(widget(start), [
    "intent: finish the fix",
    "gate 1/4 in 90s",
    "s <text> steer | x abort",
  ]);
  assert.equal(widget(start + 89_000)[1], "gate 1/4 in 1s");
  assert.equal(widget(start + 90_000)[1], "gate 2/4 in 90s");
  assert.equal(widget(start + 270_000)[1], "gate 4/4 in 90s");
  clearState();
});

test("widget shows a terminal state after the pause request", () => {
  clearState();
  setIntent("finish the fix");
  const start = Date.now();
  setGateNotified(true);

  assert.equal(widget(start + 270_000)[1], "gate 4/4: pause requested");
  assert.equal(widget(start + 450_000)[1], "gate 4/4: pause requested");
  clearState();
});

test("clearWidget removes the Pi widget", () => {
  const calls = [];
  const ctx = { ui: { setWidget: (key, value) => calls.push({ key, value }) } };

  clearWidget(ctx);
  assert.deepEqual(calls, [{ key: "focus-loop", value: undefined }]);
});

test("widget keeps only the first 80 intent characters", () => {
  clearState();
  setIntent(`${"a".repeat(90)}\nsecond line`);

  assert.equal(widget()[0], `intent: ${"a".repeat(80)}`);
  clearState();
});
