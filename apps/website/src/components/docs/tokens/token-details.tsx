"use client"

import { Badge } from "@/components/ui/badge"
import type { Explorer, PathStep, Selection } from "@shadgentic/explorer"

import { CopyButton } from "../copy-button"

const Mono = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs break-all">{children}</code>

function Swatch({ css }: { css: string | undefined }) {
  return css && /^(oklch|oklab|color)\(/.test(css) ? <span className="inline-block size-4 shrink-0 rounded-sm border" style={{ background: css }} /> : null
}

function TokenLink({ id, onSelect }: { id: string; onSelect: (id: string) => void }) {
  return (
    <button type="button" className="text-left font-mono text-xs break-all hover:underline hover:underline-offset-4" onClick={() => onSelect(id)}>
      {id}
    </button>
  )
}

function Path({ steps, onSelect, depth = 0 }: { steps: PathStep[]; onSelect: (id: string) => void; depth?: number }) {
  return (
    <ol className={`flex flex-col gap-2 ${depth ? "border-l pl-3" : ""}`}>
      {steps.map((s, i) => (
        <li key={i} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <TokenLink id={s.token} onSelect={onSelect} />
            <Badge variant="outline">{s.kind}</Badge>
            {s.axisValue ? <span className="text-xs text-muted-foreground">{s.axisValue.split(".").pop()}</span> : null}
          </div>
          {s.kind === "literal" || s.kind === "derive" ? <Mono>{JSON.stringify(s.definition)}</Mono> : null}
          {s.diagnostics?.map((d, j) => (
            <span key={j} className="text-xs text-destructive">
              {d.code} {d.message}
            </span>
          ))}
          {s.branches?.map((b, j) => <Path key={j} steps={b} onSelect={onSelect} depth={depth + 1} />)}
        </li>
      ))}
    </ol>
  )
}

function List({ title, ids, onSelect }: { title: string; ids: string[]; onSelect: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-xs font-medium text-muted-foreground">
        {title} ({ids.length})
      </h4>
      {ids.length ? (
        <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto">
          {ids.map((id) => (
            <li key={id}>
              <TokenLink id={id} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-xs text-muted-foreground">None</span>
      )}
    </div>
  )
}

export function TokenDetails({ explorer, selection, id, onSelect }: { explorer: Explorer; selection: Selection; id: string; onSelect: (id: string) => void }) {
  const d = explorer.details(id)
  if (!d) return <p className="text-sm text-muted-foreground">Unknown token.</p>
  const session = explorer.session(selection)
  const r = session.resolve(id)
  const rel = explorer.relations(id, selection)
  const varying = explorer.axes.filter((a) => d.axes.includes(a.id))
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-start gap-1">
          <h3 className="font-mono text-sm font-semibold break-all">{id}</h3>
          <CopyButton text={id} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{d.type}</Badge>
          <Badge variant="outline">{d.tier}</Badge>
          <Badge variant="outline">{d.tokenSet.title}</Badge>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <h4 className="text-xs font-medium text-muted-foreground">Resolved value</h4>
        {r.status === "resolved" ? (
          <div className="flex items-center gap-2">
            <Swatch css={r.css} />
            <Mono>{r.css ?? JSON.stringify(r.value)}</Mono>
            {r.css ? <CopyButton text={r.css} /> : null}
          </div>
        ) : (
          <ul className="text-sm text-destructive">
            {r.diagnostics.map((x, i) => (
              <li key={i}>
                {x.code} {x.message} (no value is substituted)
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <h4 className="text-xs font-medium text-muted-foreground">CSS variable</h4>
        {d.cssVariable ? (
          <div className="flex items-center gap-2">
            <Mono>{`var(${d.cssVariable})`}</Mono>
            <CopyButton text={`var(${d.cssVariable})`} />
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">No code mapping. None is invented.</span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <h4 className="text-xs font-medium text-muted-foreground">Resolution path</h4>
        <Path steps={session.path(id)} onSelect={onSelect} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <List title="Direct dependencies" ids={rel.directDependencies} onSelect={onSelect} />
        <List title="All dependencies" ids={rel.transitiveDependencies} onSelect={onSelect} />
        <List title="Direct dependents" ids={rel.directDependents} onSelect={onSelect} />
        <List title="All dependents" ids={rel.transitiveDependents} onSelect={onSelect} />
      </div>
      <div className="flex flex-col gap-1">
        <h4 className="text-xs font-medium text-muted-foreground">Impact on components ({rel.componentBindings.length})</h4>
        {rel.componentBindings.length ? (
          <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto text-xs">
            {rel.componentBindings.map((b) => (
              <li key={b.component + b.binding} className="font-mono break-all">
                {b.component} · {b.binding}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-xs text-muted-foreground">No component contract binds this token or its dependents.</span>
        )}
        {rel.cssVariables.length ? <span className="text-xs text-muted-foreground">CSS variables affected: {rel.cssVariables.map((c) => c.variable).join(", ")}</span> : null}
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <h4 className="text-xs font-medium text-muted-foreground">Provenance and license</h4>
        <span>
          {d.license.spdx} <span className="text-muted-foreground">({d.license.level === "token" ? "token level" : "token set"})</span>
        </span>
        <Mono>{JSON.stringify(d.provenance)}</Mono>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <h4 className="text-xs font-medium text-muted-foreground">Verification</h4>
        {varying.length ? (
          varying.map((a) => {
            const v = a.values.find((x) => x.id === (selection[a.id] ?? explorer.canonical[a.id]))
            return (
              <span key={a.id} className="text-xs">
                {a.title} {v?.title}: {v?.verification}
                {v?.evidence.length ? ` (${v.evidence.map((e) => `${e.scope}/${e.platform}`).join(", ")})` : ""}
              </span>
            )
          })
        ) : (
          <span className="text-xs text-muted-foreground">Does not vary by configuration.</span>
        )}
        <span className="text-xs text-muted-foreground">Axis evidence never implies verification of a combination; runtime verification is pending.</span>
      </div>
      <div className="flex flex-col gap-1">
        <h4 className="text-xs font-medium text-muted-foreground">Definition</h4>
        <Mono>{JSON.stringify(d.definition)}</Mono>
      </div>
    </div>
  )
}
