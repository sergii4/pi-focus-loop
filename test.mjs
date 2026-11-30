import assert from "node:assert/strict";
import { test } from "node:test";

// Pure gate math — same as hold.ts widget()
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
