---
name: shadgentic-tokens
description: Change how a Shadgentic design system looks (a colour, radius, spacing, size or type value) the governed way, by preparing a token change for review in Studio. Use when asked to change a design value everywhere, restyle a component across the product, add a step to a scale, or when shadgentic check or propose reports a token.
---

# Changing tokens

<!-- Written by `npx shadgentic skills`, MIT licensed. Running it again replaces this file. -->

## The three layers

- **Base**: the raw scales: colour palettes, spacing, radius, font sizes, line heights, font weights, border and ring widths. For example `base.spacing.11`, `radius.lg`.
- **Semantic**: what a value is for (`primary`, `background`, `border`, `ring`), each following a base token, with a value in light and in dark. A company's own design system names these readable tokens as in Figma, such as `color/action/primary`.
- **Component**: what each part of each component reads, such as `component.button.height.default` or `component.card.radius`, each following a semantic or base token.

Change a base token and everything that follows it changes. Point a component token at another token and only that component changes. Make the narrowest change that does what was asked.

The tokens and their values are in `design-system/contracts/tokens/`. Use token names exactly as `npx shadgentic propose --dry-run` and Studio show them.

## Preparing a change

A design change is reviewed in Studio before it reaches code and Figma. Never edit `styles/shadgentic.css` or the token contracts by hand to change the design.

**From a component's classes.** Swap a token class in the component for another class of the scale (`rounded-lg` to `rounded-2xl`), then run `npx shadgentic propose --dry-run`. It lists what it would send ("Card: radius follows radius 2xl") and which files the pull request would change. New classes, markup changes and bracket values are listed with the reason and never sent.

**Directly**, without touching a component:

```bash
npx shadgentic propose --token component.card.radius --alias radius.lg -m "<why>" --dry-run
npx shadgentic propose --token <token> --value <css value> -m "<why>" --dry-run
npx shadgentic propose --new-token base.line-height.5xl --value 2.75rem -m "<why>" --dry-run
```

- `--alias` points a token at another token. `--value` gives a scale token (sizes, spacing, colours) a value of its own; other tokens follow a token.
- `--new-token` adds a step to a scale that has Tailwind classes (a spacing step, a font size, a line height, a palette colour), named like that scale's other steps.
- A colour with transparency follows an alpha token (the colour at that opacity) instead of getting a new value.

## Sending it

Sending is the person's step: it pushes a branch with their git, opens a pull request, and waits for the design approval and the merge. Show them the dry run, then give them the command without `--dry-run`.

- Always a reason (`-m`), written for the reviewer: why the change, not what it is.
- One purpose per proposal. Related changes go together.
- They need to be signed in once: `npx shadgentic login`.
- `npx shadgentic status` shows where each request is, with the reviewer's message when one is rejected.

Once it's approved and merged, the component goes back to its token class and the token holds the new value. Figma follows when a designer brings their file up to date with the Shadgentic plugin.
