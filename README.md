# pi-focus-loop

Small extension for Pi. It protects your focus in the ask-wait-verify loop.

## Why

Long waits drain attention. This extension shows the current intent and one checkpoint timer. You stay in context without a second set of agent controls.

## What

- Hold: the widget shows the current intent and time remaining.
- Checkpoint: after 90 seconds by default, Pi asks the agent to stop after the current tool call and report the diff, test and lint results, remaining work, and risks.
- Native controls: type normally to steer and use Escape to abort. The extension adds no commands or input shortcuts.

The checkpoint is a soft request. It does not interrupt a running tool or force an abort.

## Install

Use the git package:

```bash
pi install git:github.com/sergii4/pi-focus-loop@v0.1.9
```

Use a local checkout:

```bash
pi install /path/to/pi-focus-loop
```

## Configure

Set a different budget in seconds:

```bash
pi --focus-checkpoint-seconds 180
```

Invalid or non-positive values use the 90-second default.

## Widget

Before the checkpoint:

```text
intent: <your prompt>
checkpoint in 01:30
```

After the checkpoint:

```text
intent: <your prompt>
checkpoint requested
```

The timer stops after the request. A new agent run starts a fresh budget.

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
