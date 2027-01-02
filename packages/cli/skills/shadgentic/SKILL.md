---
name: shadgentic
description: Work in a project that uses Shadgentic, the shadcn/ui design system shared by Figma, code and AI agents. Use whenever the project has a shadgentic.config.json, and for any UI, styling, component or design-token work in it, or when running shadgentic commands.
---

# Shadgentic

<!-- Written by `npx shadgentic skills`, MIT licensed. Running it again replaces this file: keep your own notes in a skill of your own. -->

Shadgentic is shadcn/ui as one design system shared by Figma, code and AI agents. Components, tokens and their values are defined once, in contracts that both Figma and code read. A change to the design is proposed, reviewed once in Shadgentic Studio, and then code and Figma change together.

## Where things are

Read `shadgentic.config.json` first: it says where the specification and the stylesheet are. The defaults:

- `design-system/contracts/components/<name>.json`: a component's contract, the source of truth for it: its parts, props, variants, states, the tokens each part reads, its accessibility rules and its examples.
- `design-system/contracts/patterns/`: patterns built from components (data table, date picker, AI elements).
- `design-system/contracts/tokens/`: every token with its value in light and dark, or the token it follows.
- `design-system/bindings/` and `design-system/evidence/figma/`: how the contracts map to Figma, and the Figma state last recorded. Never edit them by hand.
- `styles/shadgentic.css`: generated from the contracts. Every token as a CSS variable, and the Tailwind theme that turns them into classes. Never edit it by hand.
- `components/ui/`: the components, added from the Shadgentic registry.

## Commands

```bash
npx shadgentic add <component...>   # add components from the Shadgentic registry, with what they depend on
npx shadgentic check                # contracts and stylesheet agree; run it before finishing any change
npx shadgentic check --fix          # take edits made to the stylesheet into the contracts
npx shadgentic adopt                # report how a shadcn/ui project's components move onto Shadgentic's (--write applies it)
npx shadgentic propose --dry-run    # what a design change would send for review, changing nothing
npx shadgentic status               # the person's requests in Studio and where each one is
```

`npx shadcn@latest add @shadgentic/<name>` works too. `shadgentic login` and `shadgentic propose` (without `--dry-run`) belong to the person: login opens their browser, and propose pushes a branch with their git and opens a pull request for review.

## Rules

1. Every visual value comes from a token. Use the classes the components and the stylesheet define: `bg-primary`, `text-muted-foreground`, `rounded-lg`, `gap-4`, `h-button-height-default`. Never a raw value: no hex colours, no pixel values, no inline styles for looks, no Tailwind arbitrary values such as `p-[13px]` or `bg-[#fafafa]`.
2. Don't change the design system by editing files. To change how something looks everywhere (a colour, a radius, a button's height), propose it: see the `shadgentic-tokens` skill.
3. A component's token classes are the design system's. Swapping one for another class changes the design, so propose it instead of leaving it as a local edit.
4. Finish with `npx shadgentic check`. It must pass: CI runs it on every pull request.
5. Ask before anything that pushes, opens a pull request or signs in.

Building screens: the `shadgentic-components` skill. How the design system is organized and governed: the `design-system-practice` skill. Working in Figma: the `shadgentic-figma` skill.

## Reference

- A component as Markdown (install command, code, examples, props, tokens): `https://shadgentic.com/docs/components/<name>.md`
- Every page, component and pattern: https://shadgentic.com/llms.txt
- Documentation: https://shadgentic.com/docs
