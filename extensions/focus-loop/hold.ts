import { gate, intent, startedAt } from "./state.js";
const KEY = "focus-loop";
const GATE_MS = 90_000;
const MAX_GATES = 4;

export function widget(): string[] {
  if (!intent) return [];
  const line = intent.split("\n")[0].slice(0, 80) || "(no intent)";
  const remain = Math.max(0, GATE_MS * (gate + 1) - (Date.now() - startedAt));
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
