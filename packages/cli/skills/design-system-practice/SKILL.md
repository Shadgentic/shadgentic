---
name: design-system-practice
description: How to run and grow a design system with Shadgentic - how it is organized (token layers, components, patterns), who decides (roles and reviews), how changes travel between Figma and code, and how to add, deprecate and release. Use when planning design-system work, deciding where a change belongs, or explaining the process to a team.
---

# Design-system practice with Shadgentic

<!-- Written by `npx shadgentic skills`, MIT licensed. Running it again replaces this file. -->

A design system is a set of decisions a team agrees on and reuses: values, components, patterns, and the way they change. Shadgentic keeps one copy of those decisions, the contracts, and makes Figma and code read the same one.

## How it is organized

| Layer | What it holds | In Shadgentic |
|---|---|---|
| Foundations | Colour, spacing, radius, type, elevation, motion | Tokens, in three layers: base (raw scales), semantic or readable (what a value is for), component (what each part reads) |
| Components | Reusable pieces with parts, props, variants and states | One contract per component, the same in Figma and code |
| Patterns | Components combined to solve a recurring problem | Pattern contracts (data table, date picker, AI elements) |
| Themes and modes | The same system in other brands, light and dark, right to left | Variable modes in Figma; the configuration and its light and dark values in code |

Put a decision in the lowest layer that is true for everything above it. A brand colour is a base or readable token; "primary actions use the brand colour" is a semantic token; "this button is taller" is a component token.

## Who decides

Studio has five roles:

- **Viewer**: reads.
- **Contributor**: proposes changes, from Figma with the plugin or from code with the CLI.
- **Reviewer**: approves or rejects, always saying why when rejecting.
- **Admin**: also manages people and connects the repository.
- **Owner**: everything, and can hand the organization over.

A change is approved once in Studio. Merging stays in GitHub, under the repository's own rules.

## How a change travels

1. **Propose**: a designer changes variables in Figma and sends them with the plugin, or a developer runs `shadgentic propose`. Always with a reason, one purpose per request.
2. **Review**: Studio shows what changes and everything that depends on it, in light and dark, and its safety checks.
3. **Approve**: all of it or only part.
4. **Merge**: the pull request in GitHub.
5. **Apply**: the plugin brings the approved values into Figma.

Figma, code and the contracts always agree. When one side changes outside this path, `shadgentic check` and the plugin say so.

## Contributing

- Before adding, look for what exists: a component, a variant, a pattern. Most requests are a variant or a token, not a new component.
- A new value belongs on a scale (a new step, named like the others), not in one place.
- A new component starts as a proposal the team agrees on: its parts, props, states, tokens and accessibility, written as a contract.

## Releasing and deprecating

- Every approved, merged change is recorded in the repository and in Studio's history. Figma files carry a version stamp, so the plugin knows what changed since a file was last brought up to date.
- To retire something, keep it working, mark it deprecated in its description, point to the replacement, and remove it only when nothing uses it.

## Adoption

- Teams use the components as they come. A local restyle is a design change that skipped review: propose it instead.
- `shadgentic check` runs in CI on every pull request, so drift is caught where it starts.
- Review the requests and the history in Studio regularly: what keeps being proposed shows what the system is missing.
