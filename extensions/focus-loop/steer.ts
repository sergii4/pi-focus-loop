import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { clearState } from "./state.js";

export function registerSteer(pi: ExtensionAPI) {
  pi.registerCommand("steer", {
    description: "Steer running agent: /steer <one-line correction>",
    handler: async (args, ctx) => {
      const t = String(args ?? "").trim();
      if (!t) return ctx.ui.notify("Usage: /steer <correction>", "error");
      if (ctx.isIdle()) return ctx.ui.notify("No agent running", "warning");
      pi.sendMessage({ customType: "human-steer", content: `<human-steer>${t}</human-steer>`, display: true }, { deliverAs: "steer", triggerTurn: true });
      ctx.ui.notify(`Steered: ${t}`, "info");
    },
  });

  pi.registerCommand("abort-loop", {
    description: "Abort agent loop: /abort-loop [reason]",
    handler: async (args, ctx) => {
      if (ctx.isIdle()) return ctx.ui.notify("No agent running", "warning");
      const r = String(args ?? "").trim() || "human aborted";
      clearState();
      ctx.abort();
      pi.sendMessage({ customType: "human-abort", content: r, display: true }, { deliverAs: "steer", triggerTurn: false });
      ctx.ui.notify("Aborted", "info");
    },
  });

  pi.on("input", async (event, ctx) => {
    try {
      const t = event.text.trim();
      // Only handle s/x as hotkeys when Pi already considers input as steering (agent is streaming)
      // event.streamingBehavior is "steer" | "followUp" while running, undefined when idle.
      if (!event.streamingBehavior) return;
      if (t.startsWith("s ") && t.length > 2) {
        const c = t.slice(2).trim();
        if (!c) return { action: "handled" as const };
        ctx.ui.notify(`Steered: ${c}`, "info");
        return { action: "transform" as const, text: `<human-steer>${c}</human-steer>` };
      }
      if (t === "x" || t.startsWith("x ")) {
        const r = t === "x" ? "human aborted" : t.slice(2).trim() || "human aborted";
        clearState();
        ctx.abort();
        ctx.ui.notify(`Aborted: ${r}`, "info");
        // Handled = do not send x to model; abort is enough
        return { action: "handled" as const };
      }
    } catch {}
  });
}
