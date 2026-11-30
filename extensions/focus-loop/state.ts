export const CHECKPOINT_MS = 300_000;

export let intent = "";
export let startedAt = 0;
export let checkpointRequested = false;
export let timer: ReturnType<typeof setInterval> | undefined;

export function setIntent(prompt: string) {
  const isNew = prompt !== intent;
  intent = prompt;
  startedAt = Date.now();
  if (isNew) checkpointRequested = false;
}

export function setCheckpointRequested(value: boolean) {
  checkpointRequested = value;
}

export function getRemainingMs(now = Date.now()): number {
  return Math.max(0, CHECKPOINT_MS - (now - startedAt));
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
  checkpointRequested = true;
  startedAt = 0;
}
