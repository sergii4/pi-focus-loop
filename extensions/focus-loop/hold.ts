import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import {
  getGate,
  getRemainingMs,
  intent,
  lastGate,
  MAX_GATES,
} from "./state.js";

const KEY = "focus-loop";

function formatRemaining(milliseconds: number): string {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function widget(now = Date.now()): string[] {
  if (!intent) return [];
  const line = intent.split("\n")[0].slice(0, 80) || "(no intent)";
  const gateLine =
    lastGate >= MAX_GATES
      ? `gate ${MAX_GATES}/${MAX_GATES}: verification requested`
      : `gate ${Math.max(1, getGate(now))}/${MAX_GATES} in ${formatRemaining(getRemainingMs(now))}`;
  return [`intent: ${line}`, gateLine];
}

export function render(ctx: ExtensionContext) {
  ctx.ui.setWidget(KEY, widget());
}

export function clearWidget(ctx: ExtensionContext) {
  ctx.ui.setWidget(KEY, undefined);
}
