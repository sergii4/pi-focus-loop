import type {
  ExtensionAPI,
  ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { clearWidget, render } from "./hold.js";
import {
  clearState,
  gateNotified,
  getGate,
  intent,
  setGateNotified,
  setIntent,
  setTimer,
  stopTimer,
} from "./state.js";

const MAX_GATES = 4;
const FOCUS_RULE =
  "Every ~90s produce verifiable output: diff stat or test/lint result. Do not stay silent longer than 90s.";

export function registerGate(pi: ExtensionAPI) {
  const clear = (ctx: ExtensionContext) => {
    clearState();
    clearWidget(ctx);
  };

  pi.on("before_agent_start", (event, ctx) => {
    const prompt =
      event.messageType === "user" ? event.prompt : event.message.content;
    if (prompt) {
      setIntent(prompt);
      render(ctx);
      setTimer(
        setInterval(() => {
          try {
            if (!intent) return;
            const gate = getGate();
            if (gate >= MAX_GATES - 1 && !gateNotified) {
              setGateNotified(true);
              stopTimer();
              pi.sendMessage(
                {
                  customType: "focus-loop-gate",
                  content: `Gate ${MAX_GATES} reached. Pause and summarize diff + tests for verify.`,
                  display: false,
                },
                { deliverAs: "steer" },
              );
            }
            render(ctx);
          } catch (error) {
            console.error("[focus-loop] Gate tick failed.", error);
          }
        }, 1000),
      );
    }
    event.systemPromptOptions.promptGuidelines.push(FOCUS_RULE);
  });

  pi.on("agent_settled", (_event, ctx) => clear(ctx));
  pi.on("session_shutdown", (_event, ctx) => clear(ctx));
  pi.on("session_before_switch", (_event, ctx) => clear(ctx));
  pi.on("session_before_fork", (_event, ctx) => clear(ctx));
}
