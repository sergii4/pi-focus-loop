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
  const notifications = [];
  const pi = {
    getFlag: () => flag,
    on: (name, handler) => handlers.set(name, handler),
    registerFlag: () => {},
    sendMessage: (message, options) => sent.push({ message, options }),
  };
  const ctx = {
    ui: {
      notify: (message, type) => notifications.push({ message, type }),
      setWidget: (key, value) => widgets.push({ key, value }),
    },
  };
  registerGate(pi);
  return { ctx, handlers, notifications, sent, widgets };
}

function startEvent(prompt = "finish the fix") {
  return {
    messageType: "user",
    prompt,
    systemPrompt: "base",
    systemPromptOptions: { promptGuidelines: ["existing rule"] },
  };
}

test("gates correct course and require verification at gate 4", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, notifications, sent, widgets } = gateHarness();

  await handlers.get("before_agent_start")(startEvent(), ctx);
  t.mock.timers.tick(89_000);
  assert.equal(sent.length, 0);

  t.mock.timers.tick(1_000);
  assert.equal(sent.length, 1);
  assert.match(sent[0].message.content, /Focus checkpoint 1\/4/);
  assert.match(sent[0].message.content, /original intent/);
  assert.match(sent[0].message.content, /correct course/);

  t.mock.timers.tick(90_000);
  t.mock.timers.tick(90_000);
  assert.equal(sent.length, 3);
  assert.match(sent[2].message.content, /Focus checkpoint 3\/4/);

  t.mock.timers.tick(90_000);
  assert.equal(sent.length, 4);
  assert.match(sent[3].message.content, /Verification boundary/);
  assert.match(sent[3].message.content, /Stop implementation/);
  assert.match(sent[3].message.content, /diff stat/);
  assert.match(sent[3].message.content, /exact test and lint commands/);
  assert.match(sent[3].message.content, /do not claim verification/);
  assert.deepEqual(sent[3].options, { deliverAs: "steer" });
  assert.deepEqual(notifications, [
    { message: "Focus gate 4/4: verification required", type: "warning" },
  ]);

  const rendersAtGate4 = widgets.length;
  t.mock.timers.tick(300_000);
  assert.equal(sent.length, 4);
  assert.equal(widgets.length, rendersAtGate4);
});

test("gates use the configured interval", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness("180");

  await handlers.get("before_agent_start")(startEvent(), ctx);
  t.mock.timers.tick(179_000);
  assert.equal(sent.length, 0);
  t.mock.timers.tick(1_000);
  assert.equal(sent.length, 1);
  for (let gate = 2; gate <= 4; gate++) t.mock.timers.tick(180_000);
  assert.equal(sent.length, 4);
});

test("invalid gate configuration uses the 90-second default", async (t) => {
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

test("a new run resets all gates", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness();
  const event = startEvent("same prompt");

  await handlers.get("before_agent_start")(event, ctx);
  for (let gate = 1; gate <= 4; gate++) t.mock.timers.tick(90_000);
  assert.equal(sent.length, 4);
  await handlers.get("agent_settled")({}, ctx);
  await handlers.get("before_agent_start")(event, ctx);
  t.mock.timers.tick(89_000);
  assert.equal(sent.length, 4);
  t.mock.timers.tick(1_000);
  assert.equal(sent.length, 5);
});

test("gates leave system prompt inputs unchanged", async (t) => {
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
    description: "Seconds between focus gates (default: 90)",
  });
});
