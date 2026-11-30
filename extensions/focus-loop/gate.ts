import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { clearState, intent, setIntent, setTimer, startedAt } from "./state.js";
import { clearWidget, render } from "./hold.js";

const GATE_MS = 90_000;
const MAX_GATES = 4;

export function registerGate(pi: ExtensionAPI) {
  let gateNotified = false;
  pi.on("before_agent_start", async (event, ctx) => {
    try {
      const p = (event as { prompt?: string }).prompt;
      if (p) {
        gateNotified = false;
        setIntent(p);
        render(ctx);
        setTimer(
          setInterval(() => {
            try {
              if (!intent) return;
              const elapsed = Date.now() - startedAt;
              const gate = Math.floor(elapsed / GATE_MS);
              if (gate >= MAX_GATES && !gateNotified) {
                gateNotified = true;
                pi.sendMessage(
                  { customType: "focus-loop-gate", content: `Gate ${MAX_GATES} reached. Pause and summarize diff + tests for verify.`, display: false },
                  { deliverAs: "steer", triggerTurn: false },
                );
              }
              render(ctx);
            } catch {}
          }, 1000),
        );
      }
      const cur = (event as { systemPrompt?: string }).systemPrompt ?? ctx.getSystemPrompt();
      return { systemPrompt: cur + "\n\n[focus-loop] Every ~90s produce verifiable output: diff stat or test/lint result. Do not stay silent longer than 90s." };
    } catch {
      return;
    }
  });

  pi.on("agent_settled", async (_e, ctx) => {
    clearState();
    clearWidget(ctx);
  });
  pi.on("session_shutdown", async (_e, ctx) => {
    clearState();
    clearWidget(ctx as never);
  });
}
