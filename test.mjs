import assert from "node:assert/strict";
import { test } from "node:test";
import { registerGate } from "./extensions/focus-loop/gate.ts";
import { clearState } from "./extensions/focus-loop/state.js";
import { registerSteer } from "./extensions/focus-loop/steer.ts";

function gateHarness() {
  const handlers = new Map();
  const sent = [];
  const widgets = [];
  const pi = {
    on: (name, handler) => handlers.set(name, handler),
    sendMessage: (message, options) => sent.push({ message, options }),
  };
  const ctx = {
    getSystemPrompt: () => "base",
    ui: { setWidget: (key, value) => widgets.push({ key, value }) },
  };
  registerGate(pi);
  return { ctx, handlers, sent, widgets };
}

function steerHarness(isIdle = false) {
  const commands = new Map();
  const handlers = new Map();
  const sent = [];
  const notifications = [];
  let aborts = 0;
  const pi = {
    on: (name, handler) => handlers.set(name, handler),
    registerCommand: (name, options) => commands.set(name, options),
    sendMessage: (message, options) => sent.push({ message, options }),
  };
  const ctx = {
    abort: () => aborts++,
    isIdle: () => isIdle,
    ui: { notify: (message, type) => notifications.push({ message, type }) },
  };
  registerSteer(pi);
  return { aborts: () => aborts, commands, ctx, handlers, notifications, sent };
}

test("gate 4 sends one steering checkpoint at 270 seconds", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent, widgets } = gateHarness();
  const event = {
    messageType: "user",
    prompt: "finish the fix",
    systemPrompt: "base",
    systemPromptOptions: { promptGuidelines: [] },
  };

  await handlers.get("before_agent_start")(event, ctx);
  t.mock.timers.tick(269_000);
  assert.equal(sent.length, 0);
  t.mock.timers.tick(1_000);

  assert.equal(sent.length, 1);
  assert.match(sent[0].message.content, /Gate 4 reached/);
  assert.deepEqual(sent[0].options, { deliverAs: "steer" });
  const rendersAtPause = widgets.length;
  t.mock.timers.tick(180_000);
  assert.equal(sent.length, 1);
  assert.equal(widgets.length, rendersAtPause);
});

test("a new run resets the gate checkpoint", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness();
  const event = {
    messageType: "user",
    prompt: "same prompt",
    systemPrompt: "base",
    systemPromptOptions: { promptGuidelines: [] },
  };

  await handlers.get("before_agent_start")(event, ctx);
  t.mock.timers.tick(270_000);
  assert.equal(sent.length, 1);
  await handlers.get("agent_settled")({}, ctx);
  await handlers.get("before_agent_start")(event, ctx);
  t.mock.timers.tick(269_000);
  assert.equal(sent.length, 1);
  t.mock.timers.tick(1_000);
  assert.equal(sent.length, 2);
});

test("gate adds a prompt guideline without replacing the system prompt", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers } = gateHarness();
  const event = {
    messageType: "user",
    prompt: "test prompt guidance",
    systemPrompt: "base",
    systemPromptOptions: { promptGuidelines: [] },
  };

  const result = await handlers.get("before_agent_start")(event, ctx);
  assert.equal(result, undefined);
  assert.equal(event.systemPromptOptions.promptGuidelines.length, 1);
  assert.match(event.systemPromptOptions.promptGuidelines[0], /Every ~90s/);
});

test("/steer sends a steering message while the agent runs", async () => {
  const { commands, ctx, sent } = steerHarness();
  await commands.get("steer").handler("use one query", ctx);

  assert.equal(sent.length, 1);
  assert.equal(
    sent[0].message.content,
    "<human-steer>use one query</human-steer>",
  );
  assert.deepEqual(sent[0].options, { deliverAs: "steer", triggerTurn: true });
});

test("x while idle does not abort", async () => {
  const { aborts, ctx, handlers, notifications } = steerHarness(true);

  assert.deepEqual(await handlers.get("input")({ text: "x" }, ctx), {
    action: "handled",
  });
  assert.equal(aborts(), 0);
  assert.deepEqual(notifications, [
    { message: "No agent running", type: "warning" },
  ]);
});

test("s shorthand transforms input and x aborts", async () => {
  const { aborts, ctx, handlers } = steerHarness();
  const input = handlers.get("input");

  assert.deepEqual(await input({ text: "s check the tests" }, ctx), {
    action: "transform",
    text: "<human-steer>check the tests</human-steer>",
  });
  assert.deepEqual(await input({ text: "x wrong track" }, ctx), {
    action: "handled",
  });
  assert.equal(aborts(), 1);
});
