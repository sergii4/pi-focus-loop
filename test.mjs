import assert from "node:assert/strict";
import { test } from "node:test";
import { registerGate } from "./extensions/focus-loop/gate.ts";
import focusLoopModule from "./extensions/focus-loop/index.ts";
import { clearState } from "./extensions/focus-loop/state.js";

const focusLoop = focusLoopModule.default;

function gateHarness(flag = "90") {
  const handlers = new Map();
  const sent = [];
  const widgets = [];
  const pi = {
    getFlag: () => flag,
    on: (name, handler) => handlers.set(name, handler),
    registerFlag: () => {},
    sendMessage: (message, options) => sent.push({ message, options }),
  };
  const ctx = {
    ui: { setWidget: (key, value) => widgets.push({ key, value }) },
  };
  registerGate(pi);
  return { ctx, handlers, sent, widgets };
}

function startEvent(prompt = "finish the fix") {
  return {
    messageType: "user",
    prompt,
    systemPrompt: "base",
    systemPromptOptions: { promptGuidelines: ["existing rule"] },
  };
}

test("checkpoint sends one steering request at 90 seconds and stops the timer", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent, widgets } = gateHarness();

  await handlers.get("before_agent_start")(startEvent(), ctx);
  t.mock.timers.tick(89_000);
  assert.equal(sent.length, 0);
  t.mock.timers.tick(1_000);

  assert.equal(sent.length, 1);
  assert.match(sent[0].message.content, /Time budget reached/);
  assert.match(sent[0].message.content, /diff stat/);
  assert.match(sent[0].message.content, /tests and lint/);
  assert.match(sent[0].message.content, /remaining work and risks/);
  assert.deepEqual(sent[0].options, { deliverAs: "steer" });
  const rendersAtCheckpoint = widgets.length;
  t.mock.timers.tick(300_000);
  assert.equal(sent.length, 1);
  assert.equal(widgets.length, rendersAtCheckpoint);
});

test("checkpoint uses the configured time budget", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness("180");

  await handlers.get("before_agent_start")(startEvent(), ctx);
  t.mock.timers.tick(179_000);
  assert.equal(sent.length, 0);
  t.mock.timers.tick(1_000);
  assert.equal(sent.length, 1);
});

test("invalid checkpoint configuration uses the 90-second default", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness("invalid");

  await handlers.get("before_agent_start")(startEvent(), ctx);
  t.mock.timers.tick(89_000);
  assert.equal(sent.length, 0);
  t.mock.timers.tick(1_000);
  assert.equal(sent.length, 1);
});

test("a new run resets the checkpoint", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness();
  const event = startEvent("same prompt");

  await handlers.get("before_agent_start")(event, ctx);
  t.mock.timers.tick(90_000);
  assert.equal(sent.length, 1);
  await handlers.get("agent_settled")({}, ctx);
  await handlers.get("before_agent_start")(event, ctx);
  t.mock.timers.tick(89_000);
  assert.equal(sent.length, 1);
  t.mock.timers.tick(1_000);
  assert.equal(sent.length, 2);
});

test("checkpoint leaves system prompt inputs unchanged", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers } = gateHarness();
  const event = startEvent();

  const result = await handlers.get("before_agent_start")(event, ctx);
  assert.equal(result, undefined);
  assert.deepEqual(event.systemPromptOptions.promptGuidelines, [
    "existing rule",
  ]);
});

test("extension registers no duplicate steering or abort controls", () => {
  const handlers = new Map();
  const commands = [];
  const flags = new Map();
  const pi = {
    getFlag: () => "90",
    on: (name, handler) => handlers.set(name, handler),
    registerCommand: (name) => commands.push(name),
    registerFlag: (name, options) => flags.set(name, options),
    sendMessage: () => {},
  };

  focusLoop(pi);
  assert.deepEqual(commands, []);
  assert.equal(handlers.has("input"), false);
  assert.deepEqual(flags.get("focus-checkpoint-seconds"), {
    type: "string",
    default: "90",
    description: "Seconds before the focus checkpoint (default: 90)",
  });
});
