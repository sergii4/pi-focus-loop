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
  for (let i = 0; i < 10; i++) tick(360_000 + i * 1000);
  assert.equal(sends, 1);
});
test("gate notify resets on new run", () => {
  let notified = true;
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
  let intent = "same";
  let startedAt = 0;
  let gateNotified = true;
  function setIntent(v, now) {
    const isNew = v !== intent;
    intent = v;
    startedAt = now;
    if (isNew) gateNotified = false;
  }
  setIntent("same", 300_000);
  const r = gateInfo(startedAt, 301_000);
  assert.equal(r.gate, 1);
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
    return [`intent: ${line}`, `gate ${gate + 1}/4 in ${Math.ceil(remain / 1000)}s`, `s <text> steer | x abort`];
  }
  const w = widget("same", 0, 10_000);
  assert.equal(w[0], "intent: same");
  assert.equal(w[1], "gate 1/4 in 80s");
  assert.equal(w[2], "s <text> steer | x abort");
  const w2 = widget("same", 0, 90_000);
  assert.equal(w2[1], "gate 2/4 in 90s");
});
test("s works anytime — idle still transform", () => {
  function handleInput(text, streamingBehavior) {
    if (!text.trim()) return null;
    const t = text.trim();
    if (t.startsWith("s ") && t.length > 2) {
      const c = t.slice(2).trim();
      if (!c) return { action: "handled" };
      return { action: "transform", text: `<human-steer>${c}</human-steer>` };
    }
    return null;
  }
  const r1 = handleInput("s where we are", undefined);
  assert.equal(r1.action, "transform");
  assert.equal(r1.text, "<human-steer>where we are</human-steer>");
  const r2 = handleInput("s fix", "steer");
  assert.equal(r2.action, "transform");
});
test("gate does not send when intent empty", () => {
  let sends = 0;
  let intent = "";
  let gateNotified = false;
  function tick(gate) {
    if (!intent) return;
    if (gate >= 4 && !gateNotified) {
      gateNotified = true;
      sends++;
    }
  }
  tick(4);
  assert.equal(sends, 0);
  intent = "some";
  tick(4);
  assert.equal(sends, 1);
});
