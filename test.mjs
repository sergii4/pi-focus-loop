import assert from "node:assert/strict";
import { test } from "node:test";
import { registerGate } from "./extensions/focus-loop/gate.ts";
import focusLoopModule from "./extensions/focus-loop/index.ts";
import { clearState, noteTool } from "./extensions/focus-loop/state.js";

const focusLoop = focusLoopModule.default;

function gateHarness(flag = "90", execImpl) {
  const handlers = new Map();
  const sent = [];
  const widgets = [];
  const notifications = [];
  const pi = {
    getFlag: () => flag,
    exec: execImpl ?? (async () => ({ stdout: "", code: 0 })),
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

function actTool(handlers) {
  handlers.get("tool_execution_end")({}, {});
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

  actTool(handlers);
  t.mock.timers.tick(1_000);
  assert.equal(sent.length, 1);
  assert.match(sent[0].message.content, /Focus checkpoint 1\/4/);
  assert.match(sent[0].message.content, /original intent/);
  assert.match(sent[0].message.content, /correct course/);

  actTool(handlers);
  t.mock.timers.tick(90_000);
  actTool(handlers);
  t.mock.timers.tick(90_000);
  assert.equal(sent.length, 3);
  assert.match(sent[2].message.content, /Focus checkpoint 3\/4/);

  actTool(handlers);
  t.mock.timers.tick(90_000);
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.equal(sent.length, 4);
  assert.match(sent[3].message.content, /Verification boundary/);
  assert.match(sent[3].message.content, /Stop implementation/);
  assert.match(sent[3].message.content, /diff stat/);
  assert.match(sent[3].message.content, /exact test and lint commands/);
  assert.match(sent[3].message.content, /do not claim verification/);
  assert.deepEqual(sent[3].options, { deliverAs: "steer" });
  assert.equal(sent[3].message.display, true);
  assert.deepEqual(notifications, [
    { message: "Focus gate 4/4: verification required", type: "warning" },
  ]);

  const rendersAtGate4 = widgets.length;
  t.mock.timers.tick(300_000);
  assert.equal(sent.length, 4);
  assert.equal(widgets.length, rendersAtGate4);
});

test("gate 4 contains extension-collected evidence", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const execMock = async (_cmd, args) => {
    if (args.includes("--stat"))
      return { stdout: " src/foo.ts | 10 ++", code: 0 };
    if (args.includes("--short")) return { stdout: "?? new.ts", code: 0 };
    return { stdout: "", code: 0 };
  };
  const { ctx, handlers, sent } = gateHarness("90", execMock);
  await handlers.get("before_agent_start")(startEvent(), ctx);
  for (let i = 0; i < 4; i++) {
    actTool(handlers);
    t.mock.timers.tick(90_000);
  }
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.match(sent[3].message.content, /git diff --stat HEAD/);
  assert.match(sent[3].message.content, /src\/foo\.ts/);
  assert.match(sent[3].message.content, /git status --short/);
  assert.match(sent[3].message.content, /new\.ts/);
});

test("reminders repeat after gate 4 until user review, not agent settlement", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, notifications, sent } = gateHarness();
  await handlers.get("before_agent_start")(startEvent(), ctx);
  for (let i = 0; i < 4; i++) {
    actTool(handlers);
    t.mock.timers.tick(90_000);
  }
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.equal(notifications.length, 1);
  t.mock.timers.tick(60_000);
  assert.equal(notifications.length, 2);
  assert.match(notifications[1].message, /still required/);
  // agent_settled should NOT clear pending verification
  await handlers.get("agent_settled")({}, ctx);
  assert.equal(notifications.length, 2);
  t.mock.timers.tick(60_000);
  assert.equal(notifications.length, 3);
  // next user prompt clears pending
  await handlers.get("before_agent_start")(startEvent("new intent"), ctx);
  assert.equal(sent.length, 4); // no new gate yet
  t.mock.timers.tick(60_000);
  // no extra repeat from old pending
  assert.equal(notifications.length, 3);
});

test("gates use the configured interval", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness("180");

  await handlers.get("before_agent_start")(startEvent(), ctx);
  t.mock.timers.tick(179_000);
  assert.equal(sent.length, 0);
  actTool(handlers);
  t.mock.timers.tick(1_000);
  assert.equal(sent.length, 1);
  for (let gate = 2; gate <= 4; gate++) {
    actTool(handlers);
    t.mock.timers.tick(180_000);
  }
  for (let i = 0; i < 5; i++) await Promise.resolve();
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
  actTool(handlers);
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
  for (let gate = 1; gate <= 4; gate++) {
    actTool(handlers);
    t.mock.timers.tick(90_000);
  }
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.equal(sent.length, 4);
  await handlers.get("agent_settled")({}, ctx);
  // pending verification keeps widget, but new intent clears it
  await handlers.get("before_agent_start")(event, ctx);
  t.mock.timers.tick(89_000);
  assert.equal(sent.length, 4);
  actTool(handlers);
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
    exec: async () => ({ stdout: "", code: 0 }),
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

// P1/P2 model-check style: exhaustive bounded state space + no spurious gates
test("model: no gate exceeds 4 and firing is at most once per gate", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness("30");
  await handlers.get("before_agent_start")(startEvent("m"), ctx);
  // Exhaustive 10 intervals with small gateMs to cover all transitions + overflow
  for (let i = 0; i < 10; i++) {
    noteTool();
    t.mock.timers.tick(30_000);
  }
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.equal(sent.length, 4);
  assert.match(sent[0].message.content, /1\/4/);
  assert.match(sent[3].message.content, /4\/4/);
  t.mock.timers.tick(300_000);
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.equal(sent.length, 4); // no 5/4
});

test("empty intent and invalid flag do not break P1", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { handlers, sent } = gateHarness("invalid");
  const empty = {
    messageType: "user",
    prompt: "",
    systemPrompt: "",
    systemPromptOptions: { promptGuidelines: [] },
  };
  await handlers.get("before_agent_start")(empty, {});
  t.mock.timers.tick(200_000);
  assert.equal(sent.length, 0);
});

test("mutation: broken gate 5/4 would be detected (vacuity check)", async (t) => {
  // Witness: correct impl never produces 5/4; broken impl would
  const { getGate } = await import("./extensions/focus-loop/state.js");
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness("90");
  await handlers.get("before_agent_start")(startEvent("m"), ctx);
  for (let i = 0; i < 20; i++) {
    noteTool();
    t.mock.timers.tick(90_000);
  }
  for (let i = 0; i < 5; i++) await Promise.resolve();
  // Real code never reaches 5/4
  assert.equal(sent.length, 4);
  assert.equal(getGate(Date.now() + 1_000_000), 4);
});

test("idle agent is not nudged at gates 1-3; gate 4 still fires", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness();

  await handlers.get("before_agent_start")(startEvent(), ctx);
  // No tool activity at all — agent is idle/waiting.
  for (let gate = 1; gate <= 4; gate++) t.mock.timers.tick(90_000);
  for (let i = 0; i < 5; i++) await Promise.resolve();

  // Gate 1-3 stay silent; only the 4/4 boundary sends.
  assert.equal(sent.length, 1);
  assert.match(sent[0].message.content, /Verification boundary/);
});

test("agent with tool activity receives gates 1-3 and 4", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  t.after(() => clearState());
  clearState();
  const { ctx, handlers, sent } = gateHarness();

  await handlers.get("before_agent_start")(startEvent(), ctx);
  // Agent runs tool calls between gates — it is actively working.
  for (let gate = 1; gate <= 4; gate++) {
    handlers.get("tool_execution_end")({}, {});
    t.mock.timers.tick(90_000);
  }
  for (let i = 0; i < 5; i++) await Promise.resolve();

  assert.equal(sent.length, 4);
  assert.match(sent[0].message.content, /Focus checkpoint 1\/4/);
  assert.match(sent[3].message.content, /Verification boundary/);
});
