// The CLI's latest version as published on npm (not the repository's, which can be ahead until it's
// published), checked at most once an hour. Undefined when npm can't be reached: the page then shows none.

const LATEST = "https://registry.npmjs.org/shadgentic/latest"
export const CLI_NPM_URL = "https://www.npmjs.com/package/shadgentic"

export async function latestCliVersion(): Promise<string | undefined> {
  try {
    const r = await fetch(LATEST, { next: { revalidate: 3600 } })
    if (!r.ok) return undefined
    const v = ((await r.json()) as { version?: unknown }).version
    return typeof v === "string" && /^\d+\.\d+\.\d+$/.test(v) ? v : undefined
  } catch {
    return undefined
  }
}
