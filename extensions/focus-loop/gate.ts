import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { clearState, gateNotified, getGate, intent, setGateNotified, setIntent, setTimer, startedAt } from "./state.js";
import { clearWidget, render } from "./hold.js";

const GATE_MS = 90_000;
const MAX_GATES = 4;

export function registerGate(pi: ExtensionAPI) {
  const clear = (ctx: { ui: { setWidget: (k: string, v: string[]) => void } }) => {
    clearState();
    clearWidget(ctx as never);
  };
  pi.on("before_agent_start", async (event, ctx) => {
    try {
      const p = (event as { prompt?: string }).prompt ?? (event as { message?: { content?: string } }).message?.content ?? "";
      if (p) {
        setIntent(p);
        render(ctx);
        ctx.ui.setStatus("focus-loop", `gate 1/4 — s <text> | x`);
        setTimer(
          setInterval(() => {
            try {
              if (!intent) return;
              const gate = getGate();
              if (gate >= MAX_GATES && !gateNotified) {
                setGateNotified(true);
                pi.sendMessage(
                  { customType: "focus-loop-gate", content: `Gate ${MAX_GATES} reached. Pause and summarize diff + tests for verify.`, display: false },
                  { deliverAs: "steer", triggerTurn: false },
                );
              }
              render(ctx);
              ctx.ui.setStatus("focus-loop", `gate ${getGate() + 1}/4 — s <text> | x`);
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

  pi.on("agent_settled", async (_e, ctx) => { clear(ctx); try{ ctx.ui.setStatus("focus-loop", ""); }catch{} });
  pi.on("session_shutdown", async (_e, ctx) => { clear(ctx); try{ ctx.ui.setStatus("focus-loop", ""); }catch{} });
  pi.on("session_before_switch" as never, async (_e: never, ctx: never) => { clear(ctx as never); try{ (ctx as never).ui.setStatus("focus-loop", ""); }catch{} });
  pi.on("session_before_fork" as never, async (_e: never, ctx: never) => { clear(ctx as never); try{ (ctx as never).ui.setStatus("focus-loop", ""); }catch{} });
  // abort via steer x also clears gate to avoid late notify
  pi.on("tool_call" as never, async () => {}); // keep extension alive for ctx.abort path
}
