// Every documentation page shares the shell: the sidebar of sections beside the page (DocsShell).

import { DocsShell } from "@/components/site"

export default function DocsLayout({ children }: LayoutProps<"/docs">) {
  return <DocsShell>{children}</DocsShell>
}
