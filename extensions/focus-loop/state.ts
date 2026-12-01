export const DEFAULT_CHECKPOINT_MS = 90_000;

export let intent = "";
export let startedAt = 0;
export let checkpointRequested = false;
export let checkpointMs = DEFAULT_CHECKPOINT_MS;
export let timer: ReturnType<typeof setInterval> | undefined;

export function setIntent(prompt: string, budgetMs = DEFAULT_CHECKPOINT_MS) {
  const isNew = prompt !== intent;
  intent = prompt;
  startedAt = Date.now();
  checkpointMs = budgetMs;
  if (isNew) checkpointRequested = false;
}

export function setCheckpointRequested(value: boolean) {
  checkpointRequested = value;
}

export function getRemainingMs(now = Date.now()): number {
  return Math.max(0, checkpointMs - (now - startedAt));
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
  checkpointMs = DEFAULT_CHECKPOINT_MS;
  startedAt = 0;
}
