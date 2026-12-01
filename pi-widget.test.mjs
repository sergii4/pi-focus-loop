import assert from "node:assert/strict";
import { test } from "node:test";
import { clearWidget, widget } from "./extensions/focus-loop/hold.ts";
import {
  clearState,
  setIntent,
  setLastGate,
} from "./extensions/focus-loop/state.js";

test("widget shows the default 90-second gate cadence", () => {
  clearState();
  setIntent("finish the fix");
  const start = Date.now();

  assert.deepEqual(widget(start), [
    "intent: finish the fix",
    "gate 1/4 in 01:30",
  ]);
  assert.equal(widget(start + 89_000)[1], "gate 1/4 in 00:01");
  assert.equal(widget(start + 90_000)[1], "gate 1/4 in 01:30");
  clearState();
});

test("widget uses the configured gate interval", () => {
  clearState();
  setIntent("finish the fix", 180_000);

  assert.equal(widget()[1], "gate 1/4 in 03:00");
  clearState();
});

test("widget shows the verification boundary after gate 4", () => {
  clearState();
  setIntent("finish the fix");
  const start = Date.now();
  setLastGate(4);

  assert.equal(widget(start + 360_000)[1], "gate 4/4: verification requested");
  assert.equal(widget(start + 720_000)[1], "gate 4/4: verification requested");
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
