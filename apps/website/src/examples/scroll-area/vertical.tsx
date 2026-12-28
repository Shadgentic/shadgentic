import { ScrollArea } from "@/components/ui/scroll-area"

export default function ScrollAreaVertical() {
  return (
    <ScrollArea className="h-48 w-56 rounded-lg border">
      <div className="flex flex-col gap-2 p-3 text-sm">
        {Array.from({ length: 30 }, (_, i) => (
          <div key={i}>Tag v0.{i}</div>
        ))}
      </div>
    </ScrollArea>
  )
}
