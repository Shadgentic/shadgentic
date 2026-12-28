import { Button } from "@/components/ui/button"

export default function ButtonRenderAsLink() {
  // Base UI keeps link semantics when the button renders an anchor (nativeButton false).
  return (
    <Button nativeButton={false} render={<a href="#examples" />} variant="secondary">
      Read the guide
    </Button>
  )
}
