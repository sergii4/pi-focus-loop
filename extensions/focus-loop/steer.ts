import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { clearState } from "./state.js";

function getSteerCorrection(text: string): string | undefined {
  const trimmed = text.trim();
  if (!trimmed.startsWith("s ")) return undefined;
  return trimmed.slice(2).trim() || undefined;
}

function getAbortReason(text: string): string | undefined {
  const trimmed = text.trim();
  if (trimmed === "x") return "human aborted";
  if (!trimmed.startsWith("x ")) return undefined;
  return trimmed.slice(2).trim() || "human aborted";
}

export function registerSteer(pi: ExtensionAPI) {
  pi.registerCommand("steer", {
    description: "Steer running agent: /steer <one-line correction>",
    handler: async (args, ctx) => {
      const correction = args.trim();
      if (!correction) {
        ctx.ui.notify("Usage: /steer <correction>", "error");
        return;
      }
      if (ctx.isIdle()) {
        ctx.ui.notify("No agent running", "warning");
        return;
      }
      pi.sendMessage(
        {
          customType: "human-steer",
          content: `<human-steer>${correction}</human-steer>`,
          display: true,
        },
        { deliverAs: "steer", triggerTurn: true },
      );
      ctx.ui.notify(`Steered: ${correction}`, "info");
    },
  });

  pi.registerCommand("abort-loop", {
    description: "Abort agent loop: /abort-loop [reason]",
    handler: async (args, ctx) => {
      if (ctx.isIdle()) {
        ctx.ui.notify("No agent running", "warning");
        return;
      }
      const reason = args.trim() || "human aborted";
      clearState();
      ctx.abort();
      pi.sendMessage(
        { customType: "human-abort", content: reason, display: true },
        { deliverAs: "steer", triggerTurn: false },
      );
      ctx.ui.notify("Aborted", "info");
    },
  });

  pi.on("input", (event, ctx) => {
    const correction = getSteerCorrection(event.text);
    if (correction) {
      ctx.ui.notify(`Steered: ${correction}`, "info");
      return {
        action: "transform" as const,
        text: `<human-steer>${correction}</human-steer>`,
      };
    }

    const reason = getAbortReason(event.text);
    if (!reason) return;
    if (ctx.isIdle()) {
      ctx.ui.notify("No agent running", "warning");
      return { action: "handled" as const };
    }
    clearState();
    ctx.abort();
    ctx.ui.notify(`Aborted: ${reason}`, "info");
    return { action: "handled" as const };
  });
}
