import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import {
  getGate,
  getRemainingMs,
  intent,
  lastGate,
  MAX_GATES,
} from "./state.js";

const KEY = "focus-loop";

export function widget(now = Date.now()): string[] {
  if (!intent) return [];
  const line = intent.split("\n")[0].slice(0, 80) || "(no intent)";
  const mmss = (() => {
    const s = Math.ceil(getRemainingMs(now) / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  })();
  const gateLine =
    getGate(now) >= MAX_GATES || lastGate >= MAX_GATES
      ? `gate ${MAX_GATES}/${MAX_GATES}: verification requested`
      : `gate ${Math.max(1, getGate(now))}/${MAX_GATES} in ${mmss}`;
  return [`intent: ${line}`, gateLine];
}

export function render(ctx: ExtensionContext) {
  ctx.ui.setWidget(KEY, widget());
}

export function clearWidget(ctx: ExtensionContext) {
  ctx.ui.setWidget(KEY, undefined);
}
