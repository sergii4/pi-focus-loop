export const DEFAULT_GATE_MS = 90_000;
export const MAX_GATES = 4;

export let intent = "";
export let startedAt = 0;
export let lastGate = 0;
export let gateMs = DEFAULT_GATE_MS;
export let timer: ReturnType<typeof setInterval> | undefined;

export function setIntent(prompt: string, intervalMs = DEFAULT_GATE_MS) {
  const isNew = prompt !== intent;
  intent = prompt;
  startedAt = Date.now();
  gateMs = intervalMs;
  if (isNew) lastGate = 0;
}

export function setLastGate(value: number) {
  lastGate = value;
}

export function getGate(now = Date.now()): number {
  const elapsed = Math.max(0, now - startedAt);
  return Math.min(MAX_GATES, Math.floor(elapsed / gateMs));
}

export function getRemainingMs(now = Date.now()): number {
  if (getGate(now) >= MAX_GATES) return 0;
  const elapsed = Math.max(0, now - startedAt);
  return gateMs - (elapsed % gateMs);
}

export function stopTimer() {
  if (timer) clearInterval(timer);
  timer = undefined;
}

export function setTimer(value: ReturnType<typeof setInterval> | undefined) {
  stopTimer();
  timer = value;
}

export function clearState() {
  stopTimer();
  intent = "";
  lastGate = 0;
  gateMs = DEFAULT_GATE_MS;
  startedAt = 0;
}
