import assert from "node:assert/strict";
import { test } from "node:test";
import { clearWidget, widget } from "./extensions/focus-loop/hold.ts";
import {
  clearState,
  setCheckpointRequested,
  setIntent,
} from "./extensions/focus-loop/state.js";

test("widget shows the default 90-second checkpoint", () => {
  clearState();
  setIntent("finish the fix");
  const start = Date.now();

  assert.deepEqual(widget(start), [
    "intent: finish the fix",
    "checkpoint in 01:30",
  ]);
  assert.equal(widget(start + 30_000)[1], "checkpoint in 01:00");
  assert.equal(widget(start + 89_000)[1], "checkpoint in 00:01");
  clearState();
});

test("widget uses the configured checkpoint budget", () => {
  clearState();
  setIntent("finish the fix", 180_000);

  assert.equal(widget()[1], "checkpoint in 03:00");
  clearState();
});

test("widget shows a terminal state after the checkpoint request", () => {
  clearState();
  setIntent("finish the fix");
  const start = Date.now();
  setCheckpointRequested(true);

  assert.equal(widget(start + 90_000)[1], "checkpoint requested");
  assert.equal(widget(start + 180_000)[1], "checkpoint requested");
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
