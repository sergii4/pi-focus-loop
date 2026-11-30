import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { gateNotified, getGate, intent, startedAt } from "./state.js";

const KEY = "focus-loop";
const GATE_MS = 90_000;
const MAX_GATES = 4;

export function widget(now = Date.now()): string[] {
  if (!intent) return [];
  const line = intent.split("\n")[0].slice(0, 80) || "(no intent)";
  const elapsed = now - startedAt;
  const gate = getGate(now);
  const remain = GATE_MS - (elapsed % GATE_MS);
  const gateLine = gateNotified
    ? `gate ${MAX_GATES}/${MAX_GATES}: pause requested`
    : `gate ${gate + 1}/${MAX_GATES} in ${Math.ceil(remain / 1000)}s`;
  return [`intent: ${line}`, gateLine, `s <text> steer | x abort`];
}

export function render(ctx: ExtensionContext) {
  ctx.ui.setWidget(KEY, widget());
}

export function clearWidget(ctx: ExtensionContext) {
  ctx.ui.setWidget(KEY, undefined);
}
