// Resizable preview adapter: the installed Resizable (react-resizable-panels) with two panels and
// a handle with its grip. Panel sizes are consumer data; resizing is the library's runtime.

import type { PreviewAdapter } from "@/components/docs/previews"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"

export const resizablePreview: PreviewAdapter = {
  component: "resizable",
  matrix: {
    rows: "prop.orientation",
    render: (v) => (
      <ResizablePanelGroup orientation={v["prop.orientation"] as "horizontal" | "vertical"} className="min-h-32 w-64 rounded-lg border">
        <ResizablePanel defaultSize="50%">
          <div className="flex h-full items-center justify-center p-4 text-sm">One</div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="50%">
          <div className="flex h-full items-center justify-center p-4 text-sm">Two</div>
        </ResizablePanel>
      </ResizablePanelGroup>
    ),
  },
  anatomy: {
    parts: ["part.root", "part.panel", "part.handle", "part.grip"],
    render: () => (
      <ResizablePanelGroup orientation="horizontal" className="min-h-32 w-64 rounded-lg border">
        <ResizablePanel defaultSize="50%">
          <div className="flex h-full items-center justify-center p-4 text-sm">One</div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="50%">
          <div className="flex h-full items-center justify-center p-4 text-sm">Two</div>
        </ResizablePanel>
      </ResizablePanelGroup>
    ),
  },
}
