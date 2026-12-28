// Code Block preview adapter: the installed CodeBlock for each variant and size the contract lists,
// numbered lines, and a composition with a header, a title, a copy button, line variants and a
// footer. Code is sample text rendered as text; highlighting is shown by its own example.

import { TerminalIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockFooter, CodeBlockHeader, CodeBlockLine, CodeBlockTitle } from "@/components/ui/code-block"

const SAMPLE = "$ pnpm build\n✓ Compiled successfully"

export const codeBlockPreview: PreviewAdapter = {
  component: "code-block",
  matrix: {
    rows: "prop.variant",
    columns: "prop.size",
    render: (v) => (
      <CodeBlock className="w-64" variant={v["prop.variant"] as never} size={v["prop.size"] as never}>
        <CodeBlockHeader>
          <CodeBlockTitle>Terminal</CodeBlockTitle>
        </CodeBlockHeader>
        <CodeBlockContent>{SAMPLE}</CodeBlockContent>
      </CodeBlock>
    ),
  },
  states: {
    render: {
      "state.numbered": () => (
        <CodeBlock className="w-64">
          <CodeBlockContent lineNumbers>{SAMPLE}</CodeBlockContent>
        </CodeBlock>
      ),
    },
  },
  anatomy: {
    parts: ["part.root", "part.header", "part.title", "part.icon", "part.actions", "part.copy-button", "part.content", "part.line", "part.line-marker", "part.footer"],
    render: () => (
      <CodeBlock className="w-72">
        <CodeBlockHeader>
          <CodeBlockTitle>
            <TerminalIcon />
            greeting.ts
          </CodeBlockTitle>
          <CodeBlockActions>
            <CodeBlockCopyButton value={"export const greeting = \"Hello\""} />
          </CodeBlockActions>
        </CodeBlockHeader>
        <CodeBlockContent>
          <CodeBlockLine variant="removed">{"export const greeting = \"Hi\""}</CodeBlockLine>
          <CodeBlockLine variant="added">{"export const greeting = \"Hello\""}</CodeBlockLine>
        </CodeBlockContent>
        <CodeBlockFooter>TypeScript</CodeBlockFooter>
      </CodeBlock>
    ),
  },
}
