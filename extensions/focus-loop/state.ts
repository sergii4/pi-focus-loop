export const DEFAULT_GATE_MS = 90_000;
export const MAX_GATES = 4;

// Single focus object — same external API kept for tests
const focus = {
  intent: "",
  t0: 0,
  gateMs: DEFAULT_GATE_MS,
  last: 0,
  timer: undefined as ReturnType<typeof setInterval> | undefined,
  tools: 0, // tools executed since the last gate
};

export let intent = "";
export let startedAt = 0;
export let lastGate = 0;
export let gateMs = DEFAULT_GATE_MS;
export let timer: ReturnType<typeof setInterval> | undefined;
export let toolsSinceGate = 0;

function sync() {
  intent = focus.intent;
  startedAt = focus.t0;
  lastGate = focus.last;
  gateMs = focus.gateMs;
  timer = focus.timer;
  toolsSinceGate = focus.tools;
}

export function setIntent(prompt: string, intervalMs = DEFAULT_GATE_MS) {
  const sameIntent = prompt === focus.intent;
  if (!sameIntent || focus.last >= MAX_GATES) {
    focus.t0 = Date.now();
    focus.last = 0;
    focus.tools = 0;
  }
  focus.intent = prompt;
  focus.gateMs = intervalMs;
  sync();
}

export function setLastGate(value: number) {
  focus.last = value;
  sync();
}

export function noteTool() {
  focus.tools += 1;
  sync();
}

export function takeToolsSinceGate(): number {
  const n = focus.tools;
  focus.tools = 0;
  sync();
  return n;
}

export function getGate(now = Date.now()): number {
  const elapsed = Math.max(0, now - focus.t0);
  return Math.min(MAX_GATES, Math.floor(elapsed / focus.gateMs));
}

export function getRemainingMs(now = Date.now()): number {
  if (getGate(now) >= MAX_GATES) return 0;
  const elapsed = Math.max(0, now - focus.t0);
  return focus.gateMs - (elapsed % focus.gateMs);
}

export function stopTimer() {
  if (focus.timer) clearInterval(focus.timer);
  focus.timer = undefined;
  sync();
}

export function setTimer(value: ReturnType<typeof setInterval> | undefined) {
  stopTimer();
  focus.timer = value;
  sync();
}

export function clearState() {
  stopTimer();
  focus.intent = "";
  focus.last = 0;
  focus.gateMs = DEFAULT_GATE_MS;
  focus.t0 = 0;
  focus.tools = 0;
  sync();
}
