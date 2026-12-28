"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { createExplorer, type ExplorerInput, type Selection } from "@shadgentic/explorer"

import { Choice } from "./choice"
import { ConfigurationPanel } from "./configuration-panel"
import { ScopedPreview } from "./preview"
import { TokenDetails } from "./token-details"

const PAGE = 100
const ALL = "*"

/** Read-only token explorer over authorized documentation data, using the shared token engine. */
export function TokenExplorer({ input, samples }: { input: ExplorerInput; samples: ReactNode }) {
  const explorer = useMemo(() => createExplorer(input), [input])
  const [selection, setSelection] = useState<Selection>(explorer.canonical)
  const [query, setQuery] = useState("")
  const [tokenSet, setTokenSet] = useState(ALL)
  const [type, setType] = useState(ALL)
  const [namespace, setNamespace] = useState(ALL)
  const [limit, setLimit] = useState(PAGE)
  const [selected, setSelected] = useState<string | undefined>(undefined)

  useEffect(() => {
    const read = () => {
      const m = /token=([a-z0-9.-]+)/.exec(window.location.hash)
      if (m) setSelected(m[1])
    }
    read()
    window.addEventListener("hashchange", read)
    return () => window.removeEventListener("hashchange", read)
  }, [])

  const session = useMemo(() => explorer.session(selection), [explorer, selection])
  const status = useMemo(() => session.status(), [session])
  const preview = useMemo(() => session.previewVariables(), [session])
  const results = explorer.search({ query, tokenSet: tokenSet === ALL ? undefined : tokenSet, type: type === ALL ? undefined : type, namespace: namespace === ALL ? undefined : namespace })
  const select = (id: string) => {
    setSelected(id)
    history.replaceState(null, "", `#token=${id}`)
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-normal tracking-tight">Configuration</h2>
        <ConfigurationPanel explorer={explorer} selection={selection} onChange={setSelection} onReset={() => setSelection(explorer.canonical)} status={status} />
        <ScopedPreview variables={preview.variables} dark={explorer.isDark(selection)}>
          {samples}
        </ScopedPreview>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-normal tracking-tight">Tokens</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Search
            <Input value={query} placeholder="Search token ids" onChange={(e) => { setQuery(e.target.value); setLimit(PAGE) }} />
          </label>
          <Choice label="Collection" value={tokenSet} options={[{ value: ALL, label: "All collections" }, ...explorer.tokenSets.map((s) => ({ value: s.id, label: s.title }))]} onChange={(v) => { setTokenSet(v); setLimit(PAGE) }} />
          <Choice label="Type" value={type} options={[{ value: ALL, label: "All types" }, ...explorer.types.map((t) => ({ value: t, label: t }))]} onChange={(v) => { setType(v); setLimit(PAGE) }} />
          <Choice label="Namespace" value={namespace} options={[{ value: ALL, label: "All namespaces" }, ...explorer.namespaces.map((n) => ({ value: n, label: n }))]} onChange={(v) => { setNamespace(v); setLimit(PAGE) }} />
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              {results.length} of {explorer.tokens.length} tokens
            </p>
            <ul className="flex max-h-[70vh] flex-col overflow-y-auto rounded-lg border">
              {results.slice(0, limit).map((t) => {
                const r = session.resolve(t.id)
                return (
                  <li key={t.id} className="border-b last:border-b-0">
                    <button type="button" onClick={() => select(t.id)} aria-current={selected === t.id} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted aria-[current=true]:bg-muted">
                      {r.status === "resolved" && r.css && /^(oklch|oklab|color)\(/.test(r.css) ? <span className="size-3 shrink-0 rounded-sm border" style={{ background: r.css }} /> : <span className="size-3 shrink-0" />}
                      <span className="min-w-0 flex-1 truncate font-mono text-xs">{t.id}</span>
                      <span className="text-xs text-muted-foreground">{r.status === "resolved" ? t.type : "unresolved"}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {results.length > limit ? (
              <Button variant="outline" onClick={() => setLimit(limit + PAGE)}>
                Show more
              </Button>
            ) : null}
          </div>
          <div className="rounded-lg border p-4">{selected ? <TokenDetails explorer={explorer} selection={selection} id={selected} onSelect={select} /> : <p className="text-sm text-muted-foreground">Select a token to see its definition, resolution path, dependencies and impact.</p>}</div>
        </div>
      </section>
    </div>
  )
}
