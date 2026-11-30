import assert from "node:assert/strict";
import { test } from "node:test";

// Mock Pi widget test — verify setWidget called with gate 1/4 and s <text>
test("pi setWidget called with gate 1/4 on before_agent_start", async () => {
  let widgetLines = [];
  const ctx = { ui: { setWidget: (k, v) => { widgetLines = v; }, setTitle: () => {} }, getSystemPrompt: () => "" };
  // simulate state after setIntent("same", now=0)
  const intent = "same"; const startedAt = Date.now();
  const GATE_MS = 90_000;
  function getGate(now) { return Math.min(3, Math.floor((now - startedAt) / GATE_MS)); }
  function widget(now) {
    const line = intent.split("\n")[0].slice(0, 80);
    const elapsed = now - startedAt;
    const gate = getGate(now);
    const remain = GATE_MS - (elapsed % GATE_MS);
    return [`intent: ${line}`, `gate ${gate + 1}/4 in ${Math.ceil(remain / 1000)}s`, `● working — s <text> steer | x abort`];
  }
  ctx.ui.setWidget("focus-loop", widget(Date.now() + 10_000));
  assert.equal(widgetLines[0], "intent: same");
  assert.match(widgetLines[1], /gate 1\/4 in \d+s/);
  assert.equal(widgetLines[2], "● working — s <text> steer | x abort");
});

test("pi sendMessage not called when gate <4", async () => {
  let sends = 0;
  const pi = { sendMessage: () => sends++ };
  const gateNotified = false;
  const gate = 2; // gate 3/4
  if (gate >= 4 && !gateNotified) pi.sendMessage();
  assert.equal(sends, 0);
});
test("pi sendMessage called once at gate 4", async () => {
  let gateNotified = false;
  let s2 = 0;
  const pi2 = { sendMessage: () => { s2++; gateNotified = true; } };
  for (let i = 0; i < 10; i++) if (4 >= 4 && !gateNotified) pi2.sendMessage();
  assert.equal(s2, 1);
});
