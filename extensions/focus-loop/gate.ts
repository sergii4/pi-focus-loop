import type {
  ExtensionAPI,
  ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { clearWidget, render } from "./hold.js";
import {
  checkpointRequested,
  clearState,
  DEFAULT_CHECKPOINT_MS,
  getRemainingMs,
  intent,
  setCheckpointRequested,
  setIntent,
  setTimer,
  stopTimer,
} from "./state.js";

function getCheckpointMs(pi: ExtensionAPI): number {
  const seconds = Number(pi.getFlag("focus-checkpoint-seconds"));
  return Number.isFinite(seconds) && seconds > 0
    ? seconds * 1000
    : DEFAULT_CHECKPOINT_MS;
}

const CHECKPOINT_MESSAGE = `Time budget reached. After the current tool call, stop and report:
- diff stat
- tests and lint run, with their results
- remaining work and risks`;

export function registerGate(pi: ExtensionAPI) {
  pi.registerFlag("focus-checkpoint-seconds", {
    type: "string",
    default: "90",
    description: "Seconds before the focus checkpoint (default: 90)",
  });

  const clear = (ctx: ExtensionContext) => {
    clearState();
    clearWidget(ctx);
  };

  pi.on("before_agent_start", (event, ctx) => {
    const prompt =
      event.messageType === "user" ? event.prompt : event.message.content;
    if (!prompt) return;

    setIntent(prompt, getCheckpointMs(pi));
    render(ctx);
    setTimer(
      setInterval(() => {
        try {
          if (!intent) return;
          if (!checkpointRequested && getRemainingMs() === 0) {
            setCheckpointRequested(true);
            stopTimer();
            pi.sendMessage(
              {
                customType: "focus-loop-checkpoint",
                content: CHECKPOINT_MESSAGE,
                display: false,
              },
              { deliverAs: "steer" },
            );
          }
          render(ctx);
        } catch (error) {
          console.error("[focus-loop] Checkpoint failed.", error);
        }
      }, 1000),
    );
  });

  pi.on("agent_settled", (_event, ctx) => clear(ctx));
  pi.on("session_shutdown", (_event, ctx) => clear(ctx));
  pi.on("session_before_switch", (_event, ctx) => clear(ctx));
  pi.on("session_before_fork", (_event, ctx) => clear(ctx));
}
