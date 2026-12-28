// Lock entries as installed. Components read their design tokens (2026-12-11): an approved,
// recorded visual-only "Reads its design tokens" modification (patch and pull-request approval) keeps
// the file's upstream identity, so it reads as untouched here and its installed hash is the upstream
// one. Any other modification keeps its own status and hash.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Entry = Record<string, any>

const readsTokens = (f: Entry) =>
  f.modification?.status === "visual-only" && !!f.modification.patch && /^Reads its design tokens/.test(f.modification.summary ?? "") && f.modification.approval?.evidence?.kind === "pull-request-review"

/** The entry's modification status, with an approved token-reading modification read as untouched. */
export const asInstalled = (f: Entry): string => (readsTokens(f) ? "untouched" : f.modification.status)
/** The local file's hash as installed: the upstream hash for an approved token-reading modification. */
export const installedSha = (f: Entry): string => (readsTokens(f) ? f.install.expectedSha256 : f.local.sha256)
/** An import as installed: the design system's configured cn (apps/website/src/lib/cn.ts, which wraps the installed cn package) is cn. */
export const asInstalledImport = (specifier: string | undefined): string | undefined => (specifier === "@/lib/cn" ? "cn" : specifier)
