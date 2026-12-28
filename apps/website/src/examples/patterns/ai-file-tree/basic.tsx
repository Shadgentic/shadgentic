import { ChevronRightIcon, FileIcon, FolderIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

// Local fixtures: file names are untrusted content, shown as text. Selection is the consumer's.
type Node = { name: string; children?: Node[] }
const tree: Node[] = [
  { name: "app", children: [{ name: "layout.tsx" }, { name: "page.tsx" }] },
  { name: "components", children: [{ name: "ui", children: [{ name: "button.tsx" }] }] },
]
const selected = "button.tsx"

function Entry({ node }: { node: Node }) {
  if (!node.children) {
    return (
      <Button variant="ghost" size="sm" className="justify-start font-normal data-[selected=true]:bg-muted" data-selected={node.name === selected} aria-current={node.name === selected || undefined}>
        <FileIcon data-icon="inline-start" />
        {node.name}
      </Button>
    )
  }
  return (
    <Collapsible defaultOpen className="flex flex-col gap-1">
      <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group justify-start font-normal" />}>
        <ChevronRightIcon className="transition-transform group-data-[panel-open]:rotate-90" />
        <FolderIcon />
        {node.name}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-1 ps-5">
        {node.children.map((c) => (
          <Entry key={c.name} node={c} />
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

export default function FileTreeBasic() {
  return (
    <div className="flex w-64 flex-col">
      {tree.map((n) => (
        <Entry key={n.name} node={n} />
      ))}
    </div>
  )
}
