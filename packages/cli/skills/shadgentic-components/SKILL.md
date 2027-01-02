---
name: shadgentic-components
description: Build screens and features from Shadgentic components in a project that uses Shadgentic. Use when creating or changing UI there - choosing components, adding them from the registry, composing their parts, and checking dark mode, right-to-left and accessibility.
---

# Building UI with Shadgentic components

<!-- Written by `npx shadgentic skills`, MIT licensed. Running it again replaces this file. -->

1. **Find what the screen needs.** The components, patterns and AI Elements are listed at https://shadgentic.com/llms.txt. An existing component or pattern beats new markup.
2. **Read the contract before using a component**: `design-system/contracts/components/<name>.json` in the project, or the page as Markdown, `https://shadgentic.com/docs/components/<name>.md`. It gives the parts, props, variants, states, rules, accessibility notes and examples.
3. **Add what's missing** with `npx shadgentic add <name>`. It brings the components and packages that one depends on. Don't copy component code by hand.
4. **Compose as the contract says**: its parts (`Card`, `CardHeader`, `CardTitle`, `CardContent`), its props and variants (`variant="outline"`, `size="sm"`). To get another look, use the variant that has it; don't restyle a part.
5. **Lay out with the scale.** Between and around components use Tailwind's scale classes (`flex`, `grid`, `gap-4`, `p-6`, `text-sm`), which read the design system's scale. No arbitrary values, no inline styles for looks.
6. **Colour by meaning.** Semantic classes only: `bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-destructive`. They follow dark mode. Never a palette colour to carry meaning (no `bg-blue-500` for a primary action).
7. **Accessible by default.** Follow the contract's accessibility section: every input has a label (`Label` with `htmlFor`, or `aria-label`), an icon-only button has an `aria-label`, and the roles and keyboard behaviour the component gives stay as they are.
8. **Right to left.** Use logical classes (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`) instead of left and right ones.
9. **Check** the screen with the `dark` class on a parent, then run `npx shadgentic check`.

When the design asks for something the components can't do:

- The same value changed everywhere (a radius, a colour, a height): propose a token change, with the `shadgentic-tokens` skill.
- A new component, part or variant: tell the person. It is a design-system change to agree on, not a one-off in a screen.
