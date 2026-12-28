# Shadgentic

Your shadcn/ui design system, in sync between Figma and code.

Shadgentic describes a design system once, as contracts: its tokens, components and patterns. The
Figma library and the code both follow those contracts, and every change between them goes
through review. Read more at [shadgentic.com](https://shadgentic.com).

## What's in this repository

| Location | What it is |
| --- | --- |
| `apps/website` | shadgentic.com: the documentation, examples and component previews |
| `packages/specification` | The Shadgentic design system: token, component and pattern contracts, and the Figma and code records they're checked against |
| `packages/contracts` | The contract schemas and their types |
| `packages/validation` | Checks that contracts are well formed and agree with each other |
| `packages/tokens` | The token engine: resolves values, aliases and expressions, and compares them |
| `packages/sync` | Token changes between Figma, the contracts and code, with conflict checks |
| `packages/cli` | The `shadgentic` command: `init` sets up a repository, `check` verifies it |
| `packages/docs`, `packages/explorer` | The documentation data and token explorer the website uses |
| `packages/upstream`, `packages/bench` | Tools that verify shadcn/ui sources and measure the tooling |

Shadgentic Studio and the Figma plugin are developed separately and aren't part of this repository.

## Getting started

Requirements: Node.js 26 and pnpm 12.

```sh
pnpm install
pnpm --filter @shadgentic/contracts generate
pnpm dev
```

Checks before a pull request:

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how changes reach this
repository, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

The code in this repository is MIT licensed: see [LICENSE](LICENSE). The Shadgentic Figma kit is
published under CC BY 4.0 on the Figma Community. Third-party software keeps its own licence: see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [LICENSES/](LICENSES/).

