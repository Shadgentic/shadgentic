import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"

export default function ResizableConstraints() {
  // The sidebar stays between 15% and 40% and collapses to 5% (Enter on the focused handle).
  return (
    <ResizablePanelGroup orientation="horizontal" className="min-h-48 max-w-md rounded-lg border">
      <ResizablePanel defaultSize="25%" minSize="15%" maxSize="40%" collapsible collapsedSize="5%">
        <div className="flex h-full items-center justify-center p-6 text-sm">Sidebar</div>
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel minSize="50%">
        <div className="flex h-full items-center justify-center p-6 text-sm">Content</div>
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
