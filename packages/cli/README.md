# @shadgentic/cli

The `shadgentic` command for company repositories.

```
shadgentic init <directory> [--style radix-nova|base-nova] [--name <package name>]
shadgentic add <component...>
shadgentic check [directory]
```

## `init`

In a new or empty folder, `init` first creates a Next.js app (`create-next-app`), then sets it up as below, installs it, adds the starter components (button, card, badge, input, label, separator), replaces the home page with a starter page built from them and commits "Set up Shadgentic". In an existing folder it sets up what is there. It refuses a folder that already has Shadgentic's files. It writes:

| Path | Content |
| --- | --- |
| `shadgentic.config.json` | Where the specification and the governed stylesheet live |
| `design-system/` | Contracts, bindings and the recorded Figma state, without the identifiers of Shadgentic's own Figma library |
| `styles/shadgentic.css` | Every token variable the code binding maps, generated from the contracts |
| `package.json` | Installs this CLI (`shadgentic` on npm); an existing app keeps its own |
| `.github/workflows/shadgentic.yml` | Runs `npx shadgentic@<version> check` on every pull request (no install step, no token) |

In an app (a `package.json` and a global CSS file), also what its components need (`src/app.ts`): `components.json` with the `@shadgentic` registry (or the registry added to the app's own), `lib/utils.ts` with `cn`, the packages the stylesheet imports added to `package.json`, and the stylesheet imported into the global CSS (create-next-app's untouched `globals.css` is replaced). Studio's setup pull request writes the same files.

## `add`

`add button card` runs `npx shadcn@latest add @shadgentic/button @shadgentic/card`, adding the registry to `components.json` first if it's missing.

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
