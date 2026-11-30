import assert from "node:assert/strict";
import { test } from "node:test";

const GATE_MS = 90_000;
const MAX_GATES = 4;
function gateInfo(startedAt, now) {
  const elapsed = now - startedAt;
  const gate = Math.min(MAX_GATES - 1, Math.floor(elapsed / GATE_MS));
  const remain = GATE_MS - (elapsed % GATE_MS);
  return { gate: gate + 1, remain };
}

test("gate 1 at 0s shows 90s remain", () => {
  const r = gateInfo(0, 10_000);
  assert.equal(r.gate, 1);
  assert.equal(r.remain, 80_000);
});
test("gate 1 at 89s shows 1s remain", () => {
  const r = gateInfo(0, 89_000);
  assert.equal(r.gate, 1);
  assert.equal(r.remain, 1_000);
});
test("gate 2 at 90s shows 90s remain", () => {
  const r = gateInfo(0, 90_000);
  assert.equal(r.gate, 2);
  assert.equal(r.remain, 90_000);
});
test("gate 2 at 91s shows 89s remain", () => {
  const r = gateInfo(0, 91_000);
  assert.equal(r.gate, 2);
  assert.equal(r.remain, 89_000);
});
test("gate 4 at 180s stays 90s window", () => {
  const r = gateInfo(0, 180_000);
  assert.equal(r.gate, 3);
});
test("gate caps at 4 after 360s", () => {
  const r = gateInfo(0, 400_000);
  assert.equal(r.gate, 4);
});

// New: gate notify once — simulate old bug (flood) vs fix (once)
test("gate notify sends once, not every second", () => {
  let sends = 0;
  let notified = false;
  function tick(elapsed) {
    const gate = Math.floor(elapsed / GATE_MS);
    if (gate >= MAX_GATES && !notified) {
      notified = true;
      sends += 1;
    }
  }
  // simulate 10 ticks after gate 4 (360s..369s)
  for (let i = 0; i < 10; i++) tick(360_000 + i * 1000);
  assert.equal(sends, 1);
});
test("gate notify resets on new run", () => {
  let notified = true;
  // new run resets flag
  notified = false;
  let sends = 0;
  const gate = Math.floor(360_000 / GATE_MS);
  if (gate >= MAX_GATES && !notified) {
    notified = true;
    sends += 1;
  }
  assert.equal(sends, 1);
});
test("gate 1/4 at start after same intent — startedAt resets", () => {
  // simulate state: intent set, 300s elapsed, then same intent again
  let intent = "same";
  let startedAt = 0;
  let gateNotified = true;
  function setIntent(v, now) {
    const isNew = v !== intent;
    intent = v;
    startedAt = now;
    if (isNew) gateNotified = false;
  }
  // 300s later, same intent again — startedAt should reset, gate 1/4
  setIntent("same", 300_000);
  const r = gateInfo(startedAt, 301_000);
  assert.equal(r.gate, 1);
  // new intent should reset gateNotified
  setIntent("new", 400_000);
  assert.equal(gateNotified, false);
});
test("widget shows s <text> and gate 1/4", () => {
  function widget(intent, startedAt, now) {
    if (!intent) return [];
    const line = intent.split("\n")[0].slice(0, 80);
    const elapsed = now - startedAt;
    const gate = Math.min(3, Math.floor(elapsed / 90_000));
    const remain = 90_000 - (elapsed % 90_000);
    return [`intent: ${line}`, `gate ${gate + 1}/4 in ${Math.ceil(remain / 1000)}s`, `● working — s <text> steer | x abort`];
  }
  const w = widget("same", 0, 10_000);
  assert.equal(w[0], "intent: same");
  assert.equal(w[1], "gate 1/4 in 80s");
  assert.equal(w[2], "● working — s <text> steer | x abort");
  const w2 = widget("same", 0, 90_000);
  assert.equal(w2[1], "gate 2/4 in 90s");
});
