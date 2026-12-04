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
  noteTool,
  setIntent,
  setLastGate,
  setTimer,
  stopTimer,
  takeToolsSinceGate,
} from "./state.js";

function getGateMs(pi: ExtensionAPI): number {
  const s = Number(pi.getFlag("focus-checkpoint-seconds"));
  return Number.isFinite(s) && s > 0 ? s * 1000 : DEFAULT_GATE_MS;
}

async function gitEvidence(pi: ExtensionAPI): Promise<string> {
  try {
    const d = await pi.exec("git", ["diff", "--stat", "HEAD"]);
    const u = await pi.exec("git", ["status", "--short"]);
    const parts: string[] = [];
    const stat = (d.stdout ?? "").trim();
    const short = (u.stdout ?? "").trim();
    parts.push(
      stat
        ? `- git diff --stat HEAD:\n${stat.slice(0, 2000)}${stat.length > 2000 ? "\n… (truncated)" : ""}`
        : "- git diff --stat HEAD: no tracked changes",
    );
    if (short)
      parts.push(
        `- untracked (git status --short):\n${short.slice(0, 1000)}${short.length > 1000 ? "\n… (truncated)" : ""}`,
      );
    return parts.join("\n");
  } catch {
    return "- git evidence: unavailable";
  }
}

function msg(gate: number, evidence?: string): string {
  if (gate < MAX_GATES)
    return `Focus checkpoint ${gate}/${MAX_GATES}. Compare the current work with the original intent.\nIf the work has drifted, correct course now. Report:\n- changed files or diff stat\n- checks run and their results\n- the next smallest step\nContinue only with work that serves the original intent.`;
  const base = `Verification boundary: gate ${MAX_GATES}/${MAX_GATES}. Stop implementation after the current tool call.\nDo not start new work until user reviews. Report with exact evidence:\n- diff stat (git diff --stat)\n- exact test and lint commands with exit results\n- remaining work and risks\nIf a check did not run, state it explicitly; do not claim verification.`;
  return evidence ? `${base}\n\n${evidence}` : base;
}

export function registerGate(pi: ExtensionAPI) {
  pi.registerFlag("focus-checkpoint-seconds", {
    type: "string",
    default: "90",
    description: "Seconds between focus gates (default: 90)",
  });

  const clear = (keepPending: boolean, ctx: ExtensionContext) => {
    if (keepPending && lastGate >= MAX_GATES) return;
    clearState();
    clearWidget(ctx);
  };

  pi.on("before_agent_start", (event, ctx) => {
    const prompt =
      event.messageType === "user" ? event.prompt : event.message.content;
    if (!prompt) return;
    if (lastGate >= MAX_GATES) clear(false, ctx);
    setIntent(prompt, getGateMs(pi));
    render(ctx);
    setTimer(
      setInterval(() => {
        // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: 4 gates + repeat limit
        void (async () => {
          try {
            if (!intent) return;
            const gate = getGate();
            if (gate > lastGate) {
              const tools = takeToolsSinceGate();
              setLastGate(gate);
              if (gate < MAX_GATES && tools === 0) {
                // Agent is idle — mark the gate passed silently, no steer.
              } else if (gate === MAX_GATES) {
                stopTimer();
                ctx.ui.notify(
                  "Focus gate 4/4: verification required",
                  "warning",
                );
                let repeats = 0;
                setTimer(
                  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: repeat limit needed
                  setInterval(() => {
                    try {
                      if (!intent || lastGate < MAX_GATES) return;
                      if (repeats++ >= 2) {
                        stopTimer();
                        return;
                      }
                      ctx.ui.notify(
                        "Focus gate 4/4: verification still required — review diff/tests",
                        "warning",
                      );
                    } catch {}
                  }, 60_000),
                );
                const evidence = await gitEvidence(pi);
                pi.sendMessage(
                  {
                    customType: "focus-loop-gate",
                    content: msg(gate, evidence),
                    display: true,
                  },
                  { deliverAs: "steer" },
                );
              } else
                pi.sendMessage(
                  {
                    customType: "focus-loop-gate",
                    content: msg(gate),
                    display: false,
                  },
                  { deliverAs: "steer" },
                );
            }
            render(ctx);
          } catch (e) {
            console.error("[focus-loop] Gate failed.", e);
          }
        })();
      }, 1000),
    );
  });

  pi.on("tool_execution_end", () => noteTool());
  pi.on("agent_settled", (_e, ctx) => clear(true, ctx));
  pi.on("session_start", (_e, ctx) => clear(false, ctx));
  pi.on("session_shutdown", (_e, ctx) => clear(false, ctx));
  pi.on("session_before_switch", (_e, ctx) => clear(false, ctx));
  pi.on("session_before_fork", (_e, ctx) => clear(false, ctx));
}
