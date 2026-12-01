import type {
  ExtensionAPI,
  ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { clearWidget, render } from "./hold.js";
import {
  clearState,
  DEFAULT_GATE_MS,
  getGate,
  intent,
  lastGate,
  MAX_GATES,
  setIntent,
  setLastGate,
  setTimer,
  stopTimer,
} from "./state.js";

function getGateMs(pi: ExtensionAPI): number {
  const seconds = Number(pi.getFlag("focus-checkpoint-seconds"));
  return Number.isFinite(seconds) && seconds > 0
    ? seconds * 1000
    : DEFAULT_GATE_MS;
}

function getGateMessage(gate: number): string {
  if (gate < MAX_GATES) {
    return `Focus checkpoint ${gate}/${MAX_GATES}. Compare the current work with the original intent.
If the work has drifted, correct course now. Report:
- changed files or diff stat
- checks run and their results
- the next smallest step
Continue only with work that serves the original intent.`;
  }
  return `Verification boundary: gate ${MAX_GATES}/${MAX_GATES}. Stop implementation after the current tool call.
Do not start new work until the user reviews the result. Report:
- diff stat
- exact test and lint commands, with their exit results
- remaining work and risks
If a check has not run, say so; do not claim verification.`;
}

export function registerGate(pi: ExtensionAPI) {
  pi.registerFlag("focus-checkpoint-seconds", {
    type: "string",
    default: "90",
    description: "Seconds between focus gates (default: 90)",
  });

  const clear = (ctx: ExtensionContext) => {
    clearState();
    clearWidget(ctx);
  };

  pi.on("before_agent_start", (event, ctx) => {
    const prompt =
      event.messageType === "user" ? event.prompt : event.message.content;
    if (!prompt) return;

    setIntent(prompt, getGateMs(pi));
    render(ctx);
    setTimer(
      setInterval(() => {
        try {
          if (!intent) return;
          const gate = getGate();
          if (gate > lastGate) {
            setLastGate(gate);
            if (gate === MAX_GATES) {
              stopTimer();
              ctx.ui.notify("Focus gate 4/4: verification required", "warning");
            }
            pi.sendMessage(
              {
                customType: "focus-loop-gate",
                content: getGateMessage(gate),
                display: false,
              },
              { deliverAs: "steer" },
            );
          }
          render(ctx);
        } catch (error) {
          console.error("[focus-loop] Gate failed.", error);
        }
      }, 1000),
    );
  });

  pi.on("agent_settled", (_event, ctx) => clear(ctx));
  pi.on("session_shutdown", (_event, ctx) => clear(ctx));
  pi.on("session_before_switch", (_event, ctx) => clear(ctx));
  pi.on("session_before_fork", (_event, ctx) => clear(ctx));
}
