---
name: shadgentic-figma
description: Design in Figma with the Shadgentic library through a Figma MCP server - build screens from its components, bind every value to its variables, and change the design system through the Shadgentic plugin's review. Use when an agent creates or edits Figma designs in a file that uses the Shadgentic library, or changes its variables.
---

# Designing in Figma with Shadgentic

<!-- Written by `npx shadgentic skills`, MIT licensed. Running it again replaces this file. -->

The Shadgentic library is shadcn/ui in Figma, built from the code: every component, part and variable is named as in code, and every value is bound to a variable. A team's design system is its own copy of the library, kept in sync with its code through the Shadgentic plugin and Studio.

## Building screens

- **Use the library's components.** Search the file's design system for the component by its code name (Button, Card, Input, Dialog) and place an instance. Set its variant properties as in code (variant, size, state). Never detach an instance, and never redraw a component from shapes.
- **Compose with parts.** Components are nested like the code: a Card has its header, title, description, content and footer parts. Use them instead of loose text and frames.
- **Bind every value.** Fills, strokes, text colours, spacing, padding, gaps, radius, type and effects come from the library's variables and styles. No raw hex colours, no unbound numbers.
- **Light, dark and right to left** come from variable modes and the components' RTL variants, not from separate colours or mirrored copies.
- **Auto layout** for every frame, with spacing bound to the spacing variables.

## Changing the design system

A variable change in the team's design-system file is a proposal, not a decision:

1. Change the variables only when asked, and only in the file that is the team's design system. Never in the Shadgentic file on Figma Community.
2. The designer sends the change with the Shadgentic plugin (Check for changes), picking what belongs together and saying why.
3. It reaches code, and other files, only after it is approved in Studio and merged.

Don't rename, move or delete variables, collections or modes, and don't change the plugin's data on the file. The plugin and Studio rely on them.

## From Figma to code

Each component's code is at `https://shadgentic.com/docs/components/<name>.md`, with the same names, props and variants as in Figma. Every page: https://shadgentic.com/llms.txt.
