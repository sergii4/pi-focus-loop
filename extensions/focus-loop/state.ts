export let intent = "";
export let startedAt = 0;
export let gateNotified = false;
export let timer: ReturnType<typeof setInterval> | undefined;

export function setIntent(v: string) {
  const isNew = v !== intent;
  intent = v;
  startedAt = Date.now();
  if (isNew) gateNotified = false;
}
export function setGateNotified(v: boolean) {
  gateNotified = v;
}
export function getGate(now = Date.now()): number {
  return Math.min(3, Math.floor((now - startedAt) / 90_000));
}
export function setTimer(t: ReturnType<typeof setInterval> | undefined) {
  if (timer) clearInterval(timer);
  timer = t;
}
export function clearState() {
  if (timer) clearInterval(timer);
  timer = undefined;
  intent = "";
  gateNotified = true;
  startedAt = 0;
}
