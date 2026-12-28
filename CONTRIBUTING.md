# Contributing to Shadgentic

Thank you for helping. Bug reports, fixes, documentation and new ideas are all welcome.

## Before you start

- For a bug, open an issue with what you did, what you expected and what happened.
- For a larger change (a new component, a new token, a change to a contract), open an issue first so
  we can agree on the approach before you spend time on it.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Make your change, with tests for new behaviour.
3. Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`.
4. Open a pull request that explains what changes and why.

### How a pull request reaches `main`

Shadgentic is developed in a private repository together with Studio and the Figma plugin, and this
repository is updated from it. When a pull request is accepted, we apply it there and it arrives here
with the next update; we then close the pull request with a note that links to it. Your change is
credited in that note.

## Design rules

- Figma follows the shadcn/ui code: when they disagree, the code wins.
- Token values come from the scale; Tailwind arbitrary values (such as `p-[13px]`) aren't used.

## Licence

By contributing, you agree that your contribution is licensed under the MIT License of this
repository.
