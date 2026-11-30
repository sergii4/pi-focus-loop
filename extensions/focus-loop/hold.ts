import { intent, startedAt } from "./state.js";
const KEY = "focus-loop";
const GATE_MS = 90_000;
const MAX_GATES = 4;

export function widget(now = Date.now()): string[] {
  if (!intent) return [];
  const line = intent.split("\n")[0].slice(0, 80) || "(no intent)";
  const elapsed = now - startedAt;
  const gate = Math.min(MAX_GATES - 1, Math.floor(elapsed / GATE_MS));
  const remain = GATE_MS - (elapsed % GATE_MS);
  return [`intent: ${line}`, `gate ${gate + 1}/${MAX_GATES} in ${Math.ceil(remain / 1000)}s`, `● working — s <text> steer | x abort`];
}
export function render(ctx: { ui: { setWidget: (k: string, v: string[]) => void } }) {
  try {
    ctx.ui.setWidget(KEY, widget());
  } catch {}
}
export function clearWidget(ctx: { ui: { setWidget: (k: string, v: string[]) => void } }) {
  try {
    ctx.ui.setWidget(KEY, []);
  } catch {}
}
