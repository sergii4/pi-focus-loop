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
export function stopTimer() {
  if (timer) clearInterval(timer);
  timer = undefined;
}
export function setTimer(t: ReturnType<typeof setInterval> | undefined) {
  stopTimer();
  timer = t;
}
export function clearState() {
  stopTimer();
  intent = "";
  gateNotified = true;
  startedAt = 0;
}
