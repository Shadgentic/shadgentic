import { Button } from "@/components/ui/button"
import { Marker, MarkerContent } from "@/components/ui/marker"

export default function CheckpointBasic() {
  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <Marker variant="separator">
        <MarkerContent>Button renamed</MarkerContent>
        <Button variant="outline" size="xs">
          Restore
        </Button>
      </Marker>
      <Marker variant="separator">
        <MarkerContent>Dependencies updated</MarkerContent>
      </Marker>
    </div>
  )
}
