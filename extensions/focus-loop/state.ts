export let intent = "";
export let startedAt = 0;
export let gate = 0;
export let timer: ReturnType<typeof setInterval> | undefined;

export function setIntent(v: string) {
  intent = v;
  startedAt = Date.now();
  gate = 0;
}
export function bumpGate() {
  gate += 1;
}
export function setTimer(t: ReturnType<typeof setInterval> | undefined) {
  if (timer) clearInterval(timer);
  timer = t;
}
export function clearState() {
  if (timer) clearInterval(timer);
  timer = undefined;
  intent = "";
  gate = 0;
  startedAt = 0;
}
