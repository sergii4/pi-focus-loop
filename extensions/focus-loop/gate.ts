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

async function collectEvidence(pi: ExtensionAPI): Promise<string> {
  try {
    const diff = await pi.exec("git", ["diff", "--stat", "HEAD"]);
    const status = await pi.exec("git", ["status", "--short"]);
    const parts: string[] = [];
    const stat = (diff.stdout ?? "").trim();
    const short = (status.stdout ?? "").trim();
    if (stat) {
      const truncated =
        stat.length > 2000 ? `${stat.slice(0, 2000)}\n… (truncated)` : stat;
      parts.push(`- git diff --stat HEAD:\n${truncated}`);
    } else {
      parts.push("- git diff --stat HEAD: no tracked changes");
    }
    if (short) {
      const truncated =
        short.length > 1000 ? `${short.slice(0, 1000)}\n… (truncated)` : short;
      parts.push(`- untracked/modified (git status --short):\n${truncated}`);
    }
    return parts.join("\n");
  } catch {
    return "- git evidence: unavailable";
  }
}

function getGateMessage(gate: number, evidence?: string): string {
  if (gate < MAX_GATES) {
    return `Focus checkpoint ${gate}/${MAX_GATES}. Compare the current work with the original intent.
If the work has drifted, correct course now. Report:
- changed files or diff stat
- checks run and their results
- the next smallest step
Continue only with work that serves the original intent.`;
  }
  const base =
    `Verification boundary: gate ${MAX_GATES}/${MAX_GATES}. Stop implementation after the current tool call.\n` +
    "Do not start new work until user reviews. Report with exact evidence:\n" +
    "- diff stat (git diff --stat)\n" +
    "- exact test and lint commands with exit results\n" +
    "- remaining work and risks\n" +
    "If a check did not run, state it explicitly; do not claim verification.";
  return evidence ? `${base}\n\n${evidence}` : base;
}

export function registerGate(pi: ExtensionAPI) {
  pi.registerFlag("focus-checkpoint-seconds", {
    type: "string",
    default: "90",
    description: "Seconds between focus gates (default: 90)",
  });

  const clearIfNotPending = (ctx: ExtensionContext) => {
    if (lastGate >= MAX_GATES) {
      // Keep verification pending until next user intent
      return;
    }
    clearState();
    clearWidget(ctx);
  };

  const clearForNewIntent = (ctx: ExtensionContext) => {
    clearState();
    clearWidget(ctx);
  };

  pi.on("before_agent_start", (event, ctx) => {
    const prompt =
      event.messageType === "user" ? event.prompt : event.message.content;
    if (!prompt) return;

    // New user intent clears pending verification
    if (lastGate >= MAX_GATES) {
      clearState();
      clearWidget(ctx);
    }

    setIntent(prompt, getGateMs(pi));
    render(ctx);
    setTimer(
      setInterval(() => {
        // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: gate interval handles 4 gates
        void (async () => {
          try {
            if (!intent) return;
            const gate = getGate();
            if (gate > lastGate) {
              setLastGate(gate);
              if (gate === MAX_GATES) {
                stopTimer();
                ctx.ui.notify(
                  "Focus gate 4/4: verification required",
                  "warning",
                );
                setTimer(
                  setInterval(() => {
                    try {
                      if (!intent || lastGate < MAX_GATES) return;
                      ctx.ui.notify(
                        "Focus gate 4/4: verification still required — review diff/tests",
                        "warning",
                      );
                    } catch {}
                  }, 60_000),
                );
                const evidence = await collectEvidence(pi);
                pi.sendMessage(
                  {
                    customType: "focus-loop-gate",
                    content: getGateMessage(gate, evidence),
                    display: true,
                  },
                  { deliverAs: "steer" },
                );
              } else {
                pi.sendMessage(
                  {
                    customType: "focus-loop-gate",
                    content: getGateMessage(gate),
                    display: false,
                  },
                  { deliverAs: "steer" },
                );
              }
            }
            render(ctx);
          } catch (error) {
            console.error("[focus-loop] Gate failed.", error);
          }
        })();
      }, 1000),
    );
  });

  pi.on("agent_settled", (_event, ctx) => clearIfNotPending(ctx));
  pi.on("session_shutdown", (_event, ctx) => clearForNewIntent(ctx));
  pi.on("session_before_switch", (_event, ctx) => clearForNewIntent(ctx));
  pi.on("session_before_fork", (_event, ctx) => clearForNewIntent(ctx));
}
