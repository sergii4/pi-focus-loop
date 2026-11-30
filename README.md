# pi-focus-loop

Small extension for Pi. It protects your focus in the ask-wait-verify loop.

## Why

Long waits drain attention. This extension shows the current intent and gate timer. You stay in context.

## What

- Gate: checkpoint every 90 seconds. At gate 4, Pi asks the agent to pause and summarize the diff and tests.
- Hold: the widget shows intent and elapsed gates. No extra status indicator.
- Steer: correct or abort the agent while it runs.

## Install

Use the git package:

```bash
pi install git:github.com/sergii4/pi-focus-loop@v0.1.9
```

Use a local checkout:

```bash
pi install /path/to/pi-focus-loop
```

## Use

While the agent runs:

- Type `s <text>` to steer. Example: `s use single query`.
- Type `x` to abort. Example: `x wrong track`.
- Slash forms also work: `/steer <text>` and `/abort-loop`.

The widget shows:

```text
intent: <your prompt>
gate 1/4 in 90s
s <text> steer | x abort
```

After the gate-4 request, the timer shows `gate 4/4: pause requested`.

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
