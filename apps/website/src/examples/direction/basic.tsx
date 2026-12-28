import { DirectionProvider } from "@/components/ui/direction"
import { Slider } from "@/components/ui/slider"

export default function DirectionBasic() {
  return (
    <div dir="rtl" className="w-64">
      <DirectionProvider direction="rtl">
        <Slider aria-label="Volume" defaultValue={[30]} />
      </DirectionProvider>
    </div>
  )
}
