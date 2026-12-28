# @shadgentic/cli

The `shadgentic` command for company repositories.

```
shadgentic init <directory> [--name <package name>]
shadgentic check [directory]
```

## `init`

`init` creates a new repository from the Shadgentic design system. It refuses a directory that is not empty. It writes:

| Path | Content |
| --- | --- |
| `shadgentic.config.json` | Where the specification and the governed stylesheet live |
| `design-system/` | Contracts, bindings and the recorded Figma state, without the identifiers of Shadgentic's own Figma library |
| `styles/shadgentic.css` | Every token variable the code binding maps, generated from the contracts |
| `package.json` | Installs this CLI (`shadgentic` on npm); an existing app keeps its own |
| `.github/workflows/shadgentic.yml` | Runs `npx shadgentic@<version> check` on every pull request (no install step, no token) |

The template carries no file key or library variable key of Shadgentic's Figma library. A company's own identifiers are recorded when it registers its copy of the library.

## `check`

`check` reports three agreements, in plain words:

1. **Contracts:** the specification validates.
2. **Stylesheet:** every mapped variable is declared with its canonical value.
3. **Recorded Figma state:** the recorded Figma values equal the contracts.

Studio keeps all three true when it applies an approved change.

## Status

The workspace package is `@shadgentic/cli`. It is published to npm as `shadgentic`: `node scripts/package.ts` builds `publish/` (untracked), the CLI bundled into one file with the internal packages it uses, the template, the component data, the licence and the notices for what the bundle contains. Then, from `publish/`: `npm publish --access public` (the maintainer's account).

Run from this repository (`node src/cli.ts`), the template and the component data are built from the current specification on every run.
