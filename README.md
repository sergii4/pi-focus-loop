# pi-focus-loop

Small extension for Pi. It protects your focus in the ask-wait-verify loop.

## Why

Long wait drains attention. This extension shows only intent and gate timer. You stay in context.

## What

- Gate: checkpoint every 90 s. Auto-pause at gate 4.
- Hold: widget shows intent and time. No noise.
- Steer: you can correct while agent runs.

## Install

Use git:

```
pi install git:github.com/<you>/pi-focus-loop@v0.1.0
```

Use npm:

```
pi install npm:@sergii4/pi-focus-loop@0.1.0
```

Use local path:

```
pi install ./focus-loop-package
```

## Use

While agent runs:

- Type `s <text>` to steer. Example: `s use single query`.
- Type `x` to abort. Example: `x wrong track`.
- Slash forms also work: `/steer <text>` and `/abort-loop`.

Widget shows:

```
intent: <your prompt>
gate 1/4 in 90s
● working — s <text> steer | x abort
```

## Test

```
pi -e ./extensions/focus-loop/index.ts
```

Then use `/reload` to reload.

## License

MIT
