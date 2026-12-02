# pi-focus-loop

Small extension for Pi. It protects your focus in the ask-wait-verify loop.

## Why

Long waits and unchecked agent work drain attention. This extension keeps your intent visible, corrects drift at regular gates, and requires verification evidence at the final gate.

## What

- Hold: the widget shows the current intent and time to the next gate.
- Course correction: gates 1–3 ask the agent to compare its work with your original intent, correct drift, and report changed files, checks, and the next smallest step.
- Verification: gate 4 asks the agent to stop implementation after the current tool call and report the diff stat, exact test and lint commands with exit results, remaining work, and risks.
- Visible boundary: gate 4 shows a warning to you and repeats every 60s until your next prompt. The timer stops but the warning persists.
- Independent evidence: gate 4 includes extension-collected `git diff --stat HEAD` and `git status --short` (truncated, never blocks Pi).
- Native controls: type normally to steer and use Escape to abort. The extension adds no commands or input shortcuts.

The gates are soft steering requests. They do not interrupt a running tool or force an abort. Gate 4 remains `verification requested` in the widget and via warnings until your next user prompt — agent settlement alone does not clear it. You remain responsible for judging the evidence.

## Spec

Goal: keep intent visible, correct drift at gates 1-3, require evidence at gate 4.

Properties:

- P1 — Gate fires when `floor((now-t0)/gateMs) > lastGate`, at most once per gate, max 4.
- P2 — `getGate` never exceeds 4, widget `max(1,getGate)/4` matches message `N/4`.
- P3 — Gate 4 pending (`verification requested`) survives `agent_settled` + 60s repeat until next user `before_agent_start`.
- P4 — Gate 4 message includes extension-collected `git diff --stat HEAD + status --short` via `pi.exec`, `display:true`, truncated with `… (truncated)`.

Assumptions:

- A1 — `Date.now` monotonic, `gateMs` finite >0 else default 90s.
- A2 — `pi.exec git` may fail → evidence `unavailable`, gate still fires.
- A3 — Agent may ignore steer; widget + repeat warning is escalation, not guarantee.

Non-goals: No hard block, no `npm test` auto-run (cost).

## Install

Use the git package:

```bash
pi install git:github.com/sergii4/pi-focus-loop@v0.2.1
```

Use a local checkout:

```bash
pi install /path/to/pi-focus-loop
```

## Configure

The default interval is 90 seconds. Set a different interval in seconds:

```bash
pi --focus-checkpoint-seconds 180
```

Invalid or non-positive values use the 90-second default.

## Widget

Before the first gate:

```text
intent: <your prompt>
gate 1/4 in 01:30
```

After gate 4:

```text
intent: <your prompt>
gate 4/4: verification requested
```

The main timer stops at gate 4, then a 60s reminder repeats until your next prompt. Your next user prompt starts a fresh four-gate loop.

## Try the extension

```bash
pi -e ./extensions/focus-loop/index.ts
```

Use `/reload` after a source change.

## Development

```bash
npm ci
npm test
npm run lint
```

The tests execute the real extension modules with a fake clock and a mock Pi API.

## License

MIT
