import { Slider } from "@/components/ui/slider"

export default function SliderVertical() {
  return (
    <div className="h-40">
      <Slider aria-label="Level" defaultValue={[30]} orientation="vertical" />
    </div>
  )
}
