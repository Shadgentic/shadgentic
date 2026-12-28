import { Slider } from "@/components/ui/slider"

export default function SliderDisabled() {
  return <Slider aria-label="Brightness" defaultValue={[60]} disabled className="w-64" />
}
